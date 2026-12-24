import { NextRequest, NextResponse, after } from 'next/server';
import { fetchCustomersFromSource, invalidateCustomersCache } from '@/lib/customerSheets';
import {
  getRegistrationStatusStore,
  upsertRegistrationStatus,
} from '@/lib/registrationStatusStorage';
import {
  evaluateOperationalEligibility,
  RegistrationStatusOverride,
} from '@/utils/operationalEligibility';
import { getSavedPauseStore, normalizeMobile } from '@/lib/pauseStorage';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import { getDeletedCustomersStore, isCustomerDeleted } from '@/lib/deletedCustomersStorage';
import { dispatchAdminNotification, getCurrentIstDateTimeStrings } from '@/lib/adminNotificationStorage';
import { dispatchCustomerNotification } from '@/lib/notificationStorage';
import { areCustomerNamesMatching, makeCustomerKey } from '@/utils/customerMatching';
import {
  attachReferralRecord,
  redeemApprovedReferralCredit,
} from '@/lib/referralStorage';
import {
  isMonthlyReferralEligiblePlan,
  resolveReferrerByStuvvyId,
} from '@/utils/referralEngine';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function isAdminAuthorized(request: NextRequest): boolean {
  const pin = request.headers.get('x-admin-pin') || '';
  return pin.trim() === '8825';
}

