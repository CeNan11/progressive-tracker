import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { DbClient } from './types';

export function createSqliteDb(customPath?: string): DbClient {
  const dbDir = path.resolve(__dirname, '../../data');
  if (!customPath && !fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  const dbPath = customPath || path.join(dbDir, 'tracker.db');
  const rawDb = new Database(dbPath);

  rawDb.pragma('journal_mode = WAL');
  rawDb.pragma('foreign_keys = ON');

  // Serialize transactions so async transaction callbacks never overlap on the single SQLite connection
  let txQueue: Promise<void> = Promise.resolve();
  let inTransaction = false;

  const client: DbClient = {
    dialect: 'sqlite',

    async queryAll<T = any>(sql: string, params: any[] = []): Promise<T[]> {
      return rawDb.prepare(sql).all(...params) as T[];
    },

    async queryOne<T = any>(sql: string, params: any[] = []): Promise<T | undefined> {
      return rawDb.prepare(sql).get(...params) as T | undefined;
    },

    async execute(sql: string, params: any[] = []): Promise<{ rowCount: number }> {
      const info = rawDb.prepare(sql).run(...params);
      return { rowCount: info.changes };
    },

    async execRaw(sql: string): Promise<void> {
      rawDb.exec(sql);
    },

    async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
      if (inTransaction) {
        return fn(client);
      }

      let releaseLock!: () => void;
      const previousLock = txQueue;
      txQueue = new Promise<void>((resolve) => {
        releaseLock = resolve;
      });

      await previousLock;
      inTransaction = true;
      rawDb.exec('BEGIN IMMEDIATE');
      try {
        const result = await fn(client);
        rawDb.exec('COMMIT');
        return result;
      } catch (err) {
        try {
          rawDb.exec('ROLLBACK');
        } catch {
          // Ignore rollback failure if transaction already aborted
        }
        throw err;
      } finally {
        inTransaction = false;
        releaseLock();
      }
    },

    async close(): Promise<void> {
      rawDb.close();
    },
  };

  return client;
}
