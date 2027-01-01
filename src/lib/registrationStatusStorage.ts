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
} from '@/utils/operationalEligibility';
import { makeCustomerKey, areCustomerNamesMatching } from '@/utils/customerMatching';

export interface RegistrationStatusStoreData {
  records: Record<string, RegistrationStatusOverride>; // keyed by customerKey or registration id
  paymentEvents?: GatewayPaymentEventRecord[];
  updatedAt: string;
}

const REG_GIST_FILE = 'stuvvy_registration_statuses.json';
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';
const TMP_REG_PATH = path.join(os.tmpdir(), 'stuvvy_registration_statuses.json');
const REPO_REG_PATH = path.join(process.cwd(), 'src', 'data', 'registration_statuses.json');

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyRegStatusStore: RegistrationStatusStoreData | undefined;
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
  const cloud = await fetchFromCloud(forceFresh);
  if (cloud) {
    globalThis.__stuvvyRegStatusStore = cloud;
    try {
      fs.writeFileSync(TMP_REG_PATH, JSON.stringify(cloud, null, 2), 'utf-8');
    } catch {}
    return cloud;
  }

  if (globalThis.__stuvvyRegStatusStore) {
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

  const ok = await syncToCloud(next);
  if (!ok && GITHUB_TOKEN) {
    throw new Error('Could not persist registration update to cloud storage.');
  }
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
  email?: string;
  address?: string;
  locality?: string;
  planName: string;
  requestedMeals?: string[];
  startDate?: string;
  purchaseDate?: string;
  paymentAmount?: string;
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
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
  const store = await getRegistrationStatusStore(true);
  const cleanMob = String(input.customerMobile || '').replace(/\D/g, '').slice(-10);
  const cleanName = String(input.customerName || 'CUSTOMER').trim().toUpperCase();
  const key = makeCustomerKey(cleanName, cleanMob);
  const existing = findRegistrationOverrideForCustomer(store.records, cleanName, cleanMob);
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
    email: input.email ?? existing?.email,
    address: input.address ?? existing?.address,
    locality: input.locality ?? existing?.locality,
    planName: input.planName || existing?.planName || 'Monthly Plan',
    requestedMeals: input.requestedMeals || existing?.requestedMeals,
    startDate: input.startDate ?? existing?.startDate,
    purchaseDate: input.purchaseDate ?? existing?.purchaseDate ?? nowIso.slice(0, 10),
    paymentAmount: input.paymentAmount ?? existing?.paymentAmount,
    hasInsulatedLunchBox: input.hasInsulatedLunchBox ?? existing?.hasInsulatedLunchBox,
    lunchBoxDeposit: input.lunchBoxDeposit ?? existing?.lunchBoxDeposit,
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

  store.records[record.customerKey] = record;
  await saveRegistrationStatusStore(store);
  return record;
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
  const store = await getRegistrationStatusStore(true);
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
  await saveRegistrationStatusStore(store);
  return event;
}

export async function removeRegistrationOverrideForCustomer(
  name?: string,
  mobile?: string
): Promise<boolean> {
  const cleanMob = String(mobile || '').replace(/\D/g, '').slice(-10);
  if (!cleanMob) return false;

  const store = await getRegistrationStatusStore(true);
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

  if (removed) {
    await saveRegistrationStatusStore(store);
  }
  return removed;
}
