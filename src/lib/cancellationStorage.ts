import fs from 'fs';
import path from 'path';
import os from 'os';
import { fetchGistJsonFile, patchGistJsonFile } from '@/lib/gistClient';
import { mutateDeliveryLogs } from '@/lib/deliveryStorage';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { makeCustomerKey, areCustomerNamesMatching } from '@/utils/customerMatching';
import {
  evaluateCancellationEligibility,
  isCancelledOrderStatus,
} from '@/utils/cancellationUtils';

import { getCustomerReceiptsByMobile } from './paymentReceiptStorage';
import { resolvePriorBoxDepositEligibility } from '@/utils/paymentReceiptUtils';

export interface SubscriptionCancellationRecord {
  id: string;
  customerKey: string; // normalized NAME_MOBILE
  customerName: string;
  customerMobile: string;
  planName: string;
  startDate: string;
  endDate?: string;
  paidAmount: number;
  hasInsulatedLunchBox?: boolean;
  tiffinBoxDeposit?: number;
  isDepositCarriedForward?: boolean;
  priorDepositPaidDate?: string;
  priorDepositReceiptId?: string;
  subscriptionCharge?: number;
  refundableAmount?: number;
  status: 'cancelled' | 'reactivated';
  performedBy: 'customer' | 'admin' | 'sheet';
  performerName: string;
  daysCompleted: number;
  hasCrossedFiveDays: boolean;
  isRefundEligible: boolean;
  nonRefundableAmount: number;
  acknowledgedNonRefundable: boolean;
  reason: string;
  cancelledAt: string;
  reactivatedAt?: string;
  reactivatedBy?: string;
  sheetSynced?: boolean;
}

export interface CancellationAuditEvent {
  id: string;
  customerKey: string;
  customerName: string;
  customerMobile: string;
  planName: string;
  actionType:
    | 'customer_cancelled'
    | 'admin_cancelled'
    | 'admin_reactivated'
    | 'customer_retained'
    | 'sheet_cancelled';
  performedBy: 'customer' | 'admin' | 'sheet';
  performerName: string;
  daysCompleted: number;
  hasCrossedFiveDays: boolean;
  isRefundEligible: boolean;
  hasInsulatedLunchBox?: boolean;
  tiffinBoxDeposit?: number;
  subscriptionCharge?: number;
  refundableAmount?: number;
  nonRefundableAmount: number;
  acknowledgedNonRefundable: boolean;
  reason: string;
  createdAt: string;
}

export interface CancellationStoreData {
  records: Record<string, SubscriptionCancellationRecord>; // keyed by customerKey or mobile
  events: CancellationAuditEvent[];
}

const REPO_CANCEL_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_cancellations.json');
const TMP_CANCEL_PATH = path.join(os.tmpdir(), 'stuvvy_cancellations.json');

const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyCancellationStore: CancellationStoreData | undefined;
}

export function normalizeMobile(m?: string): string {
  if (!m) return '';
  return m.replace(/\D/g, '').slice(-10);
}

export async function fetchCancellationStoreFromCloud(): Promise<CancellationStoreData | null> {
  if (!GIST_ID) return null;
  const parsed = await fetchGistJsonFile<any>({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: 'stuvvy_cancellations.json',
  });
  if (parsed && typeof parsed === 'object') {
    return {
      records: parsed.records || {},
      events: parsed.events || [],
    };
  }
  return null;
}

export async function saveCancellationStoreToCloud(store: CancellationStoreData): Promise<boolean> {
  return patchGistJsonFile({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: 'stuvvy_cancellations.json',
    data: store,
  });
}

