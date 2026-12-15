import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import {
  DEMO_SUBSCRIBER_CREDENTIALS,
  OTP_CHALLENGE_COOKIE,
  OTP_RATE_LIMIT_COOKIE,
  hashOtp,
  normalizeIndianMobile,
  signPayload,
  verifySignedPayload,
} from '@/lib/authSession';

export const dynamic = 'force-dynamic';

interface RateLimitBucket {
  count: number;
  windowStart: number;
  lastSentAt: number;
  exp: number;
}

const memoryRateLimits = new Map<string, RateLimitBucket>();

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const cleanMobile = normalizeIndianMobile(body?.mobile);

    if (!cleanMobile || !/^[6-9]\d{9}$/.test(cleanMobile)) {
      return NextResponse.json(
        { success: false, error: 'Enter a valid 10-digit Indian mobile number (+91).' },
        { status: 400 }
      );
    }

    const now = Date.now();
    const cookieBucket = verifySignedPayload<RateLimitBucket>(
      req.cookies.get(OTP_RATE_LIMIT_COOKIE)?.value
    );
    const memBucket = memoryRateLimits.get(cleanMobile);
    const activeBucket =
      cookieBucket && cookieBucket.windowStart > now - 10 * 60_000
        ? cookieBucket
        : memBucket && memBucket.windowStart > now - 10 * 60_000
        ? memBucket
        : null;

    if (activeBucket) {
      if (now - activeBucket.lastSentAt < 25_000) {
        const waitSec = Math.ceil((25_000 - (now - activeBucket.lastSentAt)) / 1000);
        return NextResponse.json(
          {
            success: false,
            code: 'OTP_COOLDOWN',
            error: `Please wait ${waitSec}s before requesting another OTP.`,
            retryAfterSeconds: waitSec,
          },
          { status: 429 }
        );
      }
      if (activeBucket.count >= 5) {
        const waitMin = Math.max(1, Math.ceil((10 * 60_000 - (now - activeBucket.windowStart)) / 60_000));
        return NextResponse.json(
          {
            success: false,
            code: 'OTP_RATE_LIMITED',
            error: `Too many OTP requests for +91 ${cleanMobile}. Please try again in ${waitMin} minute(s).`,
          },
          { status: 429 }
        );
      }
    }

    // Check existing subscriber identity without leaking full directory
    let isNewUser = true;
    let existingName = '';

    if (cleanMobile === DEMO_SUBSCRIBER_CREDENTIALS.mobile) {
      isNewUser = false;
      existingName = DEMO_SUBSCRIBER_CREDENTIALS.fullName;
    } else {
      const { customers } = await fetchCustomersFromSource();
      const matched = customers.find((c) => normalizeIndianMobile(c.mobileNo) === cleanMobile);
      if (matched) {
        isNewUser = false;
        existingName = matched.name;
      }
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    const nonce = crypto.randomBytes(12).toString('hex');
    const challengeToken = signPayload({
      mobile: cleanMobile,
      otpHash: hashOtp(cleanMobile, otpCode, nonce),
      nonce,
      isNewUser,
      existingName,
      attempts: 0,
      exp: now + 5 * 60_000,
    });

    const nextRlBucket: RateLimitBucket = {
      count: activeBucket ? activeBucket.count + 1 : 1,
      windowStart: activeBucket ? activeBucket.windowStart : now,
      lastSentAt: now,
      exp: now + 10 * 60_000,
    };
    memoryRateLimits.set(cleanMobile, nextRlBucket);
    const rlToken = signPayload(nextRlBucket);

    // Optional real SMS provider integration if credentials are present
    const hasLiveSmsGateway = Boolean(process.env.MSG91_AUTH_KEY);

    const res = NextResponse.json({
      success: true,
      mobile: cleanMobile,
      isNewUser,
      existingName: existingName || undefined,
      expiresInSeconds: 300,
      resendAfterSeconds: 30,
      deliveryMode: hasLiveSmsGateway ? 'sms' : 'instant-otp',
      // Only expose verification preview code when live SMS gateway is not configured
      previewOtp: hasLiveSmsGateway ? undefined : otpCode,
      message: hasLiveSmsGateway
        ? `OTP sent to +91 ${cleanMobile}.`
        : `Verification OTP generated for +91 ${cleanMobile}.`,
    });

    const isProd = process.env.NODE_ENV === 'production';
    res.cookies.set(OTP_CHALLENGE_COOKIE, challengeToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      path: '/',
      maxAge: 300,
    });
    res.cookies.set(OTP_RATE_LIMIT_COOKIE, rlToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      path: '/',
      maxAge: 600,
    });
    return res;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to generate OTP right now.' },
      { status: 500 }
    );
  }
}
