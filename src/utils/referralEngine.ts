/**
 * Stuvvy "Refer & Eat" Business Rules & Eligibility Engine.
 *
 * Rules enforced consistently across Customer App, Checkout & Admin Panel:
 *  - Every customer's referral code is their Stuvvy ID (`STV-2026-<last4>`).
 *  - Strictly valid ONLY for paid Monthly Plans (Monthly Plan, Protein Bowl Plan, 3+1 Monthly Pass).
 *  - Daily Trial, Weekly Plans & single Meal Cart orders are excluded.
 *  - Friend must complete 30 active delivered service days (excluding paused & cancelled days)
 *    before the referral enters `pending_admin_approval`.
 *  - Admin MUST approve before the ₹200 discount credit unlocks for the referrer's next Monthly order.
 */

import { parseDateFlexible, formatDisplayDate } from './subscriptionUtils';

export const REFERRAL_DISCOUNT_AMOUNT = 200;
export const REFERRAL_REQUIRED_SERVICE_DAYS = 30;

export function normalizeIndianMobile10(mobile?: string): string {
  return String(mobile || '').replace(/\D/g, '').slice(-10);
}

export function getCustomerStuvvyId(mobile?: string): string {
  const digits = normalizeIndianMobile10(mobile);
  const last4 = digits.length >= 4 ? digits.slice(-4) : '0000';
  return `STV-2026-${last4}`;
}

export function normalizeStuvvyIdInput(raw?: string): string {
  const cleaned = String(raw || '').trim().toUpperCase();
  if (!cleaned) return '';
  if (/^\d{4}$/.test(cleaned)) {
    return `STV-2026-${cleaned}`;
  }
  const match = cleaned.match(/^STV[-_ ]?(?:2026[-_ ]?)?(\d{4})$/);
  if (match) {
    return `STV-2026-${match[1]}`;
  }
  return cleaned;
}

export function isMonthlyReferralEligiblePlan(planName?: string): boolean {
  const p = String(planName || '').toLowerCase();
  if (!p) return false;
  if (p.includes('daily') || p.includes('trial') || p.includes('single') || p.includes('weekly') || p.includes('cart')) {
    return false;
  }
  return (
    p.includes('month') ||
    p.includes('stuvvy pro') ||
    p.includes('stuvvypro') ||
    p.includes('protein') ||
    p.includes('3+1') ||
    p.includes('3plus1')
  );
}

export function isPaymentVerifiedForReferral(paymentStatus?: string): boolean {
  const s = String(paymentStatus || '').toUpperCase().trim();
  if (!s) return false;
  if (
    s.includes('PENDING') ||
    s.includes('FAIL') ||
    s.includes('UNPAID') ||
    s.includes('CANCEL') ||
    s.includes('REJECT')
  ) {
    return false;
  }
  return (
    s === 'PAID' ||
    s.includes('PAID') ||
    s.includes('VERIFIED') ||
    s.includes('CONFIRMED') ||
    s.includes('SUCCESS')
  );
}

function toIsoDateIst(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTodayIstDate(): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = Number(parts.find((p) => p.type === 'year')?.value || 2026);
  const m = Number(parts.find((p) => p.type === 'month')?.value || 1);
  const d = Number(parts.find((p) => p.type === 'day')?.value || 1);
  return new Date(y, m - 1, d);
}

export interface ComputeServiceDaysInput {
  startDate?: string | Date;
  planName?: string;
  paymentStatus?: string;
  isCancelled?: boolean;
  pausedIsoDates?: string[];
  fullPausedDaysCount?: number;
  asOfDate?: Date;
}

export interface ComputedReferralProgress {
  eligiblePlan: boolean;
  paymentVerified: boolean;
  isCancelled: boolean;
  completedServiceDays: number;
  requiredServiceDays: number;
  reachedMilestone30: boolean;
  startDateDisplay: string;
}

