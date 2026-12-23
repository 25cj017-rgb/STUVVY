import { parseDateFlexible, formatDisplayDate, getPlanDurationDays } from '../utils/subscriptionUtils';
import { isCancelledOrderStatus } from '../utils/cancellationUtils';

export interface LoyaltySubscriptionInput {
  plan?: string;
  startDate?: string;
  endDate?: string;
  purchaseDate?: string;
  paymentStatus?: string;
  paymentAmount?: string | number;
  orderStatus?: string;
  subscriberType?: string;
  isLatest?: boolean;
}

export interface EvaluatedPeriodRecord {
  periodKey: string;
  planName: string;
  isMonthly: boolean;
  isPaid: boolean;
  isExcludedCancelledOrRefunded: boolean;
  qualifiesForStar: boolean;
  starsAwarded: number;
  startDateStr: string;
  endDateStr: string;
  exclusionReason?: string;
}

export interface LoyaltyCalculationResult {
  totalStarsEarned: number; // Strictly 0..12 based on active consecutive monthly streak
  consecutiveMonthlyPeriods: number;
  currentPlanIsMonthly: boolean;
  currentPlanName: string;
  isCurrentCancelled: boolean;
  isEligibleForFourthMonthReward: boolean;
  activeMilestoneUnlocked: 4 | 8 | 12 | null;
  starsNeededForNextReward: number;
  lostEligibilityReason: string | null;
  evaluatedPeriods: EvaluatedPeriodRecord[];
  latestPeriodEndDate: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function toMidnight(dateInput: Date | string): Date {
  const d = typeof dateInput === 'string' ? parseDateFlexible(dateInput) : new Date(dateInput);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

/**
 * Strictly determines whether a plan label is a Monthly subscription.
 * Weekly plans, Daily plans, Trial plans, and Cart items NEVER qualify.
 */
export function isQualifyingMonthlyPlanName(planName?: string): boolean {
  const lower = (planName || '').toLowerCase();
  if (!lower) return false;
  if (lower.includes('weekly') || lower.includes('week')) return false;
  if (lower.includes('daily') || lower.includes('day') || lower.includes('cart') || lower.includes('single')) return false;
  return lower.includes('month') || lower.includes('3+1') || lower.includes('3plus1') || lower.includes('protein') || lower.includes('bowl');
}

/**
 * Strictly checks whether a subscription period represents a verified successful payment
 * and is NOT failed, unpaid, pending, refunded, or cancelled.
 */
export function isPaidAndValidSubscription(entry: LoyaltySubscriptionInput): {
  isPaid: boolean;
  isCancelledOrRefunded: boolean;
  reason?: string;
} {
  const payStr = String(entry.paymentStatus || '').toLowerCase().trim();
  const orderStr = String(entry.orderStatus || '').toLowerCase().trim();

  if (isCancelledOrderStatus(orderStr) || orderStr.includes('refund')) {
    return {
      isPaid: false,
      isCancelledOrRefunded: true,
      reason: 'Subscription cancelled or refunded',
    };
  }

  if (
    payStr.includes('unpaid') ||
    payStr.includes('fail') ||
    payStr.includes('pending') ||
    payStr.includes('declin') ||
    payStr.includes('refund') ||
    payStr.includes('cancel')
  ) {
    return {
      isPaid: false,
      isCancelledOrRefunded: payStr.includes('refund') || payStr.includes('cancel'),
      reason: `Payment status not verified (${entry.paymentStatus || 'Unpaid'})`,
    };
  }

  const numericAmt = parseInt(String(entry.paymentAmount || '0').replace(/\D/g, ''), 10) || 0;
  const hasExplicitPaid = payStr.includes('paid') || payStr.includes('success') || payStr.includes('verified');

  if (!hasExplicitPaid && numericAmt <= 0) {
    return {
      isPaid: false,
      isCancelledOrRefunded: false,
      reason: 'No verified payment recorded',
    };
  }

  return { isPaid: true, isCancelledOrRefunded: false };
}

/**
 * Evaluates a customer's complete historical and active subscriptions cleanly across
 * all past and future months/years.
 */
export function evaluateCustomerLoyaltyStreak(params: {
  currentPlan?: string;
  subscriptionHistory?: LoyaltySubscriptionInput[];
  isAccountCancelled?: boolean;
  manualStarDelta?: number;
}): LoyaltyCalculationResult {
  const { currentPlan = '', subscriptionHistory = [], isAccountCancelled = false, manualStarDelta = 0 } = params;

  const rawEntries = Array.isArray(subscriptionHistory) ? [...subscriptionHistory] : [];
  const normalizedEntries = rawEntries
    .filter((e) => e && e.plan && e.plan.trim() !== '')
    .map((e, idx) => {
      const start = toMidnight(e.startDate || e.purchaseDate || new Date());
      const planLower = (e.plan || '').toLowerCase();
      const is3Plus1 = planLower.includes('3+1') || planLower.includes('3plus1');
      const duration = is3Plus1 ? 90 : getPlanDurationDays(e.plan || 'Monthly');
      const end = e.endDate
        ? toMidnight(e.endDate)
        : new Date(start.getTime() + (duration - 1) * DAY_MS);

      return {
        ...e,
        startObj: start,
        endObj: end,
        startDateStr: formatDisplayDate(start),
        endDateStr: formatDisplayDate(end),
        is3Plus1,
        orderIndex: idx,
      };
    });

  // Sort chronologically by startDate (then orderIndex for stability)
  normalizedEntries.sort((a, b) => {
    const diff = a.startObj.getTime() - b.startObj.getTime();
    return diff !== 0 ? diff : a.orderIndex - b.orderIndex;
  });

  // Deduplicate identical/overlapping notifications for the same plan window
  const seenPeriodKeys = new Set<string>();
  const evaluatedPeriods: EvaluatedPeriodRecord[] = [];

  let consecutiveCount = 0;
  let lastQualifyingEnd: Date | null = null;
  let lastQualifyingStart: Date | null = null;
  let lostEligibilityReason: string | null = null;
  let latestPeriodEndDate: string | null = null;

  for (const entry of normalizedEntries) {
    const isMonthly = isQualifyingMonthlyPlanName(entry.plan);
    const { isPaid, isCancelledOrRefunded, reason: payReason } = isPaidAndValidSubscription(entry);
    const periodKey = `${entry.plan?.toLowerCase().trim()}|${entry.startDateStr}|${entry.endDateStr}`;

    if (seenPeriodKeys.has(periodKey)) {
      continue;
    }
    seenPeriodKeys.add(periodKey);

    if (isAccountCancelled && entry.isLatest) {
      consecutiveCount = 0;
      lastQualifyingEnd = null;
      lastQualifyingStart = null;
      lostEligibilityReason = 'Current subscription is cancelled.';
      evaluatedPeriods.push({
        periodKey,
        planName: entry.plan || 'Subscription',
        isMonthly,
        isPaid: false,
        isExcludedCancelledOrRefunded: true,
        qualifiesForStar: false,
        starsAwarded: 0,
        startDateStr: entry.startDateStr,
        endDateStr: entry.endDateStr,
        exclusionReason: 'Subscription cancelled',
      });
      continue;
    }

    if (!isMonthly) {
      // Weekly or Daily plan breaks any active consecutive monthly streak (Scenarios C & D)
      if (consecutiveCount > 0) {
        lostEligibilityReason = `Consecutive monthly streak reset due to non-monthly plan (${entry.plan}).`;
      }
      consecutiveCount = 0;
      lastQualifyingEnd = null;
      lastQualifyingStart = null;
      evaluatedPeriods.push({
        periodKey,
        planName: entry.plan || 'Plan',
        isMonthly: false,
        isPaid,
        isExcludedCancelledOrRefunded: isCancelledOrRefunded,
        qualifiesForStar: false,
        starsAwarded: 0,
        startDateStr: entry.startDateStr,
        endDateStr: entry.endDateStr,
        exclusionReason: 'Only Monthly plans earn loyalty stars (Weekly/Daily excluded)',
      });
      continue;
    }

    if (!isPaid || isCancelledOrRefunded) {
      if (consecutiveCount > 0) {
        lostEligibilityReason = payReason || 'Streak interrupted due to unpaid/cancelled/refunded monthly period.';
      }
      consecutiveCount = 0;
      lastQualifyingEnd = null;
      lastQualifyingStart = null;
      evaluatedPeriods.push({
        periodKey,
        planName: entry.plan || 'Monthly',
        isMonthly: true,
        isPaid: false,
        isExcludedCancelledOrRefunded: isCancelledOrRefunded,
        qualifiesForStar: false,
        starsAwarded: 0,
        startDateStr: entry.startDateStr,
        endDateStr: entry.endDateStr,
        exclusionReason: payReason || 'Payment not verified or cancelled',
      });
      continue;
    }

    // Check duplicate payment / duplicate record within same starting cycle (<= 10 days apart from same start)
    if (lastQualifyingStart && Math.abs(entry.startObj.getTime() - lastQualifyingStart.getTime()) <= 10 * DAY_MS) {
      evaluatedPeriods.push({
        periodKey,
        planName: entry.plan || 'Monthly',
        isMonthly: true,
        isPaid: true,
        isExcludedCancelledOrRefunded: false,
        qualifiesForStar: false,
        starsAwarded: 0,
        startDateStr: entry.startDateStr,
        endDateStr: entry.endDateStr,
        exclusionReason: 'Duplicate payment / overlapping entry for the same cycle',
      });
      continue;
    }

    // Consecutive continuity check against previous qualifying monthly period end date
    if (lastQualifyingEnd) {
      const gapDays = Math.round((entry.startObj.getTime() - lastQualifyingEnd.getTime()) / DAY_MS);
      if (gapDays > 15) {
        // Missed at least one monthly cycle -> reset streak to 1 (Scenario B)
        lostEligibilityReason = `Previous consecutive streak ended (${gapDays}d gap after ${formatDisplayDate(
          lastQualifyingEnd
        )}). Restarted from Month 1.`;
        consecutiveCount = 0;
      }
    }

    const starsForThisEntry = entry.is3Plus1 ? 3 : 1;
    consecutiveCount += starsForThisEntry;
    lastQualifyingStart = entry.startObj;
    lastQualifyingEnd = entry.endObj;
    latestPeriodEndDate = entry.endDateStr;

    evaluatedPeriods.push({
      periodKey,
      planName: entry.plan || 'Monthly Plan',
      isMonthly: true,
      isPaid: true,
      isExcludedCancelledOrRefunded: false,
      qualifiesForStar: true,
      starsAwarded: starsForThisEntry,
      startDateStr: entry.startDateStr,
      endDateStr: entry.endDateStr,
    });
  }

  const currentPlanName = currentPlan || normalizedEntries[normalizedEntries.length - 1]?.plan || 'Subscription';
  const currentPlanIsMonthly = isQualifyingMonthlyPlanName(currentPlanName);

  // If account is cancelled, active streak & reward eligibility are revoked
  if (isAccountCancelled) {
    if (consecutiveCount > 0) {
      lostEligibilityReason = 'Current subscription is Cancelled. Consecutive streak reset.';
    }
    consecutiveCount = 0;
  }

  // If account switched to Weekly/Daily on current active plan, ensure current eligibility is blocked
  if (!currentPlanIsMonthly && consecutiveCount > 0) {
    lostEligibilityReason = `Currently on ${currentPlanName}. Only Monthly subscribers can earn or claim monthly loyalty rewards.`;
    consecutiveCount = 0;
  }

  const adjustedStars = Math.max(0, Math.min(12, consecutiveCount + manualStarDelta));
  const adjustedConsecutive = Math.max(0, consecutiveCount + manualStarDelta);

  const isEligibleForFourthMonthReward =
    !isAccountCancelled &&
    currentPlanIsMonthly &&
    adjustedConsecutive >= 3;

  let activeMilestoneUnlocked: 4 | 8 | 12 | null = null;
  if (isEligibleForFourthMonthReward) {
    if (adjustedConsecutive >= 11) activeMilestoneUnlocked = 12;
    else if (adjustedConsecutive >= 7) activeMilestoneUnlocked = 8;
    else activeMilestoneUnlocked = 4;
  }

  const starsNeededForNextReward =
    adjustedStars < 3 ? 3 - adjustedStars : adjustedStars < 7 ? 7 - adjustedStars : adjustedStars < 11 ? 11 - adjustedStars : 0;

  return {
    totalStarsEarned: adjustedStars,
    consecutiveMonthlyPeriods: adjustedConsecutive,
    currentPlanIsMonthly,
    currentPlanName,
    isCurrentCancelled: isAccountCancelled,
    isEligibleForFourthMonthReward,
    activeMilestoneUnlocked,
    starsNeededForNextReward,
    lostEligibilityReason,
    evaluatedPeriods,
    latestPeriodEndDate,
  };
}
