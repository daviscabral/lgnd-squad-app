import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

export interface Evento {
  id: number;
  nome: string;
  fase: 'pre_evento' | 'em_andamento' | 'encerrado';
  tipo?: string;      // 'fire' | 'outro' | ...
  end_cidade?: string;
  end_estado?: string;
}

interface EventoState {
  eventoAtivo: Evento | null;
  eventosDisponiveis: Evento[];
  preferredEventoId: number | null;
  preferredEventoLoaded: boolean;
  setEventoAtivo: (evento: Evento | null) => Promise<void>;
  setEventosDisponiveis: (eventos: Evento[]) => void;
  restorePreferredEvento: () => Promise<void>;
}

export const useEventoStore = create<EventoState>((set) => ({
  eventoAtivo: null,
  eventosDisponiveis: [],
  preferredEventoId: null,
  preferredEventoLoaded: false,
  setEventoAtivo: async (evento) => {
    if (evento) {
      await SecureStore.setItemAsync('preferred_evento_id', String(evento.id));
      set({ eventoAtivo: evento, preferredEventoId: evento.id });
      return;
    }

    await SecureStore.deleteItemAsync('preferred_evento_id');
    set({ eventoAtivo: null, preferredEventoId: null });
  },
  setEventosDisponiveis: (eventos) => set({ eventosDisponiveis: eventos }),
  restorePreferredEvento: async () => {
    try {
      const storedId = await SecureStore.getItemAsync('preferred_evento_id');
      const preferredEventoId = storedId ? Number(storedId) : null;
      set({
        preferredEventoId: Number.isFinite(preferredEventoId) ? preferredEventoId : null,
        preferredEventoLoaded: true,
      });
    } catch {
      set({ preferredEventoId: null, preferredEventoLoaded: true });
    }
  },
}));
