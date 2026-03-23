import { api } from './api';
import { Evento } from '@/store/evento.store';

export const eventoService = {
  async list(): Promise<Evento[]> {
    const { data } = await api.get<{ ok: boolean; data: { eventos: Evento[] } }>('/eventos');
    return data.data.eventos;
  },

  async ativo(): Promise<Evento | null> {
    const { data } = await api.get<{ ok: boolean; data: { evento: Evento | null } }>('/eventos/ativo');
    return data.data.evento;
  },
};
