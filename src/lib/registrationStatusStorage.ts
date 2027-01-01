import fs from 'fs';
import path from 'path';
import os from 'os';
import { fetchGistJsonFile, patchGistJsonFile } from '@/lib/gistClient';
import {
  RegistrationStatusOverride,
  PaymentVerificationState,
  SubscriptionActivationState,
  GatewayPaymentEventRecord,
  GatewayPaymentStage,
  MealDeliveryLocations,
  formatMealLocationsSummary,
} from '@/utils/operationalEligibility';
import { makeCustomerKey, areCustomerNamesMatching, isTestCustomerName } from '@/utils/customerMatching';

export interface RegistrationStatusStoreData {
  records: Record<string, RegistrationStatusOverride>; // keyed by customerKey or registration id
  paymentEvents?: GatewayPaymentEventRecord[];
  updatedAt: string;
}

const REG_GIST_FILE = 'stuvvy_registration_statuses.json';
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || '';
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const UPSTASH_REG_KEY = 'stuvvy_registrations_store_v1';
const TMP_REG_PATH = path.join(os.tmpdir(), 'stuvvy_registration_statuses.json');
const REPO_REG_PATH = path.join(process.cwd(), 'src', 'data', 'registration_statuses.json');

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyRegStatusStore: RegistrationStatusStoreData | undefined;
  // eslint-disable-next-line no-var
  var __stuvvyRegMutationQueue: Promise<unknown> | undefined;
}

function emptyStore(): RegistrationStatusStoreData {
  return { records: {}, paymentEvents: [], updatedAt: new Date().toISOString() };
}

function normalizeStore(raw: any): RegistrationStatusStoreData {
  return {
    records: raw && typeof raw.records === 'object' && raw.records ? raw.records : {},
    paymentEvents: Array.isArray(raw?.paymentEvents) ? raw.paymentEvents : [],
    updatedAt: raw?.updatedAt || new Date().toISOString(),
  };
}

async function fetchFromUpstash(): Promise<RegistrationStatusStoreData | null> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const res = await fetch(`${UPSTASH_URL}/get/${UPSTASH_REG_KEY}`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.result) return null;
    const parsed = typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
    return parsed ? normalizeStore(parsed) : null;
  } catch {
    return null;
  }
}

