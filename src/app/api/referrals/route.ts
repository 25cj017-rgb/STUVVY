import { NextRequest, NextResponse, after } from 'next/server';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { getSavedPauseStore, normalizeMobile } from '@/lib/pauseStorage';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import { getRegistrationStatusStore } from '@/lib/registrationStatusStorage';
import { dispatchAdminNotification } from '@/lib/adminNotificationStorage';
import { dispatchCustomerNotification } from '@/lib/notificationStorage';
import { areCustomerNamesMatching, makeCustomerKey } from '@/utils/customerMatching';
import {
  REFERRAL_DISCOUNT_AMOUNT,
  getCustomerStuvvyId,
  isMonthlyReferralEligiblePlan,
  normalizeIndianMobile10,
  resolveReferrerByStuvvyId,
} from '@/utils/referralEngine';
import {
  ReferralRecord,
  adminReviewReferral,
  attachReferralRecord,
  evaluateReferralLiveProgress,
  getReferralStore,
  redeemApprovedReferralCredit,
  saveReferralStore,
} from '@/lib/referralStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function isAdminAuthorized(req: NextRequest): boolean {
  const headerPin = req.headers.get('x-admin-pin') || '';
  const queryPin = req.nextUrl.searchParams.get('adminCode') || '';
  return headerPin.trim() === '8825' || queryPin.trim() === '8825';
}

async function syncAllReferralsLive(): Promise<ReferralRecord[]> {
  const [store, customerData, pauseStore, cancelStore, regStore] = await Promise.all([
    getReferralStore(),
    fetchCustomersFromSource(),
    getSavedPauseStore(),
    getMergedCancellationStore(),
    getRegistrationStatusStore(),
  ]);

  if (store.records.length === 0) return [];

  const rows = customerData.allSubmissions || customerData.customers || [];
  let anyChanged = false;
  const newlyMatured: ReferralRecord[] = [];

  const syncedRecords = store.records.map((rec) => {
    const cleanFriend = normalizeMobile(rec.friendMobile);
    const matchedRow =
      rows.find(
        (c) =>
          normalizeMobile(c.mobileNo) === cleanFriend &&
          areCustomerNamesMatching(c.name, rec.friendName)
      ) || rows.find((c) => normalizeMobile(c.mobileNo) === cleanFriend);

    const regKey = makeCustomerKey(rec.friendName, cleanFriend);
    const override =
      regStore.records[regKey] ||
      Object.values(regStore.records).find((o) => normalizeMobile(o.customerMobile) === cleanFriend);

    const cancelRec = findActiveCancellationForCustomer(
      cancelStore.records,
      rec.friendName,
      cleanFriend
    );

    const friendPause =
      pauseStore.customers[cleanFriend] ||
      Object.values(pauseStore.customers).find(
        (cp) => normalizeMobile(cp.customerMobile) === cleanFriend
      );
    const pausedIsoDates = (friendPause?.pausedDatesDetails || [])
      .filter((d) => d.isFullDay !== false)
      .map((d) => d.date);

    const evalRes = evaluateReferralLiveProgress(rec, {
      paymentStatus:
        override?.paymentState === 'payment_verified'
          ? 'PAID'
          : matchedRow?.paymentStatus || rec.paymentStatus,
      startDate: override?.startDate || matchedRow?.startDate || rec.startDate,
      planName: override?.planName || matchedRow?.plan || rec.friendPlanName,
      isCancelled:
        Boolean(cancelRec && cancelRec.status === 'cancelled') ||
        override?.subscriptionState === 'rejected',
      pausedIsoDates,
      fullPausedDaysCount: friendPause?.fullPausedDays || 0,
    });

    if (evalRes.changed) {
      anyChanged = true;
    }
    if (evalRes.justReachedMilestone30) {
      newlyMatured.push(evalRes.updated);
    }
    return evalRes.updated;
  });

  if (anyChanged) {
    store.records = syncedRecords;
    await saveReferralStore(store);
  }

  for (const matured of newlyMatured) {
    after(async () => {
      await dispatchAdminNotification({
        category: 'subscription',
        priority: 'high',
        createdBy: 'system',
        title: `Refer & Eat 30 Days Reached: ${matured.referrerName} (${matured.referrerStuvvyId})`,
        message: `Referred friend ${matured.friendName} (+91 ${matured.friendMobile}) completed ${matured.completedServiceDays}/30 paid Monthly days. Review & Approve ₹${matured.discountAmount} referral credit.`,
        dedupeKey: `ref-30d-${matured.id}`,
        metadata: {
          customerName: matured.referrerName,
          customerMobile: matured.referrerMobile,
          planName: matured.friendPlanName,
          amount: matured.discountAmount,
          targetScreen: 'referrals',
        },
      }).catch(() => {});
    });
  }

  return syncedRecords;
}

