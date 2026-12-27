import { NextRequest, NextResponse } from 'next/server';
import {
  getRegistrationStatusStore,
  findRegistrationOverrideForCustomer,
  upsertRegistrationStatus,
  recordGatewayPaymentEvent,
} from '@/lib/registrationStatusStorage';
import { fetchCustomersFromSource, invalidateCustomersCache } from '@/lib/customerSheets';
import { normalizeMobile } from '@/lib/pauseStorage';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import { dispatchAdminNotification, getCurrentIstDateTimeStrings } from '@/lib/adminNotificationStorage';
import { evaluateOperationalEligibility } from '@/utils/operationalEligibility';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import { getDeletedCustomersStore, getDeletedCustomerRecord } from '@/lib/deletedCustomersStorage';
import { getCustomerReceiptsByMobile } from '@/lib/paymentReceiptStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const mobile = normalizeMobile(searchParams.get('mobile') || '');
    const name = String(searchParams.get('name') || '').trim();
    const orderId = String(searchParams.get('orderId') || '').trim();

    if (!mobile || mobile.length < 10) {
      return NextResponse.json(
        { success: false, error: 'Valid 10-digit mobile is required' },
        { status: 400 }
      );
    }

    const [regStore, customerData, cancelStore, deletedStore, issuedReceipts] = await Promise.all([
      getRegistrationStatusStore(),
      fetchCustomersFromSource({ forceFresh: false }),
      getMergedCancellationStore(),
      getDeletedCustomersStore(),
      getCustomerReceiptsByMobile(mobile, name).catch(() => []),
    ]);

    const override = findRegistrationOverrideForCustomer(regStore.records, name, mobile);
    const matchingSheetRow = (customerData.allSubmissions || customerData.customers || []).find(
      (r) =>
        normalizeMobile(r.mobileNo || '') === mobile &&
        (!name || areCustomerNamesMatching(r.name, name))
    );

    // Respect Customer/Admin profile deletion unless a newer registration override occurred afterward
    const delRec = getDeletedCustomerRecord(
      deletedStore.deleted,
      override?.customerName || matchingSheetRow?.name || name,
      mobile
    );
    if (delRec) {
      const overTs = override ? Date.parse(override.updatedAt || override.createdAt || '') || 0 : 0;
      const delTs = Date.parse(delRec.deletedAt || '') || 0;
      if (overTs <= delTs) {
        return NextResponse.json({
          success: true,
          found: false,
          paymentState: 'none',
          subscriptionState: 'none',
          isApproved: false,
          deleted: true,
        });
      }
    }

    const hasVerifiedActiveReceipt = issuedReceipts.some(
      (r) =>
        r.receipt.totalPaid > 0 &&
        r.receipt.subscriptionStatus !== 'cancelled' &&
        (!orderId ||
          !r.receipt.paymentReference ||
          r.receipt.paymentReference.toUpperCase() === orderId.toUpperCase())
    );

    if (!override && !matchingSheetRow) {
      return NextResponse.json({
        success: true,
        found: false,
        paymentState: 'none',
        subscriptionState: 'none',
        isApproved: false,
      });
    }

    const cancelRec = findActiveCancellationForCustomer(
      cancelStore.records,
      override?.customerName || matchingSheetRow?.name || name,
      mobile
    );
    const isCancelledRecord = Boolean(cancelRec && cancelRec.status === 'cancelled');

    const sanitizeOverrideRemarks = (rec: typeof override) =>
      rec
        ? {
            ...rec,
            adminRemarks:
              rec.subscriptionState !== 'rejected' &&
              rec.paymentState === 'payment_verification_pending' &&
              /rejected by admin/i.test(String(rec.adminRemarks || ''))
                ? undefined
                : rec.adminRemarks,
          }
        : rec;

    if (matchingSheetRow) {
      const elig = evaluateOperationalEligibility({
        row: matchingSheetRow,
        targetDateIso: getCurrentIstDateTimeStrings().dateIst,
        isCancelledRecord,
        override,
      });
      const effectivePayState =
        hasVerifiedActiveReceipt &&
        elig.paymentState !== 'payment_failed' &&
        elig.subscriptionState !== 'rejected' &&
        !isCancelledRecord
          ? 'payment_verified'
          : elig.paymentState;
      const isApproved =
        effectivePayState === 'payment_verified' &&
        elig.subscriptionState !== 'rejected' &&
        elig.subscriptionState !== 'cancelled' &&
        !isCancelledRecord;

      return NextResponse.json(
        {
          success: true,
          found: true,
          paymentState: effectivePayState,
          subscriptionState: elig.subscriptionState,
          isApproved,
          orderId: override?.paymentReference || orderId || undefined,
          record: sanitizeOverrideRemarks(override) || {
            customerName: matchingSheetRow.name,
            customerMobile: mobile,
            planName: matchingSheetRow.plan,
            requestedMeals: matchingSheetRow.requestedMeals,
            startDate: matchingSheetRow.startDate,
            paymentAmount: matchingSheetRow.paymentAmount,
            paymentState: elig.paymentState,
            subscriptionState: elig.subscriptionState,
          },
        },
        { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
      );
    }

    const effectiveOverridePayState =
      hasVerifiedActiveReceipt &&
      override?.paymentState !== 'payment_failed' &&
      override?.subscriptionState !== 'rejected' &&
      !isCancelledRecord
        ? 'payment_verified'
        : override?.paymentState || 'payment_pending';

    const isApproved =
      effectiveOverridePayState === 'payment_verified' &&
      override?.subscriptionState !== 'rejected' &&
      override?.subscriptionState !== 'cancelled' &&
      !isCancelledRecord;

    const cleanRecord = sanitizeOverrideRemarks(override);

    return NextResponse.json(
      {
        success: true,
        found: true,
        paymentState: effectiveOverridePayState,
        subscriptionState: isCancelledRecord ? 'cancelled' : override?.subscriptionState || 'inactive',
        isApproved,
        orderId: override?.paymentReference || orderId || undefined,
        record: cleanRecord,
      },
      { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to check registration status' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action } = body || {};

    if (action === 'customer_cancel_subscription') {
      const customerName = String(body.customerName || 'Customer').trim();
      const customerMobile = normalizeMobile(body.customerMobile || '');
      const planName = String(body.planName || 'Monthly Plan').trim();
      const orderId = String(body.orderId || '').trim();
      const reason = String(body.reason || 'Customer cancelled pending subscription checkout').trim();

      if (!customerMobile || customerMobile.length < 10) {
        return NextResponse.json(
          { success: false, error: 'Valid 10-digit customer mobile is required' },
          { status: 400 }
        );
      }

      const record = await upsertRegistrationStatus({
        customerName,
        customerMobile,
        planName,
        paymentState: 'payment_failed',
        subscriptionState: 'rejected',
        paymentReference: orderId || undefined,
        receiptNote: reason,
        adminRemarks: 'Cancelled by customer prior to Admin verification',
        source: 'checkout',
      });

      await recordGatewayPaymentEvent({
        orderId: orderId || record.id,
        customerName,
        customerMobile,
        planName,
        amount: String(record.paymentAmount || body.paymentAmount || '0'),
        paymentMethod: record.paymentMethod || 'UPI QR',
        upiVpa: record.upiVpa || 'dustinty1126@okhdfcbank',
        utrReference: orderId || record.paymentReference,
        stage: 'payment_failed',
        note: reason,
      }).catch(() => {});

      invalidateCustomersCache();
      await dispatchAdminNotification({
        category: 'subscription',
        priority: 'normal',
        createdBy: 'customer',
        title: `Pending Checkout Cancelled by Customer: ${customerName}`,
        message: `${customerName} (+91 ${customerMobile}) cancelled their pending ${planName} subscription request.`,
        dedupeKey: `cust-cancel-pend-${customerMobile}-${orderId}`,
        metadata: {
          customerName,
          customerMobile,
          planName,
          targetScreen: 'pending-registrations',
        },
      }).catch(() => {});

      return NextResponse.json({
        success: true,
        record,
        message: 'Subscription request cancelled cleanly.',
      });
    }

    return NextResponse.json({ success: false, error: 'Unsupported status action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Status update failed' },
      { status: 500 }
    );
  }
}
