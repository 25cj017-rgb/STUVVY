import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { getSessionFromRequest, normalizeIndianMobile } from '@/lib/authSession';
import { getCustomerReceiptsByMobile } from '@/lib/paymentReceiptStorage';
import { getNotificationsForCustomer } from '@/lib/notificationStorage';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import { buildPaymentReceiptData } from '@/utils/paymentReceiptUtils';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET /api/customer/receipts
 * Returns verified, HMAC-signed payment receipts belonging to the logged-in customer
 * plus any earlier issued RCPT notifications recorded prior to the signing ledger rollout.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const session = getSessionFromRequest(request);
    const cleanMobile = normalizeIndianMobile(session?.mobile || searchParams.get('mobile') || '');
    const nameParam = (searchParams.get('name') || session?.fullName || '').trim();

    if (!cleanMobile) {
      return NextResponse.json(
        { success: false, error: 'Customer session or mobile number required.' },
        { status: 401 }
      );
    }

    const [ledgerRecords, notifRecords, customerData] = await Promise.all([
      getCustomerReceiptsByMobile(cleanMobile),
      getNotificationsForCustomer(cleanMobile, nameParam),
      fetchCustomersFromSource().catch(() => ({ customers: [] as any[] })),
    ]);

    const matchedCust = (customerData.customers || []).find((c: any) => {
      const mob = normalizeIndianMobile(c.mobileNo || '');
      if (mob !== cleanMobile) return false;
      return !nameParam || areCustomerNamesMatching(c.name || '', nameParam);
    });

    const seenIds = new Set<string>(ledgerRecords.map((r) => r.receipt.receiptId.toUpperCase()));

    const hydratedLedger = await Promise.all(
      ledgerRecords.map(async (item) => {
        let qrDataUri: string | undefined;
        try {
          qrDataUri = await QRCode.toDataURL(item.verificationUrl, {
            width: 140,
            margin: 1,
            color: { dark: '#0B261A', light: '#FFFFFF' },
          });
        } catch {}
        return {
          ...item,
          isLedgerSigned: true,
          qrDataUri,
        };
      })
    );

    // Fallback hydration for official RCPT notifications issued before ledger storage
    const legacyFromNotifs: Array<{
      receipt: ReturnType<typeof buildPaymentReceiptData>;
      securityCode: string;
      verificationUrl: string;
      qrDataUri?: string;
      issuedAt: string;
      isLedgerSigned: boolean;
    }> = [];

    for (const n of notifRecords.notifications || []) {
      const titleMatch = (n.title || '').match(/Payment Receipt\s+(RCPT-[A-Z0-9-]+)/i);
      if (!titleMatch) continue;
      const receiptId = titleMatch[1].trim().toUpperCase();
      if (seenIds.has(receiptId)) continue;
      seenIds.add(receiptId);

      const amtMatch = `${n.title} ${n.message}`.match(/₹\s*([\d,]+)/);
      const parsedPaid = amtMatch ? Math.round(Number(amtMatch[1].replace(/,/g, ''))) : Number(matchedCust?.paymentAmount || 0);

      // Parse message format: "issued for PLAN (START to END) via MODE (Ref: REF)" or "payment of ₹X for PLAN (START to END) via MODE (Ref: REF)"
      const forMatch = (n.message || '').match(/for\s+(.+?)\s*\(([^)]+)\)\s+via\s+([^(]+)\((?:Ref:\s*)?([^)]+)\)/i);
      const planName = (forMatch?.[1] || matchedCust?.plan || 'Meal Subscription').trim();
      const validityRaw = (forMatch?.[2] || '').trim();
      const [startStr, endStr] = validityRaw.split(/\s+to\s+/i).map((s: string) => s.trim());
      const paymentMode = (forMatch?.[3] || 'UPI').trim();
      const paymentReference = (forMatch?.[4] || 'Verified Payment').trim();

      const receipt = buildPaymentReceiptData({
        customerName: n.customerName || matchedCust?.name || nameParam || 'Valued Subscriber',
        customerMobile: cleanMobile,
        customerAddress: matchedCust?.address || 'Coimbatore, Tamil Nadu',
        receiptId,
        planName,
        requestedMeals: Array.isArray(matchedCust?.requestedMeals) ? matchedCust.requestedMeals : ['Breakfast', 'Lunch', 'Dinner'],
        startDate: startStr || matchedCust?.startDate,
        endDate: endStr || undefined,
        planAmount: parsedPaid > 0 ? parsedPaid : 0,
        totalPaid: parsedPaid > 0 ? parsedPaid : 0,
        paymentMode,
        paymentReference,
        receiptDateIso: n.createdAt ? n.createdAt.slice(0, 10) : undefined,
      });

      legacyFromNotifs.push({
        receipt: {
          ...receipt,
          securityCode: 'ISSUED-ARCHIVE',
        },
        securityCode: 'ISSUED-ARCHIVE',
        verificationUrl: '',
        issuedAt: n.createdAt || new Date().toISOString(),
        isLedgerSigned: false,
      });
    }

    const combined = [...hydratedLedger, ...legacyFromNotifs].sort(
      (a, b) => new Date(b.issuedAt || 0).getTime() - new Date(a.issuedAt || 0).getTime()
    );

    return NextResponse.json({
      success: true,
      receipts: combined,
      count: combined.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to load payment receipts.' },
      { status: 500 }
    );
  }
}
