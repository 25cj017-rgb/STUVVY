import { NextResponse } from 'next/server';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import {
  getSavedLogs,
  saveLogs,
  findLatestDeliveryLogForCustomer,
  upsertDeliveryLogRecord,
  DeliveryLogItem,
} from '@/lib/deliveryStorage';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import { getDeletedCustomersStore, isCustomerDeleted } from '@/lib/deletedCustomersStorage';
import { buildDeliveryStatusNotification, dispatchCustomerNotification } from '@/lib/notificationStorage';
import { dispatchAdminNotification, dispatchExecutiveNotification } from '@/lib/adminNotificationStorage';
import { getSavedExecStore, resolveAssignedExecutiveForDelivery } from '@/lib/deliveryExecutiveStorage';
import { makeCustomerKey } from '@/utils/customerMatching';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export type { DeliveryLogItem };

// GET: Fetch logs, optional ?date=YYYY-MM-DD, ?mobile=..., ?name=... filter
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const filterDate = searchParams.get('date');
  const filterMobile = searchParams.get('mobile');
  const filterName = searchParams.get('name');

  const [savedLogs, deletedStore] = await Promise.all([
    getSavedLogs(),
    getDeletedCustomersStore(),
  ]);

  let logs = savedLogs.filter(
    (l) => !isCustomerDeleted(deletedStore.deleted, l.customerName, l.customerMobile)
  );

  if (filterDate) {
    logs = logs.filter((l) => l.date === filterDate);
  }
  if (filterMobile) {
    const cleanFilter = filterMobile.replace(/\D/g, '').slice(-10);
    logs = logs.filter((l) => (l.customerMobile || '').replace(/\D/g, '').slice(-10) === cleanFilter);
  }
  if (filterName) {
    logs = logs.filter((l) => areCustomerNamesMatching(l.customerName, filterName));
  }

  // Sort by updatedAt descending
  logs.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return NextResponse.json(
    {
      success: true,
      count: logs.length,
      logs,
    },
    {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      },
    }
  );
}

