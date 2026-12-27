import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import {
  buildPaymentReceiptData,
  buildPaymentReceiptEmailPayload,
  buildWhatsAppReceiptUrl,
  splitReceiptPlanAndBoxDeposit,
  validateReceiptHardChecks,
} from '@/utils/paymentReceiptUtils';
import {
  signOfficialReceipt,
  saveIssuedReceiptToLedger,
} from '@/lib/paymentReceiptStorage';
import {
  resolveReceiptLifecycleStatus,
  resolveSubscriberContinuityHistory,
} from '@/lib/paymentReceiptHistory';
import { getSavedCancellationStore } from '@/lib/cancellationStorage';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { isRealCustomerEmail, sendStuvvyTransactionalEmail } from '@/lib/freeOtpSender';
import { dispatchCustomerNotification } from '@/lib/notificationStorage';
import { dispatchAdminNotification } from '@/lib/adminNotificationStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function isAdminAuthorized(request: NextRequest): boolean {
  const headerPin = request.headers.get('x-admin-pin') || '';
  const validPin = process.env.ADMIN_PORTAL_PIN || '8825';
  return headerPin === validPin;
}

/**
 * POST /api/admin/payment-receipt
 * Performs strict hard checks, signs the receipt with HMAC-SHA256, records it in the receipt ledger,
 * dispatches Customer In-App Alert + Watermarked QR Email, and returns verification + WhatsApp links.
 */
