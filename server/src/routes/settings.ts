import { Router, Request, Response } from 'express';
import db from '../db/database';
import { seedDatabase } from '../db/seed';
import { getLocalDateString } from '../utils/date';

const router = Router();

// GET export full data as JSON
router.get('/export', (_req: Request, res: Response) => {
  try {
    const users = db.prepare('SELECT * FROM users').all();
    const templates = db.prepare('SELECT * FROM workout_templates').all();
    const scheduledWorkouts = db.prepare('SELECT * FROM scheduled_workouts').all();
    const exercises = db.prepare('SELECT * FROM exercises').all();
    const templateExercises = db.prepare('SELECT * FROM template_exercises').all();
    const sessions = db.prepare('SELECT * FROM workout_sessions').all();
    const exerciseLogs = db.prepare('SELECT * FROM exercise_logs').all();
    const setLogs = db.prepare('SELECT * FROM set_logs').all();

    const exportData = {
      version: '1.0',
      exported_at: new Date().toISOString(),
      data: {
        users,
        templates,
        scheduled_workouts: scheduledWorkouts,
        exercises,
        template_exercises: templateExercises,
        workout_sessions: sessions,
        exercise_logs: exerciseLogs,
        set_logs: setLogs,
      },
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=progressive_tracker_export_${getLocalDateString()}.json`);
    res.json(exportData);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST import full data from JSON export
router.post('/import', (req: Request, res: Response) => {
  try {
    const data = req.body?.data;
    const requiredArrays = [
      'templates',
      'scheduled_workouts',
      'exercises',
      'template_exercises',
      'workout_sessions',
      'exercise_logs',
      'set_logs',
    ];

    if (!data || requiredArrays.some((key) => !Array.isArray(data[key]))) {
      return res.status(400).json({
        error: 'Invalid backup file format. Please select a JSON export from Progressive Overload Tracker.',
      });
    }

    const transaction = db.transaction(() => {
      db.prepare('DELETE FROM set_logs').run();
      db.prepare('DELETE FROM exercise_logs').run();
      db.prepare('DELETE FROM workout_sessions').run();
      db.prepare('DELETE FROM template_exercises').run();
      db.prepare('DELETE FROM scheduled_workouts').run();
      db.prepare('DELETE FROM exercises').run();
      db.prepare('DELETE FROM workout_templates').run();
      db.prepare('DELETE FROM users').run();

      const insertUser = db.prepare('INSERT INTO users (id, username, created_at) VALUES (?, ?, ?)');
      const users = Array.isArray(data.users) && data.users.length > 0
        ? data.users
        : [{ id: 1, username: 'Athlete', created_at: new Date().toISOString() }];
      for (const u of users) {
        insertUser.run(u.id ?? 1, u.username || 'Athlete', u.created_at || new Date().toISOString());
      }

      const insertTemplate = db.prepare(
        'INSERT INTO workout_templates (id, name, description, created_at) VALUES (?, ?, ?, ?)'
      );
      for (const t of data.templates) {
        insertTemplate.run(t.id, t.name, t.description ?? null, t.created_at || new Date().toISOString());
      }

      const insertExercise = db.prepare(
        'INSERT INTO exercises (id, name, muscle_group, default_weight, target_min_reps, target_max_reps, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const e of data.exercises) {
        insertExercise.run(
          e.id,
          e.name,
          e.muscle_group,
          e.default_weight ?? 10,
          e.target_min_reps ?? 8,
          e.target_max_reps ?? 12,
          e.notes ?? null,
          e.created_at || new Date().toISOString()
        );
      }

      const insertSchedule = db.prepare(
        'INSERT INTO scheduled_workouts (id, template_id, cycle_order, workout_type) VALUES (?, ?, ?, ?)'
      );
      for (const s of data.scheduled_workouts) {
        insertSchedule.run(s.id, s.template_id ?? null, s.cycle_order, s.workout_type);
      }

      const insertTemplateExercise = db.prepare(
        'INSERT INTO template_exercises (template_id, exercise_id, exercise_order, default_sets) VALUES (?, ?, ?, ?)'
      );
      for (const te of data.template_exercises) {
        insertTemplateExercise.run(te.template_id, te.exercise_id, te.exercise_order, te.default_sets ?? 3);
      }

      const insertSession = db.prepare(
        'INSERT INTO workout_sessions (id, template_id, workout_type, workout_date, started_at, completed_at, duration_minutes, status, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const ws of data.workout_sessions) {
        insertSession.run(
          ws.id,
          ws.template_id ?? null,
          ws.workout_type,
          ws.workout_date,
          ws.started_at ?? null,
          ws.completed_at ?? null,
          ws.duration_minutes ?? 0,
          ws.status,
          ws.notes ?? null,
          ws.created_at || new Date().toISOString()
        );
      }

      const insertExerciseLog = db.prepare(
        'INSERT INTO exercise_logs (id, session_id, exercise_id, weight_used, exercise_order, notes) VALUES (?, ?, ?, ?, ?, ?)'
      );
      for (const el of data.exercise_logs) {
        insertExerciseLog.run(el.id, el.session_id, el.exercise_id, el.weight_used, el.exercise_order, el.notes ?? null);
      }

      const insertSetLog = db.prepare(
        'INSERT INTO set_logs (id, exercise_log_id, set_number, repetitions) VALUES (?, ?, ?, ?)'
      );
      for (const sl of data.set_logs) {
        insertSetLog.run(sl.id, sl.exercise_log_id, sl.set_number, sl.repetitions);
      }
    });

    transaction();
    res.json({
      message: `Imported ${data.workout_sessions.length} workout session(s) and ${data.exercises.length} exercise(s) successfully!`,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET export workout history as CSV
router.get('/export-csv', (_req: Request, res: Response) => {
  try {
    const rows = db.prepare(`
      SELECT 
        ws.workout_date,
        ws.workout_type,
        ws.duration_minutes,
        ws.status,
        e.name as exercise_name,
        e.muscle_group,
        el.weight_used,
        sl.set_number,
        sl.repetitions
      FROM workout_sessions ws
      LEFT JOIN exercise_logs el ON el.session_id = ws.id
      LEFT JOIN exercises e ON el.exercise_id = e.id
      LEFT JOIN set_logs sl ON sl.exercise_log_id = el.id
      ORDER BY ws.workout_date DESC, ws.id DESC, el.exercise_order ASC, sl.set_number ASC
    `).all() as any[];

    const headers = ['Date', 'Workout Type', 'Duration (min)', 'Status', 'Exercise', 'Muscle Group', 'Weight (kg)', 'Set', 'Reps'];
    const csvLines = [headers.join(',')];

    rows.forEach(r => {
      const line = [
        `"${r.workout_date || ''}"`,
        `"${r.workout_type || ''}"`,
        r.duration_minutes || 0,
        `"${r.status || ''}"`,
        `"${(r.exercise_name || '').replace(/"/g, '""')}"`,
        `"${r.muscle_group || ''}"`,
        r.weight_used || '',
        r.set_number || '',
        r.repetitions !== null && r.repetitions !== undefined ? r.repetitions : '',
      ];
      csvLines.push(line.join(','));
    });

    const csvContent = csvLines.join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=workout_history_${getLocalDateString()}.csv`);
    res.send(csvContent);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST reset workout data
router.post('/reset', (req: Request, res: Response) => {
  try {
    const { mode } = req.body; // 'history_only' or 'factory_reset'

    if (mode === 'history_only') {
      const transaction = db.transaction(() => {
        db.prepare('DELETE FROM set_logs').run();
        db.prepare('DELETE FROM exercise_logs').run();
        db.prepare('DELETE FROM workout_sessions').run();
      });
      transaction();
      return res.json({ message: 'All workout session history has been cleared.' });
    }

    if (mode === 'factory_reset') {
      seedDatabase(true);
      return res.json({ message: 'Database reset to default settings and fresh templates.' });
    }

    res.status(400).json({ error: "Invalid reset mode. Must be 'history_only' or 'factory_reset'." });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST seed sample demo workouts (strictly using only the 9 whitelisted exercises)
router.post('/seed-demo', (_req: Request, res: Response) => {
  try {
    const sampleWorkouts = [
      {
        offsetDays: 14,
        type: 'Arms',
        template_id: 1,
        exercises: [
          { id: 1, weight: 10, sets: [10, 8, 7] }, // Preacher Curls total: 25
          { id: 2, weight: 10, sets: [10, 9, 8] }, // Skull Crushers total: 27
          { id: 3, weight: 10, sets: [10, 8, 8] }, // Front Raise total: 26
          { id: 4, weight: 10, sets: [8, 8, 7] },  // Lateral Raise total: 23
        ]
      },
      {
        offsetDays: 12,
        type: 'Back',
        template_id: 2,
        exercises: [
          { id: 5, weight: 10, sets: [10, 9, 8] }, // Wide Dumbell Row total: 27
          { id: 6, weight: 10, sets: [9, 8, 8] },  // Close Dumbell row total: 25
          { id: 7, weight: 10, sets: [12, 12, 12] }, // Shrugs total: 36
        ]
      },
      {
        offsetDays: 10,
        type: 'Legs',
        template_id: 3,
        exercises: [
          { id: 8, weight: 10, sets: [10, 9, 9] },  // RDL total: 28
          { id: 9, weight: 10, sets: [10, 10, 9] }, // Squats total: 29
        ]
      },
      {
        offsetDays: 8,
        type: 'Rest',
        template_id: null,
        exercises: []
      },
      {
        offsetDays: 6,
        type: 'Arms',
        template_id: 1,
        // Demonstrating progressive overload: +6 reps on Preacher Curls (12, 10, 9) = 31 reps!
        exercises: [
          { id: 1, weight: 10, sets: [12, 10, 9] }, // Preacher Curls: +6 reps! (PR)
          { id: 2, weight: 10, sets: [11, 10, 9] }, // Skull Crushers: +3 reps! (PR)
          { id: 3, weight: 10, sets: [11, 9, 9] },  // Front Raise: +3 reps! (PR)
          { id: 4, weight: 10, sets: [9, 9, 8] },   // Lateral Raise: +2 reps! (PR)
        ]
      },
      {
        offsetDays: 4,
        type: 'Back',
        template_id: 2,
        exercises: [
          { id: 5, weight: 10, sets: [11, 10, 9] }, // Wide Dumbell Row: +3 reps! (PR)
          { id: 6, weight: 10, sets: [10, 9, 8] },  // Close Dumbell row: +2 reps! (PR)
          { id: 7, weight: 10, sets: [14, 13, 12] }, // Shrugs: +3 reps! (PR)
        ]
      },
      {
        offsetDays: 1,
        type: 'Legs',
        template_id: 3,
        exercises: [
          { id: 8, weight: 10, sets: [11, 10, 10] }, // RDL: +3 reps! (PR)
          { id: 9, weight: 10, sets: [11, 11, 10] }, // Squats: +3 reps! (PR)
        ]
      }
    ];

    const transaction = db.transaction(() => {
      // Clear previous history
      db.prepare('DELETE FROM set_logs').run();
      db.prepare('DELETE FROM exercise_logs').run();
      db.prepare('DELETE FROM workout_sessions').run();

      const insertSession = db.prepare(`
        INSERT INTO workout_sessions (template_id, workout_type, workout_date, duration_minutes, status)
        VALUES (?, ?, ?, ?, ?)
      `);

      const insertExLog = db.prepare(`
        INSERT INTO exercise_logs (session_id, exercise_id, weight_used, exercise_order)
        VALUES (?, ?, ?, ?)
      `);

      const insertSetLog = db.prepare(`
        INSERT INTO set_logs (exercise_log_id, set_number, repetitions)
        VALUES (?, ?, ?)
      `);

      sampleWorkouts.forEach(sw => {
        const d = new Date();
        d.setDate(d.getDate() - sw.offsetDays);
        const dateStr = getLocalDateString(d);

        const sessionInfo = insertSession.run(
          sw.template_id,
          sw.type,
          dateStr,
          sw.type === 'Rest' ? 0 : 42,
          sw.type === 'Rest' ? 'rest' : 'completed'
        );

        const sessionId = sessionInfo.lastInsertRowid as number;

        sw.exercises.forEach((ex, exIdx) => {
          const exInfo = insertExLog.run(sessionId, ex.id, ex.weight, exIdx + 1);
          const exLogId = exInfo.lastInsertRowid as number;

          ex.sets.forEach((reps, sIdx) => {
            insertSetLog.run(exLogId, sIdx + 1, reps);
          });
        });
      });
    });

    transaction();
    res.json({ message: 'Sample workout data with progressive overload history generated successfully!' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
