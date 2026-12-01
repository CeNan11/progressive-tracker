import { Router, Request, Response } from 'express';
import { DbClient } from '../db/types';
import { getLocalDateString, getNextCycleIndex } from '../utils/date';
import { getReqUserId } from '../services/authService';

export function createScheduleRouter(db: DbClient): Router {
  const router = Router();

  // GET current schedule cycle for authenticated user
  router.get('/', async (req: Request, res: Response) => {
    try {
      const userId = getReqUserId(req);
      const schedule = await db.queryAll<any>(
        `SELECT 
          sw.id,
          sw.cycle_order,
          sw.workout_type,
          sw.template_id,
          wt.name as template_name,
          wt.description as template_description
        FROM scheduled_workouts sw
        LEFT JOIN workout_templates wt ON sw.template_id = wt.id
        WHERE sw.user_id = ?
        ORDER BY sw.cycle_order ASC`,
        [userId]
      );

      res.json(schedule);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET today's scheduled workout
  router.get('/today', async (req: Request, res: Response) => {
    try {
      const userId = getReqUserId(req);
      const schedule = await db.queryAll<any>(
        `SELECT 
          sw.id,
          sw.cycle_order,
          sw.workout_type,
          sw.template_id,
          wt.name as template_name
        FROM scheduled_workouts sw
        LEFT JOIN workout_templates wt ON sw.template_id = wt.id
        WHERE sw.user_id = ?
        ORDER BY sw.cycle_order ASC`,
        [userId]
      );

      if (schedule.length === 0) {
        return res.json(null);
      }

      const todayDate = getLocalDateString();

      const todaySession = await db.queryOne<any>(
        `SELECT * FROM workout_sessions 
         WHERE user_id = ? AND workout_date = ? 
         ORDER BY id DESC LIMIT 1`,
        [userId, todayDate]
      );

      const recentSessions = await db.queryAll<{ workout_type: string }>(
        `SELECT workout_type FROM workout_sessions 
         WHERE user_id = ? AND status IN ('completed', 'rest')
         ORDER BY workout_date DESC, id DESC LIMIT ?`,
        [userId, Math.max(schedule.length, 6)]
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
      const userId = getReqUserId(req);
      const { items } = req.body;

      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Valid schedule cycle items array is required.' });
      }

      await db.transaction(async (tx) => {
        await tx.execute('DELETE FROM scheduled_workouts WHERE user_id = ?', [userId]);

        for (let idx = 0; idx < items.length; idx++) {
          const item = items[idx];
          const cycleOrder = item.cycle_order || idx + 1;
          const templateId = item.template_id || null;
          const workoutType = item.workout_type || (templateId ? 'Workout' : 'Rest');

          await tx.execute(
            `INSERT INTO scheduled_workouts (user_id, cycle_order, workout_type, template_id)
             VALUES (?, ?, ?, ?)`,
            [userId, cycleOrder, workoutType, templateId]
          );
        }
      });

      const updated = await db.queryAll<any>(
        `SELECT 
          sw.id,
          sw.cycle_order,
          sw.workout_type,
          sw.template_id,
          wt.name as template_name
        FROM scheduled_workouts sw
        LEFT JOIN workout_templates wt ON sw.template_id = wt.id
        WHERE sw.user_id = ?
        ORDER BY sw.cycle_order ASC`,
        [userId]
      );

      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
