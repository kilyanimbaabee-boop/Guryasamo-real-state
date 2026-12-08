import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export interface AuthenticatedUser {
  id: string;
  username: string;
  role: 'ADMIN' | 'USER' | 'AGENT';
  fullName: string;
  email: string;
  phone: string;
  avatarUrl: string;
  status: 'ACTIVE' | 'INACTIVE';
  mustChangePassword: boolean;
  tokenVersion: number;
  createdAt: string;
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

interface TokenPayload {
  uid: string;
  role: string;
  tv: number;
  exp: number;
}

export function signSessionToken(user: { id: string; role: string; token_version: number }): string {
  const payload: TokenPayload = {
    uid: user.id,
    role: user.role,
    tv: user.token_version,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function sanitizeUserRow(row: Record<string, unknown>): AuthenticatedUser {
  return {
    id: String(row.id),
    username: String(row.username),
    role: row.role as 'ADMIN' | 'USER' | 'AGENT',
    fullName: String(row.full_name || ''),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    avatarUrl: String(row.avatar_url || ''),
    status: row.status as 'ACTIVE' | 'INACTIVE',
    mustChangePassword: Number(row.must_change_password) === 1,
    tokenVersion: Number(row.token_version || 1),
    createdAt: String(row.created_at || ''),
  };
}

export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.slice(7).trim();
  const payload = verifySessionToken(token);
  if (!payload) return next();

  const row = db
    .prepare('SELECT id, username, role, full_name, email, phone, avatar_url, status, must_change_password, token_version, created_at FROM users WHERE id = ?')
    .get(payload.uid) as Record<string, unknown> | undefined;

  if (row && row.status === 'ACTIVE' && Number(row.token_version) === payload.tv) {
    req.authUser = sanitizeUserRow(row);
  }
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }

  const row = db
    .prepare('SELECT id, username, role, full_name, email, phone, avatar_url, status, must_change_password, token_version, created_at FROM users WHERE id = ?')
    .get(payload.uid) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  if (row.status !== 'ACTIVE') {
    res.status(403).json({ error: 'Account is deactivated. Contact the administrator.' });
    return;
  }
  if (Number(row.token_version) !== payload.tv) {
    res.status(401).json({ error: 'Session revoked. Please sign in again.' });
    return;
  }

  req.authUser = sanitizeUserRow(row);
  next();
}

export function requirePasswordChanged(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.authUser?.mustChangePassword) {
    res.status(403).json({
      error: 'You must change your temporary password before accessing this resource.',
      code: 'PASSWORD_CHANGE_REQUIRED',
    });
    return;
  }
  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.authUser || req.authUser.role !== 'ADMIN') {
    res.status(403).json({ error: 'Administrator permission required.' });
    return;
  }
  next();
}
