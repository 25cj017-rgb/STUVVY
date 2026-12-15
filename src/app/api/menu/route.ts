import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest, buildDemoUserProfile, normalizeIndianMobile } from '@/lib/authSession';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { getCustomerPauseState } from '@/lib/pauseStorage';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import { calculateSubscriptionSchedule } from '@/utils/subscriptionUtils';
import { buildAuthorizedMenuPayload } from '@/lib/menuService';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    let subscriberStatus: Parameters<typeof buildAuthorizedMenuPayload>[0]['subscriberStatus'] = undefined;

    if (session?.role === 'demo') {
      const demo = buildDemoUserProfile();
      const demoPausedMap: Record<string, string[]> = {};
      if (demo.samplePausedDates[0]) {
        demoPausedMap[demo.samplePausedDates[0]] = ['Breakfast', 'Lunch', 'Dinner'];
      }
      subscriberStatus = {
        isActive: true,
        isExpired: false,
        isCancelled: false,
        planName: demo.plan,
        startDate: demo.startDate,
        purchaseDate: demo.purchaseDate,
        pausedMealsByDate: demoPausedMap,
        requestedMeals: demo.requestedMeals,
        fullPausedDays: 1,
      };
    } else if (session?.role === 'subscriber' && session.mobile) {
      const cleanMobile = normalizeIndianMobile(session.mobile);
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
        const isExpired = sched.status === 'Expired';
        subscriberStatus = {
          isActive: !isCancelled && !isExpired,
          isExpired,
          isCancelled,
          planName: matched.plan || 'Monthly Plan',
          startDate: matched.startDate,
          purchaseDate: matched.purchaseDate,
          pausedMealsByDate: pauseState?.pausedMealsByDate || {},
          requestedMeals: matched.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
          fullPausedDays: pauseState?.fullPausedDays || 0,
        };
      }
    }

    const payload = buildAuthorizedMenuPayload({
      session,
      subscriberStatus,
      referenceDate: new Date(),
      previewDaysCount: 3,
      totalHorizonDays: 14,
    });

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'no-store, must-revalidate',
        Vary: 'Cookie',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to load menu' },
      { status: 500 }
    );
  }
}
