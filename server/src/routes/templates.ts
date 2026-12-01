import { Router, Request, Response } from 'express';
import { DbClient } from '../db/types';
import { getReqUserId } from '../services/authService';

export function createTemplatesRouter(db: DbClient): Router {
  const router = Router();

  // GET all templates for authenticated user
  router.get('/', async (req: Request, res: Response) => {
    try {
      const userId = getReqUserId(req);
      const templates = await db.queryAll<any>(
        'SELECT * FROM workout_templates WHERE user_id = ? ORDER BY name ASC',
        [userId]
      );

      const result = await Promise.all(
        templates.map(async (t) => {
          const exercises = await db.queryAll<any>(
            `SELECT 
              e.*,
              te.exercise_order,
              te.default_sets
             FROM template_exercises te
             JOIN exercises e ON te.exercise_id = e.id
             WHERE te.template_id = ? AND e.user_id = ?
             ORDER BY te.exercise_order ASC`,
            [t.id, userId]
          );

          return {
            ...t,
            id: Number(t.id),
            exercises,
          };
        })
      );

      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET single template by ID
  router.get('/:id', async (req: Request, res: Response) => {
    try {
      const userId = getReqUserId(req);
      const id = parseInt(String(req.params.id), 10);
      const template = await db.queryOne<any>(
        'SELECT * FROM workout_templates WHERE id = ? AND user_id = ?',
        [id, userId]
      );

      if (!template) {
        return res.status(404).json({ error: 'Workout template not found.' });
      }

      const exercises = await db.queryAll<any>(
        `SELECT 
          e.*,
          te.exercise_order,
          te.default_sets
         FROM template_exercises te
         JOIN exercises e ON te.exercise_id = e.id
         WHERE te.template_id = ? AND e.user_id = ?
         ORDER BY te.exercise_order ASC`,
        [template.id, userId]
      );

      res.json({
        ...template,
        id: Number(template.id),
        exercises,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST create template
  router.post('/', async (req: Request, res: Response) => {
    try {
      const userId = getReqUserId(req);
      const { name, description, exercises } = req.body;

      if (!name || typeof name !== 'string') {
        return res.status(400).json({ error: 'Template name is required.' });
      }

      const created = await db.transaction(async (tx) => {
        const inserted = await tx.queryOne<any>(
          'INSERT INTO workout_templates (user_id, name, description) VALUES (?, ?, ?) RETURNING *',
          [userId, name.trim(), description ? description.trim() : null]
        );

        const templateId = Number(inserted.id);

        if (Array.isArray(exercises)) {
          for (let idx = 0; idx < exercises.length; idx++) {
            const ex = exercises[idx];
            await tx.execute(
              `INSERT INTO template_exercises (template_id, exercise_id, exercise_order, default_sets)
               VALUES (?, ?, ?, ?)`,
              [templateId, ex.exercise_id || ex.id, ex.exercise_order || idx + 1, ex.default_sets || 3]
            );
          }
        }

        return inserted;
      });

      res.status(201).json(created);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // PUT update template
  router.put('/:id', async (req: Request, res: Response) => {
    try {
      const userId = getReqUserId(req);
      const id = parseInt(String(req.params.id), 10);
      const { name, description, exercises } = req.body;

      if (!name || typeof name !== 'string') {
        return res.status(400).json({ error: 'Template name is required.' });
      }

      const updated = await db.transaction(async (tx) => {
        const row = await tx.queryOne<any>(
          `UPDATE workout_templates
           SET name = ?, description = ?
           WHERE id = ? AND user_id = ?
           RETURNING *`,
          [name.trim(), description ? description.trim() : null, id, userId]
        );

        if (row && Array.isArray(exercises)) {
          await tx.execute('DELETE FROM template_exercises WHERE template_id = ?', [id]);

          for (let idx = 0; idx < exercises.length; idx++) {
            const ex = exercises[idx];
            await tx.execute(
              `INSERT INTO template_exercises (template_id, exercise_id, exercise_order, default_sets)
               VALUES (?, ?, ?, ?)`,
              [id, ex.exercise_id || ex.id, ex.exercise_order || idx + 1, ex.default_sets || 3]
            );
          }
        }

        return row;
      });

      if (!updated) {
        return res.status(404).json({ error: 'Template not found.' });
      }

      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // DELETE template
  router.delete('/:id', async (req: Request, res: Response) => {
    try {
      const userId = getReqUserId(req);
      const id = parseInt(String(req.params.id), 10);
      const info = await db.execute(
        'DELETE FROM workout_templates WHERE id = ? AND user_id = ?',
        [id, userId]
      );

      if (info.rowCount === 0) {
        return res.status(404).json({ error: 'Template not found.' });
      }

      res.json({ message: 'Template deleted successfully.' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