async function saveToUpstash(store: RegistrationStatusStoreData): Promise<boolean> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return false;
  try {
    const res = await fetch(`${UPSTASH_URL}/set/${UPSTASH_REG_KEY}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(store),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function fetchFromCloud(forceFresh = false): Promise<RegistrationStatusStoreData | null> {
  const parsed = await fetchGistJsonFile<any>({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: REG_GIST_FILE,
    forceFresh,
  });
  return parsed ? normalizeStore(parsed) : null;
}

async function syncToCloud(store: RegistrationStatusStoreData): Promise<boolean> {
  return patchGistJsonFile({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: REG_GIST_FILE,
    data: store,
  });
}

export async function getRegistrationStatusStore(forceFresh = false): Promise<RegistrationStatusStoreData> {
  const upstash = await fetchFromUpstash();
  if (upstash) {
    globalThis.__stuvvyRegStatusStore = upstash;
    try {
      fs.writeFileSync(TMP_REG_PATH, JSON.stringify(upstash, null, 2), 'utf-8');
    } catch {}
    return upstash;
  }

  const cloud = await fetchFromCloud(forceFresh);
  if (cloud) {
    globalThis.__stuvvyRegStatusStore = cloud;
    try {
      fs.writeFileSync(TMP_REG_PATH, JSON.stringify(cloud, null, 2), 'utf-8');
    } catch {}
    return cloud;
  }

  if (!forceFresh && globalThis.__stuvvyRegStatusStore) {
    return globalThis.__stuvvyRegStatusStore;
  }

  for (const p of [TMP_REG_PATH, REPO_REG_PATH]) {
    try {
      if (fs.existsSync(p)) {
        const store = normalizeStore(JSON.parse(fs.readFileSync(p, 'utf-8')));
        globalThis.__stuvvyRegStatusStore = store;
        return store;
      }
    } catch {}
  }

  const fresh = emptyStore();
  globalThis.__stuvvyRegStatusStore = fresh;
  return fresh;
}

export async function saveRegistrationStatusStore(store: RegistrationStatusStoreData): Promise<void> {
  const next: RegistrationStatusStoreData = {
    ...store,
    updatedAt: new Date().toISOString(),
  };
  globalThis.__stuvvyRegStatusStore = next;
  const json = JSON.stringify(next, null, 2);

  try {
    fs.writeFileSync(TMP_REG_PATH, json, 'utf-8');
  } catch {}
  try {
    const dir = path.dirname(REPO_REG_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(REPO_REG_PATH, json, 'utf-8');
  } catch {}

  const remoteConfigured = Boolean((UPSTASH_URL && UPSTASH_TOKEN) || (GIST_ID && GITHUB_TOKEN));
  const [upstashOk, cloudOk] = await Promise.all([
    saveToUpstash(next).catch(() => false),
    syncToCloud(next).catch(() => false),
  ]);
  if (remoteConfigured && !upstashOk && !cloudOk) {
    throw new Error('Could not persist registration update to cloud storage.');
  }
}

function mutateRegistrationStore<T>(
  mutator: (store: RegistrationStatusStoreData) => Promise<T> | T
): Promise<T> {
  const prev = globalThis.__stuvvyRegMutationQueue || Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(async () => {
      const store = await getRegistrationStatusStore(true);
      const res = await mutator(store);
      await saveRegistrationStatusStore(store);
      return res;
    });
  globalThis.__stuvvyRegMutationQueue = next.catch(() => undefined);
  return next;
}

export function findRegistrationOverrideForCustomer(
  records: Record<string, RegistrationStatusOverride>,
  name?: string,
  mobile?: string
): RegistrationStatusOverride | null {
  const cleanMob = String(mobile || '').replace(/\D/g, '').slice(-10);
  if (!cleanMob) return null;
  const cleanName = String(name || '').trim();
  const key = makeCustomerKey(cleanName, cleanMob);
  if (records[key]) return records[key];
  const byMatch = Object.values(records).find(
    (r) => r.customerMobile === cleanMob && (!cleanName || areCustomerNamesMatching(r.customerName, cleanName))
  );
  if (byMatch) return byMatch;
  // Never leak another person's override on a shared mobile when caller provided a distinct name
  if (cleanName) return null;
  return Object.values(records).find((r) => r.customerMobile === cleanMob) || null;
}

export async function upsertRegistrationStatus(input: {
  customerName: string;
  customerMobile: string;
  originalCustomerName?: string;
  originalCustomerMobile?: string;
  dob?: string;
  email?: string;
  address?: string;
  secondaryAddress?: string;
  sameLocationForAllMeals?: boolean;
  mealDeliveryLocations?: MealDeliveryLocations;
  locality?: string;
  planName: string;
  requestedMeals?: string[];
  startDate?: string;
  purchaseDate?: string;
  paymentAmount?: string;
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
  subscriberType?: string;
  previousPlan?: string;
  howHeard?: string;
  paymentState?: PaymentVerificationState;
  subscriptionState?: SubscriptionActivationState;
  paymentMethod?: string;
  upiVpa?: string;
  paymentReference?: string;
  receiptNote?: string;
  adminRemarks?: string;
  clearAdminRemarks?: boolean;
  referredByGym?: boolean;
  gymName?: string;
  gymLocation?: string;
  restDay?: string;
  gymCommissionStatus?: 'pending' | 'paid';
  gymCommissionAmount?: number;
  gymCommissionPaidAt?: string;
  gymCommissionRef?: string;
  source?: 'checkout' | 'sheet_override' | 'admin';
  actorName?: string;
}): Promise<RegistrationStatusOverride> {
  return mutateRegistrationStore((store) => {
    const cleanMob = String(input.customerMobile || '').replace(/\D/g, '').slice(-10);
    const cleanName = String(input.customerName || 'CUSTOMER').trim().toUpperCase();
    const origMob = input.originalCustomerMobile
      ? String(input.originalCustomerMobile).replace(/\D/g, '').slice(-10)
      : '';
    const origName = input.originalCustomerName
      ? String(input.originalCustomerName).trim().toUpperCase()
      : '';
    const key = makeCustomerKey(cleanName, cleanMob);
    const existing =
      findRegistrationOverrideForCustomer(store.records, cleanName, cleanMob) ||
      (origMob ? findRegistrationOverrideForCustomer(store.records, origName || undefined, origMob) : null);
    const nowIso = new Date().toISOString();

    const nextPaymentState: PaymentVerificationState =
      input.paymentState || existing?.paymentState || 'payment_pending';
    const nextSubState: SubscriptionActivationState =
      input.subscriptionState || existing?.subscriptionState || 'inactive';

    const record: RegistrationStatusOverride = {
      id: existing?.id || `REG-${Date.now().toString(36).toUpperCase()}`,
      customerKey: existing?.customerKey || key,
      customerName: cleanName,
      customerMobile: cleanMob,
      dob: input.dob !== undefined ? String(input.dob).trim() || undefined : existing?.dob,
      email: input.email !== undefined ? String(input.email).trim() || undefined : existing?.email,
      address: input.address !== undefined ? String(input.address).trim() || undefined : existing?.address,
      secondaryAddress:
        input.secondaryAddress !== undefined
          ? String(input.secondaryAddress).trim() || undefined
          : existing?.secondaryAddress,
      sameLocationForAllMeals:
        input.sameLocationForAllMeals !== undefined
          ? Boolean(input.sameLocationForAllMeals)
          : existing?.sameLocationForAllMeals,
      mealDeliveryLocations:
        input.sameLocationForAllMeals === true
          ? undefined
          : input.mealDeliveryLocations !== undefined
          ? input.mealDeliveryLocations
          : existing?.mealDeliveryLocations,
      locality: input.locality !== undefined ? String(input.locality).trim() || undefined : existing?.locality,
      planName: input.planName || existing?.planName || 'Monthly Plan',
      requestedMeals: input.requestedMeals || existing?.requestedMeals,
      startDate: input.startDate ?? existing?.startDate,
      purchaseDate: input.purchaseDate ?? existing?.purchaseDate ?? nowIso.slice(0, 10),
      paymentAmount: input.paymentAmount ?? existing?.paymentAmount,
      hasInsulatedLunchBox: input.hasInsulatedLunchBox ?? existing?.hasInsulatedLunchBox,
      lunchBoxDeposit: input.lunchBoxDeposit ?? existing?.lunchBoxDeposit,
      subscriberType:
        input.subscriberType !== undefined ? String(input.subscriberType).trim() || undefined : existing?.subscriberType,
      previousPlan:
        input.previousPlan !== undefined ? String(input.previousPlan).trim() || undefined : existing?.previousPlan,
      howHeard: input.howHeard !== undefined ? String(input.howHeard).trim() || undefined : existing?.howHeard,
      sheetSyncStatus: existing?.sheetSyncStatus,
      sheetSyncedAt: existing?.sheetSyncedAt,
      registrationSubmitted: true,
      paymentState: nextPaymentState,
      subscriptionState: nextSubState,
      paymentMethod: input.paymentMethod ?? existing?.paymentMethod,
      upiVpa: input.upiVpa ?? existing?.upiVpa,
      paymentReference: input.paymentReference ?? existing?.paymentReference,
      receiptNote: input.receiptNote ?? existing?.receiptNote,
      adminRemarks: input.clearAdminRemarks
        ? undefined
        : input.adminRemarks ?? existing?.adminRemarks,
      referredByGym:
        input.referredByGym !== undefined ? Boolean(input.referredByGym) : existing?.referredByGym,
      gymName:
        input.referredByGym === false
          ? undefined
          : input.gymName !== undefined
          ? input.gymName.trim() || undefined
          : existing?.gymName,
      gymLocation:
        input.referredByGym === false
          ? undefined
          : input.gymLocation !== undefined
          ? input.gymLocation.trim() || undefined
          : existing?.gymLocation,
      restDay: input.restDay !== undefined ? input.restDay.trim() || undefined : existing?.restDay,
      gymCommissionStatus:
        input.referredByGym === false
          ? undefined
          : input.gymCommissionStatus ??
            existing?.gymCommissionStatus ??
            (input.referredByGym ? 'pending' : undefined),
      gymCommissionAmount:
        input.gymCommissionAmount !== undefined
          ? input.gymCommissionAmount
          : existing?.gymCommissionAmount,
      gymCommissionPaidAt:
        input.gymCommissionPaidAt !== undefined
          ? input.gymCommissionPaidAt
          : existing?.gymCommissionPaidAt,
      gymCommissionRef:
        input.gymCommissionRef !== undefined
          ? input.gymCommissionRef
          : existing?.gymCommissionRef,
      source: input.source || existing?.source || 'checkout',
      verifiedBy:
        nextPaymentState === 'payment_verified'
          ? input.actorName || existing?.verifiedBy || 'Stuvvy Admin'
          : input.clearAdminRemarks
          ? undefined
          : existing?.verifiedBy,
      verifiedAt:
        nextPaymentState === 'payment_verified'
          ? existing?.verifiedAt || nowIso
          : input.clearAdminRemarks
          ? undefined
          : existing?.verifiedAt,
      activatedBy:
        nextSubState === 'active'
          ? input.actorName || existing?.activatedBy || 'Stuvvy Admin'
          : input.clearAdminRemarks
          ? undefined
          : existing?.activatedBy,
      activatedAt:
        nextSubState === 'active'
          ? existing?.activatedAt || nowIso
          : input.clearAdminRemarks
          ? undefined
          : existing?.activatedAt,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    if (existing?.customerKey && existing.customerKey !== key) {
      delete store.records[existing.customerKey];
    }
    store.records[key] = { ...record, customerKey: key };
    return store.records[key];
  });
}

export async function recordGatewayPaymentEvent(input: {
  orderId: string;
  customerName: string;
  customerMobile: string;
  planName: string;
  amount: string;
  paymentMethod?: string;
  upiVpa?: string;
  utrReference?: string;
  stage: GatewayPaymentStage;
  note?: string;
}): Promise<GatewayPaymentEventRecord> {
  return mutateRegistrationStore((store) => {
    const cleanMob = String(input.customerMobile || '').replace(/\D/g, '').slice(-10);
    const cleanName = String(input.customerName || 'CUSTOMER').trim().toUpperCase();
    const nowIso = new Date().toISOString();

    const event: GatewayPaymentEventRecord = {
      id: `PAYEVT-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
      orderId: String(input.orderId || '').trim() || `STV-${cleanMob.slice(-4) || '0000'}`,
      customerName: cleanName,
      customerMobile: cleanMob,
      planName: String(input.planName || 'Monthly Plan').trim(),
      amount: String(input.amount || '0').trim(),
      paymentMethod: String(input.paymentMethod || 'UPI QR').trim(),
      upiVpa: input.upiVpa ? String(input.upiVpa).trim() : undefined,
      utrReference: input.utrReference ? String(input.utrReference).trim() : undefined,
      stage: input.stage,
      note: input.note ? String(input.note).trim() : undefined,
      createdAt: nowIso,
    };

    const existing = Array.isArray(store.paymentEvents) ? store.paymentEvents : [];
    store.paymentEvents = [event, ...existing].slice(0, 250);
    return event;
  });
}

