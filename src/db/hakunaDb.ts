import * as SQLite from 'expo-sqlite';

const DB_NAME = 'hakuna.db';
let _db: SQLite.SQLiteDatabase | null = null;
let _dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (_db) return _db;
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

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS prontuarios (
      id           INTEGER PRIMARY KEY NOT NULL,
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
      synced_at    INTEGER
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
  `);

  // Migration for existing installs — silently ignored if columns already exist
  const migrations = [
    'ALTER TABLE atendimentos_queue ADD COLUMN evento_id INTEGER',
    'ALTER TABLE atendimentos_history ADD COLUMN evento_id INTEGER',
    'ALTER TABLE atendimentos_history ADD COLUMN evento_nome TEXT',
    'ALTER TABLE atendimentos_queue ADD COLUMN extended_json TEXT',
    'ALTER TABLE atendimentos_history ADD COLUMN extended_json TEXT',
  ];
  for (const sql of migrations) {
    try { await db.execAsync(sql); } catch {}
  }
}

// ── Prontuários ───────────────────────────────────────────────────

export type LocalProntuario = {
  id: number;
  usuario_id: number;
  nome: string;
  cpf: string;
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
};

export type MedicalData = {
  peso?: string;
  altura?: string;
  observacoes?: string;
  hipertensao?: boolean; hipertensao_detalhe?: string;
  diabetes?: boolean; diabetes_detalhe?: string;
  cardiopatia?: boolean; cardiopatia_detalhe?: string;
  asma?: boolean; asma_detalhe?: string;
  epilepsia?: boolean; epilepsia_detalhe?: string;
  alergias?: boolean; alergias_detalhe?: string;
  cirurgias?: boolean; cirurgias_detalhe?: string;
  medicamentos?: boolean; medicamentos_detalhe?: string;
  outras?: boolean; outras_detalhe?: string;
};

export async function upsertProntuario(db: SQLite.SQLiteDatabase, p: LocalProntuario): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO prontuarios
      (id, usuario_id, nome, cpf, nascimento, telefone, tipo_sanguineo,
       emerg_nome, emerg_tel, esposa_nome, esposa_tel, plano_nome, plano_numero,
       sus_numero, medical_json, risco, risco_label, imc, synced_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      p.id, p.usuario_id, p.nome, p.cpf, p.nascimento, p.telefone, p.tipo_sanguineo,
      p.emerg_nome, p.emerg_tel, p.esposa_nome, p.esposa_tel, p.plano_nome, p.plano_numero,
      p.sus_numero, p.medical_json, p.risco, p.risco_label, p.imc, p.synced_at,
    ],
  );
}

export async function getAllProntuarios(db: SQLite.SQLiteDatabase): Promise<LocalProntuario[]> {
  return db.getAllAsync<LocalProntuario>(
    'SELECT * FROM prontuarios ORDER BY nome ASC',
  );
}

export async function searchProntuarios(db: SQLite.SQLiteDatabase, q: string): Promise<LocalProntuario[]> {
  const like = `%${q}%`;
  return db.getAllAsync<LocalProntuario>(
    'SELECT * FROM prontuarios WHERE nome LIKE ? OR cpf LIKE ? ORDER BY nome ASC',
    [like, like],
  );
}

export async function getProntuarioById(db: SQLite.SQLiteDatabase, id: number): Promise<LocalProntuario | null> {
  return db.getFirstAsync<LocalProntuario>('SELECT * FROM prontuarios WHERE id = ?', [id]);
}

export async function clearProntuarios(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM prontuarios');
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

export async function enqueueAtendimento(db: SQLite.SQLiteDatabase, a: QueuedAtendimento): Promise<void> {
  await db.runAsync(
    `INSERT INTO atendimentos_queue
      (local_id, prontuario_id, exercicio_id, evento_id, queixa, conduta, pa, fc, spo2, temp, obs, extended_json, created_at, synced)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0)`,
    [a.local_id, a.prontuario_id, a.exercicio_id, a.evento_id, a.queixa, a.conduta, a.pa, a.fc, a.spo2, a.temp, a.obs, a.extended_json, a.created_at],
  );
}

export async function getPendingAtendimentos(db: SQLite.SQLiteDatabase): Promise<QueuedAtendimento[]> {
  return db.getAllAsync<QueuedAtendimento>(
    'SELECT * FROM atendimentos_queue WHERE synced = 0 ORDER BY created_at ASC',
  );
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

export async function upsertAtendimentoHistory(db: SQLite.SQLiteDatabase, a: LocalAtendimento): Promise<void> {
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
  return db.getAllAsync<LocalAtendimento>(
    'SELECT * FROM atendimentos_history WHERE prontuario_id = ? ORDER BY created_at DESC',
    [prontuarioId],
  );
}
