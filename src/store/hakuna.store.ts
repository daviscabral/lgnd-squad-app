import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import {
  getDb,
  upsertProntuario,
  upsertRemoteProntuario,
  upsertHakunaUser,
  upsertExercicio,
  upsertEvento,
  upsertAtendimentoHistory,
  clearProntuarios,
  clearHakunaUsers,
  clearExercicios,
  clearEventos,
  getAllProntuarios,
  getProntuarioById,
  getAllExercicios,
  getAllEventos,
  getPendingAtendimentos,
  getPendingProntuarios,
  markAtendimentoSynced,
  markProntuarioSynced,
  updateProntuarioSyncError,
  getPendingCount,
  getPendingProntuariosCount,
  enqueueAtendimento,
  enqueueProntuarioSync,
  markHakunaUserHasProntuario,
  type LocalProntuario,
  type LocalHakunaUser,
  type LocalExercicio,
  type LocalEvento,
  type QueuedAtendimento,
  type MedicalData,
} from '../db/hakunaDb';
import {
  downloadSync,
  pushSync,
  type ApiProntuario,
  type ApiHakunaUser,
  type SyncVisit,
  type SyncProntuario,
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
  saveProntuario: (input: {
    prontuarioId?: number;
    usuario: LocalHakunaUser;
    fields: {
      tipo_sanguineo?: string | null;
      emerg_nome?: string | null;
      emerg_tel?: string | null;
      esposa_nome?: string | null;
      esposa_tel?: string | null;
      plano_nome?: string | null;
      plano_numero?: string | null;
      sus_numero?: string | null;
    };
    medical: MedicalData;
  }) => Promise<LocalProntuario>;
};

function nowIso(): string {
  return new Date().toISOString();
}

function tempProntuarioId(): number {
  return -Date.now();
}

function apiProntuarioToLocal(p: ApiProntuario): LocalProntuario {
  return {
    id: p.id,
    local_uuid: `remote-${p.id}`,
    remote_id: p.id,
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
    sync_status: 'synced',
    sync_error: null,
    updated_at_local: null,
  };
}

