import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';

import { API_URL } from '@/config/api';
import { useAuthStore } from '@/store/auth.store';
import { useEventoStore } from '@/store/evento.store';
import { useNetworkStore } from '@/store/network.store';

export const api = axios.create({
  baseURL: API_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

export class ApiRequestError extends Error {
  response?: {
    status: number;
    data: any;
  };

  constructor(message: string, response?: { status: number; data: any }) {
    super(message);
    this.name = 'ApiRequestError';
    this.response = response;
  }
}

function markOnline() {
  useNetworkStore.getState().markOnline();
}

function markOffline() {
  useNetworkStore.getState().markOffline();
}

function isConnectivityFailure(error: unknown): boolean {
  if (error instanceof ApiRequestError) {
    return !error.response;
  }

  if (axios.isAxiosError(error)) {
    return !error.response;
  }

  if (error instanceof TypeError) {
    return true;
  }

  if (error instanceof Error) {
    return error.name === 'AbortError';
  }

  return false;
}

async function doFetchMultipart(
  path: string,
  formData: FormData,
  token: string | null,
  signal: AbortSignal,
): Promise<{ ok: boolean; status: number; parsed: unknown }> {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: formData,
    signal,
  });
  markOnline();

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    if (!response.ok) {
      throw new ApiRequestError(
        `Request failed with status ${response.status}`,
        { status: response.status, data: text },
      );
    }
  }

  return { ok: response.ok, status: response.status, parsed };
}

async function attemptMultipart<T>(
  path: string,
  formData: FormData,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let token = await SecureStore.getItemAsync('access_token');
    let { ok, status, parsed } = await doFetchMultipart(path, formData, token, controller.signal);

    // Transparent JWT refresh — mirrors what the axios response interceptor does
    if (status === 401) {
      const refreshToken = await SecureStore.getItemAsync('refresh_token');
      if (refreshToken) {
        try {
          const { data } = await axios.post(`${API_URL}/auth/refresh`, { refresh_token: refreshToken });
          const newToken: string = data.data.access_token;
          await SecureStore.setItemAsync('access_token', newToken);

          if (data.data.roles) {
            const currentUser = useAuthStore.getState().user;
            if (currentUser) {
              const updatedUser = {
                ...currentUser,
                role: data.data.role ?? currentUser.role,
                roles: data.data.roles,
              };
              await SecureStore.setItemAsync('auth_user', JSON.stringify(updatedUser));
              useAuthStore.setState({ user: updatedUser });
            }
          }

          token = newToken;
          ({ ok, status, parsed } = await doFetchMultipart(path, formData, token, controller.signal));
        } catch {
          await SecureStore.deleteItemAsync('access_token');
          await SecureStore.deleteItemAsync('refresh_token');
          await SecureStore.deleteItemAsync('auth_user');
          useAuthStore.setState({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
          useEventoStore.setState({ eventoAtivo: null });
        }
      }
    }

    if (!ok) {
      const p = parsed as any;
      const fallbackMessage = status >= 500
        ? `Erro interno do servidor (${status}) — provavelmente uma falha não tratada no backend, não um dado inválido enviado pelo app.`
        : `Servidor recusou a requisição (${status}) sem detalhes.`;
      throw new ApiRequestError(
        p?.error?.message ?? fallbackMessage,
        { status, data: parsed },
      );
    }

    return parsed as T;
  } catch (error) {
    if (isConnectivityFailure(error)) {
      markOffline();
    }
    if (error instanceof ApiRequestError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiRequestError('Request timed out');
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

// A dropped/switched network interface mid-upload (wifi->cellular handoff,
// flaky cellular) surfaces as a plain connectivity failure or a timeout, and
// looks identical on the client whether the request never reached the server
// or the server finished the write and only the response was lost -- so
// retrying is only safe for endpoints whose write is idempotent (upsert by a
// natural key, or an unconditional overwrite). It must stay opt-in: a caller
// that appends/consumes a resource (mission photos, a FIRE passage's proof
// upload) would get duplicated or wrongly-rejected on a retried "failure"
// that had actually already succeeded server-side. A real server response
// (4xx/5xx) is never retried either way. FormData built from
// {uri, name, type} file descriptors is safe to reuse across attempts: RN
// re-reads the file from `uri` per request rather than consuming a one-shot
// stream, unlike a web Blob/stream body.
const MULTIPART_RETRY_DELAYS_MS = [500, 1500];

export async function postMultipart<T>(
  path: string,
  formData: FormData,
  options?: { timeoutMs?: number; retryOnConnectivityFailure?: boolean },
): Promise<T> {
  const timeoutMs = options?.timeoutMs ?? 60_000;
  const retryEnabled = options?.retryOnConnectivityFailure ?? false;

  for (let attempt = 0; ; attempt++) {
    try {
      return await attemptMultipart<T>(path, formData, timeoutMs);
    } catch (error) {
      const canRetry = retryEnabled && isConnectivityFailure(error) && attempt < MULTIPART_RETRY_DELAYS_MS.length;
      if (!canRetry) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, MULTIPART_RETRY_DELAYS_MS[attempt]));
    }
  }
}

// ── Request interceptor: attach access token ──────────────────────
api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await SecureStore.getItemAsync('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // For FormData, remove Content-Type so the native runtime sets it with the correct boundary.
  // Use AxiosHeaders.delete() — the delete operator does not work on AxiosHeaders in Axios 1.x.
  if (config.data instanceof FormData) {
    config.headers.delete('Content-Type');
  }
  return config;
});

// ── Response interceptor: transparent JWT refresh ─────────────────
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: string) => void;
  reject: (reason?: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(token!);
  });
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => {
    markOnline();
    return response;
  },
  async (error: AxiosError) => {
    if (error.response) {
      markOnline();
    } else {
      markOffline();
    }

    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    const isAuthEndpoint = originalRequest.url?.includes('/auth/');
    const is401 = error.response?.status === 401;

    if (!is401 || isAuthEndpoint || originalRequest._retry) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((token) => {
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return api(originalRequest);
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const refreshToken = await SecureStore.getItemAsync('refresh_token');

      if (!refreshToken) throw new Error('No refresh token');

      const { data } = await axios.post(`${API_URL}/auth/refresh`, { refresh_token: refreshToken });
      const newAccessToken: string = data.data.access_token;

      await SecureStore.setItemAsync('access_token', newAccessToken);

      // Sync user roles in store so role-gated UI (e.g. FIRE tab) updates
      // without requiring a full re-login.
      if (data.data.roles) {
        const currentUser = useAuthStore.getState().user;
        if (currentUser) {
          const updatedUser = {
            ...currentUser,
            role: data.data.role ?? currentUser.role,
            roles: data.data.roles,
          };
          await SecureStore.setItemAsync('auth_user', JSON.stringify(updatedUser));
          useAuthStore.setState({ user: updatedUser });
        }
      }

      processQueue(null, newAccessToken);

      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return api(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError, null);
      // Clear stored tokens — force re-login
      await SecureStore.deleteItemAsync('access_token');
      await SecureStore.deleteItemAsync('refresh_token');
      await SecureStore.deleteItemAsync('auth_user');
      useAuthStore.setState({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
      });
      useEventoStore.setState({ eventoAtivo: null });
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);
