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
  captain_usuario_id: number | null;
  started_at: string | null;
  finished_at: string | null;
}

export interface FireExercicio {
  id: number;
  nome: string;
  status: 'rascunho' | 'ativo' | 'encerrado';
  iniciado_at: string | null;
  encerrado_at: string | null;
}

export interface FireExercicioData {
  exercicio:    FireExercicio;
  stations:     FireStation[];
  squad:        FireSquad | null;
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

// ── Service ───────────────────────────────────────────────────────────────────

export const fireService = {
  async exercicio(): Promise<FireExercicioData> {
    const { data } = await api.get<{ ok: boolean; data: FireExercicioData }>('/fire/exercicio');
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
};
