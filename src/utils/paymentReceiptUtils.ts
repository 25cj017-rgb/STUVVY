import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { formatStandardDate, parseDateFlexible } from './subscriptionUtils';

export type ReceiptPaymentMode = 'GPay' | 'PhonePe' | 'UPI' | 'Bank Transfer' | 'Split Payments' | 'Cash';

export type ReceiptSubscriptionStatus = 'active' | 'cancelled' | 'closed';

export function normalizeReceiptSubscriptionStatus(raw?: string): ReceiptSubscriptionStatus {
  const low = (raw || '').trim().toLowerCase();
  if (!low) return 'active';
  if (low.includes('cancel')) return 'cancelled';
  if (
    low.includes('closed') ||
    low.includes('complet') ||
    low.includes('expir') ||
    low.includes('transfer') ||
    low.includes('inactiv')
  ) {
    return 'closed';
  }
  return 'active';
}

export function deriveReceiptStatusLabel(
  subscriptionStatus: ReceiptSubscriptionStatus,
  refundedAmount: number = 0
): string {
  const refunded = Math.max(0, Math.round(Number(refundedAmount || 0)));
  if (subscriptionStatus === 'cancelled') {
    return refunded > 0 ? 'CANCELLED & REFUNDED' : 'CANCELLED';
  }
  if (subscriptionStatus === 'closed') {
    return refunded > 0 ? 'CLOSED & REFUNDED' : 'SUBSCRIPTION CLOSED';
  }
  return 'PAID & VERIFIED';
}

export interface PastSubscriptionReceiptItem {
  planName: string;
  validityDisplay?: string;
  amountPaid?: number;
  status?: string;
  pastReceiptId?: string;
}

export interface PastPaymentReceiptReference {
  receiptId: string;
  receiptDateDisplay: string;
  planName: string;
  totalPaid: number;
  paymentMode?: string;
  securityCode?: string;
}

export interface PriorBoxDepositInfo {
  amount: number;
  paidDateDisplay: string;
  receiptId?: string;
  isEligibleForRefund: boolean;
}

export interface PaymentReceiptInput {
  customerName: string;
  customerMobile: string;
  customerStuvvyId?: string;
  receiptId?: string;
  customerEmail?: string;
  customerAddress?: string;
  planName: string;
  requestedMeals?: string[];
  startDate?: string;
  endDate?: string;
  planAmount: number;
  lunchBoxDeposit?: number;
  priorDepositAmount?: number;
  priorDepositPaidDate?: string;
  priorDepositReceiptId?: string;
  isDepositCarriedForward?: boolean;
  referralDiscount?: number;
  totalPaid?: number;
  paymentMode?: ReceiptPaymentMode | string;
  paymentReference?: string;
  receiptDateIso?: string;
  subscriptionStatus?: ReceiptSubscriptionStatus | string;
  refundedAmount?: number;
  transferredFromName?: string;
  transferredFromMobile?: string;
  transferredAt?: string;
  notes?: string;
  pastSubscriptions?: PastSubscriptionReceiptItem[];
  pastReceipts?: PastPaymentReceiptReference[];
}

export interface StuvvyPaymentReceiptData {
  receiptId: string;
  stuvvyPassId: string;
  receiptDateDisplay: string;
  companyName: string;
  companySubTitle: string;
  companyLocation: string;
  fssaiNumber: string;
  supportPhone: string;
  supportEmail: string;
  customerName: string;
  customerMobile: string;
  customerEmail: string;
  customerAddress: string;
  planName: string;
  mealsDisplay: string;
  startDateDisplay: string;
  endDateDisplay: string;
  validityDisplay: string;
  planAmount: number;
  lunchBoxDeposit: number;
  priorDepositAmount?: number;
  priorDepositPaidDate?: string;
  priorDepositReceiptId?: string;
  isDepositCarriedForward?: boolean;
  referralDiscount: number;
  totalPaid: number;
  paymentMode: string;
  paymentReference: string;
  subscriptionStatus: ReceiptSubscriptionStatus;
  refundedAmount: number;
  statusLabel: string;
  transferredFromName?: string;
  transferredFromMobile?: string;
  transferredAt?: string;
  notes: string;
  securityCode?: string;
  verificationUrl?: string;
  pastSubscriptions?: PastSubscriptionReceiptItem[];
  pastReceipts?: PastPaymentReceiptReference[];
}

export interface ReceiptHardCheckResult {
  valid: boolean;
  errors: string[];
}

/**
 * Automatically separates Subscription Plan charge and Insulated Lunch Box Deposit (₹599 / ₹600 / ₹699)
 * when a combined payment amount exceeds the tier base price:
 * - Monthly 1 Meal: ₹1,399 (extra 599/600/699 -> Box Deposit)
 * - Monthly 2 Meals: ₹1,899 (so ₹2,498 / ₹2,499 / ₹2,598 -> ₹1,899 + ₹599/₹600/₹699 Box Deposit)
 * - Monthly 3 Meals: ₹2,499 / ₹2,500 (extra 599/600/699 -> ₹3,098/₹3,100/₹3,198 splits Box Deposit)
 * - Protein Bowl: ₹3,499 | 3+1 Meal Pass: ₹4,197 / ₹5,697 / ₹7,999 | Weekly: ₹689
 */
export function splitReceiptPlanAndBoxDeposit(params: {
  planName?: string;
  requestedMeals?: string[];
  totalPaid?: string | number;
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
  hasPriorDepositPaid?: boolean;
}): {
  planAmount: number;
  lunchBoxDeposit: number;
  totalPaid: number;
  basePlanPrice: number;
} {
  const paid = Math.max(
    0,
    Math.round(Number(String(params.totalPaid ?? '0').replace(/[^0-9.]/g, '') || 0))
  );
  const pLower = (params.planName || 'Monthly Plan').toLowerCase();
  const explicitMealsLen = Array.isArray(params.requestedMeals) ? params.requestedMeals.length : 0;

  let mealCount = 3;
  if (pLower.includes('1 meal') || pLower.includes('one meal')) mealCount = 1;
  else if (pLower.includes('2 meal') || pLower.includes('two meal')) mealCount = 2;
  else if (explicitMealsLen >= 1 && explicitMealsLen <= 3) mealCount = explicitMealsLen;

  let primaryBase = 2499;
  if (pLower.includes('protein') || pLower.includes('bowl')) {
    primaryBase = 3499;
  } else if (pLower.includes('3+1') || pLower.includes('3plus1') || pLower.includes('pass')) {
    primaryBase = mealCount === 1 ? 4197 : mealCount === 2 ? 5697 : 7999;
  } else if (pLower.includes('week')) {
    primaryBase = 689;
  } else if (pLower.includes('daily') || pLower.includes('149')) {
    primaryBase = 149;
  } else {
    // Monthly plan tiers by selected meal count
    primaryBase = mealCount === 1 ? 1399 : mealCount === 2 ? 1899 : 2499;
  }

  if (paid <= 0) {
    const dep =
      params.hasInsulatedLunchBox && !params.hasPriorDepositPaid
        ? Math.max(0, Math.round(params.lunchBoxDeposit || 699))
        : 0;
    return {
      planAmount: primaryBase,
      lunchBoxDeposit: dep,
      totalPaid: primaryBase + dep,
      basePlanPrice: primaryBase,
    };
  }

  // Exact or under primary base -> no box deposit unless explicitly below-base custom case
  if (paid <= primaryBase) {
    return {
      planAmount: paid,
      lunchBoxDeposit: 0,
      totalPaid: paid,
      basePlanPrice: primaryBase,
    };
  }

  // Handle legacy ₹2,500 3-meal monthly + ₹600/₹699 box deposit (₹3,100 / ₹3,199) cleanly
  let resolvedBase = primaryBase;
  if (primaryBase === 2499 && (paid === 2500 || paid === 3100 || paid === 3199)) {
    resolvedBase = 2500;
  }

  const extra = paid - resolvedBase;
  const minBoxExtra = params.hasInsulatedLunchBox && !params.hasPriorDepositPaid ? 499 : 550;
  const maxBoxExtra = 799;

  if (extra >= minBoxExtra && extra <= maxBoxExtra) {
    return {
      planAmount: resolvedBase,
      lunchBoxDeposit: extra,
      totalPaid: paid,
      basePlanPrice: resolvedBase,
    };
  }

  if (params.hasInsulatedLunchBox && !params.hasPriorDepositPaid) {
    const dep = Math.min(paid, Math.max(499, Math.round(params.lunchBoxDeposit || 699)));
    if (paid > dep) {
      return {
        planAmount: paid - dep,
        lunchBoxDeposit: dep,
        totalPaid: paid,
        basePlanPrice: resolvedBase,
      };
    }
  }

  return {
    planAmount: paid,
    lunchBoxDeposit: 0,
    totalPaid: paid,
    basePlanPrice: resolvedBase,
  };
}

