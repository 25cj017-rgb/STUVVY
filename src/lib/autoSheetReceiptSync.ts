import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { fetchCustomersFromSource, type CustomerRow } from './customerSheets';
import { derivePaymentStateFromRaw } from '@/utils/operationalEligibility';
import {
  getReceiptLedgerStore,
  saveIssuedReceiptToLedger,
  signOfficialReceipt,
} from './paymentReceiptStorage';
import { resolveSubscriberContinuityHistory } from './paymentReceiptHistory';
import { getSavedCancellationStore } from './cancellationStorage';
import {
  dispatchCustomerNotification,
  getNotificationStore,
} from './notificationStorage';
import { dispatchAdminNotification } from './adminNotificationStorage';
import { isRealCustomerEmail, sendStuvvyTransactionalEmail } from './freeOtpSender';
import { isCancelledOrderStatus } from '@/utils/cancellationUtils';
import { areCustomerNamesMatching, makeCustomerKey } from '@/utils/customerMatching';
import {
  buildPaymentReceiptData,
  buildPaymentReceiptEmailPayload,
  findMatchingSentReceiptForCustomer,
  splitReceiptPlanAndBoxDeposit,
  type IssuedReceiptSummary,
} from '@/utils/paymentReceiptUtils';

function normalizePlanFamilyForAuto(plan?: string): string {
  const low = (plan || '').trim().toLowerCase();
  if (low.includes('protein')) return 'protein';
  if (low.includes('3+1') || low.includes('3plus1') || low.includes('pass')) return '3+1';
  if (low.includes('month')) return 'monthly';
  if (low.includes('week')) return 'weekly';
  if (low.includes('daily') || low.includes('149')) return 'daily';
  return low || 'plan';
}

/**
 * Generates a deterministic Receipt ID per subscriber + plan family + start date so concurrent
 * serverless workers never produce two different receipt IDs for the same PAID sheet row.
 */
export function generateDeterministicAutoReceiptId(params: {
  mobile: string;
  planName: string;
  startIso: string;
}): string {
  const cleanMob = (params.mobile || '').replace(/\D/g, '').slice(-10);
  const compactDate = (params.startIso || '').replace(/[^0-9]/g, '').slice(0, 8) || '20261231';
  const hash = crypto
    .createHash('sha1')
    .update(`${cleanMob}|${normalizePlanFamilyForAuto(params.planName)}|${params.startIso}`)
    .digest('hex')
    .toUpperCase()
    .slice(0, 4);
  return `RCPT-${compactDate}-${hash}`;
}
import {
  formatStandardDate,
  getPlanDurationDays,
  parseDateFlexible,
} from '@/utils/subscriptionUtils';

function toLocalIsoDate(dt: Date): string {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyAutoReceiptSyncInFlight: Promise<number> | undefined;
  // eslint-disable-next-line no-var
  var __stuvvyLastAutoReceiptSyncAt: number | undefined;
}

function getTodayIstIso(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '12';
  const d = parts.find((p) => p.type === 'day')?.value || '31';
  return `${y}-${m}-${d}`;
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!m) return isoDate;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

