import * as SQLite from 'expo-sqlite';
import { encryptLocalField, decryptLocalField } from '@/utils/localEncryption';

const DB_NAME = 'hakuna.db';
let _db: SQLite.SQLiteDatabase | null = null;
let _dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  // Capture into a local before the isDbAlive await: re-reading the mutable
  // _db afterward let a concurrent caller null it out from under us, so this
  // could return null typed as SQLiteDatabase and crash the caller instead
  // of the native handle it was meant to protect against.
  const cached = _db;
  if (cached) {
    if (await isDbAlive(cached)) {
      return cached;
    }
    // The native shared object behind this handle was released (observed on
    // Android as "Cannot use shared object that was already released" out of
    // NativeDatabase.prepareAsync, typically after a dev-client/Fast Refresh
    // bridge reload outlives this module-level singleton) -- drop the stale
    // handle and reopen instead of letting every caller crash on first query.
    _db = null;
    _dbPromise = null;
  }
  if (_dbPromise) return _dbPromise;

  _dbPromise = (async () => {
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    await migrate(db);
    _db = db;
    return db;
  })();

  try {
    return await _dbPromise;
  } catch (error) {
    _dbPromise = null;
    _db = null;
    throw error;
  }
}

async function isDbAlive(db: SQLite.SQLiteDatabase): Promise<boolean> {
  try {
    await db.getFirstAsync('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS prontuarios (
      id           INTEGER PRIMARY KEY NOT NULL,
      local_uuid   TEXT,
      remote_id    INTEGER,
      usuario_id   INTEGER,
      nome         TEXT,
      cpf          TEXT,
      nascimento   TEXT,
      telefone     TEXT,
      tipo_sanguineo TEXT,
      emerg_nome   TEXT,
      emerg_tel    TEXT,
      esposa_nome  TEXT,
      esposa_tel   TEXT,
      plano_nome   TEXT,
      plano_numero TEXT,
      sus_numero   TEXT,
      medical_json TEXT,
      risco        TEXT,
      risco_label  TEXT,
      imc          REAL,
      synced_at    INTEGER,
      sync_status  TEXT,
      sync_error   TEXT,
      updated_at_local TEXT
    );

    CREATE TABLE IF NOT EXISTS hakuna_users (
      usuario_id    INTEGER PRIMARY KEY NOT NULL,
      nome          TEXT,
      cpf           TEXT,
      email         TEXT,
      telefone      TEXT,
      nascimento    TEXT,
      prontuario_id INTEGER,
      synced_at     INTEGER
    );

    CREATE TABLE IF NOT EXISTS exercicios (
      id          INTEGER PRIMARY KEY NOT NULL,
      nome        TEXT,
      status      TEXT,
      data_inicio TEXT,
      data_fim    TEXT
    );

    CREATE TABLE IF NOT EXISTS eventos (
      id   INTEGER PRIMARY KEY NOT NULL,
      nome TEXT,
      fase TEXT
    );

    CREATE TABLE IF NOT EXISTS atendimentos_queue (
      local_id     TEXT PRIMARY KEY NOT NULL,
      prontuario_id INTEGER NOT NULL,
      exercicio_id  INTEGER,
      evento_id     INTEGER,
      queixa       TEXT,
      conduta      TEXT,
      pa           TEXT,
      fc           TEXT,
      spo2         TEXT,
      temp         TEXT,
      obs          TEXT,
      created_at   TEXT NOT NULL,
      synced       INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS atendimentos_history (
      id            INTEGER PRIMARY KEY NOT NULL,
      prontuario_id INTEGER NOT NULL,
      exercicio_id  INTEGER,
      exercicio_nome TEXT,
      evento_id     INTEGER,
      evento_nome   TEXT,
      queixa        TEXT,
      conduta       TEXT,
      pa            TEXT,
      fc            TEXT,
      spo2          TEXT,
      temp          TEXT,
      obs           TEXT,
      hakuna_nome   TEXT,
      created_at    TEXT
    );

    CREATE TABLE IF NOT EXISTS prontuarios_queue (
      local_id             TEXT PRIMARY KEY NOT NULL,
      prontuario_local_id  INTEGER NOT NULL UNIQUE,
      remote_id            INTEGER,
      usuario_id           INTEGER NOT NULL,
      payload_json         TEXT NOT NULL,
      created_at           TEXT NOT NULL,
      updated_at           TEXT NOT NULL,
      synced               INTEGER NOT NULL DEFAULT 0
    );
  `);

  // Migration for existing installs — silently ignored if columns already exist
  const migrations = [
    'ALTER TABLE prontuarios ADD COLUMN local_uuid TEXT',
    'ALTER TABLE prontuarios ADD COLUMN remote_id INTEGER',
    'ALTER TABLE prontuarios ADD COLUMN sync_status TEXT',
    'ALTER TABLE prontuarios ADD COLUMN sync_error TEXT',
    'ALTER TABLE prontuarios ADD COLUMN updated_at_local TEXT',
    'ALTER TABLE atendimentos_queue ADD COLUMN evento_id INTEGER',
    'ALTER TABLE atendimentos_history ADD COLUMN evento_id INTEGER',
    'ALTER TABLE atendimentos_history ADD COLUMN evento_nome TEXT',
    'ALTER TABLE atendimentos_queue ADD COLUMN extended_json TEXT',
    'ALTER TABLE atendimentos_history ADD COLUMN extended_json TEXT',
    'ALTER TABLE hakuna_users ADD COLUMN foto TEXT',
  ];
  for (const sql of migrations) {
    try { await db.execAsync(sql); } catch {}
  }

  await db.execAsync(`
    UPDATE prontuarios
       SET remote_id = COALESCE(remote_id, id),
           local_uuid = COALESCE(local_uuid, 'remote-' || id),
           sync_status = COALESCE(sync_status, 'synced')
     WHERE remote_id IS NULL OR local_uuid IS NULL OR sync_status IS NULL;
  `);
}

// ── Prontuários ───────────────────────────────────────────────────

export type LocalProntuario = {
  id: number;
  local_uuid: string;
  remote_id: number | null;
  usuario_id: number;
  nome: string;
  cpf: string | null;
  nascimento: string | null;
  telefone: string | null;
  tipo_sanguineo: string | null;
  emerg_nome: string | null;
  emerg_tel: string | null;
  esposa_nome: string | null;
  esposa_tel: string | null;
  plano_nome: string | null;
  plano_numero: string | null;
  sus_numero: string | null;
  medical_json: string | null;
  risco: string | null;
  risco_label: string | null;
  imc: number | null;
  synced_at: number | null;
  sync_status: string | null;
  sync_error: string | null;
  updated_at_local: string | null;
};

export type LocalHakunaUser = {
  usuario_id: number;
  nome: string;
  cpf: string | null;
  email: string | null;
  telefone: string | null;
  nascimento: string | null;
  prontuario_id: number | null;
  foto: string | null;
  synced_at: number | null;
};

export type MedicalData = {
  peso?: string | null;
  altura?: string | null;
  observacoes?: string | null;
  hipertensao?: boolean; hipertensao_detalhe?: string | null;
  diabetes?: boolean; diabetes_detalhe?: string | null;
  cardiopatia?: boolean; cardiopatia_detalhe?: string | null;
  asma?: boolean; asma_detalhe?: string | null;
  epilepsia?: boolean; epilepsia_detalhe?: string | null;
  alergias?: boolean; alergias_detalhe?: string | null;
  cirurgias?: boolean; cirurgias_detalhe?: string | null;
  medicamentos?: boolean; medicamentos_detalhe?: string | null;
  outras?: boolean; outras_detalhe?: string | null;
};

// cpf/nome/telefone/nascimento stay plaintext — searchProntuarios() does a LIKE
// search on nome/cpf, and encrypting them (random IV per value) would break
// that without a blind index (same tradeoff being deferred on the backend).
// Health/contact fields below aren't searched, so they're safe to encrypt.
async function encryptProntuarioFields(p: LocalProntuario): Promise<LocalProntuario> {
  return {
    ...p,
    tipo_sanguineo: await encryptLocalField(p.tipo_sanguineo),
    emerg_nome: await encryptLocalField(p.emerg_nome),
    emerg_tel: await encryptLocalField(p.emerg_tel),
    esposa_nome: await encryptLocalField(p.esposa_nome),
    esposa_tel: await encryptLocalField(p.esposa_tel),
    plano_nome: await encryptLocalField(p.plano_nome),
    plano_numero: await encryptLocalField(p.plano_numero),
    sus_numero: await encryptLocalField(p.sus_numero),
    medical_json: await encryptLocalField(p.medical_json),
  };
}

async function decryptProntuarioFields(p: LocalProntuario): Promise<LocalProntuario> {
  return {
    ...p,
    tipo_sanguineo: await decryptLocalField(p.tipo_sanguineo),
    emerg_nome: await decryptLocalField(p.emerg_nome),
    emerg_tel: await decryptLocalField(p.emerg_tel),
    esposa_nome: await decryptLocalField(p.esposa_nome),
    esposa_tel: await decryptLocalField(p.esposa_tel),
    plano_nome: await decryptLocalField(p.plano_nome),
    plano_numero: await decryptLocalField(p.plano_numero),
    sus_numero: await decryptLocalField(p.sus_numero),
    medical_json: await decryptLocalField(p.medical_json),
  };
}

async function decryptProntuarioList(rows: LocalProntuario[]): Promise<LocalProntuario[]> {
  return Promise.all(rows.map(decryptProntuarioFields));
}

export async function upsertProntuario(db: SQLite.SQLiteDatabase, prontuarioInput: LocalProntuario): Promise<void> {
  const p = await encryptProntuarioFields(prontuarioInput);
  await db.runAsync(
    `INSERT OR REPLACE INTO prontuarios
      (id, local_uuid, remote_id, usuario_id, nome, cpf, nascimento, telefone, tipo_sanguineo,
       emerg_nome, emerg_tel, esposa_nome, esposa_tel, plano_nome, plano_numero,
       sus_numero, medical_json, risco, risco_label, imc, synced_at, sync_status, sync_error, updated_at_local)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      p.id, p.local_uuid, p.remote_id, p.usuario_id, p.nome, p.cpf, p.nascimento, p.telefone, p.tipo_sanguineo,
      p.emerg_nome, p.emerg_tel, p.esposa_nome, p.esposa_tel, p.plano_nome, p.plano_numero,
      p.sus_numero, p.medical_json, p.risco, p.risco_label, p.imc, p.synced_at, p.sync_status, p.sync_error, p.updated_at_local,
    ],
  );
}

