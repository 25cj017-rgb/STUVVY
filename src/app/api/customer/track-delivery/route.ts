import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest, normalizeIndianMobile } from '@/lib/authSession';
import { getSavedExecStore, resolveAssignedExecutiveForDelivery } from '@/lib/deliveryExecutiveStorage';
import {
  getLiveLocationsStore,
  getLocationFreshness,
  resolveCoimbatoreZoneCoord,
  computeDistanceKm,
  estimateRiderEtaMinutes,
} from '@/lib/liveLocationStorage';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { getSavedLogs } from '@/lib/deliveryStorage';
import { getSavedPauseStore } from '@/lib/pauseStorage';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import { getTodayIstDate } from '@/lib/attendanceStorage';
import { makeCustomerKey, areCustomerNamesMatching } from '@/utils/customerMatching';
import { isMealPausedOnDate, getScheduledMealsForDate, MealSession } from '@/utils/mealScheduleUtils';
import { isCancelledOrderStatus } from '@/utils/cancellationUtils';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function getCurrentIstMealSession(): MealSession {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((p) => p.type === 'hour')?.value || '12');
  if (hour < 11) return 'Breakfast';
  if (hour < 16) return 'Lunch';
  return 'Dinner';
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const session = getSessionFromRequest(request);

  const mobileParam = normalizeIndianMobile(searchParams.get('mobile') || session?.mobile || '');
  const nameParam = (searchParams.get('name') || session?.fullName || '').trim();

  if (!mobileParam) {
    return NextResponse.json(
      { success: false, error: 'Customer session or mobile number required' },
      { status: 401 }
    );
  }

  const todayStr = getTodayIstDate();
  const [customerData, execStore, locStore, logs, pauseStore, cancelStore] = await Promise.all([
    fetchCustomersFromSource(),
    getSavedExecStore(),
    getLiveLocationsStore(),
    getSavedLogs({ forceFresh: true }),
    getSavedPauseStore(),
    getMergedCancellationStore(),
  ]);

  const matchedCustomer = (customerData.customers || []).find((c) => {
    const cleanMob = normalizeIndianMobile(c.mobileNo);
    if (cleanMob !== mobileParam) return false;
    if (nameParam) return areCustomerNamesMatching(c.name, nameParam);
    return true;
  });

  if (!session && !matchedCustomer) {
    return NextResponse.json({ success: false, error: 'Unauthorized customer lookup' }, { status: 401 });
  }

  const effectiveName = matchedCustomer?.name || nameParam || 'Subscriber';
  const customerKey = makeCustomerKey(effectiveName, mobileParam);

  const activeCancel = findActiveCancellationForCustomer(
    cancelStore.records,
    effectiveName,
    mobileParam
  );
  const isCancelled =
    activeCancel?.status === 'cancelled' || isCancelledOrderStatus(matchedCustomer?.orderStatus);

  const currentSession = getCurrentIstMealSession();
  const scheduledToday = getScheduledMealsForDate(todayStr, matchedCustomer?.requestedMeals);
  const pauseState = pauseStore.customers[mobileParam];

  // Collect all today logs matching THIS customer + mobile
  const todayCustomerLogs = logs.filter(
    (l) =>
      l.date === todayStr &&
      normalizeIndianMobile(l.customerMobile) === mobileParam &&
      areCustomerNamesMatching(l.customerName, effectiveName)
  );

  // If ANY scheduled meal today is currently 'out_for_delivery', prioritize it so live tracking matches immediately
  const activeOutMeal = scheduledToday.find((m) =>
    todayCustomerLogs.some((l) => l.mealSession === m && l.status === 'out_for_delivery')
  );

  const activeMealForNow: MealSession = activeOutMeal
    ? activeOutMeal
    : scheduledToday.includes(currentSession)
    ? currentSession
    : scheduledToday[0] || 'Lunch';

  const isPausedNow = isMealPausedOnDate(
    pauseState,
    todayStr,
    activeMealForNow,
    matchedCustomer?.requestedMeals
  );

  // Resolve ONLY this customer's assigned delivery executive
  const assignment = resolveAssignedExecutiveForDelivery(
    execStore,
    customerKey,
    todayStr,
    activeMealForNow
  );

  const todayLog = todayCustomerLogs.find((l) => l.mealSession === activeMealForNow);

  const todayMealStatuses = scheduledToday.map((meal) => {
    const mPaused = isMealPausedOnDate(
      pauseState,
      todayStr,
      meal,
      matchedCustomer?.requestedMeals
    );
    const mLog = todayCustomerLogs.find((l) => l.mealSession === meal);
    return {
      mealSession: meal,
      status: mPaused ? 'paused' : mLog?.status || 'pending',
      isPaused: mPaused,
      deliveredAt: mLog?.deliveredAt || null,
      updatedAt: mLog?.updatedAt || null,
    };
  });

  const zoneCoord = resolveCoimbatoreZoneCoord(
    matchedCustomer?.address,
    matchedCustomer?.locality
  );

  if (!assignment.executive || isCancelled) {
    return NextResponse.json({
      success: true,
      date: todayStr,
      mealSession: activeMealForNow,
      deliveryStatus: isCancelled ? 'cancelled' : isPausedNow ? 'paused' : todayLog?.status || 'preparing',
      isCancelled,
      isPaused: isPausedNow,
      executive: null,
      destinationZone: zoneCoord,
      trackingAvailable: false,
      todayMealStatuses,
      message: isCancelled
        ? 'Subscription is cancelled. No active delivery dispatch.'
        : 'Delivery executive will appear here once assigned to your route.',
    });
  }

  const exec = assignment.executive;
  const liveLoc = locStore.locations[exec.id] || null;
  const freshness = getLocationFreshness(liveLoc?.updatedAt, liveLoc?.isSharing);

  const canShareCoords = Boolean(
    liveLoc && liveLoc.isSharing && freshness !== 'offline' && !isPausedNow && !isCancelled
  );

  const distanceKm =
    canShareCoords && liveLoc
      ? computeDistanceKm(liveLoc.lat, liveLoc.lng, zoneCoord.lat, zoneCoord.lng)
      : null;
  const etaMinutes = distanceKm !== null ? estimateRiderEtaMinutes(distanceKm) : null;

  return NextResponse.json(
    {
      success: true,
      date: todayStr,
      mealSession: activeMealForNow,
      deliveryStatus: isPausedNow ? 'paused' : todayLog?.status || 'pending',
      outForDeliveryAt: todayLog?.status === 'out_for_delivery' ? todayLog.updatedAt : null,
      todayMealStatuses,
      isCancelled: false,
      isPaused: isPausedNow,
      executive: {
        id: exec.id,
        name: exec.name,
        mobile: exec.mobile,
        areas: exec.areas,
        isOverride: assignment.isOverride,
      },
      destinationZone: zoneCoord,
      trackingAvailable: canShareCoords,
      freshness,
      distanceKm,
      etaMinutes,
      riderLocation: canShareCoords && liveLoc
        ? {
            lat: liveLoc.lat,
            lng: liveLoc.lng,
            updatedAt: liveLoc.updatedAt,
            mealSession: liveLoc.mealSession,
            speed: liveLoc.speed,
          }
        : null,
    },
    {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    }
  );
}