export function buildIssuedReceiptsSummaryList(
  ledgerReceipts: Record<string, any>,
  notifications: any[]
): IssuedReceiptSummary[] {
  const list: IssuedReceiptSummary[] = [];
  const seenIds = new Set<string>();

  for (const entry of Object.values(ledgerReceipts || {})) {
    if (!entry) continue;
    const rid = String(entry.receiptId || '').trim().toUpperCase();
    if (entry.revoked) {
      if (rid) seenIds.add(rid);
      continue;
    }
    if (!rid || seenIds.has(rid)) continue;
    seenIds.add(rid);
    list.push({
      receiptId: rid,
      stuvvyPassId: entry.stuvvyPassId,
      customerName: entry.customerName,
      customerMobile: String(entry.customerMobile || '').replace(/\D/g, '').slice(-10),
      planName: entry.planName,
      validityDisplay: entry.validityDisplay,
      planAmount: entry.planAmount,
      lunchBoxDeposit: entry.lunchBoxDeposit,
      priorDepositAmount: entry.priorDepositAmount,
      priorDepositPaidDate: entry.priorDepositPaidDate,
      priorDepositReceiptId: entry.priorDepositReceiptId,
      isDepositCarriedForward: entry.isDepositCarriedForward,
      totalPaid: entry.totalPaid,
      paymentMode: entry.paymentMode,
      paymentReference: entry.paymentReference,
      receiptDateDisplay: entry.receiptDateDisplay,
      refundedAmount: entry.refundedAmount,
      issuedAt: entry.issuedAt,
    });
  }

  for (const n of notifications || []) {
    const titleMatch = String(n?.title || '').match(/Payment Receipt\s+(RCPT-[A-Z0-9-]+)/i);
    if (!titleMatch) continue;
    const rid = titleMatch[1].trim().toUpperCase();
    if (!rid || seenIds.has(rid)) continue;
    seenIds.add(rid);

    const cleanMob = String(n.customerMobile || '').replace(/\D/g, '').slice(-10);
    const amtMatch = `${n.title} ${n.message}`.match(/₹\s*([\d,]+)/);
    const parsedPaid = amtMatch ? Math.round(Number(amtMatch[1].replace(/,/g, ''))) : 0;
    const forMatch = String(n.message || '').match(
      /for\s+(.+?)\s*\(([^)]+)\)(?:\s+via\s+([^(]+))?/i
    );
    const planName = (forMatch?.[1] || 'Meal Subscription').trim();
    const validityDisplay = (forMatch?.[2] || '').trim();
    if (
      findMatchingSentReceiptForCustomer({
        mobile: cleanMob,
        customerName: n.customerName,
        planName,
        totalPaid: parsedPaid,
        issuedReceipts: list,
      }).matchedReceipt
    ) {
      continue;
    }
    list.push({
      receiptId: rid,
      stuvvyPassId: `STV-2026-${cleanMob.slice(-4) || '0000'}`,
      customerName: n.customerName || 'Valued Subscriber',
      customerMobile: cleanMob,
      planName,
      validityDisplay,
      totalPaid: parsedPaid,
      paymentMode: (forMatch?.[3] || 'UPI').trim(),
      paymentReference: 'Verified Settlement',
      receiptDateDisplay: n.createdAt ? formatStandardDate(n.createdAt.slice(0, 10)) : '',
      issuedAt: n.createdAt,
    });
  }

  return list;
}

/**
 * Pure filter selecting PAID Google Sheet / Registration rows (including Admin copy-pasted
 * Renewal or Reactivation rows) that do not yet have an issued receipt for their cycle.
 */
