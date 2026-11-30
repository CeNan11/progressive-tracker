import { DbClient } from './types';

export const SQLITE_SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS workout_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS scheduled_workouts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id INTEGER REFERENCES workout_templates(id) ON DELETE SET NULL,
  cycle_order INTEGER NOT NULL UNIQUE,
  workout_type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  muscle_group TEXT NOT NULL,
  default_weight REAL NOT NULL DEFAULT 10.0,
  target_min_reps INTEGER NOT NULL DEFAULT 8,
  target_max_reps INTEGER NOT NULL DEFAULT 12,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS template_exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id INTEGER NOT NULL REFERENCES workout_templates(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  exercise_order INTEGER NOT NULL,
  default_sets INTEGER NOT NULL DEFAULT 3,
  UNIQUE(template_id, exercise_id),
  UNIQUE(template_id, exercise_order)
);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id INTEGER REFERENCES workout_templates(id) ON DELETE SET NULL,
  workout_type TEXT NOT NULL,
  workout_date TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT,
  duration_minutes INTEGER DEFAULT 0,
  status TEXT NOT NULL CHECK(status IN ('in_progress', 'completed', 'skipped', 'rest')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS exercise_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
  weight_used REAL NOT NULL,
  exercise_order INTEGER NOT NULL,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS set_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exercise_log_id INTEGER NOT NULL REFERENCES exercise_logs(id) ON DELETE CASCADE,
  set_number INTEGER NOT NULL,
  repetitions INTEGER NOT NULL CHECK(repetitions >= 0),
  UNIQUE(exercise_log_id, set_number)
);

CREATE INDEX IF NOT EXISTS idx_sessions_date ON workout_sessions(workout_date);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON workout_sessions(status);
CREATE INDEX IF NOT EXISTS idx_exercise_logs_session ON exercise_logs(session_id);
CREATE INDEX IF NOT EXISTS idx_exercise_logs_exercise ON exercise_logs(exercise_id);
CREATE INDEX IF NOT EXISTS idx_set_logs_exercise_log ON set_logs(exercise_log_id);
`;

export const POSTGRES_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS')
);

CREATE TABLE IF NOT EXISTS workout_templates (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS')
);

CREATE TABLE IF NOT EXISTS scheduled_workouts (
  id SERIAL PRIMARY KEY,
  template_id INTEGER REFERENCES workout_templates(id) ON DELETE SET NULL,
  cycle_order INTEGER NOT NULL UNIQUE,
  workout_type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exercises (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  muscle_group TEXT NOT NULL,
  default_weight DOUBLE PRECISION NOT NULL DEFAULT 10.0,
  target_min_reps INTEGER NOT NULL DEFAULT 8,
  target_max_reps INTEGER NOT NULL DEFAULT 12,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS')
);

CREATE TABLE IF NOT EXISTS template_exercises (
  id SERIAL PRIMARY KEY,
  template_id INTEGER NOT NULL REFERENCES workout_templates(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  exercise_order INTEGER NOT NULL,
  default_sets INTEGER NOT NULL DEFAULT 3,
  UNIQUE(template_id, exercise_id),
  UNIQUE(template_id, exercise_order)
);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id SERIAL PRIMARY KEY,
  template_id INTEGER REFERENCES workout_templates(id) ON DELETE SET NULL,
  workout_type TEXT NOT NULL,
  workout_date TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT,
  duration_minutes INTEGER DEFAULT 0,
  status TEXT NOT NULL CHECK(status IN ('in_progress', 'completed', 'skipped', 'rest')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS')
);

CREATE TABLE IF NOT EXISTS exercise_logs (
  id SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
  weight_used DOUBLE PRECISION NOT NULL,
  exercise_order INTEGER NOT NULL,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS set_logs (
  id SERIAL PRIMARY KEY,
  exercise_log_id INTEGER NOT NULL REFERENCES exercise_logs(id) ON DELETE CASCADE,
  set_number INTEGER NOT NULL,
  repetitions INTEGER NOT NULL CHECK(repetitions >= 0),
  UNIQUE(exercise_log_id, set_number)
);

CREATE INDEX IF NOT EXISTS idx_sessions_date ON workout_sessions(workout_date);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON workout_sessions(status);
CREATE INDEX IF NOT EXISTS idx_exercise_logs_session ON exercise_logs(session_id);
CREATE INDEX IF NOT EXISTS idx_exercise_logs_exercise ON exercise_logs(exercise_id);
CREATE INDEX IF NOT EXISTS idx_set_logs_exercise_log ON set_logs(exercise_log_id);
`;

export async function initSchema(db: DbClient): Promise<void> {
  const sql = db.dialect === 'postgres' ? POSTGRES_SCHEMA_SQL : SQLITE_SCHEMA_SQL;
  await db.execRaw(sql);
}
