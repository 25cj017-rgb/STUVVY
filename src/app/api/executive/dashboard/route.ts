import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  EXEC_SESSION_COOKIE_NAME,
  getSavedExecStore,
  verifyExecSessionToken,
  resolveAssignedExecutiveForDelivery,
  DeliveryExecutiveAccount,
} from '@/lib/deliveryExecutiveStorage';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { getSavedLogs, saveLogs, DeliveryLogItem } from '@/lib/deliveryStorage';
import { getSavedPauseStore } from '@/lib/pauseStorage';
import {
  getSavedAttendanceStore,
  recordExecutiveAttendance,
  getTodayIstDate,
  AttendanceShift,
} from '@/lib/attendanceStorage';
import { getPlanDurationDays, parseDateFlexible } from '@/utils/subscriptionUtils';
import { makeCustomerKey, areCustomerNamesMatching } from '@/utils/customerMatching';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import { isCancelledOrderStatus } from '@/utils/cancellationUtils';
import { getScheduledMealsForDate, isMealPausedOnDate } from '@/utils/mealScheduleUtils';
import {
  buildDeliveryStatusNotification,
  dispatchBulkCustomerNotifications,
  dispatchCustomerNotification,
  DispatchNotificationInput,
} from '@/lib/notificationStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function getAuthenticatedExecutive(): Promise<{
  exec: DeliveryExecutiveAccount;
  store: Awaited<ReturnType<typeof getSavedExecStore>>;
} | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(EXEC_SESSION_COOKIE_NAME)?.value;
  const payload = verifyExecSessionToken(token);
  if (!payload) return null;

  const store = await getSavedExecStore();
  const exec = store.executives.find((e) => e.id === payload.execId);
  if (!exec || !exec.active || exec.sessionVersion !== payload.sv) {
    return null;
  }
  return { exec, store };
}

function inferAreaFromAddress(address?: string, locality?: string): string {
  if (locality && locality.trim()) return locality.trim();
  if (!address) return 'Coimbatore';
  const knownAreas = [
    'Saravanampatti',
    'Keeranatham',
    'Kuniyamuthur',
    'Thudiyalur',
    'Peelamedu',
    'RS Puram',
    'R.S. Puram',
    'Gandhipuram',
    'Saibaba Colony',
    'Singanallur',
    'Vadavalli',
    'Race Course',
    'Kalapatti',
    'Ukkadam',
    'Town Hall',
    'Avinashi Road',
    'Hope College',
    'Ramanathapuram',
    'Tatabad',
    'Hopes',
    'Tidel Park',
  ];
  const lower = address.toLowerCase();
  for (const area of knownAreas) {
    if (lower.includes(area.toLowerCase())) return area;
  }
  const parts = address.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) return parts[parts.length - 2].slice(0, 32);
  return 'Coimbatore';
}

function normalizeMealsList(requestedMeals?: string[]): Array<'Breakfast' | 'Lunch' | 'Dinner'> {
  const all: Array<'Breakfast' | 'Lunch' | 'Dinner'> = ['Breakfast', 'Lunch', 'Dinner'];
  if (!requestedMeals || requestedMeals.length === 0) return all;
  const valid = requestedMeals.filter((m): m is 'Breakfast' | 'Lunch' | 'Dinner' =>
    all.includes(m as any)
  );
  return valid.length > 0 ? valid : all;
}

function formatMealScopeLabel(meals: Array<'Breakfast' | 'Lunch' | 'Dinner'>): string {
  if (meals.length >= 3) return 'B + L + D (All 3 Meals)';
  if (meals.length === 2) return `${meals[0]} + ${meals[1]} (2 Meals)`;
  if (meals.length === 1) return `${meals[0]} Only (1 Meal)`;
  return 'Meal Plan';
}

export interface ExecutiveDeliveryCardItem {
  id: string;
  customerKey: string;
  customerName: string;
  customerMobile: string;
  deliveryAddress: string;
  area: string;
  planName: string;
  mealSession: 'Breakfast' | 'Lunch' | 'Dinner';
  subscribedMeals: Array<'Breakfast' | 'Lunch' | 'Dinner'>;
  mealScopeLabel: string;
  status: 'delivered' | 'out_for_delivery' | 'pending' | 'not_received' | 'paused';
  deliveredAt?: string;
  deliveryInstructions: string;
  isOverride: boolean;
  isPaused: boolean;
  updatedAt?: string;
}

