import crypto from 'node:crypto';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fetchGistJsonFile, patchGistJsonFile } from './gistClient';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import {
  deriveReceiptStatusLabel,
  normalizeReceiptSubscriptionStatus,
  type ReceiptSubscriptionStatus,
  type StuvvyPaymentReceiptData,
  type PastSubscriptionReceiptItem,
  type PastPaymentReceiptReference,
} from '@/utils/paymentReceiptUtils';

export interface SignedReceiptLedgerEntry {
  receiptId: string;
  stuvvyPassId: string;
  customerName: string;
  customerMobile: string;
  customerEmail?: string;
  customerAddress?: string;
  planName: string;
  mealsDisplay: string;
  startDateDisplay?: string;
  endDateDisplay?: string;
  validityDisplay: string;
  planAmount?: number;
  lunchBoxDeposit?: number;
  priorDepositAmount?: number;
  priorDepositPaidDate?: string;
  priorDepositReceiptId?: string;
  isDepositCarriedForward?: boolean;
  referralDiscount?: number;
  totalPaid: number;
  paymentMode: string;
  paymentReference: string;
  receiptDateDisplay: string;
  subscriptionStatus?: ReceiptSubscriptionStatus;
  refundedAmount?: number;
  statusLabel?: string;
  transferredFromName?: string;
  transferredFromMobile?: string;
  transferredAt?: string;
  notes?: string;
  pastSubscriptions?: PastSubscriptionReceiptItem[];
  pastReceipts?: PastPaymentReceiptReference[];
  securityCode: string;
  signature: string;
  issuedAt: string;
  revoked?: boolean;
}

interface ReceiptLedgerStore {
  receipts: Record<string, SignedReceiptLedgerEntry>;
}

const REPO_RECEIPT_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_payment_receipts.json');
const TMP_RECEIPT_PATH = path.join(os.tmpdir(), 'stuvvy_payment_receipts.json');
const GIST_FILENAME = 'stuvvy_payment_receipts.json';
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyReceiptStore: ReceiptLedgerStore | undefined;
}

function getReceiptSigningSecret(): string {
  return (
    process.env.STUVVY_RECEIPT_SECRET ||
    process.env.AUTH_SESSION_SECRET ||
    process.env.GITHUB_STORAGE_TOKEN ||
    'stuvvy-production-hmac-secret-2026-coimbatore'
  );
}

/**
 * Computes canonical string over all immutable financial & identity receipt fields
 * so changing even ₹1 or 1 digit of UTR/ID/date breaks signature verification.
 */
export function buildCanonicalReceiptSigningInput(receipt: {
  receiptId: string;
  stuvvyPassId: string;
  customerMobile: string;
  planName: string;
  totalPaid: number;
  paymentReference: string;
  receiptDateDisplay: string;
}): string {
  return [
    receipt.receiptId.trim().toUpperCase(),
    receipt.stuvvyPassId.trim().toUpperCase(),
    receipt.customerMobile.replace(/\D/g, '').slice(-10),
    receipt.planName.trim().toUpperCase(),
    String(Math.round(Number(receipt.totalPaid || 0))),
    receipt.paymentReference.trim().toUpperCase(),
    receipt.receiptDateDisplay.trim().toUpperCase(),
  ].join('|');
}

/**
 * Generates tamper-proof HMAC-SHA256 signature, short CHK-... stamp, and verification URL.
 */
export function signOfficialReceipt(receipt: StuvvyPaymentReceiptData): {
  securityCode: string;
  signature: string;
  verificationUrl: string;
} {
  const canonical = buildCanonicalReceiptSigningInput(receipt);
  const fullHex = crypto
    .createHmac('sha256', getReceiptSigningSecret())
    .update(canonical)
    .digest('hex')
    .toUpperCase();

  const signature = fullHex.slice(0, 24);
  const securityCode = `CHK-${fullHex.slice(0, 12)}`;
  const verificationUrl = `https://stuvvy.in/verify-receipt?rid=${encodeURIComponent(
    receipt.receiptId
  )}&chk=${encodeURIComponent(securityCode)}&sig=${encodeURIComponent(signature)}`;

  return { securityCode, signature, verificationUrl };
}