// POST: Create or update a delivery log status (changeable & persistent)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      id,
      date,
      customerName,
      customerMobile,
      planName,
      deliveryAddress,
      locality,
      mealSession = 'Lunch',
      status,
      deliveredAt,
      recipientNote,
      issueReason,
      markedBy = 'admin',
    } = body;

    if (!customerMobile || !status) {
      return NextResponse.json(
        { success: false, error: 'customerMobile and status are required' },
        { status: 400 }
      );
    }

    const logDate = date || new Date().toISOString().split('T')[0];
    const normMobile = customerMobile.replace(/\D/g, '').slice(-10);

    // Prevent cancelled subscriptions from being dispatched or re-processed
    const cancellationStore = await getMergedCancellationStore();
    const activeCancellation = findActiveCancellationForCustomer(
      cancellationStore.records,
      customerName,
      normMobile
    );
    if (activeCancellation) {
      return NextResponse.json(
        {
          success: false,
          error: 'Subscription is CANCELLED and cannot be dispatched or modified.',
        },
        { status: 400 }
      );
    }
    const cleanNameSlug = (customerName || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const logId = id || `LOG-${logDate}-${cleanNameSlug}-${normMobile}-${String(mealSession).toLowerCase()}`;

    const logs = await getSavedLogs();
    const existingRecord = findLatestDeliveryLogForCustomer(logs, {
      date: logDate,
      mobile: normMobile,
      name: customerName,
      mealSession,
      deliveryId: id,
    });

    // Exact real-time in Indian Standard Time (Asia/Kolkata) as guaranteed fallback
    const istNowStr = new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    }).format(new Date()).toUpperCase();
    const timestampIso = new Date().toISOString();

    const resolvedDeliveredAt =
      status === 'delivered'
        ? (deliveredAt && String(deliveredAt).trim() ? String(deliveredAt).trim() : istNowStr)
        : undefined;

    const updatedRecord: DeliveryLogItem = {
      id: existingRecord?.id || logId,
      date: logDate,
      customerName: customerName || existingRecord?.customerName || 'Subscriber',
      customerMobile: normMobile,
      planName: planName || existingRecord?.planName || 'Monthly',
      deliveryAddress: deliveryAddress || existingRecord?.deliveryAddress || '',
      locality: locality || existingRecord?.locality || '',
      mealSession,
      status,
      deliveredAt: resolvedDeliveredAt,
      recipientNote:
        status === 'delivered'
          ? (recipientNote || existingRecord?.recipientNote || 'Food received in good condition')
          : undefined,
      issueReason:
        status === 'not_received'
          ? (issueReason || 'Customer reported order not received')
          : status === 'paused'
          ? (issueReason || 'Order paused or canceled')
          : undefined,
      markedBy,
      updatedAt: timestampIso,
    };

    const nextLogs = upsertDeliveryLogRecord(logs, updatedRecord);
    await saveLogs(nextLogs);

    if (markedBy === 'admin') {
      try {
        const execStore = await getSavedExecStore();
        const custKey = makeCustomerKey(updatedRecord.customerName, normMobile);
        const resolved = resolveAssignedExecutiveForDelivery(execStore, custKey, logDate, mealSession);
        if (resolved.executive) {
          await dispatchExecutiveNotification({
            executiveId: resolved.executive.id,
            category: 'instruction',
            priority: status === 'not_received' ? 'high' : 'normal',
            title: `Admin Updated ${mealSession} — ${updatedRecord.customerName}`,
            message: `Admin marked ${updatedRecord.customerName} (${mealSession} on ${logDate}) as ${status.replace(/_/g, ' ').toUpperCase()}${resolvedDeliveredAt ? ` at ${resolvedDeliveredAt}` : ''}.`,
            date: logDate,
            mealSession: mealSession as 'Breakfast' | 'Lunch' | 'Dinner',
            customerName: updatedRecord.customerName,
            dedupeKey: `adm-upd-${logDate}-${normMobile}-${mealSession}-${status}-${resolvedDeliveredAt || ''}`,
          }).catch(() => {});
        }
      } catch {}
    }

    const notifInput = buildDeliveryStatusNotification({
      customerMobile: normMobile,
      customerName: updatedRecord.customerName,
      mealSession: updatedRecord.mealSession,
      status,
      date: logDate,
      actorName: markedBy === 'driver' ? 'Delivery Executive' : 'Stuvvy Kitchen',
      createdBy: markedBy === 'driver' ? 'driver' : 'admin',
      deliveredAt: resolvedDeliveredAt,
      issueReason,
    });
    let notificationDispatched = false;
    if (notifInput) {
      const sent = await dispatchCustomerNotification(notifInput).catch(() => null);
      notificationDispatched = Boolean(sent);
    }

    if (status === 'delivered' || status === 'not_received') {
      await dispatchAdminNotification({
        category: 'delivery',
        priority: status === 'not_received' ? 'urgent' : 'normal',
        createdBy: markedBy === 'driver' ? 'driver' : 'admin',
        title:
          status === 'not_received'
            ? `Delivery Failed — ${updatedRecord.customerName} (${mealSession})`
            : `Delivery Completed — ${updatedRecord.customerName} (${mealSession})`,
        message:
          status === 'not_received'
            ? `${updatedRecord.customerName} (${mealSession} on ${logDate}) marked NOT DELIVERED. Reason: ${updatedRecord.issueReason || 'Reported failed'}.`
            : `${updatedRecord.customerName} (${mealSession} on ${logDate}) delivered at ${resolvedDeliveredAt || 'now'}.`,
        dedupeKey: `dlog-${logDate}-${normMobile}-${mealSession}-${status}`,
        metadata: {
          customerName: updatedRecord.customerName,
          customerMobile: normMobile,
          targetScreen: 'dispatches',
          targetDate: logDate,
        },
      }).catch(() => {});
    }

    // Optional automatic Google Sheets / Excel Web App sync
    const webhookUrl = process.env.GOOGLE_DELIVERY_WEBHOOK_URL;
    if (webhookUrl) {
      fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedRecord),
      }).catch((err) => console.warn('Google Delivery Webhook sync warning:', err));
    }

    return NextResponse.json({
      success: true,
      message: `Delivery log updated to ${status}`,
      log: updatedRecord,
      notificationDispatched,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to update delivery log' },
      { status: 500 }
    );
  }
}
