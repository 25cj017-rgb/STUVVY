import { NextResponse, after } from 'next/server';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import {
  getSavedLogs,
  mutateDeliveryLogs,
  findLatestDeliveryLogForCustomer,
  upsertDeliveryLogRecord,
  deduplicateDeliveryLogs,
  DeliveryLogItem,
} from '@/lib/deliveryStorage';
import { getTodayIstIso } from '@/utils/deliveryTimePrompt';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import { getDeletedCustomersStore, isCustomerDeleted } from '@/lib/deletedCustomersStorage';
import {
  buildDeliveryStatusNotification,
  dispatchBulkCustomerNotifications,
  DispatchNotificationInput,
} from '@/lib/notificationStorage';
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
    getSavedLogs({ forceFresh: true }),
    getDeletedCustomersStore(),
  ]);

  let logs = deduplicateDeliveryLogs(savedLogs).filter(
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

// POST: Create or update single or batch delivery log status (atomic mutex + background notifications via after())
export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Delete a manually added dispatch row
    if (body?.action === 'delete_manual' && body?.id) {
      const targetId = String(body.id).trim();
      const removed = await mutateDeliveryLogs((currentLogs) => {
        const nextLogs = currentLogs.filter((l) => l.id !== targetId);
        return { nextLogs, result: currentLogs.length - nextLogs.length };
      });
      return NextResponse.json({ success: true, removedCount: removed });
    }

    const rawUpdates: any[] = Array.isArray(body?.updates) ? body.updates : [body];

    if (rawUpdates.length === 0) {
      return NextResponse.json(
        { success: false, error: 'At least one delivery update is required' },
        { status: 400 }
      );
    }

    for (const item of rawUpdates) {
      if ((!item?.customerMobile && !item?.isManualEntry) || !item?.status) {
        return NextResponse.json(
          { success: false, error: 'customerMobile and status are required' },
          { status: 400 }
        );
      }
      if (item?.isManualEntry && !String(item?.customerName || '').trim()) {
        return NextResponse.json(
          { success: false, error: 'customerName is required for manual delivery entries' },
          { status: 400 }
        );
      }
    }

    // Read cancellations once before entering mutation mutex (uses single-flight Gist cache)
    const cancellationStore = await getMergedCancellationStore();

    const rejectedCancelled: string[] = [];
    const eligibleUpdates: any[] = [];
    for (const item of rawUpdates) {
      const normMobile = String(item.customerMobile || '').replace(/\D/g, '').slice(-10) || '0000000000';
      if (!item?.isManualEntry) {
        const activeCancellation = findActiveCancellationForCustomer(
          cancellationStore.records,
          item.customerName,
          normMobile
        );
        if (activeCancellation) {
          rejectedCancelled.push(item.customerName || normMobile);
          continue;
        }
      }
      eligibleUpdates.push({ ...item, normMobile });
    }

    if (eligibleUpdates.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Subscription is CANCELLED and cannot be dispatched or modified.',
        },
        { status: 400 }
      );
    }

    const istNowStr = new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    })
      .format(new Date())
      .toUpperCase();
    const timestampIso = new Date().toISOString();

    const updatedRecords = await mutateDeliveryLogs((currentLogs) => {
      let workingLogs = [...currentLogs];
      const results: DeliveryLogItem[] = [];

      for (const item of eligibleUpdates) {
        const {
          id,
          planKey,
          date,
          customerName,
          normMobile,
          planName,
          deliveryAddress,
          locality,
          mealSession = 'Lunch',
          mealQuantity,
          isManualEntry,
          manualRecipientType,
          manualOrderAmount,
          status,
          deliveredAt,
          recipientNote,
          issueReason,
          markedBy = 'admin',
        } = item;

        const logDate = date || getTodayIstIso();
        const cleanNameSlug = (customerName || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        const logId = id || `LOG-${logDate}-${cleanNameSlug}-${normMobile}-${String(mealSession).toLowerCase()}`;

        const existingRecord = findLatestDeliveryLogForCustomer(workingLogs, {
          date: logDate,
          mobile: normMobile,
          name: customerName,
          mealSession,
          deliveryId: id,
          planKey,
        });

        const resolvedQty = Math.max(
          1,
          Math.min(999, Number(mealQuantity ?? existingRecord?.mealQuantity ?? 1) || 1)
        );
        const resolvedManual = Boolean(isManualEntry ?? existingRecord?.isManualEntry);
        const resolvedRecType = manualRecipientType || existingRecord?.manualRecipientType;
        const resolvedAmount =
          manualOrderAmount !== undefined
            ? Math.max(0, Number(manualOrderAmount) || 0)
            : existingRecord?.manualOrderAmount;

        const resolvedDeliveredAt =
          status === 'delivered'
            ? deliveredAt && String(deliveredAt).trim()
              ? String(deliveredAt).trim()
              : istNowStr
            : undefined;

        const updatedRecord: DeliveryLogItem = {
          id: existingRecord?.id || logId,
          planKey: planKey || existingRecord?.planKey,
          date: logDate,
          customerName: customerName || existingRecord?.customerName || 'Subscriber',
          customerMobile: normMobile,
          planName: planName || existingRecord?.planName || 'Monthly',
          deliveryAddress: deliveryAddress || existingRecord?.deliveryAddress || '',
          locality: locality || existingRecord?.locality || '',
          mealSession,
          ...(resolvedQty > 1 ? { mealQuantity: resolvedQty } : existingRecord?.mealQuantity ? { mealQuantity: resolvedQty } : {}),
          ...(resolvedManual ? { isManualEntry: true } : {}),
          ...(resolvedRecType ? { manualRecipientType: resolvedRecType } : {}),
          ...(resolvedAmount !== undefined && resolvedAmount > 0 ? { manualOrderAmount: resolvedAmount } : {}),
          status,
          deliveredAt: resolvedDeliveredAt,
          recipientNote:
            status === 'delivered'
              ? recipientNote || existingRecord?.recipientNote || 'Food received in good condition'
              : undefined,
          issueReason:
            status === 'not_received'
              ? issueReason || 'Customer reported order not received'
              : status === 'paused'
              ? issueReason || 'Order paused or canceled'
              : undefined,
          markedBy,
          updatedAt: timestampIso,
        };

        workingLogs = upsertDeliveryLogRecord(workingLogs, updatedRecord);
        results.push(updatedRecord);
      }

      return { nextLogs: workingLogs, result: results };
    });

    // Dispatch all customer/executive/admin notifications + webhooks in the background via Next.js after()
    // so status button taps complete immediately without waiting on 3-4 extra Gist reads/writes.
    const customerNotifs: DispatchNotificationInput[] = [];
    for (const updatedRecord of updatedRecords) {
      if (!updatedRecord.customerMobile || updatedRecord.customerMobile === '0000000000') continue;
      const notifInput = buildDeliveryStatusNotification({
        customerMobile: updatedRecord.customerMobile,
        customerName: updatedRecord.customerName,
        mealSession: updatedRecord.mealSession,
        status: updatedRecord.status,
        date: updatedRecord.date,
        actorName: updatedRecord.markedBy === 'driver' ? 'Delivery Executive' : 'Stuvvy Kitchen',
        createdBy: updatedRecord.markedBy === 'driver' ? 'driver' : 'admin',
        deliveredAt: updatedRecord.deliveredAt,
        issueReason: updatedRecord.issueReason,
      });
      if (notifInput) customerNotifs.push(notifInput);
    }

    after(async () => {
      try {
        const tasks: Array<Promise<unknown>> = [];

        const adminUpdates = updatedRecords.filter((r) => r.markedBy === 'admin');
        if (adminUpdates.length > 0) {
          tasks.push(
            (async () => {
              const execStore = await getSavedExecStore();
              for (const updatedRecord of adminUpdates) {
                const custKey = makeCustomerKey(updatedRecord.customerName, updatedRecord.customerMobile);
                const resolved = resolveAssignedExecutiveForDelivery(
                  execStore,
                  custKey,
                  updatedRecord.date,
                  updatedRecord.mealSession
                );
                if (resolved.executive) {
                  await dispatchExecutiveNotification({
                    executiveId: resolved.executive.id,
                    category: 'instruction',
                    priority: updatedRecord.status === 'not_received' ? 'high' : 'normal',
                    title: `Admin Updated ${updatedRecord.mealSession} — ${updatedRecord.customerName}`,
                    message: `Admin marked ${updatedRecord.customerName} (${updatedRecord.mealSession} on ${updatedRecord.date}) as ${updatedRecord.status.replace(/_/g, ' ').toUpperCase()}${updatedRecord.deliveredAt ? ` at ${updatedRecord.deliveredAt}` : ''}.`,
                    date: updatedRecord.date,
                    mealSession: updatedRecord.mealSession,
                    customerName: updatedRecord.customerName,
                    dedupeKey: `adm-upd-${updatedRecord.date}-${updatedRecord.customerMobile}-${updatedRecord.mealSession}-${updatedRecord.status}-${updatedRecord.deliveredAt || ''}`,
                  }).catch(() => {});
                }
              }
            })()
          );
        }

        if (customerNotifs.length > 0) {
          tasks.push(dispatchBulkCustomerNotifications(customerNotifs).catch(() => {}));
        }

        for (const updatedRecord of updatedRecords) {
          if (updatedRecord.status === 'delivered' || updatedRecord.status === 'not_received') {
            tasks.push(
              dispatchAdminNotification({
                category: 'delivery',
                priority: updatedRecord.status === 'not_received' ? 'urgent' : 'normal',
                createdBy: updatedRecord.markedBy === 'driver' ? 'driver' : 'admin',
                title:
                  updatedRecord.status === 'not_received'
                    ? `Delivery Failed — ${updatedRecord.customerName} (${updatedRecord.mealSession})`
                    : `Delivery Completed — ${updatedRecord.customerName} (${updatedRecord.mealSession})`,
                message:
                  updatedRecord.status === 'not_received'
                    ? `${updatedRecord.customerName} (${updatedRecord.mealSession} on ${updatedRecord.date}) marked NOT DELIVERED. Reason: ${updatedRecord.issueReason || 'Reported failed'}.`
                    : `${updatedRecord.customerName} (${updatedRecord.mealSession} on ${updatedRecord.date}) delivered at ${updatedRecord.deliveredAt || 'now'}.`,
                dedupeKey: `dlog-${updatedRecord.date}-${updatedRecord.customerMobile}-${updatedRecord.mealSession}-${updatedRecord.status}`,
                metadata: {
                  customerName: updatedRecord.customerName,
                  customerMobile: updatedRecord.customerMobile,
                  targetScreen: 'dispatches',
                  targetDate: updatedRecord.date,
                },
              }).catch(() => {})
            );
          }
        }

        const webhookUrl = process.env.GOOGLE_DELIVERY_WEBHOOK_URL;
        if (webhookUrl) {
          for (const updatedRecord of updatedRecords) {
            tasks.push(
              fetch(webhookUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedRecord),
              }).catch(() => {})
            );
          }
        }

        await Promise.allSettled(tasks);
      } catch (bgErr) {
        console.warn('Background delivery-log side effect warning:', bgErr);
      }
    });

    return NextResponse.json({
      success: true,
      message:
        updatedRecords.length === 1
          ? `Delivery log updated to ${updatedRecords[0].status}`
          : `Updated ${updatedRecords.length} delivery logs`,
      log: updatedRecords[0],
      logs: updatedRecords,
      notificationDispatched: customerNotifs.length > 0,
      rejectedCancelled,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to update delivery log' },
      { status: 500 }
    );
  }
}
