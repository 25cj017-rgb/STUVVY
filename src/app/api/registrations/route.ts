import { NextRequest, NextResponse, after } from 'next/server';
import { fetchCustomersFromSource, invalidateCustomersCache } from '@/lib/customerSheets';
import {
  getRegistrationStatusStore,
  upsertRegistrationStatus,
  recordGatewayPaymentEvent,
  removeRegistrationOverrideForCustomer,
  syncRegistrationToGoogleSheetWebhook,
  buildPaidPaymentsLedger,
  GOOGLE_SHEET_APPS_SCRIPT_TEMPLATE,
} from '@/lib/registrationStatusStorage';
import {
  evaluateOperationalEligibility,
  RegistrationStatusOverride,
  GatewayPaymentStage,
  type MealDeliveryLocations,
} from '@/utils/operationalEligibility';
import { getSavedPauseStore, normalizeMobile } from '@/lib/pauseStorage';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import {
  getDeletedCustomersStore,
  getDeletedCustomerRecord,
  isCustomerDeleted,
  markCustomerDeleted,
  restoreDeletedCustomer,
} from '@/lib/deletedCustomersStorage';
import { dispatchAdminNotification, getCurrentIstDateTimeStrings } from '@/lib/adminNotificationStorage';
import { dispatchCustomerNotification } from '@/lib/notificationStorage';
import { areCustomerNamesMatching, isTestCustomerName, makeCustomerKey } from '@/utils/customerMatching';
import {
  attachReferralRecord,
  redeemApprovedReferralCredit,
} from '@/lib/referralStorage';
import {
  isMonthlyReferralEligiblePlan,
  resolveReferrerByStuvvyId,
} from '@/utils/referralEngine';
import {
  buildPaymentReceiptData,
  buildPaymentReceiptEmailPayload,
  findMatchingSentReceiptForCustomer,
  generateDistinctReceiptId,
  splitReceiptPlanAndBoxDeposit,
} from '@/utils/paymentReceiptUtils';
import QRCode from 'qrcode';
import { isRealCustomerEmail, sendStuvvyTransactionalEmail } from '@/lib/freeOtpSender';
import {
  getCustomerReceiptsByMobile,
  saveIssuedReceiptToLedger,
  signOfficialReceipt,
} from '@/lib/paymentReceiptStorage';
import { resolveSubscriberContinuityHistory } from '@/lib/paymentReceiptHistory';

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
      fetchCustomersFromSource({ forceFresh: true }),
      getRegistrationStatusStore(true),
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
      paymentMethod?: string;
      upiVpa?: string;
      paymentReference?: string;
      receiptNote?: string;
      adminRemarks?: string;
      hasInsulatedLunchBox?: boolean;
      lunchBoxDeposit?: number;
      dob?: string;
      secondaryAddress?: string;
      sameLocationForAllMeals?: boolean;
      mealDeliveryLocations?: MealDeliveryLocations;
      subscriberType?: string;
      previousPlan?: string;
      howHeard?: string;
      sheetSyncStatus?: 'synced' | 'skipped' | 'failed';
      sheetSyncedAt?: string;
      referredByGym?: boolean;
      gymName?: string;
      gymLocation?: string;
      restDay?: string;
      gymCommissionStatus?: 'pending' | 'paid';
      gymCommissionAmount?: number;
      gymCommissionPaidAt?: string;
      gymCommissionRef?: string;
      isTestAccount?: boolean;
      updatedAt?: string;
    }> = [];

    const seenKeys = new Set<string>();
    const seenMobilePlan = new Set<string>();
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

      if (elig.isOperationallyEligible && !isTestCustomerName(row.name)) {
        verifiedActiveCount++;
      }
      if (elig.subscriptionState === 'rejected' && !isTestCustomerName(row.name)) {
        rejectedCount++;
      }

      const planLower = (row.plan || override?.planName || '').toLowerCase();
      seenMobilePlan.add(`${cleanMob}__${planLower}`);

      if (
        elig.isPendingQueueItem ||
        elig.subscriptionState === 'rejected' ||
        Boolean(override && elig.paymentState === 'payment_verified')
      ) {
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
          paymentMethod: override?.paymentMethod,
          upiVpa: override?.upiVpa,
          paymentReference: override?.paymentReference,
          receiptNote: override?.receiptNote,
          adminRemarks: override?.adminRemarks,
          hasInsulatedLunchBox: row.hasInsulatedLunchBox || override?.hasInsulatedLunchBox,
          lunchBoxDeposit: row.lunchBoxDeposit || override?.lunchBoxDeposit,
          dob: row.dob || override?.dob,
          secondaryAddress: override?.secondaryAddress || row.addresses?.[1],
          sameLocationForAllMeals: row.sameLocationForAllMeals ?? override?.sameLocationForAllMeals,
          mealDeliveryLocations: row.mealDeliveryLocations ?? override?.mealDeliveryLocations,
          subscriberType: row.subscriberType || override?.subscriberType,
          previousPlan: row.previousPlan || override?.previousPlan,
          howHeard: row.rawReferral || override?.howHeard,
          sheetSyncStatus: override?.sheetSyncStatus,
          sheetSyncedAt: override?.sheetSyncedAt,
          referredByGym: override?.referredByGym,
          gymName: override?.gymName,
          gymLocation: override?.gymLocation,
          restDay: override?.restDay,
          gymCommissionStatus: override?.gymCommissionStatus,
          gymCommissionAmount: override?.gymCommissionAmount,
          gymCommissionPaidAt: override?.gymCommissionPaidAt,
          gymCommissionRef: override?.gymCommissionRef,
          isTestAccount: isTestCustomerName(row.name),
          updatedAt: override?.updatedAt,
        });
      }
    }

    // Merge website/payment-gateway submissions not yet reflected in Google Sheet CSV
    for (const override of Object.values(regStore.records || {})) {
      const delRec = getDeletedCustomerRecord(
        deletedStore.deleted,
        override.customerName,
        override.customerMobile
      );
      if (delRec) {
        const overTs = Date.parse(override.updatedAt || override.createdAt || '') || 0;
        const delTs = Date.parse(delRec.deletedAt || '') || 0;
        if (overTs <= delTs) continue;
      }
      const cleanMob = normalizeMobile(override.customerMobile || '');
      if (!cleanMob) continue;
      const key = override.customerKey || makeCustomerKey(override.customerName, cleanMob);
      const dedupeKey = `${key}__${(override.planName || '').toLowerCase()}`;
      const mobPlanKey = `${cleanMob}__${(override.planName || '').toLowerCase()}`;
      if (seenKeys.has(dedupeKey) || seenMobilePlan.has(mobPlanKey)) continue;
      seenKeys.add(dedupeKey);

      const isActiveVerified =
        override.paymentState === 'payment_verified' && override.subscriptionState === 'active';
      if (isActiveVerified && !isTestCustomerName(override.customerName)) {
        verifiedActiveCount++;
      }

      if (override.subscriptionState === 'rejected' && !isTestCustomerName(override.customerName)) {
        rejectedCount++;
      }

      const sanitizedRemarks =
        override.subscriptionState !== 'rejected' &&
        override.paymentState === 'payment_verification_pending' &&
        /rejected by admin/i.test(String(override.adminRemarks || ''))
          ? undefined
          : override.adminRemarks;

      pendingItems.push({
        customerKey: key,
        name: override.customerName,
        mobile: cleanMob,
        email: override.email,
        address: override.address,
        locality: override.locality,
        plan: override.planName || 'Monthly Plan',
        requestedMeals: override.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
        registrationDate: override.purchaseDate || override.startDate || targetDate,
        startDate: override.startDate || targetDate,
        paymentAmount: override.paymentAmount || '0',
        rawPaymentStatus:
          override.paymentState === 'payment_verification_pending'
            ? 'VERIFICATION PENDING'
            : override.paymentState === 'payment_failed'
            ? 'FAILED'
            : override.paymentState === 'payment_verified'
            ? 'PAID'
            : 'PENDING',
        rawOrderStatus:
          override.subscriptionState === 'rejected'
            ? 'Rejected'
            : override.paymentMethod
            ? `Gateway (${override.paymentMethod})`
            : 'Website Checkout',
        paymentState: override.paymentState,
        subscriptionState: override.subscriptionState,
        registrationSubmitted: Boolean(override.registrationSubmitted),
        paymentMethod: override.paymentMethod,
        upiVpa: override.upiVpa,
        paymentReference: override.paymentReference,
        receiptNote: override.receiptNote,
        adminRemarks: sanitizedRemarks,
        hasInsulatedLunchBox: override.hasInsulatedLunchBox,
        lunchBoxDeposit: override.lunchBoxDeposit,
        dob: override.dob,
        secondaryAddress: override.secondaryAddress,
        sameLocationForAllMeals: override.sameLocationForAllMeals,
        mealDeliveryLocations: override.mealDeliveryLocations,
        subscriberType: override.subscriberType,
        previousPlan: override.previousPlan,
        howHeard: override.howHeard,
        sheetSyncStatus: override.sheetSyncStatus,
        sheetSyncedAt: override.sheetSyncedAt,
        referredByGym: override.referredByGym,
        gymName: override.gymName,
        gymLocation: override.gymLocation,
        restDay: override.restDay,
        gymCommissionStatus: override.gymCommissionStatus,
        gymCommissionAmount: override.gymCommissionAmount,
        gymCommissionPaidAt: override.gymCommissionPaidAt,
        gymCommissionRef: override.gymCommissionRef,
        isTestAccount: isTestCustomerName(override.customerName),
        updatedAt: override.updatedAt,
      });
    }

    // Prioritize payment verification submissions & newest checkouts at the top for Admin
    pendingItems.sort((a, b) => {
      const rank = (s: string) =>
        s === 'payment_verification_pending'
          ? 0
          : s === 'payment_received'
          ? 1
          : s === 'payment_pending'
          ? 2
          : s === 'payment_failed'
          ? 3
          : 4;
      const diff = rank(a.paymentState) - rank(b.paymentState);
      if (diff !== 0) return diff;
      const tA = Date.parse(a.updatedAt || '') || 0;
      const tB = Date.parse(b.updatedAt || '') || 0;
      return tB - tA;
    });

    const gatewayEvents = (regStore.paymentEvents || []).slice(0, 120);
    const paidLedger = buildPaidPaymentsLedger(regStore.records || {});
    const totalPaidLedgerRevenue = paidLedger.reduce((sum, entry) => sum + entry.paymentAmountNum, 0);

    return NextResponse.json(
      {
        success: true,
        targetDate,
        pendingItems,
        gatewayEvents,
        paidLedger,
        webhookConfigured: Boolean(process.env.GOOGLE_SHEET_WEBHOOK_URL),
        appsScriptTemplate: GOOGLE_SHEET_APPS_SCRIPT_TEMPLATE,
        counts: {
          pendingTotal: pendingItems.filter(
            (i) => !i.isTestAccount && i.subscriptionState !== 'rejected' && i.paymentState !== 'payment_verified'
          ).length,
          approvedTotal: pendingItems.filter(
            (i) => !i.isTestAccount && i.paymentState === 'payment_verified' && i.subscriptionState !== 'rejected'
          ).length,
          rejectedTotal: rejectedCount,
          verifiedActiveCount,
          gatewayEventsCount: gatewayEvents.length,
          paidLedgerCount: paidLedger.length,
          paidLedgerRevenue: totalPaidLedgerRevenue,
          gymReferralsCount: pendingItems.filter((i) => !i.isTestAccount && Boolean(i.referredByGym && i.gymName)).length,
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

    // Lightweight telemetry event from the Stuvvy Payment Gateway (opened, UPI QR 60s timer, expired)
    if (action === 'gateway_event') {
      const customerName = String(body.customerName || 'Guest Customer').trim();
      const customerMobile = normalizeMobile(body.customerMobile || '');
      const planName = String(body.planName || 'Monthly Plan').trim();
      const paymentAmount = String(body.paymentAmount || '0').trim();
      const stage = (body.stage || 'gateway_opened') as GatewayPaymentStage;
      const orderId = String(body.orderId || body.paymentReference || '').trim() || `STV-${Date.now().toString().slice(-6)}`;
      const upiVpa = body.upiVpa ? String(body.upiVpa).trim() : 'dustinty1126@okhdfcbank';

      if (!customerMobile) {
        return NextResponse.json({ success: true, skipped: true });
      }

      const evt = await recordGatewayPaymentEvent({
        orderId,
        customerName,
        customerMobile,
        planName,
        amount: paymentAmount,
        paymentMethod: body.paymentMethod || 'UPI QR',
        upiVpa,
        utrReference: body.utrReference ? String(body.utrReference).trim() : undefined,
        stage,
        note: body.note ? String(body.note).trim() : undefined,
      });

      if (stage === 'upi_qr_started') {
        await restoreDeletedCustomer({ name: customerName, mobile: customerMobile }).catch(() => {});
        await upsertRegistrationStatus({
          customerName,
          customerMobile,
          email: body.email,
          address: body.address,
          locality: body.locality,
          planName,
          requestedMeals: Array.isArray(body.requestedMeals) ? body.requestedMeals : undefined,
          startDate: body.startDate,
          paymentAmount,
          hasInsulatedLunchBox: body.hasInsulatedLunchBox,
          lunchBoxDeposit: body.lunchBoxDeposit ? Number(body.lunchBoxDeposit) : undefined,
          paymentState: 'payment_pending',
          subscriptionState: 'inactive',
          clearAdminRemarks: true,
          paymentMethod: body.paymentMethod || 'UPI QR',
          upiVpa,
          paymentReference: orderId,
          receiptNote:
            stage === 'upi_qr_started'
              ? `Opened UPI QR (${upiVpa}) • 60s payment session active`
              : 'Opened Stuvvy Payment Gateway',
          source: 'checkout',
        });
      }

      return NextResponse.json({ success: true, event: evt });
    }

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
      const paymentMethod = body.paymentMethod ? String(body.paymentMethod).trim() : 'UPI QR';
      const upiVpa = body.upiVpa ? String(body.upiVpa).trim() : 'dustinty1126@okhdfcbank';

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

      await restoreDeletedCustomer({ name: customerName, mobile: customerMobile }).catch(() => {});

      const record = await upsertRegistrationStatus({
        customerName,
        customerMobile,
        dob: body.dob ? String(body.dob).trim() : undefined,
        email: body.email,
        address: body.address,
        secondaryAddress: body.secondaryAddress ? String(body.secondaryAddress).trim() : undefined,
        sameLocationForAllMeals:
          body.sameLocationForAllMeals !== undefined
            ? Boolean(body.sameLocationForAllMeals)
            : undefined,
        mealDeliveryLocations:
          body.mealDeliveryLocations && typeof body.mealDeliveryLocations === 'object'
            ? body.mealDeliveryLocations
            : undefined,
        locality: body.locality,
        planName,
        requestedMeals,
        startDate,
        paymentAmount,
        hasInsulatedLunchBox: Boolean(body.hasInsulatedLunchBox),
        lunchBoxDeposit: body.lunchBoxDeposit ? Number(body.lunchBoxDeposit) : undefined,
        subscriberType: body.subscriberType ? String(body.subscriberType).trim() : undefined,
        previousPlan: body.previousPlan ? String(body.previousPlan).trim() : undefined,
        howHeard: body.howHeard ? String(body.howHeard).trim() : undefined,
        referredByGym: body.referredByGym !== undefined ? Boolean(body.referredByGym) : undefined,
        gymName: body.gymName ? String(body.gymName).trim() : undefined,
        gymLocation: body.gymLocation ? String(body.gymLocation).trim() : undefined,
        restDay: body.restDay ? String(body.restDay).trim() : undefined,
        paymentState,
        subscriptionState,
        clearAdminRemarks: true,
        paymentMethod,
        upiVpa,
        paymentReference,
        receiptNote,
        source: 'checkout',
      });

      if (action === 'report_payment_status') {
        await recordGatewayPaymentEvent({
          orderId: body.orderId || paymentReference || record.id,
          customerName,
          customerMobile,
          planName,
          amount: paymentAmount,
          paymentMethod,
          upiVpa,
          utrReference: paymentReference,
          stage: paymentState === 'payment_failed' ? 'payment_failed' : 'payment_submitted',
          note: receiptNote || `Submitted via Stuvvy Payment Gateway (${paymentMethod})`,
        }).catch(() => {});
      }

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
            title: `New Registration Submitted: ${customerName}`,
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
            title: `Payment Failed: ${customerName}`,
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
            title: `Manual Payment / Receipt Submitted: ${customerName}`,
            message: `${customerName} (+91 ${customerMobile}) reported payment of ₹${amtNum} for ${planName}${paymentReference ? ` (Ref: ${paymentReference})` : ''}. Awaiting Admin verification.`,
            dedupeKey: `payver-${customerMobile}-${amtNum}-${paymentReference || ''}-${Date.now().toString(36)}`,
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
            title: `Subscription Payment Pending: ${customerName}`,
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
            title: `Payment Received (${planName}): ${customerName}`,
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
            title: `Insulated Tiffin Deposit Selected: ${customerName}`,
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

      if (body.referredByGym && String(body.gymName || '').trim()) {
        const gName = String(body.gymName || '').trim();
        const gLoc = String(body.gymLocation || '').trim();
        const rDay = body.restDay ? String(body.restDay).trim() : '';
        notifCalls.push(
          dispatchAdminNotification({
            category: 'subscription',
            priority: 'high',
            createdBy: 'customer',
            title: `Gym Referral Order: ${customerName} (${gName})`,
            message: `${customerName} (+91 ${customerMobile}) ordered ${planName} (₹${amtNum}${rDay ? ` • ${rDay} Off` : ''}) referred by Gym: ${gName}${gLoc ? ` — ${gLoc}` : ''}. Track for gym partner commission.`,
            dedupeKey: `gymref-${customerMobile}-${gName.toLowerCase()}`,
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

      await Promise.allSettled(isTestCustomerName(customerName) ? [] : notifCalls);
      after(async () => {
        await syncRegistrationToGoogleSheetWebhook(record).catch(() => {});
      });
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
      await restoreDeletedCustomer({ name: customerName, mobile: customerMobile }).catch(() => {});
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
        clearAdminRemarks: !body.adminRemarks,
        paymentState: 'payment_verified',
        subscriptionState: activateNow ? 'active' : 'inactive',
        source: 'admin',
        actorName: 'Stuvvy Admin',
      });
      invalidateCustomersCache();

      await recordGatewayPaymentEvent({
        orderId: body.paymentReference || record.id,
        customerName,
        customerMobile,
        planName,
        amount: String(record.paymentAmount || body.paymentAmount || '0'),
        paymentMethod: record.paymentMethod || 'UPI QR',
        upiVpa: record.upiVpa || 'dustinty1126@okhdfcbank',
        utrReference: body.paymentReference || record.paymentReference,
        stage: 'payment_verified',
        note: `Verified by Stuvvy Admin${activateNow ? ' & Subscription Activated' : ''}`,
      }).catch(() => {});

      // Auto-issue signed official payment receipt upon Admin approval so Customer can download immediately
      let autoIssuedReceiptId: string | undefined;
      let issuedReceiptFullPayload: ReturnType<typeof buildPaymentReceiptData> | null = null;
      let issuedSignedVerificationUrl: string | undefined;
      try {
        const existingReceipts = await getCustomerReceiptsByMobile(
          customerMobile,
          record.customerName || customerName
        );
        const totalPaidNum =
          Number(String(record.paymentAmount || body.paymentAmount || '0').replace(/[^0-9.]/g, '')) || 0;
        const { matchedReceipt } = findMatchingSentReceiptForCustomer({
          mobile: customerMobile,
          customerName: record.customerName || customerName,
          planName: record.planName || planName,
          startDate: record.startDate || body.startDate,
          totalPaid: totalPaidNum,
          issuedReceipts: existingReceipts.map((r) => ({
            receiptId: r.receipt.receiptId,
            stuvvyPassId: r.receipt.stuvvyPassId,
            customerMobile: r.receipt.customerMobile,
            customerName: r.receipt.customerName,
            planName: r.receipt.planName,
            startDateDisplay: r.receipt.startDateDisplay,
            validityDisplay: r.receipt.validityDisplay,
            receiptDateDisplay: r.receipt.receiptDateDisplay,
            totalPaid: r.receipt.totalPaid,
            paymentMode: r.receipt.paymentMode,
            paymentReference: r.receipt.paymentReference,
            securityCode: r.securityCode,
          })),
        });

        if (matchedReceipt?.receiptId) {
          autoIssuedReceiptId = matchedReceipt.receiptId;
        } else if (totalPaidNum > 0) {
          const split = splitReceiptPlanAndBoxDeposit({
            planName: record.planName || planName,
            requestedMeals: record.requestedMeals || body.requestedMeals,
            totalPaid: totalPaidNum,
            hasInsulatedLunchBox: record.hasInsulatedLunchBox,
            lunchBoxDeposit: record.lunchBoxDeposit,
          });
          const continuity = await resolveSubscriberContinuityHistory({
            mobile: customerMobile,
            customerName: record.customerName || customerName,
          }).catch(() => ({ pastSubscriptions: [], pastReceipts: [] }));

          const receiptPayload = buildPaymentReceiptData({
            customerName: record.customerName || customerName,
            customerMobile,
            receiptId: generateDistinctReceiptId(),
            customerEmail: record.email,
            customerAddress: record.address,
            planName: record.planName || planName,
            requestedMeals: record.requestedMeals || body.requestedMeals,
            startDate: record.startDate || body.startDate,
            planAmount: split.planAmount,
            lunchBoxDeposit: split.lunchBoxDeposit,
            totalPaid: totalPaidNum,
            paymentMode: (record.paymentMethod as any) || 'UPI',
            paymentReference: record.paymentReference || body.paymentReference || record.id,
            subscriptionStatus: 'active',
            pastSubscriptions: continuity.pastSubscriptions,
            pastReceipts: continuity.pastReceipts,
          });
          const signed = signOfficialReceipt(receiptPayload);
          const savedReceipt = await saveIssuedReceiptToLedger(receiptPayload, signed);
          autoIssuedReceiptId = savedReceipt.receiptId;
          issuedReceiptFullPayload = {
            ...receiptPayload,
            securityCode: signed.securityCode,
            verificationUrl: signed.verificationUrl,
          };
          issuedSignedVerificationUrl = signed.verificationUrl;
        }
      } catch {}

      const customerEmailPromise =
        issuedReceiptFullPayload && isRealCustomerEmail(issuedReceiptFullPayload.customerEmail)
          ? (async () => {
              let qrDataUri: string | undefined;
              try {
                if (issuedSignedVerificationUrl) {
                  qrDataUri = await QRCode.toDataURL(issuedSignedVerificationUrl, {
                    width: 160,
                    margin: 1,
                    color: { dark: '#0B261A', light: '#FFFFFF' },
                  });
                }
              } catch {}
              const emailPayload = buildPaymentReceiptEmailPayload(
                issuedReceiptFullPayload!,
                'https://stuvvy.in/stuvvy-full-logo.png',
                qrDataUri
              );
              return sendStuvvyTransactionalEmail({
                to: issuedReceiptFullPayload!.customerEmail!,
                toName: issuedReceiptFullPayload!.customerName,
                subject: emailPayload.subject,
                text: emailPayload.text,
                html: emailPayload.html,
                eventType: 'stuvvy_payment_receipt',
                metadata: {
                  receiptId: issuedReceiptFullPayload!.receiptId,
                  customerMobile,
                  planName,
                },
              });
            })().catch(() => null)
          : Promise.resolve(null);

      await Promise.allSettled([
        syncRegistrationToGoogleSheetWebhook(record).catch(() => {}),
        dispatchAdminNotification({
          category: 'payment',
          priority: 'high',
          createdBy: 'admin',
          title: `Payment Verified: ${customerName}`,
          message: `Admin verified payment (₹${record.paymentAmount || '0'}) for ${customerName} (+91 ${customerMobile}).${autoIssuedReceiptId ? ` Receipt ${autoIssuedReceiptId} issued.` : ''} Subscription ${activateNow ? 'Activated' : 'ready for activation'}.`,
          dedupeKey: `adm-ver-${customerMobile}-${activateNow}-${autoIssuedReceiptId || Date.now()}`,
          metadata: {
            customerName,
            customerMobile,
            planName,
            targetScreen: activateNow ? 'customer-plans' : 'pending-registrations',
          },
        }),
        dispatchCustomerNotification({
          customerMobile,
          customerName: record.customerName || customerName,
          category: 'announcement',
          title: `🎉 Payment Approved & Verified!${autoIssuedReceiptId ? ` (${autoIssuedReceiptId})` : ''}`,
          message: `Thank you for subscribing with Stuvvy.in! Your ₹${record.paymentAmount || '0'} payment for ${planName} is verified${autoIssuedReceiptId ? ` and your official signed receipt (${autoIssuedReceiptId}) is ready to download` : ''}. Happy Fooding!`,
          actionUrl: '/#subscription-logs',
          createdBy: 'admin',
          dedupeKey: `cust-ver-${customerMobile}-${autoIssuedReceiptId || record.paymentReference || Date.now()}`,
        }),
        customerEmailPromise,
      ]);

      return NextResponse.json({
        success: true,
        record,
        receiptId: autoIssuedReceiptId,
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

      await restoreDeletedCustomer({ name: customerName, mobile: customerMobile }).catch(() => {});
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
            title: `Subscription Activated: ${customerName}`,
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
      const failRemarks = body.adminRemarks || 'Payment not received by Stuvvy Admin. Marked Payment Failed.';
      const record = await upsertRegistrationStatus({
        customerName,
        customerMobile,
        planName,
        paymentState: 'payment_failed',
        subscriptionState: 'inactive',
        adminRemarks: failRemarks,
        source: 'admin',
      });

      await recordGatewayPaymentEvent({
        orderId: record.paymentReference || record.id,
        customerName,
        customerMobile,
        planName,
        amount: String(record.paymentAmount || '0'),
        paymentMethod: record.paymentMethod || 'UPI QR',
        upiVpa: record.upiVpa || 'dustinty1126@okhdfcbank',
        utrReference: record.paymentReference,
        stage: 'payment_failed',
        note: failRemarks,
      }).catch(() => {});

      invalidateCustomersCache();
      after(async () => {
        await dispatchAdminNotification({
          category: 'payment',
          priority: 'urgent',
          createdBy: 'admin',
          title: `Payment Marked Failed: ${customerName}`,
          message: `${customerName} (+91 ${customerMobile}) ${planName} marked Payment Failed (${failRemarks}).`,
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
        message: `Marked payment failed for ${customerName}. Customer notified & excluded from Active Plans.`,
      });
    }

    if (action === 'mark_payment_pending') {
      const pendRemarks = body.adminRemarks || 'Settlement still pending bank confirmation. Checked by Admin.';
      const record = await upsertRegistrationStatus({
        customerName,
        customerMobile,
        planName,
        paymentState: 'payment_pending',
        subscriptionState: 'inactive',
        adminRemarks: pendRemarks,
        source: 'admin',
      });

      invalidateCustomersCache();
      return NextResponse.json({
        success: true,
        record,
        message: `Updated ${customerName} to Payment Pending (${pendRemarks}).`,
      });
    }

    if (action === 'reject_registration') {
      const rejRemarks = body.adminRemarks || 'Registration & payment rejected by Admin';
      const record = await upsertRegistrationStatus({
        customerName,
        customerMobile,
        planName,
        paymentState: (body.paymentState || 'payment_failed') as RegistrationStatusOverride['paymentState'],
        subscriptionState: 'rejected',
        adminRemarks: rejRemarks,
        source: 'admin',
      });

      await recordGatewayPaymentEvent({
        orderId: record.paymentReference || record.id,
        customerName,
        customerMobile,
        planName,
        amount: String(record.paymentAmount || '0'),
        paymentMethod: record.paymentMethod || 'UPI QR',
        upiVpa: record.upiVpa || 'dustinty1126@okhdfcbank',
        utrReference: record.paymentReference,
        stage: 'payment_failed',
        note: rejRemarks,
      }).catch(() => {});

      invalidateCustomersCache();
      after(async () => {
        await dispatchAdminNotification({
          category: 'subscription',
          priority: 'normal',
          createdBy: 'admin',
          title: `Registration Rejected: ${customerName}`,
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

    if (action === 'update_gym_commission') {
      const commStatus = body.gymCommissionStatus === 'paid' ? 'paid' : 'pending';
      const commAmount =
        body.gymCommissionAmount !== undefined && Number.isFinite(Number(body.gymCommissionAmount))
          ? Math.max(0, Number(body.gymCommissionAmount))
          : undefined;
      const commRef = body.gymCommissionRef ? String(body.gymCommissionRef).trim() : undefined;
      const nowIso = new Date().toISOString();
      const record = await upsertRegistrationStatus({
        customerName,
        customerMobile,
        planName,
        referredByGym: true,
        gymCommissionStatus: commStatus,
        gymCommissionAmount: commAmount,
        gymCommissionRef: commRef,
        gymCommissionPaidAt: commStatus === 'paid' ? nowIso : undefined,
        source: 'admin',
        actorName: 'Stuvvy Admin',
      });
      return NextResponse.json({
        success: true,
        record,
        message:
          commStatus === 'paid'
            ? `Marked gym commission PAID${commAmount ? ` (₹${commAmount})` : ''} for ${record.gymName || customerName}.`
            : `Updated gym commission to Pending for ${record.gymName || customerName}.`,
      });
    }

    if (action === 'sync_all_paid') {
      const store = await getRegistrationStatusStore(true);
      const paidRecords = Object.values(store.records || {}).filter(
        (r) => r && r.paymentState === 'payment_verified' && r.subscriptionState !== 'rejected'
      );
      let syncedCount = 0;
      let skippedCount = 0;
      for (const rec of paidRecords) {
        const res = await syncRegistrationToGoogleSheetWebhook(rec);
        if (res.status === 'synced') syncedCount++;
        else if (res.status === 'skipped') skippedCount++;
      }
      return NextResponse.json({
        success: true,
        syncedCount,
        skippedCount,
        totalPaid: paidRecords.length,
        webhookConfigured: Boolean(process.env.GOOGLE_SHEET_WEBHOOK_URL),
        message:
          !process.env.GOOGLE_SHEET_WEBHOOK_URL
            ? 'Set GOOGLE_SHEET_WEBHOOK_URL to auto-push rows to your Google Sheet, or export CSV directly.'
            : `Synced ${syncedCount} of ${paidRecords.length} paid records to Google Sheet.`,
      });
    }

    if (action === 'delete_registration') {
      await Promise.all([
        markCustomerDeleted({
          name: customerName || customerMobile,
          mobile: customerMobile,
          deletedBy: 'Admin',
          reason: body.reason || 'Deleted from Admin Pending/Approved Queue',
        }),
        removeRegistrationOverrideForCustomer(customerName, customerMobile).catch(() => false),
      ]);
      invalidateCustomersCache();

      return NextResponse.json({
        success: true,
        message: `Deleted ${customerName || customerMobile} from Pending, Approved, and Subscriber lists.`,
      });
    }

    if (action === 'admin_edit_subscription') {
      const nextName = customerName || String(body.originalCustomerName || '').trim();
      const nextMobile = normalizeMobile(customerMobile || body.originalCustomerMobile || '');
      if (!nextName || nextMobile.length < 10) {
        return NextResponse.json(
          { success: false, error: 'Valid customer name and 10-digit mobile number are required.' },
          { status: 400 }
        );
      }

      const nextMeals =
        Array.isArray(body.requestedMeals) && body.requestedMeals.length > 0
          ? body.requestedMeals
          : ['Breakfast', 'Lunch', 'Dinner'];
      const nextPayState = (body.paymentState || 'payment_verified') as RegistrationStatusOverride['paymentState'];
      const nextSubState = (body.subscriptionState || (nextPayState === 'payment_verified' ? 'active' : 'inactive')) as RegistrationStatusOverride['subscriptionState'];

      if (nextPayState === 'payment_verified') {
        await restoreDeletedCustomer({ name: nextName, mobile: nextMobile }).catch(() => {});
      }

      const record = await upsertRegistrationStatus({
        customerName: nextName,
        customerMobile: nextMobile,
        originalCustomerName: body.originalCustomerName ? String(body.originalCustomerName).trim() : undefined,
        originalCustomerMobile: body.originalCustomerMobile ? String(body.originalCustomerMobile).trim() : undefined,
        dob: body.dob !== undefined ? String(body.dob).trim() : undefined,
        email: body.email !== undefined ? String(body.email).trim() : undefined,
        address: body.address !== undefined ? String(body.address).trim() : undefined,
        secondaryAddress: body.secondaryAddress !== undefined ? String(body.secondaryAddress).trim() : undefined,
        sameLocationForAllMeals:
          body.sameLocationForAllMeals !== undefined ? Boolean(body.sameLocationForAllMeals) : undefined,
        mealDeliveryLocations:
          body.mealDeliveryLocations && typeof body.mealDeliveryLocations === 'object'
            ? body.mealDeliveryLocations
            : undefined,
        locality: body.locality !== undefined ? String(body.locality).trim() : undefined,
        planName,
        requestedMeals: nextMeals,
        startDate: body.startDate ? String(body.startDate).trim() : undefined,
        paymentAmount: body.paymentAmount !== undefined ? String(body.paymentAmount).trim() : undefined,
        hasInsulatedLunchBox:
          body.hasInsulatedLunchBox !== undefined ? Boolean(body.hasInsulatedLunchBox) : undefined,
        lunchBoxDeposit:
          body.lunchBoxDeposit !== undefined ? Number(body.lunchBoxDeposit) || 0 : undefined,
        subscriberType: body.subscriberType ? String(body.subscriberType).trim() : undefined,
        previousPlan: body.previousPlan ? String(body.previousPlan).trim() : undefined,
        paymentState: nextPayState,
        subscriptionState: nextSubState,
        paymentMethod: body.paymentMethod ? String(body.paymentMethod).trim() : undefined,
        paymentReference: body.paymentReference !== undefined ? String(body.paymentReference).trim() : undefined,
        adminRemarks: body.adminRemarks !== undefined ? String(body.adminRemarks).trim() : undefined,
        clearAdminRemarks: body.adminRemarks === '',
        referredByGym: body.referredByGym !== undefined ? Boolean(body.referredByGym) : undefined,
        gymName: body.gymName !== undefined ? String(body.gymName).trim() : undefined,
        gymLocation: body.gymLocation !== undefined ? String(body.gymLocation).trim() : undefined,
        restDay: body.restDay !== undefined ? String(body.restDay).trim() : undefined,
        source: 'admin',
        actorName: 'Stuvvy Admin',
      });

      invalidateCustomersCache();

      const auditNote =
        body.modificationSummary ||
        `Admin updated: ${record.planName} (${nextMeals.join(', ')}) • ₹${record.paymentAmount || '0'}`;

      await recordGatewayPaymentEvent({
        orderId: record.paymentReference || record.id,
        customerName: record.customerName,
        customerMobile: record.customerMobile,
        planName: record.planName,
        amount: String(record.paymentAmount || '0'),
        paymentMethod: record.paymentMethod || 'Admin Adjustment',
        upiVpa: record.upiVpa || 'dustinty1126@okhdfcbank',
        utrReference: record.paymentReference,
        stage:
          nextPayState === 'payment_verified'
            ? 'payment_verified'
            : nextPayState === 'payment_failed'
            ? 'payment_failed'
            : 'payment_submitted',
        note: auditNote,
      }).catch(() => {});

      after(async () => {
        const jobs: Array<Promise<any>> = [
          syncRegistrationToGoogleSheetWebhook(record).catch(() => {}),
        ];
        if (body.notifyCustomer && nextPayState === 'payment_verified' && nextSubState === 'active') {
          jobs.push(
            dispatchCustomerNotification({
              customerMobile: record.customerMobile,
              customerName: record.customerName,
              category: 'announcement',
              title: `Plan Updated: ${record.planName}`,
              message: `Your subscription has been updated to ${record.planName} (${nextMeals.join(', ')}) starting ${record.startDate || 'now'}. Happy Fooding!`,
              actionUrl: '/#calendar-schedule',
              createdBy: 'admin',
              dedupeKey: `adm-edit-${record.customerMobile}-${record.planName}-${nextMeals.join('')}-${Date.now().toString(36)}`,
            })
          );
        }
        await Promise.allSettled(jobs);
      });

      return NextResponse.json({
        success: true,
        record,
        message: `Updated ${record.customerName} (${record.planName} • ${nextMeals.join(', ')}) across Portal, Dispatches & Sheet Sync.`,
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
