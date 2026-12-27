import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { getSessionFromRequest, normalizeIndianMobile } from '@/lib/authSession';
import {
  getCustomerReceiptsByMobile,
  signOfficialReceipt,
} from '@/lib/paymentReceiptStorage';
import { getNotificationsForCustomer } from '@/lib/notificationStorage';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { resolveSubscriberContinuityHistory } from '@/lib/paymentReceiptHistory';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import {
  buildPaymentReceiptData,
  splitReceiptPlanAndBoxDeposit,
} from '@/utils/paymentReceiptUtils';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET /api/customer/receipts
 * Returns verified, HMAC-signed payment receipts belonging to the logged-in customer
 * plus any earlier issued RCPT notifications recorded prior to the signing ledger rollout,
 * enriched with past subscription cycles and prior receipt IDs.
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

    const continuity = await resolveSubscriberContinuityHistory({
      mobile: cleanMobile,
      customerName: nameParam || matchedCust?.name || '',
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

        const pastRecs =
          item.receipt.pastReceipts && item.receipt.pastReceipts.length > 0
            ? item.receipt.pastReceipts
            : continuity.pastReceipts.filter(
                (pr) => pr.receiptId.toUpperCase() !== item.receipt.receiptId.toUpperCase()
              );

        const pastSubs =
          item.receipt.pastSubscriptions && item.receipt.pastSubscriptions.length > 0
            ? item.receipt.pastSubscriptions
            : continuity.pastSubscriptions;

        const ledgerMeals = item.receipt.mealsDisplay
          ? item.receipt.mealsDisplay.split(',').map((s) => s.trim()).filter(Boolean)
          : ['Breakfast', 'Lunch', 'Dinner'];
        const ledgerSplit =
          item.receipt.lunchBoxDeposit === 0 && item.receipt.totalPaid > 0
            ? splitReceiptPlanAndBoxDeposit({
                planName: item.receipt.planName,
                requestedMeals: ledgerMeals,
                totalPaid: item.receipt.totalPaid,
                hasInsulatedLunchBox: Boolean(matchedCust?.hasInsulatedLunchBox),
                lunchBoxDeposit: matchedCust?.lunchBoxDeposit,
              })
            : null;

        return {
          ...item,
          receipt: {
            ...item.receipt,
            planAmount: ledgerSplit ? ledgerSplit.planAmount : item.receipt.planAmount,
            lunchBoxDeposit: ledgerSplit ? ledgerSplit.lunchBoxDeposit : item.receipt.lunchBoxDeposit,
            pastSubscriptions: pastSubs,
            pastReceipts: pastRecs,
          },
          isLedgerSigned: true,
          qrDataUri,
        };
      })
    );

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
      const parsedPaid = amtMatch
        ? Math.round(Number(amtMatch[1].replace(/,/g, '')))
        : Number(matchedCust?.paymentAmount || 0);

      const forMatch = (n.message || '').match(/for\s+(.+?)\s*\(([^)]+)\)\s+via\s+([^(]+)\((?:Ref:\s*)?([^)]+)\)/i);
      const planName = (forMatch?.[1] || matchedCust?.plan || 'Meal Subscription').trim();
      const validityRaw = (forMatch?.[2] || '').trim();
      const [startStr, endStr] = validityRaw.split(/\s+to\s+/i).map((s: string) => s.trim());
      const paymentMode = (forMatch?.[3] || 'UPI').trim();
      const paymentReference = (forMatch?.[4] || 'Verified Payment').trim();

      const reqMeals = Array.isArray(matchedCust?.requestedMeals)
        ? matchedCust.requestedMeals
        : ['Breakfast', 'Lunch', 'Dinner'];
      const splitLegacy = splitReceiptPlanAndBoxDeposit({
        planName,
        requestedMeals: reqMeals,
        totalPaid: parsedPaid > 0 ? parsedPaid : 0,
        hasInsulatedLunchBox: Boolean(matchedCust?.hasInsulatedLunchBox),
        lunchBoxDeposit: matchedCust?.lunchBoxDeposit,
      });

      const signedArchive = signOfficialReceipt({
        customerName: n.customerName || matchedCust?.name || nameParam || 'Valued Subscriber',
        customerMobile: cleanMobile,
        customerAddress: matchedCust?.address || 'Coimbatore, Tamil Nadu',
        receiptId,
        stuvvyPassId: `STV-2026-${cleanMobile.slice(-4) || '0000'}`,
        receiptDateDisplay: n.createdAt ? n.createdAt.slice(0, 10) : '',
        companyName: 'Stuvvy.in',
        companySubTitle: 'Stuvvy Cloud Kitchen',
        companyLocation: 'Coimbatore, Tamil Nadu',
        fssaiNumber: '22426558000927',
        supportPhone: '+91 9344795832',
        supportEmail: 'orders@stuvvy.in',
        customerEmail: '',
        planName,
        mealsDisplay: reqMeals.join(', '),
        startDateDisplay: '',
        endDateDisplay: '',
        validityDisplay: validityRaw || '',
        planAmount: splitLegacy.planAmount,
        lunchBoxDeposit: splitLegacy.lunchBoxDeposit,
        referralDiscount: 0,
        totalPaid: parsedPaid > 0 ? parsedPaid : splitLegacy.totalPaid,
        paymentMode,
        paymentReference,
        statusLabel: 'PAID & VERIFIED',
        notes: '',
      });
      // Re-run signOfficialReceipt directly on the formatted built receipt so receiptDateDisplay matches /api/verify-receipt identically
      const receiptBuilt = buildPaymentReceiptData({
        customerName: n.customerName || matchedCust?.name || nameParam || 'Valued Subscriber',
        customerMobile: cleanMobile,
        customerAddress: matchedCust?.address || 'Coimbatore, Tamil Nadu',
        receiptId,
        planName,
        requestedMeals: reqMeals,
        startDate: startStr || matchedCust?.startDate,
        endDate: endStr || undefined,
        planAmount: splitLegacy.planAmount,
        lunchBoxDeposit: splitLegacy.lunchBoxDeposit,
        totalPaid: parsedPaid > 0 ? parsedPaid : splitLegacy.totalPaid,
        paymentMode,
        paymentReference,
        receiptDateIso: n.createdAt ? n.createdAt.slice(0, 10) : undefined,
        pastSubscriptions: continuity.pastSubscriptions,
        pastReceipts: continuity.pastReceipts.filter(
          (pr) => pr.receiptId.toUpperCase() !== receiptId
        ),
      });
      const canonicalSigned = signOfficialReceipt(receiptBuilt);
      void signedArchive;

      let archiveQr: string | undefined;
      try {
        archiveQr = await QRCode.toDataURL(canonicalSigned.verificationUrl, {
          width: 140,
          margin: 1,
          color: { dark: '#0B261A', light: '#FFFFFF' },
        });
      } catch {}

      legacyFromNotifs.push({
        receipt: {
          ...receiptBuilt,
          securityCode: canonicalSigned.securityCode,
          verificationUrl: canonicalSigned.verificationUrl,
        },
        securityCode: canonicalSigned.securityCode,
        verificationUrl: canonicalSigned.verificationUrl,
        qrDataUri: archiveQr,
        issuedAt: n.createdAt || new Date().toISOString(),
        isLedgerSigned: true,
      });
    }

    const combined = [...hydratedLedger, ...legacyFromNotifs].sort(
      (a, b) => new Date(b.issuedAt || 0).getTime() - new Date(a.issuedAt || 0).getTime()
    );

    return NextResponse.json({
      success: true,
      receipts: combined,
      pastSubscriptions: continuity.pastSubscriptions,
      pastReceipts: continuity.pastReceipts,
      count: combined.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to load payment receipts.' },
      { status: 500 }
    );
  }
}
