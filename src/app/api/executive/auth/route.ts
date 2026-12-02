import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  EXEC_SESSION_COOKIE_NAME,
  getSavedExecStore,
  saveExecStore,
  verifyAccessCodeHash,
  signExecSessionToken,
  verifyExecSessionToken,
  checkLoginRateLimit,
  recordFailedLoginAttempt,
  clearLoginAttempts,
  normalizeCodeInput,
} from '@/lib/deliveryExecutiveStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function getClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'local-client';
}

/**
 * GET /api/executive/auth
 * Verify active delivery executive session from HttpOnly cookie.
 */
export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(EXEC_SESSION_COOKIE_NAME)?.value;
    const payload = verifyExecSessionToken(token);

    if (!payload) {
      return NextResponse.json({ authenticated: false }, { status: 200 });
    }

    const store = await getSavedExecStore();
    const exec = store.executives.find((e) => e.id === payload.execId);

    if (!exec || !exec.active || exec.sessionVersion !== payload.sv) {
      const res = NextResponse.json({ authenticated: false }, { status: 200 });
      res.cookies.delete(EXEC_SESSION_COOKIE_NAME);
      return res;
    }

    return NextResponse.json(
      {
        authenticated: true,
        executive: {
          id: exec.id,
          name: exec.name,
          mobile: exec.mobile,
          areas: exec.areas,
          lastLoginAt: exec.lastLoginAt,
        },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json({ authenticated: false, error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/executive/auth
 * Authenticate a delivery executive using their permanent access code.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawCode = typeof body?.accessCode === 'string' ? body.accessCode : '';
    const normCode = normalizeCodeInput(rawCode);

    if (!normCode) {
      return NextResponse.json(
        { success: false, error: 'Please enter your permanent Access Code.' },
        { status: 400 }
      );
    }

    const store = await getSavedExecStore();
    const clientKey = `ip_${getClientIp(request)}`;
    const rateCheck = await checkLoginRateLimit(store, clientKey);

    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          locked: true,
          error: `Too many failed login attempts. Access temporarily locked for ${rateCheck.remainingMinutes || 15} minute(s).`,
        },
        { status: 429 }
      );
    }

    // Match against hashed access codes for all executives
    const matched = store.executives.find((e) =>
      verifyAccessCodeHash(normCode, e.accessCodeSalt, e.accessCodeHash)
    );

    if (!matched) {
      const attempt = await recordFailedLoginAttempt(store, clientKey);
      return NextResponse.json(
        {
          success: false,
          locked: attempt.locked,
          error: attempt.locked
            ? `Too many failed attempts. Login locked for ${attempt.remainingMinutes || 15} minutes.`
            : `Invalid Access Code. ${attempt.attemptsLeft} attempt(s) remaining before lockout.`,
        },
        { status: 401 }
      );
    }

    if (!matched.active) {
      return NextResponse.json(
        {
          success: false,
          error: 'Your Delivery Executive account has been deactivated by Admin. Please contact Admin.',
        },
        { status: 403 }
      );
    }

    // Successful login: clear attempts & update lastLoginAt
    await clearLoginAttempts(store, clientKey);
    matched.lastLoginAt = new Date().toISOString();
    await saveExecStore(store);

    const sessionToken = signExecSessionToken(matched.id, matched.sessionVersion);

    const response = NextResponse.json({
      success: true,
      executive: {
        id: matched.id,
        name: matched.name,
        mobile: matched.mobile,
        areas: matched.areas,
        lastLoginAt: matched.lastLoginAt,
      },
    });

    response.cookies.set({
      name: EXEC_SESSION_COOKIE_NAME,
      value: sessionToken,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 30 * 24 * 60 * 60, // 30 days
    });

    return response;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Authentication failed' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/executive/auth
 * Log out current delivery executive session.
 */
export async function DELETE() {
  const response = NextResponse.json({ success: true, message: 'Logged out successfully' });
  response.cookies.delete(EXEC_SESSION_COOKIE_NAME);
  return response;
}
