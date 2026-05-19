import * as SecureStore from 'expo-secure-store';

import { clearOperationalCache } from '@/db/operationalCacheDb';
import { clearHakunaSessionData, getDb } from '@/db/hakunaDb';
import { queryClient } from '@/lib/queryClient';
import { useEventoStore } from '@/store/evento.store';
import { useHakunaStore } from '@/store/hakuna.store';

const SESSION_KEYS = [
  'access_token',
  'refresh_token',
  'auth_user',
  'preferred_evento_id',
  'checkin_cache',
  'hakuna_last_sync_at',
] as const;

export async function clearSessionArtifacts(): Promise<void> {
  await queryClient.cancelQueries();
  queryClient.clear();

  await Promise.all(SESSION_KEYS.map(async (key) => {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // segue mesmo se uma chave não puder ser removida
    }
  }));

  try {
    await clearOperationalCache();
  } catch {
    // cache offline é auxiliar; logout não deve falhar por isso
  }

  try {
    const db = await getDb();
    await clearHakunaSessionData(db);
  } catch {
    // mesma regra: melhor limpar o que der do que bloquear a saída
  }

  useEventoStore.setState({
    eventoAtivo: null,
    eventosDisponiveis: [],
    preferredEventoId: null,
    preferredEventoLoaded: false,
    checkinEstadoCache: null,
    checkinFuncaoCache: null,
  });

  useHakunaStore.setState({
    syncState: 'idle',
    syncError: null,
    lastSyncAt: null,
    prontuariosCount: 0,
    pendingCount: 0,
    selectedExercicioId: 0,
    selectedEventoId: 0,
  });
}