/**
 * Performs constant-time cryptographic verification of a receipt signature / security code against a stored record.
 */
export function verifyReceiptSignatureMatch(
  stored: SignedReceiptLedgerEntry,
  provided: { signature?: string; securityCode?: string }
): boolean {
  const canonical = buildCanonicalReceiptSigningInput(stored);
  const expectedHex = crypto
    .createHmac('sha256', getReceiptSigningSecret())
    .update(canonical)
    .digest('hex')
    .toUpperCase();

  const expectedSig = expectedHex.slice(0, 24);
  const expectedChk = `CHK-${expectedHex.slice(0, 12)}`;

  if (provided.signature) {
    const cleanSig = provided.signature.trim().toUpperCase();
    if (cleanSig.length !== expectedSig.length) return false;
    const okSig = crypto.timingSafeEqual(Buffer.from(cleanSig), Buffer.from(expectedSig));
    if (!okSig) return false;
  }

  if (provided.securityCode) {
    const cleanChk = provided.securityCode.trim().toUpperCase();
    if (cleanChk.length !== expectedChk.length) return false;
    const okChk = crypto.timingSafeEqual(Buffer.from(cleanChk), Buffer.from(expectedChk));
    if (!okChk) return false;
  }

  return Boolean(provided.signature || provided.securityCode);
}

export function sanitizeReceiptLedgerStore(raw: any): { store: ReceiptLedgerStore; changed: boolean } {
  const receipts: Record<string, SignedReceiptLedgerEntry> =
    raw && typeof raw.receipts === 'object' && raw.receipts ? { ...raw.receipts } : {};
  let changed = false;

  for (const [key, entry] of Object.entries(receipts)) {
    if (!entry) continue;
    const entryMob = (entry.customerMobile || '').replace(/\D/g, '').slice(-10);
    const entryName = (entry.customerName || '').trim();
    const entryRid = (entry.receiptId || key).trim().toUpperCase();

    if (Array.isArray(entry.pastReceipts) && entry.pastReceipts.length > 0) {
      const cleaned = entry.pastReceipts.filter((pr) => {
        const prId = (pr?.receiptId || '').trim().toUpperCase();
        if (!prId || prId === entryRid) return false;
        const owner = receipts[prId];
        if (!owner || owner.revoked) return false;
        const ownerMob = (owner.customerMobile || '').replace(/\D/g, '').slice(-10);
        if (!entryMob || ownerMob !== entryMob) return false;
        if (entryName && owner.customerName && !areCustomerNamesMatching(entryName, owner.customerName)) {
          return false;
        }
        return true;
      });
      if (cleaned.length !== entry.pastReceipts.length) {
        receipts[key] = {
          ...entry,
          pastReceipts: cleaned.length > 0 ? cleaned : undefined,
        };
        changed = true;
      }
    }
  }

  return { store: { receipts }, changed };
}

export async function getReceiptLedgerStore(forceFresh = false): Promise<ReceiptLedgerStore> {
  if (GIST_ID) {
    const cloud = await fetchGistJsonFile<any>({
      gistId: GIST_ID,
      token: GITHUB_TOKEN,
      fileName: GIST_FILENAME,
      forceFresh,
    });
    if (cloud) {
      const { store, changed } = sanitizeReceiptLedgerStore(cloud);
      globalThis.__stuvvyReceiptStore = store;
      try {
        fs.writeFileSync(TMP_RECEIPT_PATH, JSON.stringify(store, null, 2), 'utf-8');
      } catch {}
      if (changed) {
        await patchGistJsonFile({
          gistId: GIST_ID,
          token: GITHUB_TOKEN,
          fileName: GIST_FILENAME,
          data: store,
        }).catch(() => false);
      }
      return store;
    }
  }

  if (globalThis.__stuvvyReceiptStore) {
    return globalThis.__stuvvyReceiptStore;
  }

  for (const p of [TMP_RECEIPT_PATH, REPO_RECEIPT_PATH]) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
        const { store } = sanitizeReceiptLedgerStore(parsed);
        globalThis.__stuvvyReceiptStore = store;
        return store;
      }
    } catch {}
  }

  const fresh: ReceiptLedgerStore = { receipts: {} };
  globalThis.__stuvvyReceiptStore = fresh;
  return fresh;
}

