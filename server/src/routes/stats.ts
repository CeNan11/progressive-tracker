import { Router, Request, Response } from 'express';
import { DbClient } from '../db/types';
import { OverloadService } from '../services/overloadService';
import {
  getLocalDateString,
  getDateStringMonthsAgo,
  getDaysSince,
  getNextCycleIndex,
} from '../utils/date';

export function createStatsRouter(db: DbClient): Router {
  const router = Router();

  // GET full dashboard payload
  router.get('/dashboard', async (_req: Request, res: Response) => {
    try {
      const today = new Date();
      const todayStr = getLocalDateString(today);
      const currentMonthPrefix = todayStr.substring(0, 7); // YYYY-MM

      // 1. User
      const user =
        (await db.queryOne<{ username: string }>('SELECT username FROM users LIMIT 1')) || {
          username: 'Athlete',
        };

      // 2. Schedule cycle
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

      // Check today's workout
      const todaySession = await db.queryOne<any>(
        `SELECT * FROM workout_sessions 
         WHERE workout_date = ? 
         ORDER BY id DESC LIMIT 1`,
        [todayStr]
      );

      const recentCycleSessions = await db.queryAll<{
        workout_type: string;
        workout_date: string;
        status: string;
      }>(
        `SELECT workout_type, workout_date, status FROM workout_sessions 
         WHERE status IN ('completed', 'rest')
         ORDER BY workout_date DESC, id DESC LIMIT ?`,
        [Math.max(schedule.length, 6)]
      );

      const targetIndex = getNextCycleIndex(schedule, recentCycleSessions);
      const currentCycleItem = schedule.length > 0 ? schedule[targetIndex] : null;

      const scheduleWithState = schedule.map((item, idx) => ({
        ...item,
        id: Number(item.id),
        cycle_order: Number(item.cycle_order),
        template_id: item.template_id !== null ? Number(item.template_id) : null,
        is_current_day: idx === targetIndex,
        is_completed_today: todaySession
          ? todaySession.workout_type.toLowerCase() === item.workout_type.toLowerCase()
          : false,
      }));

      // 3. Stats cards
      const [totalWorkoutsRow, monthWorkoutsRow, totalRepsRow, distinctDates, lastTrainingSession] =
        await Promise.all([
          db.queryOne<{ count: number }>(
            `SELECT COUNT(*) as count FROM workout_sessions WHERE status IN ('completed', 'rest')`
          ),
          db.queryOne<{ count: number }>(
            `SELECT COUNT(*) as count FROM workout_sessions 
             WHERE status IN ('completed', 'rest') AND workout_date LIKE ?`,
            [`${currentMonthPrefix}%`]
          ),
          db.queryOne<{ total: number }>(
            `SELECT COALESCE(SUM(sl.repetitions), 0) as total
             FROM set_logs sl
             JOIN exercise_logs el ON sl.exercise_log_id = el.id
             JOIN workout_sessions ws ON el.session_id = ws.id
             WHERE ws.status = 'completed'`
          ),
          db.queryAll<{ workout_date: string }>(
            `SELECT DISTINCT workout_date 
             FROM workout_sessions 
             WHERE status IN ('completed', 'rest')
             ORDER BY workout_date DESC`
          ),
          db.queryOne<{ id: number; workout_type: string; workout_date: string }>(
            `SELECT id, workout_type, workout_date
             FROM workout_sessions
             WHERE status = 'completed'
             ORDER BY workout_date DESC, id DESC
             LIMIT 1`
          ),
        ]);

      const totalWorkouts = Number(totalWorkoutsRow?.count || 0);
      const monthWorkouts = Number(monthWorkoutsRow?.count || 0);
      const totalRepsAllTime = Number(totalRepsRow?.total || 0);

      // Streak calculation
      let currentStreak = 0;
      if (distinctDates.length > 0) {
        const datesSet = new Set(distinctDates.map((d) => d.workout_date));
        const checkDate = new Date(today);
        const checkStr = getLocalDateString(checkDate);
        if (!datesSet.has(checkStr)) {
          checkDate.setDate(checkDate.getDate() - 1);
        }

        while (true) {
          const dStr = getLocalDateString(checkDate);
          if (datesSet.has(dStr)) {
            currentStreak++;
            checkDate.setDate(checkDate.getDate() - 1);
          } else {
            break;
          }
        }
      }

      // Personal records count & Exercise snapshots with last reps
      const exercisesAll = await db.queryAll<any>(`
        SELECT e.*, COUNT(DISTINCT el.id) as times_performed
        FROM exercises e
        LEFT JOIN exercise_logs el ON el.exercise_id = e.id
        LEFT JOIN workout_sessions ws ON el.session_id = ws.id AND ws.status = 'completed'
        GROUP BY e.id
        ORDER BY e.id ASC
      `);

      let totalPersonalRecords = 0;
      const exerciseSnapshots = await Promise.all(
        exercisesAll.map(async (ex) => {
          const exId = Number(ex.id);
          const [pr, prev] = await Promise.all([
            OverloadService.getPersonalRecord(db, exId),
            OverloadService.getPreviousPerformance(db, exId),
          ]);
          if (pr > 0) {
            totalPersonalRecords++;
          }
          return {
            ...ex,
            id: exId,
            default_weight: Number(ex.default_weight),
            target_min_reps: Number(ex.target_min_reps),
            target_max_reps: Number(ex.target_max_reps),
            times_performed: Number(ex.times_performed || 0),
            personal_record_reps: pr,
            last_performance: prev
              ? {
                  session_id: prev.session_id,
                  workout_date: prev.workout_date,
                  days_ago: getDaysSince(prev.workout_date),
                  weight_used: prev.weight_used,
                  sets: prev.sets,
                  total_reps: prev.total_reps,
                  last_set_reps: prev.last_set_reps,
                }
              : null,
          };
        })
      );

      // Templates with exercise IDs and split freshness
      const templatesRaw = await db.queryAll<any>(
        'SELECT * FROM workout_templates ORDER BY id ASC'
      );
      const templates = await Promise.all(
        templatesRaw.map(async (t) => {
          const tId = Number(t.id);
          const [tplExercises, lastSplitSession, splitCountRow] = await Promise.all([
            db.queryAll<any>(
              `SELECT e.id, e.name, e.muscle_group, te.exercise_order, te.default_sets
               FROM template_exercises te
               JOIN exercises e ON te.exercise_id = e.id
               WHERE te.template_id = ?
               ORDER BY te.exercise_order ASC`,
              [tId]
            ),
            db.queryOne<{ workout_date: string; id: number; total_reps: number }>(
              `SELECT ws.workout_date, ws.id, COALESCE(SUM(sl.repetitions), 0) as total_reps
               FROM workout_sessions ws
               LEFT JOIN exercise_logs el ON el.session_id = ws.id
               LEFT JOIN set_logs sl ON sl.exercise_log_id = el.id
               WHERE ws.status = 'completed' AND (ws.template_id = ? OR LOWER(ws.workout_type) = LOWER(?))
               GROUP BY ws.id, ws.workout_date
               ORDER BY ws.workout_date DESC, ws.id DESC
               LIMIT 1`,
              [tId, t.name]
            ),
            db.queryOne<{ count: number }>(
              `SELECT COUNT(*) as count FROM workout_sessions
               WHERE status = 'completed' AND (template_id = ? OR LOWER(workout_type) = LOWER(?))`,
              [tId, t.name]
            ),
          ]);

          return {
            ...t,
            id: tId,
            exercises: tplExercises,
            last_performed_date: lastSplitSession?.workout_date || null,
            days_since_last: lastSplitSession ? getDaysSince(lastSplitSession.workout_date) : null,
            last_total_reps:
              lastSplitSession?.total_reps !== undefined && lastSplitSession?.total_reps !== null
                ? Number(lastSplitSession.total_reps)
                : null,
            sessions_count: Number(splitCountRow?.count || 0),
          };
        })
      );

      // 4. Recent Activity (last 5 sessions)
      const recentSessionsRaw = await db.queryAll<any>(`
        SELECT 
          ws.*,
          wt.name as template_name,
          COALESCE(SUM(sl.repetitions), 0) as total_reps,
          COUNT(DISTINCT el.id) as total_exercises,
          COUNT(sl.id) as total_sets
        FROM workout_sessions ws
        LEFT JOIN workout_templates wt ON ws.template_id = wt.id
        LEFT JOIN exercise_logs el ON el.session_id = ws.id
        LEFT JOIN set_logs sl ON sl.exercise_log_id = el.id
        GROUP BY ws.id, wt.name
        ORDER BY ws.workout_date DESC, ws.id DESC
        LIMIT 5
      `);

      const recentSessions = recentSessionsRaw.map((s) => ({
        ...s,
        id: Number(s.id),
        template_id: s.template_id !== null ? Number(s.template_id) : null,
        duration_minutes: Number(s.duration_minutes || 0),
        total_reps: Number(s.total_reps || 0),
        total_exercises: Number(s.total_exercises || 0),
        total_sets: Number(s.total_sets || 0),
      }));

      // 5. Weekly consistency (past 7 days)
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const past7Dates: { day: string; date: string }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        past7Dates.push({ day: dayNames[d.getDay()], date: getLocalDateString(d) });
      }

      const past7Days = await Promise.all(
        past7Dates.map(async ({ day, date }) => {
          const sessionForDay = await db.queryOne<any>(
            `SELECT workout_type, status 
             FROM workout_sessions 
             WHERE workout_date = ? 
             ORDER BY id DESC LIMIT 1`,
            [date]
          );
          return {
            day,
            date,
            has_workout: !!sessionForDay,
            workout_type: sessionForDay ? sessionForDay.workout_type : undefined,
            status: sessionForDay ? sessionForDay.status : undefined,
          };
        })
      );

      // 6. Monthly workout volume (last 6 months)
      const sixMonthsAgo = getDateStringMonthsAgo(6);
      const monthlyVolumeRaw = await db.queryAll<any>(
        `SELECT 
          substr(ws.workout_date, 1, 7) as month,
          COUNT(DISTINCT ws.id) as workouts_count,
          COALESCE(SUM(sl.repetitions), 0) as total_reps
         FROM workout_sessions ws
         LEFT JOIN exercise_logs el ON el.session_id = ws.id
         LEFT JOIN set_logs sl ON sl.exercise_log_id = el.id
         WHERE ws.status = 'completed' AND ws.workout_date >= ?
         GROUP BY substr(ws.workout_date, 1, 7)
         ORDER BY month ASC`,
        [sixMonthsAgo]
      );
      const monthlyVolume = monthlyVolumeRaw.map((m) => ({
        month: m.month,
        workouts_count: Number(m.workouts_count || 0),
        total_reps: Number(m.total_reps || 0),
      }));

      // 7. Recent rep trends (latest 15 completed workouts in chronological order)
      const recentRepTrendsRaw = await db.queryAll<any>(`
        SELECT * FROM (
          SELECT 
            ws.id,
            ws.workout_date,
            ws.workout_type,
            COALESCE(SUM(sl.repetitions), 0) as total_reps
          FROM workout_sessions ws
          JOIN exercise_logs el ON el.session_id = ws.id
          JOIN set_logs sl ON sl.exercise_log_id = el.id
          WHERE ws.status = 'completed'
          GROUP BY ws.id, ws.workout_date, ws.workout_type
          ORDER BY ws.workout_date DESC, ws.id DESC
          LIMIT 15
        ) sub
        ORDER BY sub.workout_date ASC, sub.id ASC
      `);
      const recentRepTrends = recentRepTrendsRaw.map((r) => ({
        id: Number(r.id),
        date: r.workout_date,
        workout_date: r.workout_date,
        workout_type: r.workout_type,
        total_reps: Number(r.total_reps || 0),
      }));

      res.json({
        user,
        today_schedule: currentCycleItem
          ? {
              cycle_order: Number(currentCycleItem.cycle_order),
              workout_type: currentCycleItem.workout_type,
              template_id:
                currentCycleItem.template_id !== null ? Number(currentCycleItem.template_id) : null,
              template_name: currentCycleItem.template_name,
              is_rest: currentCycleItem.workout_type.toLowerCase() === 'rest',
              is_completed_today: !!todaySession,
            }
          : {
              cycle_order: 1,
              workout_type: 'Arms',
              template_id: 1,
              template_name: 'Arms',
              is_rest: false,
              is_completed_today: false,
            },
        schedule_cycle: scheduleWithState,
        stats: {
          total_workouts: totalWorkouts,
          workouts_this_month: monthWorkouts,
          current_streak: currentStreak,
          total_repetitions: totalRepsAllTime,
          total_personal_records: totalPersonalRecords,
          last_workout: lastTrainingSession
            ? {
                id: Number(lastTrainingSession.id),
                workout_type: lastTrainingSession.workout_type,
                workout_date: lastTrainingSession.workout_date,
                days_ago: getDaysSince(lastTrainingSession.workout_date),
              }
            : null,
        },
        templates,
        exercise_snapshots: exerciseSnapshots,
        recent_sessions: recentSessions,
        weekly_consistency: past7Days,
        monthly_volume: monthlyVolume,
        recent_rep_trends: recentRepTrends,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
