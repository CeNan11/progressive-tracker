import type { IncomingMessage, ServerResponse } from 'http';
import type { Express } from 'express';
import { createApp } from '../server/src/app';
import { createPostgresDb, getPostgresConnectionString } from '../server/src/db/postgresAdapter';
import { initSchema } from '../server/src/db/schema';
import { seedDatabase } from '../server/src/db/seed';

let cachedApp: Express | null = null;
let initPromise: Promise<Express> | null = null;

async function getInitializedApp(): Promise<Express> {
  if (cachedApp) {
    return cachedApp;
  }

  if (!initPromise) {
    initPromise = (async () => {
      const db = createPostgresDb();
      await initSchema(db);
      await seedDatabase(db);
      const app = createApp(db);
      cachedApp = app;
      return app;
    })().catch((err) => {
      // Allow subsequent requests to retry if cold-start DB connection fails transiently
      initPromise = null;
      cachedApp = null;
      throw err;
    });
  }

  return initPromise;
}

function sendJson(res: ServerResponse, statusCode: number, body: Record<string, unknown>) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const connStr = getPostgresConnectionString();
  if (!connStr) {
    sendJson(res, 503, {
      status: 'unconfigured',
      database: 'none',
      storage: 'unconfigured',
      error:
        'PostgreSQL database is not connected yet. Add Neon or Supabase Postgres in your Vercel project Storage tab (which sets DATABASE_URL / POSTGRES_URL) and redeploy.',
    });
    return;
  }

  try {
    const app = await getInitializedApp();
    app(req as any, res as any);
  } catch (err: any) {
    console.error('Vercel API initialization error:', err);
    sendJson(res, 503, {
      status: 'error',
      database: 'postgres',
      error: err?.message || 'Failed to connect to PostgreSQL database.',
    });
  }
}