/**
 * Build assigned deliveries strictly scoped to the authenticated executive.
 */
async function buildDeliveriesForExecutive(
  exec: DeliveryExecutiveAccount,
  store: Awaited<ReturnType<typeof getSavedExecStore>>,
  dateStr: string
) {
  const [{ allSubmissions, customers }, existingLogs, pauseStore, cancellationStore] = await Promise.all([
    fetchCustomersFromSource(),
    getSavedLogs(),
    getSavedPauseStore(),
    getMergedCancellationStore(),
  ]);

  const submissionsToScan = allSubmissions.length > 0 ? allSubmissions : customers;
  const selDateObj = parseDateFlexible(dateStr);
  selDateObj.setHours(0, 0, 0, 0);

  const logsForDate = existingLogs.filter((l) => l.date === dateStr);
  const deliveries: ExecutiveDeliveryCardItem[] = [];
  const seenKeys = new Set<string>();
  let pausedCancelledSlotsCount = 0;

  for (const c of submissionsToScan) {
    const cleanMob = (c.mobileNo || '').replace(/\D/g, '').slice(-10);
    if (!cleanMob) continue;

    // Check active status on dateStr
    const rawOrderStatus = (c.orderStatus || '').trim().toLowerCase();
    const activeCancellation = findActiveCancellationForCustomer(
      cancellationStore.records,
      c.name,
      cleanMob
    );
    const isExplicitlyClosed =
      rawOrderStatus.includes('closed') ||
      rawOrderStatus === 'delivered' ||
      rawOrderStatus === 'completed' ||
      rawOrderStatus === 'expired' ||
      rawOrderStatus === 'inactive' ||
      isCancelledOrderStatus(c.orderStatus) ||
      Boolean(activeCancellation);

    const duration = getPlanDurationDays(c.plan);
    const startObj = parseDateFlexible(c.startDate);
    startObj.setHours(0, 0, 0, 0);
    const endObj = new Date(startObj.getFullYear(), startObj.getMonth(), startObj.getDate() + duration - 1);
    endObj.setHours(23, 59, 59, 999);

    const pauseState = pauseStore.customers[cleanMob];
    const effectiveEndObj = pauseState?.currentEndDate
      ? parseDateFlexible(pauseState.currentEndDate)
      : endObj;
    effectiveEndObj.setHours(23, 59, 59, 999);

    if (isExplicitlyClosed) continue;
    if (selDateObj.getTime() < startObj.getTime()) continue; // Upcoming plan
    if (selDateObj.getTime() > effectiveEndObj.getTime()) continue; // Expired

    const customerKey = makeCustomerKey(c.name, cleanMob);
    // Respect Sunday Lunch-Only rule & customer's requestedMeals
    const subscribedMeals = normalizeMealsList(c.requestedMeals);
    const mealScopeLabel = formatMealScopeLabel(subscribedMeals);
    const scheduledMeals = getScheduledMealsForDate(dateStr, c.requestedMeals);
    if (scheduledMeals.length === 0) continue;

    const cleanNameSlug = (c.name || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanPlanSlug = (c.plan || 'plan').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const area = inferAreaFromAddress(c.address, c.locality);

    for (const mealSession of scheduledMeals) {
      // Find matching assignment (exact key or name/mobile alias fallback)
      let resolved = resolveAssignedExecutiveForDelivery(store, customerKey, dateStr, mealSession);
      if (!resolved.executive) {
        const aliasEntry = Object.values(store.assignments).find(
          (a) =>
            a.customerMobile === cleanMob && areCustomerNamesMatching(a.customerName, c.name)
        );
        if (aliasEntry) {
          resolved = resolveAssignedExecutiveForDelivery(
            store,
            aliasEntry.customerKey,
            dateStr,
            mealSession
          );
        }
      }

      // STRICT ISOLATION: only include deliveries assigned to THIS authenticated executive
      if (!resolved.executive || resolved.executive.id !== exec.id) {
        continue;
      }

      const uniqueMealKey = `${customerKey}__${mealSession}`;
      if (seenKeys.has(uniqueMealKey)) continue;
      seenKeys.add(uniqueMealKey);

      const matchedLog = logsForDate.find(
        (l) =>
          (l.customerMobile || '').replace(/\D/g, '').slice(-10) === cleanMob &&
          areCustomerNamesMatching(l.customerName, c.name) &&
          l.mealSession === mealSession
      );

      const isThisMealPaused =
        isMealPausedOnDate(pauseState, dateStr, mealSession, c.requestedMeals) ||
        matchedLog?.status === 'paused';

      // Exclude paused meals completely from active executive dispatch tabs
      if (isThisMealPaused) {
        pausedCancelledSlotsCount++;
        continue;
      }

      const status: ExecutiveDeliveryCardItem['status'] = matchedLog?.status || 'pending';

      const instructionParts: string[] = [];
      if (resolved.isOverride) {
        instructionParts.push(`Assigned to you for ${dateStr} (${mealSession} override)`);
      }
      if (matchedLog?.issueReason && status === 'not_received') {
        instructionParts.push(`Reason: ${matchedLog.issueReason}`);
      }
      if (matchedLog?.recipientNote && status === 'delivered') {
        instructionParts.push(matchedLog.recipientNote);
      }
      if (c.review && c.review.toLowerCase().includes('no ') && !c.review.toLowerCase().includes('already')) {
        instructionParts.push(c.review);
      }

      deliveries.push({
        id:
          matchedLog?.id ||
          `LOG-${dateStr}-${cleanNameSlug}-${cleanMob}-${mealSession.toLowerCase()}-${cleanPlanSlug}`,
        customerKey,
        customerName: c.name,
        customerMobile: cleanMob,
        deliveryAddress: c.address || (c.addresses && c.addresses[0]) || 'Address not specified',
        area,
        planName: c.plan || 'Monthly Plan',
        mealSession,
        subscribedMeals,
        mealScopeLabel,
        status,
        deliveredAt: matchedLog?.deliveredAt,
        deliveryInstructions:
          instructionParts.join(' • ') ||
          `Standard ${c.plan || ''} meal handover at doorstep / reception`,
        isOverride: resolved.isOverride,
        isPaused: false,
        updatedAt: matchedLog?.updatedAt,
      });
    }
  }

  const totalAssigned = deliveries.length;
  const completed = deliveries.filter((d) => d.status === 'delivered').length;
  const pending = deliveries.filter(
    (d) => d.status === 'pending' || d.status === 'out_for_delivery'
  ).length;
  const cancelled = pausedCancelledSlotsCount;
  const notDelivered = deliveries.filter((d) => d.status === 'not_received').length;

  return {
    deliveries,
    metrics: {
      totalAssigned,
      pending,
      completed,
      cancelled,
      notDelivered,
    },
    meals: {
      Breakfast: deliveries.filter((d) => d.mealSession === 'Breakfast'),
      Lunch: deliveries.filter((d) => d.mealSession === 'Lunch'),
      Dinner: deliveries.filter((d) => d.mealSession === 'Dinner'),
    },
  };
}

/**
 * GET /api/executive/dashboard?date=YYYY-MM-DD
 * Isolated endpoint for logged-in Delivery Executive only.
 */
export async function GET(request: Request) {
  try {
    const auth = await getAuthenticatedExecutive();
    if (!auth) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Please log in with your Delivery Executive Access Code.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const dateStr = searchParams.get('date') || getTodayIstDate();

    const [{ deliveries, metrics, meals }, attendanceStore] = await Promise.all([
      buildDeliveriesForExecutive(auth.exec, auth.store, dateStr),
      getSavedAttendanceStore(),
    ]);

    const todayAttendance = attendanceStore.records.find(
      (r) =>
        r.date === dateStr &&
        ((r.executiveMobile && r.executiveMobile === auth.exec.mobile) ||
          r.executiveName.toUpperCase() === auth.exec.name.toUpperCase())
    );

    return NextResponse.json(
      {
        success: true,
        date: dateStr,
        executive: {
          id: auth.exec.id,
          name: auth.exec.name,
          mobile: auth.exec.mobile,
          areas: auth.exec.areas,
        },
        attendance: todayAttendance || null,
        metrics,
        meals,
        deliveries,
      },
      { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to load executive dashboard' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/executive/dashboard
 * Allows logged-in executive to mark delivery status for ONLY their assigned deliveries
 * OR mark their own daily attendance.
 */
export async function POST(request: Request) {
  try {
    const auth = await getAuthenticatedExecutive();
    if (!auth) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized executive session' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const dateStr = body?.date || getTodayIstDate();

    // Option 1: Executive self-marking attendance
    if (body?.type === 'attendance') {
      const action = body.action as 'check_in' | 'check_out' | 'half_day' | 'absent';
      if (!['check_in', 'check_out', 'half_day', 'absent'].includes(action)) {
        return NextResponse.json({ success: false, error: 'Invalid attendance action' }, { status: 400 });
      }

      const result = await recordExecutiveAttendance({
        executiveName: auth.exec.name,
        executiveMobile: auth.exec.mobile,
        date: dateStr,
        action,
        shift: (body.shift || 'Full Day') as AttendanceShift,
        route: auth.exec.areas.join(', ') || undefined,
        note: body.note,
        loggedBy: 'executive',
      });

      return NextResponse.json({
        success: true,
        attendance: result.record,
        message: result.message,
      });
    }

    // Option 1.5: Bulk delivery status update (e.g. select multiple customers -> Out for Delivery)
    if (body?.type === 'bulk_delivery_status') {
      const mealSession = body.mealSession as 'Breakfast' | 'Lunch' | 'Dinner';
      const status = body.status as 'out_for_delivery' | 'delivered' | 'pending';
      const items = Array.isArray(body.items) ? body.items : [];

      if (!['Breakfast', 'Lunch', 'Dinner'].includes(mealSession)) {
        return NextResponse.json({ success: false, error: 'Valid mealSession is required' }, { status: 400 });
      }
      if (!['out_for_delivery', 'delivered', 'pending'].includes(status)) {
        return NextResponse.json({ success: false, error: 'Invalid bulk status' }, { status: 400 });
      }
      if (items.length === 0) {
        return NextResponse.json({ success: false, error: 'Select at least one customer' }, { status: 400 });
      }

      const [{ deliveries }, cancellationStore, logs] = await Promise.all([
        buildDeliveriesForExecutive(auth.exec, auth.store, dateStr),
        getMergedCancellationStore(),
        getSavedLogs(),
      ]);

      const istNowStr = new Intl.DateTimeFormat('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata',
      })
        .format(new Date())
        .toUpperCase();
      const nowIso = new Date().toISOString();

      let updatedCount = 0;
      const updatedCustomerNames: string[] = [];
      const notificationsToSend: DispatchNotificationInput[] = [];

      for (const reqItem of items) {
        const assignedCard = deliveries.find(
          (d) =>
            d.mealSession === mealSession &&
            ((reqItem?.deliveryId && d.id === reqItem.deliveryId) ||
              (reqItem?.customerKey && d.customerKey === reqItem.customerKey))
        );
        if (!assignedCard || assignedCard.isPaused) continue;

        const activeCancel = findActiveCancellationForCustomer(
          cancellationStore.records,
          assignedCard.customerName,
          assignedCard.customerMobile
        );
        if (activeCancel) continue;

        const cleanMob = assignedCard.customerMobile;
        const existingIndex = logs.findIndex(
          (l) =>
            l.id === assignedCard.id ||
            (l.date === dateStr &&
              (l.customerMobile || '').replace(/\D/g, '').slice(-10) === cleanMob &&
              areCustomerNamesMatching(l.customerName, assignedCard.customerName) &&
              l.mealSession === mealSession)
        );

        const updatedLog: DeliveryLogItem = {
          id: existingIndex >= 0 ? logs[existingIndex].id : assignedCard.id,
          date: dateStr,
          customerName: assignedCard.customerName,
          customerMobile: cleanMob,
          planName: assignedCard.planName,
          deliveryAddress: assignedCard.deliveryAddress,
          locality: assignedCard.area,
          mealSession,
          status,
          deliveredAt: status === 'delivered' ? istNowStr : undefined,
          recipientNote:
            status === 'delivered'
              ? `Food handed over (By ${auth.exec.name})`
              : undefined,
          markedBy: 'driver',
          updatedAt: nowIso,
        };

        if (existingIndex >= 0) {
          logs[existingIndex] = updatedLog;
        } else {
          logs.unshift(updatedLog);
        }
        updatedCount++;
        updatedCustomerNames.push(assignedCard.customerName);

        const notifInput = buildDeliveryStatusNotification({
          customerMobile: cleanMob,
          customerName: assignedCard.customerName,
          mealSession,
          status,
          date: dateStr,
          actorName: auth.exec.name,
          createdBy: 'driver',
          deliveredAt: status === 'delivered' ? istNowStr : undefined,
        });
        if (notifInput) notificationsToSend.push(notifInput);
      }

      if (updatedCount === 0) {
        return NextResponse.json(
          { success: false, error: 'No eligible deliveries matched your selection for this meal session.' },
          { status: 400 }
        );
      }

      await saveLogs(logs);
      if (notificationsToSend.length > 0) {
        await dispatchBulkCustomerNotifications(notificationsToSend).catch(() => {});
      }

      return NextResponse.json({
        success: true,
        updatedCount,
        mealSession,
        status,
        message: `${updatedCount} ${mealSession} ${updatedCount === 1 ? 'order' : 'orders'} marked as ${status.replace(/_/g, ' ')}!`,
      });
    }

    // Option 2: Executive updating delivery status (strictly verified against their assigned deliveries)
    const { customerKey, mealSession, status, issueReason, recipientNote, deliveryId } = body;
    if (!customerKey || !mealSession || !status) {
      return NextResponse.json(
        { success: false, error: 'customerKey, mealSession, and status are required' },
        { status: 400 }
      );
    }

    const { deliveries } = await buildDeliveriesForExecutive(auth.exec, auth.store, dateStr);
    const assignedCard = deliveries.find(
      (d) =>
        (deliveryId && d.id === deliveryId) ||
        (d.customerKey === customerKey && d.mealSession === mealSession)
    );

    // Extra server-side safety lock: verify not actively cancelled
    const cancellationStore = await getMergedCancellationStore();
    const activeCancel = findActiveCancellationForCustomer(
      cancellationStore.records,
      assignedCard?.customerName,
      assignedCard?.customerMobile
    );
    if (activeCancel) {
      return NextResponse.json(
        { success: false, error: 'Subscription is CANCELLED and excluded from deliveries.' },
        { status: 400 }
      );
    }

    if (!assignedCard) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden: You can only update deliveries assigned to your account.',
        },
        { status: 403 }
      );
    }

    if (assignedCard.isPaused) {
      return NextResponse.json(
        { success: false, error: 'This meal is paused by customer/admin for today.' },
        { status: 400 }
      );
    }

    const logs = await getSavedLogs();
    const cleanMob = assignedCard.customerMobile;
    const existingIndex = logs.findIndex(
      (l) =>
        l.id === assignedCard.id ||
        (l.date === dateStr &&
          (l.customerMobile || '').replace(/\D/g, '').slice(-10) === cleanMob &&
          areCustomerNamesMatching(l.customerName, assignedCard.customerName) &&
          l.mealSession === mealSession)
    );

    const istNowStr = new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    })
      .format(new Date())
      .toUpperCase();

    const updatedLog: DeliveryLogItem = {
      id: existingIndex >= 0 ? logs[existingIndex].id : assignedCard.id,
      date: dateStr,
      customerName: assignedCard.customerName,
      customerMobile: cleanMob,
      planName: assignedCard.planName,
      deliveryAddress: assignedCard.deliveryAddress,
      locality: assignedCard.area,
      mealSession,
      status,
      deliveredAt: status === 'delivered' ? istNowStr : undefined,
      recipientNote:
        status === 'delivered'
          ? `${recipientNote || 'Food handed over'} (By ${auth.exec.name})`
          : undefined,
      issueReason:
        status === 'not_received'
          ? `${issueReason || 'Customer unavailable / Not delivered'} (Reported by ${auth.exec.name})`
          : undefined,
      markedBy: 'driver',
      updatedAt: new Date().toISOString(),
    };

    if (existingIndex >= 0) {
      logs[existingIndex] = updatedLog;
    } else {
      logs.unshift(updatedLog);
    }

    await saveLogs(logs);

    const singleNotif = buildDeliveryStatusNotification({
      customerMobile: cleanMob,
      customerName: assignedCard.customerName,
      mealSession,
      status,
      date: dateStr,
      actorName: auth.exec.name,
      createdBy: 'driver',
      deliveredAt: status === 'delivered' ? istNowStr : undefined,
      issueReason,
    });
    if (singleNotif) {
      await dispatchCustomerNotification(singleNotif).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      log: updatedLog,
      message: `${assignedCard.customerName} (${mealSession}) marked as ${status.replace(/_/g, ' ')}`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to update delivery status' },
      { status: 500 }
    );
  }
}
