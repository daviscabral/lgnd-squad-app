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

export interface MissaoMembro {
  usuario_id: number;
  nome: string;
  status_membro: 'PENDENTE' | 'EM_ANDAMENTO' | 'CONCLUIDA';
}

export interface Missao {
  id: number;
  titulo: string;
  descricao: string;
  status: 'ATIVA' | 'EM_EXECUCAO' | 'CONCLUIDA';
  tipo_conclusao: 'TODOS' | 'QUALQUER';
  executor_usuario_id: number | null;
  status_usuario: 'PENDENTE' | 'EM_ANDAMENTO' | 'CONCLUIDA';
  equipe_nome: string;
  concluded_at: string | null;
  concluido_em_usuario: string | null;
  visualizada: boolean;
  membros: MissaoMembro[];
}

export interface MissoesResponse {
  missoes: Missao[];
  unread_count: number;
}

export interface EventoOption {
  id: number;
  nome: string;
}

export interface TeamOption {
  id: number;
  nome: string;
}

export interface ShiftOption {
  id: number;
  nome: string;
}

export interface MissionJoinRequest {
  id: number;
  status: 'PENDENTE' | 'APROVADA' | 'REJEITADA' | 'CANCELADA';
  equipe_id: number | null;
  equipe_nome: string;
  turno_id: number | null;
  turno_nome: string;
  observacoes: string;
  resolvido_em: string | null;
}

export interface MissionJoinState {
  evento: EventoOption | null;
  alocado: boolean;
  alocacao: {
    equipe: string;
    turno: string;
  } | null;
  solicitacao: MissionJoinRequest | null;
  equipes: TeamOption[];
  turnos: ShiftOption[];
}

export interface QrCodeResponse {
  payload: string;
  qr_code: string;
}

export interface MissionJoinPayload {
  evento_id: number;
  equipe_id?: number;
  turno_id?: number;
  observacoes?: string;
}

export interface MissionNotification {
  id: number;
  titulo: string;
  mensagem: string;
  prioridade: 'normal' | 'importante' | 'urgente';
  equipe_nome: string;
  created_at: string;
  lido_em: string | null;
}

export interface MissionNotificationsResponse {
  notificacoes: MissionNotification[];
  unread_count: number;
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

  async missoes(eventoId?: number): Promise<MissoesResponse> {
    const params = eventoId ? { evento_id: eventoId } : {};
    const { data } = await api.get<{ ok: boolean; data: MissoesResponse }>('/me/missoes', { params });
    return data.data;
  },

  async toggleMissao(missaoId: number): Promise<{ missao_id: number; status: Missao['status']; status_usuario: Missao['status_usuario']; concluido_em_usuario: string | null }> {
    const { data } = await api.post<{ ok: boolean; data: { missao_id: number; status: Missao['status']; status_usuario: Missao['status_usuario']; concluido_em_usuario: string | null } }>(
      '/me/missoes/toggle',
      { missao_id: missaoId },
    );
    return data.data;
  },

  async assumirMissao(missaoId: number): Promise<{ missao_id: number; status: Missao['status']; status_usuario: Missao['status_usuario'] }> {
    const { data } = await api.post<{ ok: boolean; data: { missao_id: number; status: Missao['status']; status_usuario: Missao['status_usuario'] } }>(
      '/me/missoes/assumir',
      { missao_id: missaoId },
    );
    return data.data;
  },

  async marcarMissoesVisualizadas(eventoId: number): Promise<void> {
    await api.post('/me/missoes/read', { evento_id: eventoId });
  },

  async ingressoMissao(eventoId?: number): Promise<MissionJoinState> {
    const params = eventoId ? { evento_id: eventoId } : {};
    const { data } = await api.get<{ ok: boolean; data: MissionJoinState }>('/me/ingresso-missao', { params });
    return data.data;
  },

  async solicitarIngressoMissao(payload: MissionJoinPayload): Promise<{ id: number; status: 'PENDENTE' }> {
    const { data } = await api.post<{ ok: boolean; data: { id: number; status: 'PENDENTE' } }>(
      '/me/ingresso-missao',
      payload,
    );
    return data.data;
  },

  async notificacoes(eventoId?: number): Promise<MissionNotificationsResponse> {
    const params = eventoId ? { evento_id: eventoId } : {};
    const { data } = await api.get<{ ok: boolean; data: MissionNotificationsResponse }>('/me/notificacoes', { params });
    return data.data;
  },

  async marcarNotificacaoLida(id: number): Promise<void> {
    await api.post('/me/notificacoes/read', { id });
  },

  async marcarTodasNotificacoesLidas(eventoId: number): Promise<void> {
    await api.post('/me/notificacoes/read', { evento_id: eventoId, mark_all: true });
  },
};
