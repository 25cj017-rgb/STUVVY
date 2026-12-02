import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';

export interface DeliveryExecutiveAccount {
  id: string;
  name: string;
  mobile: string;
  areas: string[];
  active: boolean;
  accessCodeSalt: string;
  accessCodeHash: string;
  accessCodeCipher: string; // AES-256-GCM encrypted code so Admin can view/copy permanent access codes
  sessionVersion: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface CustomerAssignment {
  customerKey: string; // NAME_MOBILE (10 digits)
  customerName: string;
  customerMobile: string;
  area?: string;
  executiveId: string;
  executiveName: string;
  executiveMobile: string;
  assignedAt: string;
  updatedAt: string;
}

export interface DeliveryAssignmentOverride {
  id: string; // `${date}__${mealSession}__${customerKey}`
  date: string; // YYYY-MM-DD
  mealSession: 'Breakfast' | 'Lunch' | 'Dinner' | 'ALL';
  customerKey: string;
  customerName: string;
  customerMobile: string;
  executiveId: string;
  executiveName: string;
  executiveMobile: string;
  reason?: string;
  createdAt: string;
}

export interface LoginAttemptTracker {
  count: number;
  firstAttemptAt: number;
  lockedUntil?: number;
}

export interface DeliveryExecutiveStoreData {
  executives: DeliveryExecutiveAccount[];
  assignments: Record<string, CustomerAssignment>; // keyed by customerKey
  overrides: Record<string, DeliveryAssignmentOverride>; // keyed by override id
  loginAttempts: Record<string, LoginAttemptTracker>;
}

const REPO_EXEC_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_delivery_executives.json');
const TMP_EXEC_PATH = path.join(os.tmpdir(), 'stuvvy_delivery_executives.json');
const GIST_FILENAME = 'stuvvy_delivery_executives.json';

const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

export const EXEC_SESSION_COOKIE_NAME = 'stuvvy_exec_session';
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyExecStore: DeliveryExecutiveStoreData | undefined;
}

function getVaultSecret(): Buffer {
  const raw =
    process.env.EXEC_AUTH_SECRET ||
    process.env.GITHUB_STORAGE_TOKEN ||
    'stuvvy-delivery-executive-vault-secret-2026';
  return crypto.createHash('sha256').update(raw).digest();
}

