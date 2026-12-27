import { NextRequest, NextResponse } from 'next/server';
import {
  buildPaymentReceiptData,
  buildPaymentReceiptEmailPayload,
  buildWhatsAppReceiptUrl,
} from '@/utils/paymentReceiptUtils';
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
 * Builds an official Stuvvy Payment Receipt, dispatches customer in-app alert + free email
 * (when a customer email and free email transport are available), logs Admin record, and returns
 * WhatsApp + mailto fallback links cleanly.
 */
export async function POST(request: NextRequest) {
  try {
    if (!isAdminAuthorized(request)) {
      return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
    }

    const body = await request.json();
    const customerName = String(body?.customerName || '').trim();
    const cleanMobile = String(body?.customerMobile || '').replace(/\D/g, '').slice(-10);
    const totalPaidNum = Math.round(Number(body?.totalPaid || body?.planAmount || 0));

    if (!customerName || cleanMobile.length < 10) {
      return NextResponse.json(
        { success: false, error: 'Customer Name and valid 10-digit Mobile Number are required.' },
        { status: 400 }
      );
    }

    if (Number.isNaN(totalPaidNum) || totalPaidNum <= 0) {
      return NextResponse.json(
        { success: false, error: 'Payment amount must be greater than ₹0.' },
        { status: 400 }
      );
    }

    const receipt = buildPaymentReceiptData({
      customerName,
      customerMobile: cleanMobile,
      customerStuvvyId: body?.customerStuvvyId,
      receiptId: body?.receiptId,
      customerEmail: body?.customerEmail,
      customerAddress: body?.customerAddress,
      planName: body?.planName || 'Monthly Plan',
      requestedMeals: Array.isArray(body?.requestedMeals) ? body.requestedMeals : ['Breakfast', 'Lunch', 'Dinner'],
      startDate: body?.startDate,
      endDate: body?.endDate,
      planAmount: Number(body?.planAmount ?? totalPaidNum),
      lunchBoxDeposit: Number(body?.lunchBoxDeposit || 0),
      referralDiscount: Number(body?.referralDiscount || 0),
      totalPaid: totalPaidNum,
      paymentMode: body?.paymentMode || 'UPI',
      paymentReference: body?.paymentReference || 'Verified Manually',
      receiptDateIso: body?.receiptDateIso,
      notes: body?.notes,
    });

    const emailPayload = buildPaymentReceiptEmailPayload(receipt);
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
        message: `Thank you! Your payment of ₹${receipt.totalPaid.toLocaleString('en-IN')} for ${receipt.planName} (${receipt.validityDisplay}) via ${receipt.paymentMode} (Ref: ${receipt.paymentReference}) is verified.`,
        actionUrl: '/#subscription-logs',
        createdBy: 'admin',
      }),
      dispatchAdminNotification({
        category: 'payment',
        priority: 'normal',
        createdBy: 'admin',
        title: `Payment Receipt Issued: ${receipt.customerName} (₹${receipt.totalPaid.toLocaleString('en-IN')})`,
        message: `Receipt ${receipt.receiptId} issued for ${receipt.customerName} (+91 ${receipt.customerMobile}) • ${receipt.planName} • Email: ${emailStatus}.`,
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
      emailStatus,
      emailProvider,
      emailSubject: emailPayload.subject,
      mailtoUrl: emailPayload.mailtoUrl,
      whatsappUrl,
      message:
        emailStatus === 'sent'
          ? `Payment Receipt sent via ${emailProvider} to ${receipt.customerEmail} & notified in Customer App!`
          : emailStatus === 'not_configured'
          ? `Receipt generated & saved in Customer App! Use "Send on WhatsApp", "Open Email App", or save PDF.`
          : `Receipt generated & saved in Customer App!`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Could not generate payment receipt' },
      { status: 500 }
    );
  }
}
