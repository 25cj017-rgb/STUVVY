import { NextRequest, NextResponse, after } from 'next/server';
import { getSavedTransfersStore, saveTransfersStore } from '@/lib/transferStorage';
import type { SubscriptionTransferRecord } from '@/utils/transferUtils';
import { makeCustomerKey } from '@/utils/customerMatching';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import { getSavedPauseStore, savePauseStore, normalizeCustomerPauseState } from '@/lib/pauseStorage';
import { getSavedExecStore, saveExecStore } from '@/lib/deliveryExecutiveStorage';
import { dispatchCustomerNotification } from '@/lib/notificationStorage';
import { dispatchAdminNotification } from '@/lib/adminNotificationStorage';
import { normalizeRequestedMeals } from '@/utils/mealScheduleUtils';
import { parseDateFlexible, getPlanDurationDays } from '@/utils/subscriptionUtils';
import { getSessionFromRequest } from '@/lib/authSession';
import { fetchCustomersFromSource, invalidateCustomersCache } from '@/lib/customerSheets';
import { areCustomerNamesMatching } from '@/utils/customerMatching';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function normalizeMob(m?: string): string {
  return (m || '').replace(/\D/g, '').slice(-10);
}

function isAdminAuthorized(request: Request, bodyPin?: string): boolean {
  const headerPin = request.headers.get('x-admin-pin') || '';
  return headerPin.trim() === '8825' || String(bodyPin || '').trim() === '8825';
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mobile = normalizeMob(searchParams.get('mobile') || '');
    const store = await getSavedTransfersStore();

    const list = mobile
      ? store.transfers.filter(
          (t) => normalizeMob(t.fromMobile) === mobile || normalizeMob(t.toMobile) === mobile
        )
      : store.transfers;

    return NextResponse.json(
      {
        success: true,
        transfers: list,
      },
      { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load transfers' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const isAdmin = isAdminAuthorized(request, body?.adminPin);
    const fromNameInput = String(body.fromName || '').trim();
    const fromMobileInput = normalizeMob(body.fromMobile);

    let authorizedCustomer = false;
    if (!isAdmin && body?.performedBy === 'customer' && fromMobileInput.length === 10) {
      const session = getSessionFromRequest(request);
      if (session && normalizeMob(session.mobile) === fromMobileInput) {
        authorizedCustomer = true;
      } else {
        const { customers } = await fetchCustomersFromSource();
        const matched = customers.find(
          (c) =>
            normalizeMob(c.mobileNo) === fromMobileInput &&
            (!fromNameInput || areCustomerNamesMatching(c.name, fromNameInput))
        );
        if (matched) authorizedCustomer = true;
      }
    }

    if (!isAdmin && !authorizedCustomer) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Please sign in or use Admin PIN to transfer subscription' },
        { status: 401 }
      );
    }

    const fromName = fromNameInput;
    const fromMobile = fromMobileInput;
    const fromPlan = String(body.fromPlan || 'Monthly Plan').trim();
    const fromAddress = String(body.fromAddress || '').trim();
    const fromLocality = String(body.fromLocality || '').trim();
    const fromStartDate = String(body.fromStartDate || '').trim();
    const fromEndDate = String(body.fromEndDate || '').trim();
    const fromRequestedMeals = Array.isArray(body.fromRequestedMeals)
      ? body.fromRequestedMeals
      : ['Breakfast', 'Lunch', 'Dinner'];

    const toName = String(body.toName || '').trim();
    const toMobile = normalizeMob(body.toMobile);
    const toPlan = String(body.toPlan || fromPlan).trim();
    const toRequestedMeals = normalizeRequestedMeals(
      Array.isArray(body.toRequestedMeals) && body.toRequestedMeals.length > 0
        ? body.toRequestedMeals
        : fromRequestedMeals
    );
    const toAddress = String(body.toAddress || fromAddress || '').trim();
    const toLocality = String(body.toLocality || fromLocality || '').trim();
    const toStartDate = String(body.toStartDate || fromStartDate || new Date().toISOString().slice(0, 10)).trim();
    const preserveRemainingDays = body.preserveRemainingDays !== false;
    const preservePauses = body.preservePauses !== false;
    const keepAssignedExec = body.keepAssignedExec !== false;
    const reason = String(body.reason || 'Subscription transferred at customer request').trim();
    const transferredBy = isAdmin
      ? String(body.transferredBy || 'Stuvvy Admin').trim()
      : `Customer (${fromName})`;

    if (!fromName || fromMobile.length !== 10) {
      return NextResponse.json(
        { success: false, error: 'Current subscriber name and 10-digit mobile number are required.' },
        { status: 400 }
      );
    }

    if (!toName || toMobile.length !== 10) {
      return NextResponse.json(
        { success: false, error: 'Recipient full name and valid 10-digit mobile number are required.' },
        { status: 400 }
      );
    }

    if (!toAddress) {
      return NextResponse.json(
        { success: false, error: 'Delivery address for the recipient is required.' },
        { status: 400 }
      );
    }

    if (toMobile === fromMobile && toName.toUpperCase() === fromName.toUpperCase()) {
      return NextResponse.json(
        { success: false, error: 'Recipient must be a different person or mobile number.' },
        { status: 400 }
      );
    }

    // Do not transfer an already cancelled subscription
    const cancelStore = await getMergedCancellationStore();
    const activeCancel = findActiveCancellationForCustomer(cancelStore.records, fromName, fromMobile);
    if (activeCancel) {
      return NextResponse.json(
        { success: false, error: 'Cancelled subscriptions cannot be transferred.' },
        { status: 400 }
      );
    }

    const startObj = parseDateFlexible(toStartDate);
    const dur = getPlanDurationDays(toPlan);
    const endObj = new Date(startObj.getFullYear(), startObj.getMonth(), startObj.getDate() + Math.max(0, dur - 1));
    const toEndIso = `${endObj.getFullYear()}-${String(endObj.getMonth() + 1).padStart(2, '0')}-${String(endObj.getDate()).padStart(2, '0')}`;
    const nowIso = new Date().toISOString();

    const fromKey = makeCustomerKey(fromName, fromMobile);
    const toKey = makeCustomerKey(toName, toMobile);

    const record: SubscriptionTransferRecord = {
      id: `TRF-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      status: 'active',
      fromCustomerKey: fromKey,
      fromName,
      fromMobile,
      fromPlan,
      fromRequestedMeals,
      fromAddress,
      fromLocality,
      fromStartDate,
      fromEndDate,
      toCustomerKey: toKey,
      toName,
      toMobile,
      toPlan,
      toRequestedMeals,
      toAddress,
      toLocality,
      toStartDate,
      toEndDate: toEndIso,
      effectiveDate: nowIso.slice(0, 10),
      preserveRemainingDays,
      preservePauses,
      keepAssignedExec,
      reason,
      transferredBy,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const store = await getSavedTransfersStore();
    store.transfers.unshift(record);
    await saveTransfersStore(store);
    invalidateCustomersCache();

    // Optional: copy active meal pause balances to recipient's mobile record
    if (preservePauses && fromMobile !== toMobile) {
      try {
        const pauseStore = await getSavedPauseStore();
        const prevState = pauseStore.customers[fromMobile];
        if (prevState) {
          pauseStore.customers[toMobile] = normalizeCustomerPauseState({
            ...prevState,
            customerId: toMobile,
            customerName: toName,
            customerMobile: toMobile,
            planName: toPlan,
            requestedMeals: toRequestedMeals,
            originalStartDate: toStartDate,
            updatedAt: nowIso,
          });
          await savePauseStore(pauseStore);
        }
      } catch {
        // non-fatal
      }
    }

    // Optional: preserve assigned Delivery Executive onto recipient's customerKey
    if (keepAssignedExec) {
      try {
        const execStore = await getSavedExecStore();
        const existingAssign = execStore.assignments[fromKey];
        if (existingAssign) {
          execStore.assignments[toKey] = {
            ...existingAssign,
            customerKey: toKey,
            customerName: toName,
            customerMobile: toMobile,
            area: toLocality || existingAssign.area,
            updatedAt: nowIso,
          };
          await saveExecStore(execStore);
        }
      } catch {
        // non-fatal
      }
    }

    invalidateCustomersCache();

    // Notify both the new recipient, previous subscriber, and Admin in background
    after(async () => {
      await Promise.allSettled([
        dispatchCustomerNotification({
          customerMobile: toMobile,
          customerName: toName,
          category: 'announcement',
          title: '🔄 Subscription Transferred to You',
          message: `${fromName} transferred their ${toPlan} (${toRequestedMeals.join(', ')}) plan to you. Open Meal Scheduler or Delivery Logs to manage your meals.`,
          actionUrl: '/#calendar-schedule',
          createdBy: 'admin',
        }),
        dispatchCustomerNotification({
          customerMobile: fromMobile,
          customerName: fromName,
          category: 'cancellation',
          title: '🔄 Subscription Transferred',
          message: `Your ${fromPlan} subscription has been transferred to ${toName} (+91 ${toMobile}).`,
          actionUrl: '/#subscription-logs',
          createdBy: 'admin',
        }),
        dispatchAdminNotification({
          category: 'subscription',
          priority: 'high',
          createdBy: transferredBy.toLowerCase().includes('admin') ? 'admin' : 'customer',
          title: `Subscription Transferred — ${fromName} → ${toName}`,
          message: `${fromName} (+91 ${fromMobile}) transferred ${fromPlan} to ${toName} (+91 ${toMobile}) for ${toPlan} (${toRequestedMeals.join(', ')}).`,
          dedupeKey: `trf-${record.id}`,
          metadata: {
            customerName: toName,
            customerMobile: toMobile,
            planName: toPlan,
            targetScreen: 'customer-plans',
          },
        }),
      ]);
    });

    return NextResponse.json({
      success: true,
      record,
      message: `Subscription transferred from ${fromName} to ${toName} (${toPlan} • ${toRequestedMeals.join(', ')})!`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to transfer subscription' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    if (!isAdminAuthorized(request, body?.adminPin)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Valid Admin PIN required' },
        { status: 401 }
      );
    }

    const id = String(body?.id || '').trim();
    if (!id) {
      return NextResponse.json({ success: false, error: 'Transfer id is required' }, { status: 400 });
    }

    const store = await getSavedTransfersStore();
    const target = store.transfers.find((t) => t.id === id);
    if (!target) {
      return NextResponse.json({ success: false, error: 'Transfer record not found' }, { status: 404 });
    }

    target.status = 'reverted';
    target.updatedAt = new Date().toISOString();
    await saveTransfersStore(store);
    invalidateCustomersCache();

    return NextResponse.json({
      success: true,
      message: `Transfer ${id} reverted cleanly.`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to revert transfer' },
      { status: 500 }
    );
  }
}
