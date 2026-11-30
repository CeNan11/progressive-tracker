import { Router, Request, Response } from 'express';
import { DbClient } from '../db/types';
import { seedDatabase } from '../db/seed';
import { getLocalDateString } from '../utils/date';

export function createSettingsRouter(db: DbClient): Router {
  const router = Router();

  // GET export full data as JSON
  router.get('/export', async (_req: Request, res: Response) => {
    try {
      const [
        users,
        templates,
        scheduledWorkouts,
        exercises,
        templateExercises,
        sessions,
        exerciseLogs,
        setLogs,
      ] = await Promise.all([
        db.queryAll('SELECT * FROM users'),
        db.queryAll('SELECT * FROM workout_templates'),
        db.queryAll('SELECT * FROM scheduled_workouts'),
        db.queryAll('SELECT * FROM exercises'),
        db.queryAll('SELECT * FROM template_exercises'),
        db.queryAll('SELECT * FROM workout_sessions'),
        db.queryAll('SELECT * FROM exercise_logs'),
        db.queryAll('SELECT * FROM set_logs'),
      ]);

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
      res.setHeader(
        'Content-Disposition',
        `attachment; filename=progressive_tracker_export_${getLocalDateString()}.json`
      );
      res.json(exportData);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST import full data from JSON export
  router.post('/import', async (req: Request, res: Response) => {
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
          error:
            'Invalid backup file format. Please select a JSON export from Progressive Overload Tracker.',
        });
      }

      await db.transaction(async (tx) => {
        await tx.execute('DELETE FROM set_logs');
        await tx.execute('DELETE FROM exercise_logs');
        await tx.execute('DELETE FROM workout_sessions');
        await tx.execute('DELETE FROM template_exercises');
        await tx.execute('DELETE FROM scheduled_workouts');
        await tx.execute('DELETE FROM exercises');
        await tx.execute('DELETE FROM workout_templates');
        await tx.execute('DELETE FROM users');

        const users =
          Array.isArray(data.users) && data.users.length > 0
            ? data.users
            : [{ id: 1, username: 'Athlete', created_at: new Date().toISOString() }];
        for (const u of users) {
          await tx.execute('INSERT INTO users (id, username, created_at) VALUES (?, ?, ?)', [
            u.id ?? 1,
            u.username || 'Athlete',
            u.created_at || new Date().toISOString(),
          ]);
        }

        for (const t of data.templates) {
          await tx.execute(
            'INSERT INTO workout_templates (id, name, description, created_at) VALUES (?, ?, ?, ?)',
            [t.id, t.name, t.description ?? null, t.created_at || new Date().toISOString()]
          );
        }

        for (const e of data.exercises) {
          await tx.execute(
            'INSERT INTO exercises (id, name, muscle_group, default_weight, target_min_reps, target_max_reps, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
              e.id,
              e.name,
              e.muscle_group,
              e.default_weight ?? 10,
              e.target_min_reps ?? 8,
              e.target_max_reps ?? 12,
              e.notes ?? null,
              e.created_at || new Date().toISOString(),
            ]
          );
        }

        for (const s of data.scheduled_workouts) {
          await tx.execute(
            'INSERT INTO scheduled_workouts (id, template_id, cycle_order, workout_type) VALUES (?, ?, ?, ?)',
            [s.id, s.template_id ?? null, s.cycle_order, s.workout_type]
          );
        }

        for (const te of data.template_exercises) {
          await tx.execute(
            'INSERT INTO template_exercises (template_id, exercise_id, exercise_order, default_sets) VALUES (?, ?, ?, ?)',
            [te.template_id, te.exercise_id, te.exercise_order, te.default_sets ?? 3]
          );
        }

        for (const ws of data.workout_sessions) {
          await tx.execute(
            'INSERT INTO workout_sessions (id, template_id, workout_type, workout_date, started_at, completed_at, duration_minutes, status, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              ws.id,
              ws.template_id ?? null,
              ws.workout_type,
              ws.workout_date,
              ws.started_at ?? null,
              ws.completed_at ?? null,
              ws.duration_minutes ?? 0,
              ws.status,
              ws.notes ?? null,
              ws.created_at || new Date().toISOString(),
            ]
          );
        }

        for (const el of data.exercise_logs) {
          await tx.execute(
            'INSERT INTO exercise_logs (id, session_id, exercise_id, weight_used, exercise_order, notes) VALUES (?, ?, ?, ?, ?, ?)',
            [el.id, el.session_id, el.exercise_id, el.weight_used, el.exercise_order, el.notes ?? null]
          );
        }

        for (const sl of data.set_logs) {
          await tx.execute(
            'INSERT INTO set_logs (id, exercise_log_id, set_number, repetitions) VALUES (?, ?, ?, ?)',
            [sl.id, sl.exercise_log_id, sl.set_number, sl.repetitions]
          );
        }

        if (tx.syncSequences) {
          await tx.syncSequences();
        }
      });

      res.json({
        message: `Imported ${data.workout_sessions.length} workout session(s) and ${data.exercises.length} exercise(s) successfully!`,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET export workout history as CSV
  router.get('/export-csv', async (_req: Request, res: Response) => {
    try {
      const rows = await db.queryAll<any>(`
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
      `);

      const headers = [
        'Date',
        'Workout Type',
        'Duration (min)',
        'Status',
        'Exercise',
        'Muscle Group',
        'Weight (kg)',
        'Set',
        'Reps',
      ];
      const csvLines = [headers.join(',')];

      rows.forEach((r) => {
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
      res.setHeader(
        'Content-Disposition',
        `attachment; filename=workout_history_${getLocalDateString()}.csv`
      );
      res.send(csvContent);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST reset workout data
  router.post('/reset', async (req: Request, res: Response) => {
    try {
      const { mode } = req.body;

      if (mode === 'history_only') {
        await db.transaction(async (tx) => {
          await tx.execute('DELETE FROM set_logs');
          await tx.execute('DELETE FROM exercise_logs');
          await tx.execute('DELETE FROM workout_sessions');
          if (tx.syncSequences) {
            await tx.syncSequences();
          }
        });
        return res.json({ message: 'All workout session history has been cleared.' });
      }

      if (mode === 'factory_reset') {
        await seedDatabase(db, true);
        return res.json({ message: 'Database reset to default settings and fresh templates.' });
      }

      res
        .status(400)
        .json({ error: "Invalid reset mode. Must be 'history_only' or 'factory_reset'." });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST seed sample demo workouts (strictly using only the 9 whitelisted exercises)
  router.post('/seed-demo', async (_req: Request, res: Response) => {
    try {
      const sampleWorkouts = [
        {
          offsetDays: 14,
          type: 'Arms',
          template_id: 1,
          exercises: [
            { id: 1, weight: 10, sets: [10, 8, 7] },
            { id: 2, weight: 10, sets: [10, 9, 8] },
            { id: 3, weight: 10, sets: [10, 8, 8] },
            { id: 4, weight: 10, sets: [8, 8, 7] },
          ],
        },
        {
          offsetDays: 12,
          type: 'Back',
          template_id: 2,
          exercises: [
            { id: 5, weight: 10, sets: [10, 9, 8] },
            { id: 6, weight: 10, sets: [9, 8, 8] },
            { id: 7, weight: 10, sets: [12, 12, 12] },
          ],
        },
        {
          offsetDays: 10,
          type: 'Legs',
          template_id: 3,
          exercises: [
            { id: 8, weight: 10, sets: [10, 9, 9] },
            { id: 9, weight: 10, sets: [10, 10, 9] },
          ],
        },
        {
          offsetDays: 8,
          type: 'Rest',
          template_id: null,
          exercises: [],
        },
        {
          offsetDays: 6,
          type: 'Arms',
          template_id: 1,
          exercises: [
            { id: 1, weight: 10, sets: [12, 10, 9] },
            { id: 2, weight: 10, sets: [11, 10, 9] },
            { id: 3, weight: 10, sets: [11, 9, 9] },
            { id: 4, weight: 10, sets: [9, 9, 8] },
          ],
        },
        {
          offsetDays: 4,
          type: 'Back',
          template_id: 2,
          exercises: [
            { id: 5, weight: 10, sets: [11, 10, 9] },
            { id: 6, weight: 10, sets: [10, 9, 8] },
            { id: 7, weight: 10, sets: [14, 13, 12] },
          ],
        },
        {
          offsetDays: 1,
          type: 'Legs',
          template_id: 3,
          exercises: [
            { id: 8, weight: 10, sets: [11, 10, 10] },
            { id: 9, weight: 10, sets: [11, 11, 10] },
          ],
        },
      ];

      await db.transaction(async (tx) => {
        await tx.execute('DELETE FROM set_logs');
        await tx.execute('DELETE FROM exercise_logs');
        await tx.execute('DELETE FROM workout_sessions');

        for (const sw of sampleWorkouts) {
          const d = new Date();
          d.setDate(d.getDate() - sw.offsetDays);
          const dateStr = getLocalDateString(d);

          const insertedSession = await tx.queryOne<{ id: number }>(
            `INSERT INTO workout_sessions (template_id, workout_type, workout_date, duration_minutes, status)
             VALUES (?, ?, ?, ?, ?)
             RETURNING id`,
            [
              sw.template_id,
              sw.type,
              dateStr,
              sw.type === 'Rest' ? 0 : 42,
              sw.type === 'Rest' ? 'rest' : 'completed',
            ]
          );

          const sessionId = Number(insertedSession!.id);

          for (let exIdx = 0; exIdx < sw.exercises.length; exIdx++) {
            const ex = sw.exercises[exIdx];
            const insertedEx = await tx.queryOne<{ id: number }>(
              `INSERT INTO exercise_logs (session_id, exercise_id, weight_used, exercise_order)
               VALUES (?, ?, ?, ?)
               RETURNING id`,
              [sessionId, ex.id, ex.weight, exIdx + 1]
            );

            const exLogId = Number(insertedEx!.id);

            for (let sIdx = 0; sIdx < ex.sets.length; sIdx++) {
              await tx.execute(
                `INSERT INTO set_logs (exercise_log_id, set_number, repetitions)
                 VALUES (?, ?, ?)`,
                [exLogId, sIdx + 1, ex.sets[sIdx]]
              );
            }
          }
        }
      });

      res.json({
        message: 'Sample workout data with progressive overload history generated successfully!',
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
