import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';

export const SESSION_COOKIE_NAME = 'stuvvy_session';
export const OTP_CHALLENGE_COOKIE = 'stuvvy_otp_challenge';
export const OTP_RATE_LIMIT_COOKIE = 'stuvvy_otp_rl';

export type SessionRole = 'subscriber' | 'demo' | 'corporate_manager' | 'admin';

export interface StuvvySessionPayload {
  role: SessionRole;
  mobile: string;
  email?: string;
  fullName: string;
  isDemo?: boolean;
  readOnly?: boolean;
  issuedAt: number;
  exp: number;
}

export const DEMO_SUBSCRIBER_CREDENTIALS = {
  email: 'demo@stuvvy.in',
  password: 'StuvvyDemo@2026',
  mobile: '9999999999',
  fullName: 'Stuvvy Demo Reviewer',
} as const;

export const ADMIN_PASSCODE = '8825';
export const CORPORATE_MANAGER_PASSCODE = '7725';

function getSigningSecret(): string {
  return (
    process.env.AUTH_SESSION_SECRET ||
    process.env.GITHUB_STORAGE_TOKEN ||
    'stuvvy-production-hmac-secret-2026-coimbatore'
  );
}

export function normalizeIndianMobile(input?: string): string {
  const digits = String(input || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(-10);
}

export function hashOtp(mobile: string, otpCode: string, nonce: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${mobile}:${otpCode}:${nonce}`)
    .digest('hex');
}

export function signPayload<T extends object>(payload: T): string {
  const json = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(json)
    .digest('base64url');
  return `${json}.${sig}`;
}

export function verifySignedPayload<T extends { exp?: number }>(token?: string | null): T | null {
  if (!token || !token.includes('.')) return null;
  const [json, sig] = token.split('.');
  if (!json || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(json)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(json, 'base64url').toString('utf8')) as T;
    if (decoded.exp && Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function createSessionToken(
  params: Omit<StuvvySessionPayload, 'issuedAt' | 'exp'>,
  ttlMs: number = 14 * 24 * 60 * 60 * 1000
): string {
  const now = Date.now();
  const payload: StuvvySessionPayload = {
    ...params,
    issuedAt: now,
    exp: now + ttlMs,
  };
  return signPayload(payload);
}

export function getSessionFromRequest(req: NextRequest): StuvvySessionPayload | null {
  const raw = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySignedPayload<StuvvySessionPayload>(raw);
}

export async function getSessionFromServerCookies(): Promise<StuvvySessionPayload | null> {
  try {
    const store = await cookies();
    const raw = store.get(SESSION_COOKIE_NAME)?.value;
    return verifySignedPayload<StuvvySessionPayload>(raw);
  } catch {
    return null;
  }
}

export function buildDemoUserProfile() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 5);
  const samplePausedDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
  const fmtIso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  return {
    id: 'STV-DEMO-2026',
    fullName: DEMO_SUBSCRIBER_CREDENTIALS.fullName,
    mobileNumber: DEMO_SUBSCRIBER_CREDENTIALS.mobile,
    email: DEMO_SUBSCRIBER_CREDENTIALS.email,
    dob: '01/01/1995',
    address: '6/1041 Mookanur, Saravanampatti Demo Route, Coimbatore 641653',
    selectedAddress: 'Saravanampatti Demo Route, Coimbatore 641653',
    addresses: ['Saravanampatti Demo Route, Coimbatore 641653'],
    location: 'Coimbatore (Saravanampatti)',
    plan: 'Monthly',
    currentPlan: 'Monthly Plan',
    planDurationDays: 30,
    startDate: fmtIso(start),
    purchaseDate: fmtIso(start),
    paymentStatus: 'PAID',
    paymentAmount: '2499',
    orderStatus: 'On going',
    requestedMeals: ['Breakfast', 'Lunch', 'Dinner'],
    isVerified: true,
    isDemo: true,
    readOnly: true,
    samplePausedDates: [fmtIso(samplePausedDate)],
  };
}
