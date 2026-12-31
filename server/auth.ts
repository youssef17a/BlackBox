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
  rememberMe?: boolean;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  adminUser?: SessionPayload;
}

export const SESSION_COOKIE_NAME = 'bb_admin_session';
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const REMEMBER_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const MFA_CHALLENGE_TTL_MS = 1000 * 60 * 5; // 5 minutes
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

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

export function signSessionToken(
  user: {
    id: string;
    email: string;
    name: string;
    role: AdminRole;
    barberId: string | null;
  },
  rememberMe = false,
): string {
  const ttl = rememberMe ? REMEMBER_TTL_MS : TOKEN_TTL_MS;
  return signPayload({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    barberId: user.barberId,
    scope: 'session',
    rememberMe,
    exp: Date.now() + ttl,
  });
}

export function verifySessionToken(token: string): SessionPayload | null {
  const payload = verifyPayload(token);
  if (!payload || payload.scope === 'mfa_challenge') return null;
  return payload;
}

export function signMfaChallengeToken(
  user: {
    id: string;
    email: string;
    name: string;
    role: AdminRole;
    barberId: string | null;
  },
  rememberMe = false,
): string {
  return signPayload({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    barberId: user.barberId,
    scope: 'mfa_challenge',
    rememberMe,
    exp: Date.now() + MFA_CHALLENGE_TTL_MS,
  });
}

export function verifyMfaChallengeToken(token: string): SessionPayload | null {
  const payload = verifyPayload(token);
  if (!payload || payload.scope !== 'mfa_challenge') return null;
  return payload;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function hasValidCookieCsrf(req: Request): boolean {
  const xrw = String(req.headers['x-requested-with'] || '');
  if (xrw === 'XMLHttpRequest') return true;
  const originHeader = String(req.headers.origin || '').trim();
  if (!originHeader) return false;
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (!hostHeader) return false;
  try {
    const originHost = new URL(originHeader).host.toLowerCase();
    return originHost === hostHeader;
  } catch {
    return false;
  }
}

export function setSessionCookie(res: Response, token: string, rememberMe = false): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  if (rememberMe) {
    parts.push(`Max-Age=${Math.floor(REMEMBER_TTL_MS / 1000)}`);
  }
  res.append('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
    'Max-Age=0',
  ];
  res.append('Set-Cookie', parts.join('; '));
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  let token = match ? match[1].trim() : '';
  let fromCookie = false;

  if (!token) {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[SESSION_COOKIE_NAME]) {
      token = cookies[SESSION_COOKIE_NAME];
      fromCookie = true;
    }
  }

  if (!token) {
    res.status(401).json({ error: 'Sesión no iniciada. Inicia sesión en el panel de administración.' });
    return;
  }

  if (fromCookie && !SAFE_METHODS.has(req.method.toUpperCase()) && !hasValidCookieCsrf(req)) {
    res.status(403).json({ error: 'Solicitud bloqueada por protección de sesión.' });
    return;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    if (fromCookie) clearSessionCookie(res);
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