export async function removeRegistrationOverrideForCustomer(
  name?: string,
  mobile?: string
): Promise<boolean> {
  const cleanMob = String(mobile || '').replace(/\D/g, '').slice(-10);
  if (!cleanMob) return false;

  return mutateRegistrationStore((store) => {
    let removed = false;

    for (const key of Object.keys(store.records || {})) {
      const rec = store.records[key];
      if (!rec) continue;
      const sameMob = String(rec.customerMobile || '').replace(/\D/g, '').slice(-10) === cleanMob;
      const sameName = !name || areCustomerNamesMatching(rec.customerName, name);
      if (sameMob && sameName) {
        delete store.records[key];
        removed = true;
      }
    }

    if (Array.isArray(store.paymentEvents)) {
      const before = store.paymentEvents.length;
      store.paymentEvents = store.paymentEvents.filter((ev) => {
        const sameMob = String(ev.customerMobile || '').replace(/\D/g, '').slice(-10) === cleanMob;
        const sameName = !name || areCustomerNamesMatching(ev.customerName, name);
        return !(sameMob && sameName);
      });
      if (store.paymentEvents.length !== before) removed = true;
    }

    return removed;
  });
}

export interface PaidLedgerEntry {
  id: string;
  customerKey: string;
  customerName: string;
  customerMobile: string;
  originalCustomerName?: string;
  originalCustomerMobile?: string;
  dob?: string;
  email?: string;
  locality?: string;
  address?: string;
  planName: string;
  requestedMeals: string[];
  startDate: string;
  purchaseDate: string;
  verifiedAt?: string;
  paymentAmount: string;
  paymentAmountNum: number;
  lunchBoxDeposit: number;
  paymentMethod: string;
  paymentReference?: string;
  subscriberType?: string;
  howHeard?: string;
  gymName?: string;
  sheetSyncStatus?: 'synced' | 'skipped' | 'failed';
  sheetSyncedAt?: string;
}

