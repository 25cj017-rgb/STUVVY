import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fetchGistJsonFile, patchGistJsonFile } from './gistClient';
import {
  REFERRAL_DISCOUNT_AMOUNT,
  REFERRAL_REQUIRED_SERVICE_DAYS,
  computeFriendCompletedServiceDays,
  getCustomerStuvvyId,
  isMonthlyReferralEligiblePlan,
  normalizeIndianMobile10,
} from '../utils/referralEngine';

export type ReferralStatus =
  | 'tracking_30_days'
  | 'pending_admin_approval'
  | 'approved_available'
  | 'redeemed'
  | 'rejected'
  | 'cancelled';

export interface ReferralAuditEntry {
  id: string;
  action:
    | 'referral_attached'
    | 'milestone_30d_reached'
    | 'admin_approved'
    | 'admin_rejected'
    | 'credit_redeemed'
    | 'auto_cancelled';
  actor: 'customer' | 'system' | 'admin';
  note: string;
  timestamp: string;
}

export interface ReferralRecord {
  id: string;
  referrerStuvvyId: string;
  referrerName: string;
  referrerMobile: string;
  friendName: string;
  friendMobile: string;
  friendPlanName: string;
  startDate: string;
  paymentStatus: string;
  completedServiceDays: number;
  requiredServiceDays: number;
  discountAmount: number;
  status: ReferralStatus;
  milestoneNotified?: boolean;
  approvedByAdmin?: string;
  approvedAt?: string;
  rejectionReason?: string;
  redeemedOrderId?: string;
  redeemedAt?: string;
  createdAt: string;
  updatedAt: string;
  auditLog: ReferralAuditEntry[];
}

export interface ReferralStoreData {
  records: ReferralRecord[];
  updatedAt: string;
}

const REPO_REFERRAL_PATH = path.join(
  /*turbopackIgnore: true*/ process.cwd(),
  'src',
  'data',
  'stuvvy_referrals_ledger.json'
);
const TMP_REFERRAL_PATH = path.join(
  /*turbopackIgnore: true*/ os.tmpdir(),
  'stuvvy_referrals_ledger.json'
);
const GIST_FILENAME = 'stuvvy_referrals_ledger.json';
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyReferralStore: ReferralStoreData | undefined;
}

function emptyStore(): ReferralStoreData {
  return {
    records: [],
    updatedAt: new Date().toISOString(),
  };
}

async function fetchFromCloud(): Promise<ReferralStoreData | null> {
  if (!GIST_ID) return null;
  const parsed = await fetchGistJsonFile<ReferralStoreData>({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: GIST_FILENAME,
  });
  if (parsed && Array.isArray(parsed.records)) {
    return parsed;
  }
  return null;
}

async function saveToCloud(store: ReferralStoreData): Promise<boolean> {
  return patchGistJsonFile({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: GIST_FILENAME,
    data: store,
  });
}

export async function getReferralStore(): Promise<ReferralStoreData> {
  const cloud = await fetchFromCloud();
  if (cloud) {
    globalThis.__stuvvyReferralStore = cloud;
    try {
      fs.writeFileSync(/*turbopackIgnore: true*/ TMP_REFERRAL_PATH, JSON.stringify(cloud, null, 2), 'utf-8');
    } catch {}
    return cloud;
  }

  if (globalThis.__stuvvyReferralStore?.records) {
    return globalThis.__stuvvyReferralStore;
  }

  for (const p of [TMP_REFERRAL_PATH, REPO_REFERRAL_PATH]) {
    try {
      if (fs.existsSync(/*turbopackIgnore: true*/ p)) {
        const parsed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ p, 'utf-8'));
        if (parsed && Array.isArray(parsed.records)) {
          globalThis.__stuvvyReferralStore = parsed;
          return parsed;
        }
      }
    } catch {}
  }

  return emptyStore();
}

export async function saveReferralStore(store: ReferralStoreData): Promise<void> {
  const updated: ReferralStoreData = {
    records: Array.isArray(store.records) ? store.records : [],
    updatedAt: new Date().toISOString(),
  };
  globalThis.__stuvvyReferralStore = updated;
  try {
    fs.writeFileSync(/*turbopackIgnore: true*/ TMP_REFERRAL_PATH, JSON.stringify(updated, null, 2), 'utf-8');
  } catch {}
  try {
    const dir = path.dirname(REPO_REFERRAL_PATH);
    if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) fs.mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true });
    fs.writeFileSync(/*turbopackIgnore: true*/ REPO_REFERRAL_PATH, JSON.stringify(updated, null, 2), 'utf-8');
  } catch {}
  await saveToCloud(updated);
}

