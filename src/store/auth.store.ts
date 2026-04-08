import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

export type UserRole = 'admin' | 'portaria' | 'voluntario' | 'civil' | 'legendario' | 'admin_fire' | 'fire';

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

export function resolveRoles(user: AuthUser | null): UserRole[] {
  if (!user) return [];

  const roles = user.roles?.length ? user.roles : [user.role];
  return Array.from(new Set(roles));
}

export function canAccessPeopleArea(user: AuthUser | null): boolean {
  const roles = resolveRoles(user);
  return roles.some((role) =>
    ['admin', 'voluntario', 'civil', 'legendario', 'fire', 'admin_fire'].includes(role),
  );
}

export function canAccessPortaria(user: AuthUser | null): boolean {
  return hasRole(user, 'portaria');
}

export function canAccessFire(user: AuthUser | null): boolean {
  const roles = resolveRoles(user);
  return roles.some((role) => ['admin', 'admin_fire', 'fire'].includes(role));
}

export function isPortariaOnlyUser(user: AuthUser | null): boolean {
  return canAccessPortaria(user) && !canAccessPeopleArea(user) && !hasRole(user, 'admin');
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
  setUser: (user: AuthUser | null) => Promise<void>;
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
    await SecureStore.setItemAsync('auth_user', JSON.stringify(user));
    set({ user, accessToken, refreshToken, isAuthenticated: true });
  },

  logout: async () => {
    await SecureStore.deleteItemAsync('access_token');
    await SecureStore.deleteItemAsync('refresh_token');
    await SecureStore.deleteItemAsync('auth_user');
    set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
  },

  restoreSession: async () => {
    try {
      const accessToken  = await SecureStore.getItemAsync('access_token');
      const refreshToken = await SecureStore.getItemAsync('refresh_token');
      const userJson     = await SecureStore.getItemAsync('auth_user');

      if (accessToken && refreshToken) {
        const user = userJson ? (JSON.parse(userJson) as AuthUser) : null;
        // Tokens exist — the API interceptor will handle refresh if needed.
        // We set isAuthenticated optimistically; the first API call will
        // clear tokens and force re-login if the refresh token is also expired.
        set({ user, accessToken, refreshToken, isAuthenticated: true });
      }
    } catch {
      // SecureStore unavailable (e.g. simulator without keychain)
    } finally {
      set({ isLoading: false });
    }
  },

  setUser: async (user) => {
    if (user) {
      await SecureStore.setItemAsync('auth_user', JSON.stringify(user));
    } else {
      await SecureStore.deleteItemAsync('auth_user');
    }

    set({ user });
  },
}));