export function buildPaidPaymentsLedger(
  records: Record<string, RegistrationStatusOverride>
): PaidLedgerEntry[] {
  return Object.values(records || {})
    .filter(
      (r) =>
        r &&
        !isTestCustomerName(r.customerName) &&
        r.paymentState === 'payment_verified' &&
        r.subscriptionState !== 'rejected'
    )
    .map((r) => {
      const amtNum = Number(String(r.paymentAmount || '0').replace(/[^0-9.]/g, '')) || 0;
      return {
        id: r.id,
        customerKey: r.customerKey,
        customerName: r.customerName,
        customerMobile: r.customerMobile,
        dob: r.dob,
        email: r.email,
        locality: r.locality,
        address: r.address,
        planName: r.planName,
        requestedMeals: r.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
        startDate: r.startDate || r.purchaseDate || '',
        purchaseDate: r.purchaseDate || r.createdAt.slice(0, 10),
        verifiedAt: r.verifiedAt || r.updatedAt,
        paymentAmount: String(amtNum || r.paymentAmount || '0'),
        paymentAmountNum: amtNum,
        lunchBoxDeposit: Number(r.lunchBoxDeposit || (r.hasInsulatedLunchBox ? 699 : 0)) || 0,
        paymentMethod: r.paymentMethod || 'UPI QR',
        paymentReference: r.paymentReference,
        subscriberType: r.subscriberType,
        howHeard: r.howHeard,
        gymName: r.gymName,
        sheetSyncStatus: r.sheetSyncStatus,
        sheetSyncedAt: r.sheetSyncedAt,
      };
    })
    .sort((a, b) => (Date.parse(b.verifiedAt || '') || 0) - (Date.parse(a.verifiedAt || '') || 0));
}

