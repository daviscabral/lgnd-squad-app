import * as SQLite from 'expo-sqlite';

const DB_NAME = 'operational-cache.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS operational_cache (
          cache_key TEXT PRIMARY KEY NOT NULL,
          payload   TEXT NOT NULL,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);
      return db;
    })();
  }

  return dbPromise;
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