function apiUserToLocal(user: ApiHakunaUser): LocalHakunaUser {
  return {
    usuario_id: user.usuario_id,
    nome: user.nome ?? '',
    cpf: user.cpf ?? null,
    email: user.email ?? null,
    telefone: user.telefone ?? null,
    nascimento: user.nascimento ?? null,
    prontuario_id: user.prontuario_id ?? null,
    foto: user.foto ?? null,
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
    const pending = (await getPendingCount(db)) + (await getPendingProntuariosCount(db));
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
      await clearHakunaUsers(db);
      await clearExercicios(db);
      await clearEventos(db);

      for (const p of pack.people) {
        await upsertRemoteProntuario(db, apiProntuarioToLocal(p));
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

      for (const user of (pack.users ?? [])) {
        await upsertHakunaUser(db, apiUserToLocal(user));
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

      const pending = (await getPendingCount(db)) + (await getPendingProntuariosCount(db));
      const prontuarios = await getAllProntuarios(db);
      const lastSyncAt = pack.synced_at * 1000;
      await SecureStore.setItemAsync('hakuna_last_sync_at', String(lastSyncAt));
      set({
        syncState: 'idle',
        lastSyncAt,
        prontuariosCount: prontuarios.length,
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
      const pendingProntuarios = await getPendingProntuarios(db);
      const queue = await getPendingAtendimentos(db);

      if (pendingProntuarios.length === 0 && queue.length === 0) {
        set({ syncState: 'idle' });
        return { saved: 0, skipped: 0 };
      }

      let saved = 0;
      let skipped = 0;

      if (pendingProntuarios.length > 0) {
        const prontuarios: SyncProntuario[] = pendingProntuarios.map((item) => ({
          local_id: item.local_id,
          local_prontuario_id: item.prontuario_local_id,
          remote_id: item.remote_id ?? null,
          usuario_id: item.usuario_id,
          fields: JSON.parse(item.payload_json).fields ?? {},
          medical: JSON.parse(item.payload_json).medical ?? null,
          updated_at: item.updated_at,
        }));
        const promptResult = await pushSync({ prontuarios });
        const mappings = promptResult.prontuarios?.mappings ?? [];
        for (const mapping of mappings) {
          await markProntuarioSynced(db, {
            localId: mapping.local_id,
            remoteId: mapping.server_id,
            syncedAt: Date.now(),
            prontuarioLocalId: mapping.local_prontuario_id,
            updatedAtLocal: nowIso(),
          });
          await upsertProntuario(db, {
            ...apiProntuarioToLocal(mapping.prontuario),
            id: mapping.local_prontuario_id,
            local_uuid: `local-${mapping.local_prontuario_id}`,
            remote_id: mapping.server_id,
            sync_status: 'synced',
            updated_at_local: nowIso(),
          });
          await markHakunaUserHasProntuario(db, mapping.usuario_id, mapping.server_id);
        }
        for (const item of pendingProntuarios) {
          if (!mappings.find((mapping) => mapping.local_id === item.local_id)) {
            const errors = promptResult.prontuarios?.errors ?? [];
            await updateProntuarioSyncError(db, item.prontuario_local_id, errors[0] ?? 'Falha ao sincronizar prontuário.');
          }
        }
        saved += promptResult.prontuarios?.saved ?? 0;
        skipped += promptResult.prontuarios?.skipped ?? 0;
      }

      if (queue.length > 0) {
        const visits: SyncVisit[] = [];
        for (const a of queue) {
          const prontuario = await getProntuarioById(db, a.prontuario_id);
          const remoteId = prontuario?.remote_id ?? (a.prontuario_id > 0 ? a.prontuario_id : null);
          if (!remoteId) {
            continue;
          }
          visits.push({
            local_id: a.local_id,
            prontuario_id: remoteId,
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
          });
        }

        if (visits.length > 0) {
          const result = await pushSync({ visits });
          for (const a of queue) {
            const prontuario = await getProntuarioById(db, a.prontuario_id);
            if (prontuario?.remote_id || a.prontuario_id > 0) {
              await markAtendimentoSynced(db, a.local_id);
            }
          }
          saved += result.visits?.saved ?? 0;
          skipped += result.visits?.skipped ?? 0;
        }
      }

      const pending = (await getPendingCount(db)) + (await getPendingProntuariosCount(db));
      set({ syncState: 'idle', pendingCount: pending });
      return { saved, skipped };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Erro ao sincronizar atendimentos.';
      set({ syncState: 'error', syncError: msg });
      return { saved: 0, skipped: 0 };
    }
  },

  enqueue: async (atendimento) => {
    const db = await getDb();
    await enqueueAtendimento(db, atendimento);
    const pending = (await getPendingCount(db)) + (await getPendingProntuariosCount(db));
    set({ pendingCount: pending });
  },

  saveProntuario: async ({ prontuarioId, usuario, fields, medical }) => {
    const db = await getDb();
    const usuarioId = Number(usuario.usuario_id ?? 0);
    if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
      throw new Error('Usuário inválido para salvar o prontuário. Sincronize novamente e selecione o participante outra vez.');
    }
    const now = nowIso();
    const existing = prontuarioId ? await getProntuarioById(db, prontuarioId) : null;
    const localId = existing?.id ?? tempProntuarioId();
    const remoteId = existing?.remote_id ?? null;
    const localUuid = existing?.local_uuid ?? `local-${Math.abs(localId)}-${Date.now()}`;
    const medicalJson = JSON.stringify(medical ?? {});
    const merged: LocalProntuario = {
      id: localId,
      local_uuid: localUuid,
      remote_id: remoteId,
      usuario_id: usuarioId,
      nome: usuario.nome ?? existing?.nome ?? '',
      cpf: usuario.cpf ?? existing?.cpf ?? '',
      nascimento: usuario.nascimento ?? existing?.nascimento ?? null,
      telefone: usuario.telefone ?? existing?.telefone ?? null,
      tipo_sanguineo: fields.tipo_sanguineo ?? null,
      emerg_nome: fields.emerg_nome ?? null,
      emerg_tel: fields.emerg_tel ?? null,
      esposa_nome: fields.esposa_nome ?? null,
      esposa_tel: fields.esposa_tel ?? null,
      plano_nome: fields.plano_nome ?? null,
      plano_numero: fields.plano_numero ?? null,
      sus_numero: fields.sus_numero ?? null,
      medical_json: medicalJson,
      risco: existing?.risco ?? null,
      risco_label: existing?.risco_label ?? null,
      imc: existing?.imc ?? null,
      synced_at: existing?.synced_at ?? null,
      sync_status: 'pending_upload',
      sync_error: null,
      updated_at_local: now,
    };

    await upsertProntuario(db, merged);
    await enqueueProntuarioSync(db, {
      local_id: `prontuario-${localUuid}`,
      prontuario_local_id: localId,
      remote_id: remoteId,
      usuario_id: usuarioId,
      payload_json: JSON.stringify({ fields, medical }),
      created_at: now,
      updated_at: now,
      synced: 0,
    });
    await markHakunaUserHasProntuario(db, usuarioId, remoteId ?? localId);

    const pending = (await getPendingCount(db)) + (await getPendingProntuariosCount(db));
    const prontuarios = await getAllProntuarios(db);
    set({ pendingCount: pending, prontuariosCount: prontuarios.length });
    return merged;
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
