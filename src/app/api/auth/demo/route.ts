import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_PASSCODE,
  DEMO_SUBSCRIBER_CREDENTIALS,
  SESSION_COOKIE_NAME,
  buildDemoUserProfile,
  createSessionToken,
} from '@/lib/authSession';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const mode = String(body?.mode || 'demo').trim();
    const isProd = process.env.NODE_ENV === 'production';

    if (mode === 'admin') {
      const passcode = String(body?.passcode || '').trim();
      if (passcode !== ADMIN_PASSCODE) {
        return NextResponse.json(
          { success: false, error: 'Invalid access passcode.' },
          { status: 401 }
        );
      }

      const role = 'admin';
      const displayName = 'Stuvvy Admin';

      const token = createSessionToken({
        role,
        mobile: '',
        email: 'admin@stuvvy.in',
        fullName: displayName,
      });

      const res = NextResponse.json({
        success: true,
        role,
        fullName: displayName,
      });
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProd,
        path: '/',
        maxAge: 24 * 60 * 60,
      });
      return res;
    }

    // Read-only Demo Subscriber Login for PhonePe Merchant Verification
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '').trim();

    if (
      email !== DEMO_SUBSCRIBER_CREDENTIALS.email.toLowerCase() ||
      password !== DEMO_SUBSCRIBER_CREDENTIALS.password
    ) {
      return NextResponse.json(
        { success: false, error: 'Invalid demo account email or password.' },
        { status: 401 }
      );
    }

    const demoProfile = buildDemoUserProfile();
    const token = createSessionToken({
      role: 'demo',
      mobile: demoProfile.mobileNumber,
      email: demoProfile.email,
      fullName: demoProfile.fullName,
      isDemo: true,
      readOnly: true,
    });

    const res = NextResponse.json({
      success: true,
      role: 'demo',
      userProfile: demoProfile,
      message: 'Signed in with read-only Stuvvy Demo Subscriber account.',
    });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Sign-in failed.' },
      { status: 500 }
    );
  }
}
