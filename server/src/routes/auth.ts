import { Router, Request, Response } from 'express';
import { DbClient } from '../db/types';
import { seedUserDefaults } from '../db/seed';
import {
  AuthenticatedRequest,
  createSession,
  extractToken,
  getUserByToken,
  hashPassword,
  hasUnclaimedOwner,
  requireAuth,
  verifyPassword,
} from '../services/authService';

function isUniqueError(err: any): boolean {
  return (
    err?.code === '23505' ||
    (typeof err?.message === 'string' &&
      (err.message.includes('UNIQUE constraint failed') ||
        err.message.includes('duplicate key value violates unique constraint')))
  );
}

export function createAuthRouter(db: DbClient): Router {
  const router = Router();

  // GET auth status (public) — checks current token + whether legacy owner account needs claiming
  router.get('/status', async (req: Request, res: Response) => {
    try {
      const token = extractToken(req);
      const user = token ? await getUserByToken(db, token) : null;
      const unclaimed = await hasUnclaimedOwner(db);

      let ownerWorkoutCount = 0;
      if (unclaimed) {
        const row = await db.queryOne<{ count: number }>(
          'SELECT COUNT(*) as count FROM workout_sessions WHERE user_id = 1'
        );
        ownerWorkoutCount = Number(row?.count || 0);
      }

      res.json({
        authenticated: Boolean(user),
        user,
        has_unclaimed_owner: unclaimed,
        owner_workout_count: ownerWorkoutCount,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST claim existing owner progress (user id = 1) — permanently disabled once password_hash is set!
  router.post('/claim-owner', async (req: Request, res: Response) => {
    try {
      const unclaimed = await hasUnclaimedOwner(db);
      if (!unclaimed) {
        return res.status(403).json({
          error: 'The owner account has already been claimed. Please sign in or create a new account.',
        });
      }

      const username = String(req.body?.username || '').trim();
      const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : null;
      const password = String(req.body?.password || '');

      if (username.length < 2 || username.length > 32) {
        return res.status(400).json({ error: 'Username must be between 2 and 32 characters.' });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters.' });
      }

      const passwordHash = hashPassword(password);

      const updated = await db.queryOne<{
        id: number;
        username: string;
        email: string | null;
        created_at: string;
      }>(
        `UPDATE users
         SET username = ?, email = ?, password_hash = ?
         WHERE id = 1 AND password_hash IS NULL
         RETURNING id, username, email, created_at`,
        [username, email || null, passwordHash]
      );

      if (!updated) {
        return res.status(403).json({ error: 'Owner account was already claimed.' });
      }

      const token = await createSession(db, Number(updated.id));

      res.json({
        token,
        user: {
          id: Number(updated.id),
          username: updated.username,
          email: updated.email ?? null,
          created_at: updated.created_at,
        },
        message: 'Your existing workout progress is now locked to your account!',
      });
    } catch (err: any) {
      if (isUniqueError(err)) {
        return res.status(400).json({ error: 'That username or email is already taken.' });
      }
      res.status(500).json({ error: err.message });
    }
  });

  // POST register a brand-new isolated user account
  router.post('/register', async (req: Request, res: Response) => {
    try {
      const username = String(req.body?.username || '').trim();
      const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : null;
      const password = String(req.body?.password || '');

      if (username.length < 2 || username.length > 32) {
        return res.status(400).json({ error: 'Username must be between 2 and 32 characters.' });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters.' });
      }

      // Case-insensitive username/email uniqueness check
      const existing = await db.queryOne<{ id: number }>(
        `SELECT id FROM users WHERE LOWER(username) = LOWER(?) ${email ? 'OR LOWER(email) = LOWER(?)' : ''}`,
        email ? [username, email] : [username]
      );
      if (existing) {
        return res.status(400).json({ error: 'That username or email is already registered.' });
      }

      const passwordHash = hashPassword(password);

      const created = await db.queryOne<{
        id: number;
        username: string;
        email: string | null;
        created_at: string;
      }>(
        `INSERT INTO users (username, email, password_hash)
         VALUES (?, ?, ?)
         RETURNING id, username, email, created_at`,
        [username, email || null, passwordHash]
      );

      const newUserId = Number(created!.id);

      // Seed fresh isolated templates, 6-day split, and 9 starter exercises for this new user
      await seedUserDefaults(db, newUserId, false);

      const token = await createSession(db, newUserId);

      res.status(201).json({
        token,
        user: {
          id: newUserId,
          username: created!.username,
          email: created!.email ?? null,
          created_at: created!.created_at,
        },
      });
    } catch (err: any) {
      if (isUniqueError(err)) {
        return res.status(400).json({ error: 'That username or email is already registered.' });
      }
      res.status(500).json({ error: err.message });
    }
  });

  // POST login (accepts username OR email)
  router.post('/login', async (req: Request, res: Response) => {
    try {
      const identifier = String(req.body?.identifier || req.body?.username || req.body?.email || '').trim();
      const password = String(req.body?.password || '');

      if (!identifier || !password) {
        return res.status(400).json({ error: 'Username/email and password are required.' });
      }

      const user = await db.queryOne<{
        id: number;
        username: string;
        email: string | null;
        password_hash: string | null;
        created_at: string;
      }>(
        `SELECT id, username, email, password_hash, created_at
         FROM users
         WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?)
         LIMIT 1`,
        [identifier, identifier]
      );

      if (!user || !verifyPassword(password, user.password_hash)) {
        return res.status(401).json({ error: 'Invalid username/email or password.' });
      }

      const token = await createSession(db, Number(user.id));

      res.json({
        token,
        user: {
          id: Number(user.id),
          username: user.username,
          email: user.email ?? null,
          created_at: user.created_at,
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST logout
  router.post('/logout', async (req: Request, res: Response) => {
    try {
      const token = extractToken(req);
      if (token) {
        await db.execute('DELETE FROM user_sessions WHERE token = ?', [token]);
      }
      res.json({ message: 'Signed out successfully.' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET current authenticated user
  router.get('/me', requireAuth(db), async (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  // PUT update profile / change password
  router.put('/profile', requireAuth(db), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.userId!;
      const username = req.body?.username ? String(req.body.username).trim() : undefined;
      const email =
        req.body?.email !== undefined
          ? String(req.body.email || '').trim().toLowerCase() || null
          : undefined;
      const currentPassword = req.body?.currentPassword ? String(req.body.currentPassword) : '';
      const newPassword = req.body?.newPassword ? String(req.body.newPassword) : '';

      const current = await db.queryOne<{
        id: number;
        username: string;
        email: string | null;
        password_hash: string | null;
      }>('SELECT id, username, email, password_hash FROM users WHERE id = ?', [userId]);

      if (!current) {
        return res.status(404).json({ error: 'User not found.' });
      }

      let nextPasswordHash = current.password_hash;
      if (newPassword) {
        if (newPassword.length < 6) {
          return res.status(400).json({ error: 'New password must be at least 6 characters.' });
        }
        if (current.password_hash && !verifyPassword(currentPassword, current.password_hash)) {
          return res.status(401).json({ error: 'Current password is incorrect.' });
        }
        nextPasswordHash = hashPassword(newPassword);
      }

      const nextUsername = username ?? current.username;
      if (nextUsername.length < 2 || nextUsername.length > 32) {
        return res.status(400).json({ error: 'Username must be between 2 and 32 characters.' });
      }
      const nextEmail = email !== undefined ? email : current.email;

      const updated = await db.queryOne<{
        id: number;
        username: string;
        email: string | null;
        created_at: string;
      }>(
        `UPDATE users
         SET username = ?, email = ?, password_hash = ?
         WHERE id = ?
         RETURNING id, username, email, created_at`,
        [nextUsername, nextEmail, nextPasswordHash, userId]
      );

      res.json({
        user: {
          id: Number(updated!.id),
          username: updated!.username,
          email: updated!.email ?? null,
          created_at: updated!.created_at,
        },
        message: 'Account updated successfully.',
      });
    } catch (err: any) {
      if (isUniqueError(err)) {
        return res.status(400).json({ error: 'That username or email is already taken.' });
      }
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