export async function upsertRemoteProntuario(db: SQLite.SQLiteDatabase, prontuarioInput: LocalProntuario): Promise<void> {
  const existing = await db.getFirstAsync<{ id: number; sync_status: string | null }>(
    'SELECT id, sync_status FROM prontuarios WHERE remote_id = ? OR id = ? LIMIT 1',
    [prontuarioInput.remote_id ?? prontuarioInput.id, prontuarioInput.id],
  );

  if (!existing) {
    await upsertProntuario(db, prontuarioInput);
    return;
  }

  if ((existing.sync_status ?? '').startsWith('pending')) {
    await db.runAsync('UPDATE prontuarios SET synced_at = ? WHERE id = ?', [prontuarioInput.synced_at, existing.id]);
    return;
  }

  const p = await encryptProntuarioFields(prontuarioInput);
  await db.runAsync(
    `UPDATE prontuarios
        SET local_uuid = ?, remote_id = ?, usuario_id = ?, nome = ?, cpf = ?, nascimento = ?, telefone = ?,
            tipo_sanguineo = ?, emerg_nome = ?, emerg_tel = ?, esposa_nome = ?, esposa_tel = ?, plano_nome = ?,
            plano_numero = ?, sus_numero = ?, medical_json = ?, risco = ?, risco_label = ?, imc = ?, synced_at = ?,
            sync_status = 'synced', sync_error = NULL
      WHERE id = ?`,
    [
      p.local_uuid, p.remote_id, p.usuario_id, p.nome, p.cpf, p.nascimento, p.telefone,
      p.tipo_sanguineo, p.emerg_nome, p.emerg_tel, p.esposa_nome, p.esposa_tel, p.plano_nome,
      p.plano_numero, p.sus_numero, p.medical_json, p.risco, p.risco_label, p.imc, p.synced_at,
      existing.id,
    ],
  );
}

