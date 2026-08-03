import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

import { CheckinFuncao } from '@/services/checkin.service';

export interface Evento {
  id: number;
  nome: string;
  fase: 'pre_evento' | 'em_andamento' | 'encerrado';
  tipo?: string;      // 'fire' | 'outro' | ...
  end_cidade?: string;
  end_estado?: string;
  end_pais?: string;
  missao_permite_veiculo?: boolean;
}

interface CheckinCache {
  eventoId: number;
  estado: 'IN' | 'OUT';
  funcao: CheckinFuncao | null;
  savedAt: string;
}

type CheckinCacheInput = Omit<CheckinCache, 'savedAt'>;

function brasiliaDayStamp(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

interface EventoState {
  eventoAtivo: Evento | null;
  eventosDisponiveis: Evento[];
  preferredEventoId: number | null;
  preferredEventoLoaded: boolean;
  checkinEstadoCache: 'IN' | 'OUT' | null;
  checkinFuncaoCache: CheckinFuncao | null;
  setEventoAtivo: (evento: Evento | null) => Promise<void>;
  setEventosDisponiveis: (eventos: Evento[]) => void;
  restorePreferredEvento: () => Promise<void>;
  setCheckinCache: (cache: CheckinCacheInput) => Promise<void>;
  clearCheckinCache: () => Promise<void>;
}

export const useEventoStore = create<EventoState>((set) => ({
  eventoAtivo: null,
  eventosDisponiveis: [],
  preferredEventoId: null,
  preferredEventoLoaded: false,
  checkinEstadoCache: null,
  checkinFuncaoCache: null,

  setEventoAtivo: async (evento) => {
    if (evento) {
      await SecureStore.setItemAsync('preferred_evento_id', String(evento.id));
      set({ eventoAtivo: evento, preferredEventoId: evento.id });
      return;
    }

    await SecureStore.deleteItemAsync('preferred_evento_id');
    await SecureStore.deleteItemAsync('checkin_cache');
    set({ eventoAtivo: null, preferredEventoId: null, checkinEstadoCache: null, checkinFuncaoCache: null });
  },

  setEventosDisponiveis: (eventos) => set({ eventosDisponiveis: eventos }),

  setCheckinCache: async ({ eventoId, estado, funcao }) => {
    await SecureStore.setItemAsync('checkin_cache', JSON.stringify({
      eventoId,
      estado,
      funcao,
      savedAt: brasiliaDayStamp(),
    }));
    set({ checkinEstadoCache: estado, checkinFuncaoCache: funcao });
  },

  clearCheckinCache: async () => {
    await SecureStore.deleteItemAsync('checkin_cache');
    set({ checkinEstadoCache: null, checkinFuncaoCache: null });
  },

  restorePreferredEvento: async () => {
    try {
      const storedId = await SecureStore.getItemAsync('preferred_evento_id');
      const preferredEventoId = storedId ? Number(storedId) : null;

      let checkinEstadoCache: 'IN' | 'OUT' | null = null;
      let checkinFuncaoCache: CheckinFuncao | null = null;
      const cacheRaw = await SecureStore.getItemAsync('checkin_cache');
      if (cacheRaw) {
        try {
          const cache = JSON.parse(cacheRaw) as Partial<CheckinCache>;
          if (cache.eventoId === preferredEventoId && cache.savedAt === brasiliaDayStamp()) {
            checkinEstadoCache = cache.estado === 'IN' || cache.estado === 'OUT' ? cache.estado : null;
            checkinFuncaoCache = cache.funcao === 'participante' || cache.funcao === 'servidor' ? cache.funcao : null;
          } else {
            await SecureStore.deleteItemAsync('checkin_cache');
          }
        } catch {}
      }

      set({
        preferredEventoId: Number.isFinite(preferredEventoId) ? preferredEventoId : null,
        preferredEventoLoaded: true,
        checkinEstadoCache,
        checkinFuncaoCache,
      });
    } catch {
      set({ preferredEventoId: null, preferredEventoLoaded: true });
    }
  },
}));
