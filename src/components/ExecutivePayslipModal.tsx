'use client';

import React, { useState } from 'react';
import {
  X,
  Printer,
  Download,
  FileText,
  Fuel,
  Landmark,
  CheckCircle2,
  Lock,
  Calendar,
  Image as ImageIcon,
} from 'lucide-react';
import type { ExecutiveMonthlyPayslipData } from '@/utils/executivePayrollUtils';
import { exportPayslipAsWatermarkedPng } from '@/utils/canvasWatermarkExport';

interface ExecutivePayslipModalProps {
  payslip: ExecutiveMonthlyPayslipData | null;
  initialFocus?: 'combined' | 'petrol';
  allowLockedPreview?: boolean;
  onClose: () => void;
  onShowToast?: (msg: string) => void;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatInr(num: number): string {
  return `₹${Math.round(Number(num || 0)).toLocaleString('en-IN')}`;
}

async function resolveLogoDataUri(logoPath: string): Promise<string> {
  if (typeof window === 'undefined') return logoPath;
  const absoluteUrl = `${window.location.origin}${logoPath}`;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('logo load error'));
      img.src = absoluteUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 256;
    canvas.height = img.naturalHeight || 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0);
      return canvas.toDataURL('image/png');
    }
  } catch {
    // fallback to absolute URL
  }
  return absoluteUrl;
}

