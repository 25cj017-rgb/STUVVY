import { fetchCustomersFromSource } from './customerSheets';
import { getNotificationsForCustomer } from './notificationStorage';
import { getCustomerReceiptsByMobile, getReceiptLedgerStore } from './paymentReceiptStorage';
import { areCustomerNamesMatching, makeCustomerKey } from '@/utils/customerMatching';
import { isCancelledOrderStatus } from '@/utils/cancellationUtils';
import { formatStandardDate, parseDateFlexible } from '@/utils/subscriptionUtils';
import {
  deduplicatePastSubscriptions,
  deriveReceiptStatusLabel,
  findMatchingSentReceiptForCustomer,
  normalizeReceiptSubscriptionStatus,
  resolvePriorBoxDepositEligibility,
  type PastPaymentReceiptReference,
  type PastSubscriptionReceiptItem,
  type PriorBoxDepositInfo,
  type ReceiptSubscriptionStatus,
} from '@/utils/paymentReceiptUtils';

/**
 * Resolves live Cancelled / Closed status and Refunded Amount for a receipt using
 * explicit stored flags, Cancellation Storage records, and Google Sheets status.
 */
export function resolveReceiptLifecycleStatus(params: {
  mobile: string;
  customerName?: string;
  planName?: string;
  validityDisplay?: string;
  storedStatus?: string;
  storedRefundedAmount?: number;
  storedTransferredFromName?: string;
  storedTransferredFromMobile?: string;
  storedTransferredAt?: string;
  cancellationRecords?: Record<string, any>;
  customers?: any[];
}): {
  subscriptionStatus: ReceiptSubscriptionStatus;
  refundedAmount: number;
  statusLabel: string;
  transferredFromName?: string;
  transferredFromMobile?: string;
  transferredAt?: string;
} {
  const cleanMob = (params.mobile || '').replace(/\D/g, '').slice(-10);
  const custName = (params.customerName || '').trim();
  const explicitStored = normalizeReceiptSubscriptionStatus(params.storedStatus);
  let refundedAmount = Math.max(0, Math.round(Number(params.storedRefundedAmount || 0)));

  const matchedCust = (params.customers || []).find((c: any) => {
    const cMob = (c.mobileNo || '').replace(/\D/g, '').slice(-10);
    if (!cleanMob || cMob !== cleanMob) return false;
    return !custName || areCustomerNamesMatching(c.name || '', custName);
  });

  const resolvedTransferName =
    (params.storedTransferredFromName || '').trim() ||
    (matchedCust?.transferredFromName || '').trim() ||
    undefined;
  const resolvedTransferMobile =
    (params.storedTransferredFromMobile || '').replace(/\D/g, '').slice(-10) ||
    (matchedCust?.transferredFromMobile || '').replace(/\D/g, '').slice(-10) ||
    undefined;
  const rawTransferAt =
    (params.storedTransferredAt || '').trim() ||
    (matchedCust?.transferredAt ? String(matchedCust.transferredAt).trim() : '');
  const resolvedTransferAt = rawTransferAt ? formatStandardDate(rawTransferAt) : undefined;
  const transferMeta = resolvedTransferName
    ? {
        transferredFromName: resolvedTransferName,
        transferredFromMobile: resolvedTransferMobile,
        transferredAt: resolvedTransferAt,
      }
    : {};

  const cRecords = params.cancellationRecords || {};
  const cKey = custName && cleanMob ? makeCustomerKey(custName, cleanMob) : '';
  const cancelRec =
    (cKey ? cRecords[cKey] : undefined) ||
    Object.values(cRecords).find(
      (r: any) =>
        r &&
        String(r.customerMobile || '').replace(/\D/g, '').slice(-10) === cleanMob &&
        (!custName || areCustomerNamesMatching(r.customerName || '', custName))
    );

  // If explicitly saved as cancelled or closed on the receipt, honor it (and enrich refund if missing)
  if (explicitStored === 'cancelled') {
    if (refundedAmount === 0 && cancelRec?.status === 'cancelled') {
      refundedAmount = Math.max(0, Math.round(Number(cancelRec.refundableAmount || 0)));
    }
    return {
      subscriptionStatus: 'cancelled',
      refundedAmount,
      statusLabel: deriveReceiptStatusLabel('cancelled', refundedAmount),
      ...transferMeta,
    };
  }

  const targetPlanLow = (params.planName || '').trim().toLowerCase();
  const targetValNorm = (params.validityDisplay || '').toLowerCase().replace(/\s+/g, ' ').trim();

  // Check active cancellation record for the latest/matching plan
  if (cancelRec?.status === 'cancelled') {
    const cancelPlanLow = String(cancelRec.planName || '').trim().toLowerCase();
    const cancelMatchesPlan =
      !targetPlanLow ||
      !cancelPlanLow ||
      cancelPlanLow === targetPlanLow ||
      targetPlanLow.includes(cancelPlanLow) ||
      cancelPlanLow.includes(targetPlanLow);

    if (cancelMatchesPlan) {
      if (refundedAmount === 0) {
        refundedAmount = Math.max(0, Math.round(Number(cancelRec.refundableAmount || 0)));
      }
      return {
        subscriptionStatus: 'cancelled',
        refundedAmount,
        statusLabel: deriveReceiptStatusLabel('cancelled', refundedAmount),
        ...transferMeta,
      };
    }
  }

  if (matchedCust) {
    const sheetHistory = Array.isArray(matchedCust.subscriptionHistory)
      ? matchedCust.subscriptionHistory
      : [];
    const matchingHist = sheetHistory.find((entry: any) => {
      if (!entry) return false;
      const ePlan = String(entry.plan || '').trim().toLowerCase();
      const sD = entry.startDate ? formatStandardDate(String(entry.startDate)) : '';
      const eD = entry.endDate ? formatStandardDate(String(entry.endDate)) : '';
      const eVal = (sD && eD ? `${sD} to ${eD}` : sD).toLowerCase().replace(/\s+/g, ' ').trim();
      if (targetValNorm && eVal && (targetValNorm === eVal || (sD && targetValNorm.includes(sD.toLowerCase())))) {
        return !targetPlanLow || !ePlan || ePlan === targetPlanLow || targetPlanLow.includes(ePlan) || ePlan.includes(targetPlanLow);
      }
      return false;
    });

    if (matchingHist) {
      if (isCancelledOrderStatus(matchingHist.orderStatus)) {
        return {
          subscriptionStatus: 'cancelled',
          refundedAmount,
          statusLabel: deriveReceiptStatusLabel('cancelled', refundedAmount),
          ...transferMeta,
        };
      }
      if (matchingHist.isClosed || normalizeReceiptSubscriptionStatus(matchingHist.orderStatus) === 'closed') {
        return {
          subscriptionStatus: 'closed',
          refundedAmount,
          statusLabel: deriveReceiptStatusLabel('closed', refundedAmount),
          ...transferMeta,
        };
      }
    }

    if (isCancelledOrderStatus(matchedCust.orderStatus) || matchedCust.isAccountCancelled) {
      return {
        subscriptionStatus: 'cancelled',
        refundedAmount,
        statusLabel: deriveReceiptStatusLabel('cancelled', refundedAmount),
        ...transferMeta,
      };
    }
    if (matchedCust.isClosed || normalizeReceiptSubscriptionStatus(matchedCust.orderStatus) === 'closed') {
      return {
        subscriptionStatus: 'closed',
        refundedAmount,
        statusLabel: deriveReceiptStatusLabel('closed', refundedAmount),
        ...transferMeta,
      };
    }
  }

  if (explicitStored === 'closed') {
    return {
      subscriptionStatus: 'closed',
      refundedAmount,
      statusLabel: deriveReceiptStatusLabel('closed', refundedAmount),
      ...transferMeta,
    };
  }

  return {
    subscriptionStatus: 'active',
    refundedAmount,
    statusLabel: deriveReceiptStatusLabel('active', refundedAmount),
    ...transferMeta,
  };
}

