import {
  normalizeReceiptSubscriptionStatus,
  type StuvvyPaymentReceiptData,
} from './paymentReceiptUtils';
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
  const pastSubs = Array.isArray(receipt.pastSubscriptions) ? receipt.pastSubscriptions : [];
  const pastRecs = Array.isArray(receipt.pastReceipts)
    ? receipt.pastReceipts.filter((r) => r.receiptId.toUpperCase() !== receipt.receiptId.toUpperCase())
    : [];

  const priorDepAmt = Math.max(0, Math.round(Number(receipt.priorDepositAmount || 0)));
  const hasCarriedDeposit = receipt.lunchBoxDeposit === 0 && priorDepAmt > 0;

  const lineItems: Array<[string, string]> = [
    [`${receipt.planName} Subscription Charge`, formatInr(receipt.planAmount)],
    ...(receipt.lunchBoxDeposit > 0
      ? ([['Insulated Lunch Box Deposit (Refundable)', formatInr(receipt.lunchBoxDeposit)]] as Array<[string, string]>)
      : []),
    ...(hasCarriedDeposit
      ? ([
          [
            `Box Deposit Held (${formatInr(priorDepAmt)} • Paid ${receipt.priorDepositPaidDate || 'Earlier'}${
              receipt.priorDepositReceiptId ? ` • ${receipt.priorDepositReceiptId}` : ''
            })`,
            '₹0 (Held)',
          ],
        ] as Array<[string, string]>)
      : []),
    ...(receipt.referralDiscount > 0
      ? ([['Refer & Eat Credit Discount', `- ${formatInr(receipt.referralDiscount)}`]] as Array<[string, string]>)
      : []),
  ];

  const subStatus = normalizeReceiptSubscriptionStatus(receipt.subscriptionStatus);
  const refundedAmt = Math.max(0, Math.round(Number(receipt.refundedAmount || 0)));
  const hasTransfer = Boolean((receipt.transferredFromName || '').trim());
  const coverageExtra = hasTransfer ? 26 : 0;
  const hasClosureRow = subStatus !== 'active' || refundedAmt > 0;
  const closureRowHeight = hasClosureRow ? 58 : 0;

  const hasPastBlock = pastSubs.length > 0 || pastRecs.length > 0;
  const pastSubsHeight = pastSubs.length > 0 ? 28 + pastSubs.length * 32 + 4 : 0;
  const pastRecsHeight = pastRecs.length > 0 ? 30 + pastRecs.length * 24 + 6 : 0;
  const pastHeight = hasPastBlock ? 32 + pastSubsHeight + pastRecsHeight + 6 : 0;
  const particularsHeight = 38 + lineItems.length * 42 + 66 + closureRowHeight;
  const pastTotalBlock = hasPastBlock ? pastHeight + 16 : 0;

  const width = 940;
  const height = 528 + coverageExtra + particularsHeight + 18 + pastTotalBlock + 124 + 46;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);

  // Rich Formal Light Warm Ivory background + inner crisp card
  ctx.fillStyle = '#FBF7EE';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#D4C7AE';
  ctx.lineWidth = 2;
  ctx.fillRect(28, 28, width - 56, height - 56);
  ctx.strokeRect(28, 28, width - 56, height - 56);

  // Top antique gold trim + Rich Formal Light Sage-to-Ivory brand header
  ctx.fillStyle = '#D49B35';
  ctx.fillRect(28, 28, width - 56, 5);
  const headerGrad = ctx.createLinearGradient(28, 33, width - 28, 158);
  headerGrad.addColorStop(0, '#EAF6EE');
  headerGrad.addColorStop(0.55, '#FAF6EC');
  headerGrad.addColorStop(1, '#FEF6DF');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(28, 33, width - 56, 125);
  ctx.strokeStyle = '#D8C79D';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(28, 158);
  ctx.lineTo(width - 28, 158);
  ctx.stroke();

  const logoImg = await loadImageSafe(`${window.location.origin}/stuvvy-full-logo.png`);
  if (logoImg) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#D49B35';
    ctx.lineWidth = 1.5;
    ctx.fillRect(54, 53, 84, 84);
    ctx.strokeRect(54, 53, 84, 84);
    ctx.drawImage(logoImg, 60, 59, 72, 72);
  }

  ctx.fillStyle = '#144D2E';
  ctx.font = '800 28px Arial, sans-serif';
  ctx.fillText(receipt.companyName, 156, 85);
  ctx.fillStyle = '#8C5B12';
  ctx.font = '700 14px Arial, sans-serif';
  ctx.fillText('Sit back and relax, let Stuvvy serve you.', 156, 110);
  ctx.fillStyle = '#3F5C4B';
  ctx.font = '600 13px Arial, sans-serif';
  ctx.fillText(`${receipt.companyLocation} • FSSAI Reg. No: ${receipt.fssaiNumber}`, 156, 134);

  // Soft formal status badge on top-right
  const badgeFill =
    subStatus === 'cancelled' ? '#FEE2E2' : subStatus === 'closed' ? '#F2E9D5' : '#DCF2E3';
  const badgeStroke =
    subStatus === 'cancelled' ? '#FCA5A5' : subStatus === 'closed' ? '#D4B475' : '#82CAA0';
  const badgeText =
    subStatus === 'cancelled' ? '#991B1B' : subStatus === 'closed' ? '#6E470A' : '#144D2E';
  ctx.fillStyle = badgeFill;
  ctx.strokeStyle = badgeStroke;
  ctx.lineWidth = 1.5;
  ctx.fillRect(width - 246, 68, 192, 36);
  ctx.strokeRect(width - 246, 68, 192, 36);
  ctx.fillStyle = badgeText;
  ctx.font = receipt.statusLabel.length > 16 ? '800 11.5px Arial, sans-serif' : '800 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(receipt.statusLabel, width - 150, 91);
  ctx.textAlign = 'left';

  // Subtle Diagonal Watermark (Receipt No + status)
  drawTiledWatermark(
    ctx,
    width,
    height,
    `STUVVY.IN • ${subStatus === 'cancelled' ? 'CANCELLED' : subStatus === 'closed' ? 'CLOSED' : 'VERIFIED'} • ${receipt.receiptId}`
  );

  // Metadata Ribbon (3 symmetrical columns: Receipt No | Customer Stuvvy ID | Receipt Date)
  let y = 180;
  ctx.fillStyle = '#FAF6EC';
  ctx.strokeStyle = '#D8C79D';
  ctx.lineWidth = 1.5;
  ctx.fillRect(54, y, width - 108, 66);
  ctx.strokeRect(54, y, width - 108, 66);
  ctx.beginPath();
  ctx.moveTo(332, y);
  ctx.lineTo(332, y + 66);
  ctx.moveTo(610, y);
  ctx.lineTo(610, y + 66);
  ctx.stroke();

  ctx.fillStyle = '#6E470A';
  ctx.font = '800 11px Arial, sans-serif';
  ctx.fillText('OFFICIAL RECEIPT NO', 74, y + 24);
  ctx.fillText('CUSTOMER STUVVY ID', 352, y + 24);
  ctx.textAlign = 'right';
  ctx.fillText('RECEIPT DATE', width - 74, y + 24);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#144D2E';
  ctx.font = '900 15.5px monospace';
  ctx.fillText(receipt.receiptId, 74, y + 48);
  ctx.fillText(receipt.stuvvyPassId, 352, y + 48);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1A3B2A';
  ctx.font = '800 15px Arial, sans-serif';
  ctx.fillText(receipt.receiptDateDisplay, width - 74, y + 48);
  ctx.textAlign = 'left';

  // Two-column Symmetrical Party Box: BILLED TO (50%) vs ISSUED BY (50%)
  y = 264;
  const colMid = width / 2;
  ctx.fillStyle = 'rgba(250, 248, 242, 0.92)';
  ctx.strokeStyle = '#E4D9C5';
  ctx.lineWidth = 1.5;
  ctx.fillRect(54, y, width - 108, 142);
  ctx.strokeRect(54, y, width - 108, 142);
  ctx.beginPath();
  ctx.moveTo(colMid, y);
  ctx.lineTo(colMid, y + 142);
  ctx.stroke();

  ctx.fillStyle = '#6E470A';
  ctx.font = '800 11px Arial, sans-serif';
  ctx.fillText('BILLED TO / SUBSCRIBER', 74, y + 24);
  ctx.fillStyle = '#0B261A';
  ctx.font = '800 15.5px Arial, sans-serif';
  ctx.fillText(receipt.customerName.slice(0, 32), 74, y + 48);
  ctx.fillStyle = '#2B3E33';
  ctx.font = '700 13px monospace';
  ctx.fillText(`+91 ${receipt.customerMobile}`, 74, y + 70);
  ctx.font = '600 11.5px Arial, sans-serif';
  ctx.fillStyle = '#456352';
  let addrStartY = y + 92;
  if (receipt.customerEmail) {
    ctx.fillText(receipt.customerEmail.slice(0, 42), 74, addrStartY);
    addrStartY += 19;
  }
  if (receipt.customerAddress) {
    const words = receipt.customerAddress.trim().split(/\s+/);
    const maxW = colMid - 96;
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxW) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    lines.slice(0, 2).forEach((ln, idx) => {
      ctx.fillText(idx === 1 && lines.length > 2 ? `${ln.slice(0, 38)}...` : ln, 74, addrStartY + idx * 17);
    });
  }

  ctx.fillStyle = '#144D2E';
  ctx.font = '800 11px Arial, sans-serif';
  ctx.fillText('ISSUED BY / MERCHANT', colMid + 20, y + 24);
  ctx.fillStyle = '#0B261A';
  ctx.font = '800 15px Arial, sans-serif';
  ctx.fillText(`${receipt.companyName} (${receipt.companySubTitle})`, colMid + 20, y + 48);
  ctx.fillStyle = '#456352';
  ctx.font = '600 12.5px Arial, sans-serif';
  ctx.fillText(receipt.companyLocation, colMid + 20, y + 72);
  ctx.fillText(`FSSAI Reg: ${receipt.fssaiNumber}`, colMid + 20, y + 94);
  ctx.fillText(`Desk: ${receipt.supportPhone}`, colMid + 20, y + 116);

  // Active Subscription Coverage Band
  y = 424;
  const coverageBandHeight = 86 + coverageExtra;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E4D9C5';
  ctx.fillRect(54, y, width - 108, coverageBandHeight);
  ctx.strokeRect(54, y, width - 108, coverageBandHeight);
  ctx.fillStyle = '#144D2E';
  ctx.font = '800 11px Arial, sans-serif';
  ctx.fillText('ACTIVE SUBSCRIPTION COVERAGE', 74, y + 24);
  ctx.fillStyle = '#0B261A';
  ctx.font = '800 15px Arial, sans-serif';
  ctx.fillText(`${receipt.planName} (${receipt.mealsDisplay})`, 74, y + 50);
  ctx.fillStyle = '#5A6D61';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillText(`Validity Period: ${receipt.validityDisplay}`, 74, y + 72);
  if (hasTransfer && receipt.transferredFromName) {
    ctx.fillStyle = '#1D4ED8';
    ctx.font = '800 12.5px Arial, sans-serif';
    const tfMob = receipt.transferredFromMobile ? ` (+91 ${receipt.transferredFromMobile})` : '';
    const tfDt = receipt.transferredAt ? ` • on ${receipt.transferredAt}` : '';
    ctx.fillText(
      `Transferred From: ${receipt.transferredFromName}${tfMob}${tfDt}`.slice(0, 82),
      74,
      y + 96
    );
  }

  // Billing Table (Rich Formal Light Sage Header)
  y = 528 + coverageExtra;
  ctx.fillStyle = '#E4F2E9';
  ctx.strokeStyle = '#B8DEC5';
  ctx.lineWidth = 1.5;
  ctx.fillRect(54, y, width - 108, 38);
  ctx.strokeRect(54, y, width - 108, 38);
  ctx.beginPath();
  ctx.moveTo(104, y);
  ctx.lineTo(104, y + 38);
  ctx.stroke();

  ctx.fillStyle = '#144D2E';
  ctx.font = '800 12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('#', 79, y + 24);
  ctx.textAlign = 'left';
  ctx.fillText('PARTICULARS / DESCRIPTION', 120, y + 24);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT (INR)', width - 74, y + 24);
  ctx.textAlign = 'left';

  y += 38;
  lineItems.forEach(([label, amt], idx) => {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = '#E4D9C5';
    ctx.fillRect(54, y, width - 108, 42);
    ctx.strokeRect(54, y, width - 108, 42);
    ctx.beginPath();
    ctx.moveTo(104, y);
    ctx.lineTo(104, y + 42);
    ctx.stroke();

    ctx.fillStyle = '#5A6D61';
    ctx.font = '700 13px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`0${idx + 1}`, 79, y + 26);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#16231C';
    ctx.font = '600 13px Arial, sans-serif';
    ctx.fillText(label.slice(0, 74), 120, y + 26);
    ctx.textAlign = 'right';
    ctx.font = '800 14px Arial, sans-serif';
    ctx.fillText(amt, width - 74, y + 26);
    ctx.textAlign = 'left';
    y += 42;
  });

  // Grand Total row (Soft Formal Mint-Cream)
  ctx.fillStyle = '#EAF7EE';
  ctx.strokeStyle = '#82CAA0';
  ctx.lineWidth = 1.5;
  ctx.fillRect(54, y, width - 108, 66);
  ctx.strokeRect(54, y, width - 108, 66);
  ctx.fillStyle = '#144D2E';
  ctx.font = '800 15.5px Arial, sans-serif';
  ctx.fillText('TOTAL AMOUNT RECEIVED (PAID)', 74, y + 28);
  ctx.fillStyle = '#3F5C4B';
  ctx.font = '700 12.5px monospace';
  ctx.fillText(`${receipt.paymentMode} • UTR / Ref: ${receipt.paymentReference}`, 74, y + 51);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#144D2E';
  ctx.font = '900 24px Arial, sans-serif';
  ctx.fillText(formatInr(receipt.totalPaid), width - 74, y + 41);
  ctx.textAlign = 'left';

  y += 66;

  if (hasClosureRow) {
    const isCancel = subStatus === 'cancelled';
    ctx.fillStyle = isCancel ? '#FEF2F2' : '#FAF6EC';
    ctx.strokeStyle = isCancel ? '#FCA5A5' : '#D8C79D';
    ctx.lineWidth = 1.5;
    ctx.fillRect(54, y, width - 108, closureRowHeight);
    ctx.strokeRect(54, y, width - 108, closureRowHeight);

    ctx.fillStyle = isCancel ? '#991B1B' : '#6E470A';
    ctx.font = '800 13.5px Arial, sans-serif';
    ctx.fillText(
      `SUBSCRIPTION STATUS: ${isCancel ? 'CANCELLED' : subStatus === 'closed' ? 'CLOSED' : 'SETTLED'}`,
      74,
      y + 23
    );

    ctx.fillStyle = isCancel ? '#7F1D1D' : '#5A4625';
    ctx.font = '600 12px Arial, sans-serif';
    const netRetained = Math.max(0, receipt.totalPaid - refundedAmt);
    ctx.fillText(
      refundedAmt > 0
        ? `Refunded Amount: ${formatInr(refundedAmt)} • Net Retained: ${formatInr(netRetained)}`
        : isCancel
          ? 'Subscription cancelled • Refunded Amount: ₹0 (No Refund)'
          : 'Subscription cycle closed • Refunded Amount: ₹0',
      74,
      y + 44
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = isCancel ? '#991B1B' : '#6E470A';
    ctx.font = '900 16px Arial, sans-serif';
    ctx.fillText(
      refundedAmt > 0 ? `REFUNDED: ${formatInr(refundedAmt)}` : 'REFUND: ₹0',
      width - 74,
      y + 35
    );
    ctx.textAlign = 'left';
    y += closureRowHeight;
  }

  y += 18;

  // Subscriber Continuity: Past Subscriptions & Prior Receipt IDs
  if (hasPastBlock) {
    ctx.fillStyle = '#FAF8F2';
    ctx.strokeStyle = '#D8CCB6';
    ctx.lineWidth = 1.5;
    ctx.fillRect(54, y, width - 108, pastHeight);
    ctx.strokeRect(54, y, width - 108, pastHeight);

    ctx.fillStyle = '#F2E9D5';
    ctx.fillRect(54, y, width - 108, 32);
    ctx.strokeStyle = '#D8CCB6';
    ctx.beginPath();
    ctx.moveTo(54, y + 32);
    ctx.lineTo(width - 54, y + 32);
    ctx.stroke();

    ctx.fillStyle = '#6E470A';
    ctx.font = '800 11.5px Arial, sans-serif';
    ctx.fillText('SUBSCRIBER CONTINUITY • PAST SUBSCRIPTIONS & PRIOR RECEIPT IDS', 74, y + 20);

    let py = y + 32;
    if (pastSubs.length > 0) {
      ctx.fillStyle = '#FAF8F2';
      ctx.fillRect(54, py, width - 108, 28);
      ctx.strokeStyle = '#EDE5D5';
      ctx.beginPath();
      ctx.moveTo(54, py + 28);
      ctx.lineTo(width - 54, py + 28);
      ctx.stroke();

      ctx.fillStyle = '#5A6D61';
      ctx.font = '800 10.5px Arial, sans-serif';
      ctx.fillText('PAST PLAN', 74, py + 18);
      ctx.fillText('VALIDITY', 274, py + 18);
      ctx.fillText('STATUS / PRIOR RECEIPT ID', 494, py + 18);
      ctx.textAlign = 'right';
      ctx.fillText('PAID', width - 74, py + 18);
      ctx.textAlign = 'left';
      py += 28;

      for (const ps of pastSubs) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(54, py, width - 108, 32);
        ctx.strokeStyle = '#EDE5D5';
        ctx.beginPath();
        ctx.moveTo(54, py + 32);
        ctx.lineTo(width - 54, py + 32);
        ctx.stroke();

        ctx.fillStyle = '#0B261A';
        ctx.font = '800 12.5px Arial, sans-serif';
        ctx.fillText(ps.planName.slice(0, 24), 74, py + 21);

        ctx.fillStyle = '#4D6155';
        ctx.font = '600 12px Arial, sans-serif';
        ctx.fillText((ps.validityDisplay || 'Prior Cycle').slice(0, 28), 274, py + 21);

        ctx.fillStyle = '#144D2E';
        ctx.font = '700 11.5px monospace';
        const midText = `${ps.status || 'Completed'}${ps.pastReceiptId ? ` • ${ps.pastReceiptId}` : ''}`;
        ctx.fillText(midText.slice(0, 32), 494, py + 21);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#0B261A';
        ctx.font = '800 12.5px Arial, sans-serif';
        ctx.fillText(ps.amountPaid && ps.amountPaid > 0 ? formatInr(ps.amountPaid) : 'Paid', width - 74, py + 21);
        ctx.textAlign = 'left';
        py += 32;
      }
      py += 4;
    }

    if (pastRecs.length > 0) {
      ctx.fillStyle = '#144D2E';
      ctx.font = '800 10.5px Arial, sans-serif';
      ctx.fillText('EARLIER PAYMENT RECEIPT IDS ON FILE:', 74, py + 20);
      py += 30;
      for (const pr of pastRecs) {
        ctx.fillStyle = '#2B3E33';
        ctx.font = '700 11.5px monospace';
        const line = `• ${pr.receiptId} (${pr.receiptDateDisplay}) | ${pr.planName} | ${formatInr(pr.totalPaid)}${pr.paymentMode ? ` via ${pr.paymentMode}` : ''}`;
        ctx.fillText(line.slice(0, 88), 74, py + 14);
        py += 24;
      }
    }

    y += pastHeight + 16;
  }

  // Minimal Clean Bottom Strip: Authorised Signatory on Left + Scannable QR ONLY on Right
  ctx.fillStyle = '#FAF6EC';
  ctx.strokeStyle = '#D8C79D';
  ctx.lineWidth = 1.5;
  ctx.fillRect(54, y, width - 108, 124);
  ctx.strokeRect(54, y, width - 108, 124);

  const qrImg = await loadImageSafe(qrDataUri);
  if (qrImg) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#D4C7AE';
    ctx.lineWidth = 1;
    ctx.fillRect(width - 168, y + 10, 90, 90);
    ctx.strokeRect(width - 168, y + 10, 90, 90);
    ctx.drawImage(qrImg, width - 164, y + 14, 82, 82);
    ctx.fillStyle = '#6E470A';
    ctx.font = '700 10.5px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Scan QR', width - 123, y + 114);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = '#144D2E';
  ctx.font = '800 14px Arial, sans-serif';
  ctx.fillText('Authorised Signatory • Stuvvy.in', 74, y + 40);
  ctx.fillStyle = '#5A6D61';
  ctx.font = '600 12.5px Arial, sans-serif';
  ctx.fillText(`${receipt.companySubTitle} • ${receipt.companyLocation}`, 74, y + 66);
  ctx.fillText(`Desk: ${receipt.supportPhone} • ${receipt.supportEmail}`, 74, y + 90);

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
  const salarySettleSuffix =
    payslip.salary.payoutTarget && payslip.salary.payoutTarget !== '-'
      ? ` (${payslip.salary.payoutTarget})`
      : '';
  const rows: Array<[string, string]> = [
    ...(!isPetrolOnly
      ? ([
          [
            `Monthly Salary (${
              bk.isPartialJoiningMonth
                ? `Joined ${payslip.joiningDateDisplay} • Settled via ${payslip.salary.payoutMethodLabel}${salarySettleSuffix}`
                : `${bk.presentDays}P • ${bk.halfDays}H • ${bk.absentDays}A / ${bk.eligibleDaysInMonth}d • ${payslip.salary.payoutMethodLabel}${salarySettleSuffix}`
            })`,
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
