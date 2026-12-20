import { NextResponse } from 'next/server';
import {
  getMergedCancellationStore,
  findActiveCancellationForCustomer,
  recordSubscriptionCancellation,
  reactivateCancelledSubscription,
  normalizeMobile,
} from '@/lib/cancellationStorage';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import { dispatchCustomerNotification } from '@/lib/notificationStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mobile = searchParams.get('mobile');
    const name = searchParams.get('name') || '';
    const isAdmin = searchParams.get('admin') === 'true';

    const store = await getMergedCancellationStore();

    if (mobile && !isAdmin) {
      const cleanMob = normalizeMobile(mobile);
      const activeRecord = findActiveCancellationForCustomer(store.records, name, cleanMob);
      const matchingEvents = (store.events || []).filter(
        (e) =>
          e.customerMobile === cleanMob &&
          (!name || areCustomerNamesMatching(e.customerName, name))
      );

      return NextResponse.json(
        {
          success: true,
          mobile: cleanMob,
          isCancelled: Boolean(activeRecord && activeRecord.status === 'cancelled'),
          cancellationRecord: activeRecord,
          events: matchingEvents,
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

    const recordsList = Object.values(store.records || {});
    const cancelledRecords = recordsList.filter((r) => r.status === 'cancelled');

    const stats = {
      totalCancelled: cancelledRecords.length,
      customerInitiated: cancelledRecords.filter((r) => r.performedBy === 'customer').length,
      adminInitiated: cancelledRecords.filter((r) => r.performedBy === 'admin').length,
      sheetImported: cancelledRecords.filter((r) => r.performedBy === 'sheet').length,
      nonRefundableCount: cancelledRecords.filter((r) => r.hasCrossedFiveDays).length,
      totalEvents: (store.events || []).length,
    };

    return NextResponse.json(
      {
        success: true,
        stats,
        records: store.records || {},
        events: store.events || [],
      },
      {
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  } catch (error: any) {
    console.error('Error fetching subscription cancellations:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch cancellations' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      customerName,
      customerMobile,
      planName = 'Monthly Plan',
      startDate = '',
      endDate,
      paidAmount,
      hasInsulatedLunchBox,
      lunchBoxDeposit,
      performedBy = 'customer',
      performerName,
      acknowledgedNonRefundable,
      reason,
    } = body;

    if (!customerMobile || !customerName) {
      return NextResponse.json(
        { success: false, error: 'Customer name and mobile number are required.' },
        { status: 400 }
      );
    }

    if (!acknowledgedNonRefundable) {
      return NextResponse.json(
        {
          success: false,
          error: 'Please check the confirmation box acknowledging the non-refundable policy before submitting.',
        },
        { status: 400 }
      );
    }

    const actor = performedBy === 'admin' ? 'admin' : 'customer';
    const actorName =
      performerName || (actor === 'admin' ? 'Stuvvy Admin' : `Customer (${customerName})`);

    const result = await recordSubscriptionCancellation({
      customerName,
      customerMobile,
      planName,
      startDate,
      endDate,
      paidAmount,
      hasInsulatedLunchBox,
      lunchBoxDeposit,
      performedBy: actor,
      performerName: actorName,
      acknowledgedNonRefundable: true,
      reason,
    });

    await dispatchCustomerNotification({
      customerMobile,
      customerName,
      category: 'cancellation',
      title: 'Subscription Cancellation Recorded',
      message: `Your ${planName} subscription is marked CANCELLED. Eligible tiffin deposit refund: ₹${(result.record.refundableAmount ?? 0).toLocaleString('en-IN')}.`,
      actionUrl: '/#subscription-logs',
      createdBy: actor === 'admin' ? 'admin' : 'system',
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      record: result.record,
      event: result.event,
      records: result.store.records,
      events: result.store.events,
      message: `Subscription cancelled for ${customerName}. Refund Eligible: ₹${(result.record.refundableAmount ?? 0).toLocaleString('en-IN')}.`,
    });
  } catch (error: any) {
    console.error('Error cancelling subscription:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to cancel subscription' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const { customerName, customerMobile, planName, startDate, paidAmount, adminName, reason } = body;

    if (!customerMobile || !customerName) {
      return NextResponse.json(
        { success: false, error: 'Customer name and mobile number are required.' },
        { status: 400 }
      );
    }

    const result = await reactivateCancelledSubscription({
      customerName,
      customerMobile,
      planName,
      startDate,
      paidAmount,
      adminName,
      reason,
    });

    await dispatchCustomerNotification({
      customerMobile,
      customerName,
      category: 'cancellation',
      title: '🎉 Subscription Reactivated',
      message: `Your ${planName || 'Stuvvy'} meal subscription has been reactivated by Admin.`,
      actionUrl: '/#subscription-logs',
      createdBy: 'admin',
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      record: result.record,
      event: result.event,
      records: result.store.records,
      events: result.store.events,
      message: `Subscription reactivated for ${customerName}.`,
    });
  } catch (error: any) {
    console.error('Error reactivating subscription:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to reactivate subscription' },
      { status: 500 }
    );
  }
}