export async function getAllProntuarios(db: SQLite.SQLiteDatabase): Promise<LocalProntuario[]> {
  const rows = await db.getAllAsync<LocalProntuario>(
    'SELECT * FROM prontuarios ORDER BY nome ASC',
  );
  return decryptProntuarioList(rows);
}

export async function searchProntuarios(db: SQLite.SQLiteDatabase, q: string): Promise<LocalProntuario[]> {
  const like = `%${q}%`;
  const rows = await db.getAllAsync<LocalProntuario>(
    'SELECT * FROM prontuarios WHERE nome LIKE ? OR cpf LIKE ? ORDER BY nome ASC',
    [like, like],
  );
  return decryptProntuarioList(rows);
}

export async function getProntuarioById(db: SQLite.SQLiteDatabase, id: number): Promise<LocalProntuario | null> {
  const row = await db.getFirstAsync<LocalProntuario>('SELECT * FROM prontuarios WHERE id = ?', [id]);
  return row ? decryptProntuarioFields(row) : null;
}

export async function clearProntuarios(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.runAsync(
    `DELETE FROM prontuarios
      WHERE (sync_status IS NULL OR sync_status = 'synced')
        AND (remote_id IS NULL OR id = remote_id)`,
  );
}

export async function upsertHakunaUser(db: SQLite.SQLiteDatabase, user: LocalHakunaUser): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO hakuna_users
      (usuario_id, nome, cpf, email, telefone, nascimento, prontuario_id, foto, synced_at)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [
      user.usuario_id, user.nome, user.cpf, user.email, user.telefone, user.nascimento, user.prontuario_id, user.foto, user.synced_at,
    ],
  );
}

