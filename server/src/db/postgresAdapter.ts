import { Pool, PoolClient, types } from 'pg';
import { DbClient } from './types';

// Ensure Postgres BIGINT (OID 20) and NUMERIC (OID 1700) are parsed as JS numbers
types.setTypeParser(20, (val: string) => parseInt(val, 10));
types.setTypeParser(1700, (val: string) => parseFloat(val));

const SEQUENCE_TABLES = [
  'users',
  'workout_templates',
  'scheduled_workouts',
  'exercises',
  'template_exercises',
  'workout_sessions',
  'exercise_logs',
  'set_logs',
];

export function getPostgresConnectionString(): string | null {
  const candidates = [
    process.env.NETLIFY_DATABASE_URL,
    process.env.NETLIFY_DATABASE_URL_UNPOOLED,
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.SUPABASE_DB_URL,
  ];
  const found = candidates.find((v) => typeof v === 'string' && v.trim().length > 0);
  return found ? found.trim() : null;
}

/**
 * Safely converts SQLite-style `?` parameter placeholders to PostgreSQL `$1, $2, ...`,
 * skipping any `?` inside single-quoted string literals.
 */
export function convertPlaceholdersToPg(sql: string): string {
  let result = '';
  let paramIndex = 1;
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      result += ch;
      if (inSingleQuote && sql[i + 1] === "'") {
        // Escaped single quote inside string literal
        result += sql[++i];
      } else {
        inSingleQuote = !inSingleQuote;
      }
    } else if (ch === '?' && !inSingleQuote) {
      result += `$${paramIndex++}`;
    } else {
      result += ch;
    }
  }

  return result;
}

function shouldUseSsl(connectionString: string): boolean | { rejectUnauthorized: boolean } {
  const lower = connectionString.toLowerCase();
  if (lower.includes('sslmode=disable')) {
    return false;
  }
  if (lower.includes('localhost') || lower.includes('127.0.0.1')) {
    return false;
  }
  return { rejectUnauthorized: false };
}

class PostgresClientWrapper implements DbClient {
  public readonly dialect = 'postgres' as const;

  constructor(private readonly executor: Pool | PoolClient, private readonly pool: Pool) {}

  async queryAll<T = any>(sql: string, params: any[] = []): Promise<T[]> {
    const pgSql = convertPlaceholdersToPg(sql);
    const res = await this.executor.query(pgSql, params);
    return res.rows as T[];
  }

  async queryOne<T = any>(sql: string, params: any[] = []): Promise<T | undefined> {
    const rows = await this.queryAll<T>(sql, params);
    return rows[0];
  }

  async execute(sql: string, params: any[] = []): Promise<{ rowCount: number }> {
    const pgSql = convertPlaceholdersToPg(sql);
    const res = await this.executor.query(pgSql, params);
    return { rowCount: res.rowCount ?? 0 };
  }

  async execRaw(sql: string): Promise<void> {
    await this.executor.query(sql);
  }

  async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    // If already running inside a transaction client, reuse it
    if (this.executor !== this.pool) {
      return fn(this);
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const txWrapper = new PostgresClientWrapper(client, this.pool);
      const result = await fn(txWrapper);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async syncSequences(): Promise<void> {
    for (const table of SEQUENCE_TABLES) {
      await this.executor.query(
        `SELECT setval(
          pg_get_serial_sequence($1, 'id'),
          COALESCE((SELECT MAX(id) FROM ${table}), 1),
          (SELECT COUNT(*) > 0 FROM ${table})
        )`,
        [table]
      );
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

let cachedPool: Pool | null = null;
let cachedConnStr: string | null = null;

export function createPostgresDb(connectionString?: string): DbClient {
  const connStr = connectionString || getPostgresConnectionString();
  if (!connStr) {
    throw new Error(
      'Missing PostgreSQL connection string (DATABASE_URL or POSTGRES_URL).'
    );
  }

  if (!cachedPool || cachedConnStr !== connStr) {
    cachedConnStr = connStr;
    cachedPool = new Pool({
      connectionString: connStr,
      ssl: shouldUseSsl(connStr),
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
  }

  return new PostgresClientWrapper(cachedPool, cachedPool);
}
