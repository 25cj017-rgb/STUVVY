import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { getSessionFromRequest, normalizeIndianMobile } from '@/lib/authSession';
import {
  getCustomerReceiptsByMobile,
  getReceiptLedgerStore,
  signOfficialReceipt,
} from '@/lib/paymentReceiptStorage';
import { getNotificationsForCustomer } from '@/lib/notificationStorage';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import {
  resolveReceiptLifecycleStatus,
  resolveSubscriberContinuityHistory,
} from '@/lib/paymentReceiptHistory';
import { getSavedCancellationStore } from '@/lib/cancellationStorage';
import { syncPaidSheetReceiptsIfNeeded } from '@/lib/autoSheetReceiptSync';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import { parseDateFlexible } from '@/utils/subscriptionUtils';
import {
  buildPaymentReceiptData,
  deduplicatePastSubscriptions,
  findMatchingSentReceiptForCustomer,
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

    await syncPaidSheetReceiptsIfNeeded({ targetMobile: cleanMobile, force: true }).catch(() => 0);

    const [ledgerRecords, notifRecords, customerData, cancelStore, fullLedgerStore] = await Promise.all([
      getCustomerReceiptsByMobile(cleanMobile, nameParam),
      getNotificationsForCustomer(cleanMobile, nameParam),
      fetchCustomersFromSource().catch(() => ({ customers: [] as any[] })),
      getSavedCancellationStore().catch(() => ({ records: {}, events: [] })),
      getReceiptLedgerStore(true).catch(() => ({ receipts: {} as Record<string, any> })),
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
    for (const entry of Object.values(fullLedgerStore.receipts || {})) {
      if (entry?.revoked && entry?.receiptId) {
        seenIds.add(String(entry.receiptId).trim().toUpperCase());
      }
    }

    const cycleStartByReceiptId = new Map<string, number>();
    const ledgerByReceiptId = new Map<string, (typeof ledgerRecords)[number]['receipt']>();
    for (const rec of ledgerRecords) {
      const rid = rec.receipt.receiptId.toUpperCase();
      ledgerByReceiptId.set(rid, rec.receipt);
      const startPart =
        rec.receipt.startDateDisplay ||
        (rec.receipt.validityDisplay || '').split(/\s+to\s+/i)[0] ||
        rec.receipt.receiptDateDisplay;
      cycleStartByReceiptId.set(rid, parseDateFlexible(startPart).getTime());
    }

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

        const currRid = item.receipt.receiptId.toUpperCase();
        const currValNorm = (item.receipt.validityDisplay || '').toLowerCase().replace(/\s+/g, ' ').trim();
        const currStartStr =
          item.receipt.startDateDisplay ||
          (item.receipt.validityDisplay || '').split(/\s+to\s+/i)[0] ||
          item.receipt.receiptDateDisplay;
        const currStartMs = parseDateFlexible(currStartStr).getTime();

        // Only attach PRIOR receipts strictly earlier than this receipt's cycle and not matching this cycle
        const pastRecs = continuity.pastReceipts.filter((pr) => {
          const prId = pr.receiptId.toUpperCase();
          if (prId === currRid) return false;
          const prLedger = ledgerByReceiptId.get(prId);
          if (
            findMatchingSentReceiptForCustomer({
              mobile: cleanMobile,
              customerName: item.receipt.customerName || nameParam || '',
              planName: pr.planName,
              startDate:
                prLedger?.startDateDisplay ||
                (prLedger?.validityDisplay || '').split(/\s+to\s+/i)[0] ||
                pr.receiptDateDisplay,
              totalPaid: pr.totalPaid,
              issuedReceipts: [item.receipt],
            }).matchedReceipt
          ) {
            return false;
          }
          const prStartMs = cycleStartByReceiptId.get(prId);
          if (
            Number.isFinite(currStartMs) &&
            typeof prStartMs === 'number' &&
            Number.isFinite(prStartMs) &&
            prStartMs >= currStartMs
          ) {
            return false;
          }
          return true;
        });

        const pastSubs = deduplicatePastSubscriptions(continuity.pastSubscriptions).filter((ps) => {
          if (ps.pastReceiptId && ps.pastReceiptId.toUpperCase() === currRid) return false;
          const psValNorm = (ps.validityDisplay || '').toLowerCase().replace(/\s+/g, ' ').trim();
          if (currValNorm && psValNorm && psValNorm === currValNorm) return false;
          const psStartPart = (ps.validityDisplay || '').split(/\s+to\s+/i)[0]?.trim();
          if (psStartPart && Number.isFinite(currStartMs)) {
            const psStartMs = parseDateFlexible(psStartPart).getTime();
            if (Number.isFinite(psStartMs) && psStartMs >= currStartMs) return false;
          }
          return true;
        });

        const hasPriorDeposit = Boolean(continuity.priorDeposit && continuity.priorDeposit.amount > 0);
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
                hasPriorDepositPaid: hasPriorDeposit,
              })
            : null;

        const effectiveBoxDep = ledgerSplit ? ledgerSplit.lunchBoxDeposit : item.receipt.lunchBoxDeposit;
        const carryPriorDeposit =
          effectiveBoxDep === 0 &&
          hasPriorDeposit &&
          continuity.priorDeposit?.receiptId?.toUpperCase() !== item.receipt.receiptId.toUpperCase();

        const ledgerLifecycle = resolveReceiptLifecycleStatus({
          mobile: cleanMobile,
          customerName: item.receipt.customerName || nameParam || matchedCust?.name || '',
          planName: item.receipt.planName,
          validityDisplay: item.receipt.validityDisplay,
          storedStatus: item.receipt.subscriptionStatus,
          storedRefundedAmount: item.receipt.refundedAmount,
          storedTransferredFromName: item.receipt.transferredFromName,
          storedTransferredFromMobile: item.receipt.transferredFromMobile,
          storedTransferredAt: item.receipt.transferredAt,
          cancellationRecords: cancelStore.records || {},
          customers: customerData.customers || [],
        });

        return {
          ...item,
          receipt: {
            ...item.receipt,
            planAmount: ledgerSplit ? ledgerSplit.planAmount : item.receipt.planAmount,
            lunchBoxDeposit: effectiveBoxDep,
            ...(item.receipt.priorDepositAmount
              ? {}
              : carryPriorDeposit && continuity.priorDeposit
                ? {
                    priorDepositAmount: continuity.priorDeposit.amount,
                    priorDepositPaidDate: continuity.priorDeposit.paidDateDisplay,
                    priorDepositReceiptId: continuity.priorDeposit.receiptId,
                    isDepositCarriedForward: true,
                  }
                : {}),
            subscriptionStatus: ledgerLifecycle.subscriptionStatus,
            refundedAmount: ledgerLifecycle.refundedAmount,
            statusLabel: ledgerLifecycle.statusLabel,
            transferredFromName: ledgerLifecycle.transferredFromName,
            transferredFromMobile: ledgerLifecycle.transferredFromMobile,
            transferredAt: ledgerLifecycle.transferredAt,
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

      const forMatch = (n.message || '').match(/for\s+(.+?)\s*\(([^)]+)\)(?:\s+via\s+([^(]+)\((?:Ref:\s*)?([^)]+)\))?/i);
      const planName = (forMatch?.[1] || matchedCust?.plan || 'Meal Subscription').trim();
      const validityRaw = (forMatch?.[2] || '').trim();
      const [startStr, endStr] = validityRaw.split(/\s+to\s+/i).map((s: string) => s.trim());
      const paymentMode = (forMatch?.[3] || 'UPI').trim();
      const paymentReference = (forMatch?.[4] || 'Verified Payment').trim();

      if (
        findMatchingSentReceiptForCustomer({
          mobile: cleanMobile,
          customerName: n.customerName || matchedCust?.name || nameParam || '',
          planName,
          startDate: startStr || undefined,
          totalPaid: parsedPaid,
          issuedReceipts: hydratedLedger.map((hl) => hl.receipt),
        }).matchedReceipt
      ) {
        continue;
      }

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

      // Re-run signOfficialReceipt directly on the formatted built receipt so receiptDateDisplay matches /api/verify-receipt identically
      const cleanArchiveSubs = continuity.pastSubscriptions.map((ps) => ({
        ...ps,
        pastReceiptId:
          ps.pastReceiptId && ps.pastReceiptId.toUpperCase() === receiptId
            ? undefined
            : ps.pastReceiptId,
      }));
      const archiveLifecycle = resolveReceiptLifecycleStatus({
        mobile: cleanMobile,
        customerName: n.customerName || matchedCust?.name || nameParam || '',
        planName,
        validityDisplay: validityRaw || undefined,
        cancellationRecords: cancelStore.records || {},
        customers: customerData.customers || [],
      });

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
        subscriptionStatus: archiveLifecycle.subscriptionStatus,
        refundedAmount: archiveLifecycle.refundedAmount,
        transferredFromName: archiveLifecycle.transferredFromName,
        transferredFromMobile: archiveLifecycle.transferredFromMobile,
        transferredAt: archiveLifecycle.transferredAt,
        pastSubscriptions: cleanArchiveSubs,
        pastReceipts: continuity.pastReceipts.filter(
          (pr) => pr.receiptId.toUpperCase() !== receiptId
        ),
      });
      const canonicalSigned = signOfficialReceipt(receiptBuilt);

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
      priorDeposit: continuity.priorDeposit,
      count: combined.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to load payment receipts.' },
      { status: 500 }
    );
  }
}
