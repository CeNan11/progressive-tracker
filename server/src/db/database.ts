import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DB_DIR = path.resolve(__dirname, '../../data');
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

const DB_PATH = path.join(DB_DIR, 'tracker.db');

export const db = new Database(DB_PATH);

// Configure database for performance and referential integrity
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  const localSchemaPath = path.resolve(__dirname, 'schema.sql');
  const srcSchemaPath = path.resolve(__dirname, '../../src/db/schema.sql');
  const schemaPath = fs.existsSync(localSchemaPath) ? localSchemaPath : srcSchemaPath;
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schemaSql);
}

export default db;