export async function GET(request: NextRequest) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const targetDate = searchParams.get('date') || getCurrentIstDateTimeStrings().dateIst;

    const [customerData, regStore, pauseStore, cancelStore, deletedStore] = await Promise.all([
      fetchCustomersFromSource(),
      getRegistrationStatusStore(),
      getSavedPauseStore(),
      getMergedCancellationStore(),
      getDeletedCustomersStore(),
    ]);

    const rows = (customerData.allSubmissions || customerData.customers || []).filter(
      (c) => !isCustomerDeleted(deletedStore.deleted, c.name, c.mobileNo)
    );

    const pendingItems: Array<{
      customerKey: string;
      name: string;
      mobile: string;
      email?: string;
      address?: string;
      locality?: string;
      plan: string;
      requestedMeals: string[];
      registrationDate: string;
      startDate: string;
      paymentAmount: string;
      rawPaymentStatus: string;
      rawOrderStatus: string;
      paymentState: string;
      subscriptionState: string;
      registrationSubmitted: boolean;
      paymentReference?: string;
      receiptNote?: string;
      adminRemarks?: string;
      hasInsulatedLunchBox?: boolean;
      lunchBoxDeposit?: number;
    }> = [];

    const seenKeys = new Set<string>();
    let verifiedActiveCount = 0;
    let rejectedCount = 0;

    for (const row of rows) {
      const cleanMob = normalizeMobile(row.mobileNo || '');
      if (!cleanMob) continue;
      const key = makeCustomerKey(row.name, cleanMob);
      const override =
        regStore.records[key] ||
        Object.values(regStore.records).find(
          (r) => r.customerMobile === cleanMob && areCustomerNamesMatching(r.customerName, row.name)
        ) ||
        null;

      const cancelRec = findActiveCancellationForCustomer(cancelStore.records, row.name, cleanMob);
      const elig = evaluateOperationalEligibility({
        row,
        targetDateIso: targetDate,
        pauseState: pauseStore.customers[cleanMob],
        isCancelledRecord: Boolean(cancelRec && cancelRec.status === 'cancelled'),
        override,
      });

      if (elig.isOperationallyEligible) {
        verifiedActiveCount++;
      }
      if (elig.subscriptionState === 'rejected') {
        rejectedCount++;
      }

      if (elig.isPendingQueueItem || elig.subscriptionState === 'rejected') {
        const dedupeKey = `${key}__${(row.plan || '').toLowerCase()}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);

        pendingItems.push({
          customerKey: key,
          name: row.name,
          mobile: cleanMob,
          email: row.email || override?.email,
          address: row.address || override?.address,
          locality: row.locality || override?.locality,
          plan: row.plan || override?.planName || 'Monthly Plan',
          requestedMeals: row.requestedMeals || override?.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
          registrationDate: row.purchaseDate || override?.purchaseDate || row.startDate || targetDate,
          startDate: row.startDate || override?.startDate || targetDate,
          paymentAmount: row.paymentAmount || override?.paymentAmount || '0',
          rawPaymentStatus: row.paymentStatus || 'PENDING',
          rawOrderStatus: row.orderStatus || 'Registration Submitted',
          paymentState: elig.paymentState,
          subscriptionState: elig.subscriptionState,
          registrationSubmitted: elig.registrationSubmitted,
          paymentReference: override?.paymentReference,
          receiptNote: override?.receiptNote,
          adminRemarks: override?.adminRemarks,
          hasInsulatedLunchBox: row.hasInsulatedLunchBox || override?.hasInsulatedLunchBox,
          lunchBoxDeposit: row.lunchBoxDeposit || override?.lunchBoxDeposit,
        });
      }
    }

    return NextResponse.json(
      {
        success: true,
        targetDate,
        pendingItems,
        counts: {
          pendingTotal: pendingItems.filter((i) => i.subscriptionState !== 'rejected').length,
          rejectedTotal: rejectedCount,
          verifiedActiveCount,
        },
        overrides: regStore.records,
      },
      { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load pending registrations' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action } = body || {};

    // Public customer registration / checkout payment state capture
    if (action === 'submit_registration' || action === 'report_payment_status') {
      const customerName = String(body.customerName || '').trim();
      const customerMobile = normalizeMobile(body.customerMobile || '');
      const planName = String(body.planName || 'Monthly Plan').trim();
      const paymentAmount = String(body.paymentAmount || '0').trim();
      const requestedMeals = Array.isArray(body.requestedMeals) ? body.requestedMeals : ['Breakfast', 'Lunch', 'Dinner'];
      const startDate = String(body.startDate || getCurrentIstDateTimeStrings().dateIst).trim();
      const paymentState = (body.paymentState || 'payment_pending') as RegistrationStatusOverride['paymentState'];
      const paymentReference = body.paymentReference ? String(body.paymentReference).trim() : undefined;
      const receiptNote = body.receiptNote ? String(body.receiptNote).trim() : undefined;

      if (!customerName || customerMobile.length < 10) {
        return NextResponse.json(
          { success: false, error: 'Customer name and 10-digit mobile number are required.' },
          { status: 400 }
        );
      }

      // Note: Payment received or registration submitted keeps subscription INACTIVE until Admin verifies & activates
      // (unless paymentState === 'payment_verified' explicitly confirmed by verified gateway).
      const subscriptionState =
        body.activateOnVerified && paymentState === 'payment_verified' ? 'active' : 'inactive';

      const record = await upsertRegistrationStatus({
        customerName,
        customerMobile,
        email: body.email,
        address: body.address,
        locality: body.locality,
        planName,
        requestedMeals,
        startDate,
        paymentAmount,
        hasInsulatedLunchBox: Boolean(body.hasInsulatedLunchBox),
        lunchBoxDeposit: body.lunchBoxDeposit ? Number(body.lunchBoxDeposit) : undefined,
        paymentState,
        subscriptionState,
        paymentReference,
        receiptNote,
        source: 'checkout',
      });

      // Attach friend's Referrer Stuvvy ID if supplied on a Monthly plan checkout
      const referralCodeInput = String(body.referralCode || '').trim();
      if (referralCodeInput && isMonthlyReferralEligiblePlan(planName)) {
        try {
          const { customers } = await fetchCustomersFromSource();
          const resolved = resolveReferrerByStuvvyId(referralCodeInput, customers, customerMobile);
          if (resolved.matched && resolved.referrerName && resolved.referrerMobile) {
            const attached = await attachReferralRecord({
              referrerStuvvyId: resolved.stuvvyId,
              referrerName: resolved.referrerName,
              referrerMobile: resolved.referrerMobile,
              friendName: customerName,
              friendMobile: customerMobile,
              friendPlanName: planName,
              startDate,
              paymentStatus: paymentState === 'payment_verified' ? 'PAID' : 'PENDING',
            });
            if (attached.ok && attached.record) {
              dispatchAdminNotification({
                category: 'subscription',
                priority: 'normal',
                createdBy: 'customer',
                title: `Refer & Eat Linked: ${customerName} → ${resolved.referrerName}`,
                message: `${customerName} (+91 ${customerMobile}) subscribed to ${planName} using Stuvvy ID ${resolved.stuvvyId}. Admin approval unlocks after 30 completed days.`,
                dedupeKey: `ref-reg-${attached.record.id}`,
                metadata: {
                  customerName: resolved.referrerName,
                  customerMobile: resolved.referrerMobile,
                  planName,
                  targetScreen: 'referrals',
                },
              }).catch(() => {});
            }
          }
        } catch {}
      }

      // Redeem an approved ₹200 referral credit if customer applied it on Monthly checkout
      if (body.applyReferralDiscount && isMonthlyReferralEligiblePlan(planName)) {
        await redeemApprovedReferralCredit({
          customerMobile,
          orderId: paymentReference || `REG-${customerMobile}`,
          planName,
        }).catch(() => {});
      }

      const amtNum = Number(String(paymentAmount).replace(/[^0-9.]/g, '')) || 0;
      const notifCalls: Array<Promise<any>> = [];

      if (action === 'submit_registration') {
        notifCalls.push(
          dispatchAdminNotification({
            category: 'subscription',
            priority: 'high',
            createdBy: 'customer',
            title: `New Registration Submitted — ${customerName}`,
            message: `${customerName} (+91 ${customerMobile}) submitted ${planName} (${requestedMeals.join(', ')}) starting ${startDate}. Payment status: ${paymentState.replace(/_/g, ' ')}.`,
            dedupeKey: `reg-${customerMobile}-${planName}-${startDate}`,
            metadata: {
              customerName,
              customerMobile,
              planName,
              amount: amtNum,
              targetScreen: 'pending-registrations',
            },
          })
        );
      }

      if (paymentState === 'payment_failed') {
        notifCalls.push(
          dispatchAdminNotification({
            category: 'payment',
            priority: 'urgent',
            createdBy: 'customer',
            title: `Payment Failed — ${customerName}`,
            message: `Payment of ₹${amtNum} failed for ${customerName} (+91 ${customerMobile}) on ${planName}.${paymentReference ? ` Ref: ${paymentReference}.` : ''}`,
            dedupeKey: `payfail-${customerMobile}-${amtNum}`,
            metadata: {
              customerName,
              customerMobile,
              planName,
              amount: amtNum,
              targetScreen: 'pending-registrations',
            },
          })
        );
      } else if (paymentState === 'payment_verification_pending' || paymentState === 'payment_received' || receiptNote) {
        notifCalls.push(
          dispatchAdminNotification({
            category: 'payment',
            priority: 'high',
            createdBy: 'customer',
            title: `Manual Payment / Receipt Submitted — ${customerName}`,
            message: `${customerName} (+91 ${customerMobile}) reported payment of ₹${amtNum} for ${planName}${paymentReference ? ` (Ref: ${paymentReference})` : ''}. Awaiting Admin verification.`,
            dedupeKey: `payver-${customerMobile}-${amtNum}-${paymentReference || ''}`,
            metadata: {
              customerName,
              customerMobile,
              planName,
              amount: amtNum,
              targetScreen: 'pending-registrations',
            },
          })
        );
      } else if (paymentState === 'payment_pending') {
        notifCalls.push(
          dispatchAdminNotification({
            category: 'payment',
            priority: 'normal',
            createdBy: 'customer',
            title: `Subscription Payment Pending — ${customerName}`,
            message: `${customerName} (+91 ${customerMobile}) selected ${planName} (₹${amtNum}). Payment is still pending before kitchen activation.`,
            dedupeKey: `paypend-${customerMobile}-${planName}`,
            metadata: {
              customerName,
              customerMobile,
              planName,
              amount: amtNum,
              targetScreen: 'pending-registrations',
            },
          })
        );
      } else if (paymentState === 'payment_verified') {
        notifCalls.push(
          dispatchAdminNotification({
            category: 'payment',
            priority: 'high',
            createdBy: 'customer',
            title: `Payment Received (${planName}) — ${customerName}`,
            message: `₹${amtNum} received from ${customerName} (+91 ${customerMobile}) for ${planName}.`,
            dedupeKey: `paysucc-${customerMobile}-${amtNum}-${planName}`,
            metadata: {
              customerName,
              customerMobile,
              planName,
              amount: amtNum,
              targetScreen: subscriptionState === 'active' ? 'customer-plans' : 'pending-registrations',
            },
          })
        );
      }

      if (body.hasInsulatedLunchBox && Number(body.lunchBoxDeposit || 0) > 0) {
        notifCalls.push(
          dispatchAdminNotification({
            category: 'payment',
            priority: 'normal',
            createdBy: 'customer',
            title: `Insulated Tiffin Deposit Selected — ${customerName}`,
            message: `${customerName} (+91 ${customerMobile}) opted for insulated tiffin box deposit (₹${body.lunchBoxDeposit}).`,
            dedupeKey: `dep-${customerMobile}-${body.lunchBoxDeposit}`,
            metadata: {
              customerName,
              customerMobile,
              amount: Number(body.lunchBoxDeposit),
              targetScreen: 'pending-registrations',
            },
          })
        );
      }

      await Promise.allSettled(notifCalls);
      return NextResponse.json({
        success: true,
        record,
        message: 'Registration & payment status recorded.',
      });
    }

    // Admin Verification, Activation, Failure, and Rejection Actions
    if (!isAdminAuthorized(request)) {
      return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
    }

    const customerName = String(body.customerName || '').trim();
    const customerMobile = normalizeMobile(body.customerMobile || '');
    const planName = String(body.planName || 'Monthly Plan').trim();
    if (!customerMobile) {
      return NextResponse.json({ success: false, error: 'customerMobile is required' }, { status: 400 });
    }

    if (action === 'verify_payment') {
      const activateNow = Boolean(body.activateNow);
      const record = await upsertRegistrationStatus({
        customerName,
        customerMobile,
        planName,
        requestedMeals: body.requestedMeals,
        startDate: body.startDate,
        paymentAmount: body.paymentAmount,
        paymentReference: body.paymentReference,
        receiptNote: body.receiptNote,
        adminRemarks: body.adminRemarks,
        paymentState: 'payment_verified',
        subscriptionState: activateNow ? 'active' : 'inactive',
        source: 'admin',
        actorName: 'Stuvvy Admin',
      });

      await Promise.allSettled([
        dispatchAdminNotification({
          category: 'payment',
          priority: 'high',
          createdBy: 'admin',
          title: `Payment Verified — ${customerName}`,
          message: `Admin verified payment (₹${record.paymentAmount || '0'}) for ${customerName} (+91 ${customerMobile}). Subscription ${activateNow ? 'Activated' : 'ready for activation'}.`,
          dedupeKey: `adm-ver-${customerMobile}-${activateNow}`,
          metadata: {
            customerName,
            customerMobile,
            planName,
            targetScreen: activateNow ? 'customer-plans' : 'pending-registrations',
          },
        }),
        ...(activateNow
          ? [
              dispatchCustomerNotification({
                customerMobile,
                customerName,
                category: 'announcement',
                title: '✅ Payment Verified & Subscription Active',
                message: `Your ${planName} payment has been verified and your Stuvvy meal deliveries are scheduled from ${record.startDate || 'your start date'}.`,
                actionUrl: '/#calendar-schedule',
                createdBy: 'admin',
              }),
            ]
          : []),
      ]);

      return NextResponse.json({
        success: true,
        record,
        message: activateNow
          ? `Payment verified & ${planName} activated for ${customerName}!`
          : `Payment verified for ${customerName}. Click Activate Subscription when ready to add to Kitchen Prep.`,
      });
    }

    if (action === 'activate_subscription') {
      const currentStore = await getRegistrationStatusStore();
      const existing = Object.values(currentStore.records).find(
        (r) => r.customerMobile === customerMobile && (!customerName || areCustomerNamesMatching(r.customerName, customerName))
      );
      const effectivePayment = body.paymentState || existing?.paymentState;
      if (effectivePayment !== 'payment_verified' && !body.confirmPaymentVerified) {
        return NextResponse.json(
          {
            success: false,
            error: 'Cannot activate an unpaid/unverified registration. Verify payment first.',
          },
          { status: 400 }
        );
      }

      const record = await upsertRegistrationStatus({
        customerName,
        customerMobile,
        planName,
        requestedMeals: body.requestedMeals,
        startDate: body.startDate,
        paymentAmount: body.paymentAmount,
        paymentReference: body.paymentReference,
        adminRemarks: body.adminRemarks,
        paymentState: 'payment_verified',
        subscriptionState: 'active',
        source: 'admin',
        actorName: 'Stuvvy Admin',
      });

      invalidateCustomersCache();
      after(async () => {
        await Promise.allSettled([
          dispatchAdminNotification({
            category: 'subscription',
            priority: 'high',
            createdBy: 'admin',
            title: `Subscription Activated — ${customerName}`,
            message: `${customerName} (+91 ${customerMobile}) ${planName} activated starting ${record.startDate || 'today'}. Included in Kitchen Prep & Dispatch.`,
            dedupeKey: `adm-act-${customerMobile}`,
            metadata: {
              customerName,
              customerMobile,
              planName,
              targetScreen: 'kitchen-prep',
            },
          }),
          dispatchCustomerNotification({
            customerMobile,
            customerName,
            category: 'announcement',
            title: '🎉 Stuvvy Subscription Activated!',
            message: `Your ${planName} is now active! View your upcoming meal schedule and delivery status anytime.`,
            actionUrl: '/#calendar-schedule',
            createdBy: 'admin',
          }),
        ]);
      });

      return NextResponse.json({
        success: true,
        record,
        message: `Activated ${planName} for ${customerName}. Included in Kitchen Prep & Dispatches!`,
      });
    }

    if (action === 'mark_payment_failed') {
      const record = await upsertRegistrationStatus({
        customerName,
        customerMobile,
        planName,
        paymentState: 'payment_failed',
        subscriptionState: 'inactive',
        adminRemarks: body.adminRemarks || 'Payment failed / did not settle',
        source: 'admin',
      });

      invalidateCustomersCache();
      after(async () => {
        await dispatchAdminNotification({
          category: 'payment',
          priority: 'urgent',
          createdBy: 'admin',
          title: `Payment Marked Failed — ${customerName}`,
          message: `${customerName} (+91 ${customerMobile}) ${planName} marked Payment Failed.`,
          dedupeKey: `adm-fail-${customerMobile}`,
          metadata: {
            customerName,
            customerMobile,
            planName,
            targetScreen: 'pending-registrations',
          },
        }).catch(() => {});
      });

      return NextResponse.json({
        success: true,
        record,
        message: `Marked payment failed for ${customerName}. Excluded from Kitchen & Dispatch.`,
      });
    }

    if (action === 'reject_registration') {
      const record = await upsertRegistrationStatus({
        customerName,
        customerMobile,
        planName,
        paymentState: (body.paymentState || 'payment_pending') as RegistrationStatusOverride['paymentState'],
        subscriptionState: 'rejected',
        adminRemarks: body.adminRemarks || 'Registration rejected by Admin',
        source: 'admin',
      });

      invalidateCustomersCache();
      after(async () => {
        await dispatchAdminNotification({
          category: 'subscription',
          priority: 'normal',
          createdBy: 'admin',
          title: `Registration Rejected — ${customerName}`,
          message: `Rejected pending registration for ${customerName} (+91 ${customerMobile}).`,
          dedupeKey: `adm-rej-${customerMobile}`,
          metadata: {
            customerName,
            customerMobile,
            planName,
            targetScreen: 'pending-registrations',
          },
        }).catch(() => {});
      });

      return NextResponse.json({
        success: true,
        record,
        message: `Registration rejected for ${customerName}.`,
      });
    }

    return NextResponse.json({ success: false, error: 'Unsupported registration action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Registration update failed' },
      { status: 500 }
    );
  }
}