export async function clearHakunaUsers(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM hakuna_users');
}

export async function searchHakunaUsers(db: SQLite.SQLiteDatabase, q: string): Promise<LocalHakunaUser[]> {
  const like = `%${q}%`;
  return db.getAllAsync<LocalHakunaUser>(
    `SELECT * FROM hakuna_users
      WHERE nome LIKE ? OR cpf LIKE ? OR email LIKE ?
      ORDER BY nome ASC`,
    [like, like, like],
  );
}

export async function getHakunaUserById(db: SQLite.SQLiteDatabase, usuarioId: number): Promise<LocalHakunaUser | null> {
  return db.getFirstAsync<LocalHakunaUser>('SELECT * FROM hakuna_users WHERE usuario_id = ?', [usuarioId]);
}

export async function markHakunaUserHasProntuario(db: SQLite.SQLiteDatabase, usuarioId: number, prontuarioId: number | null): Promise<void> {
  await db.runAsync('UPDATE hakuna_users SET prontuario_id = ? WHERE usuario_id = ?', [prontuarioId, usuarioId]);
}

// ── Exercícios ────────────────────────────────────────────────────

export type LocalExercicio = {
  id: number;
  nome: string;
  status: string | null;
  data_inicio: string | null;
  data_fim: string | null;
};

export async function upsertExercicio(db: SQLite.SQLiteDatabase, ex: LocalExercicio): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO exercicios (id, nome, status, data_inicio, data_fim)
     VALUES (?,?,?,?,?)`,
    [ex.id, ex.nome, ex.status, ex.data_inicio, ex.data_fim],
  );
}

export async function getAllExercicios(db: SQLite.SQLiteDatabase): Promise<LocalExercicio[]> {
  return db.getAllAsync<LocalExercicio>('SELECT * FROM exercicios ORDER BY id DESC');
}

export async function clearExercicios(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM exercicios');
}

// ── Eventos ───────────────────────────────────────────────────────

export type LocalEvento = {
  id: number;
  nome: string;
  fase: string | null;
};

export async function upsertEvento(db: SQLite.SQLiteDatabase, ev: LocalEvento): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO eventos (id, nome, fase) VALUES (?,?,?)`,
    [ev.id, ev.nome, ev.fase],
  );
}

export async function getAllEventos(db: SQLite.SQLiteDatabase): Promise<LocalEvento[]> {
  return db.getAllAsync<LocalEvento>('SELECT * FROM eventos ORDER BY id DESC');
}

export async function clearEventos(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM eventos');
}

