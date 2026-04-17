import { api } from './api';
import { AuthUser } from '@/store/auth.store';
import { Evento } from '@/store/evento.store';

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

export interface CivilRegistrationPayload {
  evento_id: number;
  tipo_civil: 'legendario' | 'nao_legendario';
  nome: string;
  cpf: string;
  documento_tipo: string;
  documento_numero: string;
  telefone: string;
  email?: string;
  profissao?: string;
  nome_emergencia: string;
  telefone_emergencia: string;
  parentesco_emergencia: string;
  senha?: string;
  numero_legendario?: string;
  tempo_permanencia?: string;
  veiculo?: 'sim' | 'nao';
  placa?: string;
  observacoes?: string;
  aceite_termo: boolean;
  aceite_lgpd: boolean;
}

export interface CivilRegistrationResponse {
  message: string;
  usuario: {
    id: number;
    nome: string;
    cpf: string;
    tipo_pessoa: string;
    numero_legendario: string;
  };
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

  async listPublicEventos(): Promise<Evento[]> {
    const { data } = await api.get<{ ok: boolean; data: { eventos: Evento[] } }>('/public/eventos');
    return data.data.eventos;
  },

  async registerCivil(payload: CivilRegistrationPayload): Promise<CivilRegistrationResponse> {
    const { data } = await api.post<{ ok: boolean; data: CivilRegistrationResponse }>(
      '/public/cadastro-civil',
      payload,
    );
    return data.data;
  },
};