export async function attachReferralRecord(params: {
  referrerStuvvyId: string;
  referrerName: string;
  referrerMobile: string;
  friendName: string;
  friendMobile: string;
  friendPlanName: string;
  startDate: string;
  paymentStatus?: string;
}): Promise<{ ok: boolean; record?: ReferralRecord; error?: string }> {
  const cleanFriend = normalizeIndianMobile10(params.friendMobile);
  const cleanReferrer = normalizeIndianMobile10(params.referrerMobile);

  if (!cleanFriend || !cleanReferrer) {
    return { ok: false, error: 'Valid referrer & customer mobile numbers are required.' };
  }
  if (cleanFriend === cleanReferrer) {
    return { ok: false, error: 'Self-referral is not allowed.' };
  }
  if (!isMonthlyReferralEligiblePlan(params.friendPlanName)) {
    return { ok: false, error: 'Refer & Eat applies strictly to Monthly Plans only.' };
  }

  const store = await getReferralStore();
  const existing = store.records.find(
    (r) =>
      normalizeIndianMobile10(r.friendMobile) === cleanFriend &&
      r.status !== 'rejected' &&
      r.status !== 'cancelled'
  );
  if (existing) {
    return {
      ok: true,
      record: existing,
    };
  }

  const nowIso = new Date().toISOString();
  const record: ReferralRecord = {
    id: `REF-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
    referrerStuvvyId: params.referrerStuvvyId || getCustomerStuvvyId(cleanReferrer),
    referrerName: params.referrerName.trim(),
    referrerMobile: cleanReferrer,
    friendName: params.friendName.trim(),
    friendMobile: cleanFriend,
    friendPlanName: params.friendPlanName.trim(),
    startDate: params.startDate,
    paymentStatus: params.paymentStatus || 'PENDING',
    completedServiceDays: 0,
    requiredServiceDays: REFERRAL_REQUIRED_SERVICE_DAYS,
    discountAmount: REFERRAL_DISCOUNT_AMOUNT,
    status: 'tracking_30_days',
    createdAt: nowIso,
    updatedAt: nowIso,
    auditLog: [
      {
        id: `AUD-${Date.now()}`,
        action: 'referral_attached',
        actor: 'customer',
        note: `${params.friendName} joined ${params.friendPlanName} using ${params.referrerStuvvyId}`,
        timestamp: nowIso,
      },
    ],
  };

  store.records.unshift(record);
  await saveReferralStore(store);
  return { ok: true, record };
}

export async function redeemApprovedReferralCredit(params: {
  customerMobile: string;
  orderId: string;
  planName: string;
}): Promise<{ ok: boolean; redeemedRecord?: ReferralRecord; error?: string }> {
  if (!isMonthlyReferralEligiblePlan(params.planName)) {
    return { ok: false, error: '₹200 referral credit can only be redeemed on a Monthly Plan.' };
  }
  const cleanMob = normalizeIndianMobile10(params.customerMobile);
  const store = await getReferralStore();
  const alreadyRedeemed = store.records.find(
    (r) =>
      normalizeIndianMobile10(r.referrerMobile) === cleanMob &&
      r.status === 'redeemed' &&
      r.redeemedOrderId === params.orderId
  );
  if (alreadyRedeemed) {
    return { ok: true, redeemedRecord: alreadyRedeemed };
  }
  const idx = store.records.findIndex(
    (r) =>
      normalizeIndianMobile10(r.referrerMobile) === cleanMob &&
      r.status === 'approved_available'
  );
  if (idx === -1) {
    return { ok: false, error: 'No approved ₹200 referral credit available.' };
  }

  const nowIso = new Date().toISOString();
  const rec = { ...store.records[idx] };
  rec.status = 'redeemed';
  rec.redeemedOrderId = params.orderId;
  rec.redeemedAt = nowIso;
  rec.updatedAt = nowIso;
  rec.auditLog = [
    ...(rec.auditLog || []),
    {
      id: `AUD-${Date.now()}`,
      action: 'credit_redeemed',
      actor: 'customer',
      note: `Redeemed ₹${rec.discountAmount} on Monthly order ${params.orderId}`,
      timestamp: nowIso,
    },
  ];

  store.records[idx] = rec;
  await saveReferralStore(store);
  return { ok: true, redeemedRecord: rec };
}

export async function adminReviewReferral(params: {
  referralId: string;
  decision: 'approve' | 'reject';
  adminName?: string;
  reason?: string;
}): Promise<{ ok: boolean; record?: ReferralRecord; error?: string }> {
  const store = await getReferralStore();
  const idx = store.records.findIndex((r) => r.id === params.referralId);
  if (idx === -1) {
    return { ok: false, error: 'Referral record not found.' };
  }

  const nowIso = new Date().toISOString();
  const rec = { ...store.records[idx] };

  if (params.decision === 'approve') {
    if (rec.status === 'redeemed') {
      return { ok: false, error: 'This referral discount has already been redeemed.' };
    }
    rec.status = 'approved_available';
    rec.approvedByAdmin = params.adminName || 'Stuvvy Admin';
    rec.approvedAt = nowIso;
    rec.rejectionReason = undefined;
    rec.updatedAt = nowIso;
    rec.auditLog = [
      ...(rec.auditLog || []),
      {
        id: `AUD-${Date.now()}`,
        action: 'admin_approved',
        actor: 'admin',
        note: `Admin approved ₹${rec.discountAmount} credit (${rec.completedServiceDays}/${rec.requiredServiceDays} days).`,
        timestamp: nowIso,
      },
    ];
  } else {
    if (rec.status === 'redeemed') {
      return { ok: false, error: 'Cannot reject a referral that was already redeemed.' };
    }
    rec.status = 'rejected';
    rec.rejectionReason = (params.reason || 'Did not meet 30-day Monthly plan criteria').trim();
    rec.updatedAt = nowIso;
    rec.auditLog = [
      ...(rec.auditLog || []),
      {
        id: `AUD-${Date.now()}`,
        action: 'admin_rejected',
        actor: 'admin',
        note: `Admin rejected referral: ${rec.rejectionReason}`,
        timestamp: nowIso,
      },
    ];
  }

  store.records[idx] = rec;
  await saveReferralStore(store);
  return { ok: true, record: rec };
}

/**
 * Reconciles `tracking_30_days` referral records live against customer sheet rows,
 * meal pause dates, cancellations, and registration payment status.
 */
export function evaluateReferralLiveProgress(
  rec: ReferralRecord,
  context: {
    paymentStatus: string;
    startDate?: string;
    planName?: string;
    isCancelled: boolean;
    pausedIsoDates?: string[];
    fullPausedDaysCount?: number;
  }
): {
  updated: ReferralRecord;
  justReachedMilestone30: boolean;
  changed: boolean;
} {
  // Never roll back terminal/admin-reviewed states
  if (rec.status === 'redeemed' || rec.status === 'rejected') {
    return { updated: rec, justReachedMilestone30: false, changed: false };
  }

  const nextPlan = context.planName || rec.friendPlanName;
  const nextStart = context.startDate || rec.startDate;
  const nextPay = context.paymentStatus || rec.paymentStatus;

  const progress = computeFriendCompletedServiceDays({
    startDate: nextStart,
    planName: nextPlan,
    paymentStatus: nextPay,
    isCancelled: context.isCancelled,
    pausedIsoDates: context.pausedIsoDates,
    fullPausedDaysCount: context.fullPausedDaysCount,
  });

  let nextStatus = rec.status;
  let justReachedMilestone30 = false;
  const nextAudit = [...(rec.auditLog || [])];
  const nowIso = new Date().toISOString();

  if (context.isCancelled && rec.status === 'tracking_30_days') {
    nextStatus = 'cancelled';
    nextAudit.push({
      id: `AUD-${Date.now()}`,
      action: 'auto_cancelled',
      actor: 'system',
      note: 'Referred friend subscription was cancelled before completing 30 service days.',
      timestamp: nowIso,
    });
  } else if (rec.status === 'tracking_30_days' && progress.reachedMilestone30) {
    nextStatus = 'pending_admin_approval';
    justReachedMilestone30 = true;
    nextAudit.push({
      id: `AUD-${Date.now()}`,
      action: 'milestone_30d_reached',
      actor: 'system',
      note: `Completed ${progress.completedServiceDays}/30 paid Monthly service days. Awaiting Admin approval.`,
      timestamp: nowIso,
    });
  }

  const changed =
    rec.completedServiceDays !== progress.completedServiceDays ||
    rec.paymentStatus !== nextPay ||
    rec.friendPlanName !== nextPlan ||
    rec.startDate !== nextStart ||
    rec.status !== nextStatus;

  return {
    updated: changed
      ? {
          ...rec,
          friendPlanName: nextPlan,
          startDate: nextStart,
          paymentStatus: nextPay,
          completedServiceDays: progress.completedServiceDays,
          status: nextStatus,
          updatedAt: nowIso,
          auditLog: nextAudit,
        }
      : rec,
    justReachedMilestone30,
    changed,
  };
}