export async function GET(req: NextRequest) {
  try {
    const adminMode = isAdminAuthorized(req);
    const mobileParam = normalizeIndianMobile10(req.nextUrl.searchParams.get('mobile') || '');

    const records = await syncAllReferralsLive();

    if (adminMode) {
      const pendingApproval = records.filter((r) => r.status === 'pending_admin_approval').length;
      const tracking = records.filter((r) => r.status === 'tracking_30_days').length;
      const approved = records.filter((r) => r.status === 'approved_available').length;
      const redeemed = records.filter((r) => r.status === 'redeemed').length;

      return NextResponse.json({
        success: true,
        records,
        stats: {
          total: records.length,
          tracking,
          pendingApproval,
          approved,
          redeemed,
          totalDiscountAwarded: redeemed * REFERRAL_DISCOUNT_AMOUNT,
        },
      });
    }

    if (!mobileParam) {
      return NextResponse.json(
        { success: false, error: 'Customer mobile number required.' },
        { status: 400 }
      );
    }

    const myStuvvyId = getCustomerStuvvyId(mobileParam);
    const myReferrals = records.filter(
      (r) =>
        normalizeIndianMobile10(r.referrerMobile) === mobileParam ||
        (r.referrerStuvvyId === myStuvvyId && !r.referrerMobile)
    );

    const approvedCreditsCount = myReferrals.filter(
      (r) => r.status === 'approved_available'
    ).length;
    const redeemedCount = myReferrals.filter((r) => r.status === 'redeemed').length;

    return NextResponse.json({
      success: true,
      myStuvvyId,
      approvedCreditsCount,
      availableDiscountAmount: approvedCreditsCount > 0 ? REFERRAL_DISCOUNT_AMOUNT : 0,
      totalSaved: redeemedCount * REFERRAL_DISCOUNT_AMOUNT,
      referrals: myReferrals,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to load referral data.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || '').trim();

    if (action === 'validate_code') {
      const code = String(body?.referralCode || '').trim();
      const selfMobile = normalizeIndianMobile10(body?.selfMobile);
      const planName = String(body?.planName || '').trim();

      if (planName && !isMonthlyReferralEligiblePlan(planName)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Refer & Eat codes apply strictly to Monthly Plans only (Daily & Weekly plans excluded).',
          },
          { status: 422 }
        );
      }

      const { customers } = await fetchCustomersFromSource();
      const resolved = resolveReferrerByStuvvyId(code, customers, selfMobile);
      if (!resolved.matched) {
        return NextResponse.json(
          { success: false, error: resolved.error || 'Invalid Referrer Stuvvy ID.' },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        stuvvyId: resolved.stuvvyId,
        referrerName: resolved.referrerName,
        referrerMobile: resolved.referrerMobile,
        message: `Verified Referrer: ${resolved.referrerName} (${resolved.stuvvyId}). When you complete 30 Monthly meal days, they unlock ₹200 off after Admin approval!`,
      });
    }

    if (action === 'attach_referral') {
      const code = String(body?.referralCode || '').trim();
      const friendName = String(body?.friendName || '').trim();
      const friendMobile = normalizeIndianMobile10(body?.friendMobile);
      const friendPlanName = String(body?.friendPlanName || '').trim();
      const startDate = String(body?.startDate || '').trim();
      const paymentStatus = String(body?.paymentStatus || 'PENDING').trim();

      if (!isMonthlyReferralEligiblePlan(friendPlanName)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Refer & Eat applies strictly to Monthly Plans only.',
          },
          { status: 422 }
        );
      }

      const { customers } = await fetchCustomersFromSource();
      const resolved = resolveReferrerByStuvvyId(code, customers, friendMobile);
      if (!resolved.matched || !resolved.referrerName || !resolved.referrerMobile) {
        return NextResponse.json(
          { success: false, error: resolved.error || 'Invalid Referrer Stuvvy ID.' },
          { status: 404 }
        );
      }

      const res = await attachReferralRecord({
        referrerStuvvyId: resolved.stuvvyId,
        referrerName: resolved.referrerName,
        referrerMobile: resolved.referrerMobile,
        friendName,
        friendMobile,
        friendPlanName,
        startDate,
        paymentStatus,
      });

      if (!res.ok || !res.record) {
        return NextResponse.json(
          { success: false, error: res.error || 'Could not link referral.' },
          { status: 400 }
        );
      }

      after(async () => {
        await dispatchAdminNotification({
          category: 'subscription',
          priority: 'normal',
          createdBy: 'customer',
          title: `New Refer & Eat Link: ${friendName} referred by ${resolved.referrerName}`,
          message: `${friendName} (+91 ${friendMobile}) used Stuvvy ID ${resolved.stuvvyId} on ${friendPlanName}. Tracking 30 active days before ₹200 approval.`,
          dedupeKey: `ref-new-${res.record!.id}`,
          metadata: {
            customerName: resolved.referrerName,
            customerMobile: resolved.referrerMobile,
            planName: friendPlanName,
            targetScreen: 'loyalty',
          },
        }).catch(() => {});
      });

      return NextResponse.json({ success: true, record: res.record });
    }

    if (action === 'redeem_credit') {
      const customerMobile = normalizeIndianMobile10(body?.customerMobile);
      const orderId = String(body?.orderId || '').trim();
      const planName = String(body?.planName || '').trim();

      const res = await redeemApprovedReferralCredit({
        customerMobile,
        orderId,
        planName,
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: res.error || 'Could not redeem ₹200 referral credit.' },
          { status: 422 }
        );
      }

      return NextResponse.json({ success: true, record: res.redeemedRecord });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Referral request failed.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const referralId = String(body?.referralId || '').trim();
    const decision = body?.decision === 'approve' ? 'approve' : body?.decision === 'reject' ? 'reject' : null;
    const reason = String(body?.reason || '').trim();
    const adminName = String(body?.adminName || 'Stuvvy Admin').trim();

    if (!referralId || !decision) {
      return NextResponse.json(
        { success: false, error: 'referralId and decision (approve/reject) are required.' },
        { status: 400 }
      );
    }

    const res = await adminReviewReferral({
      referralId,
      decision,
      adminName,
      reason,
    });

    if (!res.ok || !res.record) {
      return NextResponse.json(
        { success: false, error: res.error || 'Could not review referral.' },
        { status: 400 }
      );
    }

    const rec = res.record;

    after(async () => {
      if (decision === 'approve') {
        await dispatchCustomerNotification({
          customerName: rec.referrerName,
          customerMobile: rec.referrerMobile,
          category: 'loyalty',
          title: `₹200 Refer & Eat Discount Unlocked!`,
          message: `Great news! ${rec.friendName} completed 30 Monthly meal days and Admin approved your ₹200 discount credit for your next Monthly order.`,
          actionUrl: '/#referrals',
          createdBy: 'admin',
        }).catch(() => {});
      }
    });

    return NextResponse.json({
      success: true,
      record: rec,
      message:
        decision === 'approve'
          ? `Approved ₹200 Refer & Eat credit for ${rec.referrerName} (${rec.referrerStuvvyId}).`
          : `Rejected referral ${rec.id}.`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update referral.' },
      { status: 500 }
    );
  }
}
