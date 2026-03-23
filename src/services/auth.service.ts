import { api } from './api';
import { AuthUser } from '@/store/auth.store';

export interface LoginPayload {
  cpf: string;
  senha: string;
  device_label?: string;
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: AuthUser;
}

export interface ForgotPayload {
  cpf: string;
}

export interface ResetPayload {
  cpf: string;
  codigo: string;
  nova_senha: string;
}

export const authService = {
  async login(payload: LoginPayload): Promise<LoginResponse> {
    const { data } = await api.post<{ ok: boolean; data: LoginResponse }>('/auth/login', payload);
    return data.data;
  },

  async logout(refreshToken: string): Promise<void> {
    await api.post('/auth/logout', { refresh_token: refreshToken });
  },

  async forgot(payload: ForgotPayload): Promise<void> {
    await api.post('/auth/forgot', payload);
  },

  async reset(payload: ResetPayload): Promise<void> {
    await api.post('/auth/reset', payload);
  },
};
