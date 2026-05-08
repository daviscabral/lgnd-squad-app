import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import {
  getDb,
  upsertProntuario,
  upsertExercicio,
  upsertEvento,
  upsertAtendimentoHistory,
  clearProntuarios,
  clearExercicios,
  clearEventos,
  getAllProntuarios,
  getAllExercicios,
  getAllEventos,
  getPendingAtendimentos,
  markAtendimentoSynced,
  getPendingCount,
  enqueueAtendimento,
  type LocalProntuario,
  type LocalExercicio,
  type LocalEvento,
  type QueuedAtendimento,
} from '../db/hakunaDb';
import {
  downloadSync,
  pushSync,
  type ApiProntuario,
  type SyncVisit,
} from '../services/hakuna.service';

type SyncState = 'idle' | 'downloading' | 'uploading' | 'error';

type HakunaStore = {
  syncState: SyncState;
  syncError: string | null;
  lastSyncAt: number | null;
  prontuariosCount: number;
  pendingCount: number;
  selectedExercicioId: number;
  selectedEventoId: number;

  setSelectedExercicio: (id: number) => void;
  setSelectedEvento: (id: number) => void;
  refreshCounts: () => Promise<void>;

  download: (exercicioId?: number, eventoId?: number) => Promise<void>;
  uploadPending: () => Promise<{ saved: number; skipped: number }>;
  enqueue: (atendimento: QueuedAtendimento) => Promise<void>;
};

function apiProntuarioToLocal(p: ApiProntuario): LocalProntuario {
  return {
    id: p.id,
    usuario_id: p.usuario_id,
    nome: p.nome ?? '',
    cpf: p.cpf ?? '',
    nascimento: p.nascimento ?? null,
    telefone: p.telefone ?? null,
    tipo_sanguineo: p.tipo_sanguineo ?? null,
    emerg_nome: p.emerg_nome ?? null,
    emerg_tel: p.emerg_tel ?? null,
    esposa_nome: p.esposa_nome ?? null,
    esposa_tel: p.esposa_tel ?? null,
    plano_nome: p.plano_nome ?? null,
    plano_numero: p.plano_numero ?? null,
    sus_numero: p.sus_numero ?? null,
    medical_json: p.medical ? JSON.stringify(p.medical) : null,
    risco: p.risco ?? null,
    risco_label: p.risco_label ?? null,
    imc: p.imc ?? null,
    synced_at: Date.now(),
  };
}

export const useHakunaStore = create<HakunaStore>((set, get) => ({
  syncState: 'idle',
  syncError: null,
  lastSyncAt: null,
  prontuariosCount: 0,
  pendingCount: 0,
  selectedExercicioId: 0,
  selectedEventoId: 0,

  setSelectedExercicio: (id) => set({ selectedExercicioId: id, selectedEventoId: 0 }),
  setSelectedEvento: (id) => set({ selectedEventoId: id, selectedExercicioId: 0 }),

  refreshCounts: async () => {
    const db = await getDb();
    const prontuarios = await getAllProntuarios(db);
    const pending = await getPendingCount(db);
    set({ prontuariosCount: prontuarios.length, pendingCount: pending });
  },

  download: async (exercicioId, eventoId) => {
    const eid = exercicioId ?? get().selectedExercicioId;
    const vid = eventoId   ?? get().selectedEventoId;
    set({ syncState: 'downloading', syncError: null });
    try {
      const pack = await downloadSync(eid, vid);
      const db = await getDb();

      await clearProntuarios(db);
      await clearExercicios(db);
      await clearEventos(db);

      for (const p of pack.people) {
        await upsertProntuario(db, apiProntuarioToLocal(p));
        if (p.atendimentos) {
          for (const a of p.atendimentos) {
            await upsertAtendimentoHistory(db, {
              id: a.id,
              prontuario_id: a.prontuario_id,
              exercicio_id: a.exercicio_id ?? null,
              exercicio_nome: a.exercicio_nome ?? null,
              evento_id: a.evento_id ?? null,
              evento_nome: a.evento_nome ?? null,
              queixa: a.queixa ?? null,
              conduta: a.conduta ?? null,
              pa: a.pa ?? null,
              fc: a.fc ?? null,
              spo2: a.spo2 ?? null,
              temp: a.temp ?? null,
              obs: a.obs ?? null,
              extended_json: a.extended_json ?? null,
              hakuna_nome: a.hakuna_nome ?? null,
              created_at: a.created_at ?? null,
            });
          }
        }
      }

      for (const ex of pack.exercicios) {
        await upsertExercicio(db, {
          id: ex.id,
          nome: ex.nome,
          status: ex.status ?? null,
          data_inicio: ex.data_inicio ?? null,
          data_fim: ex.data_fim ?? null,
        });
      }

      for (const ev of (pack.eventos ?? [])) {
        await upsertEvento(db, {
          id: ev.id,
          nome: ev.nome,
          fase: ev.fase ?? null,
        });
      }

      const pending = await getPendingCount(db);
      const lastSyncAt = pack.synced_at * 1000;
      await SecureStore.setItemAsync('hakuna_last_sync_at', String(lastSyncAt));
      set({
        syncState: 'idle',
        lastSyncAt,
        prontuariosCount: pack.people.length,
        pendingCount: pending,
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Erro ao baixar dados.';
      set({ syncState: 'error', syncError: msg });
    }
  },

  uploadPending: async () => {
    set({ syncState: 'uploading', syncError: null });
    try {
      const db = await getDb();
      const queue = await getPendingAtendimentos(db);

      if (queue.length === 0) {
        set({ syncState: 'idle' });
        return { saved: 0, skipped: 0 };
      }

      const visits: SyncVisit[] = queue.map((a) => ({
        local_id: a.local_id,
        prontuario_id: a.prontuario_id,
        exercicio_id: a.exercicio_id ?? null,
        evento_id: a.evento_id ?? null,
        queixa: a.queixa,
        conduta: a.conduta,
        pa: a.pa,
        fc: a.fc,
        spo2: a.spo2,
        temp: a.temp,
        obs: a.obs,
        extended_json: a.extended_json ?? null,
        created_at: a.created_at,
      }));

      const result = await pushSync(visits);

      for (const a of queue) {
        await markAtendimentoSynced(db, a.local_id);
      }

      const pending = await getPendingCount(db);
      set({ syncState: 'idle', pendingCount: pending });
      return { saved: result.saved, skipped: result.skipped };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Erro ao sincronizar atendimentos.';
      set({ syncState: 'error', syncError: msg });
      return { saved: 0, skipped: 0 };
    }
  },

  enqueue: async (atendimento) => {
    const db = await getDb();
    await enqueueAtendimento(db, atendimento);
    const pending = await getPendingCount(db);
    set({ pendingCount: pending });
  },
}));

// Convenience: load counts on module init (called from HakunaNavigator on mount)
export async function initHakunaStore(): Promise<void> {
  const stored = await SecureStore.getItemAsync('hakuna_last_sync_at');
  if (stored) {
    useHakunaStore.setState({ lastSyncAt: Number(stored) });
  }
  await useHakunaStore.getState().refreshCounts();
}
