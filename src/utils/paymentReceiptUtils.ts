import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { formatStandardDate } from './subscriptionUtils';

export type ReceiptPaymentMode = 'GPay' | 'PhonePe' | 'UPI' | 'Bank Transfer' | 'Cash';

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
  referralDiscount?: number;
  totalPaid?: number;
  paymentMode?: ReceiptPaymentMode | string;
  paymentReference?: string;
  receiptDateIso?: string;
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
  referralDiscount: number;
  totalPaid: number;
  paymentMode: string;
  paymentReference: string;
  statusLabel: string;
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
    const dep = params.hasInsulatedLunchBox ? Math.max(0, Math.round(params.lunchBoxDeposit || 699)) : 0;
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
  const minBoxExtra = params.hasInsulatedLunchBox ? 499 : 550;
  const maxBoxExtra = 799;

  if (extra >= minBoxExtra && extra <= maxBoxExtra) {
    return {
      planAmount: resolvedBase,
      lunchBoxDeposit: extra,
      totalPaid: paid,
      basePlanPrice: resolvedBase,
    };
  }

  if (params.hasInsulatedLunchBox) {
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
  referralDiscount?: number;
  totalPaid?: number;
  paymentMode?: string;
  paymentReference?: string;
}): ReceiptHardCheckResult {
  const errors: string[] = [];
  const name = (input.customerName || '').trim();
  const cleanDigits = (input.customerMobile || '').replace(/\D/g, '').slice(-10);
  const stuvvyId = (input.customerStuvvyId || '').trim().toUpperCase();
  const mode = (input.paymentMode || 'UPI').trim();
  const ref = (input.paymentReference || '').trim();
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
  const requiresElectronicRef = mode.toLowerCase() !== 'cash';
  if (requiresElectronicRef) {
    const alnumRef = ref.replace(/[^A-Za-z0-9]/g, '');
    if (alnumRef.length < 4 || /^verifiedmanually$/i.test(alnumRef)) {
      errors.push(
        `Valid UTR / Transaction Reference (min 4 characters) is mandatory for ${mode} payments. Select "Cash" only for cash settlements.`
      );
    }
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
    referralDiscount: refDisc,
    totalPaid,
    paymentMode: (input.paymentMode || 'UPI').trim(),
    paymentReference: (input.paymentReference || '').trim() || 'Cash Settlement',
    statusLabel: 'PAID & VERIFIED',
    notes: (input.notes || '').trim(),
    pastSubscriptions: Array.isArray(input.pastSubscriptions) ? input.pastSubscriptions : [],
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
  const subject = `Payment Receipt - ${formatInr(receipt.totalPaid)} Paid for ${receipt.planName} | Stuvvy.in (${receipt.receiptId})`;

  const effectiveVerifyUrl =
    receipt.verificationUrl ||
    `https://stuvvy.in/verify-receipt?rid=${encodeURIComponent(receipt.receiptId)}`;

  const pastSubs = Array.isArray(receipt.pastSubscriptions) ? receipt.pastSubscriptions : [];
  const pastRecs = Array.isArray(receipt.pastReceipts)
    ? receipt.pastReceipts.filter((r) => r.receiptId.toUpperCase() !== receipt.receiptId.toUpperCase())
    : [];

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
    ``,
    `ITEMIZED BILLING SUMMARY:`,
    `1. ${receipt.planName} Subscription Charge: ${formatInr(receipt.planAmount)}`,
    ...(receipt.lunchBoxDeposit > 0
      ? [`2. Insulated Lunch Box Deposit (Refundable): ${formatInr(receipt.lunchBoxDeposit)}`]
      : []),
    ...(receipt.referralDiscount > 0
      ? [`- Refer & Eat Credit Applied: - ${formatInr(receipt.referralDiscount)}`]
      : []),
    `TOTAL AMOUNT RECEIVED (PAID): ${formatInr(receipt.totalPaid)}`,
    `Payment Mode: ${receipt.paymentMode} | UTR / Ref: ${receipt.paymentReference}`,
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
              `• ${pr.receiptId} (${pr.receiptDateDisplay}) — ${pr.planName} — ${formatInr(pr.totalPaid)}${pr.paymentMode ? ` via ${pr.paymentMode}` : ''}`
          ),
        ]
      : []),
    ...(receipt.securityCode ? [``, `Anti-Tamper Security Code: ${receipt.securityCode}`] : []),
    `Verify Receipt URL: ${effectiveVerifyUrl}`,
    ...(receipt.notes ? [`Note: ${receipt.notes}`] : []),
    ``,
    `Track live deliveries, pause meals before 6 AM, and view your Stuvvy Card at https://stuvvy.in`,
    `Kitchen & Orders Desk: ${receipt.supportPhone} | ${receipt.supportEmail}`,
  ];

  const text = lines.join('\n');
  const watermarkLabel = escapeHtml(
    `STUVVY.IN • VERIFIED • ${receipt.receiptId} • ${receipt.stuvvyPassId} • ${formatInr(receipt.totalPaid)}`
  );
  const watermarkSvg = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160" viewBox="0 0 320 160"><text x="16" y="92" fill="#144D2E" fill-opacity="0.065" font-family="Arial,sans-serif" font-size="12" font-weight="800" transform="rotate(-24 160 80)">${receipt.companyName} • ${receipt.receiptId} • VERIFIED</text></svg>`
  );

  let rowNum = 1;
  const pastHistoryHtml =
    pastSubs.length > 0 || pastRecs.length > 0
      ? `<div style="margin-bottom:16px;border:1px solid #D8CCB6;border-radius:10px;overflow:hidden;background:#FAF8F2;">
          <div style="background:#F2E9D5;padding:7px 12px;font-size:10px;font-weight:800;color:#6E470A;text-transform:uppercase;letter-spacing:0.6px;border-bottom:1px solid #D8CCB6;">
            Subscriber Continuity • Past Subscriptions &amp; Prior Receipt IDs
          </div>
          ${
            pastSubs.length > 0
              ? `<table style="width:100%;border-collapse:collapse;font-size:11px;background:#FFFFFF;">
                  <thead>
                    <tr style="background:#FAF8F2;color:#5A6D61;border-bottom:1px solid #E4D9C5;">
                      <th style="padding:6px 10px;text-align:left;font-weight:700;">Past Plan</th>
                      <th style="padding:6px 10px;text-align:left;font-weight:700;">Validity</th>
                      <th style="padding:6px 10px;text-align:left;font-weight:700;">Status / Prior Receipt ID</th>
                      <th style="padding:6px 10px;text-align:right;font-weight:700;">Paid</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${pastSubs
                      .map(
                        (ps) => `<tr>
                          <td style="padding:6px 10px;font-weight:700;color:#0B261A;border-bottom:1px solid #F3EDE2;">${escapeHtml(ps.planName)}</td>
                          <td style="padding:6px 10px;color:#4D6155;border-bottom:1px solid #F3EDE2;">${escapeHtml(ps.validityDisplay || 'Prior Cycle')}</td>
                          <td style="padding:6px 10px;color:#144D2E;font-family:monospace;font-size:10px;border-bottom:1px solid #F3EDE2;">${escapeHtml(ps.status || 'Completed')}${ps.pastReceiptId ? ` • <strong>${escapeHtml(ps.pastReceiptId)}</strong>` : ''}</td>
                          <td style="padding:6px 10px;text-align:right;font-weight:700;border-bottom:1px solid #F3EDE2;">${ps.amountPaid && ps.amountPaid > 0 ? formatInr(ps.amountPaid) : 'Paid'}</td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>`
              : ''
          }
          ${
            pastRecs.length > 0
              ? `<div style="padding:8px 12px;border-top:1px solid #E4D9C5;background:#FFFCF6;font-size:11px;color:#2B3E33;">
                  <div style="font-size:10px;font-weight:800;color:#144D2E;text-transform:uppercase;margin-bottom:4px;">Earlier Payment Receipt IDs on File</div>
                  ${pastRecs
                    .map(
                      (pr) => `<div style="margin-top:2px;font-family:monospace;font-size:10.5px;">• <strong>${escapeHtml(pr.receiptId)}</strong> (${escapeHtml(pr.receiptDateDisplay)}) — ${escapeHtml(pr.planName)} — <strong>${formatInr(pr.totalPaid)}</strong>${pr.paymentMode ? ` via ${escapeHtml(pr.paymentMode)}` : ''}${pr.securityCode ? ` [${escapeHtml(pr.securityCode)}]` : ''}</div>`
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
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:16px;background:#FBF7EE;font-family:Inter,Arial,sans-serif;color:#16231C;">
  <div style="max-width:650px;margin:0 auto;background:#FFFFFF;background-image:url('data:image/svg+xml,${watermarkSvg}');border:1.5px solid #D8CCB6;border-radius:16px;overflow:hidden;position:relative;">
    <div style="height:4px;background:linear-gradient(90deg,#D49B35,#144D2E,#D49B35);"></div>
    <div style="background:#0B261A;color:#FFFFFF;padding:18px 22px;">
      <table style="width:100%;border-collapse:collapse;">
        <tr>
          <td style="width:58px;vertical-align:middle;padding-right:12px;">
            <div style="width:52px;height:52px;border-radius:12px;background:#FFFFFF;padding:4px;border:1.5px solid #D49B35;text-align:center;">
              <img src="${escapeHtml(logoSrc)}" alt="Stuvvy Logo" style="width:44px;height:44px;object-fit:contain;display:block;margin:0 auto;" />
            </div>
          </td>
          <td style="vertical-align:middle;">
            <div style="font-size:20px;font-weight:800;letter-spacing:0.4px;color:#FFFFFF;">${escapeHtml(receipt.companyName)}</div>
            <div style="font-size:11px;color:#E6BE68;margin-top:2px;">Sit back and relax, let Stuvvy serve you.</div>
            <div style="font-size:11px;color:#CFE2D5;margin-top:3px;">${escapeHtml(receipt.companyLocation)} • <strong>FSSAI Reg. No: ${escapeHtml(receipt.fssaiNumber)}</strong></div>
          </td>
          <td style="text-align:right;vertical-align:middle;">
            <span style="display:inline-block;background:#DCF2E3;color:#144D2E;font-size:10px;font-weight:800;padding:5px 10px;border-radius:999px;border:1px solid #82CAA0;letter-spacing:0.5px;">
              ${escapeHtml(receipt.statusLabel)}
            </span>
          </td>
        </tr>
      </table>
    </div>

    <div style="padding:20px 24px;">
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;background:#EEF6F0;border:1px solid #B8DEC5;border-radius:10px;">
        <tr>
          <td style="padding:10px 14px;border-right:1px solid #CBE2D3;width:36%;">
            <div style="font-size:9px;font-weight:800;text-transform:uppercase;color:#456352;letter-spacing:0.5px;">Official Receipt No</div>
            <div style="font-size:13px;font-weight:900;font-family:monospace;color:#0B261A;margin-top:2px;">${escapeHtml(receipt.receiptId)}</div>
          </td>
          <td style="padding:10px 14px;border-right:1px solid #CBE2D3;width:34%;">
            <div style="font-size:9px;font-weight:800;text-transform:uppercase;color:#456352;letter-spacing:0.5px;">Customer Stuvvy ID</div>
            <div style="font-size:13px;font-weight:900;font-family:monospace;color:#144D2E;margin-top:2px;">${escapeHtml(receipt.stuvvyPassId)}</div>
          </td>
          <td style="padding:10px 14px;width:30%;text-align:right;">
            <div style="font-size:9px;font-weight:800;text-transform:uppercase;color:#456352;letter-spacing:0.5px;">Receipt Date</div>
            <div style="font-size:12px;font-weight:800;color:#0B261A;margin-top:2px;">${escapeHtml(receipt.receiptDateDisplay)}</div>
          </td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:separate;border-spacing:0;margin-bottom:16px;border:1px solid #E4D9C5;border-radius:10px;background:#FAF8F2;">
        <tr>
          <td style="width:54%;padding:12px 14px;vertical-align:top;border-right:1px solid #E4D9C5;">
            <div style="font-size:9px;font-weight:800;text-transform:uppercase;color:#6E470A;letter-spacing:0.6px;margin-bottom:6px;">Billed To / Subscriber</div>
            <div style="font-size:13px;font-weight:900;color:#0B261A;">${escapeHtml(receipt.customerName)}</div>
            <div style="font-size:11px;color:#2B3E33;margin-top:4px;font-family:monospace;font-weight:700;">+91 ${escapeHtml(receipt.customerMobile)}</div>
            ${receipt.customerEmail ? `<div style="font-size:11px;color:#456352;margin-top:2px;word-break:break-all;">${escapeHtml(receipt.customerEmail)}</div>` : ''}
            ${receipt.customerAddress ? `<div style="font-size:10.5px;color:#5A6D61;margin-top:4px;line-height:1.4;">${escapeHtml(receipt.customerAddress)}</div>` : ''}
          </td>
          <td style="width:46%;padding:12px 14px;vertical-align:top;">
            <div style="font-size:9px;font-weight:800;text-transform:uppercase;color:#144D2E;letter-spacing:0.6px;margin-bottom:6px;">Issued By / Merchant</div>
            <div style="font-size:12px;font-weight:800;color:#0B261A;">${escapeHtml(receipt.companyName)} (${escapeHtml(receipt.companySubTitle)})</div>
            <div style="font-size:10.5px;color:#456352;margin-top:3px;">${escapeHtml(receipt.companyLocation)}</div>
            <div style="font-size:10.5px;color:#456352;margin-top:2px;">FSSAI: <strong>${escapeHtml(receipt.fssaiNumber)}</strong></div>
            <div style="font-size:10.5px;color:#456352;margin-top:2px;">Desk: ${escapeHtml(receipt.supportPhone)}</div>
          </td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;font-size:11.5px;margin-bottom:16px;border:1px solid #E4D9C5;border-radius:10px;background:#FFFFFF;">
        <tr style="background:#FAF8F2;border-bottom:1px solid #E4D9C5;">
          <td style="padding:7px 12px;font-size:10px;font-weight:800;color:#144D2E;text-transform:uppercase;letter-spacing:0.5px;" colspan="2">
            Current Subscription Coverage
          </td>
        </tr>
        <tr>
          <td style="padding:8px 12px;color:#5A6D61;font-weight:600;border-bottom:1px solid #F2ECE0;">Plan &amp; Included Meals</td>
          <td style="padding:8px 12px;font-weight:800;color:#0B261A;text-align:right;border-bottom:1px solid #F2ECE0;">${escapeHtml(receipt.planName)} (${escapeHtml(receipt.mealsDisplay)})</td>
        </tr>
        <tr>
          <td style="padding:8px 12px;color:#5A6D61;font-weight:600;">Validity Window</td>
          <td style="padding:8px 12px;font-weight:700;color:#0B261A;text-align:right;">${escapeHtml(receipt.validityDisplay)}</td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;border:1px solid #E4D9C5;">
        <thead>
          <tr style="background:#0B261A;color:#FFFFFF;">
            <th style="padding:8px 10px;text-align:center;width:36px;">#</th>
            <th style="padding:8px 12px;text-align:left;">Particulars / Description</th>
            <th style="padding:8px 12px;text-align:right;">Amount (INR)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:8px 10px;text-align:center;color:#5A6D61;border-bottom:1px solid #F0EAE0;">0${rowNum++}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #F0EAE0;font-weight:600;">${escapeHtml(receipt.planName)} Subscription Charge</td>
            <td style="padding:8px 12px;text-align:right;font-weight:800;border-bottom:1px solid #F0EAE0;">${formatInr(receipt.planAmount)}</td>
          </tr>
          ${
            receipt.lunchBoxDeposit > 0
              ? `<tr>
            <td style="padding:8px 10px;text-align:center;color:#5A6D61;border-bottom:1px solid #F0EAE0;">0${rowNum++}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #F0EAE0;font-weight:600;">Insulated Lunch Box Deposit (Refundable)</td>
            <td style="padding:8px 12px;text-align:right;font-weight:800;border-bottom:1px solid #F0EAE0;">${formatInr(receipt.lunchBoxDeposit)}</td>
          </tr>`
              : ''
          }
          ${
            receipt.referralDiscount > 0
              ? `<tr>
            <td style="padding:8px 10px;text-align:center;color:#144D2E;border-bottom:1px solid #F0EAE0;">-</td>
            <td style="padding:8px 12px;border-bottom:1px solid #F0EAE0;color:#144D2E;font-weight:700;">Refer &amp; Eat Credit Discount</td>
            <td style="padding:8px 12px;text-align:right;font-weight:800;color:#144D2E;border-bottom:1px solid #F0EAE0;">- ${formatInr(receipt.referralDiscount)}</td>
          </tr>`
              : ''
          }
          <tr style="background:#DCF2E3;">
            <td style="padding:10px 12px;font-weight:800;color:#144D2E;" colspan="2">
              Total Amount Received (Paid)
              <div style="font-size:10.5px;font-family:monospace;font-weight:700;color:#2B4E3A;margin-top:2px;">Mode: ${escapeHtml(receipt.paymentMode)} • UTR / Ref: ${escapeHtml(receipt.paymentReference)}</div>
            </td>
            <td style="padding:10px 12px;text-align:right;font-size:16px;font-weight:900;color:#0B261A;">${formatInr(receipt.totalPaid)}</td>
          </tr>
        </tbody>
      </table>

      ${pastHistoryHtml}

      ${
        receipt.notes
          ? `<div style="font-size:11px;color:#456352;background:#FAF8F2;border:1px solid #E4D9C5;padding:9px 12px;border-radius:8px;margin-bottom:14px;"><strong>Note:</strong> ${escapeHtml(receipt.notes)}</div>`
          : ''
      }

      <div style="background:#FAF8F2;border:1px solid #D8C79D;border-radius:10px;padding:10px 14px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
        <div style="font-size:11px;color:#2B3E33;min-width:0;flex:1;">
          <div style="font-weight:800;color:#144D2E;text-transform:uppercase;letter-spacing:0.5px;">Anti-Tamper Verification Seal</div>
          ${
            receipt.securityCode
              ? `<div style="margin-top:3px;">Security Code: <strong style="font-family:monospace;color:#0B261A;">${escapeHtml(receipt.securityCode)}</strong></div>`
              : `<div style="margin-top:3px;color:#5A6D61;">Receipt No: <strong style="font-family:monospace;color:#0B261A;">${escapeHtml(receipt.receiptId)}</strong></div>`
          }
          <div style="margin-top:3px;font-size:10px;word-break:break-all;">
            Verify URL: <a href="${escapeHtml(effectiveVerifyUrl)}" style="color:#144D2E;font-weight:700;font-family:monospace;">${escapeHtml(effectiveVerifyUrl)}</a>
          </div>
          <div style="margin-top:3px;font-size:9.5px;color:#6B7280;">Digitally Authenticated • Stuvvy.in Authorised Signatory</div>
        </div>
        ${
          qrCodeDataUri
            ? `<img src="${escapeHtml(qrCodeDataUri)}" alt="Verify QR" style="width:66px;height:66px;border-radius:8px;border:1px solid #D8CCB6;background:#FFFFFF;padding:2px;flex-shrink:0;" />`
            : ''
        }
      </div>

      <div style="text-align:center;font-size:9px;font-family:monospace;color:#6B7280;letter-spacing:0.4px;margin-bottom:10px;padding:4px 6px;border:1px dashed #E2D9C5;border-radius:6px;background:rgba(250,248,242,0.75);">
        ${watermarkLabel}
      </div>

      <p style="font-size:11.5px;color:#4D6155;line-height:1.5;margin:0 0 10px;">
        Thank you for subscribing with <strong>Stuvvy.in</strong>. Pause meals before 6 AM, track live deliveries, or download watermarked copies anytime at <a href="https://stuvvy.in" style="color:#144D2E;font-weight:700;">https://stuvvy.in</a>.
      </p>
      <div style="font-size:11px;color:#6B7280;border-top:1px dashed #D8CCB6;padding-top:10px;">
        Kitchen &amp; Orders Desk: ${escapeHtml(receipt.supportPhone)} • ${escapeHtml(receipt.supportEmail)} • This is a computer-generated receipt.
      </div>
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
    ...(receipt.lunchBoxDeposit > 0
      ? [`*Box Deposit (Refundable):* ${formatInr(receipt.lunchBoxDeposit)}`]
      : []),
    ...(receipt.referralDiscount > 0
      ? [`*Refer & Eat Discount:* - ${formatInr(receipt.referralDiscount)}`]
      : []),
    `*Amount Paid:* ${formatInr(receipt.totalPaid)}`,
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
    ...(receipt.securityCode ? [`*Security Code:* ${receipt.securityCode}`] : []),
    `*Verify Receipt:* ${
      receipt.verificationUrl ||
      `https://stuvvy.in/verify-receipt?rid=${encodeURIComponent(receipt.receiptId)}`
    }`,
    ...(receipt.notes ? [`*Note:* ${receipt.notes}`] : []),
    ``,
    `Thank you! Download receipts, track deliveries & pause meals at https://stuvvy.in`,
    `Orders Desk: ${receipt.supportPhone}`,
  ];
  return lines.join('\n');
}

export function buildWhatsAppReceiptUrl(receipt: StuvvyPaymentReceiptData): string {
  const digits = receipt.customerMobile.replace(/\D/g, '').slice(-10);
  const msg = buildPaymentReceiptWhatsAppText(receipt);
  return `https://wa.me/91${digits}?text=${encodeURIComponent(msg)}`;
}
