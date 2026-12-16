import type { SQLiteDatabase } from 'expo-sqlite';

import { migrate } from './migrations.ts';

type ReadConnection = Pick<SQLiteDatabase, 'getFirstAsync' | 'getAllAsync'>;
type WriteConnection = ReadConnection & Pick<SQLiteDatabase, 'runAsync'>;

export function createDatabase(open: () => Promise<SQLiteDatabase>) {
  let connection: SQLiteDatabase | undefined;
  let tail = Promise.resolve();

  async function connect(): Promise<SQLiteDatabase> {
    if (connection) {
      return connection;
    }

    const db = await open();
    try {
      const journal = await db.getFirstAsync<{ journal_mode: string }>('PRAGMA journal_mode = WAL');
      await db.execAsync('PRAGMA foreign_keys = ON');
      const foreignKeys = await db.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys');
      if (journal?.journal_mode !== 'wal' || foreignKeys?.foreign_keys !== 1) {
        throw new Error('Nie udało się skonfigurować SQLite.');
      }

      await migrate(db);
      connection = db;
      return db;
    } catch (error) {
      await db.closeAsync().catch((closeError) => {
        console.error('Nie udało się zamknąć połączenia SQLite.', closeError);
      });
      throw error;
    }
  }

  function enqueue<T>(operation: (db: SQLiteDatabase) => Promise<T>): Promise<T> {
    const result = tail.then(async () => operation(await connect()));
    tail = result.then(() => undefined, () => undefined);
    return result;
  }

  return {
    ready: () => enqueue(async () => undefined),
    read: <T>(query: (db: ReadConnection) => Promise<T>) => enqueue(query),
    transaction: <T>(operation: (db: WriteConnection) => Promise<T>) =>
      enqueue(async (db) => {
        // Use the provided connection inside the callback, since the queue is locked until commit or rollback.
        let result!: T;
        await db.withTransactionAsync(async () => {
          result = await operation(db);
        });
        return result;
      }),
  };
}