export async function getSavedCancellationStore(): Promise<CancellationStoreData> {
  const cloud = await fetchCancellationStoreFromCloud();
  if (cloud) {
    globalThis.__stuvvyCancellationStore = cloud;
    try {
      fs.writeFileSync(TMP_CANCEL_PATH, JSON.stringify(cloud, null, 2), 'utf-8');
    } catch {}
    return cloud;
  }

  if (globalThis.__stuvvyCancellationStore && typeof globalThis.__stuvvyCancellationStore === 'object') {
    return globalThis.__stuvvyCancellationStore;
  }

  try {
    if (fs.existsSync(TMP_CANCEL_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(TMP_CANCEL_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        const store: CancellationStoreData = {
          records: parsed.records || {},
          events: parsed.events || [],
        };
        globalThis.__stuvvyCancellationStore = store;
        return store;
      }
    }
  } catch {}

  try {
    if (fs.existsSync(REPO_CANCEL_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(REPO_CANCEL_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        const store: CancellationStoreData = {
          records: parsed.records || {},
          events: parsed.events || [],
        };
        globalThis.__stuvvyCancellationStore = store;
        return store;
      }
    }
  } catch {}

  const fresh: CancellationStoreData = { records: {}, events: [] };
  globalThis.__stuvvyCancellationStore = fresh;
  return fresh;
}

export async function saveCancellationStore(store: CancellationStoreData): Promise<void> {
  globalThis.__stuvvyCancellationStore = store;
  const json = JSON.stringify(store, null, 2);

  try {
    fs.writeFileSync(TMP_CANCEL_PATH, json, 'utf-8');
  } catch {}

  try {
    fs.writeFileSync(REPO_CANCEL_PATH, json, 'utf-8');
  } catch {}

  await saveCancellationStoreToCloud(store);
}

/**
 * Integrates any pre-existing "Cancelled" Order status rows from the live Google Sheet / CSV
 * with interactive Customer & Admin cancellation records (giving precedence to explicit admin reactivations
 * or latest interactive cancellations).
 */
export async function getMergedCancellationStore(): Promise<CancellationStoreData> {
  const store = await getSavedCancellationStore();
  const mergedRecords: Record<string, SubscriptionCancellationRecord> = { ...(store.records || {}) };
  const events: CancellationAuditEvent[] = [...(store.events || [])];

  try {
    const { allSubmissions, customers } = await fetchCustomersFromSource();
    const listToCheck = allSubmissions.length > 0 ? allSubmissions : customers;

    for (const row of listToCheck) {
      if (!isCancelledOrderStatus(row.orderStatus)) continue;
      const cleanMob = normalizeMobile(row.mobileNo);
      if (!cleanMob) continue;
      const custKey = makeCustomerKey(row.name, cleanMob);

      // Look for an existing record matching this customer (by customerKey or name+mobile)
      const existing =
        mergedRecords[custKey] ||
        Object.values(mergedRecords).find(
          (r) =>
            r.customerMobile === cleanMob &&
            areCustomerNamesMatching(r.customerName, row.name)
        );

      // Respect explicit admin reactivation if it happened AFTER purchase/sheet record
      if (existing) {
        if (!existing.sheetSynced) {
          mergedRecords[existing.customerKey] = {
            ...existing,
            sheetSynced: true,
          };
        }
        continue;
      }

      const evalInfo = evaluateCancellationEligibility(row.startDate, row.paymentAmount, {
        hasInsulatedLunchBox: row.hasInsulatedLunchBox,
        lunchBoxDeposit: row.lunchBoxDeposit,
        planName: row.plan,
      });
      const sheetRecord: SubscriptionCancellationRecord = {
        id: `CAN-SHEET-${custKey}`,
        customerKey: custKey,
        customerName: row.name,
        customerMobile: cleanMob,
        planName: row.plan || 'Monthly Plan',
        startDate: row.startDate || evalInfo.startDateStr,
        paidAmount: evalInfo.paidAmountNumber,
        hasInsulatedLunchBox: evalInfo.hasInsulatedLunchBox,
        tiffinBoxDeposit: evalInfo.tiffinBoxDeposit,
        subscriptionCharge: evalInfo.subscriptionCharge,
        refundableAmount: evalInfo.refundableAmount,
        status: 'cancelled',
        performedBy: 'sheet',
        performerName: 'Google Sheet Status',
        daysCompleted: evalInfo.daysCompleted,
        hasCrossedFiveDays: evalInfo.hasCrossedFiveDays,
        isRefundEligible: evalInfo.isRefundEligible,
        nonRefundableAmount: evalInfo.nonRefundableAmount,
        acknowledgedNonRefundable: true,
        reason: `Marked "${row.orderStatus}" in Stuvvy Google Sheet`,
        cancelledAt: row.purchaseDate || new Date().toISOString(),
        sheetSynced: true,
      };
      mergedRecords[custKey] = sheetRecord;

      const sheetEvtId = `CAN-EVT-SHEET-${custKey}`;
      if (!events.some((e) => e.id === sheetEvtId)) {
        events.push({
          id: sheetEvtId,
          customerKey: custKey,
          customerName: row.name,
          customerMobile: cleanMob,
          planName: row.plan || 'Monthly Plan',
          actionType: 'sheet_cancelled',
          performedBy: 'sheet',
          performerName: 'Google Sheet Status',
          daysCompleted: evalInfo.daysCompleted,
          hasCrossedFiveDays: evalInfo.hasCrossedFiveDays,
          isRefundEligible: evalInfo.isRefundEligible,
          hasInsulatedLunchBox: evalInfo.hasInsulatedLunchBox,
          tiffinBoxDeposit: evalInfo.tiffinBoxDeposit,
          subscriptionCharge: evalInfo.subscriptionCharge,
          refundableAmount: evalInfo.refundableAmount,
          nonRefundableAmount: evalInfo.nonRefundableAmount,
          acknowledgedNonRefundable: true,
          reason: `Imported "${row.orderStatus}" status from Sheet`,
          createdAt: new Date().toISOString(),
        });
      }
    }
  } catch (err) {
    console.warn('Notice: Could not merge Google Sheet cancellations:', err);
  }

  events.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return { records: mergedRecords, events };
}

export function findActiveCancellationForCustomer(
  records: Record<string, SubscriptionCancellationRecord>,
  customerName?: string,
  customerMobile?: string
): SubscriptionCancellationRecord | null {
  const cleanMob = normalizeMobile(customerMobile);
  if (!cleanMob) return null;

  const custKey = customerName ? makeCustomerKey(customerName, cleanMob) : '';
  if (custKey && records[custKey]) {
    return records[custKey].status === 'cancelled' ? records[custKey] : null;
  }

  const matched = Object.values(records).find((r) => {
    if (r.customerMobile !== cleanMob) return false;
    if (!customerName) return true;
    return areCustomerNamesMatching(r.customerName, customerName);
  });

  if (matched && matched.status === 'cancelled') {
    return matched;
  }
  return null;
}

/**
 * Optional webhook push to update the old Google Sheet if GOOGLE_SHEETS_WEBHOOK_URL is configured.
 */
async function syncCancellationToGoogleSheetWebhook(record: SubscriptionCancellationRecord): Promise<boolean> {
  const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL || '';
  if (!webhookUrl) return false;
  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: record.status === 'cancelled' ? 'cancel_subscription' : 'reactivate_subscription',
        customerName: record.customerName,
        customerMobile: record.customerMobile,
        planName: record.planName,
        startDate: record.startDate,
        orderStatus: record.status === 'cancelled' ? 'Cancelled' : 'On going',
        performedBy: record.performedBy,
        performerName: record.performerName,
        daysCompleted: record.daysCompleted,
        isRefundEligible: record.isRefundEligible,
        nonRefundableAmount: record.nonRefundableAmount,
        reason: record.reason,
        timestamp: new Date().toISOString(),
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn('Notice: Google Sheet webhook update skipped/failed:', err);
    return false;
  }
}

export async function recordSubscriptionCancellation(params: {
  customerName: string;
  customerMobile: string;
  planName: string;
  startDate: string;
  endDate?: string;
  paidAmount?: string | number;
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
  performedBy: 'customer' | 'admin';
  performerName: string;
  acknowledgedNonRefundable: boolean;
  reason?: string;
}): Promise<{ record: SubscriptionCancellationRecord; event: CancellationAuditEvent; store: CancellationStoreData }> {
  const store = await getSavedCancellationStore();
  const cleanMob = normalizeMobile(params.customerMobile);
  const custKey = makeCustomerKey(params.customerName, cleanMob);
  const nowIso = new Date().toISOString();

  // Resolve tiffin box deposit from live customer sheet & prior receipts (carry-forward support for renewals/reactivations)
  let resolvedHasBox = params.hasInsulatedLunchBox;
  let resolvedDeposit = params.lunchBoxDeposit;
  let carriedForwardDeposit: number | undefined;
  let priorDepositPaidDate: string | undefined;
  let priorDepositReceiptId: string | undefined;

  try {
    const [{ allSubmissions, customers }, ledgerRecs] = await Promise.all([
      fetchCustomersFromSource(),
      getCustomerReceiptsByMobile(cleanMob, params.customerName).catch(() => []),
    ]);
    const matched = [...(allSubmissions || []), ...(customers || [])]
      .reverse()
      .find(
        (r) =>
          normalizeMobile(r.mobileNo) === cleanMob &&
          areCustomerNamesMatching(r.name, params.customerName)
      );
    if (matched) {
      if (resolvedHasBox === undefined) resolvedHasBox = matched.hasInsulatedLunchBox;
      if (resolvedDeposit === undefined) resolvedDeposit = matched.lunchBoxDeposit;
    }

    const priorInfo = resolvePriorBoxDepositEligibility({
      issuedReceipts: ledgerRecs.map((lr) => ({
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
      pastSubscriptions: Array.isArray(matched?.subscriptionHistory)
        ? matched.subscriptionHistory.map((h: any) => ({
            planName: h.plan,
            requestedMeals: h.requestedMeals,
            startDate: h.startDate,
            purchaseDate: h.purchaseDate,
            paymentAmount: h.paymentAmount,
            orderStatus: h.orderStatus,
            isClosed: h.isClosed,
          }))
        : [],
      excludeStartDate: params.startDate,
    });

    if (priorInfo && priorInfo.amount > 0) {
      carriedForwardDeposit = priorInfo.amount;
      priorDepositPaidDate = priorInfo.paidDateDisplay;
      priorDepositReceiptId = priorInfo.receiptId;
    }
  } catch {}

  const evalInfo = evaluateCancellationEligibility(params.startDate, params.paidAmount, {
    hasInsulatedLunchBox: resolvedHasBox,
    lunchBoxDeposit: resolvedDeposit,
    carriedForwardDeposit,
    priorDepositPaidDate,
    priorDepositReceiptId,
    planName: params.planName,
  });
  const reasonStr = (params.reason || '').trim() || 'Requested subscription cancellation';

  const record: SubscriptionCancellationRecord = {
    id: `CAN-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    customerKey: custKey,
    customerName: params.customerName,
    customerMobile: cleanMob,
    planName: params.planName,
    startDate: params.startDate || evalInfo.startDateStr,
    endDate: params.endDate,
    paidAmount: evalInfo.paidAmountNumber,
    hasInsulatedLunchBox: evalInfo.hasInsulatedLunchBox,
    tiffinBoxDeposit: evalInfo.tiffinBoxDeposit,
    ...(evalInfo.isDepositCarriedForward
      ? {
          isDepositCarriedForward: true,
          priorDepositPaidDate: evalInfo.priorDepositPaidDate,
          priorDepositReceiptId: evalInfo.priorDepositReceiptId,
        }
      : {}),
    subscriptionCharge: evalInfo.subscriptionCharge,
    refundableAmount: evalInfo.refundableAmount,
    status: 'cancelled',
    performedBy: params.performedBy,
    performerName: params.performerName,
    daysCompleted: evalInfo.daysCompleted,
    hasCrossedFiveDays: evalInfo.hasCrossedFiveDays,
    isRefundEligible: evalInfo.isRefundEligible,
    nonRefundableAmount: evalInfo.nonRefundableAmount,
    acknowledgedNonRefundable: Boolean(params.acknowledgedNonRefundable),
    reason: reasonStr,
    cancelledAt: nowIso,
    sheetSynced: false,
  };

  const sheetOk = await syncCancellationToGoogleSheetWebhook(record);
  if (sheetOk) {
    record.sheetSynced = true;
  }

  store.records[custKey] = record;

  const evt: CancellationAuditEvent = {
    id: `CAN-EVT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    customerKey: custKey,
    customerName: params.customerName,
    customerMobile: cleanMob,
    planName: params.planName,
    actionType: params.performedBy === 'admin' ? 'admin_cancelled' : 'customer_cancelled',
    performedBy: params.performedBy,
    performerName: params.performerName,
    daysCompleted: evalInfo.daysCompleted,
    hasCrossedFiveDays: evalInfo.hasCrossedFiveDays,
    isRefundEligible: evalInfo.isRefundEligible,
    hasInsulatedLunchBox: evalInfo.hasInsulatedLunchBox,
    tiffinBoxDeposit: evalInfo.tiffinBoxDeposit,
    subscriptionCharge: evalInfo.subscriptionCharge,
    refundableAmount: evalInfo.refundableAmount,
    nonRefundableAmount: evalInfo.nonRefundableAmount,
    acknowledgedNonRefundable: Boolean(params.acknowledgedNonRefundable),
    reason: reasonStr,
    createdAt: nowIso,
  };

  store.events.unshift(evt);
  if (store.events.length > 500) {
    store.events = store.events.slice(0, 500);
  }

  await saveCancellationStore(store);

  // Also halt any pending/out_for_delivery logs for today onward atomically
  try {
    const todayStr = evalInfo.todayIstStr;
    const label = params.performedBy === 'admin' ? 'Stuvvy Admin' : 'Customer';
    await mutateDeliveryLogs((logs) => {
      let changed = false;
      const updatedLogs = logs.map((l) => {
        const lMob = normalizeMobile(l.customerMobile);
        if (
          lMob === cleanMob &&
          areCustomerNamesMatching(l.customerName, params.customerName) &&
          l.date >= todayStr &&
          (l.status === 'pending' || l.status === 'out_for_delivery')
        ) {
          changed = true;
          return {
            ...l,
            status: 'paused' as const,
            issueReason: `Subscription Cancelled by ${label} (${reasonStr})`,
            markedBy: params.performedBy,
            updatedAt: nowIso,
          };
        }
        return l;
      });
      return { nextLogs: changed ? updatedLogs : logs, result: changed };
    });
  } catch (err) {
    console.warn('Notice: Could not update dispatch logs after cancellation:', err);
  }

  return { record, event: evt, store };
}

export async function reactivateCancelledSubscription(params: {
  customerName: string;
  customerMobile: string;
  planName?: string;
  startDate?: string;
  paidAmount?: string | number;
  adminName?: string;
  actor?: 'customer' | 'admin';
  reason?: string;
}): Promise<{ record: SubscriptionCancellationRecord; event: CancellationAuditEvent; store: CancellationStoreData }> {
  const store = await getSavedCancellationStore();
  const cleanMob = normalizeMobile(params.customerMobile);
  const custKey = makeCustomerKey(params.customerName, cleanMob);
  const nowIso = new Date().toISOString();
  const isCustomerActor = params.actor === 'customer';
  const performerName = isCustomerActor
    ? `Customer (${params.customerName})`
    : params.adminName || 'Stuvvy Admin';
  const reasonStr =
    (params.reason || '').trim() ||
    (isCustomerActor
      ? 'Customer retained subscription (undid mistaken cancellation)'
      : 'Admin retained & reactivated subscription');

  const existing =
    store.records[custKey] ||
    Object.values(store.records).find(
      (r) =>
        r.customerMobile === cleanMob &&
        areCustomerNamesMatching(r.customerName, params.customerName)
    );

  const evalInfo = evaluateCancellationEligibility(params.startDate || existing?.startDate, params.paidAmount || existing?.paidAmount);

  const record: SubscriptionCancellationRecord = {
    ...(existing || {
      id: `CAN-${Date.now()}`,
      customerKey: custKey,
      customerName: params.customerName,
      customerMobile: cleanMob,
      planName: params.planName || 'Monthly Plan',
      startDate: params.startDate || evalInfo.startDateStr,
      paidAmount: evalInfo.paidAmountNumber,
      performedBy: isCustomerActor ? ('customer' as const) : ('admin' as const),
      performerName,
      daysCompleted: evalInfo.daysCompleted,
      hasCrossedFiveDays: evalInfo.hasCrossedFiveDays,
      isRefundEligible: evalInfo.isRefundEligible,
      nonRefundableAmount: evalInfo.nonRefundableAmount,
      acknowledgedNonRefundable: true,
      cancelledAt: nowIso,
    }),
    status: 'reactivated',
    reactivatedAt: nowIso,
    reactivatedBy: performerName,
    reason: reasonStr,
  };

  store.records[custKey] = record;

  const evt: CancellationAuditEvent = {
    id: `CAN-EVT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    customerKey: custKey,
    customerName: params.customerName,
    customerMobile: cleanMob,
    planName: record.planName,
    actionType: isCustomerActor ? 'customer_retained' : 'admin_reactivated',
    performedBy: isCustomerActor ? 'customer' : 'admin',
    performerName,
    daysCompleted: record.daysCompleted,
    hasCrossedFiveDays: record.hasCrossedFiveDays,
    isRefundEligible: record.isRefundEligible,
    nonRefundableAmount: record.nonRefundableAmount,
    acknowledgedNonRefundable: true,
    reason: reasonStr,
    createdAt: nowIso,
  };

  store.events.unshift(evt);
  if (store.events.length > 500) {
    store.events = store.events.slice(0, 500);
  }

  await saveCancellationStore(store);
  await syncCancellationToGoogleSheetWebhook(record);

  // Restore any upcoming/today dispatch logs that were paused specifically by cancellation atomically
  try {
    const todayStr = evalInfo.todayIstStr;
    await mutateDeliveryLogs((logs) => {
      let changed = false;
      const restoredLogs = logs.map((l) => {
        const lMob = normalizeMobile(l.customerMobile);
        if (
          lMob === cleanMob &&
          areCustomerNamesMatching(l.customerName, params.customerName) &&
          l.date >= todayStr &&
          l.status === 'paused' &&
          (l.issueReason || '').toLowerCase().includes('subscription cancelled')
        ) {
          changed = true;
          return {
            ...l,
            status: 'pending' as const,
            issueReason: undefined,
            markedBy: isCustomerActor ? ('customer' as const) : ('admin' as const),
            updatedAt: nowIso,
          };
        }
        return l;
      });
      return { nextLogs: changed ? restoredLogs : logs, result: changed };
    });
  } catch (err) {
    console.warn('Notice: Could not restore dispatch logs after retention:', err);
  }

  return { record, event: evt, store };
}
