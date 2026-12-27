import crypto from 'node:crypto';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fetchGistJsonFile, patchGistJsonFile } from './gistClient';
import type { StuvvyPaymentReceiptData } from '@/utils/paymentReceiptUtils';

export interface SignedReceiptLedgerEntry {
  receiptId: string;
  stuvvyPassId: string;
  customerName: string;
  customerMobile: string;
  customerEmail?: string;
  planName: string;
  mealsDisplay: string;
  validityDisplay: string;
  totalPaid: number;
  paymentMode: string;
  paymentReference: string;
  receiptDateDisplay: string;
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

function normalizeStore(raw: any): ReceiptLedgerStore {
  return {
    receipts: raw && typeof raw.receipts === 'object' && raw.receipts ? raw.receipts : {},
  };
}

export async function getReceiptLedgerStore(): Promise<ReceiptLedgerStore> {
  if (GIST_ID) {
    const cloud = await fetchGistJsonFile<any>({
      gistId: GIST_ID,
      token: GITHUB_TOKEN,
      fileName: GIST_FILENAME,
    });
    if (cloud) {
      const store = normalizeStore(cloud);
      globalThis.__stuvvyReceiptStore = store;
      try {
        fs.writeFileSync(TMP_RECEIPT_PATH, JSON.stringify(store, null, 2), 'utf-8');
      } catch {}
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
        const store = normalizeStore(parsed);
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
  const store = await getReceiptLedgerStore();
  const entry: SignedReceiptLedgerEntry = {
    receiptId: receipt.receiptId.trim().toUpperCase(),
    stuvvyPassId: receipt.stuvvyPassId.trim().toUpperCase(),
    customerName: receipt.customerName,
    customerMobile: receipt.customerMobile,
    customerEmail: receipt.customerEmail || undefined,
    planName: receipt.planName,
    mealsDisplay: receipt.mealsDisplay,
    validityDisplay: receipt.validityDisplay,
    totalPaid: receipt.totalPaid,
    paymentMode: receipt.paymentMode,
    paymentReference: receipt.paymentReference,
    receiptDateDisplay: receipt.receiptDateDisplay,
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
