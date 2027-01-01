import { NextResponse, after } from 'next/server';
import { cookies } from 'next/headers';
import {
  EXEC_SESSION_COOKIE_NAME,
  getSavedExecStore,
  verifyExecSessionToken,
  resolveAssignedExecutiveForDelivery,
  DeliveryExecutiveAccount,
} from '@/lib/deliveryExecutiveStorage';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import {
  getSavedLogs,
  mutateDeliveryLogs,
  findLatestDeliveryLogForCustomer,
  upsertDeliveryLogRecord,
  DeliveryLogItem,
} from '@/lib/deliveryStorage';
import { getSavedPauseStore } from '@/lib/pauseStorage';
import {
  getSavedAttendanceStore,
  recordExecutiveAttendance,
  getTodayIstDate,
  AttendanceShift,
} from '@/lib/attendanceStorage';
import { getPlanDurationDays, parseDateFlexible } from '@/utils/subscriptionUtils';
import { dispatchAdminNotification } from '@/lib/adminNotificationStorage';
import { makeCustomerKey, areCustomerNamesMatching } from '@/utils/customerMatching';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import { isCancelledOrderStatus } from '@/utils/cancellationUtils';
import { getScheduledMealsForDate, isMealPausedOnDate } from '@/utils/mealScheduleUtils';
import {
  evaluateOperationalEligibility,
  resolveDeliveryAddressForMeal,
} from '@/utils/operationalEligibility';
import { getRegistrationStatusStore, findRegistrationOverrideForCustomer } from '@/lib/registrationStatusStorage';
import { getDeletedCustomersStore, isCustomerDeleted } from '@/lib/deletedCustomersStorage';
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
  subscriptionStatus?: string;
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
  dateStr: string,
  options?: { sheetMaxAgeMs?: number }
) {
  const [{ allSubmissions, customers }, existingLogs, pauseStore, cancellationStore, regStore, deletedStore] = await Promise.all([
    fetchCustomersFromSource({ maxAgeMs: options?.sheetMaxAgeMs || 0 }),
    getSavedLogs({ forceFresh: true }),
    getSavedPauseStore(),
    getMergedCancellationStore(),
    getRegistrationStatusStore(),
    getDeletedCustomersStore(),
  ]);

  const submissionsToScan = (allSubmissions.length > 0 ? allSubmissions : customers).filter(
    (c) => !isCustomerDeleted(deletedStore.deleted, c.name, c.mobileNo)
  );
  const logsForDate = existingLogs.filter((l) => l.date === dateStr);
  const deliveries: ExecutiveDeliveryCardItem[] = [];
  const seenKeys = new Set<string>();
  const assignedCustomersMap = new Map<
    string,
    {
      customerKey: string;
      customerName: string;
      customerMobile: string;
      deliveryAddress: string;
      area: string;
      planName: string;
      subscribedMeals: Array<'Breakfast' | 'Lunch' | 'Dinner'>;
      subscriptionStatus: string;
      validTill: string;
      isClosed: boolean;
      closedReason: 'expired' | 'cancelled' | null;
    }
  >();
  let pausedCancelledSlotsCount = 0;

  for (const c of submissionsToScan) {
    const cleanMob = (c.mobileNo || '').replace(/\D/g, '').slice(-10);
    if (!cleanMob) continue;

    const activeCancellation = findActiveCancellationForCustomer(
      cancellationStore.records,
      c.name,
      cleanMob
    );
    const pauseState = pauseStore.customers[cleanMob];
    const regOverride = findRegistrationOverrideForCustomer(regStore.records, c.name, cleanMob);

    const elig = evaluateOperationalEligibility({
      row: c,
      targetDateIso: dateStr,
      pauseState,
      isCancelledRecord: Boolean(activeCancellation && activeCancellation.status === 'cancelled'),
      override: regOverride,
    });

    const isClosedPaidHistory =
      !elig.isOperationallyEligible &&
      (elig.isExpired || elig.isCancelled) &&
      (elig.isPaymentVerified || elig.isCancelled);

    const customerKey = makeCustomerKey(c.name, cleanMob);
    const subscribedMeals = normalizeMealsList(c.requestedMeals);
    const mealScopeLabel = formatMealScopeLabel(subscribedMeals);
    const area = inferAreaFromAddress(c.address, c.locality);

    // Helper: check if this executive is assigned to this customer (any meal or alias fallback)
    const resolveExecForMeal = (mealSession: 'Breakfast' | 'Lunch' | 'Dinner') => {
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
      return resolved;
    };

    // Include paid expired/closed/cancelled customers in the Customers directory ONLY (never in active dispatches)
    if (!elig.isOperationallyEligible) {
      if (elig.isCancelled) pausedCancelledSlotsCount++;
      if (isClosedPaidHistory) {
        const isAssignedToExec = subscribedMeals.some((m) => {
          const r = resolveExecForMeal(m);
          return r.executive && r.executive.id === exec.id;
        });
        if (isAssignedToExec) {
          const existing = assignedCustomersMap.get(customerKey);
          // Do not overwrite an Active customer entry with an older Expired/Closed row
          if (!existing || existing.isClosed) {
            const isCancelledRow = Boolean(elig.isCancelled);
            assignedCustomersMap.set(customerKey, {
              customerKey,
              customerName: c.name,
              customerMobile: cleanMob,
              deliveryAddress: c.address || (c.addresses && c.addresses[0]) || 'Address not specified',
              area,
              planName: c.plan || 'Monthly Plan',
              subscribedMeals,
              subscriptionStatus: isCancelledRow
                ? 'Closed Plan • Cancelled'
                : `Expired / Closed (till ${elig.effectiveEndDisplay})`,
              validTill: elig.effectiveEndDisplay,
              isClosed: true,
              closedReason: isCancelledRow ? 'cancelled' : 'expired',
            });
          }
        }
      }
      continue;
    }

    const scheduledMeals = getScheduledMealsForDate(dateStr, c.requestedMeals);
    if (scheduledMeals.length === 0) continue;

    const cleanNameSlug = (c.name || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanPlanSlug = (c.plan || 'plan').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

    for (const mealSession of scheduledMeals) {
      const resolved = resolveExecForMeal(mealSession);

      // STRICT ISOLATION: only include deliveries assigned to THIS authenticated executive
      if (!resolved.executive || resolved.executive.id !== exec.id) {
        continue;
      }

      const existingEntry = assignedCustomersMap.get(customerKey);
      if (!existingEntry || existingEntry.isClosed) {
        assignedCustomersMap.set(customerKey, {
          customerKey,
          customerName: c.name,
          customerMobile: cleanMob,
          deliveryAddress: c.address || (c.addresses && c.addresses[0]) || 'Address not specified',
          area,
          planName: c.plan || 'Monthly Plan',
          subscribedMeals,
          subscriptionStatus: elig.isExtendedPauseDelivery
            ? `Extended (+${elig.pauseExtensionDays}d Paused • till ${elig.effectiveEndDisplay})`
            : `Active • Verified (till ${elig.effectiveEndDisplay})`,
          validTill: elig.effectiveEndDisplay,
          isClosed: false,
          closedReason: null,
        });
      }

      const uniqueMealKey = `${customerKey}__${mealSession}`;
      if (seenKeys.has(uniqueMealKey)) continue;
      seenKeys.add(uniqueMealKey);

      const cardId = `LOG-${dateStr}-${cleanNameSlug}-${cleanMob}-${mealSession.toLowerCase()}-${cleanPlanSlug}`;
      const matchedLog = findLatestDeliveryLogForCustomer(logsForDate, {
        date: dateStr,
        mobile: cleanMob,
        name: c.name,
        mealSession,
        deliveryId: cardId,
      });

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

      const mealDeliveryAddr = resolveDeliveryAddressForMeal({
        mealSession,
        primaryAddress: c.address,
        addresses: c.addresses,
        sameLocationForAllMeals: c.sameLocationForAllMeals ?? regOverride?.sameLocationForAllMeals,
        mealDeliveryLocations: c.mealDeliveryLocations ?? regOverride?.mealDeliveryLocations,
      });

      deliveries.push({
        id:
          matchedLog?.id ||
          `LOG-${dateStr}-${cleanNameSlug}-${cleanMob}-${mealSession.toLowerCase()}-${cleanPlanSlug}`,
        customerKey,
        customerName: c.name,
        customerMobile: cleanMob,
        deliveryAddress: mealDeliveryAddr || 'Address not specified',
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
        subscriptionStatus: `Active • Paid (till ${elig.effectiveEndDisplay})`,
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

  const allAssignedCustomers = Array.from(assignedCustomersMap.values()).sort((a, b) => {
    if (a.isClosed !== b.isClosed) return a.isClosed ? 1 : -1;
    return a.customerName.localeCompare(b.customerName);
  });
  const totalCustomers = allAssignedCustomers.length;
  const activeCustomers = allAssignedCustomers.filter((c) => !c.isClosed).length;
  const closedCustomers = allAssignedCustomers.filter((c) => c.isClosed).length;

  const assignedMobiles = new Set(allAssignedCustomers.map((a) => a.customerMobile));
  const allExecMatchingLogs = existingLogs.filter((l) => {
    const lMob = (l.customerMobile || '').replace(/\D/g, '').slice(-10);
    const noteUpper = `${l.recipientNote || ''} ${l.issueReason || ''}`.toUpperCase();
    return noteUpper.includes(exec.name.toUpperCase()) || (lMob && assignedMobiles.has(lMob));
  });
  const totalMealsDelivered = allExecMatchingLogs.filter((l) => l.status === 'delivered').length;
  const execHistoryLogs = allExecMatchingLogs.slice(0, 120);

  return {
    deliveries,
    assignedCustomers: allAssignedCustomers,
    historyLogs: execHistoryLogs,
    cancellationStore,
    metrics: {
      totalAssigned,
      pending,
      completed,
      cancelled,
      notDelivered,
      totalCustomers,
      activeCustomers,
      closedCustomers,
      totalMealsDelivered,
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

    const [{ deliveries, assignedCustomers, historyLogs, metrics, meals }, attendanceStore] = await Promise.all([
      buildDeliveriesForExecutive(auth.exec, auth.store, dateStr),
      getSavedAttendanceStore(),
    ]);

    const execAttendanceRecords = attendanceStore.records.filter(
      (r) =>
        (r.executiveMobile && r.executiveMobile === auth.exec.mobile) ||
        r.executiveName.toUpperCase() === auth.exec.name.toUpperCase()
    );

    const todayAttendance = execAttendanceRecords.find((r) => r.date === dateStr) || null;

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
        attendance: todayAttendance,
        attendanceHistory: execAttendanceRecords.slice(0, 30),
        metrics,
        meals,
        deliveries,
        assignedCustomers,
        historyLogs,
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

    // Option 1: Executive self-marking or regularising missed attendance
    if (body?.type === 'attendance') {
      const action = body.action as 'check_in' | 'check_out' | 'half_day' | 'absent' | 'regularise';
      if (!['check_in', 'check_out', 'half_day', 'absent', 'regularise'].includes(action)) {
        return NextResponse.json({ success: false, error: 'Invalid attendance action' }, { status: 400 });
      }

      if (action === 'regularise') {
        const todayIst = getTodayIstDate();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || dateStr > todayIst) {
          return NextResponse.json(
            { success: false, error: 'Select today or a past date to regularise attendance.' },
            { status: 400 }
          );
        }
        const diffDays = Math.floor(
          (new Date(`${todayIst}T00:00:00Z`).getTime() - new Date(`${dateStr}T00:00:00Z`).getTime()) /
            (24 * 60 * 60 * 1000)
        );
        if (diffDays > 45) {
          return NextResponse.json(
            { success: false, error: 'Regularisation is allowed for dates within the last 45 days. Contact Admin for older dates.' },
            { status: 400 }
          );
        }
      }

      const result = await recordExecutiveAttendance({
        executiveName: auth.exec.name,
        executiveMobile: auth.exec.mobile,
        date: dateStr,
        action,
        regulariseStatus: body.regulariseStatus === 'half_day' ? 'half_day' : 'present',
        customCheckInTime: body.customCheckInTime,
        customCheckOutTime: body.customCheckOutTime,
        shift: (body.shift || 'Full Day') as AttendanceShift,
        route: auth.exec.areas.join(', ') || undefined,
        note: body.note,
        loggedBy: 'executive',
      });

      if (action === 'regularise') {
        const reqLabel =
          result.record.regularisedTargetStatus === 'half_day' ? 'Half Day' : 'Present';
        after(async () => {
          await dispatchAdminNotification({
            category: 'delivery',
            priority: 'normal',
            createdBy: 'driver',
            title: `Regularisation Pending Approval: ${auth.exec.name} (${dateStr})`,
            message: `${auth.exec.name} requested attendance regularisation for ${dateStr} (${reqLabel} • In ${result.record.checkInTime || '-'}${result.record.checkOutTime ? ` • Out ${result.record.checkOutTime}` : ''}). Approve in Attendance Monitor before salary calculation. ${result.record.note || ''}`,
            dedupeKey: `exec-att-reg-${auth.exec.id}-${dateStr}-${result.record.updatedAt}`,
            metadata: {
              executiveId: auth.exec.id,
              executiveName: auth.exec.name,
              targetScreen: 'attendance',
              targetDate: dateStr,
            },
          }).catch(() => {});
        });
      }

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
      const customDeliveredAt =
        body.deliveredAt && String(body.deliveredAt).trim() ? String(body.deliveredAt).trim() : '';

      if (!['Breakfast', 'Lunch', 'Dinner'].includes(mealSession)) {
        return NextResponse.json({ success: false, error: 'Valid mealSession is required' }, { status: 400 });
      }
      if (!['out_for_delivery', 'delivered', 'pending'].includes(status)) {
        return NextResponse.json({ success: false, error: 'Invalid bulk status' }, { status: 400 });
      }
      if (items.length === 0) {
        return NextResponse.json({ success: false, error: 'Select at least one customer' }, { status: 400 });
      }

      const { deliveries, cancellationStore } = await buildDeliveriesForExecutive(
        auth.exec,
        auth.store,
        dateStr,
        { sheetMaxAgeMs: 15000 }
      );

      const istNowStr = new Intl.DateTimeFormat('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata',
      })
        .format(new Date())
        .toUpperCase();
      const effectiveDeliveredAt = customDeliveredAt || istNowStr;
      const nowIso = new Date().toISOString();

      const eligibleCards: ExecutiveDeliveryCardItem[] = [];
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
        eligibleCards.push(assignedCard);
      }

      if (eligibleCards.length === 0) {
        return NextResponse.json(
          { success: false, error: 'No eligible deliveries matched your selection for this meal session.' },
          { status: 400 }
        );
      }

      const notificationsToSend: DispatchNotificationInput[] = [];
      const updatedLogs = await mutateDeliveryLogs((currentLogs) => {
        let workingLogs = [...currentLogs];
        const savedList: DeliveryLogItem[] = [];

        for (const assignedCard of eligibleCards) {
          const cleanMob = assignedCard.customerMobile;
          const existingRec = findLatestDeliveryLogForCustomer(workingLogs, {
            date: dateStr,
            mobile: cleanMob,
            name: assignedCard.customerName,
            mealSession,
            deliveryId: assignedCard.id,
          });

          const updatedLog: DeliveryLogItem = {
            id: existingRec?.id || assignedCard.id,
            date: dateStr,
            customerName: assignedCard.customerName,
            customerMobile: cleanMob,
            planName: assignedCard.planName,
            deliveryAddress: assignedCard.deliveryAddress,
            locality: assignedCard.area,
            mealSession,
            status,
            deliveredAt: status === 'delivered' ? effectiveDeliveredAt : undefined,
            recipientNote:
              status === 'delivered'
                ? `Food handed over (By ${auth.exec.name})`
                : undefined,
            markedBy: 'driver',
            updatedAt: nowIso,
          };

          workingLogs = upsertDeliveryLogRecord(workingLogs, updatedLog);
          savedList.push(updatedLog);

          const notifInput = buildDeliveryStatusNotification({
            customerMobile: cleanMob,
            customerName: assignedCard.customerName,
            mealSession,
            status,
            date: dateStr,
            actorName: auth.exec.name,
            createdBy: 'driver',
            deliveredAt: status === 'delivered' ? effectiveDeliveredAt : undefined,
          });
          if (notifInput) notificationsToSend.push(notifInput);
        }

        return { nextLogs: workingLogs, result: savedList };
      });

      if (notificationsToSend.length > 0) {
        after(async () => {
          await dispatchBulkCustomerNotifications(notificationsToSend).catch(() => {});
        });
      }

      return NextResponse.json({
        success: true,
        updatedCount: updatedLogs.length,
        logs: updatedLogs,
        mealSession,
        status,
        message: `${updatedLogs.length} ${mealSession} ${updatedLogs.length === 1 ? 'order' : 'orders'} marked as ${status.replace(/_/g, ' ')}!`,
      });
    }

    // Option 2: Executive updating delivery status (strictly verified against their assigned deliveries)
    const { customerKey, mealSession, status, issueReason, recipientNote, deliveryId, deliveredAt } = body;
    if (!customerKey || !mealSession || !status) {
      return NextResponse.json(
        { success: false, error: 'customerKey, mealSession, and status are required' },
        { status: 400 }
      );
    }

    const { deliveries, cancellationStore } = await buildDeliveriesForExecutive(
      auth.exec,
      auth.store,
      dateStr,
      { sheetMaxAgeMs: 15000 }
    );
    const assignedCard = deliveries.find(
      (d) =>
        (deliveryId && d.id === deliveryId) ||
        (d.customerKey === customerKey && d.mealSession === mealSession)
    );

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

    const cleanMob = assignedCard.customerMobile;
    const istNowStr = new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    })
      .format(new Date())
      .toUpperCase();

    const effectiveDeliveredAt =
      status === 'delivered'
        ? deliveredAt && String(deliveredAt).trim()
          ? String(deliveredAt).trim()
          : istNowStr
        : undefined;

    const updatedLog = await mutateDeliveryLogs((currentLogs) => {
      const existingRec = findLatestDeliveryLogForCustomer(currentLogs, {
        date: dateStr,
        mobile: cleanMob,
        name: assignedCard.customerName,
        mealSession,
        deliveryId: assignedCard.id,
      });

      const record: DeliveryLogItem = {
        id: existingRec?.id || assignedCard.id,
        date: dateStr,
        customerName: assignedCard.customerName,
        customerMobile: cleanMob,
        planName: assignedCard.planName,
        deliveryAddress: assignedCard.deliveryAddress,
        locality: assignedCard.area,
        mealSession,
        status,
        deliveredAt: effectiveDeliveredAt,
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

      const nextLogs = upsertDeliveryLogRecord(currentLogs, record);
      return { nextLogs, result: record };
    });

    after(async () => {
      try {
        const bgTasks: Array<Promise<unknown>> = [];
        const singleNotif = buildDeliveryStatusNotification({
          customerMobile: cleanMob,
          customerName: assignedCard.customerName,
          mealSession,
          status,
          date: dateStr,
          actorName: auth.exec.name,
          createdBy: 'driver',
          deliveredAt: effectiveDeliveredAt,
          issueReason,
        });
        if (singleNotif) {
          bgTasks.push(dispatchCustomerNotification(singleNotif).catch(() => {}));
        }
        if (status === 'delivered' || status === 'not_received') {
          bgTasks.push(
            dispatchAdminNotification({
              category: 'delivery',
              priority: status === 'not_received' ? 'urgent' : 'normal',
              createdBy: 'driver',
              title:
                status === 'not_received'
                  ? `Delivery Failed by ${auth.exec.name}: ${assignedCard.customerName}`
                  : `Delivered by ${auth.exec.name}: ${assignedCard.customerName}`,
              message:
                status === 'not_received'
                  ? `${auth.exec.name} marked ${assignedCard.customerName} (${mealSession}) NOT DELIVERED on ${dateStr}. Reason: ${issueReason || 'Customer unavailable'}.`
                  : `${auth.exec.name} completed ${mealSession} delivery for ${assignedCard.customerName} at ${effectiveDeliveredAt || istNowStr}.`,
              dedupeKey: `exec-del-${dateStr}-${cleanMob}-${mealSession}-${status}-${effectiveDeliveredAt || ''}`,
              metadata: {
                customerName: assignedCard.customerName,
                customerMobile: cleanMob,
                executiveId: auth.exec.id,
                executiveName: auth.exec.name,
                targetScreen: 'dispatches',
                targetDate: dateStr,
              },
            }).catch(() => {})
          );
        }
        await Promise.allSettled(bgTasks);
      } catch {}
    });

    return NextResponse.json(
      {
        success: true,
        log: updatedLog,
        clientCardId: assignedCard.id,
        message: `${assignedCard.customerName} (${mealSession}) marked as ${status.replace(/_/g, ' ')}`,
      },
      { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to update delivery status' },
      { status: 500 }
    );
  }
}
