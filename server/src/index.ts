import { createApp } from './app';
import { initSchema } from './db/schema';
import { seedDatabase } from './db/seed';
import { createPostgresDb, getPostgresConnectionString } from './db/postgresAdapter';
import { createSqliteDb } from './db/sqliteAdapter';

const PORT = process.env.PORT || 5000;

async function startServer() {
  const pgUrl = getPostgresConnectionString();
  const db = pgUrl ? createPostgresDb(pgUrl) : createSqliteDb();

  await initSchema(db);
  await seedDatabase(db);

  const app = createApp(db);

  const server = app.listen(PORT, () => {
    console.log(
      `Server listening on http://localhost:${PORT} (database: ${db.dialect})`
    );
  });

  const shutdown = () => {
    server.close(async () => {
      await db.close?.().catch(() => {});
      console.log('Server process terminated');
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
