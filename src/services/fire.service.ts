import { api, postMultipart } from './api';
import { createFilePart } from '@/utils/multipartFile';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface FireStation {
  id: number;
  code: string;
  nome: string;
  descricao: string | null;
  lat: string | null;
  lng: string | null;
  gps_radius_m: number;
  exige_foto_prova: number;
  sort_order: number;
  ex_order: number;
}

export interface FirePassage {
  id: number;
  squad_id: number;
  equipe_id?: number | null;
  station_id: number;
  opened_at: string;
  closed_at: string | null;
  station_nome?: string;
  station_code?: string;
  gps_distance_m: string | null;
  prova_path?: string | null;
  prova_uploaded_at?: string | null;
  prova_uploaded_by_usuario?: number | null;
}

export interface FireSquad {
  id: number;
  equipe_id?: number | null;
  nome: string;
  cor: string | null;
  status: 'nao_iniciado' | 'aguardando' | 'em_deslocamento' | 'em_estacao' | 'finalizado';
  leaderUserId: number | null;
  leaderName?: string | null;
  messengerUserId?: number | null;
  messengerName?: string | null;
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
  checkin_mode: 'gps' | 'qr';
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
  event:         'checkin' | 'checkin_sem_prova' | 'checkout' | 'troca_estacao' | 'proof_uploaded';
  elapsed_sec:   number | null;
  squad_status:  FireSquad['status'];
  station_nome:  string;
  station_code:  string;
  squad_nome:    string;
  gps_distance_m: number | null;
}

export interface FireLiveResponse {
  exercicio: FireExercicio;
  squads: FireSquad[];
  passages: FirePassage[];
}

export interface FireUserLocation {
  usuario_id: number;
  nome: string;
  evento_id: number;
  equipe_id: number | null;
  equipe_nome: string | null;
  lat: string | number | null;
  lng: string | number | null;
  acc: string | number | null;
  updated_at: string | null;
}

export interface FireLocationsResponse {
  exercicio: FireExercicio;
  locations: FireUserLocation[];
}

type RawFireSquad = Omit<FireSquad, 'leaderUserId' | 'leaderName' | 'messengerUserId' | 'messengerName'> & {
  leader_user_id?: number | null;
  leader_name?: string | null;
  messenger_user_id?: number | null;
  messenger_name?: string | null;
  leader_usuario_id?: number | null;
  lider_nome?: string | null;
  mensageiro_usuario_id?: number | null;
  mensageiro_nome?: string | null;
};

type RawFireExercicioData = Omit<FireExercicioData, 'squad'> & {
  squad: RawFireSquad | null;
};

type RawFireLiveResponse = Omit<FireLiveResponse, 'squads'> & {
  squads: RawFireSquad[];
};

function normalizeSquad(squad: RawFireSquad | null): FireSquad | null {
  if (!squad) {
    return null;
  }

  return {
    id: squad.id,
    equipe_id: squad.equipe_id ?? null,
    nome: squad.nome,
    cor: squad.cor,
    status: squad.status,
    leaderUserId: squad.leader_user_id ?? squad.leader_usuario_id ?? null,
    leaderName: squad.leader_name ?? squad.lider_nome ?? null,
    messengerUserId: squad.messenger_user_id ?? squad.mensageiro_usuario_id ?? null,
    messengerName: squad.messenger_name ?? squad.mensageiro_nome ?? null,
    started_at: squad.started_at,
    finished_at: squad.finished_at,
  };
}

// ── Service ───────────────────────────────────────────────────────────────────

export const fireService = {
  async exercicio(exercicioId?: number, squadId?: number): Promise<FireExercicioData> {
    const params: Record<string, number> = {};
    if (exercicioId) {
      params.exercicio_id = exercicioId;
    }
    if (squadId) {
      params.squad_id = squadId;
    }
    const { data } = await api.get<{ ok: boolean; data: RawFireExercicioData }>('/fire/exercicio', { params });
    return {
      ...data.data,
      squad: normalizeSquad(data.data.squad),
    };
  },

  async exercicios(): Promise<{ exercicios: FireExercicio[] }> {
    const { data } = await api.get<{ ok: boolean; data: { exercicios: FireExercicio[] } }>('/fire/exercicios');
    return data.data;
  },

  async live(exercicioId?: number): Promise<FireLiveResponse> {
    const params = exercicioId ? { exercicio_id: exercicioId } : {};
    const { data } = await api.get<{ ok: boolean; data: RawFireLiveResponse }>('/fire/live', { params });
    return {
      ...data.data,
      squads: data.data.squads.map((squad) => normalizeSquad(squad)!),
    };
  },

  async scan(stationCode: string, lat: number, lng: number): Promise<FireScanResult> {
    const { data } = await api.post<{ ok: boolean; data: FireScanResult }>('/fire/scan', {
      station_code: stationCode,
      scan_lat:     lat,
      scan_lng:     lng,
    });
    return data.data;
  },

  async uploadProofs(params: {
    files: Array<{ uri: string; name: string; mimeType?: string }>;
    lat: number;
    lng: number;
  }): Promise<FireScanResult> {
    const formData = new FormData();
    // Nome de campo precisa terminar em "[]" pro PHP montar $_FILES['fotos']
    // como array multi-arquivo -- sem isso só o último arquivo sobrevive.
    params.files.forEach((file) => {
      formData.append('fotos[]', createFilePart({
        uri: file.uri,
        name: file.name,
        type: file.mimeType ?? 'image/jpeg',
      }) as any);
    });
    formData.append('prova_lat', String(params.lat));
    formData.append('prova_lng', String(params.lng));

    const data = await postMultipart<{ ok: boolean; data: FireScanResult }>(
      '/fire/prova',
      formData,
      { timeoutMs: 120_000 }, // no retry: FireApiController@prova consumes the open passage, a retry after a lost response gets a spurious 409
    );
    return data.data;
  },

  async assignMessenger(usuarioId: number | null): Promise<{ squad: FireSquad | null }> {
    const { data } = await api.post<{ ok: boolean; data: { squad: RawFireSquad | null } }>('/fire/mensageiro', {
      usuario_id: usuarioId,
    });
    return {
      squad: normalizeSquad(data.data.squad),
    };
  },

  async sendLocation(params: { evento_id: number; lat: number; lng: number; acc?: number | null }): Promise<void> {
    await api.post('/fire/location', params);
  },

  async locations(exercicioId?: number, eventoId?: number): Promise<FireLocationsResponse> {
    const params: Record<string, number> = {};
    if (exercicioId) {
      params.exercicio_id = exercicioId;
    }
    if (eventoId) {
      params.evento_id = eventoId;
    }
    const { data } = await api.get<{ ok: boolean; data: FireLocationsResponse }>('/fire/locations', { params });
    return data.data;
  },

};
