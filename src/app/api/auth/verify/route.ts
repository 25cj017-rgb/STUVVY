import { NextRequest, NextResponse } from 'next/server';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { getCustomerPauseState } from '@/lib/pauseStorage';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import { calculateSubscriptionSchedule, formatTitleCase, getPlanDurationDays } from '@/utils/subscriptionUtils';
import {
  DEMO_SUBSCRIBER_CREDENTIALS,
  OTP_CHALLENGE_COOKIE,
  SESSION_COOKIE_NAME,
  buildDemoUserProfile,
  createSessionToken,
  hashOtp,
  normalizeIndianMobile,
  signPayload,
  verifySignedPayload,
} from '@/lib/authSession';

export const dynamic = 'force-dynamic';

interface OtpChallengePayload {
  mobile: string;
  otpHash: string;
  nonce: string;
  isNewUser: boolean;
  existingName?: string;
  attempts: number;
  exp: number;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const cleanMobile = normalizeIndianMobile(body?.mobile);
    const otpInput = String(body?.otp || '').replace(/\D/g, '').trim();
    const fullNameInput = String(body?.fullName || '').trim();
    const emailInput = String(body?.email || '').trim();

    if (!cleanMobile || otpInput.length !== 6) {
      return NextResponse.json(
        { success: false, error: 'Please enter the 6-digit OTP.' },
        { status: 400 }
      );
    }

    const rawChallenge = req.cookies.get(OTP_CHALLENGE_COOKIE)?.value;
    const challenge = verifySignedPayload<OtpChallengePayload>(rawChallenge);

    if (!challenge || challenge.mobile !== cleanMobile) {
      return NextResponse.json(
        { success: false, error: 'OTP expired or invalid. Please request a fresh OTP.' },
        { status: 400 }
      );
    }

    if (challenge.attempts >= 5) {
      return NextResponse.json(
        { success: false, error: 'Maximum verification attempts reached. Please request a new OTP.' },
        { status: 429 }
      );
    }

    const expectedHash = hashOtp(cleanMobile, otpInput, challenge.nonce);
    const isProd = process.env.NODE_ENV === 'production';

    if (expectedHash !== challenge.otpHash) {
      const updatedChallenge = signPayload({
        ...challenge,
        attempts: challenge.attempts + 1,
      });
      const failRes = NextResponse.json(
        {
          success: false,
          error: `Incorrect OTP. ${Math.max(0, 4 - challenge.attempts)} attempt(s) remaining.`,
        },
        { status: 401 }
      );
      failRes.cookies.set(OTP_CHALLENGE_COOKIE, updatedChallenge, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProd,
        path: '/',
        maxAge: 300,
      });
      return failRes;
    }

    if (challenge.isNewUser && !fullNameInput) {
      return NextResponse.json(
        {
          success: false,
          code: 'NAME_REQUIRED',
          requiresRegistration: true,
          error: 'Please enter your name to complete your Stuvvy account.',
        },
        { status: 400 }
      );
    }

    let userProfile: any;
    let role: 'subscriber' | 'demo' = 'subscriber';

    if (cleanMobile === DEMO_SUBSCRIBER_CREDENTIALS.mobile) {
      role = 'demo';
      userProfile = buildDemoUserProfile();
    } else {
      const [{ customers }, pauseState, cancelStore] = await Promise.all([
        fetchCustomersFromSource(),
        getCustomerPauseState(cleanMobile),
        getMergedCancellationStore(),
      ]);

      const matched = customers.find((c) => normalizeIndianMobile(c.mobileNo) === cleanMobile);
      if (matched) {
        const cancelRec = findActiveCancellationForCustomer(cancelStore.records, matched.name, matched.mobileNo);
        const isCancelled = cancelRec?.status === 'cancelled';
        const sched = calculateSubscriptionSchedule(
          matched.startDate,
          matched.purchaseDate,
          matched.plan,
          new Date(),
          pauseState?.fullPausedDays || 0
        );

        userProfile = {
          id: `STV-${cleanMobile.slice(-4)}`,
          fullName: matched.name,
          displayName: formatTitleCase(matched.name),
          mobileNumber: cleanMobile,
          email: emailInput || matched.email || `${cleanMobile}@stuvvy.in`,
          dob: matched.dob || '',
          address: matched.address || '',
          selectedAddress: matched.address || '',
          addresses: matched.addresses || (matched.address ? [matched.address] : []),
          location: matched.locality || 'Coimbatore',
          plan: matched.plan || 'Subscription',
          currentPlan: matched.plan || 'Subscription',
          planDurationDays: getPlanDurationDays(matched.plan),
          startDate: matched.startDate,
          purchaseDate: matched.purchaseDate,
          paymentStatus: matched.paymentStatus || 'PAID',
          paymentAmount: matched.paymentAmount || '2499',
          orderStatus: isCancelled ? 'Cancelled' : matched.orderStatus || sched.status,
          requestedMeals: matched.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
          hasInsulatedLunchBox: Boolean(matched.hasInsulatedLunchBox),
          lunchBoxDeposit: matched.lunchBoxDeposit,
          subscriberType: matched.subscriberType || 'New',
          previousPlan: matched.previousPlan || undefined,
          subscriptionHistory: matched.subscriptionHistory || [],
          consecutiveMonths: matched.consecutiveMonths || 0,
          activeTillDisplay: sched.endDateStr,
          subscriptionStatus: isCancelled ? 'Cancelled' : sched.status,
          isVerified: true,
        };
      } else {
        userProfile = {
          id: `STV-NEW-${cleanMobile.slice(-4)}`,
          fullName: fullNameInput,
          displayName: formatTitleCase(fullNameInput),
          mobileNumber: cleanMobile,
          email: emailInput || undefined,
          location: 'Coimbatore',
          currentPlan: 'No Active Plan',
          subscriptionStatus: 'Visitor',
          isVerified: true,
        };
      }
    }

    const sessionToken = createSessionToken({
      role,
      mobile: cleanMobile,
      email: userProfile.email,
      fullName: userProfile.fullName,
      isDemo: role === 'demo',
      readOnly: role === 'demo',
    });

    const okRes = NextResponse.json({
      success: true,
      role,
      userProfile,
      message: `Welcome, ${formatTitleCase(userProfile.fullName)}!`,
    });

    okRes.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      path: '/',
      maxAge: 14 * 24 * 60 * 60,
    });
    okRes.cookies.delete(OTP_CHALLENGE_COOKIE);

    return okRes;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'OTP verification failed.' },
      { status: 500 }
    );
  }
}