export async function saveIssuedReceiptToLedger(
  receipt: StuvvyPaymentReceiptData,
  signed: { securityCode: string; signature: string }
): Promise<SignedReceiptLedgerEntry> {
  const store = await getReceiptLedgerStore(true);
  const entry: SignedReceiptLedgerEntry = {
    receiptId: receipt.receiptId.trim().toUpperCase(),
    stuvvyPassId: receipt.stuvvyPassId.trim().toUpperCase(),
    customerName: receipt.customerName,
    customerMobile: receipt.customerMobile,
    customerEmail: receipt.customerEmail || undefined,
    customerAddress: receipt.customerAddress || undefined,
    planName: receipt.planName,
    mealsDisplay: receipt.mealsDisplay,
    startDateDisplay: receipt.startDateDisplay || undefined,
    endDateDisplay: receipt.endDateDisplay || undefined,
    validityDisplay: receipt.validityDisplay,
    planAmount: receipt.planAmount,
    lunchBoxDeposit: receipt.lunchBoxDeposit,
    ...(Number(receipt.priorDepositAmount || 0) > 0
      ? {
          priorDepositAmount: Math.round(Number(receipt.priorDepositAmount)),
          priorDepositPaidDate: (receipt.priorDepositPaidDate || '').trim() || undefined,
          priorDepositReceiptId: (receipt.priorDepositReceiptId || '').trim() || undefined,
          isDepositCarriedForward: Boolean(receipt.isDepositCarriedForward),
        }
      : {}),
    referralDiscount: receipt.referralDiscount,
    totalPaid: receipt.totalPaid,
    paymentMode: receipt.paymentMode,
    paymentReference: receipt.paymentReference,
    receiptDateDisplay: receipt.receiptDateDisplay,
    subscriptionStatus: normalizeReceiptSubscriptionStatus(receipt.subscriptionStatus),
    refundedAmount: Math.max(0, Math.round(Number(receipt.refundedAmount || 0))),
    statusLabel: receipt.statusLabel,
    transferredFromName: (receipt.transferredFromName || '').trim() || undefined,
    transferredFromMobile: (receipt.transferredFromMobile || '').replace(/\D/g, '').slice(-10) || undefined,
    transferredAt: (receipt.transferredAt || '').trim() || undefined,
    notes: receipt.notes || undefined,
    pastSubscriptions:
      Array.isArray(receipt.pastSubscriptions) && receipt.pastSubscriptions.length > 0
        ? receipt.pastSubscriptions
        : undefined,
    pastReceipts:
      Array.isArray(receipt.pastReceipts) && receipt.pastReceipts.length > 0
        ? receipt.pastReceipts
        : undefined,
    securityCode: signed.securityCode,
    signature: signed.signature,
    issuedAt: new Date().toISOString(),
  };

  store.receipts[entry.receiptId] = entry;
  globalThis.__stuvvyReceiptStore = store;

  const json = JSON.stringify(store, null, 2);
  try {
    fs.writeFileSync(TMP_RECEIPT_PATH, json, 'utf-8');
  } catch {}
  try {
    if (fs.existsSync(path.dirname(REPO_RECEIPT_PATH))) {
      fs.writeFileSync(REPO_RECEIPT_PATH, json, 'utf-8');
    }
  } catch {}

  await patchGistJsonFile({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: GIST_FILENAME,
    data: store,
  }).catch(() => false);

  return entry;
}

export interface CustomerVerifiedReceiptRecord {
  receipt: StuvvyPaymentReceiptData;
  securityCode: string;
  signature: string;
  verificationUrl: string;
  issuedAt: string;
}

/**
 * Retrieves all non-revoked official receipts for a customer's 10-digit mobile number,
 * ordered newest first and hydrated with full verification URLs for Customer App downloads.
 */
