import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { DbClient } from '../db/types';

export interface AuthUser {
  id: number;
  username: string;
  email: string | null;
  created_at: string;
}

export interface AuthenticatedRequest extends Request {
  userId?: number;
  user?: AuthUser;
}

const SESSION_TTL_DAYS = 30;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export async function createSession(db: DbClient, userId: number): Promise<string> {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await db.execute(
    `INSERT INTO user_sessions (token, user_id, expires_at) VALUES (?, ?, ?)`,
    [token, userId, expiresAt]
  );
  return token;
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.trim()) {
    return queryToken.trim();
  }
  return null;
}

export async function getUserByToken(db: DbClient, token: string): Promise<AuthUser | null> {
  const row = await db.queryOne<{
    id: number;
    username: string;
    email: string | null;
    created_at: string;
    expires_at: string;
  }>(
    `SELECT u.id, u.username, u.email, u.created_at, s.expires_at
     FROM user_sessions s
     JOIN users u ON s.user_id = u.id
     WHERE s.token = ?`,
    [token]
  );

  if (!row) return null;

  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
    await db.execute('DELETE FROM user_sessions WHERE token = ?', [token]);
    return null;
  }

  return {
    id: Number(row.id),
    username: row.username,
    email: row.email ?? null,
    created_at: row.created_at,
  };
}

export async function hasUnclaimedOwner(db: DbClient): Promise<boolean> {
  const owner = await db.queryOne<{ id: number; password_hash: string | null }>(
    'SELECT id, password_hash FROM users WHERE id = 1'
  );
  if (!owner || owner.password_hash) return false;

  // Check if owner actually has seeded/existing data
  const sessions = await db.queryOne<{ count: number }>(
    'SELECT COUNT(*) as count FROM workout_sessions WHERE user_id = 1'
  );
  const exercises = await db.queryOne<{ count: number }>(
    'SELECT COUNT(*) as count FROM exercises WHERE user_id = 1'
  );
  return Number(sessions?.count || 0) > 0 || Number(exercises?.count || 0) > 0;
}

/**
 * Express middleware enforcing authenticated multi-user isolation on all protected API routes.
 */
export function requireAuth(db: DbClient) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: 'Authentication required. Please sign in.' });
      }

      const user = await getUserByToken(db, token);
      if (!user) {
        return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      }

      req.userId = user.id;
      req.user = user;
      next();
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Authentication check failed.' });
    }
  };
}

export function getReqUserId(req: Request): number {
  const userId = (req as AuthenticatedRequest).userId;
  if (!userId) {
    throw new Error('Unauthorized: missing authenticated user context.');
  }
  return userId;
}