function buildStandalonePayslipHtml(
  payslip: ExecutiveMonthlyPayslipData,
  focus: 'combined' | 'petrol',
  logoSrc: string
): string {
  const isPetrolOnly = focus === 'petrol';
  const docTitle = isPetrolOnly
    ? `MONTHLY PETROL CLAIMS STATEMENT (${payslip.monthLabel.toUpperCase()})`
    : `MONTHLY EXECUTIVE PAYSLIP (${payslip.monthLabel.toUpperCase()})`;

  const bk = payslip.salary.breakdown;
  const settledAdjustmentDiff = Math.max(
    0,
    payslip.salary.baseSalaryAmount +
      payslip.salary.bonusOrAdjustment -
      payslip.salary.netSalaryAmount
  );
  const effectiveDeductionDisplay = Math.max(bk.absentDeductionAmount, settledAdjustmentDiff);
  const salarySettleTargetSuffix =
    payslip.salary.payoutTarget && payslip.salary.payoutTarget !== '-'
      ? ` (${payslip.salary.payoutTarget})`
      : '';

  const claimsRowsHtml =
    payslip.petrol.claims.length === 0
      ? `<tr><td colspan="7" style="text-align:center;color:#6b7280;padding:12px;">No petrol claims recorded in ${escapeHtml(
          payslip.monthLabel
        )}.</td></tr>`
      : payslip.petrol.claims
          .map(
            (c, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(c.claimDateDisplay)}<br/><span style="font-size:10px;color:#6b7280;">${escapeHtml(
          c.periodLabel
        )}</span></td>
        <td>${formatInr(c.totalBillAmount)}</td>
        <td>${formatInr(c.claimAmount)}</td>
        <td style="font-weight:700;color:#144d2e;">${
          c.status === 'approved' || c.status === 'paid' ? formatInr(c.approvedAmount) : 'Pending'
        }</td>
        <td style="font-weight:800;color:#0b261a;">${
          c.status === 'paid' ? formatInr(c.paidAmount) : '-'
        }</td>
        <td style="text-transform:uppercase;font-size:10px;font-weight:700;">${escapeHtml(c.status)}</td>
        <td style="font-size:10px;">${escapeHtml(c.payoutModeLabel)}: ${escapeHtml(
          c.payoutTarget
        )}<br/>Ref: ${escapeHtml(c.paymentReference)} (${escapeHtml(c.processedDateDisplay)})</td>
      </tr>`
          )
          .join('');

  const salarySectionHtml = isPetrolOnly
    ? ''
    : `
    <div class="section">
      <div class="section-title">Salary &amp; Attendance Breakdown (${escapeHtml(payslip.monthLabel)})</div>
      <table>
        <thead>
          <tr>
            <th>Component / Particulars</th>
            <th style="text-align:right;">Details / Days</th>
            <th style="text-align:right;">Amount (INR)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Monthly Base Salary</td>
            <td style="text-align:right;">${bk.daysInMonth} calendar days (₹${Math.round(
              bk.perDayRate
            )}/day)</td>
            <td style="text-align:right;font-weight:700;">${formatInr(
              payslip.salary.baseSalaryAmount
            )}</td>
          </tr>
          <tr>
            <td>Attendance &amp; Joining Eligibility</td>
            <td style="text-align:right;">${
              bk.isPartialJoiningMonth
                ? `Joined ${escapeHtml(payslip.joiningDateDisplay)} • ${bk.eligibleDaysInMonth}/${bk.daysInMonth} eligible days (Settled pro-rata)`
                : `${bk.presentDays} Present • ${bk.halfDays} Half-Day • ${bk.absentDays} Absent (${bk.eligibleDaysInMonth}/${bk.daysInMonth} eligible)`
            }</td>
            <td style="text-align:right;">${
              effectiveDeductionDisplay > 0 ? `- ${formatInr(effectiveDeductionDisplay)}` : '₹0'
            }</td>
          </tr>
          ${
            payslip.salary.bonusOrAdjustment !== 0
              ? `<tr>
            <td>Bonus / Admin Adjustment</td>
            <td style="text-align:right;">Manual payroll adjustment</td>
            <td style="text-align:right;">${formatInr(payslip.salary.bonusOrAdjustment)}</td>
          </tr>`
              : ''
          }
          <tr class="highlight-row">
            <td><strong>Net Monthly Salary (${escapeHtml(payslip.salary.statusLabel)})</strong></td>
            <td style="text-align:right;font-size:11px;">Settled via ${escapeHtml(
              payslip.salary.payoutMethodLabel
            )}${escapeHtml(salarySettleTargetSuffix)}${
              payslip.salary.paymentReference !== '-'
                ? ` • Ref: ${escapeHtml(payslip.salary.paymentReference)}`
                : ''
            }</td>
            <td style="text-align:right;"><strong>${formatInr(
              payslip.salary.netSalaryAmount
            )}</strong></td>
          </tr>
        </tbody>
      </table>
    </div>`;

  const watermarkSvg = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160" viewBox="0 0 320 160"><text x="16" y="92" fill="#144D2E" fill-opacity="0.065" font-family="Arial,sans-serif" font-size="11" font-weight="800" transform="rotate(-24 160 80)">STUVVY.IN • COIMBATORE • ${payslip.documentId}</text></svg>`
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>${escapeHtml(docTitle)} - ${escapeHtml(payslip.executiveName)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 20px; font-family: 'Segoe UI', Arial, sans-serif;
    color: #16231c; background: #ffffff; font-size: 12px; line-height: 1.45;
  }
  .sheet {
    max-width: 780px; margin: 0 auto; border: 1.5px solid #d7ccb8; border-radius: 12px;
    padding: 22px; background: #fffefb;
    background-image: url("data:image/svg+xml,${watermarkSvg}");
  }
  .header {
    display: flex; justify-content: space-between; align-items: center;
    border-bottom: 2px solid #144d2e; padding-bottom: 14px; margin-bottom: 16px; gap: 12px;
  }
  .brand { display: flex; align-items: center; gap: 12px; }
  .brand img { width: 52px; height: 52px; object-fit: contain; border-radius: 10px; border: 1px solid #e4d9c5; background: #fff; padding: 4px; }
  .brand-name { font-size: 20px; font-weight: 800; color: #0b261a; margin: 0; }
  .brand-sub { font-size: 11px; color: #456352; font-weight: 600; margin: 2px 0 0; }
  .doc-meta { text-align: right; }
  .doc-badge {
    display: inline-block; background: #dcf2e3; color: #144d2e; border: 1px solid #82caa0;
    font-size: 10px; font-weight: 800; padding: 4px 10px; border-radius: 999px; letter-spacing: 0.4px;
  }
  .doc-sub { font-size: 11px; color: #4b5563; margin-top: 5px; }
  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
  .box {
    border: 1px solid #e5dccb; border-radius: 10px; padding: 12px; background: #faf8f2;
  }
  .box-title {
    font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px;
    color: #144d2e; border-bottom: 1px solid #e5dccb; padding-bottom: 5px; margin-bottom: 8px;
  }
  .kv { display: flex; justify-content: space-between; gap: 8px; padding: 3px 0; font-size: 11px; }
  .kv .k { color: #5a6d61; font-weight: 600; }
  .kv .v { color: #0b261a; font-weight: 700; text-align: right; word-break: break-all; }
  .section { margin-bottom: 16px; }
  .section-title {
    font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;
    color: #0b261a; margin-bottom: 7px;
  }
  table { width: 100%; border-collapse: collapse; font-size: 11px; background: #fff; }
  th, td { border: 1px solid #e2d9c8; padding: 7px 9px; text-align: left; vertical-align: top; }
  th { background: #eef6f0; color: #144d2e; font-size: 10px; text-transform: uppercase; letter-spacing: 0.4px; }
  .highlight-row td { background: #f3faf5; }
  .grand-box {
    background: #dcf2e3; border: 1.5px solid #227347; border-radius: 10px; padding: 12px 16px;
    display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 10px;
  }
  .grand-label { font-size: 12px; font-weight: 800; color: #144d2e; }
  .grand-sub { font-size: 10px; color: #2b4e3a; margin-top: 2px; }
  .grand-amt { font-size: 20px; font-weight: 900; color: #0b261a; }
  .footer {
    margin-top: 16px; padding-top: 10px; border-top: 1px dashed #d5cab5;
    display: flex; justify-content: space-between; font-size: 10px; color: #6b7280;
  }
  @media print {
    body { padding: 0; background: #fff; }
    .sheet { border: none; padding: 0; max-width: 100%; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        <img src="${escapeHtml(logoSrc)}" alt="Stuvvy Logo" />
        <div>
          <h1 class="brand-name">${escapeHtml(payslip.companyName)}</h1>
          <p class="brand-sub">${escapeHtml(payslip.companySubTitle)} • ${escapeHtml(
            payslip.companyLocation
          )}</p>
        </div>
      </div>
      <div class="doc-meta">
        <span class="doc-badge">${escapeHtml(docTitle)}</span>
        <div class="doc-sub">
          Payslip ID: <strong>${escapeHtml(payslip.documentId)}</strong><br/>
          Pay Period: <strong>${escapeHtml(payslip.monthLabel)}</strong> • Released: <strong>${escapeHtml(
            payslip.releaseInfo.releaseDateDisplay
          )}</strong>
        </div>
      </div>
    </div>

    <div class="two-col">
      <div class="box">
        <div class="box-title">Executive Details</div>
        <div class="kv"><span class="k">Executive Name</span><span class="v">${escapeHtml(
          payslip.executiveName
        )}</span></div>
        <div class="kv"><span class="k">Executive ID</span><span class="v">${escapeHtml(
          payslip.executiveId
        )}</span></div>
        <div class="kv"><span class="k">Mobile Number</span><span class="v">+91 ${escapeHtml(
          payslip.executiveMobile
        )}</span></div>
        <div class="kv"><span class="k">Joining Date</span><span class="v">${escapeHtml(
          payslip.joiningDateDisplay
        )}</span></div>
        <div class="kv"><span class="k">Service City</span><span class="v">${escapeHtml(
          payslip.companyLocation
        )}</span></div>
        <div class="kv"><span class="k">Vehicle No</span><span class="v">${escapeHtml(
          payslip.vehicleNumber
        )}</span></div>
      </div>

      <div class="box">
        <div class="box-title">Bank &amp; UPI Payout Details</div>
        <div class="kv"><span class="k">Preferred Mode</span><span class="v">${escapeHtml(
          payslip.bankUpiDetails.preferredPayoutModeLabel
        )}</span></div>
        <div class="kv"><span class="k">UPI ID / GPay / PhonePe</span><span class="v">${escapeHtml(
          payslip.bankUpiDetails.upiId
        )}</span></div>
        <div class="kv"><span class="k">Account Holder</span><span class="v">${escapeHtml(
          payslip.bankUpiDetails.accountHolderName
        )}</span></div>
        <div class="kv"><span class="k">Bank Name</span><span class="v">${escapeHtml(
          payslip.bankUpiDetails.bankName
        )}</span></div>
        <div class="kv"><span class="k">Account Number</span><span class="v">${escapeHtml(
          payslip.bankUpiDetails.accountNumber
        )}</span></div>
        <div class="kv"><span class="k">IFSC Code</span><span class="v">${escapeHtml(
          payslip.bankUpiDetails.ifscCode
        )}</span></div>
      </div>
    </div>

    ${salarySectionHtml}

    <div class="section">
      <div class="section-title">Monthly Petrol Claims Summary (${escapeHtml(
        payslip.monthLabel
      )}) • ${payslip.petrol.totalClaimsCount} Claim(s)</div>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Date &amp; Period</th>
            <th>Bill</th>
            <th>Claimed</th>
            <th>Approved</th>
            <th>Paid</th>
            <th>Status</th>
            <th>Payout / Reference</th>
          </tr>
        </thead>
        <tbody>
          ${claimsRowsHtml}
          <tr class="highlight-row">
            <td colspan="2"><strong>Monthly Total Petrol Claims</strong></td>
            <td><strong>${formatInr(payslip.petrol.totalBillAmount)}</strong></td>
            <td><strong>${formatInr(payslip.petrol.totalClaimedAmount)}</strong></td>
            <td style="color:#1a5d30;"><strong>${formatInr(
              payslip.petrol.totalApprovedAmount
            )}</strong></td>
            <td style="color:#144d2e;"><strong>${formatInr(
              payslip.petrol.totalPaidPetrolOnly
            )}</strong></td>
            <td colspan="2">${payslip.petrol.approvedOrPaidCount} Approved/Paid${
              payslip.petrol.pendingCount > 0
                ? ` • ${payslip.petrol.pendingCount} Pending (${formatInr(
                    payslip.petrol.totalPendingPetrolAmount
                  )})`
                : ''
            }</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="grand-box">
      <div>
        <div class="grand-label">${
          isPetrolOnly
            ? `Total Monthly Approved Petrol Claims (${escapeHtml(payslip.monthLabel)})`
            : `Grand Total Monthly Payout (Salary + Petrol Claims)`
        }</div>
        <div class="grand-sub">${
          isPetrolOnly
            ? `Total claimed: ${formatInr(payslip.petrol.totalClaimedAmount)} • Paid/Approved: ${formatInr(
                payslip.petrol.totalApprovedOrPaidPetrol
              )}`
            : `Net Salary (${formatInr(payslip.salary.netSalaryAmount)}) + Monthly Petrol Claims (${formatInr(
                payslip.petrol.totalApprovedOrPaidPetrol
              )}) • Salary Day: ${escapeHtml(payslip.salary.salaryDayDisplay)}`
        }</div>
      </div>
      <div class="grand-amt">${formatInr(
        isPetrolOnly
          ? payslip.petrol.totalApprovedOrPaidPetrol
          : payslip.grandTotalEarningsAndClaims
      )}</div>
    </div>

    <div class="footer">
      <span>${escapeHtml(payslip.companyName)} • ${escapeHtml(payslip.companyLocation)}</span>
      <span>Computer-generated official executive statement • Generated ${escapeHtml(
        payslip.generatedAtDisplay
      )}</span>
    </div>
  </div>
</body>
</html>`;
}

export const ExecutivePayslipModal: React.FC<ExecutivePayslipModalProps> = ({
  payslip,
  initialFocus = 'combined',
  allowLockedPreview = false,
  onClose,
  onShowToast,
}) => {
  const [focus, setFocus] = useState<'combined' | 'petrol'>(initialFocus);
  const [busyAction, setBusyAction] = useState<'print' | 'html' | null>(null);

  if (!payslip) return null;

  const isLocked = !payslip.releaseInfo.isReleased && !allowLockedPreview;

  const handlePrintPdf = async () => {
    if (isLocked) return;
    try {
      setBusyAction('print');
      const logoSrc = await resolveLogoDataUri('/stuvvy-full-logo.png');
      const html = buildStandalonePayslipHtml(payslip, focus, logoSrc);

      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (!doc || !iframe.contentWindow) {
        iframe.remove();
        onShowToast?.('Could not initialize print view. Try "Download File" instead.');
        return;
      }

      doc.open();
      doc.write(html);
      doc.close();

      await new Promise((r) => setTimeout(r, 350));
      iframe.contentWindow.focus();
      iframe.contentWindow.print();

      setTimeout(() => {
        try {
          iframe.remove();
        } catch {}
      }, 2000);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadWatermarkedPng = async () => {
    if (isLocked) return;
    try {
      setBusyAction('html');
      await exportPayslipAsWatermarkedPng({ payslip, focus });
      onShowToast?.(`Downloaded watermarked PNG statement for ${payslip.monthLabel}`);
    } finally {
      setBusyAction(null);
    }
  };

  const bk = payslip.salary.breakdown;
  const settledAdjustmentDiff = Math.max(
    0,
    payslip.salary.baseSalaryAmount +
      payslip.salary.bonusOrAdjustment -
      payslip.salary.netSalaryAmount
  );
  const effectiveDeductionDisplay = Math.max(bk.absentDeductionAmount, settledAdjustmentDiff);
  const salarySettleTargetSuffix =
    payslip.salary.payoutTarget && payslip.salary.payoutTarget !== '-'
      ? ` (${payslip.salary.payoutTarget})`
      : '';

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] px-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-[#FBF7EE] border border-[#E4D9C5] rounded-3xl w-full max-w-3xl max-h-[calc(100dvh-24px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex flex-col shadow-2xl overflow-hidden text-left my-auto">
        {/* Top Control Header */}
        <div className="bg-white border-b border-[#E4D9C5] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="inline-flex rounded-xl bg-[#FAF8F2] p-1 border border-[#E4D9C5]">
              <button
                type="button"
                onClick={() => setFocus('combined')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                  focus === 'combined'
                    ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]'
                    : 'text-[#5A6D61] hover:text-[#0B261A]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Full Payslip (Salary + Petrol)</span>
              </button>
              <button
                type="button"
                onClick={() => setFocus('petrol')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                  focus === 'petrol'
                    ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]'
                    : 'text-[#5A6D61] hover:text-[#0B261A]'
                }`}
              >
                <Fuel className="w-3.5 h-3.5" />
                <span>Petrol Claims Statement</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isLocked && (
              <>
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  disabled={busyAction !== null}
                  className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] text-[#144D2E] border border-[#82CAA0] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{busyAction === 'print' ? 'Preparing...' : 'Save PDF / Print'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadWatermarkedPng}
                  disabled={busyAction !== null}
                  className="px-3 py-2 rounded-xl bg-[#F7EEDB] hover:bg-[#EFE0BE] text-[#6E470A] border border-[#D8C79D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="Download non-editable watermarked PNG payslip"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">PNG Image</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white hover:bg-red-50 text-[#5A6D61] hover:text-red-700 border border-[#E4D9C5] cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Preview */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {isLocked ? (
            <div className="bg-white border border-amber-200 rounded-2xl p-6 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-base font-black font-heading text-zinc-950">
                {payslip.monthLabel} Payslip Unlocks on {payslip.releaseInfo.releaseDateDisplay}
              </h3>
              <p className="text-xs text-zinc-600 max-w-md mx-auto leading-relaxed">
                Executive monthly payslips &amp; petrol claim statements become downloadable 3 days after month-end salary date ({payslip.releaseInfo.salaryDayDisplay}).
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#D8CCB6] rounded-2xl p-5 sm:p-7 shadow-sm space-y-5 relative overflow-hidden select-none">
              {/* Diagonal Repeating Security Watermark Overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden opacity-[0.06] grid grid-cols-2 gap-10 pt-24"
              >
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="text-[11px] font-mono font-black tracking-widest text-[#144D2E] -rotate-24 whitespace-nowrap text-center"
                  >
                    STUVVY.IN • COIMBATORE • {payslip.documentId}
                  </div>
                ))}
              </div>
              {/* Brand Header (Logo, Name, Coimbatore ONLY) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-[#144D2E] pb-4">
                <div className="flex items-center gap-3.5">
                  <img
                    src="/stuvvy-full-logo.png"
                    alt="Stuvvy Logo"
                    className="w-13 h-13 object-contain rounded-xl border border-[#E4D9C5] bg-white p-1 shrink-0"
                  />
                  <div>
                    <h2 className="text-xl font-black font-heading text-[#0B261A]">
                      {payslip.companyName}
                    </h2>
                    <p className="text-xs font-semibold text-[#456352]">
                      {payslip.companySubTitle} • {payslip.companyLocation}
                    </p>
                  </div>
                </div>

                <div className="sm:text-right space-y-1">
                  <span className="inline-block text-[10px] font-black uppercase tracking-wider bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0] px-3 py-1 rounded-full">
                    {focus === 'petrol'
                      ? `Petrol Claims Statement • ${payslip.monthLabel}`
                      : `Monthly Payslip • ${payslip.monthLabel}`}
                  </span>
                  <div className="text-[11px] text-[#5A6D61] font-mono">
                    ID: <strong className="text-[#0B261A]">{payslip.documentId}</strong> • Released:{' '}
                    <strong>{payslip.releaseInfo.releaseDateDisplay}</strong>
                  </div>
                </div>
              </div>

              {/* Executive Identity + Bank & UPI Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="bg-[#FAF8F2] border border-[#E4D9C5] rounded-2xl p-4 space-y-1.5 text-xs">
                  <div className="text-[10px] font-black uppercase tracking-wider text-[#144D2E] border-b border-[#E4D9C5] pb-1.5 mb-2">
                    Executive Details
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5A6D61] font-semibold">Executive Name</span>
                    <span className="font-black text-[#0B261A] text-right">{payslip.executiveName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5A6D61] font-semibold">Executive ID</span>
                    <span className="font-mono font-black text-[#0B261A] text-right">{payslip.executiveId}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5A6D61] font-semibold">Mobile</span>
                    <span className="font-mono font-bold text-[#0B261A]">+91 {payslip.executiveMobile}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5A6D61] font-semibold">Location</span>
                    <span className="font-bold text-[#0B261A]">{payslip.companyLocation}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5A6D61] font-semibold">Joining Date</span>
                    <span className="font-bold text-[#0B261A]">{payslip.joiningDateDisplay}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5A6D61] font-semibold">Vehicle Number</span>
                    <span className="font-mono font-bold text-[#0B261A]">{payslip.vehicleNumber}</span>
                  </div>
                </div>

                <div className="bg-[#FAF8F2] border border-[#E4D9C5] rounded-2xl p-4 space-y-1.5 text-xs">
                  <div className="text-[10px] font-black uppercase tracking-wider text-[#144D2E] border-b border-[#E4D9C5] pb-1.5 mb-2 flex items-center gap-1.5">
                    <Landmark className="w-3.5 h-3.5" />
                    <span>Banking &amp; UPI Details</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5A6D61] font-semibold">Preferred Payout Mode</span>
                    <span className="font-black text-[#144D2E]">{payslip.bankUpiDetails.preferredPayoutModeLabel}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5A6D61] font-semibold">UPI ID / GPay / PhonePe</span>
                    <span className="font-mono font-black text-[#0B261A] break-all text-right">{payslip.bankUpiDetails.upiId}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5A6D61] font-semibold">Account Holder</span>
                    <span className="font-bold text-[#0B261A] text-right">{payslip.bankUpiDetails.accountHolderName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5A6D61] font-semibold">Bank Name</span>
                    <span className="font-bold text-[#0B261A] text-right">{payslip.bankUpiDetails.bankName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5A6D61] font-semibold">Account Number</span>
                    <span className="font-mono font-bold text-[#0B261A] text-right">{payslip.bankUpiDetails.accountNumber}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5A6D61] font-semibold">IFSC Code</span>
                    <span className="font-mono font-bold text-[#0B261A] text-right">{payslip.bankUpiDetails.ifscCode}</span>
                  </div>
                </div>
              </div>

              {/* Salary & Attendance Table (in Full Payslip view) */}
              {focus === 'combined' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="text-[11px] font-black uppercase tracking-wider text-[#0B261A]">
                      Salary &amp; Attendance Breakdown ({payslip.monthLabel})
                    </h3>
                    <span className="text-[11px] font-bold text-[#144D2E] inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Salary Day: {payslip.salary.salaryDayDisplay}</span>
                    </span>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-[#E4D9C5]">
                    <table className="w-full text-xs border-collapse table-auto">
                      <thead className="bg-[#EEF6F0] text-[#144D2E] text-[10px] uppercase">
                        <tr>
                          <th className="p-2.5 text-left font-black w-[36%]">Component</th>
                          <th className="p-2.5 text-right font-black w-[42%]">Days / Settlement Info</th>
                          <th className="p-2.5 text-right font-black w-[22%]">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE7D8] tabular-nums">
                        <tr className="align-top">
                          <td className="p-2.5 font-semibold text-[#0B261A]">Monthly Base Salary</td>
                          <td className="p-2.5 text-right text-[#5A6D61] whitespace-nowrap">
                            {bk.daysInMonth} days (₹{Math.round(bk.perDayRate)}/day)
                          </td>
                          <td className="p-2.5 text-right font-bold whitespace-nowrap">{formatInr(payslip.salary.baseSalaryAmount)}</td>
                        </tr>
                        <tr className="align-top">
                          <td className="p-2.5 font-semibold text-[#0B261A]">Attendance &amp; Joining Pro-Rata</td>
                          <td className="p-2.5 text-right text-[#5A6D61] whitespace-nowrap">
                            {bk.isPartialJoiningMonth
                              ? `Joined ${payslip.joiningDateDisplay} (${bk.eligibleDaysInMonth}/${bk.daysInMonth}d • Settled pro-rata)`
                              : `${bk.presentDays}P • ${bk.halfDays}H • ${bk.absentDays}A (${bk.eligibleDaysInMonth}/${bk.daysInMonth} eligible)`}
                          </td>
                          <td className="p-2.5 text-right font-bold text-red-700 whitespace-nowrap">
                            {effectiveDeductionDisplay > 0 ? `- ${formatInr(effectiveDeductionDisplay)}` : '₹0'}
                          </td>
                        </tr>
                        {payslip.salary.bonusOrAdjustment !== 0 && (
                          <tr className="align-top">
                            <td className="p-2.5 font-semibold text-[#0B261A]">Bonus / Adjustment</td>
                            <td className="p-2.5 text-right text-[#5A6D61]">Admin adjustment</td>
                            <td className="p-2.5 text-right font-bold whitespace-nowrap">{formatInr(payslip.salary.bonusOrAdjustment)}</td>
                          </tr>
                        )}
                        <tr className="bg-[#F3FAF5] align-top">
                          <td className="p-2.5 font-black text-[#144D2E]">
                            Net Monthly Salary ({payslip.salary.statusLabel})
                          </td>
                          <td className="p-2.5 text-right text-[11px] text-[#456352]">
                            Via {payslip.salary.payoutMethodLabel}
                            {salarySettleTargetSuffix}
                            {payslip.salary.paymentReference !== '-'
                              ? ` • Ref: ${payslip.salary.paymentReference}`
                              : ''}
                          </td>
                          <td className="p-2.5 text-right font-black text-[#0B261A] whitespace-nowrap">
                            {formatInr(payslip.salary.netSalaryAmount)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Monthly Total Petrol Claims Table */}
              <div className="space-y-2">
                <h3 className="text-[11px] font-black uppercase tracking-wider text-[#0B261A] flex items-center gap-1.5">
                  <Fuel className="w-3.5 h-3.5 text-[#144D2E]" />
                  <span>
                    Monthly Petrol Claims Summary ({payslip.monthLabel}) • {payslip.petrol.totalClaimsCount} Claim(s)
                  </span>
                </h3>
                <div className="overflow-x-auto rounded-xl border border-[#E4D9C5]">
                  <table className="w-full text-xs border-collapse table-auto">
                    <thead className="bg-[#EEF6F0] text-[#144D2E] text-[10px] uppercase">
                      <tr>
                        <th className="p-2.5 text-left font-black w-[24%]">Date &amp; Period</th>
                        <th className="p-2.5 text-right font-black w-[10%]">Bill</th>
                        <th className="p-2.5 text-right font-black w-[11%]">Claimed</th>
                        <th className="p-2.5 text-right font-black w-[12%]">Approved</th>
                        <th className="p-2.5 text-right font-black w-[12%]">Paid</th>
                        <th className="p-2.5 text-left font-black w-[31%]">Status &amp; Reference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE7D8] tabular-nums">
                      {payslip.petrol.claims.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-4 text-center text-[#5A6D61]">
                            No petrol claims filed in {payslip.monthLabel}.
                          </td>
                        </tr>
                      ) : (
                        payslip.petrol.claims.map((c) => (
                          <tr key={c.id} className="align-top">
                            <td className="p-2.5">
                              <div className="font-bold text-[#0B261A] whitespace-nowrap">{c.claimDateDisplay}</div>
                              <div className="text-[10px] text-[#5A6D61] whitespace-nowrap">{c.periodLabel}</div>
                            </td>
                            <td className="p-2.5 text-right whitespace-nowrap">{formatInr(c.totalBillAmount)}</td>
                            <td className="p-2.5 text-right font-semibold whitespace-nowrap">{formatInr(c.claimAmount)}</td>
                            <td className="p-2.5 text-right font-bold text-[#1A5D30] whitespace-nowrap">
                              {c.status === 'approved' || c.status === 'paid'
                                ? formatInr(c.approvedAmount)
                                : 'Pending'}
                            </td>
                            <td className="p-2.5 text-right font-black text-[#0B261A] whitespace-nowrap">
                              {c.status === 'paid' ? formatInr(c.paidAmount) : '-'}
                            </td>
                            <td className="p-2.5 text-[11px]">
                              <span className="font-black uppercase text-[#144D2E]">{c.status}</span>
                              <div className="text-[#5A6D61] font-mono text-[10px] break-all">
                                {c.payoutModeLabel}: {c.payoutTarget} • Ref: {c.paymentReference}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                      <tr className="bg-[#F3FAF5] align-top">
                        <td className="p-2.5 font-black text-[#144D2E]">Monthly Total Petrol Claims</td>
                        <td className="p-2.5 text-right font-bold whitespace-nowrap">{formatInr(payslip.petrol.totalBillAmount)}</td>
                        <td className="p-2.5 text-right font-bold whitespace-nowrap">{formatInr(payslip.petrol.totalClaimedAmount)}</td>
                        <td className="p-2.5 text-right font-bold text-[#1A5D30] whitespace-nowrap">
                          {formatInr(payslip.petrol.totalApprovedAmount)}
                        </td>
                        <td className="p-2.5 text-right font-black text-[#0B261A] whitespace-nowrap">
                          {formatInr(payslip.petrol.totalPaidPetrolOnly)}
                        </td>
                        <td className="p-2.5 text-[11px] font-semibold text-[#456352]">
                          {payslip.petrol.approvedOrPaidCount} Approved/Paid
                          {payslip.petrol.pendingCount > 0
                            ? ` • ${payslip.petrol.pendingCount} Pending (${formatInr(payslip.petrol.totalPendingPetrolAmount)})`
                            : ''}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Grand Total Summary Banner */}
              <div className="bg-[#DCF2E3] border-2 border-[#227347] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-black uppercase tracking-wider text-[#144D2E] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1F7A47]" />
                    <span>
                      {focus === 'petrol'
                        ? `Total Monthly Approved Petrol Claims (${payslip.monthLabel})`
                        : `Grand Total Payout (Salary + Monthly Petrol Claims)`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#2B4E3A] mt-0.5 font-semibold">
                    {focus === 'petrol'
                      ? `Claimed ${formatInr(payslip.petrol.totalClaimedAmount)} • Approved/Paid ${formatInr(
                          payslip.petrol.totalApprovedOrPaidPetrol
                        )}`
                      : `Net Salary (${formatInr(payslip.salary.netSalaryAmount)}) + Monthly Petrol Claims (${formatInr(
                          payslip.petrol.totalApprovedOrPaidPetrol
                        )})`}
                  </p>
                </div>
                <div className="text-2xl font-black font-heading text-[#0B261A]">
                  {formatInr(
                    focus === 'petrol'
                      ? payslip.petrol.totalApprovedOrPaidPetrol
                      : payslip.grandTotalEarningsAndClaims
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
