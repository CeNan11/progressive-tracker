export type DbDialect = 'postgres' | 'sqlite';

export interface DbClient {
  readonly dialect: DbDialect;
  queryAll<T = any>(sql: string, params?: any[]): Promise<T[]>;
  queryOne<T = any>(sql: string, params?: any[]): Promise<T | undefined>;
  execute(sql: string, params?: any[]): Promise<{ rowCount: number }>;
  execRaw(sql: string): Promise<void>;
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
  syncSequences?(): Promise<void>;
  close?(): Promise<void>;
}