export async function getCustomerReceiptsByMobile(
  mobile: string,
  customerName?: string
): Promise<CustomerVerifiedReceiptRecord[]> {
  const cleanMob = (mobile || '').replace(/\D/g, '').slice(-10);
  if (!cleanMob) return [];

  const cleanName = (customerName || '').trim();
  const store = await getReceiptLedgerStore(true);
  const entries = Object.values(store.receipts || {})
    .filter((entry) => {
      if (!entry || entry.revoked) return false;
      const entryMob = (entry.customerMobile || '').replace(/\D/g, '').slice(-10);
      if (entryMob !== cleanMob) return false;
      if (cleanName && entry.customerName && !areCustomerNamesMatching(entry.customerName, cleanName)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.issuedAt || 0).getTime() - new Date(a.issuedAt || 0).getTime());

  return entries.map((entry) => {
    const verificationUrl = `https://stuvvy.in/verify-receipt?rid=${encodeURIComponent(
      entry.receiptId
    )}&chk=${encodeURIComponent(entry.securityCode)}&sig=${encodeURIComponent(entry.signature)}`;

    const [parsedStart, parsedEnd] = (entry.validityDisplay || '')
      .split(/\s+to\s+|—/i)
      .map((s) => s.trim());
    const receipt: StuvvyPaymentReceiptData = {
      receiptId: entry.receiptId,
      stuvvyPassId: entry.stuvvyPassId,
      receiptDateDisplay: entry.receiptDateDisplay,
      companyName: 'Stuvvy.in',
      companySubTitle: 'Stuvvy Cloud Kitchen',
      companyLocation: 'Coimbatore, Tamil Nadu',
      fssaiNumber: STUVVY_CORPORATE.fssai.registrationNumber,
      supportPhone: STUVVY_CORPORATE.departments.kitchen.phoneDisplay,
      supportEmail: STUVVY_CORPORATE.departments.kitchen.email,
      customerName: entry.customerName,
      customerMobile: entry.customerMobile,
      customerEmail: entry.customerEmail || '',
      customerAddress: entry.customerAddress || 'Coimbatore, Tamil Nadu',
      planName: entry.planName,
      mealsDisplay: entry.mealsDisplay || 'Breakfast, Lunch, Dinner',
      startDateDisplay: entry.startDateDisplay || parsedStart || entry.receiptDateDisplay,
      endDateDisplay: entry.endDateDisplay || parsedEnd || '',
      validityDisplay: entry.validityDisplay || entry.receiptDateDisplay,
      planAmount:
        typeof entry.planAmount === 'number' && !Number.isNaN(entry.planAmount)
          ? entry.planAmount
          : entry.totalPaid,
      lunchBoxDeposit: Number(entry.lunchBoxDeposit || 0),
      ...(Number(entry.priorDepositAmount || 0) > 0
        ? {
            priorDepositAmount: Math.round(Number(entry.priorDepositAmount)),
            priorDepositPaidDate: entry.priorDepositPaidDate || undefined,
            priorDepositReceiptId: entry.priorDepositReceiptId || undefined,
            isDepositCarriedForward: Boolean(
              entry.isDepositCarriedForward ?? Number(entry.lunchBoxDeposit || 0) === 0
            ),
          }
        : {}),
      referralDiscount: Number(entry.referralDiscount || 0),
      totalPaid: entry.totalPaid,
      paymentMode: entry.paymentMode || 'UPI',
      paymentReference: entry.paymentReference || 'Verified Settlement',
      subscriptionStatus: normalizeReceiptSubscriptionStatus(entry.subscriptionStatus),
      refundedAmount: Math.max(0, Math.round(Number(entry.refundedAmount || 0))),
      statusLabel:
        entry.statusLabel ||
        deriveReceiptStatusLabel(
          normalizeReceiptSubscriptionStatus(entry.subscriptionStatus),
          Number(entry.refundedAmount || 0)
        ),
      transferredFromName: entry.transferredFromName || undefined,
      transferredFromMobile: entry.transferredFromMobile || undefined,
      transferredAt: entry.transferredAt || undefined,
      notes:
        entry.notes ||
        'Thank you for choosing Stuvvy.in for fresh home-style meals in Coimbatore.',
      securityCode: entry.securityCode,
      verificationUrl,
      pastSubscriptions: Array.isArray(entry.pastSubscriptions) ? entry.pastSubscriptions : [],
      pastReceipts: Array.isArray(entry.pastReceipts) ? entry.pastReceipts : [],
    };

    return {
      receipt,
      securityCode: entry.securityCode,
      signature: entry.signature,
      verificationUrl,
      issuedAt: entry.issuedAt,
    };
  });
}
