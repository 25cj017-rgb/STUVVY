import { NextRequest, NextResponse } from 'next/server';
import {
  getReceiptLedgerStore,
  signOfficialReceipt,
  verifyReceiptSignatureMatch,
  type SignedReceiptLedgerEntry,
} from '@/lib/paymentReceiptStorage';
import { getNotificationStore } from '@/lib/notificationStorage';
import { getSavedCancellationStore } from '@/lib/cancellationStorage';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { resolveReceiptLifecycleStatus } from '@/lib/paymentReceiptHistory';
import { buildPaymentReceiptData } from '@/utils/paymentReceiptUtils';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function maskMobile(mob: string): string {
  const d = (mob || '').replace(/\D/g, '').slice(-10);
  if (d.length < 4) return d;
  return `+91 ${d.slice(0, 2)}••••${d.slice(-4)}`;
}

async function resolveArchiveEntryFromNotifications(
  rid: string
): Promise<SignedReceiptLedgerEntry | null> {
  try {
    const store = await getNotificationStore();
    const match = (store.notifications || []).find((n) => {
      const m = (n.title || '').match(/Payment Receipt\s+(RCPT-[A-Z0-9-]+)/i);
      return m && m[1].trim().toUpperCase() === rid;
    });
    if (!match) return null;

    const cleanMob = (match.customerMobile || '').replace(/\D/g, '').slice(-10);
    const amtMatch = `${match.title} ${match.message}`.match(/₹\s*([\d,]+)/);
    const parsedPaid = amtMatch ? Math.round(Number(amtMatch[1].replace(/,/g, ''))) : 0;
    const forMatch = (match.message || '').match(
      /for\s+(.+?)\s*\(([^)]+)\)\s+via\s+([^(]+)\((?:Ref:\s*)?([^)]+)\)/i
    );
    const planName = (forMatch?.[1] || 'Meal Subscription').trim();
    const validityRaw = (forMatch?.[2] || '').trim();
    const [startStr, endStr] = validityRaw.split(/\s+to\s+/i).map((s) => s.trim());
    const paymentMode = (forMatch?.[3] || 'UPI').trim();
    const paymentReference = (forMatch?.[4] || 'Verified Payment').trim();

    const built = buildPaymentReceiptData({
      customerName: match.customerName || 'Valued Subscriber',
      customerMobile: cleanMob,
      receiptId: rid,
      planName,
      startDate: startStr || undefined,
      endDate: endStr || undefined,
      planAmount: parsedPaid,
      totalPaid: parsedPaid,
      paymentMode,
      paymentReference,
      receiptDateIso: match.createdAt ? match.createdAt.slice(0, 10) : undefined,
    });
    const signed = signOfficialReceipt(built);

    return {
      receiptId: built.receiptId,
      stuvvyPassId: built.stuvvyPassId,
      customerName: built.customerName,
      customerMobile: built.customerMobile,
      planName: built.planName,
      mealsDisplay: built.mealsDisplay,
      validityDisplay: built.validityDisplay,
      totalPaid: built.totalPaid,
      paymentMode: built.paymentMode,
      paymentReference: built.paymentReference,
      receiptDateDisplay: built.receiptDateDisplay,
      securityCode: signed.securityCode,
      signature: signed.signature,
      issuedAt: match.createdAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * GET /api/verify-receipt?rid=RCPT-...&chk=CHK-...&sig=...
 * Hard-checks whether a receipt was genuinely issued by Stuvvy Admin and has NOT been modified.
 */
export async function GET(request: NextRequest) {
  try {
    const rid = (request.nextUrl.searchParams.get('rid') || '').trim().toUpperCase();
    const chk = (request.nextUrl.searchParams.get('chk') || '').trim().toUpperCase();
    const sig = (request.nextUrl.searchParams.get('sig') || '').trim().toUpperCase();

    if (!rid) {
      return NextResponse.json(
        { success: false, verified: false, error: 'Receipt No (rid) is required.' },
        { status: 400 }
      );
    }

    if (!chk && !sig) {
      return NextResponse.json(
        {
          success: false,
          verified: false,
          error: 'Security Code (CHK-...) or cryptographic signature is required.',
        },
        { status: 400 }
      );
    }

    const store = await getReceiptLedgerStore();
    let entry: SignedReceiptLedgerEntry | null = store.receipts[rid] || null;
    if (!entry) {
      entry = await resolveArchiveEntryFromNotifications(rid);
    }

    if (!entry) {
      return NextResponse.json(
        {
          success: true,
          verified: false,
          status: 'NOT_FOUND',
          message: `No official Stuvvy receipt record exists for ${rid}.`,
        },
        { status: 404 }
      );
    }

    if (entry.revoked) {
      return NextResponse.json({
        success: true,
        verified: false,
        status: 'REVOKED',
        message: `Receipt ${rid} has been revoked by Stuvvy Admin.`,
      });
    }

    const sigMatches = verifyReceiptSignatureMatch(entry, {
      signature: sig || undefined,
      securityCode: chk || undefined,
    });

    if (!sigMatches) {
      return NextResponse.json({
        success: true,
        verified: false,
        status: 'TAMPERED_OR_INVALID',
        message: `Security Checksum / Signature mismatch for ${rid}. This document may have been edited or forged.`,
      });
    }

    const [cancelStore, customerData] = await Promise.all([
      getSavedCancellationStore().catch(() => ({ records: {}, events: [] })),
      fetchCustomersFromSource().catch(() => ({ customers: [] as any[] })),
    ]);

    const lifecycle = resolveReceiptLifecycleStatus({
      mobile: entry.customerMobile,
      customerName: entry.customerName,
      planName: entry.planName,
      validityDisplay: entry.validityDisplay,
      storedStatus: entry.subscriptionStatus,
      storedRefundedAmount: entry.refundedAmount,
      storedTransferredFromName: entry.transferredFromName,
      storedTransferredFromMobile: entry.transferredFromMobile,
      storedTransferredAt: entry.transferredAt,
      cancellationRecords: cancelStore.records || {},
      customers: customerData.customers || [],
    });

    return NextResponse.json({
      success: true,
      verified: true,
      status: 'AUTHENTIC',
      receipt: {
        receiptId: entry.receiptId,
        stuvvyPassId: entry.stuvvyPassId,
        customerName: entry.customerName,
        customerMobileMasked: maskMobile(entry.customerMobile),
        planName: entry.planName,
        mealsDisplay: entry.mealsDisplay,
        validityDisplay: entry.validityDisplay,
        totalPaid: entry.totalPaid,
        paymentMode: entry.paymentMode,
        paymentReference: entry.paymentReference,
        receiptDateDisplay: entry.receiptDateDisplay,
        subscriptionStatus: lifecycle.subscriptionStatus,
        refundedAmount: lifecycle.refundedAmount,
        statusLabel: lifecycle.statusLabel,
        transferredFromName: lifecycle.transferredFromName,
        transferredFromMobileMasked: lifecycle.transferredFromMobile
          ? maskMobile(lifecycle.transferredFromMobile)
          : undefined,
        transferredAt: lifecycle.transferredAt,
        securityCode: entry.securityCode,
        issuedAt: entry.issuedAt,
      },
      message:
        lifecycle.subscriptionStatus !== 'active'
          ? `Verified authentic Stuvvy receipt (${entry.receiptId}) — Subscription ${lifecycle.subscriptionStatus.toUpperCase()}${lifecycle.refundedAmount > 0 ? ` • Refunded ₹${lifecycle.refundedAmount.toLocaleString('en-IN')}` : ''}.`
          : `Verified authentic Stuvvy payment receipt (${entry.receiptId}).`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, verified: false, error: err?.message || 'Verification failed' },
      { status: 500 }
    );
  }
}
