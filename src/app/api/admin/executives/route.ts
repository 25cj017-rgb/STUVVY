import { NextResponse, after } from 'next/server';
import crypto from 'crypto';
import {
  getSavedExecStore,
  saveExecStore,
  generatePermanentAccessCode,
  hashAccessCode,
  encryptAccessCode,
  decryptAccessCode,
  resolveAssignedExecutiveForDelivery,
  DeliveryExecutiveAccount,
} from '@/lib/deliveryExecutiveStorage';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { getSavedLogs } from '@/lib/deliveryStorage';
import { getSavedAttendanceStore, getTodayIstDate } from '@/lib/attendanceStorage';
import { getSavedPauseStore } from '@/lib/pauseStorage';
import { makeCustomerKey, areCustomerNamesMatching } from '@/utils/customerMatching';
import { getPlanDurationDays, parseDateFlexible } from '@/utils/subscriptionUtils';
import { getScheduledMealsForDate, isMealPausedOnDate, isWholeDatePaused } from '@/utils/mealScheduleUtils';
import { getDeletedCustomersStore, isCustomerDeleted } from '@/lib/deletedCustomersStorage';
import { removeExecutivePayrollProfile } from '@/lib/executivePayrollStorage';
import { dispatchAdminNotification, dispatchExecutiveNotification } from '@/lib/adminNotificationStorage';
import { evaluateOperationalEligibility } from '@/utils/operationalEligibility';
import { getRegistrationStatusStore, findRegistrationOverrideForCustomer } from '@/lib/registrationStatusStorage';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function isAdminAuthorized(request: Request): boolean {
  const pin = request.headers.get('x-admin-pin') || '';
  return pin.trim() === '8825';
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

/**
 * GET /api/admin/executives?date=YYYY-MM-DD
 * Admin view: returns all delivery executives (with decrypted access codes for view/copy),
 * assignments, date overrides, workload, daily performance, and attendance.
 */
export async function GET(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const dateStr = searchParams.get('date') || getTodayIstDate();

    const [store, customerData, logs, attendanceStore, pauseStore, deletedStore, regStore, cancelStore] = await Promise.all([
      getSavedExecStore(),
      fetchCustomersFromSource(),
      getSavedLogs({ forceFresh: true }),
      getSavedAttendanceStore(),
      getSavedPauseStore(),
      getDeletedCustomersStore(),
      getRegistrationStatusStore(),
      getMergedCancellationStore(),
    ]);

    const logsForDate = logs.filter((l) => l.date === dateStr);

    // Build deduplicated active & consolidated customer summary list (excluding deleted, unpaid, pending & cancelled subscribers)
    const customerList = (customerData.customers || [])
      .filter((c) => !isCustomerDeleted(deletedStore.deleted, c.name, c.mobileNo))
      .map((c) => {
      const cleanMob = (c.mobileNo || '').replace(/\D/g, '').slice(-10);
      const customerKey = makeCustomerKey(c.name, cleanMob);
      const area = inferAreaFromAddress(c.address, c.locality);

      const assignment =
        store.assignments[customerKey] ||
        Object.values(store.assignments).find(
          (a) => a.customerMobile === cleanMob && areCustomerNamesMatching(a.customerName, c.name)
        );

      const pauseState = pauseStore.customers[cleanMob];
      const cancelRec = findActiveCancellationForCustomer(cancelStore.records, c.name, cleanMob);
      const regOverride = findRegistrationOverrideForCustomer(regStore.records, c.name, cleanMob);

      const elig = evaluateOperationalEligibility({
        row: c,
        targetDateIso: dateStr,
        pauseState,
        isCancelledRecord: Boolean(cancelRec && cancelRec.status === 'cancelled'),
        override: regOverride,
      });

      const scheduledMealsToday = getScheduledMealsForDate(dateStr, c.requestedMeals);
      return {
        customerKey,
        name: c.name,
        aliases: c.aliases || [c.name],
        mobile: cleanMob,
        address: c.address || '',
        area,
        plan: c.plan || 'Monthly',
        requestedMeals: c.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
        isActive: elig.isOperationallyEligible,
        isPausedToday: scheduledMealsToday.length > 0 && isWholeDatePaused(pauseState, dateStr, c.requestedMeals),
        assignedExecutiveId: assignment?.executiveId || null,
        assignedExecutiveName: assignment?.executiveName || null,
      };
    });

    // Compute each executive's stats: assigned customers, today's deliveries, attendance
    const executivesWithMetrics = store.executives.map((exec) => {
      const assignedCustomers = customerList.filter((cust) => {
        if (cust.assignedExecutiveId === exec.id) return true;
        // Also match if assignment used a previous alias key
        const direct = Object.values(store.assignments).find(
          (a) =>
            a.executiveId === exec.id &&
            a.customerMobile === cust.mobile &&
            areCustomerNamesMatching(a.customerName, cust.name)
        );
        return !!direct;
      });

      let todayTotalDeliveries = 0;
      let todayDelivered = 0;
      let todayPending = 0;
      let todayNotDelivered = 0;
      let todayPaused = 0;

      for (const cust of customerList) {
        if (!cust.isActive) continue;
        const pauseState = pauseStore.customers[cust.mobile];
        const scheduledForDate = getScheduledMealsForDate(dateStr, cust.requestedMeals);
        for (const session of scheduledForDate) {
          const resolved = resolveAssignedExecutiveForDelivery(
            store,
            cust.customerKey,
            dateStr,
            session
          );
          if (resolved.executive?.id !== exec.id) continue;

          if (isMealPausedOnDate(pauseState, dateStr, session, cust.requestedMeals)) {
            todayPaused++;
            continue;
          }
          todayTotalDeliveries++;
          const matchedLog = logsForDate.find(
            (l) =>
              (l.customerMobile || '').replace(/\D/g, '').slice(-10) === cust.mobile &&
              areCustomerNamesMatching(l.customerName, cust.name) &&
              l.mealSession === session
          );
          if (matchedLog?.status === 'delivered') todayDelivered++;
          else if (matchedLog?.status === 'not_received') todayNotDelivered++;
          else if (matchedLog?.status === 'paused') todayPaused++;
          else todayPending++;
        }
      }

      const todayAttendance = attendanceStore.records.find(
        (r) =>
          r.date === dateStr &&
          ((r.executiveMobile && r.executiveMobile === exec.mobile) ||
            r.executiveName.toUpperCase() === exec.name.toUpperCase())
      );

      return {
        id: exec.id,
        name: exec.name,
        mobile: exec.mobile,
        areas: exec.areas,
        active: exec.active,
        accessCode: decryptAccessCode(exec.accessCodeCipher),
        createdAt: exec.createdAt,
        updatedAt: exec.updatedAt,
        lastLoginAt: exec.lastLoginAt,
        assignedCustomersCount: assignedCustomers.length,
        assignedCustomers: assignedCustomers.map((ac) => ({
          customerKey: ac.customerKey,
          name: ac.name,
          mobile: ac.mobile,
          area: ac.area,
          plan: ac.plan,
          isActive: ac.isActive,
        })),
        dailyPerformance: {
          date: dateStr,
          totalDeliveries: todayTotalDeliveries,
          delivered: todayDelivered,
          pending: todayPending,
          notDelivered: todayNotDelivered,
          paused: todayPaused,
        },
        attendance: todayAttendance || null,
      };
    });

    return NextResponse.json(
      {
        success: true,
        date: dateStr,
        executives: executivesWithMetrics,
        assignments: store.assignments,
        overrides: Object.values(store.overrides),
        customers: customerList,
      },
      { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to load executives management data' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/executives
 * Admin operations for executive accounts, access codes, assignments, and overrides.
 */
export async function POST(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action } = body;
    const store = await getSavedExecStore();
    const nowIso = new Date().toISOString();

    if (action === 'create_executive') {
      const name = String(body.name || '').trim().toUpperCase();
      const mobile = String(body.mobile || '').replace(/\D/g, '').slice(-10);
      const areas: string[] = Array.isArray(body.areas)
        ? body.areas.map((a: string) => a.trim()).filter(Boolean)
        : String(body.areas || '')
            .split(',')
            .map((a) => a.trim())
            .filter(Boolean);

      if (!name || mobile.length < 10) {
        return NextResponse.json(
          { success: false, error: 'Executive Name and valid 10-digit Mobile Number are required.' },
          { status: 400 }
        );
      }

      if (store.executives.some((e) => e.mobile === mobile)) {
        return NextResponse.json(
          { success: false, error: 'A delivery executive with this mobile number already exists.' },
          { status: 400 }
        );
      }

      const existingPlainCodes = new Set(
        store.executives.map((e) => decryptAccessCode(e.accessCodeCipher)).filter(Boolean)
      );
      const plainCode = generatePermanentAccessCode(existingPlainCodes);
      const salt = crypto.randomBytes(16).toString('hex');

      const newExec: DeliveryExecutiveAccount = {
        id: `EXEC-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        name,
        mobile,
        areas,
        active: true,
        accessCodeSalt: salt,
        accessCodeHash: hashAccessCode(plainCode, salt),
        accessCodeCipher: encryptAccessCode(plainCode),
        sessionVersion: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      store.executives.push(newExec);
      await saveExecStore(store);

      return NextResponse.json({
        success: true,
        executive: {
          ...newExec,
          accessCode: plainCode,
        },
        message: `Added ${name} with permanent Access Code: ${plainCode}`,
      });
    }

    if (action === 'update_executive') {
      const { executiveId } = body;
      const exec = store.executives.find((e) => e.id === executiveId);
      if (!exec) {
        return NextResponse.json({ success: false, error: 'Executive not found' }, { status: 404 });
      }

      const nextName = body.name ? String(body.name).trim().toUpperCase() : exec.name;
      const nextMobile = body.mobile
        ? String(body.mobile).replace(/\D/g, '').slice(-10)
        : exec.mobile;
      const nextAreas: string[] = Array.isArray(body.areas)
        ? body.areas.map((a: string) => a.trim()).filter(Boolean)
        : typeof body.areas === 'string'
        ? body.areas
            .split(',')
            .map((a: string) => a.trim())
            .filter(Boolean)
        : exec.areas;

      exec.name = nextName;
      exec.mobile = nextMobile;
      exec.areas = nextAreas;
      exec.updatedAt = nowIso;

      // Sync executive details inside existing assignments & future overrides
      for (const key of Object.keys(store.assignments)) {
        if (store.assignments[key].executiveId === exec.id) {
          store.assignments[key].executiveName = exec.name;
          store.assignments[key].executiveMobile = exec.mobile;
          store.assignments[key].updatedAt = nowIso;
        }
      }
      for (const key of Object.keys(store.overrides)) {
        if (store.overrides[key].executiveId === exec.id) {
          store.overrides[key].executiveName = exec.name;
          store.overrides[key].executiveMobile = exec.mobile;
        }
      }

      await saveExecStore(store);
      return NextResponse.json({
        success: true,
        message: `Updated details for ${exec.name}`,
      });
    }

    if (action === 'toggle_active') {
      const { executiveId, active } = body;
      const exec = store.executives.find((e) => e.id === executiveId);
      if (!exec) {
        return NextResponse.json({ success: false, error: 'Executive not found' }, { status: 404 });
      }
      exec.active = typeof active === 'boolean' ? active : !exec.active;
      if (!exec.active) {
        exec.sessionVersion += 1; // Immediately invalidate active sessions
      }
      exec.updatedAt = nowIso;
      await saveExecStore(store);
      return NextResponse.json({
        success: true,
        active: exec.active,
        message: exec.active
          ? `${exec.name} activated and can log in.`
          : `${exec.name} deactivated. Active sessions revoked.`,
      });
    }

    if (action === 'reset_code') {
      const { executiveId } = body;
      const exec = store.executives.find((e) => e.id === executiveId);
      if (!exec) {
        return NextResponse.json({ success: false, error: 'Executive not found' }, { status: 404 });
      }
      const existingPlainCodes = new Set(
        store.executives.map((e) => decryptAccessCode(e.accessCodeCipher)).filter(Boolean)
      );
      const newCode = generatePermanentAccessCode(existingPlainCodes);
      const newSalt = crypto.randomBytes(16).toString('hex');

      exec.accessCodeSalt = newSalt;
      exec.accessCodeHash = hashAccessCode(newCode, newSalt);
      exec.accessCodeCipher = encryptAccessCode(newCode);
      exec.sessionVersion += 1; // Force re-login with new permanent code
      exec.updatedAt = nowIso;
      await saveExecStore(store);

      return NextResponse.json({
        success: true,
        accessCode: newCode,
        message: `Access code reset for ${exec.name}. New code: ${newCode}`,
      });
    }

    if (action === 'assign_customer') {
      const { customerKey, customerName, customerMobile, area, executiveId } = body;
      const exec = store.executives.find((e) => e.id === executiveId);
      if (!exec) {
        return NextResponse.json({ success: false, error: 'Selected executive not found' }, { status: 404 });
      }
      if (!exec.active) {
        return NextResponse.json(
          { success: false, error: 'Cannot assign customers to a deactivated executive.' },
          { status: 400 }
        );
      }

      const cleanMob = String(customerMobile || '').replace(/\D/g, '').slice(-10);
      const resolvedKey = customerKey || makeCustomerKey(customerName, cleanMob);

      // Remove any older alias assignments for same person
      for (const k of Object.keys(store.assignments)) {
        const a = store.assignments[k];
        if (a.customerMobile === cleanMob && areCustomerNamesMatching(a.customerName, customerName)) {
          delete store.assignments[k];
        }
      }

      store.assignments[resolvedKey] = {
        customerKey: resolvedKey,
        customerName: String(customerName || '').trim().toUpperCase(),
        customerMobile: cleanMob,
        area: area || inferAreaFromAddress(undefined, area),
        executiveId: exec.id,
        executiveName: exec.name,
        executiveMobile: exec.mobile,
        assignedAt: store.assignments[resolvedKey]?.assignedAt || nowIso,
        updatedAt: nowIso,
      };

      await saveExecStore(store);
      await Promise.allSettled([
        dispatchExecutiveNotification({
          executiveId: exec.id,
          category: 'assignment',
          priority: 'high',
          title: `New Customer Assigned — ${String(customerName || '').trim().toUpperCase()}`,
          message: `You have been assigned deliveries for ${String(customerName || '').trim().toUpperCase()} (+91 ${cleanMob}) in ${area || 'Coimbatore'}.`,
          customerName: String(customerName || '').trim().toUpperCase(),
          dedupeKey: `assign-${exec.id}-${cleanMob}`,
        }),
        dispatchAdminNotification({
          category: 'delivery',
          priority: 'normal',
          createdBy: 'admin',
          title: `Executive Assigned — ${exec.name}`,
          message: `Assigned ${customerName} (+91 ${cleanMob}) to delivery executive ${exec.name}.`,
          dedupeKey: `adm-assign-${exec.id}-${cleanMob}`,
          metadata: {
            customerName,
            customerMobile: cleanMob,
            executiveId: exec.id,
            executiveName: exec.name,
            targetScreen: 'delivery-management',
          },
        }),
      ]);
      return NextResponse.json({
        success: true,
        assignment: store.assignments[resolvedKey],
        message: `Assigned ${customerName} to ${exec.name}`,
      });
    }

    if (action === 'unassign_customer') {
      const { customerKey, customerName, customerMobile } = body;
      const cleanMob = String(customerMobile || '').replace(/\D/g, '').slice(-10);
      if (customerKey && store.assignments[customerKey]) {
        delete store.assignments[customerKey];
      }
      for (const k of Object.keys(store.assignments)) {
        const a = store.assignments[k];
        if (cleanMob && a.customerMobile === cleanMob && areCustomerNamesMatching(a.customerName, customerName)) {
          delete store.assignments[k];
        }
      }
      await saveExecStore(store);
      return NextResponse.json({ success: true, message: `Unassigned delivery executive for ${customerName}` });
    }

    if (action === 'assign_by_area') {
      const { areaQuery, executiveId } = body;
      const exec = store.executives.find((e) => e.id === executiveId);
      if (!exec || !exec.active) {
        return NextResponse.json(
          { success: false, error: 'Please select an active executive.' },
          { status: 400 }
        );
      }
      const q = String(areaQuery || '').trim().toLowerCase();
      if (!q) {
        return NextResponse.json({ success: false, error: 'Area name is required.' }, { status: 400 });
      }

      const customerData = await fetchCustomersFromSource();
      let assignedCount = 0;

      for (const c of customerData.customers) {
        const area = inferAreaFromAddress(c.address, c.locality);
        const fullLoc = `${area} ${c.address || ''}`.toLowerCase();
        if (!fullLoc.includes(q)) continue;

        const cleanMob = (c.mobileNo || '').replace(/\D/g, '').slice(-10);
        const key = makeCustomerKey(c.name, cleanMob);
        store.assignments[key] = {
          customerKey: key,
          customerName: c.name,
          customerMobile: cleanMob,
          area,
          executiveId: exec.id,
          executiveName: exec.name,
          executiveMobile: exec.mobile,
          assignedAt: store.assignments[key]?.assignedAt || nowIso,
          updatedAt: nowIso,
        };
        assignedCount++;
      }

      if (!exec.areas.some((a) => a.toLowerCase() === q)) {
        exec.areas.push(String(areaQuery).trim());
        exec.updatedAt = nowIso;
      }

      await saveExecStore(store);
      return NextResponse.json({
        success: true,
        assignedCount,
        message: `Assigned ${assignedCount} customer(s) in "${areaQuery}" to ${exec.name}`,
      });
    }

    if (action === 'reassign_customers') {
      const { fromExecutiveId, toExecutiveId } = body;
      const toExec = store.executives.find((e) => e.id === toExecutiveId);
      if (!toExec || !toExec.active) {
        return NextResponse.json(
          { success: false, error: 'Target executive must exist and be active.' },
          { status: 400 }
        );
      }

      let moved = 0;
      for (const key of Object.keys(store.assignments)) {
        if (store.assignments[key].executiveId === fromExecutiveId) {
          store.assignments[key].executiveId = toExec.id;
          store.assignments[key].executiveName = toExec.name;
          store.assignments[key].executiveMobile = toExec.mobile;
          store.assignments[key].updatedAt = nowIso;
          moved++;
        }
      }

      await saveExecStore(store);
      return NextResponse.json({
        success: true,
        moved,
        message: `Reassigned ${moved} customer(s) to ${toExec.name}`,
      });
    }

    if (action === 'set_override') {
      const { date, mealSession = 'ALL', customerKey, customerName, customerMobile, executiveId, reason } = body;
      const exec = store.executives.find((e) => e.id === executiveId);
      if (!exec || !exec.active) {
        return NextResponse.json(
          { success: false, error: 'Please select an active executive for this override.' },
          { status: 400 }
        );
      }
      if (!date || !customerKey) {
        return NextResponse.json(
          { success: false, error: 'Date and customerKey are required for override.' },
          { status: 400 }
        );
      }

      const id = `${date}__${mealSession}__${customerKey}`;
      store.overrides[id] = {
        id,
        date,
        mealSession,
        customerKey,
        customerName: String(customerName || '').trim().toUpperCase(),
        customerMobile: String(customerMobile || '').replace(/\D/g, '').slice(-10),
        executiveId: exec.id,
        executiveName: exec.name,
        executiveMobile: exec.mobile,
        reason: reason?.trim() || 'Admin date/delivery override',
        createdAt: nowIso,
      };
      await saveExecStore(store);
      after(async () => {
        await dispatchExecutiveNotification({
          executiveId: exec.id,
          category: 'assignment',
          priority: 'high',
          title: `Date Override Assigned (${date})`,
          message: `Admin assigned ${customerName} (${mealSession} on ${date}) to you. Reason: ${reason?.trim() || 'Route coverage'}.`,
          date,
          mealSession: mealSession === 'ALL' ? undefined : mealSession,
          customerName: String(customerName || '').trim().toUpperCase(),
          dedupeKey: `ov-${exec.id}-${id}`,
        }).catch(() => {});
      });
      return NextResponse.json({
        success: true,
        override: store.overrides[id],
        message: `Overrode ${customerName} (${date} • ${mealSession}) to ${exec.name}`,
      });
    }

    if (action === 'clear_override') {
      const { overrideId } = body;
      if (overrideId && store.overrides[overrideId]) {
        delete store.overrides[overrideId];
        await saveExecStore(store);
      }
      return NextResponse.json({ success: true, message: 'Delivery override cleared.' });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Operation failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { executiveId } = body;
    const store = await getSavedExecStore();
    store.executives = store.executives.filter((e) => e.id !== executiveId);
    for (const k of Object.keys(store.assignments)) {
      if (store.assignments[k].executiveId === executiveId) {
        delete store.assignments[k];
      }
    }
    for (const k of Object.keys(store.overrides)) {
      if (store.overrides[k].executiveId === executiveId) {
        delete store.overrides[k];
      }
    }
    await saveExecStore(store);
    await removeExecutivePayrollProfile(executiveId).catch(() => {});
    return NextResponse.json({ success: true, message: 'Executive removed.' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
