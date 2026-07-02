import { create } from 'zustand';

export interface PendingProntidaoIntent {
  eventoId: number;
  internacional?: boolean;
  missaoNome?: string;
  temVagas?: boolean;
}

interface ProntidaoIntentState {
  pendingAuthIntent: PendingProntidaoIntent | null;
  setPendingAuthIntent: (intent: PendingProntidaoIntent) => void;
  clearPendingAuthIntent: () => void;
}

export const useProntidaoIntentStore = create<ProntidaoIntentState>((set) => ({
  pendingAuthIntent: null,
  setPendingAuthIntent: (intent) => set({ pendingAuthIntent: intent }),
  clearPendingAuthIntent: () => set({ pendingAuthIntent: null }),
}));
