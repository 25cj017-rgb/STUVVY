import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import {
  buildPaymentReceiptData,
  buildPaymentReceiptEmailPayload,
  buildWhatsAppReceiptUrl,
  findMatchingSentReceiptForCustomer,
  splitReceiptPlanAndBoxDeposit,
  validateReceiptHardChecks,
  type IssuedReceiptSummary,
} from '@/utils/paymentReceiptUtils';
import {
  getReceiptLedgerStore,
  signOfficialReceipt,
  saveIssuedReceiptToLedger,
} from '@/lib/paymentReceiptStorage';
import { patchGistJsonFile } from '@/lib/gistClient';
import {
  resolveReceiptLifecycleStatus,
  resolveSubscriberContinuityHistory,
} from '@/lib/paymentReceiptHistory';
import { getSavedCancellationStore } from '@/lib/cancellationStorage';
import { fetchCustomersFromSource, invalidateCustomersCache } from '@/lib/customerSheets';
import {
  upsertRegistrationStatus,
  recordGatewayPaymentEvent,
} from '@/lib/registrationStatusStorage';
import { isRealCustomerEmail, sendStuvvyTransactionalEmail } from '@/lib/freeOtpSender';
import { syncPaidSheetReceiptsIfNeeded } from '@/lib/autoSheetReceiptSync';
import { dispatchCustomerNotification, getNotificationStore } from '@/lib/notificationStorage';
import { dispatchAdminNotification } from '@/lib/adminNotificationStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function isAdminAuthorized(request: NextRequest): boolean {
  const headerPin = request.headers.get('x-admin-pin') || '';
  const validPin = process.env.ADMIN_PORTAL_PIN || '8825';
  return headerPin === validPin;
}

/**
 * GET /api/admin/payment-receipt
 * Lists all already-generated/sent payment receipts across the signed ledger and archived receipt alerts
 * so Admin knows immediately when a customer has already been sent a receipt.
 */
