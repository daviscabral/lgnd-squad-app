import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

export type UserRole = 'admin' | 'portaria' | 'voluntario' | 'admin_fire' | 'fire';

export interface AuthUser {
  id: number;
  nome: string;
  cpf: string;
  role: UserRole;
  roles: UserRole[];   // all roles — use this for feature access checks
  numero_legendario: string;
  telefone: string;
  foto: string;
  profissao: string;
  ativo: boolean;
}

export function hasRole(user: AuthUser | null, role: UserRole): boolean {
  if (!user) return false;
  return user.roles?.includes(role) ?? user.role === role;
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  // Actions
  login: (user: AuthUser, accessToken: string, refreshToken: string) => Promise<void>;
  logout: () => Promise<void>;
  restoreSession: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isLoading: true,

  login: async (user, accessToken, refreshToken) => {
    await SecureStore.setItemAsync('access_token', accessToken);
    await SecureStore.setItemAsync('refresh_token', refreshToken);
    set({ user, accessToken, refreshToken, isAuthenticated: true });
  },

  logout: async () => {
    await SecureStore.deleteItemAsync('access_token');
    await SecureStore.deleteItemAsync('refresh_token');
    set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
  },

  restoreSession: async () => {
    try {
      const accessToken  = await SecureStore.getItemAsync('access_token');
      const refreshToken = await SecureStore.getItemAsync('refresh_token');

      if (accessToken && refreshToken) {
        // Tokens exist — the API interceptor will handle refresh if needed.
        // We set isAuthenticated optimistically; the first API call will
        // clear tokens and force re-login if the refresh token is also expired.
        set({ accessToken, refreshToken, isAuthenticated: true });
      }
    } catch {
      // SecureStore unavailable (e.g. simulator without keychain)
    } finally {
      set({ isLoading: false });
    }
  },
}));