export function normalizeCodeInput(code: string): string {
  return (code || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function hashAccessCode(code: string, salt: string): string {
  const norm = normalizeCodeInput(code);
  return crypto.createHmac('sha256', salt).update(norm).digest('hex');
}

export function verifyAccessCodeHash(inputCode: string, salt: string, storedHash: string): boolean {
  const candidate = hashAccessCode(inputCode, salt);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function encryptAccessCode(plainCode: string): string {
  const key = getVaultSecret();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(normalizeCodeInput(plainCode), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}.${tag.toString('hex')}.${enc.toString('hex')}`;
}

export function decryptAccessCode(cipherPayload: string): string {
  try {
    const [ivHex, tagHex, encHex] = (cipherPayload || '').split('.');
    if (!ivHex || !tagHex || !encHex) return '';
    const key = getVaultSecret();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const dec = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]);
    return dec.toString('utf8');
  } catch {
    return '';
  }
}

export function generatePermanentAccessCode(existingHashes?: Set<string>): string {
  // Unambiguous uppercase characters (excludes O/0, I/1, L)
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let suffix = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      suffix += chars[bytes[i] % chars.length];
    }
    const candidate = `STV-${suffix}`;
    if (!existingHashes || !existingHashes.has(candidate)) {
      return candidate;
    }
  }
  return `STV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export interface ExecSessionPayload {
  execId: string;
  sv: number; // sessionVersion
  iat: number;
  exp: number;
}

export function signExecSessionToken(execId: string, sessionVersion: number): string {
  const now = Date.now();
  const payload: ExecSessionPayload = {
    execId,
    sv: sessionVersion,
    iat: now,
    exp: now + 30 * 24 * 60 * 60 * 1000, // 30 days
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getVaultSecret()).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyExecSessionToken(token?: string): ExecSessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto.createHmac('sha256', getVaultSecret()).update(payloadB64).digest('base64url');

  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as ExecSessionPayload;
    if (!parsed.execId || typeof parsed.sv !== 'number' || !parsed.exp) return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function fetchExecStoreFromCloud(): Promise<DeliveryExecutiveStoreData | null> {
  if (!GIST_ID) return null;
  try {
    const headers: Record<string, string> = {
      'User-Agent': 'Stuvvy-App',
      Accept: 'application/vnd.github.v3+json',
    };
    if (GITHUB_TOKEN) {
      headers['Authorization'] = `token ${GITHUB_TOKEN}`;
    }

    const res = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      headers,
      cache: 'no-store',
    });

    if (res.ok) {
      const data = await res.json();
      const file = data?.files?.[GIST_FILENAME];
      if (file && file.content) {
        const parsed = JSON.parse(file.content);
        if (parsed && typeof parsed === 'object') {
          return {
            executives: Array.isArray(parsed.executives) ? parsed.executives : [],
            assignments: parsed.assignments || {},
            overrides: parsed.overrides || {},
            loginAttempts: parsed.loginAttempts || {},
          };
        }
      }
    }
  } catch (err) {
    console.warn('Notice: Could not fetch executive store from GitHub Gist:', err);
  }
  return null;
}

export async function saveExecStoreToCloud(store: DeliveryExecutiveStoreData): Promise<boolean> {
  if (!GIST_ID || !GITHUB_TOKEN) return false;
  try {
    const res = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      method: 'PATCH',
      headers: {
        'User-Agent': 'Stuvvy-App',
        Authorization: `token ${GITHUB_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        files: {
          [GIST_FILENAME]: {
            content: JSON.stringify(store, null, 2),
          },
        },
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn('Notice: Could not save executive store to GitHub Gist:', err);
    return false;
  }
}

export async function getSavedExecStore(): Promise<DeliveryExecutiveStoreData> {
  const cloudStore = await fetchExecStoreFromCloud();
  if (cloudStore) {
    globalThis.__stuvvyExecStore = cloudStore;
    try {
      fs.writeFileSync(TMP_EXEC_PATH, JSON.stringify(cloudStore, null, 2), 'utf-8');
    } catch {}
    return cloudStore;
  }

  if (globalThis.__stuvvyExecStore && typeof globalThis.__stuvvyExecStore === 'object') {
    return globalThis.__stuvvyExecStore;
  }

  try {
    if (fs.existsSync(TMP_EXEC_PATH)) {
      const raw = fs.readFileSync(TMP_EXEC_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const store: DeliveryExecutiveStoreData = {
          executives: Array.isArray(parsed.executives) ? parsed.executives : [],
          assignments: parsed.assignments || {},
          overrides: parsed.overrides || {},
          loginAttempts: parsed.loginAttempts || {},
        };
        globalThis.__stuvvyExecStore = store;
        return store;
      }
    }
  } catch {}

  try {
    if (fs.existsSync(REPO_EXEC_PATH)) {
      const raw = fs.readFileSync(REPO_EXEC_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const store: DeliveryExecutiveStoreData = {
          executives: Array.isArray(parsed.executives) ? parsed.executives : [],
          assignments: parsed.assignments || {},
          overrides: parsed.overrides || {},
          loginAttempts: parsed.loginAttempts || {},
        };
        globalThis.__stuvvyExecStore = store;
        return store;
      }
    }
  } catch {}

  const fresh: DeliveryExecutiveStoreData = {
    executives: [],
    assignments: {},
    overrides: {},
    loginAttempts: {},
  };
  globalThis.__stuvvyExecStore = fresh;
  return fresh;
}

export async function saveExecStore(store: DeliveryExecutiveStoreData): Promise<void> {
  globalThis.__stuvvyExecStore = store;
  const json = JSON.stringify(store, null, 2);

  try {
    fs.writeFileSync(TMP_EXEC_PATH, json, 'utf-8');
  } catch {}

  try {
    const dir = path.dirname(REPO_EXEC_PATH);
    if (fs.existsSync(dir)) {
      fs.writeFileSync(REPO_EXEC_PATH, json, 'utf-8');
    }
  } catch {}

  await saveExecStoreToCloud(store);
}

/**
 * Check & update rate limiting for executive login attempts by client key (e.g. IP).
 */
export async function checkLoginRateLimit(
  store: DeliveryExecutiveStoreData,
  clientKey: string
): Promise<{ allowed: boolean; remainingMinutes?: number }> {
  const entry = store.loginAttempts[clientKey];
  const now = Date.now();
  if (!entry) return { allowed: true };

  if (entry.lockedUntil && now < entry.lockedUntil) {
    const remainingMinutes = Math.max(1, Math.ceil((entry.lockedUntil - now) / 60000));
    return { allowed: false, remainingMinutes };
  }

  if (now - entry.firstAttemptAt > ATTEMPT_WINDOW_MS) {
    delete store.loginAttempts[clientKey];
    return { allowed: true };
  }

  return { allowed: true };
}

export async function recordFailedLoginAttempt(
  store: DeliveryExecutiveStoreData,
  clientKey: string
): Promise<{ locked: boolean; attemptsLeft: number; remainingMinutes?: number }> {
  const now = Date.now();
  const prev = store.loginAttempts[clientKey];

  let next: LoginAttemptTracker;
  if (!prev || now - prev.firstAttemptAt > ATTEMPT_WINDOW_MS) {
    next = { count: 1, firstAttemptAt: now };
  } else {
    next = { ...prev, count: prev.count + 1 };
  }

  if (next.count >= MAX_LOGIN_ATTEMPTS) {
    next.lockedUntil = now + LOCK_DURATION_MS;
    store.loginAttempts[clientKey] = next;
    await saveExecStore(store);
    return { locked: true, attemptsLeft: 0, remainingMinutes: 15 };
  }

  store.loginAttempts[clientKey] = next;
  await saveExecStore(store);
  return { locked: false, attemptsLeft: MAX_LOGIN_ATTEMPTS - next.count };
}

export async function clearLoginAttempts(store: DeliveryExecutiveStoreData, clientKey: string): Promise<void> {
  if (store.loginAttempts[clientKey]) {
    delete store.loginAttempts[clientKey];
    await saveExecStore(store);
  }
}

/**
 * Resolves the effective assigned executive for a customer on a given date and meal session.
 * Priority:
 * 1) Exact date + mealSession override
 * 2) Exact date + ALL-meal override
 * 3) Permanent customer assignment
 */
export function resolveAssignedExecutiveForDelivery(
  store: DeliveryExecutiveStoreData,
  customerKey: string,
  dateStr: string,
  mealSession: 'Breakfast' | 'Lunch' | 'Dinner'
): { executive?: DeliveryExecutiveAccount; assignment?: CustomerAssignment; isOverride: boolean } {
  const mealOverride = store.overrides[`${dateStr}__${mealSession}__${customerKey}`];
  const dayOverride = store.overrides[`${dateStr}__ALL__${customerKey}`];
  const activeOverride = mealOverride || dayOverride;

  if (activeOverride) {
    const exec = store.executives.find((e) => e.id === activeOverride.executiveId);
    return {
      executive: exec,
      assignment: {
        customerKey,
        customerName: activeOverride.customerName,
        customerMobile: activeOverride.customerMobile,
        executiveId: activeOverride.executiveId,
        executiveName: activeOverride.executiveName,
        executiveMobile: activeOverride.executiveMobile,
        assignedAt: activeOverride.createdAt,
        updatedAt: activeOverride.createdAt,
      },
      isOverride: true,
    };
  }

  const baseAssignment = store.assignments[customerKey];
  if (!baseAssignment) {
    return { isOverride: false };
  }
  const exec = store.executives.find((e) => e.id === baseAssignment.executiveId);
  return { executive: exec, assignment: baseAssignment, isOverride: false };
}
