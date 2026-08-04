import { api } from './api';

export type CheckinTipo = 'IN' | 'OUT';
export type CheckinFuncao = 'participante' | 'servidor';

export interface CheckinEstadoResponse {
  estado: CheckinTipo;
  evento_id: number;
  usuario_id: number;
  is_fire: boolean;
  funcao: CheckinFuncao | null;
}

export interface CheckinPayload {
  evento_id: number;
  tipo: CheckinTipo;
  com_veiculo?: number;
  funcao?: CheckinFuncao;
  lat?: number;
  lng?: number;
  acc?: number;
  gps_cidade?: string;
  gps_estado?: string;
}

export interface CheckinResponse {
  estado: CheckinTipo;
  com_veiculo: boolean;
  funcao: CheckinFuncao | null;
  is_fire: boolean;
  gps: boolean;
}

export type CheckinBlockedReason =
  | 'CHECKIN_NO_APPLICATION'
  | 'CHECKIN_APPLICATION_NOT_APPROVED'
  | 'CHECKIN_DOCUMENTS_MISSING'
  | 'CHECKIN_OUTSIDE_PERIOD';

export type CheckinNextAction =
  | 'VIEW_APPLICATION'
  | 'COMPLETE_APPLICATION'
  | 'VIEW_MISSIONS';

export interface CheckinElegibilidadeResponse {
  canCheckIn: boolean;
  reason?: CheckinBlockedReason;
  nextAction?: CheckinNextAction;
  message?: string;
  missingRequirements?: string[];
}

export interface PortariaLookupResponse {
  pessoa: {
    id: number;
    nome: string;
    cpf: string | null;
    numero_legendario: string;
    telefone: string;
    profissao: string;
    foto: string;
    role: string;
  };
}

export interface PortariaCheckinPayload {
  usuario_id: number;
  evento_id: number;
  tipo: CheckinTipo;
  com_veiculo?: number;
}

export const checkinService = {
  async elegibilidade(eventoId: number): Promise<CheckinElegibilidadeResponse> {
    const { data } = await api.get<{ ok: boolean; data: CheckinElegibilidadeResponse }>(
      '/checkin/elegibilidade',
      { params: { evento_id: eventoId } },
    );

    return data.data;
  },

  async estado(eventoId: number): Promise<CheckinEstadoResponse> {
    const { data } = await api.get<{ ok: boolean; data: CheckinEstadoResponse }>('/checkin/estado', {
      params: { evento_id: eventoId },
    });
    return data.data;
  },

  async checkin(payload: CheckinPayload): Promise<CheckinResponse> {
    const { data } = await api.post<{ ok: boolean; data: CheckinResponse }>('/checkin', payload);
    return data.data;
  },

  async sendLocation(params: { evento_id: number; lat: number; lng: number; acc?: number | null }): Promise<void> {
    await api.post('/me/location', params);
  },

  async lookupQr(qrPayload: string): Promise<PortariaLookupResponse> {
    const { data } = await api.post<{ ok: boolean; data: PortariaLookupResponse }>('/portaria/lookup', {
      payload: qrPayload,
    });
    return data.data;
  },

  async lookupManual(termo: string): Promise<PortariaLookupResponse> {
    const { data } = await api.post<{ ok: boolean; data: PortariaLookupResponse }>('/portaria/lookup-manual', {
      termo,
    });
    return data.data;
  },

  async portariaCheckin(payload: PortariaCheckinPayload): Promise<CheckinResponse & { usuario_id: number }> {
    const { data } = await api.post<{ ok: boolean; data: CheckinResponse & { usuario_id: number } }>(
      '/portaria/checkin',
      payload,
    );
    return data.data;
  },
};
