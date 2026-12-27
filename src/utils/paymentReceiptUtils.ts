import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { formatStandardDate } from './subscriptionUtils';

export type ReceiptPaymentMode = 'GPay' | 'PhonePe' | 'UPI' | 'Bank Transfer' | 'Cash';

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
}

export interface ReceiptHardCheckResult {
  valid: boolean;
  errors: string[];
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

  const lines = [
    `STUVVY.IN - OFFICIAL PAYMENT RECEIPT`,
    `${receipt.companySubTitle} | ${receipt.companyLocation} | FSSAI Reg: ${receipt.fssaiNumber}`,
    ``,
    `Status: ${receipt.statusLabel}`,
    `Receipt No: ${receipt.receiptId}`,
    `Receipt Date: ${receipt.receiptDateDisplay}`,
    ``,
    `Customer Name: ${receipt.customerName}`,
    `Stuvvy Pass ID: ${receipt.stuvvyPassId}`,
    `Mobile: +91 ${receipt.customerMobile}`,
    ...(receipt.customerEmail ? [`Email: ${receipt.customerEmail}`] : []),
    ...(receipt.customerAddress ? [`Delivery Address: ${receipt.customerAddress}`] : []),
    ``,
    `Plan: ${receipt.planName}`,
    `Meals Included: ${receipt.mealsDisplay} (Mon-Sat all selected meals | Sun Lunch Only)`,
    `Validity: ${receipt.validityDisplay}`,
    ``,
    `Subscription Plan Charge: ${formatInr(receipt.planAmount)}`,
    ...(receipt.lunchBoxDeposit > 0
      ? [`Insulated Lunch Box Deposit (Refundable): ${formatInr(receipt.lunchBoxDeposit)}`]
      : []),
    ...(receipt.referralDiscount > 0
      ? [`Refer & Eat Discount: - ${formatInr(receipt.referralDiscount)}`]
      : []),
    `TOTAL PAID: ${formatInr(receipt.totalPaid)}`,
    ``,
    `Payment Mode: ${receipt.paymentMode}`,
    `Transaction / UTR Ref: ${receipt.paymentReference}`,
    ...(receipt.securityCode ? [`Security Checksum: ${receipt.securityCode}`] : []),
    ...(receipt.verificationUrl ? [`Verify Receipt Authenticity: ${receipt.verificationUrl}`] : []),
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

  const html = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:16px;background:#FBF7EE;font-family:Inter,Arial,sans-serif;color:#16231C;">
  <div style="max-width:600px;margin:0 auto;background:#FFFFFF;background-image:url('data:image/svg+xml,${watermarkSvg}');border:1.5px solid #D8CCB6;border-radius:16px;overflow:hidden;position:relative;">
    <div style="background:#0B261A;color:#FFFFFF;padding:18px 22px;">
      <table style="width:100%;border-collapse:collapse;">
        <tr>
          <td style="width:58px;vertical-align:middle;padding-right:12px;">
            <div style="width:52px;height:52px;border-radius:12px;background:#FFFFFF;padding:4px;text-align:center;">
              <img src="${escapeHtml(logoSrc)}" alt="Stuvvy Logo" style="width:44px;height:44px;object-fit:contain;display:block;margin:0 auto;" />
            </div>
          </td>
          <td style="vertical-align:middle;">
            <div style="font-size:20px;font-weight:800;letter-spacing:0.4px;color:#FFFFFF;">${escapeHtml(receipt.companyName)}</div>
            <div style="font-size:11px;color:#E6BE68;margin-top:2px;">Sit back and relax, let Stuvvy serve you.</div>
            <div style="font-size:11px;color:#CFE2D5;margin-top:3px;">${escapeHtml(receipt.companyLocation)} • <strong>FSSAI Reg. No: ${escapeHtml(receipt.fssaiNumber)}</strong></div>
          </td>
        </tr>
      </table>
    </div>

    <div style="padding:20px 24px;space-y:16px;">
      <div style="background:#DCF2E3;border:1px solid #82CAA0;border-radius:10px;padding:10px 14px;margin-bottom:16px;">
        <div style="font-size:11px;font-weight:800;color:#144D2E;text-transform:uppercase;letter-spacing:0.6px;">
          Official Payment Receipt • ${escapeHtml(receipt.statusLabel)}
        </div>
        <div style="font-size:12px;color:#1A3B2A;margin-top:3px;">
          Receipt No: <strong>${escapeHtml(receipt.receiptId)}</strong> • Date: <strong>${escapeHtml(receipt.receiptDateDisplay)}</strong>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;background:#FAF8F2;border:1px solid #E4D9C5;border-radius:10px;">
        <tr>
          <td style="padding:8px 12px;color:#5A6D61;font-weight:600;border-bottom:1px solid #EDE5D5;">Subscriber Name</td>
          <td style="padding:8px 12px;font-weight:800;color:#0B261A;text-align:right;border-bottom:1px solid #EDE5D5;">${escapeHtml(receipt.customerName)}</td>
        </tr>
        <tr>
          <td style="padding:8px 12px;color:#5A6D61;font-weight:600;border-bottom:1px solid #EDE5D5;">Stuvvy Pass ID</td>
          <td style="padding:8px 12px;font-family:monospace;font-weight:800;color:#144D2E;text-align:right;border-bottom:1px solid #EDE5D5;">${escapeHtml(receipt.stuvvyPassId)}</td>
        </tr>
        <tr>
          <td style="padding:8px 12px;color:#5A6D61;font-weight:600;border-bottom:1px solid #EDE5D5;">Mobile</td>
          <td style="padding:8px 12px;font-family:monospace;font-weight:700;text-align:right;border-bottom:1px solid #EDE5D5;">+91 ${escapeHtml(receipt.customerMobile)}</td>
        </tr>
        ${
          receipt.customerEmail
            ? `<tr>
          <td style="padding:8px 12px;color:#5A6D61;font-weight:600;border-bottom:1px solid #EDE5D5;">Email</td>
          <td style="padding:8px 12px;font-weight:700;text-align:right;border-bottom:1px solid #EDE5D5;">${escapeHtml(receipt.customerEmail)}</td>
        </tr>`
            : ''
        }
        <tr>
          <td style="padding:8px 12px;color:#5A6D61;font-weight:600;border-bottom:1px solid #EDE5D5;">Meal Plan &amp; Schedule</td>
          <td style="padding:8px 12px;font-weight:700;text-align:right;border-bottom:1px solid #EDE5D5;">${escapeHtml(receipt.planName)} (${escapeHtml(receipt.mealsDisplay)})</td>
        </tr>
        <tr>
          <td style="padding:8px 12px;color:#5A6D61;font-weight:600;">Subscription Validity</td>
          <td style="padding:8px 12px;font-weight:700;text-align:right;">${escapeHtml(receipt.validityDisplay)}</td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;border:1px solid #E4D9C5;">
        <thead>
          <tr style="background:#EEF6F0;color:#144D2E;">
            <th style="padding:8px 12px;text-align:left;border-bottom:1px solid #E4D9C5;">Particulars</th>
            <th style="padding:8px 12px;text-align:right;border-bottom:1px solid #E4D9C5;">Amount (INR)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:8px 12px;border-bottom:1px solid #F0EAE0;">${escapeHtml(receipt.planName)} Subscription</td>
            <td style="padding:8px 12px;text-align:right;font-weight:700;border-bottom:1px solid #F0EAE0;">${formatInr(receipt.planAmount)}</td>
          </tr>
          ${
            receipt.lunchBoxDeposit > 0
              ? `<tr>
            <td style="padding:8px 12px;border-bottom:1px solid #F0EAE0;">Insulated Lunch Box Deposit (Refundable)</td>
            <td style="padding:8px 12px;text-align:right;font-weight:700;border-bottom:1px solid #F0EAE0;">${formatInr(receipt.lunchBoxDeposit)}</td>
          </tr>`
              : ''
          }
          ${
            receipt.referralDiscount > 0
              ? `<tr>
            <td style="padding:8px 12px;border-bottom:1px solid #F0EAE0;color:#144D2E;">Refer &amp; Eat Discount</td>
            <td style="padding:8px 12px;text-align:right;font-weight:700;color:#144D2E;border-bottom:1px solid #F0EAE0;">- ${formatInr(receipt.referralDiscount)}</td>
          </tr>`
              : ''
          }
          <tr style="background:#DCF2E3;">
            <td style="padding:10px 12px;font-weight:800;color:#144D2E;">Total Amount Received (${escapeHtml(receipt.paymentMode)} • Ref: ${escapeHtml(receipt.paymentReference)})</td>
            <td style="padding:10px 12px;text-align:right;font-size:15px;font-weight:900;color:#0B261A;">${formatInr(receipt.totalPaid)}</td>
          </tr>
        </tbody>
      </table>

      ${
        receipt.notes
          ? `<div style="font-size:11px;color:#456352;background:#FAF8F2;border:1px solid #E4D9C5;padding:9px 12px;border-radius:8px;margin-bottom:14px;"><strong>Note:</strong> ${escapeHtml(receipt.notes)}</div>`
          : ''
      }

      ${
        receipt.securityCode || qrCodeDataUri
          ? `<div style="background:#FAF8F2;border:1px solid #D8C79D;border-radius:10px;padding:10px 14px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <div style="font-size:11px;color:#2B3E33;">
            <div style="font-weight:800;color:#144D2E;text-transform:uppercase;letter-spacing:0.5px;">Anti-Tamper Verification Stamp</div>
            ${
              receipt.securityCode
                ? `<div style="margin-top:3px;">Security Code: <strong style="font-family:monospace;color:#0B261A;">${escapeHtml(receipt.securityCode)}</strong></div>`
                : ''
            }
            ${
              receipt.verificationUrl
                ? `<div style="margin-top:2px;font-size:10px;"><a href="${escapeHtml(receipt.verificationUrl)}" style="color:#144D2E;font-weight:700;">Verify online at stuvvy.in/verify-receipt</a></div>`
                : ''
            }
          </div>
          ${
            qrCodeDataUri
              ? `<img src="${escapeHtml(qrCodeDataUri)}" alt="Verify QR" style="width:64px;height:64px;border-radius:8px;border:1px solid #D8CCB6;background:#FFFFFF;padding:2px;" />`
              : ''
          }
        </div>`
          : ''
      }

      <div style="text-align:center;font-size:9px;font-family:monospace;color:#6B7280;letter-spacing:0.4px;margin-bottom:10px;padding:4px 6px;border:1px dashed #E2D9C5;border-radius:6px;background:rgba(250,248,242,0.75);">
        ${watermarkLabel}
      </div>

      <p style="font-size:12px;color:#4D6155;line-height:1.5;margin:0 0 12px;">
        Thank you for choosing <strong>Stuvvy.in</strong>! Manage meal pauses before 6 AM, track live deliveries, and view your Stuvvy Card anytime at <a href="https://stuvvy.in" style="color:#144D2E;font-weight:700;">https://stuvvy.in</a>.
      </p>
      <div style="font-size:11px;color:#6B7280;border-top:1px dashed #D8CCB6;padding-top:10px;">
        Kitchen &amp; Orders Desk: ${escapeHtml(receipt.supportPhone)} • ${escapeHtml(receipt.supportEmail)}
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
  const lines = [
    `*STUVVY.IN - PAYMENT RECEIPT*`,
    `${receipt.companyLocation} | FSSAI: ${receipt.fssaiNumber}`,
    ``,
    `*Status:* ${receipt.statusLabel}`,
    `*Receipt No:* ${receipt.receiptId}`,
    `*Date:* ${receipt.receiptDateDisplay}`,
    ``,
    `*Customer:* ${receipt.customerName} (+91 ${receipt.customerMobile})`,
    `*Stuvvy Pass ID:* ${receipt.stuvvyPassId}`,
    ``,
    `*Plan:* ${receipt.planName} (${receipt.mealsDisplay})`,
    `*Validity:* ${receipt.validityDisplay}`,
    ...(receipt.lunchBoxDeposit > 0
      ? [`*Box Deposit (Refundable):* ${formatInr(receipt.lunchBoxDeposit)}`]
      : []),
    ...(receipt.referralDiscount > 0
      ? [`*Refer & Eat Discount:* - ${formatInr(receipt.referralDiscount)}`]
      : []),
    `*Amount Paid:* ${formatInr(receipt.totalPaid)}`,
    `*Mode / UTR Ref:* ${receipt.paymentMode} • ${receipt.paymentReference}`,
    ...(receipt.securityCode ? [`*Security Code:* ${receipt.securityCode}`] : []),
    ...(receipt.verificationUrl ? [`*Verify Receipt:* ${receipt.verificationUrl}`] : []),
    ...(receipt.notes ? [`*Note:* ${receipt.notes}`] : []),
    ``,
    `Thank you! Track deliveries & pause meals anytime at https://stuvvy.in`,
    `Orders Desk: ${receipt.supportPhone}`,
  ];
  return lines.join('\n');
}

export function buildWhatsAppReceiptUrl(receipt: StuvvyPaymentReceiptData): string {
  const digits = receipt.customerMobile.replace(/\D/g, '').slice(-10);
  const msg = buildPaymentReceiptWhatsAppText(receipt);
  return `https://wa.me/91${digits}?text=${encodeURIComponent(msg)}`;
}