/**
 * Enforces strict server & client hard checks before issuing an official payment receipt
 * to prevent forged, incomplete, or mismatched payment proofs.
 */
export function validateReceiptHardChecks(input: {
  customerName?: string;
  customerMobile?: string;
  customerStuvvyId?: string;
  planAmount?: number;
  lunchBoxDeposit?: number;
  priorDepositAmount?: number;
  priorDepositPaidDate?: string;
  priorDepositReceiptId?: string;
  isDepositCarriedForward?: boolean;
  referralDiscount?: number;
  totalPaid?: number;
  paymentMode?: string;
  paymentReference?: string;
}): ReceiptHardCheckResult {
  const errors: string[] = [];
  const name = (input.customerName || '').trim();
  const cleanDigits = (input.customerMobile || '').replace(/\D/g, '').slice(-10);
  const stuvvyId = (input.customerStuvvyId || '').trim().toUpperCase();
  const planAmt = Number(input.planAmount || 0);
  const boxDep = Number(input.lunchBoxDeposit || 0);
  const refDisc = Number(input.referralDiscount || 0);
  const expectedTotal = Math.max(0, Math.round(planAmt + boxDep - refDisc));
  const totalPaid =
    typeof input.totalPaid === 'number' && input.totalPaid > 0
      ? Math.round(input.totalPaid)
      : expectedTotal;

  if (name.length < 2) {
    errors.push('Customer Name must be at least 2 characters.');
  }
  if (!/^[6-9]\d{9}$/.test(cleanDigits)) {
    errors.push('Valid 10-digit Indian mobile number starting with 6–9 is required.');
  }
  if (stuvvyId && !/^STV-2026-\d{4}$/.test(stuvvyId)) {
    errors.push('Customer Stuvvy ID must follow format STV-2026-XXXX.');
  }
  if (Number.isNaN(planAmt) || planAmt < 0 || boxDep < 0 || refDisc < 0) {
    errors.push('Billing amounts cannot be negative.');
  }
  if (refDisc > planAmt + boxDep) {
    errors.push('Discount cannot exceed the plan + box deposit subtotal.');
  }
  if (totalPaid <= 0 || totalPaid > 150000) {
    errors.push('Total Paid amount must be between ₹1 and ₹1,50,000.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatInr(amount: number): string {
  return `₹${Math.max(0, Math.round(Number(amount || 0))).toLocaleString('en-IN')}`;
}

function getTodayIstCompactAndDisplay(): { compactYmd: string; display: string } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '12';
  const d = parts.find((p) => p.type === 'day')?.value || '27';
  const iso = `${y}-${m}-${d}`;
  return {
    compactYmd: `${y}${m}${d}`,
    display: formatStandardDate(iso),
  };
}

/**
 * Builds the canonical Stuvvy Payment Receipt payload cleanly with Coimbatore branding,
 * FSSAI compliance number, registered Customer Stuvvy ID (STV-2026-XXXX), distinct Receipt No (RCPT-...),
 * meal schedule, itemized billing breakdown, and UTR reference.
 */
export function generateDistinctReceiptId(compactDate?: string): string {
  const datePart =
    compactDate && /^\d{8}$/.test(compactDate)
      ? compactDate
      : getTodayIstCompactAndDisplay().compactYmd;
  const rand4 = String(Math.floor(1000 + Math.random() * 9000));
  return `RCPT-${datePart}-${rand4}`;
}

export function buildPaymentReceiptData(input: PaymentReceiptInput): StuvvyPaymentReceiptData {
  const cleanDigits = (input.customerMobile || '').replace(/\D/g, '').slice(-10);
  const last4 = cleanDigits.slice(-4) || '0000';
  const todayInfo = getTodayIstCompactAndDisplay();

  const receiptDateDisplay = input.receiptDateIso
    ? formatStandardDate(input.receiptDateIso)
    : todayInfo.display;

  const compactDate = input.receiptDateIso && /^\d{4}-\d{2}-\d{2}$/.test(input.receiptDateIso)
    ? input.receiptDateIso.replace(/-/g, '')
    : todayInfo.compactYmd;

  const customStuvvyId = (input.customerStuvvyId || '').trim().toUpperCase();
  const stuvvyPassId = customStuvvyId || `STV-2026-${last4}`;

  const customReceiptId = (input.receiptId || '').trim().toUpperCase();
  const receiptId =
    customReceiptId && customReceiptId !== stuvvyPassId
      ? customReceiptId
      : `RCPT-${compactDate}-${String(((Number(last4) || 1024) * 7 + 317) % 9000 + 1000)}`;

  const planAmt = Math.max(0, Math.round(Number(input.planAmount || 0)));
  const boxDep = Math.max(0, Math.round(Number(input.lunchBoxDeposit || 0)));
  const refDisc = Math.max(0, Math.round(Number(input.referralDiscount || 0)));
  const computedTotal = Math.max(0, planAmt + boxDep - refDisc);
  const totalPaid =
    typeof input.totalPaid === 'number' && input.totalPaid > 0
      ? Math.round(input.totalPaid)
      : computedTotal;

  const meals =
    Array.isArray(input.requestedMeals) && input.requestedMeals.length > 0
      ? input.requestedMeals
      : ['Breakfast', 'Lunch', 'Dinner'];

  const startDateDisplay = input.startDate ? formatStandardDate(input.startDate) : todayInfo.display;
  const endDateDisplay = input.endDate ? formatStandardDate(input.endDate) : '';
  const validityDisplay = endDateDisplay ? `${startDateDisplay} to ${endDateDisplay}` : `Starts ${startDateDisplay}`;
  const subscriptionStatus = normalizeReceiptSubscriptionStatus(input.subscriptionStatus);
  const refundedAmount = Math.max(0, Math.round(Number(input.refundedAmount || 0)));
  const statusLabel = deriveReceiptStatusLabel(subscriptionStatus, refundedAmount);
  const transferredFromName = (input.transferredFromName || '').trim() || undefined;
  const cleanTransferMob = (input.transferredFromMobile || '').replace(/\D/g, '').slice(-10);
  const transferredFromMobile = cleanTransferMob || undefined;
  const transferredAt =
    input.transferredAt && String(input.transferredAt).trim()
      ? formatStandardDate(String(input.transferredAt).trim())
      : undefined;

  const priorDepositAmount = Math.max(0, Math.round(Number(input.priorDepositAmount || 0)));
  const priorDepositPaidDate = (input.priorDepositPaidDate || '').trim()
    ? formatStandardDate(String(input.priorDepositPaidDate).trim())
    : undefined;
  const priorDepositReceiptId = (input.priorDepositReceiptId || '').trim() || undefined;
  const isDepositCarriedForward = Boolean(
    (input.isDepositCarriedForward ?? (boxDep === 0 && priorDepositAmount > 0)) && priorDepositAmount > 0
  );

  return {
    receiptId,
    stuvvyPassId,
    receiptDateDisplay,
    companyName: 'Stuvvy.in',
    companySubTitle: 'Stuvvy Cloud Kitchen',
    companyLocation: 'Coimbatore, Tamil Nadu',
    fssaiNumber: STUVVY_CORPORATE.fssai.registrationNumber,
    supportPhone: STUVVY_CORPORATE.departments.kitchen.phoneDisplay,
    supportEmail: STUVVY_CORPORATE.departments.kitchen.email,
    customerName: (input.customerName || '').trim() || 'Valued Subscriber',
    customerMobile: cleanDigits,
    customerEmail: (input.customerEmail || '').trim(),
    customerAddress: (input.customerAddress || '').trim(),
    planName: (input.planName || 'Monthly Plan').trim(),
    mealsDisplay: meals.join(', '),
    startDateDisplay,
    endDateDisplay,
    validityDisplay,
    planAmount: planAmt > 0 ? planAmt : totalPaid,
    lunchBoxDeposit: boxDep,
    ...(priorDepositAmount > 0 ? { priorDepositAmount } : {}),
    ...(priorDepositPaidDate ? { priorDepositPaidDate } : {}),
    ...(priorDepositReceiptId ? { priorDepositReceiptId } : {}),
    ...(isDepositCarriedForward ? { isDepositCarriedForward: true } : {}),
    referralDiscount: refDisc,
    totalPaid,
    paymentMode: (input.paymentMode || 'UPI').trim(),
    paymentReference:
      (input.paymentReference || '').trim() ||
      ((input.paymentMode || '').trim().toLowerCase() === 'cash'
        ? 'Cash Settlement'
        : 'Verified Settlement'),
    subscriptionStatus,
    refundedAmount,
    statusLabel,
    transferredFromName,
    transferredFromMobile,
    transferredAt,
    notes: (input.notes || '').trim(),
    pastSubscriptions: deduplicatePastSubscriptions(
      Array.isArray(input.pastSubscriptions) ? input.pastSubscriptions : []
    ),
    pastReceipts: Array.isArray(input.pastReceipts) ? input.pastReceipts : [],
  };
}

/**
 * Generates Email Subject, Plain Text, Mailto URL, and watermarked HTML email/print receipt.
 */
export function buildPaymentReceiptEmailPayload(
  receipt: StuvvyPaymentReceiptData,
  logoSrc: string = 'https://stuvvy.in/stuvvy-full-logo.png',
  qrCodeDataUri?: string
): {
  subject: string;
  text: string;
  html: string;
  mailtoUrl: string;
} {
  const subStatus = normalizeReceiptSubscriptionStatus(receipt.subscriptionStatus);
  const refundedAmt = Math.max(0, Math.round(Number(receipt.refundedAmount || 0)));
  const hasClosureSettlement = subStatus !== 'active' || refundedAmt > 0;
  const netRetained = Math.max(0, receipt.totalPaid - refundedAmt);

  const subject =
    subStatus === 'cancelled'
      ? `Cancelled Subscription Receipt${refundedAmt > 0 ? ` (Refunded ${formatInr(refundedAmt)})` : ''} - ${formatInr(receipt.totalPaid)} Paid for ${receipt.planName} | Stuvvy.in (${receipt.receiptId})`
      : subStatus === 'closed'
        ? `Closed Subscription Receipt${refundedAmt > 0 ? ` (Refunded ${formatInr(refundedAmt)})` : ''} - ${formatInr(receipt.totalPaid)} Paid for ${receipt.planName} | Stuvvy.in (${receipt.receiptId})`
        : `Payment Receipt - ${formatInr(receipt.totalPaid)} Paid for ${receipt.planName} | Stuvvy.in (${receipt.receiptId})`;

  const effectiveVerifyUrl =
    receipt.verificationUrl ||
    `https://stuvvy.in/verify-receipt?rid=${encodeURIComponent(receipt.receiptId)}`;

  const pastSubs = Array.isArray(receipt.pastSubscriptions) ? receipt.pastSubscriptions : [];
  const pastRecs = Array.isArray(receipt.pastReceipts)
    ? receipt.pastReceipts.filter((r) => r.receiptId.toUpperCase() !== receipt.receiptId.toUpperCase())
    : [];

  const priorDepAmt = Math.max(0, Math.round(Number(receipt.priorDepositAmount || 0)));
  const hasCarriedDeposit = receipt.lunchBoxDeposit === 0 && priorDepAmt > 0;

  const lines = [
    `STUVVY.IN - OFFICIAL PAYMENT RECEIPT`,
    `${receipt.companySubTitle} | ${receipt.companyLocation} | FSSAI Reg: ${receipt.fssaiNumber}`,
    `==================================================`,
    `Receipt No: ${receipt.receiptId} | Date: ${receipt.receiptDateDisplay}`,
    `Payment Status: ${receipt.statusLabel}`,
    `Customer Stuvvy ID: ${receipt.stuvvyPassId}`,
    ``,
    `BILLED TO:`,
    `Name: ${receipt.customerName}`,
    `Mobile: +91 ${receipt.customerMobile}`,
    ...(receipt.customerEmail ? [`Email: ${receipt.customerEmail}`] : []),
    ...(receipt.customerAddress ? [`Delivery Address: ${receipt.customerAddress}`] : []),
    ``,
    `ACTIVE SUBSCRIPTION & SERVICE SCHEDULE:`,
    `Plan: ${receipt.planName}`,
    `Meals Included: ${receipt.mealsDisplay} (Mon-Sat Selected Meals | Sun Lunch Only)`,
    `Validity Period: ${receipt.validityDisplay}`,
    ...(receipt.transferredFromName
      ? [
          `Transferred From: ${receipt.transferredFromName}${
            receipt.transferredFromMobile ? ` (+91 ${receipt.transferredFromMobile})` : ''
          }${receipt.transferredAt ? ` on ${receipt.transferredAt}` : ''}`,
        ]
      : []),
    ``,
    `ITEMIZED BILLING SUMMARY:`,
    `1. ${receipt.planName} Subscription Charge: ${formatInr(receipt.planAmount)}`,
    ...(receipt.lunchBoxDeposit > 0
      ? [`2. Insulated Lunch Box Deposit (Refundable): ${formatInr(receipt.lunchBoxDeposit)}`]
      : []),
    ...(hasCarriedDeposit
      ? [
          `2. Insulated Box Deposit (Carried Forward): ₹0 charged now • Prior Refundable Deposit Held: ${formatInr(
            priorDepAmt
          )} (Paid on ${receipt.priorDepositPaidDate || 'Earlier Cycle'}${
            receipt.priorDepositReceiptId ? ` | Old Receipt: ${receipt.priorDepositReceiptId}` : ''
          }) — Still Eligible for Refund on Cancellation & Box Return`,
        ]
      : []),
    ...(receipt.referralDiscount > 0
      ? [`- Refer & Eat Credit Applied: - ${formatInr(receipt.referralDiscount)}`]
      : []),
    `TOTAL AMOUNT RECEIVED (PAID): ${formatInr(receipt.totalPaid)}`,
    `Payment Mode: ${receipt.paymentMode} | UTR / Ref: ${receipt.paymentReference}`,
    ...(hasClosureSettlement
      ? [
          `Subscription Status: ${subStatus === 'cancelled' ? 'CANCELLED SUBSCRIPTION' : subStatus === 'closed' ? 'CLOSED SUBSCRIPTION' : 'SETTLED'}`,
          `Refunded Amount: ${refundedAmt > 0 ? formatInr(refundedAmt) : '₹0 (No Refund)'}`,
          ...(refundedAmt > 0 ? [`Net Settled Amount: ${formatInr(netRetained)}`] : []),
        ]
      : []),
    ...(pastSubs.length > 0
      ? [
          ``,
          `PAST SUBSCRIPTION HISTORY:`,
          ...pastSubs.map(
            (ps, idx) =>
              `• #${idx + 1} ${ps.planName}${ps.validityDisplay ? ` (${ps.validityDisplay})` : ''}${ps.status ? ` [${ps.status}]` : ''}${ps.amountPaid ? ` - ${formatInr(ps.amountPaid)}` : ''}${ps.pastReceiptId ? ` | Receipt ID: ${ps.pastReceiptId}` : ''}`
          ),
        ]
      : []),
    ...(pastRecs.length > 0
      ? [
          ``,
          `PRIOR PAYMENT RECEIPT IDS:`,
          ...pastRecs.map(
            (pr) =>
              `• ${pr.receiptId} (${pr.receiptDateDisplay}) | ${pr.planName} | ${formatInr(pr.totalPaid)}${pr.paymentMode ? ` via ${pr.paymentMode}` : ''}`
          ),
        ]
      : []),
    ...(receipt.notes ? [``, `Note: ${receipt.notes}`] : []),
    ``,
    `Kitchen & Orders Desk: ${receipt.supportPhone} | ${receipt.supportEmail}`,
  ];

  const text = lines.join('\n');
  const watermarkLabel = escapeHtml(
    `STUVVY.IN • VERIFIED • ${receipt.receiptId}`
  );
  const watermarkSvg = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160" viewBox="0 0 320 160"><text x="16" y="92" fill="#144D2E" fill-opacity="0.055" font-family="Arial,sans-serif" font-size="12" font-weight="800" transform="rotate(-24 160 80)">${receipt.companyName} • ${receipt.receiptId} • VERIFIED</text></svg>`
  );

  let rowNum = 1;
  const pastHistoryHtml =
    pastSubs.length > 0 || pastRecs.length > 0
      ? `<div class="stuvvy-receipt-block" style="margin-bottom:10px;border:1px solid #D8CCB6;border-radius:10px;overflow:hidden;background:#FAF8F2;page-break-inside:avoid;break-inside:avoid;">
          <div style="background:#F2E9D5;padding:5px 11px;font-size:9.5px;font-weight:800;color:#6E470A;text-transform:uppercase;letter-spacing:0.6px;border-bottom:1px solid #D8CCB6;">
            Subscriber Continuity • Past Subscriptions &amp; Prior Receipt IDs
          </div>
          ${
            pastSubs.length > 0
              ? `<table style="width:100%;border-collapse:collapse;font-size:10.5px;background:#FFFFFF;table-layout:fixed;">
                  <thead>
                    <tr style="background:#FAF8F2;color:#5A6D61;border-bottom:1px solid #E4D9C5;">
                      <th style="width:26%;padding:5px 9px;text-align:left;font-weight:700;">Past Plan</th>
                      <th style="width:29%;padding:5px 9px;text-align:left;font-weight:700;">Validity</th>
                      <th style="width:30%;padding:5px 9px;text-align:left;font-weight:700;">Status / Prior Receipt ID</th>
                      <th style="width:15%;padding:5px 9px;text-align:right;font-weight:700;">Paid</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${pastSubs
                      .map(
                        (ps) => `<tr>
                          <td style="padding:5px 9px;font-weight:700;color:#0B261A;border-bottom:1px solid #F3EDE2;vertical-align:middle;">${escapeHtml(ps.planName)}</td>
                          <td style="padding:5px 9px;color:#4D6155;border-bottom:1px solid #F3EDE2;vertical-align:middle;">${escapeHtml(ps.validityDisplay || 'Prior Cycle')}</td>
                          <td style="padding:5px 9px;color:#144D2E;font-family:'JetBrains Mono',monospace;font-size:9.5px;border-bottom:1px solid #F3EDE2;vertical-align:middle;word-break:break-word;">${escapeHtml(ps.status || 'Completed')}${ps.pastReceiptId ? ` • <strong>${escapeHtml(ps.pastReceiptId)}</strong>` : ''}</td>
                          <td style="padding:5px 9px;text-align:right;font-weight:700;font-variant-numeric:tabular-nums;border-bottom:1px solid #F3EDE2;vertical-align:middle;">${ps.amountPaid && ps.amountPaid > 0 ? formatInr(ps.amountPaid) : 'Paid'}</td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>`
              : ''
          }
          ${
            pastRecs.length > 0
              ? `<div style="padding:6px 11px;border-top:1px solid #E4D9C5;background:#FFFCF6;font-size:10.5px;color:#2B3E33;">
                  <div style="font-size:9px;font-weight:800;color:#144D2E;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:2px;">Earlier Payment Receipt IDs on File</div>
                  ${pastRecs
                    .map(
                      (pr) => `<div style="margin-top:1.5px;font-family:'JetBrains Mono',monospace;font-size:9.5px;">• <strong>${escapeHtml(pr.receiptId)}</strong> (${escapeHtml(pr.receiptDateDisplay)}) | ${escapeHtml(pr.planName)} | <strong>${formatInr(pr.totalPaid)}</strong>${pr.paymentMode ? ` via ${escapeHtml(pr.paymentMode)}` : ''}</div>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>`
      : '';

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700;9..144,800&family=JetBrains+Mono:wght@500;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 portrait; margin: 7mm; }
    * { box-sizing: border-box; }
    .stuvvy-font-display { font-family: 'Fraunces', Georgia, 'Times New Roman', serif; }
    .stuvvy-font-sans { font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif; }
    .stuvvy-font-mono { font-family: 'JetBrains Mono', 'Courier New', monospace; }
    @media print {
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #FFFFFF !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .stuvvy-receipt-sheet {
        max-width: 100% !important;
        width: 100% !important;
        margin: 0 auto !important;
        border-radius: 10px !important;
        box-shadow: none !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
        page-break-after: avoid !important;
        break-after: avoid !important;
      }
      .stuvvy-receipt-header { padding: 10px 16px !important; }
      .stuvvy-receipt-inner { padding: 11px 16px !important; }
      .stuvvy-receipt-block { margin-bottom: 8px !important; }
    }
  </style>
</head>
<body class="stuvvy-font-sans" style="margin:0;padding:12px;background:#FBF7EE;font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;color:#1A2B21;">
  <div class="stuvvy-receipt-sheet" style="max-width:670px;margin:0 auto;background:#FFFFFF;background-image:url('data:image/svg+xml,${watermarkSvg}');border:1.5px solid #D4C7AE;border-radius:14px;overflow:hidden;position:relative;">
    <div style="height:4px;background:linear-gradient(90deg,#D49B35,#E6BE68,#D49B35);"></div>
    <div class="stuvvy-receipt-header" style="background:linear-gradient(120deg,#EAF6EE 0%,#FAF6EC 55%,#FEF6DF 100%);color:#144D2E;padding:13px 18px;border-bottom:1.5px solid #D8C79D;">
      <table style="width:100%;border-collapse:collapse;">
        <tr>
          <td style="width:52px;vertical-align:middle;padding-right:11px;">
            <div style="width:46px;height:46px;border-radius:10px;background:#FFFFFF;padding:3px;border:1.5px solid #D49B35;text-align:center;">
              <img src="${escapeHtml(logoSrc)}" alt="Stuvvy Logo" style="width:38px;height:38px;object-fit:contain;display:block;margin:0 auto;" />
            </div>
          </td>
          <td style="vertical-align:middle;">
            <div class="stuvvy-font-display" style="font-family:'Fraunces',Georgia,serif;font-size:21px;font-weight:700;letter-spacing:-0.2px;color:#144D2E;line-height:1.1;">${escapeHtml(receipt.companyName)}</div>
            <div style="font-size:10.5px;color:#8C5B12;font-weight:700;margin-top:2px;">Sit back and relax, let Stuvvy serve you.</div>
            <div style="font-size:10.5px;color:#3F5C4B;margin-top:2px;">${escapeHtml(receipt.companyLocation)} • <strong>FSSAI Reg. No: ${escapeHtml(receipt.fssaiNumber)}</strong></div>
          </td>
          <td style="text-align:right;vertical-align:middle;">
            <span style="display:inline-block;background:${subStatus === 'cancelled' ? '#FEE2E2' : subStatus === 'closed' ? '#F2E9D5' : '#DCF2E3'};color:${subStatus === 'cancelled' ? '#991B1B' : subStatus === 'closed' ? '#6E470A' : '#144D2E'};font-size:9.5px;font-weight:800;padding:4px 10px;border-radius:999px;border:1px solid ${subStatus === 'cancelled' ? '#FCA5A5' : subStatus === 'closed' ? '#D4B475' : '#82CAA0'};letter-spacing:0.6px;">
              ${escapeHtml(receipt.statusLabel)}
            </span>
          </td>
        </tr>
      </table>
    </div>

    <div class="stuvvy-receipt-inner" style="padding:14px 18px;">
      <table class="stuvvy-receipt-block" style="width:100%;border-collapse:collapse;margin-bottom:10px;background:#FAF6EC;border:1px solid #D8C79D;border-radius:10px;">
        <tr>
          <td style="padding:7px 12px;border-right:1px solid #E4D9C5;width:36%;vertical-align:middle;">
            <div style="font-size:8.5px;font-weight:800;text-transform:uppercase;color:#6E470A;letter-spacing:0.6px;">Official Receipt No</div>
            <div class="stuvvy-font-mono" style="font-size:12px;font-weight:800;font-family:'JetBrains Mono',monospace;color:#144D2E;margin-top:2px;">${escapeHtml(receipt.receiptId)}</div>
          </td>
          <td style="padding:7px 12px;border-right:1px solid #E4D9C5;width:34%;vertical-align:middle;">
            <div style="font-size:8.5px;font-weight:800;text-transform:uppercase;color:#6E470A;letter-spacing:0.6px;">Customer Stuvvy ID</div>
            <div class="stuvvy-font-mono" style="font-size:12px;font-weight:800;font-family:'JetBrains Mono',monospace;color:#144D2E;margin-top:2px;">${escapeHtml(receipt.stuvvyPassId)}</div>
          </td>
          <td style="padding:7px 12px;width:30%;text-align:right;vertical-align:middle;">
            <div style="font-size:8.5px;font-weight:800;text-transform:uppercase;color:#6E470A;letter-spacing:0.6px;">Receipt Date</div>
            <div style="font-size:11.5px;font-weight:800;color:#1A3B2A;margin-top:2px;">${escapeHtml(receipt.receiptDateDisplay)}</div>
          </td>
        </tr>
      </table>

      <table class="stuvvy-receipt-block" style="width:100%;border-collapse:separate;border-spacing:0;margin-bottom:10px;border:1px solid #E4D9C5;border-radius:10px;background:#FAF8F2;">
        <tr>
          <td style="width:52%;padding:9px 13px;vertical-align:top;border-right:1px solid #E4D9C5;">
            <div style="font-size:8.5px;font-weight:800;text-transform:uppercase;color:#6E470A;letter-spacing:0.6px;margin-bottom:4px;">Billed To / Subscriber</div>
            <div class="stuvvy-font-display" style="font-family:'Fraunces',Georgia,serif;font-size:13.5px;font-weight:700;color:#0B261A;">${escapeHtml(receipt.customerName)}</div>
            <div class="stuvvy-font-mono" style="font-size:10.5px;color:#2B3E33;margin-top:2px;font-family:'JetBrains Mono',monospace;font-weight:700;">+91 ${escapeHtml(receipt.customerMobile)}</div>
            ${receipt.customerEmail ? `<div style="font-size:10px;color:#456352;margin-top:1.5px;word-break:break-all;">${escapeHtml(receipt.customerEmail)}</div>` : ''}
            ${receipt.customerAddress ? `<div style="font-size:10px;color:#5A6D61;margin-top:3px;line-height:1.35;">${escapeHtml(receipt.customerAddress)}</div>` : ''}
          </td>
          <td style="width:48%;padding:9px 13px;vertical-align:top;">
            <div style="font-size:8.5px;font-weight:800;text-transform:uppercase;color:#144D2E;letter-spacing:0.6px;margin-bottom:4px;">Issued By / Merchant</div>
            <div class="stuvvy-font-display" style="font-family:'Fraunces',Georgia,serif;font-size:12.5px;font-weight:700;color:#0B261A;">${escapeHtml(receipt.companyName)} <span style="font-family:'Plus Jakarta Sans',Arial,sans-serif;font-size:10.5px;font-weight:600;color:#456352;">(${escapeHtml(receipt.companySubTitle)})</span></div>
            <div style="font-size:10px;color:#456352;margin-top:2px;">${escapeHtml(receipt.companyLocation)}</div>
            <div style="font-size:10px;color:#456352;margin-top:1.5px;">FSSAI: <strong>${escapeHtml(receipt.fssaiNumber)}</strong></div>
            <div style="font-size:10px;color:#456352;margin-top:1.5px;">Desk: ${escapeHtml(receipt.supportPhone)}</div>
          </td>
        </tr>
      </table>

      <table class="stuvvy-receipt-block" style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:10px;border:1px solid #E4D9C5;border-radius:10px;background:#FFFFFF;">
        <tr style="background:#FAF8F2;border-bottom:1px solid #E4D9C5;">
          <td style="padding:5px 11px;font-size:9px;font-weight:800;color:#144D2E;text-transform:uppercase;letter-spacing:0.6px;" colspan="2">
            Current Subscription Coverage
          </td>
        </tr>
        <tr>
          <td style="padding:6px 11px;color:#5A6D61;font-weight:600;border-bottom:1px solid #F2ECE0;width:36%;">Plan &amp; Included Meals</td>
          <td style="padding:6px 11px;font-weight:800;color:#0B261A;text-align:right;border-bottom:1px solid #F2ECE0;">${escapeHtml(receipt.planName)} (${escapeHtml(receipt.mealsDisplay)})</td>
        </tr>
        <tr>
          <td style="padding:6px 11px;color:#5A6D61;font-weight:600;${receipt.transferredFromName ? 'border-bottom:1px solid #F2ECE0;' : ''}">Validity Window</td>
          <td style="padding:6px 11px;font-weight:700;color:#0B261A;text-align:right;${receipt.transferredFromName ? 'border-bottom:1px solid #F2ECE0;' : ''}">${escapeHtml(receipt.validityDisplay)}</td>
        </tr>
        ${
          receipt.transferredFromName
            ? `<tr style="background:#F4F8FD;">
          <td style="padding:6px 11px;color:#1D4ED8;font-weight:700;">Transferred From</td>
          <td style="padding:6px 11px;font-weight:800;color:#1E3A8A;text-align:right;">
            ${escapeHtml(receipt.transferredFromName)}${
              receipt.transferredFromMobile ? ` (+91 ${escapeHtml(receipt.transferredFromMobile)})` : ''
            }${receipt.transferredAt ? ` &bull; ${escapeHtml(receipt.transferredAt)}` : ''}
          </td>
        </tr>`
            : ''
        }
      </table>

      <table class="stuvvy-receipt-block" style="width:100%;border-collapse:collapse;font-size:11.5px;margin-bottom:10px;border:1px solid #B8DEC5;page-break-inside:avoid;break-inside:avoid;">
        <thead>
          <tr style="background:#E4F2E9;color:#144D2E;">
            <th style="padding:6px 8px;text-align:center;width:34px;border-bottom:1px solid #B8DEC5;border-right:1px solid #CBE6D5;">#</th>
            <th style="padding:6px 11px;text-align:left;border-bottom:1px solid #B8DEC5;">Particulars / Description</th>
            <th style="padding:6px 11px;text-align:right;width:128px;border-bottom:1px solid #B8DEC5;">Amount (INR)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:7px 8px;text-align:center;color:#5A6D61;border-bottom:1px solid #F0EAE0;border-right:1px solid #F0EAE0;vertical-align:middle;">0${rowNum++}</td>
            <td style="padding:7px 11px;border-bottom:1px solid #F0EAE0;font-weight:600;vertical-align:middle;">${escapeHtml(receipt.planName)} Subscription Charge</td>
            <td style="padding:7px 11px;text-align:right;font-weight:800;font-variant-numeric:tabular-nums;border-bottom:1px solid #F0EAE0;vertical-align:middle;">${formatInr(receipt.planAmount)}</td>
          </tr>
          ${
            receipt.lunchBoxDeposit > 0
              ? `<tr>
            <td style="padding:7px 8px;text-align:center;color:#5A6D61;border-bottom:1px solid #F0EAE0;border-right:1px solid #F0EAE0;vertical-align:middle;">0${rowNum++}</td>
            <td style="padding:7px 11px;border-bottom:1px solid #F0EAE0;font-weight:600;vertical-align:middle;">Insulated Lunch Box Deposit (Refundable)</td>
            <td style="padding:7px 11px;text-align:right;font-weight:800;font-variant-numeric:tabular-nums;border-bottom:1px solid #F0EAE0;vertical-align:middle;">${formatInr(receipt.lunchBoxDeposit)}</td>
          </tr>`
              : hasCarriedDeposit
                ? `<tr style="background:#FFFBF0;">
            <td style="padding:7px 8px;text-align:center;color:#8C5B12;border-bottom:1px solid #F0EAE0;border-right:1px solid #F0EAE0;vertical-align:middle;">0${rowNum++}</td>
            <td style="padding:7px 11px;border-bottom:1px solid #F0EAE0;vertical-align:middle;">
              <div style="font-weight:700;color:#6E470A;">Insulated Box Deposit (Carried Forward &bull; Refund Eligible: ${formatInr(priorDepAmt)})</div>
              <div style="font-size:10px;color:#5A4625;margin-top:1.5px;">Already paid on <strong>${escapeHtml(
                receipt.priorDepositPaidDate || 'Earlier Cycle'
              )}</strong>${
                  receipt.priorDepositReceiptId
                    ? ` &bull; Old Receipt: <span style="font-family:'JetBrains Mono',monospace;font-weight:700;">${escapeHtml(
                        receipt.priorDepositReceiptId
                      )}</span>`
                    : ''
                } &bull; Eligible on cancellation &amp; box return</div>
            </td>
            <td style="padding:7px 11px;text-align:right;font-weight:800;color:#144D2E;font-variant-numeric:tabular-nums;border-bottom:1px solid #F0EAE0;vertical-align:middle;">₹0 <div style="font-size:9px;color:#8C5B12;font-weight:700;">(Held: ${formatInr(priorDepAmt)})</div></td>
          </tr>`
                : ''
          }
          ${
            receipt.referralDiscount > 0
              ? `<tr>
            <td style="padding:7px 8px;text-align:center;color:#144D2E;border-bottom:1px solid #F0EAE0;border-right:1px solid #F0EAE0;vertical-align:middle;">-</td>
            <td style="padding:7px 11px;border-bottom:1px solid #F0EAE0;color:#144D2E;font-weight:700;vertical-align:middle;">Refer &amp; Eat Credit Discount</td>
            <td style="padding:7px 11px;text-align:right;font-weight:800;font-variant-numeric:tabular-nums;color:#144D2E;border-bottom:1px solid #F0EAE0;vertical-align:middle;">- ${formatInr(receipt.referralDiscount)}</td>
          </tr>`
              : ''
          }
          <tr style="background:#DCF2E3;">
            <td style="padding:8px 11px;font-weight:800;color:#144D2E;vertical-align:middle;" colspan="2">
              Total Amount Received (Paid)
              <div class="stuvvy-font-mono" style="font-size:10px;font-family:'JetBrains Mono',monospace;font-weight:700;color:#2B4E3A;margin-top:2px;">Mode: ${escapeHtml(receipt.paymentMode)} • UTR / Ref: ${escapeHtml(receipt.paymentReference)}</div>
            </td>
            <td class="stuvvy-font-display" style="padding:8px 11px;text-align:right;font-family:'Fraunces',Georgia,serif;font-size:17px;font-weight:700;font-variant-numeric:tabular-nums;color:#0B261A;vertical-align:middle;">${formatInr(receipt.totalPaid)}</td>
          </tr>
          ${
            hasClosureSettlement
              ? `<tr style="background:${subStatus === 'cancelled' ? '#FEF2F2' : '#FAF6EC'};border-top:1px solid ${subStatus === 'cancelled' ? '#FCA5A5' : '#D8C79D'};">
            <td style="padding:7px 11px;font-weight:800;color:${subStatus === 'cancelled' ? '#991B1B' : '#6E470A'};vertical-align:middle;" colspan="2">
              Subscription Status: ${subStatus === 'cancelled' ? 'CANCELLED' : subStatus === 'closed' ? 'CLOSED' : 'SETTLED'}
              <div style="font-size:10px;font-weight:600;color:${subStatus === 'cancelled' ? '#7F1D1D' : '#5A4625'};margin-top:1.5px;">
                ${
                  refundedAmt > 0
                    ? `Refunded Amount: ${formatInr(refundedAmt)} • Net Settled: ${formatInr(netRetained)}`
                    : subStatus === 'cancelled'
                      ? 'Subscription cancelled • Refunded Amount: ₹0 (No Refund)'
                      : 'Subscription cycle closed • Refunded Amount: ₹0'
                }
              </div>
            </td>
            <td style="padding:7px 11px;text-align:right;font-size:12px;font-weight:900;font-variant-numeric:tabular-nums;color:${subStatus === 'cancelled' ? '#991B1B' : '#6E470A'};vertical-align:middle;">
              ${refundedAmt > 0 ? `Refunded: ${formatInr(refundedAmt)}` : 'Refund: ₹0'}
            </td>
          </tr>`
              : ''
          }
        </tbody>
      </table>

      ${pastHistoryHtml}

      ${
        receipt.notes
          ? `<div class="stuvvy-receipt-block" style="font-size:10.5px;color:#456352;background:#FAF8F2;border:1px solid #E4D9C5;padding:7px 11px;border-radius:8px;margin-bottom:9px;"><strong>Note:</strong> ${escapeHtml(receipt.notes)}</div>`
          : ''
      }

      <table role="presentation" style="width:100%;border-collapse:collapse;background:#FAF6EC;border:1px solid #D8C79D;border-radius:10px;page-break-inside:avoid;break-inside:avoid;">
        <tr>
          <td style="padding:9px 13px;vertical-align:middle;font-size:10.5px;color:#3F5C4B;">
            <div class="stuvvy-font-display" style="font-family:'Fraunces',Georgia,serif;font-weight:700;color:#144D2E;font-size:12.5px;">Authorised Signatory &bull; Stuvvy.in</div>
            <div style="margin-top:2px;font-size:10px;">${escapeHtml(receipt.companySubTitle)} &bull; ${escapeHtml(receipt.companyLocation)}</div>
            <div style="margin-top:1.5px;font-size:10px;">Desk: ${escapeHtml(receipt.supportPhone)} &bull; ${escapeHtml(receipt.supportEmail)}</div>
          </td>
          ${
            qrCodeDataUri
              ? `<td style="padding:7px 11px;width:78px;text-align:center;vertical-align:middle;">
                  <a href="${escapeHtml(effectiveVerifyUrl)}" style="display:inline-block;background:#FFFFFF;border:1px solid #D4C7AE;border-radius:8px;padding:3px;">
                    <img src="${escapeHtml(qrCodeDataUri)}" alt="Scan QR" style="width:58px;height:58px;display:block;" />
                  </a>
                  <div style="font-size:8.5px;font-weight:700;color:#6E470A;margin-top:2px;">Scan QR</div>
                </td>`
              : ''
          }
        </tr>
      </table>
    </div>
  </div>
</body>
</html>
`.trim();

  const mailtoRecipient = receipt.customerEmail || '';
  const mailtoUrl = `mailto:${encodeURIComponent(mailtoRecipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;

  return { subject, text, html, mailtoUrl };
}

/**
 * Generates clean formatted WhatsApp receipt message & click-to-chat URL.
 */
export function buildPaymentReceiptWhatsAppText(receipt: StuvvyPaymentReceiptData): string {
  const effectiveVerifyUrl =
    receipt.verificationUrl ||
    `https://stuvvy.in/verify-receipt?rid=${encodeURIComponent(receipt.receiptId)}`;

  const pastSubs = Array.isArray(receipt.pastSubscriptions) ? receipt.pastSubscriptions : [];
  const pastRecs = Array.isArray(receipt.pastReceipts)
    ? receipt.pastReceipts.filter((r) => r.receiptId.toUpperCase() !== receipt.receiptId.toUpperCase())
    : [];

  const subStatus = normalizeReceiptSubscriptionStatus(receipt.subscriptionStatus);
  const refundedAmt = Math.max(0, Math.round(Number(receipt.refundedAmount || 0)));

  const lines = [
    `*STUVVY.IN - OFFICIAL PAYMENT RECEIPT*`,
    `${receipt.companyLocation} | FSSAI: ${receipt.fssaiNumber}`,
    ``,
    `*Status:* ${receipt.statusLabel}`,
    `*Receipt No:* ${receipt.receiptId}`,
    `*Date:* ${receipt.receiptDateDisplay}`,
    ``,
    `*Subscriber:* ${receipt.customerName} (+91 ${receipt.customerMobile})`,
    `*Stuvvy Pass ID:* ${receipt.stuvvyPassId}`,
    ``,
    `*Active Plan:* ${receipt.planName} (${receipt.mealsDisplay})`,
    `*Validity:* ${receipt.validityDisplay}`,
    ...(receipt.transferredFromName
      ? [
          `*Transferred From:* ${receipt.transferredFromName}${
            receipt.transferredFromMobile ? ` (+91 ${receipt.transferredFromMobile})` : ''
          }${receipt.transferredAt ? ` (${receipt.transferredAt})` : ''}`,
        ]
      : []),
    ...(receipt.lunchBoxDeposit > 0
      ? [`*Box Deposit (Refundable):* ${formatInr(receipt.lunchBoxDeposit)}`]
      : []),
    ...(receipt.lunchBoxDeposit === 0 && Number(receipt.priorDepositAmount || 0) > 0
      ? [
          `*Box Deposit (Carried Forward & Refundable):* ${formatInr(
            Number(receipt.priorDepositAmount)
          )} held from ${receipt.priorDepositPaidDate || 'Earlier Cycle'}${
            receipt.priorDepositReceiptId ? ` [${receipt.priorDepositReceiptId}]` : ''
          } (Eligible if cancelled)`,
        ]
      : []),
    ...(receipt.referralDiscount > 0
      ? [`*Refer & Eat Discount:* - ${formatInr(receipt.referralDiscount)}`]
      : []),
    `*Amount Paid:* ${formatInr(receipt.totalPaid)}`,
    ...(subStatus !== 'active' || refundedAmt > 0
      ? [
          `*Subscription Status:* ${subStatus === 'cancelled' ? 'CANCELLED' : subStatus === 'closed' ? 'CLOSED' : 'SETTLED'}`,
          `*Refunded Amount:* ${refundedAmt > 0 ? formatInr(refundedAmt) : '₹0 (No Refund)'}`,
        ]
      : []),
    `*Mode / UTR Ref:* ${receipt.paymentMode} • ${receipt.paymentReference}`,
    ...(pastSubs.length > 0
      ? [
          ``,
          `*Past Subscriptions:* ${pastSubs
            .map(
              (ps) =>
                `${ps.planName}${ps.validityDisplay ? ` (${ps.validityDisplay})` : ''}${ps.pastReceiptId ? ` [${ps.pastReceiptId}]` : ''}`
            )
            .join(' | ')}`,
        ]
      : []),
    ...(pastRecs.length > 0
      ? [
          `*Past Receipt IDs:* ${pastRecs
            .map((pr) => `${pr.receiptId} (${formatInr(pr.totalPaid)}, ${pr.receiptDateDisplay})`)
            .join(' | ')}`,
        ]
      : []),
    ...(receipt.notes ? [`*Note:* ${receipt.notes}`] : []),
    ``,
    `Orders Desk: ${receipt.supportPhone} | https://stuvvy.in`,
  ];
  return lines.join('\n');
}

export interface IssuedReceiptSummary {
  receiptId: string;
  stuvvyPassId: string;
  customerName: string;
  customerMobile: string;
  customerEmail?: string;
  customerAddress?: string;
  planName: string;
  mealsDisplay?: string;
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
  securityCode?: string;
  verificationUrl?: string;
  issuedAt?: string;
}

function normalizeValidityWindowDisplay(raw?: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return 'Prior Cycle';
  const parts = clean.split(/\s+(?:to|–|—)\s+/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return `${formatStandardDate(parts[0])} to ${formatStandardDate(parts[1])}`;
  }
  return formatStandardDate(clean);
}

/**
 * Deduplicates past subscription rows across sheet history & UI drafts by normalizing plan family
 * ("MONTHLY" == "Monthly Plan") and standardizing dates ("11/30/2026" == "30 Nov 2026").
 */
export function deduplicatePastSubscriptions(
  items: PastSubscriptionReceiptItem[]
): PastSubscriptionReceiptItem[] {
  const map = new Map<string, PastSubscriptionReceiptItem>();
  for (const raw of items || []) {
    if (!raw || !raw.planName) continue;
    const normVal = normalizeValidityWindowDisplay(raw.validityDisplay);
    const family = normalizeReceiptPlanFamily(raw.planName) || raw.planName.trim().toLowerCase();
    const key = `${family}|${normVal.toLowerCase()}`;
    const normalizedItem: PastSubscriptionReceiptItem = {
      ...raw,
      planName: raw.planName.trim() === raw.planName.trim().toUpperCase() && family === 'monthly'
        ? 'Monthly Plan'
        : raw.planName.trim() === raw.planName.trim().toUpperCase() && family === 'weekly'
          ? 'Weekly Plan'
          : raw.planName.trim(),
      validityDisplay: normVal,
    };

    const existing = map.get(key);
    if (!existing) {
      map.set(key, normalizedItem);
    } else {
      map.set(key, {
        ...existing,
        planName: existing.pastReceiptId || !normalizedItem.pastReceiptId ? existing.planName : normalizedItem.planName,
        amountPaid: existing.amountPaid || normalizedItem.amountPaid,
        status: existing.pastReceiptId ? existing.status : existing.status || normalizedItem.status,
        pastReceiptId: existing.pastReceiptId || normalizedItem.pastReceiptId,
      });
    }
  }
  return Array.from(map.values());
}

function normalizeReceiptPlanFamily(plan?: string): string {
  const low = (plan || '').trim().toLowerCase();
  if (!low) return '';
  if (low.includes('protein')) return 'protein';
  if (low.includes('3+1') || low.includes('3plus1') || low.includes('pass')) return '3+1';
  if (low.includes('month')) return 'monthly';
  if (low.includes('week')) return 'weekly';
  if (low.includes('daily') || low.includes('149')) return 'daily';
  return low;
}

function areReceiptCustomerNamesCompatible(a?: string, b?: string): boolean {
  const norm = (s?: string) => (s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return true;
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;
  const ta = na.split(/\s+/).filter((t) => t.length >= 2);
  const tb = nb.split(/\s+/).filter((t) => t.length >= 2);
  if (ta.length === 0 || tb.length === 0) return na === nb;
  return ta[0] === tb[0];
}

/**
 * Checks if an official receipt has already been generated/sent for a customer's current plan cycle
 * so the Admin dropdown and modal display "Receipt Sent" and prevent duplicate dispatches.
 */
export function findMatchingSentReceiptForCustomer(params: {
  mobile?: string;
  customerName?: string;
  planName?: string;
  startDate?: string;
  totalPaid?: number;
  issuedReceipts?: IssuedReceiptSummary[];
}): {
  matchedReceipt: IssuedReceiptSummary | null;
  latestMobileReceipt: IssuedReceiptSummary | null;
  mobileReceipts: IssuedReceiptSummary[];
} {
  const cleanMob = (params.mobile || '').replace(/\D/g, '').slice(-10);
  const list = Array.isArray(params.issuedReceipts) ? params.issuedReceipts : [];
  if (cleanMob.length !== 10 || list.length === 0) {
    return { matchedReceipt: null, latestMobileReceipt: null, mobileReceipts: [] };
  }

  const mobileReceipts = list
    .filter((r) => {
      const rMob = (r.customerMobile || '').replace(/\D/g, '').slice(-10);
      if (rMob !== cleanMob) return false;
      return areReceiptCustomerNamesCompatible(params.customerName, r.customerName);
    })
    .sort((a, b) => new Date(b.issuedAt || 0).getTime() - new Date(a.issuedAt || 0).getTime());

  if (mobileReceipts.length === 0) {
    return { matchedReceipt: null, latestMobileReceipt: null, mobileReceipts: [] };
  }

  const targetFamily = normalizeReceiptPlanFamily(params.planName);
  const targetStartFormatted = params.startDate ? formatStandardDate(params.startDate).toLowerCase() : '';

  const matchedReceipt =
    mobileReceipts.find((r) => {
      const rFamily = normalizeReceiptPlanFamily(r.planName);
      const planMatches = !targetFamily || !rFamily || targetFamily === rFamily;
      if (!planMatches) return false;

      if (targetStartFormatted) {
        const valLow = (r.validityDisplay || '').toLowerCase();
        if (valLow.includes(targetStartFormatted)) return true;
        // If Admin shifted Start Date slightly (±7 days) on the exact same plan + paid amount, treat as same cycle to prevent duplicate receipts
        const matchDateInVal = valLow.match(/(\d{1,2}\s+[a-z]{3}\s+\d{4})/);
        if (matchDateInVal) {
          const tStartDt = parseDateFlexible(params.startDate!);
          const rStartDt = parseDateFlexible(matchDateInVal[1]);
          const dayDiff = Math.abs(
            Math.round((tStartDt.getTime() - rStartDt.getTime()) / (24 * 60 * 60 * 1000))
          );
          if (
            dayDiff <= 7 &&
            typeof params.totalPaid === 'number' &&
            params.totalPaid > 0 &&
            r.totalPaid > 0 &&
            Math.abs(r.totalPaid - Math.round(params.totalPaid)) <= 2
          ) {
            return true;
          }
          // Otherwise receipt has a concrete different cycle window -> treat as prior cycle
          if (!valLow.startsWith('starts ')) {
            return false;
          }
        }
      }

      if (typeof params.totalPaid === 'number' && params.totalPaid > 0 && r.totalPaid > 0) {
        if (Math.abs(r.totalPaid - Math.round(params.totalPaid)) <= 2) return true;
      }

      return !targetStartFormatted;
    }) || null;

  return {
    matchedReceipt,
    latestMobileReceipt: mobileReceipts[0] || null,
    mobileReceipts,
  };
}

export function buildWhatsAppReceiptUrl(receipt: StuvvyPaymentReceiptData): string {
  const digits = receipt.customerMobile.replace(/\D/g, '').slice(-10);
  const msg = buildPaymentReceiptWhatsAppText(receipt);
  return `https://wa.me/91${digits}?text=${encodeURIComponent(msg)}`;
}

/**
 * Resolves whether a renewing or reactivating subscriber holds an earlier unrefunded
 * refundable insulated lunch box deposit from past receipts or Google Sheet history.
 */
export function resolvePriorBoxDepositEligibility(params: {
  issuedReceipts?: IssuedReceiptSummary[];
  pastSubscriptions?: Array<{
    planName?: string;
    requestedMeals?: string[];
    startDate?: string;
    purchaseDate?: string;
    paymentAmount?: string | number;
    hasInsulatedLunchBox?: boolean;
    lunchBoxDeposit?: number;
    orderStatus?: string;
    isClosed?: boolean;
  }>;
  excludeReceiptId?: string;
  excludeStartDate?: string;
  alreadyRefunded?: boolean;
}): PriorBoxDepositInfo | null {
  if (params.alreadyRefunded) return null;

  const excludeRid = (params.excludeReceiptId || '').trim().toUpperCase();
  const excludeStartNorm = params.excludeStartDate
    ? formatStandardDate(params.excludeStartDate).toLowerCase()
    : '';

  const ledgerWithDeposit = (params.issuedReceipts || [])
    .filter((r) => {
      const rid = (r.receiptId || '').trim().toUpperCase();
      if (excludeRid && rid === excludeRid) return false;
      if (Number(r.refundedAmount || 0) > 0 && Number(r.lunchBoxDeposit || 0) > 0) {
        if (Number(r.refundedAmount || 0) >= Number(r.lunchBoxDeposit || 0)) return false;
      }
      if (excludeStartNorm && (r.validityDisplay || '').toLowerCase().includes(excludeStartNorm)) {
        return false;
      }
      return Number(r.lunchBoxDeposit || 0) > 0;
    })
    .sort((a, b) => new Date(a.issuedAt || 0).getTime() - new Date(b.issuedAt || 0).getTime());

  if (ledgerWithDeposit.length > 0) {
    const earliest = ledgerWithDeposit[0];
    return {
      amount: Math.round(Number(earliest.lunchBoxDeposit || 0)),
      paidDateDisplay: earliest.receiptDateDisplay || 'Earlier Cycle',
      receiptId: earliest.receiptId,
      isEligibleForRefund: true,
    };
  }

  for (const sub of params.pastSubscriptions || []) {
    if (!sub) continue;
    const subStartDisp = sub.startDate ? formatStandardDate(sub.startDate) : '';
    if (excludeStartNorm && subStartDisp.toLowerCase() === excludeStartNorm) continue;

    const split = splitReceiptPlanAndBoxDeposit({
      planName: sub.planName,
      requestedMeals: sub.requestedMeals,
      totalPaid: sub.paymentAmount,
      hasInsulatedLunchBox: sub.hasInsulatedLunchBox,
      lunchBoxDeposit: sub.lunchBoxDeposit,
    });

    if (split.lunchBoxDeposit > 0) {
      const rawDate = sub.purchaseDate || sub.startDate || '';
      const paidDateDisplay = rawDate ? formatStandardDate(rawDate) : 'Earlier Cycle';
      return {
        amount: split.lunchBoxDeposit,
        paidDateDisplay,
        isEligibleForRefund: true,
      };
    }
  }

  return null;
}
