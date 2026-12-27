import { NextRequest, NextResponse } from 'next/server';
import {
  getReceiptLedgerStore,
  verifyReceiptSignatureMatch,
} from '@/lib/paymentReceiptStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function maskMobile(mob: string): string {
  const d = (mob || '').replace(/\D/g, '').slice(-10);
  if (d.length < 4) return d;
  return `+91 ${d.slice(0, 2)}••••${d.slice(-4)}`;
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
    const entry = store.receipts[rid];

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
        securityCode: entry.securityCode,
        issuedAt: entry.issuedAt,
      },
      message: `Verified authentic Stuvvy payment receipt (${entry.receiptId}).`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, verified: false, error: err?.message || 'Verification failed' },
      { status: 500 }
    );
  }
}