export function selectSheetRowsEligibleForAutoReceipt(params: {
  customers: CustomerRow[];
  issuedReceipts: IssuedReceiptSummary[];
  cancellationRecords?: Record<string, any>;
  todayIso?: string;
  targetMobile?: string;
}): CustomerRow[] {
  const todayIso = params.todayIso || getTodayIstIso();
  const minWindowIso = addDaysIso(todayIso, -15);
  const targetMob = (params.targetMobile || '').replace(/\D/g, '').slice(-10);
  const cancelRecords = params.cancellationRecords || {};
  const eligible: CustomerRow[] = [];

  for (const row of params.customers || []) {
    const cleanMob = (row.mobileNo || '').replace(/\D/g, '').slice(-10);
    if (cleanMob.length !== 10 || !(row.name || '').trim()) continue;
    if (targetMob && cleanMob !== targetMob) continue;

    const payState = derivePaymentStateFromRaw(row.paymentStatus, row.paymentAmount, row.orderStatus);
    if (payState !== 'payment_verified') continue;

    const orderLow = (row.orderStatus || '').trim().toLowerCase();
    if (
      isCancelledOrderStatus(row.orderStatus) ||
      orderLow.includes('reject') ||
      orderLow.includes('closed') ||
      orderLow.includes('cancel')
    ) {
      continue;
    }

    const custKey = makeCustomerKey(row.name, cleanMob);
    const cancelRec =
      cancelRecords[custKey] ||
      Object.values(cancelRecords).find(
        (r: any) =>
          r &&
          String(r.customerMobile || '').replace(/\D/g, '').slice(-10) === cleanMob &&
          areCustomerNamesMatching(r.customerName || '', row.name)
      );
    if (cancelRec?.status === 'cancelled') continue;

    const totalPaid = Math.round(
      Number(String(row.paymentAmount || '0').replace(/[^0-9.]/g, '') || 0)
    );
    if (totalPaid <= 0) continue;

    const startRaw = row.startDate || row.purchaseDate || '';
    const startDt = parseDateFlexible(startRaw || todayIso);
    const startIso = toLocalIsoDate(startDt);
    const duration = getPlanDurationDays(row.plan || 'Monthly Plan');
    const endIso = addDaysIso(startIso, Math.max(0, duration - 1));
    const purchIso = row.purchaseDate ? toLocalIsoDate(parseDateFlexible(row.purchaseDate)) : '';

    // Only auto-issue for currently active or recently started/renewed cycles
    if (endIso < todayIso && startIso < minWindowIso && (!purchIso || purchIso < minWindowIso)) {
      continue;
    }

    const existingMatch = findMatchingSentReceiptForCustomer({
      mobile: cleanMob,
      customerName: row.name,
      planName: row.plan || 'Monthly Plan',
      startDate: row.startDate || startIso,
      totalPaid,
      issuedReceipts: params.issuedReceipts,
    });
    if (existingMatch.matchedReceipt) continue;

    eligible.push(row);
  }

  return eligible;
}

/**
 * Automatically issues & delivers signed Payment Receipts for any active/renewed/reactivated
 * Google Sheet rows whose Payment Status is PAID and that have not yet received a receipt
 * for that cycle (even when Admin copy-pastes an old sheet row without manually running Receipt UI).
 */
