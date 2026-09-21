import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { changeLocale } from '@/i18n';

export type UserRole =
  | 'superadmin'
  | 'admin'
  | 'admin_coordenador'
  | 'gestor_pedidos'
  | 'portaria'
  | 'civil'
  | 'legendario'
  | 'admin_fire'
  | 'fire'
  | 'hakuna'
  | 'hakuna_atestado'
  | 'hakuna_certificado';

export type FireDocumentReviewType = 'atestado_medico' | 'certificado_curso_teorico_fire';

export interface AuthUser {
  id: number;
  nome: string;
  cpf: string | null;
  role: UserRole;
  roles: UserRole[];   // all roles — use this for feature access checks
  tipo_pessoa?: 'civil' | 'legendario' | string;
  numero_legendario: string;
  numero_squad?: string;
  documento_tipo?: string;
  documento_numero?: string;
  telefone: string;
  foto: string;
  profissao: string;
  email?: string;
  cidade?: string;
  estado?: string;
  data_nascimento?: string;
  end_cep?: string;
  end_rua?: string;
  end_numero?: string;
  end_complemento?: string;
  end_bairro?: string;
  end_cidade?: string;
  end_estado?: string;
  end_pais?: string;
  alergias?: string;
  problemas_saude?: string;
  peso?: string;
  altura?: string;
  comorbidades?: boolean;
  comorbidades_detalhe?: string;
  cirurgias?: boolean;
  cirurgias_detalhe?: string;
  medicacao_continua?: boolean;
  medicacao_continua_detalhe?: string;
  contato_emerg_nome?: string;
  contato_emerg_tel?: string;
  contato_emerg_parentesco?: string;
  possui_veiculo?: boolean;
  ativo: boolean;
  idioma?: string;
  timezone?: string;
  documentos_fire?: Array<{
    id: number;
    evento_id: number | null;
    evento_nome: string | null;
    tipo: 'atestado_medico' | 'certificado_curso_teorico_fire' | 'certidao_antecedentes';
    status: 'pendente' | 'valido' | 'invalido';
    arquivo_path: string;
    validade_ate: string | null;
    observacoes: string;
    validado_em: string | null;
    expirado: boolean;
    requer_envio: boolean;
  }>;
  requires_aceite_confirmation?: boolean;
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
    ['superadmin', 'admin', 'civil', 'legendario', 'fire', 'admin_fire', 'hakuna', 'hakuna_atestado', 'hakuna_certificado'].includes(role),
  );
}

export function canAccessPortaria(user: AuthUser | null): boolean {
  return hasRole(user, 'portaria');
}

export function canAccessFire(user: AuthUser | null): boolean {
  const roles = resolveRoles(user);
  return roles.some((role) => ['superadmin', 'admin', 'admin_fire', 'fire'].includes(role));
}

export function canAccessHakuna(user: AuthUser | null): boolean {
  const roles = resolveRoles(user);
  return roles.some((role) => ['superadmin', 'hakuna', 'hakuna_atestado', 'hakuna_certificado'].includes(role));
}

export function canAccessHakunaMedical(user: AuthUser | null): boolean {
  const roles = resolveRoles(user);
  return roles.some((role) => ['superadmin', 'hakuna'].includes(role));
}

export function allowedFireDocumentReviewTypes(user: AuthUser | null): FireDocumentReviewType[] {
  const roles = resolveRoles(user);

  if (roles.some((role) => ['superadmin', 'hakuna'].includes(role))) {
    return ['atestado_medico', 'certificado_curso_teorico_fire'];
  }

  const types: FireDocumentReviewType[] = [];
  if (roles.includes('hakuna_atestado')) {
    types.push('atestado_medico');
  }
  if (roles.includes('hakuna_certificado')) {
    types.push('certificado_curso_teorico_fire');
  }

  return types;
}

export function canManageFireHealthRisk(user: AuthUser | null): boolean {
  return allowedFireDocumentReviewTypes(user).includes('atestado_medico');
}

export function canAccessLoja(user: AuthUser | null): boolean {
  const roles = resolveRoles(user);
  return roles.some((role) =>
    ['superadmin', 'admin', 'admin_coordenador', 'gestor_pedidos', 'civil', 'legendario', 'fire', 'admin_fire', 'hakuna'].includes(role),
  );
}

export function canManageLojaPedidos(user: AuthUser | null): boolean {
  const roles = resolveRoles(user);
  return roles.some((role) => ['superadmin', 'admin', 'admin_coordenador', 'gestor_pedidos'].includes(role));
}

export function canManageLojaEstoque(user: AuthUser | null): boolean {
  const roles = resolveRoles(user);
  return roles.some((role) => ['superadmin', 'admin'].includes(role));
}

export function isPortariaOnlyUser(user: AuthUser | null): boolean {
  return canAccessPortaria(user) && !canAccessPeopleArea(user) && !hasRole(user, 'admin');
}

export function canAccessProntidao(user: AuthUser | null): boolean {
  if (!user) return false;
  const isLegendario =
    user.tipo_pessoa === 'legendario' ||
    hasRole(user, 'legendario') ||
    (user.numero_legendario ?? '') !== '';
  return isLegendario || hasRole(user, 'superadmin') || hasRole(user, 'admin');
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
    await changeLocale(user.idioma);
    set({ user, accessToken, refreshToken, isAuthenticated: true });
  },

  logout: async () => {
    set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
    const { clearSessionArtifacts } = await import('@/services/sessionCleanup.service');
    await clearSessionArtifacts();
  },

  restoreSession: async () => {
    try {
      const accessToken  = await SecureStore.getItemAsync('access_token');
      const refreshToken = await SecureStore.getItemAsync('refresh_token');
      const userJson     = await SecureStore.getItemAsync('auth_user');

      if (accessToken && refreshToken) {
        const user = userJson ? (JSON.parse(userJson) as AuthUser) : null;
        if (user?.idioma) await changeLocale(user.idioma);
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
      await changeLocale(user.idioma);
    } else {
      await SecureStore.deleteItemAsync('auth_user');
    }

    set({ user });
  },
}));
