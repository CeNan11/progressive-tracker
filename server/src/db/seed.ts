import { DbClient } from './types';

/**
 * STRICT INITIAL EXERCISE WHITELIST:
 * Only the following 9 exercises are seeded.
 * Arms: Preacher Curls, Skull Crushers, Front Raise, Lateral Raise
 * Back: Wide Dumbell Row, Close Dumbell row, Shrugs
 * Legs: RDL, Squats
 */
export async function seedDatabase(db: DbClient, force: boolean = false): Promise<void> {
  const existingTemplates = await db.queryOne<{ count: number }>(
    'SELECT COUNT(*) as count FROM workout_templates'
  );

  if (Number(existingTemplates?.count || 0) > 0 && !force) {
    return; // Already seeded
  }

  await db.transaction(async (tx) => {
    if (force) {
      await tx.execute('DELETE FROM set_logs');
      await tx.execute('DELETE FROM exercise_logs');
      await tx.execute('DELETE FROM workout_sessions');
      await tx.execute('DELETE FROM template_exercises');
      await tx.execute('DELETE FROM scheduled_workouts');
      await tx.execute('DELETE FROM exercises');
      await tx.execute('DELETE FROM workout_templates');
      await tx.execute('DELETE FROM users');
    } else {
      // Double-check inside transaction to avoid race condition on concurrent cold starts
      const check = await tx.queryOne<{ count: number }>(
        'SELECT COUNT(*) as count FROM workout_templates'
      );
      if (Number(check?.count || 0) > 0) {
        return;
      }
    }

    // 1. User
    await tx.execute(
      'INSERT INTO users (id, username) VALUES (?, ?) ON CONFLICT (id) DO NOTHING',
      [1, 'Athlete']
    );

    // 2. Workout Templates
    const templates: [number, string, string][] = [
      [1, 'Arms', 'Preacher Curls, Skull Crushers, Front Raise, Lateral Raise'],
      [2, 'Back', 'Wide Dumbell Row, Close Dumbell row, Shrugs'],
      [3, 'Legs', 'RDL, Squats'],
    ];
    for (const [id, name, desc] of templates) {
      await tx.execute(
        'INSERT INTO workout_templates (id, name, description) VALUES (?, ?, ?) ON CONFLICT (id) DO NOTHING',
        [id, name, desc]
      );
    }

    // 3. Configurable 6-Day Workout Schedule:
    // 1: Arms, 2: Back, 3: Legs, 4: Rest, 5: Arms, 6: Back
    const scheduleItems: [number, string, number | null][] = [
      [1, 'Arms', 1],
      [2, 'Back', 2],
      [3, 'Legs', 3],
      [4, 'Rest', null],
      [5, 'Arms', 1],
      [6, 'Back', 2],
    ];
    for (const [order, type, templateId] of scheduleItems) {
      await tx.execute(
        'INSERT INTO scheduled_workouts (cycle_order, workout_type, template_id) VALUES (?, ?, ?) ON CONFLICT (cycle_order) DO NOTHING',
        [order, type, templateId]
      );
    }

    // 4. Strict 9 Exercises (Preserving exact requested names)
    const exercises: [number, string, string, number, number, number, string][] = [
      [1, 'Preacher Curls', 'Biceps', 10.0, 8, 12, 'Arms workout exercise 1'],
      [2, 'Skull Crushers', 'Triceps', 10.0, 8, 12, 'Arms workout exercise 2'],
      [3, 'Front Raise', 'Shoulders', 10.0, 8, 12, 'Arms workout exercise 3'],
      [4, 'Lateral Raise', 'Shoulders', 10.0, 8, 12, 'Arms workout exercise 4'],
      [5, 'Wide Dumbell Row', 'Back', 10.0, 8, 12, 'Back workout exercise 1'],
      [6, 'Close Dumbell row', 'Back', 10.0, 8, 12, 'Back workout exercise 2'],
      [7, 'Shrugs', 'Back', 10.0, 8, 12, 'Back workout exercise 3'],
      [8, 'RDL', 'Legs', 10.0, 8, 12, 'Legs workout exercise 1'],
      [9, 'Squats', 'Legs', 10.0, 8, 12, 'Legs workout exercise 2'],
    ];
    for (const row of exercises) {
      await tx.execute(
        `INSERT INTO exercises (id, name, muscle_group, default_weight, target_min_reps, target_max_reps, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO NOTHING`,
        row
      );
    }

    // 5. Template Exercises mapping
    const templateExercises: [number, number, number, number][] = [
      [1, 1, 1, 3], // Arms: Preacher Curls
      [1, 2, 2, 3], // Arms: Skull Crushers
      [1, 3, 3, 3], // Arms: Front Raise
      [1, 4, 4, 3], // Arms: Lateral Raise
      [2, 5, 1, 3], // Back: Wide Dumbell Row
      [2, 6, 2, 3], // Back: Close Dumbell row
      [2, 7, 3, 3], // Back: Shrugs
      [3, 8, 1, 3], // Legs: RDL
      [3, 9, 2, 3], // Legs: Squats
    ];
    for (const row of templateExercises) {
      await tx.execute(
        `INSERT INTO template_exercises (template_id, exercise_id, exercise_order, default_sets)
         VALUES (?, ?, ?, ?)
         ON CONFLICT (template_id, exercise_id) DO NOTHING`,
        row
      );
    }

    if (tx.syncSequences) {
      await tx.syncSequences();
    }
  });

  console.log(`Database seeded (${db.dialect}) with STRICT 9-exercise whitelist.`);
}
