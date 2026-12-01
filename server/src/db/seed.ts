import { DbClient } from './types';

export const STARTER_TEMPLATES = [
  { key: 'arms', name: 'Arms', description: 'Preacher Curls, Skull Crushers, Front Raise, Lateral Raise' },
  { key: 'back', name: 'Back', description: 'Wide Dumbbell Row, Close Dumbbell Row, Shrugs' },
  { key: 'legs', name: 'Legs', description: 'RDL, Squats' },
] as const;

export const STARTER_EXERCISES = [
  { key: 'preacher', templateKey: 'arms', order: 1, name: 'Preacher Curls', muscle_group: 'Biceps', weight: 10.0, min: 8, max: 12, notes: 'Arms workout exercise 1' },
  { key: 'skull', templateKey: 'arms', order: 2, name: 'Skull Crushers', muscle_group: 'Triceps', weight: 10.0, min: 8, max: 12, notes: 'Arms workout exercise 2' },
  { key: 'front_raise', templateKey: 'arms', order: 3, name: 'Front Raise', muscle_group: 'Shoulders', weight: 10.0, min: 8, max: 12, notes: 'Arms workout exercise 3' },
  { key: 'lat_raise', templateKey: 'arms', order: 4, name: 'Lateral Raise', muscle_group: 'Shoulders', weight: 10.0, min: 8, max: 12, notes: 'Arms workout exercise 4' },
  { key: 'wide_row', templateKey: 'back', order: 1, name: 'Wide Dumbell Row', muscle_group: 'Back', weight: 10.0, min: 8, max: 12, notes: 'Back workout exercise 1' },
  { key: 'close_row', templateKey: 'back', order: 2, name: 'Close Dumbell row', muscle_group: 'Back', weight: 10.0, min: 8, max: 12, notes: 'Back workout exercise 2' },
  { key: 'shrugs', templateKey: 'back', order: 3, name: 'Shrugs', muscle_group: 'Back', weight: 10.0, min: 8, max: 12, notes: 'Back workout exercise 3' },
  { key: 'rdl', templateKey: 'legs', order: 1, name: 'RDL', muscle_group: 'Legs', weight: 10.0, min: 8, max: 12, notes: 'Legs workout exercise 1' },
  { key: 'squats', templateKey: 'legs', order: 2, name: 'Squats', muscle_group: 'Legs', weight: 10.0, min: 8, max: 12, notes: 'Legs workout exercise 2' },
] as const;

export const STARTER_SCHEDULE: { cycle_order: number; workout_type: string; templateKey: string | null }[] = [
  { cycle_order: 1, workout_type: 'Arms', templateKey: 'arms' },
  { cycle_order: 2, workout_type: 'Back', templateKey: 'back' },
  { cycle_order: 3, workout_type: 'Legs', templateKey: 'legs' },
  { cycle_order: 4, workout_type: 'Rest', templateKey: null },
  { cycle_order: 5, workout_type: 'Arms', templateKey: 'arms' },
  { cycle_order: 6, workout_type: 'Back', templateKey: 'back' },
];

/**
 * Seeds a fresh set of templates, 6-day rotation, and 9 starter exercises for a specific user.
 * Completely isolated from other users' records.
 */
export async function seedUserDefaults(db: DbClient, userId: number, resetExisting = false): Promise<void> {
  await db.transaction(async (tx) => {
    if (resetExisting) {
      await tx.execute(
        `DELETE FROM set_logs WHERE exercise_log_id IN (
           SELECT el.id FROM exercise_logs el
           JOIN workout_sessions ws ON el.session_id = ws.id
           WHERE ws.user_id = ?
         )`,
        [userId]
      );
      await tx.execute(
        `DELETE FROM exercise_logs WHERE session_id IN (
           SELECT id FROM workout_sessions WHERE user_id = ?
         )`,
        [userId]
      );
      await tx.execute('DELETE FROM workout_sessions WHERE user_id = ?', [userId]);
      await tx.execute(
        `DELETE FROM template_exercises WHERE template_id IN (
           SELECT id FROM workout_templates WHERE user_id = ?
         )`,
        [userId]
      );
      await tx.execute('DELETE FROM scheduled_workouts WHERE user_id = ?', [userId]);
      await tx.execute('DELETE FROM exercises WHERE user_id = ?', [userId]);
      await tx.execute('DELETE FROM workout_templates WHERE user_id = ?', [userId]);
    } else {
      const existing = await tx.queryOne<{ count: number }>(
        'SELECT COUNT(*) as count FROM workout_templates WHERE user_id = ?',
        [userId]
      );
      if (Number(existing?.count || 0) > 0) {
        return;
      }
    }

    const templateIdByKey = new Map<string, number>();
    for (const tpl of STARTER_TEMPLATES) {
      const inserted = await tx.queryOne<{ id: number }>(
        `INSERT INTO workout_templates (user_id, name, description)
         VALUES (?, ?, ?)
         RETURNING id`,
        [userId, tpl.name, tpl.description]
      );
      templateIdByKey.set(tpl.key, Number(inserted!.id));
    }

    for (const item of STARTER_SCHEDULE) {
      const tplId = item.templateKey ? templateIdByKey.get(item.templateKey) ?? null : null;
      await tx.execute(
        `INSERT INTO scheduled_workouts (user_id, cycle_order, workout_type, template_id)
         VALUES (?, ?, ?, ?)`,
        [userId, item.cycle_order, item.workout_type, tplId]
      );
    }

    for (const ex of STARTER_EXERCISES) {
      const insertedEx = await tx.queryOne<{ id: number }>(
        `INSERT INTO exercises (user_id, name, muscle_group, default_weight, target_min_reps, target_max_reps, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         RETURNING id`,
        [userId, ex.name, ex.muscle_group, ex.weight, ex.min, ex.max, ex.notes]
      );
      const exId = Number(insertedEx!.id);
      const tplId = templateIdByKey.get(ex.templateKey);
      if (tplId) {
        await tx.execute(
          `INSERT INTO template_exercises (template_id, exercise_id, exercise_order, default_sets)
           VALUES (?, ?, ?, ?)`,
          [tplId, exId, ex.order, 3]
        );
      }
    }

    if (tx.syncSequences) {
      await tx.syncSequences();
    }
  });
}

/**
 * Ensures initial seed exists on brand-new databases only.
 * Existing databases with user data are untouched.
 */
export async function seedDatabase(db: DbClient, force: boolean = false): Promise<void> {
  if (force) {
    await seedUserDefaults(db, 1, true);
    return;
  }

  const existingUsers = await db.queryOne<{ count: number }>(
    'SELECT COUNT(*) as count FROM users'
  );

  if (Number(existingUsers?.count || 0) > 0) {
    return; // Already initialized — preserve existing users & workouts
  }

  await db.execute(
    `INSERT INTO users (id, username) VALUES (1, 'Athlete') ON CONFLICT (id) DO NOTHING`
  );
  await seedUserDefaults(db, 1, false);
  console.log(`Database seeded (${db.dialect}) for initial owner account.`);
}