export function computeFriendCompletedServiceDays(
  input: ComputeServiceDaysInput
): ComputedReferralProgress {
  const eligiblePlan = isMonthlyReferralEligiblePlan(input.planName);
  const paymentVerified = isPaymentVerifiedForReferral(input.paymentStatus);
  const isCancelled = Boolean(input.isCancelled);
  const startDt = parseDateFlexible(input.startDate);
  const asOfDt = input.asOfDate
    ? new Date(input.asOfDate.getFullYear(), input.asOfDate.getMonth(), input.asOfDate.getDate())
    : getTodayIstDate();

  const startDateDisplay = formatDisplayDate(startDt);

  if (!eligiblePlan || !paymentVerified || isCancelled) {
    return {
      eligiblePlan,
      paymentVerified,
      isCancelled,
      completedServiceDays: 0,
      requiredServiceDays: REFERRAL_REQUIRED_SERVICE_DAYS,
      reachedMilestone30: false,
      startDateDisplay,
    };
  }

  const diffMs = asOfDt.getTime() - startDt.getTime();
  if (diffMs < 0) {
    return {
      eligiblePlan,
      paymentVerified,
      isCancelled,
      completedServiceDays: 0,
      requiredServiceDays: REFERRAL_REQUIRED_SERVICE_DAYS,
      reachedMilestone30: false,
      startDateDisplay,
    };
  }

  const elapsedCalendarDays = Math.floor(diffMs / 86_400_000) + 1;
  const startIso = toIsoDateIst(startDt);
  const asOfIso = toIsoDateIst(asOfDt);

  let pausedInWindow = 0;
  if (Array.isArray(input.pausedIsoDates) && input.pausedIsoDates.length > 0) {
    pausedInWindow = input.pausedIsoDates.filter(
      (iso) => iso >= startIso && iso <= asOfIso
    ).length;
  } else if (typeof input.fullPausedDaysCount === 'number' && input.fullPausedDaysCount > 0) {
    pausedInWindow = input.fullPausedDaysCount;
  }

  const completedServiceDays = Math.max(0, elapsedCalendarDays - pausedInWindow);

  return {
    eligiblePlan,
    paymentVerified,
    isCancelled,
    completedServiceDays,
    requiredServiceDays: REFERRAL_REQUIRED_SERVICE_DAYS,
    reachedMilestone30: completedServiceDays >= REFERRAL_REQUIRED_SERVICE_DAYS,
    startDateDisplay,
  };
}

export interface ReferrerCandidate {
  name: string;
  mobileNo: string;
  plan?: string;
}

export interface ResolvedReferrerResult {
  matched: boolean;
  stuvvyId: string;
  referrerName?: string;
  referrerMobile?: string;
  error?: string;
}

export function resolveReferrerByStuvvyId(
  rawCode: string,
  customers: ReferrerCandidate[],
  selfMobile?: string
): ResolvedReferrerResult {
  const normalized = normalizeStuvvyIdInput(rawCode);
  if (!/^STV-2026-\d{4}$/.test(normalized)) {
    return {
      matched: false,
      stuvvyId: normalized,
      error: 'Enter a valid Stuvvy ID (format: STV-2026-XXXX or last 4 digits).',
    };
  }

  const targetLast4 = normalized.slice(-4);
  const cleanSelf = normalizeIndianMobile10(selfMobile);

  const matchingCustomers = customers.filter(
    (c) => normalizeIndianMobile10(c.mobileNo).slice(-4) === targetLast4
  );

  if (matchingCustomers.length === 0) {
    return {
      matched: false,
      stuvvyId: normalized,
      error: `No Stuvvy customer found with ID ${normalized}.`,
    };
  }

  // Filter out self if someone entered their own Stuvvy ID
  if (cleanSelf && cleanSelf.slice(-4) === targetLast4) {
    const nonSelf = matchingCustomers.find(
      (c) => normalizeIndianMobile10(c.mobileNo) !== cleanSelf
    );
    if (!nonSelf) {
      return {
        matched: false,
        stuvvyId: normalized,
        error: 'You cannot refer yourself with your own Stuvvy ID.',
      };
    }
    return {
      matched: true,
      stuvvyId: normalized,
      referrerName: nonSelf.name,
      referrerMobile: normalizeIndianMobile10(nonSelf.mobileNo),
    };
  }

  const picked = matchingCustomers[0];
  return {
    matched: true,
    stuvvyId: normalized,
    referrerName: picked.name,
    referrerMobile: normalizeIndianMobile10(picked.mobileNo),
  };
}

export interface DiscountCalculationResult {
  eligible: boolean;
  discountAmount: number;
  finalPayable: number;
  reason?: string;
}

export function calculateReferralDiscountPayable(params: {
  baseTotal: number;
  planName?: string;
  approvedCreditsCount: number;
  applyCredit: boolean;
}): DiscountCalculationResult {
  const safeTotal = Math.max(0, Math.round(params.baseTotal || 0));
  if (!params.applyCredit) {
    return { eligible: true, discountAmount: 0, finalPayable: safeTotal };
  }
  if (!isMonthlyReferralEligiblePlan(params.planName)) {
    return {
      eligible: false,
      discountAmount: 0,
      finalPayable: safeTotal,
      reason: '₹200 Refer & Eat discount applies strictly to Monthly Plans only.',
    };
  }
  if ((params.approvedCreditsCount || 0) <= 0) {
    return {
      eligible: false,
      discountAmount: 0,
      finalPayable: safeTotal,
      reason: 'No Admin-approved ₹200 referral credit available yet.',
    };
  }

  const discountAmount = Math.min(REFERRAL_DISCOUNT_AMOUNT, safeTotal);
  return {
    eligible: true,
    discountAmount,
    finalPayable: Math.max(0, safeTotal - discountAmount),
  };
}