export function buildGoogleSheetRowPayload(record: RegistrationStatusOverride) {
  const payStatus =
    record.paymentState === 'payment_verified'
      ? 'PAID'
      : record.paymentState === 'payment_failed'
      ? 'FAILED'
      : record.paymentState === 'payment_verification_pending'
      ? 'VERIFICATION PENDING'
      : record.paymentState === 'payment_received'
      ? 'PAYMENT RECEIVED'
      : 'PENDING';

  const orderStatus =
    record.subscriptionState === 'active'
      ? 'On Going'
      : record.subscriptionState === 'cancelled'
      ? 'Subscription Cancelled'
      : record.subscriptionState === 'expired'
      ? 'Closed plan'
      : record.subscriptionState === 'rejected'
      ? 'Rejected'
      : 'Inactive';

  return {
    id: record.id,
    customerKey: record.customerKey,
    timestamp: record.purchaseDate || record.createdAt.slice(0, 10),
    fullName: record.customerName,
    mobileNo: record.customerMobile,
    dob: record.dob || '',
    email: record.email || '',
    address: record.address || '',
    address2: record.secondaryAddress || '',
    mealLocations: formatMealLocationsSummary({
      requestedMeals: record.requestedMeals,
      sameLocationForAllMeals: record.sameLocationForAllMeals,
      mealDeliveryLocations: record.mealDeliveryLocations,
    }),
    locality: record.locality || '',
    plan: record.planName,
    requestedMeals: (record.requestedMeals || ['Breakfast', 'Lunch', 'Dinner']).join(', '),
    startDate: record.startDate || '',
    insulatedBox: record.hasInsulatedLunchBox
      ? `Insulated Box (Rs.${record.lunchBoxDeposit || 699} Deposit)`
      : 'Regular Packaging',
    paymentAmount: record.paymentAmount || '0',
    paymentStatus: payStatus,
    orderStatus,
    subscriberType: record.subscriberType || 'New',
    previousPlan: record.previousPlan || '',
    paymentMethod: record.paymentMethod || 'UPI QR',
    paymentReference: record.paymentReference || '',
    howHeard: record.howHeard || '',
    gymReferral: record.referredByGym && record.gymName
      ? `${record.gymName}${record.gymLocation ? ` (${record.gymLocation})` : ''}`
      : '',
    adminRemarks: record.adminRemarks || '',
    verifiedAt: record.verifiedAt || '',
  };
}

