import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'admin-sessions.json');
const SESSION_COOKIE_NAME = 'lankabus_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 4; // 4 hours

interface StoredAdminAuth {
  saltHex: string;
  hashHex: string;
  updatedAt: string;
}

interface StoredSessionEntry {
  token: string;
  createdAt: string;
  expiresAt: number;
}

const activeSessions = new Map<string, StoredSessionEntry>();
let sessionsLoaded = false;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function hashPasswordScrypt(password: string, saltHex: string): string {
  const derived = crypto.scryptSync(password.trim(), saltHex, 64);
  return derived.toString('hex');
}

function verifyPasswordScrypt(password: string, saltHex: string, expectedHashHex: string): boolean {
  const actualBuf = Buffer.from(hashPasswordScrypt(password, saltHex), 'hex');
  const expectedBuf = Buffer.from(expectedHashHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function getOrCreateAuthRecord(): StoredAdminAuth {
  ensureDataDir();
  if (fs.existsSync(AUTH_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8')) as StoredAdminAuth;
      if (parsed?.saltHex && parsed?.hashHex) {
        return parsed;
      }
    } catch {
      // Re-seed if corrupted
    }
  }

  const initialPassword = process.env.ADMIN_INITIAL_PASSWORD || 'admin123';
  const saltHex = crypto.randomBytes(16).toString('hex');
  const hashHex = hashPasswordScrypt(initialPassword, saltHex);
  const record: StoredAdminAuth = {
    saltHex,
    hashHex,
    updatedAt: new Date().toISOString()
  };

  fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), { mode: 0o600 });
  return record;
}

function loadSessionsOnce(): void {
  if (sessionsLoaded) return;
  sessionsLoaded = true;
  ensureDataDir();
  if (!fs.existsSync(SESSIONS_FILE)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8')) as StoredSessionEntry[];
    const now = Date.now();
    for (const entry of raw || []) {
      if (entry?.token && entry?.expiresAt > now) {
        activeSessions.set(entry.token, entry);
      }
    }
  } catch {
    // Ignore parse error
  }
}

function persistSessions(): void {
  ensureDataDir();
  const now = Date.now();
  const list = Array.from(activeSessions.values()).filter((s) => s.expiresAt > now);
  fs.writeFileSync(SESSIONS_FILE, JSON.stringify(list, null, 2), { mode: 0o600 });
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = decodeURIComponent(part.slice(0, eq).trim());
    const val = decodeURIComponent(part.slice(eq + 1).trim());
    out[key] = val;
  }
  return out;
}

export function extractSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

export function validateSessionToken(token: string | null): StoredSessionEntry | null {
  if (!token) return null;
  loadSessionsOnce();
  const session = activeSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    persistSessions();
    return null;
  }
  return session;
}

export function setSessionCookie(res: Response, req: Request, token: string): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    maxAge: SESSION_TTL_MS,
    path: '/'
  });
}

export function clearSessionCookie(res: Response, req: Request): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    path: '/'
  });
}

export function loginAdminWithPassword(password: string): {
  success: boolean;
  token?: string;
  expiresAt?: number;
  error?: string;
} {
  if (!password || !password.trim()) {
    return { success: false, error: 'Password cannot be empty.' };
  }
  loadSessionsOnce();
  const auth = getOrCreateAuthRecord();
  const ok = verifyPasswordScrypt(password, auth.saltHex, auth.hashHex);
  if (!ok) {
    return { success: false, error: 'Invalid admin password.' };
  }

  const token = crypto.randomBytes(32).toString('hex');
  const entry: StoredSessionEntry = {
    token,
    createdAt: new Date().toISOString(),
    expiresAt: Date.now() + SESSION_TTL_MS
  };
  activeSessions.set(token, entry);
  persistSessions();

  return { success: true, token, expiresAt: entry.expiresAt };
}

export function logoutAdminSession(req: Request): void {
  loadSessionsOnce();
  const token = extractSessionToken(req);
  if (token && activeSessions.has(token)) {
    activeSessions.delete(token);
    persistSessions();
  }
}

export function changeAdminPasswordServer(
  currentPassword: string,
  newPassword: string
): { success: boolean; error?: string } {
  if (!newPassword || newPassword.trim().length < 6) {
    return { success: false, error: 'New password must be at least 6 characters long.' };
  }

  const auth = getOrCreateAuthRecord();
  const ok = verifyPasswordScrypt(currentPassword, auth.saltHex, auth.hashHex);
  if (!ok) {
    return { success: false, error: 'Current password is incorrect.' };
  }

  const newSaltHex = crypto.randomBytes(16).toString('hex');
  const newHashHex = hashPasswordScrypt(newPassword, newSaltHex);
  const updated: StoredAdminAuth = {
    saltHex: newSaltHex,
    hashHex: newHashHex,
    updatedAt: new Date().toISOString()
  };
  fs.writeFileSync(AUTH_FILE, JSON.stringify(updated, null, 2), { mode: 0o600 });
  return { success: true };
}

export function requireAdminMiddleware(req: Request, res: Response, next: NextFunction): void {
  const token = extractSessionToken(req);
  const session = validateSessionToken(token);
  if (!session) {
    res.status(401).json({
      success: false,
      error: 'Administrator authentication required.'
    });
    return;
  }
  next();
}
