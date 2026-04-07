import { api } from './api';
import { AuthUser } from '@/store/auth.store';

export interface Alocacao {
  equipe: string;
  turno: string;
}

export interface AlocacoesResponse {
  evento: { id: number; nome: string } | null;
  alocacoes: Alocacao[];
}

export interface Missao {
  id: number;
  titulo: string;
  descricao: string;
  status: 'ATIVA' | 'CONCLUIDA';
  equipe_nome: string;
  concluded_at: string | null;
}

export interface QrCodeResponse {
  payload: string;
  qr_code: string;
}

export const meService = {
  async me(): Promise<AuthUser> {
    const { data } = await api.get<{ ok: boolean; data: AuthUser }>('/me');
    return data.data;
  },

  async qrcode(): Promise<QrCodeResponse> {
    const { data } = await api.get<{ ok: boolean; data: QrCodeResponse }>('/me/qrcode');
    return data.data;
  },

  async alocacoes(eventoId?: number): Promise<AlocacoesResponse> {
    const params = eventoId ? { evento_id: eventoId } : {};
    const { data } = await api.get<{ ok: boolean; data: AlocacoesResponse }>('/me/alocacoes', { params });
    return data.data;
  },

  async missoes(eventoId?: number): Promise<Missao[]> {
    const params = eventoId ? { evento_id: eventoId } : {};
    const { data } = await api.get<{ ok: boolean; data: { missoes: Missao[] } }>('/me/missoes', { params });
    return data.data.missoes;
  },
};
