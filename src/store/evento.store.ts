import { create } from 'zustand';

export interface Evento {
  id: number;
  nome: string;
  fase: 'pre_evento' | 'em_andamento' | 'encerrado';
}

interface EventoState {
  eventoAtivo: Evento | null;
  setEventoAtivo: (evento: Evento | null) => void;
}

export const useEventoStore = create<EventoState>((set) => ({
  eventoAtivo: null,
  setEventoAtivo: (evento) => set({ eventoAtivo: evento }),
}));
