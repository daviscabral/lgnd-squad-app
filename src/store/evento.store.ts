import { create } from 'zustand';

export interface Evento {
  id: number;
  nome: string;
  fase: 'pre_evento' | 'em_andamento' | 'encerrado';
  end_cidade?: string;
  end_estado?: string;
}

interface EventoState {
  eventoAtivo: Evento | null;
  eventosDisponiveis: Evento[];
  setEventoAtivo: (evento: Evento | null) => void;
  setEventosDisponiveis: (eventos: Evento[]) => void;
}

export const useEventoStore = create<EventoState>((set) => ({
  eventoAtivo: null,
  eventosDisponiveis: [],
  setEventoAtivo: (evento) => set({ eventoAtivo: evento }),
  setEventosDisponiveis: (eventos) => set({ eventosDisponiveis: eventos }),
}));
