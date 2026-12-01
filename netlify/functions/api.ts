import serverless from 'serverless-http';
import type { Express } from 'express';
import { createApp } from '../../server/src/app';
import { createPostgresDb, getPostgresConnectionString } from '../../server/src/db/postgresAdapter';
import { initSchema } from '../../server/src/db/schema';
import { seedDatabase } from '../../server/src/db/seed';

let cachedHandler: ReturnType<typeof serverless> | null = null;
let initPromise: Promise<ReturnType<typeof serverless>> | null = null;

async function getInitializedHandler(): Promise<ReturnType<typeof serverless>> {
  if (cachedHandler) {
    return cachedHandler;
  }

  if (!initPromise) {
    initPromise = (async () => {
      const db = createPostgresDb();
      await initSchema(db);
      await seedDatabase(db);
      const app: Express = createApp(db);
      const wrapped = serverless(app);
      cachedHandler = wrapped;
      return wrapped;
    })().catch((err) => {
      initPromise = null;
      cachedHandler = null;
      throw err;
    });
  }

  return initPromise;
}

function normalizePath(rawPath: string | undefined): string {
  if (!rawPath) return '/api/health';
  if (rawPath.startsWith('/.netlify/functions/api')) {
    const rest = rawPath.slice('/.netlify/functions/api'.length);
    if (rest.startsWith('/api')) return rest;
    return `/api${rest.startsWith('/') ? rest : `/${rest}`}`;
  }
  return rawPath;
}

export const handler = async (event: any, context: any) => {
  if (context) {
    context.callbackWaitsForEmptyEventLoop = false;
  }

  const connStr = getPostgresConnectionString();
  if (!connStr) {
    return {
      statusCode: 503,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
      body: JSON.stringify({
        status: 'unconfigured',
        database: 'none',
        storage: 'unconfigured',
        error:
          'PostgreSQL database is not connected yet. Connect Neon Postgres (or set DATABASE_URL / NETLIFY_DATABASE_URL in Netlify Site Configuration → Environment variables) and redeploy.',
      }),
    };
  }

  try {
    const fn = await getInitializedHandler();
    const normalizedEvent = {
      ...event,
      path: normalizePath(event?.path),
    };
    return await fn(normalizedEvent, context);
  } catch (err: any) {
    console.error('Netlify API initialization error:', err);
    return {
      statusCode: 503,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
      body: JSON.stringify({
        status: 'error',
        database: 'postgres',
        error: err?.message || 'Failed to connect to PostgreSQL database.',
      }),
    };
  }
};
