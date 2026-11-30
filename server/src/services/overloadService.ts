import { DbClient } from '../db/types';
import { OverloadComparison, MuscleGroup, ExerciseStats } from '../types';
import { getDateStringDaysAgo } from '../utils/date';

/**
 * Service handling all progressive overload calculations and history analytics.
 * Built specifically for fixed-weight dumbbells where rep progression is king.
 */
export class OverloadService {
  private static async getSessionBoundary(
    db: DbClient,
    sessionId?: number
  ): Promise<{ workout_date: string; id: number } | null> {
    if (!sessionId) return null;
    const row = await db.queryOne<{ id: number; workout_date: string }>(
      'SELECT id, workout_date FROM workout_sessions WHERE id = ?',
      [sessionId]
    );
    return row || null;
  }

  /**
   * Get the most recent prior performance for an exercise before a given session (or current time).
   * Orders chronologically by (workout_date, id) so irregular/backdated entries compare accurately.
   */
  static async getPreviousPerformance(
    db: DbClient,
    exerciseId: number,
    beforeSessionId?: number
  ) {
    const boundary = await this.getSessionBoundary(db, beforeSessionId);
    let query = `
      SELECT 
        ws.id as session_id,
        ws.workout_date,
        el.id as exercise_log_id,
        el.weight_used
      FROM exercise_logs el
      JOIN workout_sessions ws ON el.session_id = ws.id
      WHERE el.exercise_id = ? 
        AND ws.status = 'completed'
    `;
    const params: any[] = [exerciseId];

    if (boundary) {
      query += ` AND (ws.workout_date < ? OR (ws.workout_date = ? AND ws.id < ?))`;
      params.push(boundary.workout_date, boundary.workout_date, boundary.id);
    }

    query += ` ORDER BY ws.workout_date DESC, ws.id DESC LIMIT 1`;

    const latestLog = await db.queryOne<{
      session_id: number;
      workout_date: string;
      exercise_log_id: number;
      weight_used: number;
    }>(query, params);

    if (!latestLog) return null;

    const sets = await db.queryAll<{ set_number: number; repetitions: number }>(
      `SELECT set_number, repetitions 
       FROM set_logs 
       WHERE exercise_log_id = ? 
       ORDER BY set_number ASC`,
      [latestLog.exercise_log_id]
    );

    const normalizedSets = sets.map((s) => ({
      set_number: Number(s.set_number),
      repetitions: Number(s.repetitions),
    }));

    const totalReps = normalizedSets.reduce((sum, s) => sum + s.repetitions, 0);
    const lastSetReps =
      normalizedSets.length > 0 ? normalizedSets[normalizedSets.length - 1].repetitions : null;

    return {
      session_id: Number(latestLog.session_id),
      workout_date: latestLog.workout_date,
      weight_used: Number(latestLog.weight_used),
      sets: normalizedSets,
      total_reps: totalReps,
      last_set_reps: lastSetReps,
    };
  }

  /**
   * Get all-time personal record (PR) total reps for an exercise
   */
  static async getPersonalRecord(
    db: DbClient,
    exerciseId: number,
    beforeSessionId?: number
  ): Promise<number> {
    const boundary = await this.getSessionBoundary(db, beforeSessionId);
    let query = `
      SELECT el.id as exercise_log_id, SUM(sl.repetitions) as total_reps
      FROM exercise_logs el
      JOIN workout_sessions ws ON el.session_id = ws.id
      JOIN set_logs sl ON sl.exercise_log_id = el.id
      WHERE el.exercise_id = ? AND ws.status = 'completed'
    `;
    const params: any[] = [exerciseId];

    if (boundary) {
      query += ` AND (ws.workout_date < ? OR (ws.workout_date = ? AND ws.id < ?))`;
      params.push(boundary.workout_date, boundary.workout_date, boundary.id);
    }

    query += ` GROUP BY el.id ORDER BY total_reps DESC LIMIT 1`;

    const record = await db.queryOne<{ total_reps: number }>(query, params);
    return Number(record?.total_reps || 0);
  }