/**
 * Resolves a subscriber's past subscription cycles and prior Payment Receipt IDs (RCPT-...)
 * from Google Sheets history, signed receipt ledger, and issued receipt notifications.
 */
export async function resolveSubscriberContinuityHistory(params: {
  mobile: string;
  customerName?: string;
  excludeReceiptId?: string;
  excludeStartDate?: string;
  providedPastSubscriptions?: PastSubscriptionReceiptItem[];
  providedPastReceipts?: PastPaymentReceiptReference[];
}): Promise<{
  pastSubscriptions: PastSubscriptionReceiptItem[];
  pastReceipts: PastPaymentReceiptReference[];
  priorDeposit: PriorBoxDepositInfo | null;
  matchedCustomer: any | null;
}> {
  const cleanMob = (params.mobile || '').replace(/\D/g, '').slice(-10);
  const custName = (params.customerName || '').trim();
  const excludeUpper = (params.excludeReceiptId || '').trim().toUpperCase();

  if (!cleanMob) {
    return {
      pastSubscriptions: params.providedPastSubscriptions || [],
      pastReceipts: params.providedPastReceipts || [],
      priorDeposit: null,
      matchedCustomer: null,
    };
  }

  const [ledgerRecords, notifResult, customerData, fullLedgerStore] = await Promise.all([
    getCustomerReceiptsByMobile(cleanMob, custName),
    getNotificationsForCustomer(cleanMob, custName),
    fetchCustomersFromSource().catch(() => ({ customers: [] as any[] })),
    getReceiptLedgerStore(true).catch(() => ({ receipts: {} as Record<string, any> })),
  ]);

  const revokedReceiptIds = new Set<string>(
    Object.values(fullLedgerStore.receipts || {})
      .filter((r: any) => Boolean(r?.revoked && r?.receiptId))
      .map((r: any) => String(r.receiptId).trim().toUpperCase())
  );

  const matchedCustomer =
    (customerData.customers || []).find((c: any) => {
      const cMob = (c.mobileNo || '').replace(/\D/g, '').slice(-10);
      if (cMob !== cleanMob) return false;
      return !custName || areCustomerNamesMatching(c.name || '', custName);
    }) || null;

  // 1. Aggregate prior Payment Receipt IDs (RCPT-...) excluding the current receipt and any revoked/duplicate copies
  const activeLedgerReceiptsList = ledgerRecords.map((lr) => lr.receipt);
  const receiptMap = new Map<string, PastPaymentReceiptReference & { validityDisplay?: string; sortDateMs?: number }>();
  for (const rec of ledgerRecords) {
    const rid = rec.receipt.receiptId.trim().toUpperCase();
    if (!rid || rid === excludeUpper || revokedReceiptIds.has(rid)) continue;
    const cycleStart = (rec.receipt.validityDisplay || '').split(/\s+to\s+/i)[0] || rec.receipt.receiptDateDisplay;
    receiptMap.set(rid, {
      receiptId: rid,
      receiptDateDisplay: rec.receipt.receiptDateDisplay,
      planName: rec.receipt.planName,
      totalPaid: rec.receipt.totalPaid,
      paymentMode: rec.receipt.paymentMode,
      securityCode: rec.securityCode,
      validityDisplay: rec.receipt.validityDisplay,
      sortDateMs: parseDateFlexible(cycleStart || rec.issuedAt || '').getTime(),
    });
  }

  for (const n of notifResult.notifications || []) {
    const titleMatch = (n.title || '').match(/Payment Receipt\s+(RCPT-[A-Z0-9-]+)/i);
    if (!titleMatch) continue;
    const rid = titleMatch[1].trim().toUpperCase();
    if (!rid || rid === excludeUpper || revokedReceiptIds.has(rid) || receiptMap.has(rid)) continue;

    const amtMatch = `${n.title} ${n.message}`.match(/₹\s*([\d,]+)/);
    const parsedPaid = amtMatch ? Math.round(Number(amtMatch[1].replace(/,/g, ''))) : 0;
    const forMatch = (n.message || '').match(/for\s+(.+?)\s*\(([^)]+)\)\s+via\s+([^(]+)/i);
    const planName = (forMatch?.[1] || 'Meal Subscription').trim();
    const validityRaw = (forMatch?.[2] || '').trim();
    const [notifStart] = validityRaw.split(/\s+to\s+/i).map((s: string) => s.trim());
    const paymentMode = (forMatch?.[3] || 'UPI').trim();
    const dateDisplay = n.createdAt ? formatStandardDate(n.createdAt.slice(0, 10)) : '';

    // Never resurrect a notification receipt if an active ledger receipt (including excludeUpper) already covers this cycle
    if (
      findMatchingSentReceiptForCustomer({
        mobile: cleanMob,
        customerName: n.customerName || custName || matchedCustomer?.name || '',
        planName,
        startDate: notifStart || undefined,
        totalPaid: parsedPaid,
        issuedReceipts: activeLedgerReceiptsList,
      }).matchedReceipt
    ) {
      continue;
    }

    receiptMap.set(rid, {
      receiptId: rid,
      receiptDateDisplay: dateDisplay || 'Prior Issue',
      planName,
      totalPaid: parsedPaid,
      paymentMode,
      validityDisplay: validityRaw || undefined,
      sortDateMs: parseDateFlexible(notifStart || n.createdAt || '').getTime(),
    });
  }

  const sheetHistory = Array.isArray(matchedCustomer?.subscriptionHistory)
    ? matchedCustomer.subscriptionHistory
    : [];

  // Deduplicate receipts covering the exact same subscription cycle (keep newest non-revoked)
  const dedupedRecList: Array<PastPaymentReceiptReference & { validityDisplay?: string; sortDateMs?: number }> = [];
  for (const candidate of receiptMap.values()) {
    const [cStart] = (candidate.validityDisplay || '').split(/\s+to\s+/i).map((s) => s.trim());
    const dupIdx = dedupedRecList.findIndex((existing) =>
      Boolean(
        findMatchingSentReceiptForCustomer({
          mobile: cleanMob,
          customerName: custName || matchedCustomer?.name || '',
          planName: candidate.planName || 'Meal Plan',
          startDate: cStart || candidate.receiptDateDisplay || '',
          totalPaid: Number(candidate.totalPaid || 0),
          issuedReceipts: [
            {
              receiptId: existing.receiptId,
              stuvvyPassId: `STV-2026-${cleanMob.slice(-4)}`,
              customerName: custName || matchedCustomer?.name || '',
              customerMobile: cleanMob,
              planName: existing.planName || 'Meal Plan',
              validityDisplay: existing.validityDisplay || '',
              totalPaid: Number(existing.totalPaid || 0),
              paymentMode: existing.paymentMode || 'UPI',
              paymentReference: 'Verified Settlement',
              receiptDateDisplay: existing.receiptDateDisplay || '',
            },
          ],
        }).matchedReceipt
      )
    );
    if (dupIdx === -1) {
      dedupedRecList.push(candidate);
    }
  }

  const pastReceiptsWithValidity = dedupedRecList;
  const pastReceipts: PastPaymentReceiptReference[] = pastReceiptsWithValidity.map(
    ({ validityDisplay: _v, sortDateMs: _s, ...rest }) => rest
  );

  // 2. Aggregate past subscriptions from matchedCustomer.subscriptionHistory + provided items
  const subList: PastSubscriptionReceiptItem[] = [];
  const seenSubKeys = new Set<string>();

  // Earlier entries (everything except the latest active cycle unless explicitly closed)
  const earlierSheetEntries = sheetHistory.filter((entry: any, idx: number) => {
    if (!entry) return false;
    return entry.isClosed || idx < sheetHistory.length - 1;
  });

  for (const entry of earlierSheetEntries) {
    const sDate = entry.startDate ? formatStandardDate(String(entry.startDate)) : '';
    const eDate = entry.endDate ? formatStandardDate(String(entry.endDate)) : '';
    const validity = sDate && eDate ? `${sDate} to ${eDate}` : sDate || 'Prior Cycle';
    const amt = Number(String(entry.paymentAmount || '0').replace(/[^\d]/g, '') || 0);
    const key = `${(entry.plan || '').toLowerCase()}|${validity}`;
    if (seenSubKeys.has(key)) continue;
    seenSubKeys.add(key);

    // Match prior receipt ONLY if its validity window actually corresponds to this past cycle (never attach current cycle's receipt)
    const normVal = validity.toLowerCase().replace(/\s+/g, ' ');
    const matchingRec = pastReceiptsWithValidity.find((pr) => {
      if (!pr.validityDisplay) return false;
      const prNorm = pr.validityDisplay.toLowerCase().replace(/\s+/g, ' ');
      return prNorm === normVal || (sDate && prNorm.includes(sDate.toLowerCase()));
    });

    subList.push({
      planName: entry.plan || 'Meal Plan',
      validityDisplay: validity,
      amountPaid: amt > 0 ? amt : undefined,
      status: entry.isClosed ? 'Completed' : entry.orderStatus || 'Previous Cycle',
      pastReceiptId: matchingRec?.receiptId,
    });
  }

  for (const provided of params.providedPastSubscriptions || []) {
    if (!provided.planName) continue;
    subList.push(provided);
  }

  const dedupedSubList = deduplicatePastSubscriptions(subList);

  const priorDeposit = resolvePriorBoxDepositEligibility({
    issuedReceipts: ledgerRecords.map((lr) => ({
      receiptId: lr.receipt.receiptId,
      stuvvyPassId: lr.receipt.stuvvyPassId,
      customerName: lr.receipt.customerName,
      customerMobile: lr.receipt.customerMobile,
      planName: lr.receipt.planName,
      validityDisplay: lr.receipt.validityDisplay,
      planAmount: lr.receipt.planAmount,
      lunchBoxDeposit: lr.receipt.lunchBoxDeposit,
      totalPaid: lr.receipt.totalPaid,
      paymentMode: lr.receipt.paymentMode,
      paymentReference: lr.receipt.paymentReference,
      receiptDateDisplay: lr.receipt.receiptDateDisplay,
      refundedAmount: lr.receipt.refundedAmount,
      issuedAt: lr.issuedAt,
    })),
    pastSubscriptions: sheetHistory.map((h: any) => ({
      planName: h.plan,
      requestedMeals: h.requestedMeals,
      startDate: h.startDate,
      purchaseDate: h.purchaseDate,
      paymentAmount: h.paymentAmount,
      orderStatus: h.orderStatus,
      isClosed: h.isClosed,
    })),
    excludeReceiptId: excludeUpper,
    excludeStartDate: params.excludeStartDate,
  });

  if (priorDeposit && !priorDeposit.receiptId && pastReceipts.length > 0) {
    priorDeposit.receiptId = pastReceipts[pastReceipts.length - 1]?.receiptId;
  }

  return {
    pastSubscriptions: dedupedSubList,
    pastReceipts,
    priorDeposit,
    matchedCustomer,
  };
}
