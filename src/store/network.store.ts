import { create } from 'zustand';

interface NetworkState {
  isOffline: boolean;
  lastReachableAt: number | null;
  markOnline: () => void;
  markOffline: () => void;
}

export const useNetworkStore = create<NetworkState>((set) => ({
  isOffline: false,
  lastReachableAt: null,
  markOnline: () => set({ isOffline: false, lastReachableAt: Date.now() }),
  markOffline: () => set({ isOffline: true }),
}));
