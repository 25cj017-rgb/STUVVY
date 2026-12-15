import { NextRequest, NextResponse } from 'next/server';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { getCustomerPauseState } from '@/lib/pauseStorage';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import { calculateSubscriptionSchedule, formatTitleCase, getPlanDurationDays } from '@/utils/subscriptionUtils';
import {
  SESSION_COOKIE_NAME,
  buildDemoUserProfile,
  getSessionFromRequest,
  normalizeIndianMobile,
} from '@/lib/authSession';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({
      authenticated: false,
      role: 'visitor',
      userProfile: null,
    });
  }

  if (session.role === 'demo') {
    const demo = buildDemoUserProfile();
    const sched = calculateSubscriptionSchedule(
      demo.startDate,
      demo.purchaseDate,
      demo.plan,
      new Date(),
      1
    );
    return NextResponse.json({
      authenticated: true,
      role: 'demo',
      readOnly: true,
      userProfile: {
        ...demo,
        activeTillDisplay: sched.endDateStr,
        subscriptionStatus: 'Active',
      },
    });
  }

  if (session.role === 'admin' || session.role === 'corporate_manager') {
    return NextResponse.json({
      authenticated: true,
      role: session.role,
      userProfile: {
        id: session.role.toUpperCase(),
        fullName: session.fullName,
        email: session.email,
        isVerified: true,
      },
    });
  }

  const cleanMobile = normalizeIndianMobile(session.mobile);
  if (!cleanMobile) {
    return NextResponse.json({ authenticated: false, role: 'visitor', userProfile: null });
  }

  const [{ customers }, pauseState, cancelStore] = await Promise.all([
    fetchCustomersFromSource(),
    getCustomerPauseState(cleanMobile),
    getMergedCancellationStore(),
  ]);

  const matched = customers.find((c) => normalizeIndianMobile(c.mobileNo) === cleanMobile);
  if (!matched) {
    return NextResponse.json({
      authenticated: true,
      role: 'subscriber',
      userProfile: {
        id: `STV-NEW-${cleanMobile.slice(-4)}`,
        fullName: session.fullName,
        displayName: formatTitleCase(session.fullName),
        mobileNumber: cleanMobile,
        email: session.email,
        currentPlan: 'No Active Plan',
        subscriptionStatus: 'Visitor',
        isVerified: true,
      },
    });
  }

  const cancelRec = findActiveCancellationForCustomer(cancelStore.records, matched.name, matched.mobileNo);
  const isCancelled = cancelRec?.status === 'cancelled';
  const sched = calculateSubscriptionSchedule(
    matched.startDate,
    matched.purchaseDate,
    matched.plan,
    new Date(),
    pauseState?.fullPausedDays || 0
  );

  return NextResponse.json({
    authenticated: true,
    role: 'subscriber',
    userProfile: {
      id: `STV-${cleanMobile.slice(-4)}`,
      fullName: matched.name,
      displayName: formatTitleCase(matched.name),
      mobileNumber: cleanMobile,
      email: session.email || matched.email,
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
      subscriptionHistory: matched.subscriptionHistory || [],
      consecutiveMonths: matched.consecutiveMonths || 0,
      activeTillDisplay: sched.endDateStr,
      subscriptionStatus: isCancelled ? 'Cancelled' : sched.status,
      isVerified: true,
    },
  });
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
