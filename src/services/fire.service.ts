import { api } from './api';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface FireStation {
  id: number;
  code: string;
  nome: string;
  descricao: string | null;
  lat: string | null;
  lng: string | null;
  gps_radius_m: number;
  sort_order: number;
  ex_order: number;
}

export interface FirePassage {
  id: number;
  squad_id: number;
  station_id: number;
  opened_at: string;
  closed_at: string | null;
  station_nome?: string;
  station_code?: string;
  gps_distance_m: string | null;
}

export interface FireSquad {
  id: number;
  nome: string;
  cor: string | null;
  status: 'aguardando' | 'em_deslocamento' | 'em_estacao' | 'finalizado';
  leader_usuario_id: number | null;
  lider_nome?: string | null;
  mensageiro_usuario_id?: number | null;
  mensageiro_nome?: string | null;
  started_at: string | null;
  finished_at: string | null;
}

export interface FireSquadMember {
  usuario_id: number;
  nome: string;
  role: 'membro' | 'lider' | 'sub_lider';
  numero_legendario?: string | null;
}

export interface FireExercicio {
  id: number;
  evento_id?: number;
  evento_nome?: string;
  nome: string;
  status: 'rascunho' | 'ativo' | 'encerrado';
  iniciado_at: string | null;
  encerrado_at: string | null;
}

export interface FireExercicioData {
  exercicio:    FireExercicio;
  stations:     FireStation[];
  squad:        FireSquad | null;
  members:      FireSquadMember[];
  passages:     FirePassage[];
  open_passage: FirePassage | null;
}

export interface FireScanResult {
  event:         'checkin' | 'checkout' | 'troca_estacao';
  elapsed_sec:   number | null;
  squad_status:  FireSquad['status'];
  station_nome:  string;
  station_code:  string;
  squad_nome:    string;
  gps_distance_m: number | null;
}

export interface FireNotification {
  id: number;
  titulo: string;
  mensagem: string;
  prioridade: 'normal' | 'importante' | 'urgente';
  squad_nome: string;
  created_at: string;
  lido_em: string | null;
}

export interface FireNotificationsResponse {
  notificacoes: FireNotification[];
  unread_count: number;
}

export interface FireLiveResponse {
  exercicio: FireExercicio;
  squads: FireSquad[];
  passages: FirePassage[];
}

// ── Service ───────────────────────────────────────────────────────────────────

export const fireService = {
  async exercicio(exercicioId?: number): Promise<FireExercicioData> {
    const params = exercicioId ? { exercicio_id: exercicioId } : {};
    const { data } = await api.get<{ ok: boolean; data: FireExercicioData }>('/fire/exercicio', { params });
    return data.data;
  },

  async exercicios(): Promise<{ exercicios: FireExercicio[] }> {
    const { data } = await api.get<{ ok: boolean; data: { exercicios: FireExercicio[] } }>('/fire/exercicios');
    return data.data;
  },

  async live(exercicioId?: number): Promise<FireLiveResponse> {
    const params = exercicioId ? { exercicio_id: exercicioId } : {};
    const { data } = await api.get<{ ok: boolean; data: FireLiveResponse }>('/fire/live', { params });
    return data.data;
  },

  async scan(stationCode: string, lat: number, lng: number): Promise<FireScanResult> {
    const { data } = await api.post<{ ok: boolean; data: FireScanResult }>('/fire/scan', {
      station_code: stationCode,
      scan_lat:     lat,
      scan_lng:     lng,
    });
    return data.data;
  },

  async assignMessenger(usuarioId: number | null): Promise<{ squad: FireSquad | null }> {
    const { data } = await api.post<{ ok: boolean; data: { squad: FireSquad | null } }>('/fire/mensageiro', {
      usuario_id: usuarioId,
    });
    return data.data;
  },

  async notificacoes(): Promise<FireNotificationsResponse> {
    const { data } = await api.get<{ ok: boolean; data: FireNotificationsResponse }>('/fire/notificacoes');
    return data.data;
  },

  async marcarNotificacaoLida(id: number): Promise<void> {
    await api.post('/fire/notificacoes/read', { id });
  },
};
