import * as SQLite from 'expo-sqlite';
import { MIGRATIONS, SCHEMA_VERSION } from './schema';

export type Db = SQLite.SQLiteDatabase;
/** Both the database and an exclusive-transaction handle expose these methods. */
export type Q = Pick<SQLite.SQLiteDatabase, 'runAsync' | 'getAllAsync' | 'getFirstAsync'>;

let dbPromise: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  if (!dbPromise) dbPromise = open();
  return dbPromise;
}

async function open(): Promise<Db> {
  const db = await SQLite.openDatabaseAsync('granola.db');
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let v = row?.user_version ?? 0;
  while (v < SCHEMA_VERSION) {
    const next = v + 1;
    const sql = MIGRATIONS[next];
    if (!sql) throw new Error(`Missing migration ${next}`);
    await db.withExclusiveTransactionAsync(async (tx) => {
      await tx.execAsync(sql);
      await tx.execAsync(`PRAGMA user_version = ${next}`);
    });
    v = next;
  }
  return db;
}

/** Run `fn` inside one exclusive transaction: all-or-nothing, no interleaving. */
export async function inTx<T>(fn: (tx: Q) => Promise<T>): Promise<T> {
  const db = await getDb();
  let result!: T;
  await db.withExclusiveTransactionAsync(async (tx) => {
    result = await fn(tx);
  });
  return result;
}