export async function syncPaidSheetReceiptsIfNeeded(options?: {
  targetMobile?: string;
  force?: boolean;
  sendEmails?: boolean;
}): Promise<number> {
  const targetMob = (options?.targetMobile || '').replace(/\D/g, '').slice(-10);
  const now = Date.now();

  if (
    !options?.force &&
    !targetMob &&
    globalThis.__stuvvyLastAutoReceiptSyncAt &&
    now - globalThis.__stuvvyLastAutoReceiptSyncAt < 30000
  ) {
    return 0;
  }

  if (!targetMob && globalThis.__stuvvyAutoReceiptSyncInFlight) {
    return globalThis.__stuvvyAutoReceiptSyncInFlight;
  }

  const runSync = async (): Promise<number> => {
    try {
      const [{ customers }, ledgerStore, notifStore, cancelStore] = await Promise.all([
        fetchCustomersFromSource({ forceFresh: Boolean(options?.force) }),
        getReceiptLedgerStore(true),
        getNotificationStore().catch(() => ({ notifications: [] as any[] })),
        getSavedCancellationStore().catch(() => ({ records: {}, events: [] })),
      ]);

      const issuedSummaries = buildIssuedReceiptsSummaryList(
        ledgerStore.receipts || {},
        notifStore.notifications || []
      );
      const todayIso = getTodayIstIso();
      const candidates = selectSheetRowsEligibleForAutoReceipt({
        customers,
        issuedReceipts: issuedSummaries,
        cancellationRecords: cancelStore.records || {},
        todayIso,
        targetMobile: targetMob || undefined,
      });

      if (candidates.length === 0) {
        if (!targetMob) globalThis.__stuvvyLastAutoReceiptSyncAt = Date.now();
        return 0;
      }

      let issuedCount = 0;
      const emailCutoffIso = addDaysIso(todayIso, -14);

      for (const row of candidates) {
        const cleanMob = (row.mobileNo || '').replace(/\D/g, '').slice(-10);
        const totalPaid = Math.round(
          Number(String(row.paymentAmount || '0').replace(/[^0-9.]/g, '') || 0)
        );
        const planName = (row.plan || 'Monthly Plan').trim();
        const reqMeals =
          Array.isArray(row.requestedMeals) && row.requestedMeals.length > 0
            ? row.requestedMeals
            : ['Breakfast', 'Lunch', 'Dinner'];

        const startIso = row.startDate
          ? toLocalIsoDate(parseDateFlexible(row.startDate))
          : todayIso;
        const duration = getPlanDurationDays(planName);
        const endIso = addDaysIso(startIso, Math.max(0, duration - 1));

        const continuity = await resolveSubscriberContinuityHistory({
          mobile: cleanMob,
          customerName: row.name,
          excludeStartDate: startIso,
        });

        const hasPriorDeposit = Boolean(continuity.priorDeposit && continuity.priorDeposit.amount > 0);
        const split = splitReceiptPlanAndBoxDeposit({
          planName,
          requestedMeals: reqMeals,
          totalPaid,
          hasInsulatedLunchBox: Boolean(row.hasInsulatedLunchBox),
          lunchBoxDeposit: row.lunchBoxDeposit,
          hasPriorDepositPaid: hasPriorDeposit,
        });

        const receiptId = generateDeterministicAutoReceiptId({
          mobile: cleanMob,
          planName,
          startIso,
        });

        // Re-check fresh cloud ledger immediately before issuing so concurrent lambdas stay idempotent
        const freshLedger = await getReceiptLedgerStore(true);
        if (freshLedger.receipts?.[receiptId] && !freshLedger.receipts[receiptId].revoked) {
          continue;
        }
        const alreadyInFresh = findMatchingSentReceiptForCustomer({
          mobile: cleanMob,
          customerName: row.name,
          planName,
          startDate: startIso,
          totalPaid,
          issuedReceipts: Object.values(freshLedger.receipts || {})
            .filter((e) => e && !e.revoked)
            .map((e) => ({
              receiptId: e.receiptId,
              stuvvyPassId: e.stuvvyPassId,
              customerName: e.customerName,
              customerMobile: e.customerMobile,
              planName: e.planName,
              validityDisplay: e.validityDisplay,
              totalPaid: e.totalPaid,
              paymentMode: e.paymentMode,
              paymentReference: e.paymentReference,
              receiptDateDisplay: e.receiptDateDisplay,
              issuedAt: e.issuedAt,
            })),
        });
        if (alreadyInFresh.matchedReceipt) continue;

        const unsigned = buildPaymentReceiptData({
          customerName: row.name,
          customerMobile: cleanMob,
          receiptId,
          customerEmail: row.email || '',
          customerAddress: row.address || 'Coimbatore, Tamil Nadu',
          planName,
          requestedMeals: reqMeals,
          startDate: startIso,
          endDate: endIso,
          planAmount: split.planAmount,
          lunchBoxDeposit: split.lunchBoxDeposit,
          priorDepositAmount:
            split.lunchBoxDeposit === 0 && continuity.priorDeposit
              ? continuity.priorDeposit.amount
              : undefined,
          priorDepositPaidDate:
            split.lunchBoxDeposit === 0 && continuity.priorDeposit
              ? continuity.priorDeposit.paidDateDisplay
              : undefined,
          priorDepositReceiptId:
            split.lunchBoxDeposit === 0 && continuity.priorDeposit
              ? continuity.priorDeposit.receiptId
              : undefined,
          isDepositCarriedForward:
            split.lunchBoxDeposit === 0 && Boolean(continuity.priorDeposit),
          totalPaid: split.totalPaid,
          paymentMode: 'UPI / Verified Sheet',
          paymentReference: 'Verified Sheet PAID',
          subscriptionStatus: 'active',
          transferredFromName: row.transferredFromName,
          transferredFromMobile: row.transferredFromMobile,
          transferredAt: row.transferredAt,
          notes: continuity.priorDeposit && split.lunchBoxDeposit === 0
            ? `Renewal / Reactivation verified automatically. Prior ₹${continuity.priorDeposit.amount} box deposit (paid ${continuity.priorDeposit.paidDateDisplay}${continuity.priorDeposit.receiptId ? ` • ${continuity.priorDeposit.receiptId}` : ''}) stays active & eligible on cancellation.`
            : undefined,
          pastSubscriptions: continuity.pastSubscriptions,
          pastReceipts: continuity.pastReceipts,
        });

        const signed = signOfficialReceipt(unsigned);
        const receipt = {
          ...unsigned,
          securityCode: signed.securityCode,
          verificationUrl: signed.verificationUrl,
        };

        await saveIssuedReceiptToLedger(receipt, signed);
        issuedCount++;

        let qrDataUri: string | undefined;
        try {
          qrDataUri = await QRCode.toDataURL(signed.verificationUrl, {
            width: 160,
            margin: 1,
            color: { dark: '#0B261A', light: '#FFFFFF' },
          });
        } catch {}

        const purchIso = row.purchaseDate
          ? toLocalIsoDate(parseDateFlexible(row.purchaseDate))
          : '';
        const shouldSendEmail =
          options?.sendEmails !== false &&
          isRealCustomerEmail(receipt.customerEmail) &&
          (startIso >= emailCutoffIso || (purchIso && purchIso >= emailCutoffIso));

        let emailStatus: string = 'skipped';
        if (shouldSendEmail) {
          const emailPayload = buildPaymentReceiptEmailPayload(
            receipt,
            'https://stuvvy.in/stuvvy-full-logo.png',
            qrDataUri
          );
          const emailRes = await sendStuvvyTransactionalEmail({
            to: receipt.customerEmail,
            toName: receipt.customerName,
            subject: emailPayload.subject,
            text: emailPayload.text,
            html: emailPayload.html,
            eventType: 'stuvvy_payment_receipt_auto',
            metadata: {
              receiptId: receipt.receiptId,
              securityCode: receipt.securityCode,
              customerMobile: receipt.customerMobile,
              totalPaid: receipt.totalPaid,
              planName: receipt.planName,
            },
          }).catch(() => ({ sent: false, reason: 'email error' }));
          emailStatus = emailRes.sent ? 'sent' : emailRes.reason || 'not_configured';
        }

        await Promise.allSettled([
          dispatchCustomerNotification({
            customerMobile: receipt.customerMobile,
            customerName: receipt.customerName,
            category: 'announcement',
            title: `Payment Receipt ${receipt.receiptId}: ₹${receipt.totalPaid.toLocaleString('en-IN')} Paid`,
            message: `Verified receipt (${receipt.securityCode}) auto-issued for ${receipt.planName} (${receipt.validityDisplay}).`,
            actionUrl: '/#subscription-logs',
            createdBy: 'system',
            dedupeKey: `auto-rcpt-cust-${cleanMob}-${startIso}`,
          }),
          dispatchAdminNotification({
            category: 'payment',
            priority: 'normal',
            createdBy: 'system',
            title: `Auto-Sent Receipt (Sheet PAID): ${receipt.customerName}`,
            message: `Detected PAID status in Google Sheet for ${receipt.customerName} (${receipt.planName} • ${receipt.validityDisplay}). Auto-issued ${receipt.receiptId} (${receipt.totalPaid.toLocaleString('en-IN')} INR • Email: ${emailStatus}).`,
            dedupeKey: `auto-rcpt-${cleanMob}-${startIso}`,
            metadata: {
              customerName: receipt.customerName,
              customerMobile: receipt.customerMobile,
              planName: receipt.planName,
              targetScreen: 'pending-registrations',
            },
          }),
        ]);
      }

      if (!targetMob) globalThis.__stuvvyLastAutoReceiptSyncAt = Date.now();
      return issuedCount;
    } catch (err) {
      console.warn('Auto sheet receipt sync error:', err);
      return 0;
    }
  };

  if (targetMob) {
    return runSync();
  }

  const inFlight = runSync().finally(() => {
    globalThis.__stuvvyAutoReceiptSyncInFlight = undefined;
  });
  globalThis.__stuvvyAutoReceiptSyncInFlight = inFlight;
  return inFlight;
}