export async function POST(request: NextRequest) {
  try {
    if (!isAdminAuthorized(request)) {
      return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
    }

    const body = await request.json();
    const customerName = String(body?.customerName || '').trim();
    const cleanMobile = String(body?.customerMobile || '').replace(/\D/g, '').slice(-10);
    const totalPaidNum = Math.round(Number(body?.totalPaid ?? body?.planAmount ?? 0));

    const reqMeals = Array.isArray(body?.requestedMeals)
      ? body.requestedMeals
      : ['Breakfast', 'Lunch', 'Dinner'];
    const reqPlanName = body?.planName || 'Monthly Plan';
    const rawBoxDep = Math.max(0, Number(body?.lunchBoxDeposit || 0));
    const rawPlanAmt = Number(body?.planAmount ?? totalPaidNum);
    const shouldAutoSplit = rawBoxDep === 0 && rawPlanAmt === totalPaidNum && totalPaidNum > 0;
    const autoSplit = shouldAutoSplit
      ? splitReceiptPlanAndBoxDeposit({
          planName: reqPlanName,
          requestedMeals: reqMeals,
          totalPaid: totalPaidNum,
        })
      : { planAmount: rawPlanAmt, lunchBoxDeposit: rawBoxDep };

    const hardCheck = validateReceiptHardChecks({
      customerName,
      customerMobile: cleanMobile,
      customerStuvvyId: body?.customerStuvvyId,
      planAmount: autoSplit.planAmount,
      lunchBoxDeposit: autoSplit.lunchBoxDeposit,
      referralDiscount: Number(body?.referralDiscount || 0),
      totalPaid: totalPaidNum,
      paymentMode: body?.paymentMode || 'UPI',
      paymentReference: body?.paymentReference,
    });

    if (!hardCheck.valid) {
      return NextResponse.json(
        {
          success: false,
          error: hardCheck.errors[0] || 'Receipt failed verification hard checks.',
          hardCheckErrors: hardCheck.errors,
        },
        { status: 422 }
      );
    }

    const [continuity, cancelStore, customerData] = await Promise.all([
      resolveSubscriberContinuityHistory({
        mobile: cleanMobile,
        customerName,
        excludeReceiptId: body?.receiptId,
        providedPastSubscriptions: Array.isArray(body?.pastSubscriptions)
          ? body.pastSubscriptions
          : undefined,
        providedPastReceipts: Array.isArray(body?.pastReceipts) ? body.pastReceipts : undefined,
      }),
      getSavedCancellationStore().catch(() => ({ records: {}, events: [] })),
      fetchCustomersFromSource().catch(() => ({ customers: [] as any[] })),
    ]);

    const lifecycle = resolveReceiptLifecycleStatus({
      mobile: cleanMobile,
      customerName,
      planName: reqPlanName,
      storedStatus: body?.subscriptionStatus,
      storedRefundedAmount:
        body?.refundedAmount !== undefined ? Number(body.refundedAmount || 0) : undefined,
      cancellationRecords: cancelStore.records || {},
      customers: customerData.customers || [],
    });

    const unsignedReceipt = buildPaymentReceiptData({
      customerName,
      customerMobile: cleanMobile,
      customerStuvvyId: body?.customerStuvvyId,
      receiptId: body?.receiptId,
      customerEmail: body?.customerEmail,
      customerAddress: body?.customerAddress,
      planName: reqPlanName,
      requestedMeals: reqMeals,
      startDate: body?.startDate,
      endDate: body?.endDate,
      planAmount: autoSplit.planAmount,
      lunchBoxDeposit: autoSplit.lunchBoxDeposit,
      referralDiscount: Number(body?.referralDiscount || 0),
      totalPaid: totalPaidNum,
      paymentMode: body?.paymentMode || 'UPI',
      paymentReference:
        String(body?.paymentReference || '').trim() ||
        (String(body?.paymentMode || '').trim().toLowerCase() === 'cash'
          ? 'Cash Settlement'
          : 'Verified Settlement'),
      receiptDateIso: body?.receiptDateIso,
      subscriptionStatus: body?.subscriptionStatus || lifecycle.subscriptionStatus,
      refundedAmount:
        body?.refundedAmount !== undefined
          ? Math.max(0, Math.round(Number(body.refundedAmount || 0)))
          : lifecycle.refundedAmount,
      notes: body?.notes,
      pastSubscriptions: continuity.pastSubscriptions,
      pastReceipts: continuity.pastReceipts,
    });

    const signed = signOfficialReceipt(unsignedReceipt);
    const receipt = {
      ...unsignedReceipt,
      securityCode: signed.securityCode,
      verificationUrl: signed.verificationUrl,
    };

    await saveIssuedReceiptToLedger(receipt, signed);

    let qrDataUri: string | undefined;
    try {
      qrDataUri = await QRCode.toDataURL(signed.verificationUrl, {
        width: 160,
        margin: 1,
        color: { dark: '#0B261A', light: '#FFFFFF' },
      });
    } catch {}

    const emailPayload = buildPaymentReceiptEmailPayload(
      receipt,
      'https://stuvvy.in/stuvvy-full-logo.png',
      qrDataUri
    );
    const whatsappUrl = buildWhatsAppReceiptUrl(receipt);

    let emailStatus: 'sent' | 'not_configured' | 'no_email' | 'failed' = 'no_email';
    let emailProvider: string | null = null;

    if (body?.sendEmail !== false && isRealCustomerEmail(receipt.customerEmail)) {
      const emailRes = await sendStuvvyTransactionalEmail({
        to: receipt.customerEmail,
        toName: receipt.customerName,
        subject: emailPayload.subject,
        text: emailPayload.text,
        html: emailPayload.html,
        eventType: 'stuvvy_payment_receipt',
        metadata: {
          receiptId: receipt.receiptId,
          securityCode: receipt.securityCode,
          customerMobile: receipt.customerMobile,
          totalPaid: receipt.totalPaid,
          planName: receipt.planName,
        },
      });
      if (emailRes.sent) {
        emailStatus = 'sent';
        emailProvider = emailRes.provider;
      } else if (emailRes.reason?.includes('No email provider')) {
        emailStatus = 'not_configured';
      } else {
        emailStatus = 'failed';
      }
    }

    await Promise.allSettled([
      dispatchCustomerNotification({
        customerMobile: receipt.customerMobile,
        customerName: receipt.customerName,
        category: 'announcement',
        title: `Payment Receipt ${receipt.receiptId}: ₹${receipt.totalPaid.toLocaleString('en-IN')} Paid`,
        message: `Verified receipt (${receipt.securityCode}) issued for ${receipt.planName} (${receipt.validityDisplay}) via ${receipt.paymentMode} (Ref: ${receipt.paymentReference}).`,
        actionUrl: '/#subscription-logs',
        createdBy: 'admin',
      }),
      dispatchAdminNotification({
        category: 'payment',
        priority: 'normal',
        createdBy: 'admin',
        title: `Signed Receipt Issued: ${receipt.customerName} (${receipt.receiptId})`,
        message: `Receipt ${receipt.receiptId} [${receipt.securityCode}] issued for ${receipt.customerName} (${receipt.stuvvyPassId}) • ₹${receipt.totalPaid.toLocaleString('en-IN')} • Email: ${emailStatus}.`,
        dedupeKey: `rec-${receipt.receiptId}-${Date.now()}`,
        metadata: {
          customerName: receipt.customerName,
          customerMobile: receipt.customerMobile,
          planName: receipt.planName,
          targetScreen: 'pending-registrations',
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      receipt,
      securityCode: signed.securityCode,
      verificationUrl: signed.verificationUrl,
      qrDataUri,
      emailStatus,
      emailProvider,
      emailSubject: emailPayload.subject,
      mailtoUrl: emailPayload.mailtoUrl,
      whatsappUrl,
      message:
        emailStatus === 'sent'
          ? `Signed Receipt (${signed.securityCode}) emailed via ${emailProvider} & notified in Customer App!`
          : `Signed Receipt (${signed.securityCode}) recorded & verified! Send WhatsApp, Mail App, PDF, or Watermarked PNG.`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Could not generate payment receipt' },
      { status: 500 }
    );
  }
}