  /**
   * Compare an exercise's current session performance with its previous session
   */
  static async analyzeExercisePerformance(
    db: DbClient,
    exerciseId: number,
    currentWeight: number,
    currentSets: { set_number: number; repetitions: number }[],
    currentSessionId?: number
  ): Promise<OverloadComparison> {
    const exercise = await db.queryOne<{
      id: number;
      name: string;
      muscle_group: MuscleGroup;
      target_min_reps: number;
      target_max_reps: number;
    }>(
      `SELECT id, name, muscle_group, target_min_reps, target_max_reps 
       FROM exercises 
       WHERE id = ?`,
      [exerciseId]
    );

    if (!exercise) {
      throw new Error(`Exercise with ID ${exerciseId} not found`);
    }

    const currentTotalReps = currentSets.reduce((sum, s) => sum + (Number(s.repetitions) || 0), 0);
    const previous = await this.getPreviousPerformance(db, exerciseId, currentSessionId);
    const previousBestReps = await this.getPersonalRecord(db, exerciseId, currentSessionId);

    let performanceState: 'improved' | 'maintained' | 'decreased' | 'first_time' = 'first_time';
    let repDiff: number | undefined = undefined;
    let weightDiff: number | undefined = undefined;
    let percentageChange: number | undefined = undefined;

    if (previous) {
      repDiff = currentTotalReps - previous.total_reps;
      weightDiff = Math.round((currentWeight - previous.weight_used) * 100) / 100;
      if (previous.total_reps > 0) {
        percentageChange = Math.round((repDiff / previous.total_reps) * 100 * 10) / 10;
      } else {
        percentageChange = 0;
      }

      if (weightDiff > 0 && currentTotalReps > 0) {
        performanceState =
          repDiff >= 0
            ? 'improved'
            : currentTotalReps * currentWeight >= previous.total_reps * previous.weight_used
              ? 'improved'
              : 'decreased';
      } else if (repDiff > 0) {
        performanceState = 'improved';
      } else if (repDiff === 0) {
        performanceState = 'maintained';
      } else {
        performanceState = 'decreased';
      }
    }

    const numSets = currentSets.length || 1;
    const avgRepsPerSet = currentTotalReps / numSets;
    const minReps = Number(exercise.target_min_reps);
    const maxReps = Number(exercise.target_max_reps);
    let targetState: 'progressing' | 'approaching' | 'target_achieved' | 'exceeded' = 'progressing';

    if (avgRepsPerSet >= maxReps) {
      targetState = avgRepsPerSet > maxReps ? 'exceeded' : 'target_achieved';
    } else if (avgRepsPerSet >= minReps + (maxReps - minReps) * 0.5) {
      targetState = 'approaching';
    } else {
      targetState = 'progressing';
    }

    const isPr = currentTotalReps > previousBestReps && currentTotalReps > 0;
    const prReps = Math.max(previousBestReps, currentTotalReps);

    return {
      exercise_id: Number(exercise.id),
      exercise_name: exercise.name,
      muscle_group: exercise.muscle_group,
      target_min_reps: minReps,
      target_max_reps: maxReps,
      current_weight: currentWeight,
      current_sets: currentSets,
      current_total_reps: currentTotalReps,
      previous_weight: previous?.weight_used,
      previous_date: previous?.workout_date,
      previous_sets: previous?.sets,
      previous_total_reps: previous?.total_reps,
      previous_last_set_reps: previous?.last_set_reps ?? undefined,
      weight_difference: weightDiff,
      rep_difference: repDiff,
      rep_percentage_change: percentageChange,
      performance_state: performanceState,
      target_state: targetState,
      is_personal_record: isPr,
      personal_record_reps: prReps,
    };
  }

  /**
   * Get full historical statistics and chart data for an exercise
   */
  static async getExerciseStats(
    db: DbClient,
    exerciseId: number,
    rangeDays?: number
  ): Promise<ExerciseStats> {
    const exercise = await db.queryOne<any>('SELECT * FROM exercises WHERE id = ?', [exerciseId]);

    if (!exercise) {
      throw new Error('Exercise not found');
    }

    let query = `
      SELECT 
        ws.id as session_id,
        ws.workout_date,
        el.id as exercise_log_id,
        el.weight_used
      FROM exercise_logs el
      JOIN workout_sessions ws ON el.session_id = ws.id
      WHERE el.exercise_id = ? AND ws.status = 'completed'
    `;
    const params: any[] = [exerciseId];

    if (rangeDays && rangeDays > 0) {
      query += ` AND ws.workout_date >= ?`;
      params.push(getDateStringDaysAgo(rangeDays));
    }

    query += ` ORDER BY ws.workout_date ASC, ws.id ASC`;

    const logs = await db.queryAll<{
      session_id: number;
      workout_date: string;
      exercise_log_id: number;
      weight_used: number;
    }>(query, params);

    const history = await Promise.all(
      logs.map(async (log) => {
        const sets = await db.queryAll<{ set_number: number; repetitions: number }>(
          `SELECT set_number, repetitions 
           FROM set_logs 
           WHERE exercise_log_id = ? 
           ORDER BY set_number ASC`,
          [log.exercise_log_id]
        );

        const normalizedSets = sets.map((s) => ({
          set_number: Number(s.set_number),
          repetitions: Number(s.repetitions),
        }));

        const totalReps = normalizedSets.reduce((sum, s) => sum + s.repetitions, 0);

        return {
          session_id: Number(log.session_id),
          date: log.workout_date,
          weight_used: Number(log.weight_used),
          sets: normalizedSets,
          total_reps: totalReps,
        };
      })
    );

    const prTotalReps = await this.getPersonalRecord(db, exerciseId);

    const totalSessions = history.length;
    const latest = totalSessions > 0 ? history[totalSessions - 1] : undefined;
    const previous = totalSessions > 1 ? history[totalSessions - 2] : undefined;

    return {
      exercise: {
        ...exercise,
        id: Number(exercise.id),
        default_weight: Number(exercise.default_weight),
        target_min_reps: Number(exercise.target_min_reps),
        target_max_reps: Number(exercise.target_max_reps),
      },
      total_sessions_performed: totalSessions,
      personal_record_total_reps: prTotalReps,
      latest_performance: latest
        ? {
            date: latest.date,
            weight: latest.weight_used,
            total_reps: latest.total_reps,
            sets: latest.sets,
          }
        : undefined,
      previous_performance: previous
        ? {
            date: previous.date,
            weight: previous.weight_used,
            total_reps: previous.total_reps,
            sets: previous.sets,
          }
        : undefined,
      history,
    };
  }
}
