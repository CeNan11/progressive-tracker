import { Router, Request, Response } from 'express';
import { DbClient } from '../db/types';
import { getLocalDateString, getNextCycleIndex } from '../utils/date';

export function createScheduleRouter(db: DbClient): Router {
  const router = Router();

  // GET current schedule cycle
  router.get('/', async (_req: Request, res: Response) => {
    try {
      const schedule = await db.queryAll<any>(`
        SELECT 
          sw.id,
          sw.cycle_order,
          sw.workout_type,
          sw.template_id,
          wt.name as template_name,
          wt.description as template_description
        FROM scheduled_workouts sw
        LEFT JOIN workout_templates wt ON sw.template_id = wt.id
        ORDER BY sw.cycle_order ASC
      `);

      res.json(schedule);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET today's scheduled workout
  router.get('/today', async (_req: Request, res: Response) => {
    try {
      const schedule = await db.queryAll<any>(`
        SELECT 
          sw.id,
          sw.cycle_order,
          sw.workout_type,
          sw.template_id,
          wt.name as template_name
        FROM scheduled_workouts sw
        LEFT JOIN workout_templates wt ON sw.template_id = wt.id
        ORDER BY sw.cycle_order ASC
      `);

      if (schedule.length === 0) {
        return res.json(null);
      }

      const todayDate = getLocalDateString();

      const todaySession = await db.queryOne<any>(
        `SELECT * FROM workout_sessions 
         WHERE workout_date = ? 
         ORDER BY id DESC LIMIT 1`,
        [todayDate]
      );

      const recentSessions = await db.queryAll<{ workout_type: string }>(
        `SELECT workout_type FROM workout_sessions 
         WHERE status IN ('completed', 'rest')
         ORDER BY workout_date DESC, id DESC LIMIT ?`,
        [Math.max(schedule.length, 6)]
      );

      const targetIndex = getNextCycleIndex(schedule, recentSessions);
      const scheduledItem = schedule[targetIndex];

      res.json({
        scheduled_item: scheduledItem,
        cycle_order: Number(scheduledItem.cycle_order),
        workout_type: scheduledItem.workout_type,
        template_id: scheduledItem.template_id !== null ? Number(scheduledItem.template_id) : null,
        template_name: scheduledItem.template_name,
        is_rest: scheduledItem.workout_type.toLowerCase() === 'rest',
        completed_today: !!todaySession,
        today_session: todaySession || null,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // PUT update schedule cycle
  router.put('/', async (req: Request, res: Response) => {
    try {
      const { items } = req.body;

      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Valid schedule cycle items array is required.' });
      }

      await db.transaction(async (tx) => {
        await tx.execute('DELETE FROM scheduled_workouts');

        for (let idx = 0; idx < items.length; idx++) {
          const item = items[idx];
          const cycleOrder = item.cycle_order || idx + 1;
          const templateId = item.template_id || null;
          const workoutType = item.workout_type || (templateId ? 'Workout' : 'Rest');

          await tx.execute(
            `INSERT INTO scheduled_workouts (cycle_order, workout_type, template_id)
             VALUES (?, ?, ?)`,
            [cycleOrder, workoutType, templateId]
          );
        }
      });

      const updated = await db.queryAll<any>(`
        SELECT 
          sw.id,
          sw.cycle_order,
          sw.workout_type,
          sw.template_id,
          wt.name as template_name
        FROM scheduled_workouts sw
        LEFT JOIN workout_templates wt ON sw.template_id = wt.id
        ORDER BY sw.cycle_order ASC
      `);

      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
