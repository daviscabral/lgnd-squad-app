import * as SQLite from 'expo-sqlite';

const DB_NAME = 'operational-cache.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function openDb(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS operational_cache (
      cache_key TEXT PRIMARY KEY NOT NULL,
      payload   TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  return db;
}

async function isDbAlive(db: SQLite.SQLiteDatabase): Promise<boolean> {
  try {
    await db.getFirstAsync('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbPromise) {
    const db = await dbPromise;
    // Same class of failure as hakunaDb.ts's getDb() -- the native shared
    // object behind this handle can be released (dev-client/Fast Refresh
    // bridge reload outliving this module-level singleton) while the promise
    // itself stays cached and resolved, so a live-check is needed too.
    if (await isDbAlive(db)) {
      return db;
    }
    dbPromise = null;
  }

  dbPromise = openDb();

  try {
    return await dbPromise;
  } catch (error) {
    // Don't leave a permanently-rejected promise cached -- the next call
    // should get a fresh open attempt instead of replaying the same failure
    // forever (matches hakunaDb.ts's getDb()).
    dbPromise = null;
    throw error;
  }
}

export async function readOperationalCache<T>(key: string): Promise<T | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ payload: string }>(
    'SELECT payload FROM operational_cache WHERE cache_key = ? LIMIT 1',
    [key],
  );

  if (!row?.payload) {
    return null;
  }

  try {
    return JSON.parse(row.payload) as T;
  } catch {
    return null;
  }
}

export async function writeOperationalCache(key: string, payload: unknown): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO operational_cache (cache_key, payload, updated_at)
     VALUES (?, ?, CURRENT_TIMESTAMP)`,
    [key, JSON.stringify(payload)],
  );
}

export async function clearOperationalCache(): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM operational_cache');
}
