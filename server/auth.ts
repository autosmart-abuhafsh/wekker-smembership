import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : EPHEMERAL_SECRET;
}

export const SESSION_COOKIE_NAME = 'wekkers_session';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export interface SessionPayload {
  uid: number;
  role: 'owner' | 'admin' | 'kasir' | 'customer';
  exp: number;
}

export function signSessionToken(uid: number, role: SessionPayload['role'], ttlMs = 1000 * 60 * 60 * 24 * 7): string {
  const payload: SessionPayload = {
    uid,
    role,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.uid !== 'number' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      result[k] = decodeURIComponent(v);
    }
  }
  return result;
}

export function setSessionCookie(req: Request, res: Response, token: string) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${60 * 60 * 24 * 7}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export interface AuthenticatedRequest extends Request {
  authUser?: {
    id: number;
    name: string;
    email: string | null;
    phone: string;
    role: 'owner' | 'admin' | 'kasir' | 'customer';
    status: 'active' | 'inactive';
    created_at: string;
  };
}

function isOriginTrustedForCookieMutation(req: Request): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) return true;
  if (req.headers['x-requested-with'] === 'WekkersApp') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const parsed = new URL(origin);
      return parsed.host === host;
    } catch {
      return false;
    }
  }
  return false;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  let usedCookie = false;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookieHeader(req.headers.cookie);
    if (cookies[SESSION_COOKIE_NAME]) {
      token = cookies[SESSION_COOKIE_NAME];
      usedCookie = true;
    }
  }

  if (!token) {
    return res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
  }

  if (usedCookie && !isOriginTrustedForCookieMutation(req)) {
    return res.status(403).json({ error: 'Permintaan lintas origin tidak diizinkan.' });
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Sesi login telah berakhir. Silakan login kembali.' });
  }

  const user = db
    .prepare('SELECT id, name, email, phone, role, status, created_at FROM users WHERE id = ?')
    .get(payload.uid) as AuthenticatedRequest['authUser'] | undefined;

  if (!user || user.status !== 'active') {
    return res.status(401).json({ error: 'Akun tidak aktif atau tidak ditemukan.' });
  }

  req.authUser = user;
  next();
}

export function requireRole(...roles: Array<'owner' | 'admin' | 'kasir' | 'customer'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      return res.status(401).json({ error: 'Autentikasi diperlukan.' });
    }
    if (!roles.includes(req.authUser.role)) {
      return res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk fitur ini.' });
    }
    next();
  };
}

export function resolveOptionalAuthUser(req: AuthenticatedRequest): AuthenticatedRequest['authUser'] | null {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookieHeader(req.headers.cookie);
    if (cookies[SESSION_COOKIE_NAME]) {
      token = cookies[SESSION_COOKIE_NAME];
    }
  }
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const user = db
    .prepare('SELECT id, name, email, phone, role, status, created_at FROM users WHERE id = ?')
    .get(payload.uid) as AuthenticatedRequest['authUser'] | undefined;
  if (!user || user.status !== 'active') return null;
  return user;
}

export function verifyConstantTimeText(input: string, expected: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

interface ScopedUnlockPayload {
  scope: 'settings_unlock' | 'admin_unlock';
  uid: number;
  exp: number;
}

function signScopedUnlockToken(
  scope: 'settings_unlock' | 'admin_unlock',
  uid: number,
  ttlMs = 1000 * 60 * 30,
): string {
  const payload: ScopedUnlockPayload = {
    scope,
    uid,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(`${scope}:${encoded}`).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyScopedUnlockToken(
  token: string,
  expectedUid: number,
  expectedScope: 'settings_unlock' | 'admin_unlock',
): boolean {
  if (!token || typeof token !== 'string') return false;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${expectedScope}:${encoded}`)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as ScopedUnlockPayload;
    if (!parsed || parsed.scope !== expectedScope) return false;
    if (parsed.uid !== expectedUid) return false;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return false;
    return true;
  } catch {
    return false;
  }
}

export function signSettingsUnlockToken(uid: number, ttlMs = 1000 * 60 * 30): string {
  return signScopedUnlockToken('settings_unlock', uid, ttlMs);
}

export function verifySettingsUnlockToken(token: string, expectedUid: number): boolean {
  return verifyScopedUnlockToken(token, expectedUid, 'settings_unlock');
}

export function signAdminUnlockToken(uid: number, ttlMs = 1000 * 60 * 30): string {
  return signScopedUnlockToken('admin_unlock', uid, ttlMs);
}

export function verifyAdminUnlockToken(token: string, expectedUid: number): boolean {
  return verifyScopedUnlockToken(token, expectedUid, 'admin_unlock');
}

export function requireSettingsUnlock(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authUser) {
    return res.status(401).json({ error: 'Autentikasi diperlukan.' });
  }
  const rawToken = String(req.headers['x-settings-token'] || '').trim();
  if (!verifySettingsUnlockToken(rawToken, req.authUser.id)) {
    return res.status(403).json({
      error: 'Masukkan password Pengaturan terlebih dahulu untuk mengakses fitur ini.',
      settingsLocked: true,
    });
  }
  next();
}

export function requireAdminUnlock(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authUser) {
    return res.status(401).json({ error: 'Autentikasi diperlukan.' });
  }
  const rawToken = String(req.headers['x-admin-token'] || '').trim();
  if (!verifyAdminUnlockToken(rawToken, req.authUser.id)) {
    return res.status(403).json({
      error: 'Masukkan password Manajemen Akun terlebih dahulu untuk mengakses fitur ini.',
      adminLocked: true,
    });
  }
  next();
}