export async function clearHakunaSessionData(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    DELETE FROM prontuarios_queue;
    DELETE FROM atendimentos_queue;
    DELETE FROM atendimentos_history;
    DELETE FROM prontuarios;
    DELETE FROM hakuna_users;
    DELETE FROM exercicios;
    DELETE FROM eventos;
  `);
}

// ── Atendimentos queue ────────────────────────────────────────────

export type ExtendedAtendimento = {
  crm?: string;
  tipo_atendimento?: string;
  tipo_atendimento_outros?: string;
  motivos?: string[];
  motivo_especifique?: string;
  avaliacao_inicial?: Record<string, boolean>;
  march_m?: { ausente?: boolean; presente?: boolean; descricao?: string };
  march_a?: Record<string, boolean>;
  march_r?: Record<string, boolean>;
  march_c?: Record<string, boolean | string | Record<string, boolean>>;
  march_h?: Record<string, boolean>;
  intervencoes?: Record<string, Record<string, boolean | string>>;
  avaliacao_secundaria?: Record<string, string>;
  exame_fisico?: Record<string, { normal?: boolean; obs?: string } | string>;
  vitais?: { fr?: string; hgt?: string; gcs?: string };
  desfecho?: string;
  encaminhamento?: string;
  evolucao?: string;
  avaliacao_fechamento?: string;
  obs_complementares?: string;
};

export type QueuedAtendimento = {
  local_id: string;
  prontuario_id: number;
  exercicio_id: number | null;
  evento_id: number | null;
  queixa: string;
  conduta: string;
  pa: string;
  fc: string;
  spo2: string;
  temp: string;
  obs: string;
  extended_json: string | null;
  created_at: string;
  synced: number;
};

export type QueuedProntuario = {
  local_id: string;
  prontuario_local_id: number;
  remote_id: number | null;
  usuario_id: number;
  payload_json: string;
  created_at: string;
  updated_at: string;
  synced: number;
};

// Clinical encounter fields — encrypted at rest, but decrypted back to plain
// values by getPendingAtendimentos()/getAtendimentosForProntuario() since
// callers (sync upload, history screens) consume them as real strings/JSON.
async function encryptAtendimentoFields<T extends {
  queixa: string | null; conduta: string | null; pa: string | null; fc: string | null;
  spo2: string | null; temp: string | null; obs: string | null; extended_json: string | null;
}>(a: T): Promise<T> {
  return {
    ...a,
    queixa: await encryptLocalField(a.queixa),
    conduta: await encryptLocalField(a.conduta),
    pa: await encryptLocalField(a.pa),
    fc: await encryptLocalField(a.fc),
    spo2: await encryptLocalField(a.spo2),
    temp: await encryptLocalField(a.temp),
    obs: await encryptLocalField(a.obs),
    extended_json: await encryptLocalField(a.extended_json),
  };
}

async function decryptAtendimentoFields<T extends {
  queixa: string | null; conduta: string | null; pa: string | null; fc: string | null;
  spo2: string | null; temp: string | null; obs: string | null; extended_json: string | null;
}>(a: T): Promise<T> {
  return {
    ...a,
    queixa: await decryptLocalField(a.queixa),
    conduta: await decryptLocalField(a.conduta),
    pa: await decryptLocalField(a.pa),
    fc: await decryptLocalField(a.fc),
    spo2: await decryptLocalField(a.spo2),
    temp: await decryptLocalField(a.temp),
    obs: await decryptLocalField(a.obs),
    extended_json: await decryptLocalField(a.extended_json),
  };
}

export async function enqueueAtendimento(db: SQLite.SQLiteDatabase, atendimentoInput: QueuedAtendimento): Promise<void> {
  const a = await encryptAtendimentoFields(atendimentoInput);
  await db.runAsync(
    `INSERT INTO atendimentos_queue
      (local_id, prontuario_id, exercicio_id, evento_id, queixa, conduta, pa, fc, spo2, temp, obs, extended_json, created_at, synced)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0)`,
    [a.local_id, a.prontuario_id, a.exercicio_id, a.evento_id, a.queixa, a.conduta, a.pa, a.fc, a.spo2, a.temp, a.obs, a.extended_json, a.created_at],
  );
}

export async function getPendingAtendimentos(db: SQLite.SQLiteDatabase): Promise<QueuedAtendimento[]> {
  const rows = await db.getAllAsync<QueuedAtendimento>(
    'SELECT * FROM atendimentos_queue WHERE synced = 0 ORDER BY created_at ASC',
  );
  return Promise.all(rows.map(decryptAtendimentoFields));
}

export async function enqueueProntuarioSync(db: SQLite.SQLiteDatabase, item: QueuedProntuario): Promise<void> {
  const payloadJson = await encryptLocalField(item.payload_json);
  await db.runAsync(
    `INSERT OR REPLACE INTO prontuarios_queue
      (local_id, prontuario_local_id, remote_id, usuario_id, payload_json, created_at, updated_at, synced)
     VALUES (?,?,?,?,?,?,?,0)`,
    [
      item.local_id,
      item.prontuario_local_id,
      item.remote_id,
      item.usuario_id,
      payloadJson,
      item.created_at,
      item.updated_at,
    ],
  );
}

export async function getPendingProntuarios(db: SQLite.SQLiteDatabase): Promise<QueuedProntuario[]> {
  const rows = await db.getAllAsync<QueuedProntuario>(
    'SELECT * FROM prontuarios_queue WHERE synced = 0 ORDER BY updated_at ASC',
  );
  return Promise.all(rows.map(async (row) => ({
    ...row,
    payload_json: (await decryptLocalField(row.payload_json)) ?? row.payload_json,
  })));
}

export async function markProntuarioSynced(
  db: SQLite.SQLiteDatabase,
  params: { localId: string; remoteId: number; syncedAt: number; prontuarioLocalId: number; updatedAtLocal?: string | null },
): Promise<void> {
  await db.runAsync('UPDATE prontuarios_queue SET synced = 1, remote_id = ? WHERE local_id = ?', [params.remoteId, params.localId]);
  await db.runAsync(
    `UPDATE prontuarios
        SET remote_id = ?, synced_at = ?, sync_status = 'synced', sync_error = NULL, updated_at_local = ?
      WHERE id = ?`,
    [params.remoteId, params.syncedAt, params.updatedAtLocal ?? null, params.prontuarioLocalId],
  );
}

export async function updateProntuarioSyncError(db: SQLite.SQLiteDatabase, prontuarioLocalId: number, message: string): Promise<void> {
  await db.runAsync(
    "UPDATE prontuarios SET sync_status = 'pending_error', sync_error = ? WHERE id = ?",
    [message, prontuarioLocalId],
  );
}

export async function getPendingProntuariosCount(db: SQLite.SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM prontuarios_queue WHERE synced = 0',
  );
  return row?.count ?? 0;
}

export async function markAtendimentoSynced(db: SQLite.SQLiteDatabase, localId: string): Promise<void> {
  await db.runAsync('UPDATE atendimentos_queue SET synced = 1 WHERE local_id = ?', [localId]);
}

export async function getPendingCount(db: SQLite.SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM atendimentos_queue WHERE synced = 0',
  );
  return row?.count ?? 0;
}

// ── Atendimentos history ──────────────────────────────────────────

export type LocalAtendimento = {
  id: number;
  prontuario_id: number;
  exercicio_id: number | null;
  exercicio_nome: string | null;
  evento_id: number | null;
  evento_nome: string | null;
  queixa: string | null;
  conduta: string | null;
  pa: string | null;
  fc: string | null;
  spo2: string | null;
  temp: string | null;
  obs: string | null;
  extended_json: string | null;
  hakuna_nome: string | null;
  created_at: string | null;
};

export async function upsertAtendimentoHistory(db: SQLite.SQLiteDatabase, atendimentoInput: LocalAtendimento): Promise<void> {
  const a = await encryptAtendimentoFields(atendimentoInput);
  await db.runAsync(
    `INSERT OR REPLACE INTO atendimentos_history
      (id, prontuario_id, exercicio_id, exercicio_nome, evento_id, evento_nome,
       queixa, conduta, pa, fc, spo2, temp, obs, extended_json, hakuna_nome, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      a.id, a.prontuario_id, a.exercicio_id, a.exercicio_nome,
      a.evento_id, a.evento_nome,
      a.queixa, a.conduta, a.pa, a.fc, a.spo2, a.temp, a.obs, a.extended_json, a.hakuna_nome, a.created_at,
    ],
  );
}

export async function getAtendimentosForProntuario(db: SQLite.SQLiteDatabase, prontuarioId: number): Promise<LocalAtendimento[]> {
  const rows = await db.getAllAsync<LocalAtendimento>(
    'SELECT * FROM atendimentos_history WHERE prontuario_id = ? ORDER BY created_at DESC',
    [prontuarioId],
  );
  return Promise.all(rows.map(decryptAtendimentoFields));
}
