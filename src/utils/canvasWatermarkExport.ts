import type { StuvvyPaymentReceiptData } from './paymentReceiptUtils';
import type { ExecutiveMonthlyPayslipData } from './executivePayrollUtils';

async function loadImageSafe(src?: string): Promise<HTMLImageElement | null> {
  if (!src || typeof Image === 'undefined') return null;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('image load failed'));
      img.src = src;
    });
    return img;
  } catch {
    return null;
  }
}

function drawTiledWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string
) {
  ctx.save();
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillStyle = 'rgba(20, 77, 46, 0.065)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const stepX = 300;
  const stepY = 140;
  for (let y = -height; y < height * 2; y += stepY) {
    for (let x = -width; x < width * 2; x += stepX) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((-26 * Math.PI) / 180);
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
}

function formatInr(n: number): string {
  return `₹${Math.max(0, Math.round(Number(n || 0))).toLocaleString('en-IN')}`;
}

/**
 * Renders a non-editable, high-DPI watermarked PNG image of a Stuvvy Payment Receipt
 * complete with Stuvvy Logo, FSSAI, Customer Stuvvy ID, Receipt No, QR Code, and Checksum.
 */
export async function exportReceiptAsWatermarkedPng(params: {
  receipt: StuvvyPaymentReceiptData;
  qrDataUri?: string;
}): Promise<void> {
  const { receipt, qrDataUri } = params;
  const width = 920;
  const height = 1040;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);

  // Cream background + inner white card
  ctx.fillStyle = '#FBF7EE';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#D8CCB6';
  ctx.lineWidth = 2;
  ctx.fillRect(28, 28, width - 56, height - 56);
  ctx.strokeRect(28, 28, width - 56, height - 56);

  // Dark green brand header
  ctx.fillStyle = '#0B261A';
  ctx.fillRect(28, 28, width - 56, 128);

  const logoImg = await loadImageSafe(`${window.location.origin}/stuvvy-full-logo.png`);
  if (logoImg) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(54, 48, 84, 84);
    ctx.drawImage(logoImg, 60, 54, 72, 72);
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 28px Arial, sans-serif';
  ctx.fillText(receipt.companyName, 156, 82);
  ctx.fillStyle = '#E6BE68';
  ctx.font = '600 14px Arial, sans-serif';
  ctx.fillText('Sit back and relax, let Stuvvy serve you.', 156, 106);
  ctx.fillStyle = '#CFE2D5';
  ctx.font = '600 13px Arial, sans-serif';
  ctx.fillText(`${receipt.companyLocation} • FSSAI Reg. No: ${receipt.fssaiNumber}`, 156, 130);

  // Status badge on top-right
  ctx.fillStyle = '#DCF2E3';
  ctx.fillRect(width - 235, 62, 180, 36);
  ctx.fillStyle = '#144D2E';
  ctx.font = '800 13px Arial, sans-serif';
  ctx.fillText(receipt.statusLabel, width - 208, 85);

  // Tiled Diagonal Anti-Tamper Watermark across card body
  drawTiledWatermark(
    ctx,
    width,
    height,
    `STUVVY.IN • VERIFIED • ${receipt.receiptId} • ${receipt.securityCode || 'OFFICIAL'}`
  );

  let y = 192;
  ctx.fillStyle = '#144D2E';
  ctx.font = '800 15px Arial, sans-serif';
  ctx.fillText(`OFFICIAL PAYMENT RECEIPT`, 54, y);
  ctx.fillStyle = '#5A6D61';
  ctx.font = '700 14px monospace';
  ctx.fillText(`Receipt No: ${receipt.receiptId}   |   Date: ${receipt.receiptDateDisplay}`, 54, y + 26);

  // Customer info box
  y = 242;
  ctx.fillStyle = 'rgba(250, 248, 242, 0.92)';
  ctx.strokeStyle = '#E4D9C5';
  ctx.lineWidth = 1.5;
  ctx.fillRect(54, y, width - 108, 210);
  ctx.strokeRect(54, y, width - 108, 210);

  const infoRows: Array<[string, string]> = [
    ['Subscriber Name', receipt.customerName],
    ['Customer Stuvvy ID', receipt.stuvvyPassId],
    ['Mobile Number', `+91 ${receipt.customerMobile}`],
    ...(receipt.customerEmail ? ([['Customer Email', receipt.customerEmail]] as Array<[string, string]>) : []),
    ['Subscription Plan', `${receipt.planName} (${receipt.mealsDisplay})`],
    ['Validity Period', receipt.validityDisplay],
  ];

  let ry = y + 32;
  for (const [k, v] of infoRows) {
    ctx.fillStyle = '#5A6D61';
    ctx.font = '700 14px Arial, sans-serif';
    ctx.fillText(k, 74, ry);
    ctx.fillStyle = k === 'Customer Stuvvy ID' ? '#144D2E' : '#0B261A';
    ctx.font = '800 14px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(v.slice(0, 56), width - 74, ry);
    ctx.textAlign = 'left';
    ry += 30;
  }

  // Billing Table
  y = 480;
  ctx.fillStyle = '#EEF6F0';
  ctx.fillRect(54, y, width - 108, 38);
  ctx.strokeRect(54, y, width - 108, 38);
  ctx.fillStyle = '#144D2E';
  ctx.font = '800 13px Arial, sans-serif';
  ctx.fillText('PARTICULARS', 74, y + 24);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT (INR)', width - 74, y + 24);
  ctx.textAlign = 'left';

  y += 38;
  const lineItems: Array<[string, string]> = [
    [`${receipt.planName} Subscription`, formatInr(receipt.planAmount)],
    ...(receipt.lunchBoxDeposit > 0
      ? ([['Insulated Lunch Box Deposit (Refundable)', formatInr(receipt.lunchBoxDeposit)]] as Array<[string, string]>)
      : []),
    ...(receipt.referralDiscount > 0
      ? ([['Refer & Eat Discount', `- ${formatInr(receipt.referralDiscount)}`]] as Array<[string, string]>)
      : []),
  ];

  for (const [label, amt] of lineItems) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(54, y, width - 108, 42);
    ctx.strokeRect(54, y, width - 108, 42);
    ctx.fillStyle = '#16231C';
    ctx.font = '600 14px Arial, sans-serif';
    ctx.fillText(label, 74, y + 26);
    ctx.textAlign = 'right';
    ctx.font = '800 14px Arial, sans-serif';
    ctx.fillText(amt, width - 74, y + 26);
    ctx.textAlign = 'left';
    y += 42;
  }

  // Grand Total row
  ctx.fillStyle = '#DCF2E3';
  ctx.strokeStyle = '#227347';
  ctx.lineWidth = 2;
  ctx.fillRect(54, y, width - 108, 64);
  ctx.strokeRect(54, y, width - 108, 64);
  ctx.fillStyle = '#144D2E';
  ctx.font = '800 16px Arial, sans-serif';
  ctx.fillText('TOTAL AMOUNT RECEIVED (PAID)', 74, y + 28);
  ctx.fillStyle = '#2B4E3A';
  ctx.font = '700 13px monospace';
  ctx.fillText(`${receipt.paymentMode} • Ref: ${receipt.paymentReference}`, 74, y + 50);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0B261A';
  ctx.font = '900 24px Arial, sans-serif';
  ctx.fillText(formatInr(receipt.totalPaid), width - 74, y + 40);
  ctx.textAlign = 'left';

  // Verification QR & Security Stamp block
  y += 90;
  ctx.fillStyle = '#FAF8F2';
  ctx.strokeStyle = '#D8C79D';
  ctx.lineWidth = 1.5;
  ctx.fillRect(54, y, width - 108, 128);
  ctx.strokeRect(54, y, width - 108, 128);

  const qrImg = await loadImageSafe(qrDataUri);
  if (qrImg) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(width - 178, y + 14, 100, 100);
    ctx.drawImage(qrImg, width - 174, y + 18, 92, 92);
  }

  ctx.fillStyle = '#144D2E';
  ctx.font = '800 13px Arial, sans-serif';
  ctx.fillText('ANTI-TAMPER VERIFICATION SEAL', 74, y + 30);
  ctx.fillStyle = '#0B261A';
  ctx.font = '800 16px monospace';
  ctx.fillText(`Security Code: ${receipt.securityCode || 'ISSUE ON SERVER FOR CHECKSUM'}`, 74, y + 58);
  ctx.fillStyle = '#4D6155';
  ctx.font = '600 12px Arial, sans-serif';
  ctx.fillText('Scan QR or verify at https://stuvvy.in/verify-receipt before accepting.', 74, y + 84);
  ctx.fillText('Altering any figure invalidates this official document.', 74, y + 104);

  // Footer
  ctx.fillStyle = '#5A6D61';
  ctx.font = '600 12px Arial, sans-serif';
  ctx.fillText(
    `Kitchen & Orders Desk: ${receipt.supportPhone} • ${receipt.supportEmail} • Coimbatore, Tamil Nadu`,
    54,
    height - 56
  );

  const pngUrl = canvas.toDataURL('image/png');
  const safeName = (receipt.customerName || 'Customer').replace(/[^A-Za-z0-9]+/g, '_');
  const a = document.createElement('a');
  a.href = pngUrl;
  a.download = `Stuvvy_Receipt_${receipt.receiptId}_${safeName}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Renders a non-editable, high-DPI watermarked PNG image of an Executive Monthly Payslip.
 */
export async function exportPayslipAsWatermarkedPng(params: {
  payslip: ExecutiveMonthlyPayslipData;
  focus: 'combined' | 'petrol';
}): Promise<void> {
  const { payslip, focus } = params;
  const isPetrolOnly = focus === 'petrol';
  const width = 940;
  const height = 1120;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);

  ctx.fillStyle = '#FBF7EE';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#D8CCB6';
  ctx.lineWidth = 2;
  ctx.fillRect(28, 28, width - 56, height - 56);
  ctx.strokeRect(28, 28, width - 56, height - 56);

  ctx.fillStyle = '#0B261A';
  ctx.fillRect(28, 28, width - 56, 124);

  const logoImg = await loadImageSafe(`${window.location.origin}/stuvvy-full-logo.png`);
  if (logoImg) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(54, 46, 84, 84);
    ctx.drawImage(logoImg, 60, 52, 72, 72);
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 26px Arial, sans-serif';
  ctx.fillText(payslip.companyName, 156, 78);
  ctx.fillStyle = '#E6BE68';
  ctx.font = '600 14px Arial, sans-serif';
  ctx.fillText(`${payslip.companySubTitle} • ${payslip.companyLocation}`, 156, 102);
  ctx.fillStyle = '#CFE2D5';
  ctx.font = '700 13px monospace';
  ctx.fillText(
    `${isPetrolOnly ? 'PETROL CLAIMS STATEMENT' : 'MONTHLY PAYSLIP'} • ${payslip.monthLabel} • ${payslip.documentId}`,
    156,
    126
  );

  drawTiledWatermark(
    ctx,
    width,
    height,
    `STUVVY.IN • COIMBATORE • ${payslip.documentId} • ${payslip.executiveId}`
  );

  let y = 188;
  ctx.fillStyle = '#FAF8F2';
  ctx.strokeStyle = '#E4D9C5';
  ctx.lineWidth = 1.5;
  ctx.fillRect(54, y, width - 108, 260);
  ctx.strokeRect(54, y, width - 108, 260);

  const execRows: Array<[string, string]> = [
    ['Executive Name', payslip.executiveName],
    ['Executive ID', payslip.executiveId],
    ['Mobile & Joining Date', `+91 ${payslip.executiveMobile} • Joined ${payslip.joiningDateDisplay}`],
    ['Preferred Mode / UPI', `${payslip.bankUpiDetails.preferredPayoutModeLabel} • ${payslip.bankUpiDetails.upiId}`],
    ['Bank & Account Holder', `${payslip.bankUpiDetails.bankName} • ${payslip.bankUpiDetails.accountHolderName}`],
    ['Account No / IFSC', `${payslip.bankUpiDetails.accountNumber} / ${payslip.bankUpiDetails.ifscCode}`],
    ['Salary Day / Released', `${payslip.salary.salaryDayDisplay} / ${payslip.releaseInfo.releaseDateDisplay}`],
  ];

  let ry = y + 32;
  for (const [k, v] of execRows) {
    ctx.fillStyle = '#5A6D61';
    ctx.font = '700 13px Arial, sans-serif';
    ctx.fillText(k, 74, ry);
    ctx.fillStyle = '#0B261A';
    ctx.font = '800 13px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(v.slice(0, 62), width - 74, ry);
    ctx.textAlign = 'left';
    ry += 32;
  }

  y = 480;
  ctx.fillStyle = '#144D2E';
  ctx.font = '800 14px Arial, sans-serif';
  ctx.fillText(`EARNINGS & PETROL REIMBURSEMENT SUMMARY (${payslip.monthLabel})`, 54, y);
  y += 18;

  const bk = payslip.salary.breakdown;
  const rows: Array<[string, string]> = [
    ...(!isPetrolOnly
      ? ([
          [
            `Monthly Salary (${bk.presentDays}P • ${bk.halfDays}H • ${bk.absentDays}A / ${bk.eligibleDaysInMonth} elig. days)`,
            formatInr(payslip.salary.netSalaryAmount),
          ],
        ] as Array<[string, string]>)
      : []),
    [
      `Monthly Petrol Claims (${payslip.petrol.totalClaimsCount} claims, Claimed ${formatInr(payslip.petrol.totalClaimedAmount)})`,
      formatInr(payslip.petrol.totalApprovedOrPaidPetrol),
    ],
  ];

  for (const [label, amt] of rows) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E2D9C8';
    ctx.fillRect(54, y, width - 108, 48);
    ctx.strokeRect(54, y, width - 108, 48);
    ctx.fillStyle = '#16231C';
    ctx.font = '600 14px Arial, sans-serif';
    ctx.fillText(label, 74, y + 30);
    ctx.textAlign = 'right';
    ctx.font = '800 15px Arial, sans-serif';
    ctx.fillText(amt, width - 74, y + 30);
    ctx.textAlign = 'left';
    y += 48;
  }

  y += 20;
  ctx.fillStyle = '#DCF2E3';
  ctx.strokeStyle = '#227347';
  ctx.lineWidth = 2;
  ctx.fillRect(54, y, width - 108, 72);
  ctx.strokeRect(54, y, width - 108, 72);
  ctx.fillStyle = '#144D2E';
  ctx.font = '800 16px Arial, sans-serif';
  ctx.fillText(
    isPetrolOnly ? 'TOTAL MONTHLY APPROVED PETROL CLAIMS' : 'GRAND TOTAL PAYOUT (SALARY + PETROL CLAIMS)',
    74,
    y + 30
  );
  ctx.fillStyle = '#2B4E3A';
  ctx.font = '600 12px monospace';
  ctx.fillText(
    `Settlement: ${payslip.salary.statusLabel} • Ref: ${payslip.salary.paymentReference}`,
    74,
    y + 52
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0B261A';
  ctx.font = '900 24px Arial, sans-serif';
  ctx.fillText(
    formatInr(isPetrolOnly ? payslip.petrol.totalApprovedOrPaidPetrol : payslip.grandTotalEarningsAndClaims),
    width - 74,
    y + 44
  );
  ctx.textAlign = 'left';

  ctx.fillStyle = '#5A6D61';
  ctx.font = '600 12px Arial, sans-serif';
  ctx.fillText(
    `Watermarked official statement • ${payslip.companyName} (${payslip.companyLocation}) • Generated ${payslip.generatedAtDisplay}`,
    54,
    height - 54
  );

  const pngUrl = canvas.toDataURL('image/png');
  const safeName = payslip.executiveName.replace(/[^A-Za-z0-9]+/g, '_');
  const safeMonth = payslip.monthLabel.replace(/\s+/g, '_');
  const prefix = isPetrolOnly ? 'Stuvvy_Petrol_Claims' : 'Stuvvy_Payslip';
  const a = document.createElement('a');
  a.href = pngUrl;
  a.download = `${prefix}_${safeMonth}_${safeName}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
