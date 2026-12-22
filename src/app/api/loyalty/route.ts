import { NextRequest, NextResponse } from 'next/server';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import {
  getMergedCancellationStore,
  findActiveCancellationForCustomer,
} from '@/lib/cancellationStorage';
import { evaluateCustomerLoyaltyStreak } from '@/lib/loyaltyEngine';
import {
  getLoyaltyStore,
  normalizeLoyaltyMobile,
  persistLoyaltyStore,
  LoyaltyRewardClaim,
} from '@/lib/loyaltyStorage';
import { dispatchCustomerNotification } from '@/lib/notificationStorage';
import { dispatchAdminNotification } from '@/lib/adminNotificationStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function formatIsoDateOnly(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function GET(req: NextRequest) {
  try {
    const mobileParam = req.nextUrl.searchParams.get('mobile') || '';
    const cleanMobile = normalizeLoyaltyMobile(mobileParam);
    const adminCode = (req.nextUrl.searchParams.get('adminCode') || '').trim();

    const [{ customers }, store, cancelStore] = await Promise.all([
      fetchCustomersFromSource(),
      getLoyaltyStore(),
      getMergedCancellationStore(),
    ]);

    if (cleanMobile) {
      const cust = customers.find((c) => normalizeLoyaltyMobile(c.mobileNo) === cleanMobile);
      const cancelRec = cust
        ? findActiveCancellationForCustomer(cancelStore.records, cust.name, cust.mobileNo)
        : null;
      const isCancelled = cancelRec?.status === 'cancelled';

      const ledger = store.byMobile[cleanMobile] || {
        customerMobile: cleanMobile,
        manualStarDelta: 0,
        claims: [],
        updatedAt: store.updatedAt,
      };

      const evalRes = evaluateCustomerLoyaltyStreak({
        currentPlan: cust?.plan || '',
        subscriptionHistory: cust?.subscriptionHistory || [],
        isAccountCancelled: isCancelled,
        manualStarDelta: ledger.manualStarDelta || 0,
      });

      const auditEntries = store.auditLog.filter((a) => a.customerMobile === cleanMobile);

      return NextResponse.json({
        success: true,
        mobile: cleanMobile,
        loyalty: evalRes,
        claims: ledger.claims || [],
        auditLog: auditEntries,
      });
    }

    if (adminCode !== '8825') {
      return NextResponse.json({ success: false, error: 'Unauthorized or missing mobile parameter' }, { status: 403 });
    }

    const directory = customers.map((cust) => {
        const mob = normalizeLoyaltyMobile(cust.mobileNo);
        const cancelRec = findActiveCancellationForCustomer(cancelStore.records, cust.name, cust.mobileNo);
        const isCancelled = cancelRec?.status === 'cancelled';
        const ledger = store.byMobile[mob] || {
          customerMobile: mob,
          manualStarDelta: 0,
          claims: [],
          updatedAt: store.updatedAt,
        };
        const evalRes = evaluateCustomerLoyaltyStreak({
          currentPlan: cust.plan || '',
          subscriptionHistory: cust.subscriptionHistory || [],
          isAccountCancelled: isCancelled,
          manualStarDelta: ledger.manualStarDelta || 0,
        });
        return {
          name: cust.name,
          mobile: mob,
          plan: cust.plan || 'Subscription',
          paymentStatus: cust.paymentStatus || 'PAID',
          startDate: cust.startDate || '',
          loyalty: evalRes,
          claims: ledger.claims || [],
        };
      });

    return NextResponse.json({
      success: true,
      directory,
      auditLog: store.auditLog,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to compute loyalty status' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body || {};

    if (action === 'claim_reward') {
      const mobile = normalizeLoyaltyMobile(body.mobile);
      if (!mobile) {
        return NextResponse.json({ success: false, error: 'Valid mobile number required' }, { status: 400 });
      }

      const [{ customers }, store, cancelStore] = await Promise.all([
        fetchCustomersFromSource(),
        getLoyaltyStore(),
        getMergedCancellationStore(),
      ]);

      const cust = customers.find((c) => normalizeLoyaltyMobile(c.mobileNo) === mobile);
      if (!cust) {
        return NextResponse.json({ success: false, error: 'Subscriber record not found' }, { status: 404 });
      }

      const cancelRec = findActiveCancellationForCustomer(cancelStore.records, cust.name, cust.mobileNo);
      const isCancelled = cancelRec?.status === 'cancelled';

      const existingLedger = store.byMobile[mobile] || {
        customerMobile: mobile,
        manualStarDelta: 0,
        claims: [],
        updatedAt: new Date().toISOString(),
      };

      const evalRes = evaluateCustomerLoyaltyStreak({
        currentPlan: cust.plan || '',
        subscriptionHistory: cust.subscriptionHistory || [],
        isAccountCancelled: isCancelled,
        manualStarDelta: existingLedger.manualStarDelta || 0,
      });

      if (!evalRes.currentPlanIsMonthly) {
        return NextResponse.json(
          { success: false, error: 'Weekly and Daily plan subscribers cannot claim monthly loyalty rewards.' },
          { status: 400 }
        );
      }

      if (!evalRes.isEligibleForFourthMonthReward || !evalRes.activeMilestoneUnlocked) {
        return NextResponse.json(
          {
            success: false,
            error: 'Complete 3 consecutive paid Monthly subscriptions to unlock the 4th-month Free Meal Pass.',
          },
          { status: 400 }
        );
      }

      const milestone = evalRes.activeMilestoneUnlocked;
      const duplicateClaim = (existingLedger.claims || []).find(
        (cl) => cl.milestoneNumber === milestone && cl.status !== 'expired'
      );

      if (duplicateClaim) {
        return NextResponse.json(
          {
            success: false,
            error: `Reward for Milestone #${milestone} has already been claimed (${duplicateClaim.claimId}). Duplicate claims are not permitted.`,
          },
          { status: 409 }
        );
      }

      const now = new Date();
      const validUntilDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      const claim: LoyaltyRewardClaim = {
        claimId: `FMP-${Date.now().toString(36).toUpperCase()}-${mobile.slice(-4)}`,
        customerMobile: mobile,
        customerName: cust.name,
        milestoneNumber: milestone,
        earnedStarsAtClaim: evalRes.totalStarsEarned,
        status: 'claimed',
        claimedAt: now.toISOString(),
        validFrom: formatIsoDateOnly(now),
        validUntil: formatIsoDateOnly(validUntilDate),
      };

      existingLedger.claims = [claim, ...(existingLedger.claims || [])];
      existingLedger.updatedAt = now.toISOString();
      store.byMobile[mobile] = existingLedger;
      store.auditLog.unshift({
        id: `AUD-${Date.now().toString(36).toUpperCase()}`,
        customerMobile: mobile,
        customerName: cust.name,
        action: 'reward_claimed',
        reason: `Customer claimed 4th-Month Free Meal Pass (Milestone #${milestone})`,
        previousValue: 'Eligible (Unclaimed)',
        newValue: `Claimed (${claim.claimId})`,
        timestamp: now.toISOString(),
      });

      const savedRes = await persistLoyaltyStore(store);
      if (!savedRes.saved) {
        return NextResponse.json({ success: false, error: 'Failed to persist reward claim' }, { status: 500 });
      }

      await Promise.allSettled([
        dispatchCustomerNotification({
          customerMobile: mobile,
          customerName: cust.name,
          category: 'loyalty',
          title: '⭐ 4th-Month Free Meal Pass Claimed!',
          message: `Your Milestone #${milestone} Free Meal Pass (${claim.claimId}) is active till ${claim.validUntil}. View it on your Digital Stuvvy Card.`,
          actionUrl: '/#stuvvy-cards',
          createdBy: 'system',
        }),
        dispatchAdminNotification({
          category: 'customer_activity',
          priority: 'high',
          createdBy: 'customer',
          title: `Free Meal Pass Claimed — ${cust.name}`,
          message: `${cust.name} (+91 ${mobile}) claimed 4th-Month Free Meal Pass (${claim.claimId}, Milestone #${milestone}) valid till ${claim.validUntil}.`,
          dedupeKey: `loyalty-${claim.claimId}`,
          metadata: {
            customerName: cust.name,
            customerMobile: mobile,
            targetScreen: 'loyalty',
          },
        }),
      ]);

      return NextResponse.json({
        success: true,
        claim,
        claims: existingLedger.claims,
        loyalty: evalRes,
      });
    }

    // ADMIN ACTIONS
    if (String(body.adminCode || '').trim() !== '8825') {
      return NextResponse.json({ success: false, error: 'Unauthorized: invalid admin code' }, { status: 403 });
    }

    const mobile = normalizeLoyaltyMobile(body.mobile);
    const adminName = String(body.adminName || 'Stuvvy Admin').trim();
    const store = await getLoyaltyStore();
    const nowIso = new Date().toISOString();

    if (action === 'verify_claim' || action === 'redeem_claim') {
      const claimId = String(body.claimId || '').trim();
      const ledger = store.byMobile[mobile];
      if (!ledger) {
        return NextResponse.json({ success: false, error: 'Customer loyalty ledger not found' }, { status: 404 });
      }
      const targetClaim = ledger.claims.find((c) => c.claimId === claimId);
      if (!targetClaim) {
        return NextResponse.json({ success: false, error: 'Claim record not found' }, { status: 404 });
      }

      const prevStatus = targetClaim.status;
      if (action === 'verify_claim') {
        targetClaim.verifiedByAdmin = adminName;
        targetClaim.verifiedAt = nowIso;
      } else {
        targetClaim.status = 'redeemed';
        targetClaim.verifiedByAdmin = targetClaim.verifiedByAdmin || adminName;
        targetClaim.verifiedAt = targetClaim.verifiedAt || nowIso;
        targetClaim.redeemedAt = nowIso;
      }

      store.auditLog.unshift({
        id: `AUD-${Date.now().toString(36).toUpperCase()}`,
        customerMobile: mobile,
        customerName: targetClaim.customerName,
        action: action === 'verify_claim' ? 'admin_verified' : 'admin_redeemed',
        adminName,
        reason: String(body.reason || (action === 'verify_claim' ? 'Admin verified Free Meal Pass claim' : 'Admin marked Free Meal Pass redeemed')),
        previousValue: `${prevStatus}${targetClaim.verifiedByAdmin ? '' : ' (Unverified)'}`,
        newValue: `${targetClaim.status} (Verified by ${adminName})`,
        timestamp: nowIso,
      });

      await persistLoyaltyStore(store);
      return NextResponse.json({ success: true, claims: ledger.claims, auditLog: store.auditLog });
    }

    if (action === 'manual_adjust_stars') {
      const delta = Number(body.delta || 0);
      const reason = String(body.reason || '').trim();
      const customerName = String(body.customerName || mobile).trim();
      if (!reason || reason.length < 5) {
        return NextResponse.json(
          { success: false, error: 'An explicit audit reason (at least 5 characters) is required for manual adjustments.' },
          { status: 400 }
        );
      }

      const existing = store.byMobile[mobile] || {
        customerMobile: mobile,
        manualStarDelta: 0,
        claims: [],
        updatedAt: nowIso,
      };
      const prevDelta = existing.manualStarDelta || 0;
      const nextDelta = prevDelta + delta;
      existing.manualStarDelta = nextDelta;
      existing.updatedAt = nowIso;
      store.byMobile[mobile] = existing;

      store.auditLog.unshift({
        id: `AUD-${Date.now().toString(36).toUpperCase()}`,
        customerMobile: mobile,
        customerName,
        action: 'admin_manual_adjustment',
        adminName,
        reason,
        previousValue: `Manual Delta: ${prevDelta}`,
        newValue: `Manual Delta: ${nextDelta}`,
        timestamp: nowIso,
      });

      await persistLoyaltyStore(store);
      return NextResponse.json({ success: true, manualStarDelta: nextDelta, auditLog: store.auditLog });
    }

    return NextResponse.json({ success: false, error: 'Unsupported loyalty action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to process loyalty operation' },
      { status: 500 }
    );
  }
}