export function buildRegistrationsCsvExport(
  records: Record<string, RegistrationStatusOverride>,
  scope: 'paid' | 'all' = 'paid'
): string {
  const esc = (val?: string | number) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };
  const headers = [
    'Timestamp',
    'Full Name',
    'Mobile No',
    'Date of Birth',
    'Email',
    'Delivery Address',
    'Address 2',
    'Area / Locality',
    'Subscription Plan',
    'Which Meals Do U Need',
    'Start Date',
    'Insulated Box',
    'Payment',
    'Paymnet Status',
    'Order Status',
    'Subscriber Type',
    'Previous Plan',
    'Payment Method',
    'Payment Reference / UTR',
    'How Did You Hear',
    'Gym Referral',
    'Verified At',
  ];

  const rows = Object.values(records || {})
    .filter((r) => {
      if (!r) return false;
      if (scope === 'paid') {
        return r.paymentState === 'payment_verified' && r.subscriptionState !== 'rejected';
      }
      return true;
    })
    .sort((a, b) => (Date.parse(b.updatedAt || b.createdAt || '') || 0) - (Date.parse(a.updatedAt || a.createdAt || '') || 0))
    .map((r) => {
      const p = buildGoogleSheetRowPayload(r);
      return [
        p.timestamp,
        p.fullName,
        p.mobileNo,
        p.dob,
        p.email,
        p.address,
        p.address2,
        p.locality,
        p.plan,
        p.requestedMeals,
        p.startDate,
        p.insulatedBox,
        p.paymentAmount,
        p.paymentStatus,
        p.orderStatus,
        p.subscriberType,
        p.previousPlan,
        p.paymentMethod,
        p.paymentReference,
        p.howHeard,
        p.gymReferral,
        p.verifiedAt,
      ]
        .map(esc)
        .join(',');
    });

  return '\uFEFF' + [headers.map(esc).join(','), ...rows].join('\r\n');
}

export async function syncRegistrationToGoogleSheetWebhook(
  record: RegistrationStatusOverride
): Promise<{ status: 'synced' | 'skipped' | 'failed'; error?: string }> {
  const webhookUrl = String(process.env.GOOGLE_SHEET_WEBHOOK_URL || '').trim();
  if (!webhookUrl) {
    return { status: 'skipped' };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const payload = {
      secret: process.env.GOOGLE_SHEET_WEBHOOK_SECRET || '',
      action: 'upsert_registration',
      row: buildGoogleSheetRowPayload(record),
    };

    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    }).finally(() => clearTimeout(timeout));

    const nextStatus: 'synced' | 'failed' = res.ok ? 'synced' : 'failed';
    const nowIso = new Date().toISOString();

    await mutateRegistrationStore((store) => {
      const cur = store.records[record.customerKey];
      if (cur) {
        cur.sheetSyncStatus = nextStatus;
        if (nextStatus === 'synced') cur.sheetSyncedAt = nowIso;
      }
    }).catch(() => {});

    return { status: nextStatus, error: res.ok ? undefined : `Webhook HTTP ${res.status}` };
  } catch (err: any) {
    await mutateRegistrationStore((store) => {
      const cur = store.records[record.customerKey];
      if (cur) cur.sheetSyncStatus = 'failed';
    }).catch(() => {});
    return { status: 'failed', error: err?.message || 'Webhook request failed' };
  }
}

export const GOOGLE_SHEET_APPS_SCRIPT_TEMPLATE = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  var data = JSON.parse(e.postData.contents);
  var r = data.row || {};
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var rowValues = [
    r.timestamp, r.fullName, r.mobileNo, r.dob, r.email,
    r.address, r.address2, r.locality, r.plan, r.requestedMeals,
    r.startDate, r.insulatedBox, r.paymentAmount, r.paymentStatus,
    r.orderStatus, r.subscriberType, r.previousPlan,
    r.paymentMethod + (r.paymentReference ? " • " + r.paymentReference : ""),
    r.howHeard, r.gymReferral, r.adminRemarks
  ];
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var allRows = sheet.getRange(2, 1, lastRow - 1, Math.max(headers.length, 12)).getValues();
    for (var i = allRows.length - 1; i >= 0; i--) {
      if (String(allRows[i][2]).replace(/\\D/g, "").slice(-10) === String(r.mobileNo).slice(-10) &&
          String(allRows[i][8]).trim() === String(r.plan).trim()) {
        sheet.getRange(i + 2, 1, 1, rowValues.length).setValues([rowValues]);
        return ContentService.createTextOutput(JSON.stringify({ ok: true, updatedRow: i + 2 }))
          .setMimeType(ContentService.MimeType.JSON);
      }
    }
  }
  sheet.appendRow(rowValues);
  return ContentService.createTextOutput(JSON.stringify({ ok: true, appended: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;
