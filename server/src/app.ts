import express, { Express } from 'express';
import cors from 'cors';
import { DbClient } from './db/types';
import { requireAuth } from './services/authService';
import { createAuthRouter } from './routes/auth';
import { createExercisesRouter } from './routes/exercises';
import { createTemplatesRouter } from './routes/templates';
import { createScheduleRouter } from './routes/schedule';
import { createWorkoutsRouter } from './routes/workouts';
import { createStatsRouter } from './routes/stats';
import { createSettingsRouter } from './routes/settings';

export function createApp(db: DbClient): Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  // Prevent stale browser/edge caching so multiple devices always see fresh synced data
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  // Public health check endpoint
  app.get('/api/health', async (_req, res) => {
    try {
      await db.queryOne('SELECT 1 as ok');
      res.json({
        status: 'ok',
        database: db.dialect,
        storage: db.dialect === 'postgres' ? 'cloud_postgres' : 'local_sqlite',
        auth: true,
        time: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(503).json({
        status: 'error',
        database: db.dialect,
        error: err.message,
      });
    }
  });

  // Public authentication routes (login, register, claim-owner, status, logout)
  app.use('/api/auth', createAuthRouter(db));

  // Protected per-user API routes (strict multi-user data isolation)
  const authGuard = requireAuth(db);
  app.use('/api/exercises', authGuard, createExercisesRouter(db));
  app.use('/api/templates', authGuard, createTemplatesRouter(db));
  app.use('/api/schedule', authGuard, createScheduleRouter(db));
  app.use('/api/workouts', authGuard, createWorkoutsRouter(db));
  app.use('/api/stats', authGuard, createStatsRouter(db));
  app.use('/api/settings', authGuard, createSettingsRouter(db));

  return app;
}