export async function GET(request: NextRequest) {
  try {
    if (!isAdminAuthorized(request)) {
      return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
    }

    await syncPaidSheetReceiptsIfNeeded().catch(() => 0);

    const [ledgerStore, notifStore] = await Promise.all([
      getReceiptLedgerStore(),
      getNotificationStore().catch(() => ({ notifications: [] as any[] })),
    ]);

    const seenIds = new Set<string>();
    const list: IssuedReceiptSummary[] = [];

    const ledgerEntries = Object.values(ledgerStore.receipts || {})
      .filter((e) => {
        if (!e) return false;
        if (e.revoked) {
          const rId = (e.receiptId || '').trim().toUpperCase();
          if (rId) seenIds.add(rId);
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.issuedAt || 0).getTime() - new Date(a.issuedAt || 0).getTime());

    for (const entry of ledgerEntries) {
      const rid = (entry.receiptId || '').trim().toUpperCase();
      if (!rid || seenIds.has(rid)) continue;
      seenIds.add(rid);
      const verificationUrl = `https://stuvvy.in/verify-receipt?rid=${encodeURIComponent(
        rid
      )}&chk=${encodeURIComponent(entry.securityCode)}&sig=${encodeURIComponent(entry.signature)}`;
      list.push({
        receiptId: rid,
        stuvvyPassId: entry.stuvvyPassId,
        customerName: entry.customerName,
        customerMobile: (entry.customerMobile || '').replace(/\D/g, '').slice(-10),
        customerEmail: entry.customerEmail,
        customerAddress: entry.customerAddress,
        planName: entry.planName,
        mealsDisplay: entry.mealsDisplay,
        validityDisplay: entry.validityDisplay,
        planAmount: entry.planAmount,
        lunchBoxDeposit: entry.lunchBoxDeposit,
        priorDepositAmount: entry.priorDepositAmount,
        priorDepositPaidDate: entry.priorDepositPaidDate,
        priorDepositReceiptId: entry.priorDepositReceiptId,
        isDepositCarriedForward: entry.isDepositCarriedForward,
        referralDiscount: entry.referralDiscount,
        totalPaid: entry.totalPaid,
        paymentMode: entry.paymentMode,
        paymentReference: entry.paymentReference,
        receiptDateDisplay: entry.receiptDateDisplay,
        subscriptionStatus: entry.subscriptionStatus,
        refundedAmount: entry.refundedAmount,
        statusLabel: entry.statusLabel,
        transferredFromName: entry.transferredFromName,
        transferredFromMobile: entry.transferredFromMobile,
        transferredAt: entry.transferredAt,
        notes: entry.notes,
        securityCode: entry.securityCode,
        verificationUrl,
        issuedAt: entry.issuedAt,
      });
    }

    for (const n of notifStore.notifications || []) {
      const titleMatch = (n.title || '').match(/Payment Receipt\s+(RCPT-[A-Z0-9-]+)/i);
      if (!titleMatch) continue;
      const rid = titleMatch[1].trim().toUpperCase();
      if (seenIds.has(rid)) continue;
      seenIds.add(rid);

      const cleanMob = (n.customerMobile || '').replace(/\D/g, '').slice(-10);
      const amtMatch = `${n.title} ${n.message}`.match(/₹\s*([\d,]+)/);
      const parsedPaid = amtMatch ? Math.round(Number(amtMatch[1].replace(/,/g, ''))) : 0;
      const forMatch = (n.message || '').match(
        /for\s+(.+?)\s*\(([^)]+)\)(?:\s+via\s+([^(]+)\((?:Ref:\s*)?([^)]+)\))?/i
      );
      const planName = (forMatch?.[1] || 'Meal Subscription').trim();
      const validityRaw = (forMatch?.[2] || '').trim();
      const [startStr, endStr] = validityRaw.split(/\s+to\s+/i).map((s: string) => s.trim());
      const paymentMode = (forMatch?.[3] || 'UPI').trim();
      const paymentReference = (forMatch?.[4] || 'Verified Settlement').trim();

      // Skip orphaned duplicate notification fallback if a signed ledger receipt already covers this cycle
      if (
        findMatchingSentReceiptForCustomer({
          mobile: cleanMob,
          customerName: n.customerName,
          planName,
          startDate: startStr || undefined,
          totalPaid: parsedPaid,
          issuedReceipts: list,
        }).matchedReceipt
      ) {
        continue;
      }

      const built = buildPaymentReceiptData({
        customerName: n.customerName || 'Valued Subscriber',
        customerMobile: cleanMob,
        receiptId: rid,
        planName,
        startDate: startStr || undefined,
        endDate: endStr || undefined,
        planAmount: parsedPaid,
        totalPaid: parsedPaid,
        paymentMode,
        paymentReference,
        receiptDateIso: n.createdAt ? n.createdAt.slice(0, 10) : undefined,
      });
      const signed = signOfficialReceipt(built);

      list.push({
        receiptId: rid,
        stuvvyPassId: built.stuvvyPassId,
        customerName: built.customerName,
        customerMobile: cleanMob,
        planName: built.planName,
        mealsDisplay: built.mealsDisplay,
        validityDisplay: built.validityDisplay,
        planAmount: built.planAmount,
        lunchBoxDeposit: built.lunchBoxDeposit,
        totalPaid: built.totalPaid,
        paymentMode: built.paymentMode,
        paymentReference: built.paymentReference,
        receiptDateDisplay: built.receiptDateDisplay,
        subscriptionStatus: built.subscriptionStatus,
        refundedAmount: built.refundedAmount,
        statusLabel: built.statusLabel,
        securityCode: signed.securityCode,
        verificationUrl: signed.verificationUrl,
        issuedAt: n.createdAt || new Date().toISOString(),
      });
    }

    list.sort((a, b) => new Date(b.issuedAt || 0).getTime() - new Date(a.issuedAt || 0).getTime());

    return NextResponse.json({
      success: true,
      receipts: list,
      count: list.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Could not load issued payment receipts' },
      { status: 500 }
    );
  }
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
    const includeHistory = body?.includePastHistory !== false;

    const [continuity, cancelStore, customerData] = await Promise.all([
      includeHistory
        ? resolveSubscriberContinuityHistory({
            mobile: cleanMobile,
            customerName,
            excludeReceiptId: body?.receiptId,
            excludeStartDate: body?.startDate,
            providedPastSubscriptions: Array.isArray(body?.pastSubscriptions)
              ? body.pastSubscriptions
              : undefined,
          })
        : Promise.resolve({
            pastSubscriptions: [],
            pastReceipts: [],
            priorDeposit: null,
            matchedCustomer: null,
          }),
      getSavedCancellationStore().catch(() => ({ records: {}, events: [] })),
      fetchCustomersFromSource().catch(() => ({ customers: [] as any[] })),
    ]);

    const rawBoxDep = Math.max(0, Number(body?.lunchBoxDeposit || 0));
    const rawPlanAmt = Number(body?.planAmount ?? totalPaidNum);
    const shouldAutoSplit = rawBoxDep === 0 && rawPlanAmt === totalPaidNum && totalPaidNum > 0;
    const autoSplit = shouldAutoSplit
      ? splitReceiptPlanAndBoxDeposit({
          planName: reqPlanName,
          requestedMeals: reqMeals,
          totalPaid: totalPaidNum,
          hasPriorDepositPaid: Boolean(continuity.priorDeposit && continuity.priorDeposit.amount > 0),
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

    const lifecycle = resolveReceiptLifecycleStatus({
      mobile: cleanMobile,
      customerName,
      planName: reqPlanName,
      storedStatus: body?.subscriptionStatus,
      storedRefundedAmount:
        body?.refundedAmount !== undefined ? Number(body.refundedAmount || 0) : undefined,
      storedTransferredFromName: body?.transferredFromName,
      storedTransferredFromMobile: body?.transferredFromMobile,
      storedTransferredAt: body?.transferredAt,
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
      priorDepositAmount:
        body?.priorDepositAmount !== undefined
          ? Math.max(0, Number(body.priorDepositAmount || 0))
          : autoSplit.lunchBoxDeposit === 0 && continuity.priorDeposit
            ? continuity.priorDeposit.amount
            : undefined,
      priorDepositPaidDate:
        body?.priorDepositPaidDate ||
        (autoSplit.lunchBoxDeposit === 0 && continuity.priorDeposit
          ? continuity.priorDeposit.paidDateDisplay
          : undefined),
      priorDepositReceiptId:
        body?.priorDepositReceiptId ||
        (autoSplit.lunchBoxDeposit === 0 && continuity.priorDeposit
          ? continuity.priorDeposit.receiptId
          : undefined),
      isDepositCarriedForward:
        autoSplit.lunchBoxDeposit === 0 &&
        Boolean(
          (body?.priorDepositAmount && Number(body.priorDepositAmount) > 0) ||
            continuity.priorDeposit
        ),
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
      transferredFromName: lifecycle.transferredFromName,
      transferredFromMobile: lifecycle.transferredFromMobile,
      transferredAt: lifecycle.transferredAt,
      notes: body?.notes,
      pastSubscriptions: includeHistory ? continuity.pastSubscriptions : [],
      pastReceipts: includeHistory ? continuity.pastReceipts : [],
    });

    const signed = signOfficialReceipt(unsignedReceipt);
    const receipt = {
      ...unsignedReceipt,
      securityCode: signed.securityCode,
      verificationUrl: signed.verificationUrl,
    };

    await saveIssuedReceiptToLedger(receipt, signed);

    if (receipt.subscriptionStatus !== 'cancelled' && receipt.totalPaid > 0) {
      await upsertRegistrationStatus({
        customerName: receipt.customerName,
        customerMobile: receipt.customerMobile,
        email: receipt.customerEmail,
        address: receipt.customerAddress,
        planName: receipt.planName,
        requestedMeals: reqMeals,
        startDate: body?.startDate,
        paymentAmount: String(receipt.totalPaid),
        paymentMethod: receipt.paymentMode,
        paymentReference: receipt.paymentReference,
        receiptNote: `Official Receipt ${receipt.receiptId} issued by Stuvvy Admin`,
        clearAdminRemarks: true,
        paymentState: 'payment_verified',
        subscriptionState: 'active',
        source: 'admin',
        actorName: 'Stuvvy Admin',
      }).catch(() => {});

      await recordGatewayPaymentEvent({
        orderId: receipt.paymentReference || receipt.receiptId,
        customerName: receipt.customerName,
        customerMobile: receipt.customerMobile,
        planName: receipt.planName,
        amount: String(receipt.totalPaid),
        paymentMethod: receipt.paymentMode,
        upiVpa: 'dustinty1126@okhdfcbank',
        utrReference: receipt.paymentReference,
        stage: 'payment_verified',
        note: `Verified via Official Receipt ${receipt.receiptId}`,
      }).catch(() => {});

      invalidateCustomersCache();
    }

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

/**
 * DELETE /api/admin/payment-receipt
 * Allows Admin to revoke a duplicate receipt entry cleanly by receiptId.
 */
export async function DELETE(request: NextRequest) {
  try {
    if (!isAdminAuthorized(request)) {
      return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const receiptId = String(searchParams.get('receiptId') || '').trim().toUpperCase();
    if (!receiptId) {
      return NextResponse.json({ success: false, error: 'receiptId is required' }, { status: 400 });
    }

    const store = await getReceiptLedgerStore(true);
    if (!store.receipts[receiptId]) {
      return NextResponse.json({ success: false, error: `Receipt ${receiptId} not found` }, { status: 404 });
    }
    store.receipts[receiptId] = {
      ...store.receipts[receiptId],
      revoked: true,
    };
    const gistId = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
    const token = process.env.GITHUB_STORAGE_TOKEN || '';
    await patchGistJsonFile({
      gistId,
      token,
      fileName: 'stuvvy_payment_receipts.json',
      data: store,
    }).catch(() => false);

    return NextResponse.json({
      success: true,
      revokedReceiptId: receiptId,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Could not revoke receipt' },
      { status: 500 }
    );
  }
}
