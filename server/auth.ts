import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AdminRole } from '../src/types.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  return fromEnv && fromEnv.length >= 16 ? fromEnv : EPHEMERAL_SESSION_SECRET;
}

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: AdminRole;
  barberId: string | null;
  scope?: 'session' | 'mfa_challenge';
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  adminUser?: SessionPayload;
}

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const MFA_CHALLENGE_TTL_MS = 1000 * 60 * 5; // 5 minutes

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

function signPayload(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyPayload(token: string): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  try {
    const a = Buffer.from(signature, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.sub || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function signSessionToken(user: {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  barberId: string | null;
}): string {
  return signPayload({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    barberId: user.barberId,
    scope: 'session',
    exp: Date.now() + TOKEN_TTL_MS,
  });
}

export function verifySessionToken(token: string): SessionPayload | null {
  const payload = verifyPayload(token);
  if (!payload || payload.scope === 'mfa_challenge') return null;
  return payload;
}

export function signMfaChallengeToken(user: {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  barberId: string | null;
}): string {
  return signPayload({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    barberId: user.barberId,
    scope: 'mfa_challenge',
    exp: Date.now() + MFA_CHALLENGE_TTL_MS,
  });
}

export function verifyMfaChallengeToken(token: string): SessionPayload | null {
  const payload = verifyPayload(token);
  if (!payload || payload.scope !== 'mfa_challenge') return null;
  return payload;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Sesión no iniciada. Inicia sesión en el panel de administración.' });
    return;
  }
  const payload = verifySessionToken(match[1].trim());
  if (!payload) {
    res.status(401).json({ error: 'Tu sesión ha expirado o no es válida. Vuelve a iniciar sesión.' });
    return;
  }
  req.adminUser = payload;
  next();
}

export function requireRole(roles: AdminRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.adminUser) {
      res.status(401).json({ error: 'No autorizado.' });
      return;
    }
    if (!roles.includes(req.adminUser.role)) {
      res.status(403).json({ error: 'No tienes permisos suficientes para realizar esta acción.' });
      return;
    }
    next();
  };
}
