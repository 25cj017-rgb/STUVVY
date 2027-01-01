/**
 * Subscription Calculation and Scheduling Utilities for STUVVY
 */

export interface SubscriptionSchedule {
  purchaseDateStr: string;      // Form submission / Payment date e.g. "29 Oct 2026"
  startDateStr: string;         // Customer's selected delivery start date e.g. "01 Nov 2026"
  endDateStr: string;           // Calculated current/extended end date e.g. "30 Nov 2026"
  originalEndDateStr: string;   // Original end date before extensions
  durationDays: number;         // 1 (Daily), 7 (Weekly), 30 (Monthly)
  totalDaysWithExtension: number; // durationDays + extendedDays
  extendedDays: number;         // Total active paused days extending subscription
  pausedDatesCount: number;     // Count of paused dates
  remainingDays: number;        // Days left from today
  elapsedDays: number;          // Days passed since start date
  status: 'Active' | 'Upcoming' | 'Expired';
  statusMessage: string;
  progressPercent: number;      // 0 - 100%
  startDate: Date;
  endDate: Date;
  originalEndDate: Date;
  purchaseDate: Date;
  isExtended: boolean;
}

/**
 * Parses diverse date formats into a valid Date object:
 * - "11/1/2026" (M/D/YYYY)
 * - "10/29/2026 22:03:21"
 * - "2026-11-01" or "2026/11/01" (YYYY-MM-DD)
 * - "01-11-2026" or "01/11/2026" (DD-MM-YYYY)
 * - "Nov 1, 2026"
 */
export function parseDateFlexible(dateInput?: string | Date): Date {
  if (!dateInput) return new Date();
  if (dateInput instanceof Date) return isNaN(dateInput.getTime()) ? new Date() : dateInput;

  const raw = dateInput.trim();
  if (!raw) return new Date();

  // Strip time if present for matching (e.g. "10/29/2026 22:03:21")
  const dateOnly = raw.split(' ')[0];

  // Pattern: M/D/YYYY or MM/DD/YYYY (common Google Sheets format like 11/1/2026 or 10/29/2026)
  const mdyMatch = dateOnly.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mdyMatch) {
    const [, m, d, y] = mdyMatch;
    const month = parseInt(m, 10) - 1;
    const day = parseInt(d, 10);
    const year = parseInt(y, 10);
    // If month > 11 and day <= 12, it was probably DD/MM/YYYY
    if (month > 11 && day <= 12) {
      return new Date(year, day - 1, parseInt(m, 10));
    }
    return new Date(year, month, day);
  }

  // Pattern: DD-MM-YYYY
  const dmyMatch = dateOnly.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    return new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
  }

  // Pattern: YYYY-MM-DD or YYYY/MM/DD
  const ymdMatch = dateOnly.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (ymdMatch) {
    const [, y, m, d] = ymdMatch;
    return new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
  }

  // Pattern: DD Mon YYYY or DD Month YYYY (e.g. "13 Nov 2026" or "12 Dec 2026")
  const dMyMatch = raw.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (dMyMatch) {
    const [, d, mStr, y] = dMyMatch;
    const monthIndex = [
      'jan', 'feb', 'mar', 'apr', 'may', 'jun',
      'jul', 'aug', 'sep', 'oct', 'nov', 'dec'
    ].findIndex(m => mStr.toLowerCase().startsWith(m));
    if (monthIndex >= 0) {
      const year = parseInt(y, 10);
      return new Date(year < 2024 ? new Date().getFullYear() : year, monthIndex, parseInt(d, 10));
    }
  }

  // Pattern: DD Mon or DD Month without year (e.g. "12 Dec" or "13 Nov")
  const dMMatch = raw.match(/^(\d{1,2})\s+([A-Za-z]+)$/);
  if (dMMatch) {
    const [, d, mStr] = dMMatch;
    const monthIndex = [
      'jan', 'feb', 'mar', 'apr', 'may', 'jun',
      'jul', 'aug', 'sep', 'oct', 'nov', 'dec'
    ].findIndex(m => mStr.toLowerCase().startsWith(m));
    if (monthIndex >= 0) {
      const currentYear = new Date().getFullYear();
      return new Date(currentYear, monthIndex, parseInt(d, 10));
    }
  }

  const parsed = new Date(raw);
  if (!isNaN(parsed.getTime())) {
    // Prevent JavaScript engine from defaulting missing or invalid years to 2001!
    if (parsed.getFullYear() < 2024) {
      parsed.setFullYear(new Date().getFullYear());
    }
    return parsed;
  }
  return new Date();
}

/**
 * Standard monthly pause-day allowance per billing cycle.
 */
export const MAX_MONTHLY_PAUSE_DAYS = 5;
export const MAX_WEEKLY_PAUSE_DAYS = 2;

export function getPlanPauseLimit(planName?: string): number {
  const norm = (planName || '').toLowerCase().trim();
  if (norm.includes('daily') || norm.includes('day') || norm.includes('single')) return 0;
  if (norm.includes('week')) return MAX_WEEKLY_PAUSE_DAYS;
  if (norm.includes('3+1') || norm.includes('3plus1')) return MAX_MONTHLY_PAUSE_DAYS;
  return MAX_MONTHLY_PAUSE_DAYS;
}

/**
 * Formats any valid date input into Stuvvy's single standard format: "13 Nov 2026".
 * Never returns YYYY-MM-DD or MM/DD/YYYY.
 */
export function formatDisplayDate(date: Date): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const d = date.getDate();
  const m = months[date.getMonth()];
  const y = date.getFullYear();
  return `${d < 10 ? '0' + d : d} ${m} ${y}`;
}

export function formatStandardDate(dateInput?: string | Date): string {
  if (!dateInput) return '-';
  const parsed = parseDateFlexible(dateInput);
  return formatDisplayDate(parsed);
}

export function formatShortDayMonth(dateInput?: string | Date): string {
  if (!dateInput) return '';
  const parsed = parseDateFlexible(dateInput);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${parsed.getDate()} ${months[parsed.getMonth()]}`;
}

export function toIsoDateOnly(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? parseDateFlexible(dateInput) : dateInput;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatTitleCase(name?: string): string {
  if (!name) return '';
  return name
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Computes extended validity using SERVICE DAYS:
 * end_date = start_date + (serviceDays - 1) + pausedDaysCount
 * Example: 01 Nov 2026 + 30 service days = 30 Nov 2026; + 3 paused days = 03 Dec 2026.
 */
export function calculateServiceEndDate(
  startDateInput: string | Date,
  serviceDays: number,
  pausedDaysCount: number = 0
): Date {
  const start = parseDateFlexible(startDateInput);
  const totalOffset = Math.max(0, serviceDays - 1) + Math.max(0, pausedDaysCount);
  return new Date(start.getFullYear(), start.getMonth(), start.getDate() + totalOffset, 0, 0, 0, 0);
}

/**
 * Calculates plan duration in days:
 * - 3+1 Meal Pass: 120 days (3 months paid + 1 month free)
 * - Monthly: 30 days
 * - Weekly: 7 days
 * - Daily: 1 day
 */
export function getPlanDurationDays(planName?: string): number {
  if (!planName) return 7; // Default to 7 days
  const norm = planName.toLowerCase().trim();
  if (norm.includes('trial') || norm.includes('single')) return 1;
  if (norm.includes('3+1') || norm.includes('3plus1') || norm.includes('3 plus 1') || norm.includes('three') || (norm.includes('meal pass') && !norm.includes('week') && !norm.includes('daily'))) {
    return 120;
  }
  if (norm.includes('month') || norm.includes('stuvvy pro') || norm.includes('stuvvypro') || norm.includes('protein') || norm.includes('bowl')) return 30;
  if (norm.includes('week')) return 7;
  if (norm.includes('day') || norm.includes('daily')) return 1;
  return 7;
}

/**
 * Calculates extended end date:
 * For every active paused date, adds 1 day to the end date.
 * If original end date is Dec 7 and 2 dates are paused, new end date is Dec 9.
 */
export function calculateExtendedEndDate(
  originalEndDateStr: string,
  pausedDatesCount: number
): string {
  if (pausedDatesCount <= 0) return originalEndDateStr;

  const baseEnd = parseDateFlexible(originalEndDateStr);
  const extended = new Date(baseEnd.getFullYear(), baseEnd.getMonth(), baseEnd.getDate() + pausedDatesCount);
  return `${extended.getFullYear()}-${String(extended.getMonth() + 1).padStart(2, '0')}-${String(extended.getDate()).padStart(2, '0')}`;
}

/**
 * Computes the complete subscription schedule based on delivery start date and plan duration.
 *
 * Example:
 * - Purchase Date: 29 Oct 2026
 * - Selected Start Date: 01 Nov 2026
 * - Plan: Monthly (30 days)
 * - Calculated End Date: 30 Nov 2026 (01 Nov + 29 days)
 */
export function calculateSubscriptionSchedule(
  startDateInput?: string | Date,
  purchaseDateInput?: string | Date,
  planInput?: string,
  referenceDate: Date = new Date(),
  pausedDaysExtension: number = 0
): SubscriptionSchedule {
  const durationDays = getPlanDurationDays(planInput);

  // Normalize dates to midnight for accurate day difference calculations
  const parsedStart = parseDateFlexible(startDateInput);
  const startDate = new Date(parsedStart.getFullYear(), parsedStart.getMonth(), parsedStart.getDate(), 0, 0, 0);

  const parsedPurchase = purchaseDateInput ? parseDateFlexible(purchaseDateInput) : new Date(startDate.getTime() - 2 * 24 * 60 * 60 * 1000);
  const purchaseDate = new Date(parsedPurchase.getFullYear(), parsedPurchase.getMonth(), parsedPurchase.getDate(), 0, 0, 0);

  // Original unextended End Date = Start Date + (durationDays - 1) days
  const originalEndDate = new Date(startDate.getTime());
  originalEndDate.setDate(startDate.getDate() + (durationDays - 1));
  originalEndDate.setHours(23, 59, 59, 999);

  // Extended End Date = Original End Date + pausedDaysExtension
  const endDate = new Date(originalEndDate.getTime());
  if (pausedDaysExtension > 0) {
    endDate.setDate(originalEndDate.getDate() + pausedDaysExtension);
    endDate.setHours(23, 59, 59, 999);
  }

  const isExtended = pausedDaysExtension > 0;
  const totalDaysWithExtension = durationDays + Math.max(0, pausedDaysExtension);

  const today = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate(), 0, 0, 0);

  let status: 'Active' | 'Upcoming' | 'Expired' = 'Active';
  let remainingDays = 0;
  let elapsedDays = 0;
  let statusMessage = '';
  let progressPercent = 0;

  if (today.getTime() < startDate.getTime()) {
    status = 'Upcoming';
    const diffMs = startDate.getTime() - today.getTime();
    const daysUntilStart = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    remainingDays = durationDays;
    elapsedDays = 0;
    progressPercent = 0;
    statusMessage = `Delivery starts in ${daysUntilStart} day${daysUntilStart > 1 ? 's' : ''} on ${formatDisplayDate(startDate)}`;
  } else if (today.getTime() > endDate.getTime()) {
    status = 'Expired';
    remainingDays = 0;
    elapsedDays = totalDaysWithExtension;
    progressPercent = 100;
    statusMessage = `Subscription ended on ${formatDisplayDate(endDate)}. Please renew to continue meals.`;
  } else {
    status = 'Active';
    const remainingMs = endDate.getTime() - today.getTime();
    remainingDays = Math.max(1, Math.ceil(remainingMs / (1000 * 60 * 60 * 24)));
    const elapsedMs = today.getTime() - startDate.getTime();
    elapsedDays = Math.max(0, Math.floor(elapsedMs / (1000 * 60 * 60 * 24))) + 1;
    progressPercent = Math.min(100, Math.round((elapsedDays / totalDaysWithExtension) * 100));

    if (isExtended) {
      statusMessage = `${remainingDays} day${remainingDays > 1 ? 's' : ''} remaining (extended by +${pausedDaysExtension} paused day${pausedDaysExtension > 1 ? 's' : ''}).`;
    } else {
      statusMessage = `${remainingDays} day${remainingDays > 1 ? 's' : ''} remaining of wholesome home food delivery.`;
    }
  }

  return {
    purchaseDateStr: formatDisplayDate(purchaseDate),
    startDateStr: formatDisplayDate(startDate),
    endDateStr: formatDisplayDate(endDate),
    originalEndDateStr: formatDisplayDate(originalEndDate),
    durationDays,
    totalDaysWithExtension,
    extendedDays: pausedDaysExtension,
    pausedDatesCount: pausedDaysExtension,
    remainingDays,
    elapsedDays,
    status,
    statusMessage,
    progressPercent,
    startDate,
    endDate,
    originalEndDate,
    purchaseDate,
    isExtended,
  };
}

/**
 * Checks whether a specific target date falls within the customer's subscription window
 */
export function isDateWithinSubscription(targetDate: Date, startDate: Date, endDate: Date): boolean {
  const targetMidnight = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0).getTime();
  const startMidnight = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate(), 0, 0, 0).getTime();
  const endMidnight = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 23, 59, 59).getTime();

  return targetMidnight >= startMidnight && targetMidnight <= endMidnight;
}

/**
 * Replaces embedded YYYY-MM-DD or MM/DD/YYYY date substrings in text with standard "DD MMM YYYY" format.
 */
export function formatStandardDatesInText(text?: string): string {
  if (!text) return '';
  return text
    .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (match) => {
      const parsed = parseDateFlexible(match);
      return isNaN(parsed.getTime()) ? match : formatDisplayDate(parsed);
    })
    .replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, (match) => {
      const parsed = parseDateFlexible(match);
      return isNaN(parsed.getTime()) ? match : formatDisplayDate(parsed);
    });
}

export const MONTHLY_MEAL_TIERS = {
  oneMeal: 1399,
  twoMeals: 1899,
  threeMeals: 2499,
} as const;

export const PROTEIN_BOWL_MONTHLY_PRICE = 5699;
export const STUVVY_PRO_MONTHLY_PRICE = 5699;
export const STUVVY_PRO_BOWLS_PER_WEEK = 6;
export const STUVVY_PRO_MONTHLY_BOWLS = 24;
export const STUVVY_PRO_SINGLE_TRIAL_PRICE = Math.round(PROTEIN_BOWL_MONTHLY_PRICE / STUVVY_PRO_MONTHLY_BOWLS); // 237

export function isProteinBowlPlanName(planName?: string): boolean {
  const lower = (planName || '').toLowerCase();
  return (
    lower.includes('stuvvy pro') ||
    lower.includes('stuvvypro') ||
    lower.includes('protein') ||
    lower.includes('bowl')
  );
}

export function resolveProteinBowlPricing(params: {
  paidAmountInput?: string | number;
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
}) {
  const numericPaid =
    typeof params.paidAmountInput === 'number'
      ? Math.max(0, Math.round(params.paidAmountInput))
      : parseInt(String(params.paidAmountInput || '').replace(/\D/g, ''), 10) || 0;

  // Preserve historical ₹3,499 base when evaluating legacy paid rows (< ₹5,699)
  const baseMonthlyPrice =
    numericPaid >= 3499 && numericPaid < PROTEIN_BOWL_MONTHLY_PRICE
      ? 3499
      : PROTEIN_BOWL_MONTHLY_PRICE;

  let depositAmount = 0;
  if (numericPaid > baseMonthlyPrice) {
    const extra = numericPaid - baseMonthlyPrice;
    if (params.lunchBoxDeposit && params.lunchBoxDeposit > 0 && extra >= params.lunchBoxDeposit - 50) {
      depositAmount = Math.round(params.lunchBoxDeposit);
    } else if (extra >= 499 && extra <= 800) {
      depositAmount = extra === 600 || extra === 601 ? 600 : Math.min(699, extra);
    } else if (params.hasInsulatedLunchBox) {
      depositAmount = Math.min(699, extra);
    }
  } else if (numericPaid === 0) {
    depositAmount =
      params.lunchBoxDeposit && params.lunchBoxDeposit > 0
        ? Math.round(params.lunchBoxDeposit)
        : params.hasInsulatedLunchBox
        ? 699
        : 0;
  }

  const subscriptionFee =
    numericPaid > 0 ? Math.max(0, numericPaid - depositAmount) : baseMonthlyPrice;

  return {
    mealTierLabel: `STUVVY PRO Monthly (₹${baseMonthlyPrice.toLocaleString('en-IN')})`,
    baseMonthlyPrice,
    subscriptionFee,
    depositAmount,
    effectiveTotalPaid: numericPaid > 0 ? numericPaid : baseMonthlyPrice + depositAmount,
  };
}

export function getMonthlyBasePriceByMealCount(mealCount: number): number {
  if (mealCount <= 1) return MONTHLY_MEAL_TIERS.oneMeal;
  if (mealCount === 2) return MONTHLY_MEAL_TIERS.twoMeals;
  return MONTHLY_MEAL_TIERS.threeMeals;
}

export function resolveMonthlyMealPricing(params: {
  selectedMealsCount: number;
  paidAmountInput?: string | number;
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
}) {
  const count = Math.max(1, Math.min(3, Math.round(params.selectedMealsCount || 3)));
  const baseMonthlyPrice = getMonthlyBasePriceByMealCount(count);
  const mealTierLabel =
    count === 1
      ? '1 Meal Monthly (₹1,399)'
      : count === 2
      ? 'Any 2 Meals Monthly (₹1,899)'
      : 'All 3 Meals Monthly (₹2,499)';

  const numericPaid =
    typeof params.paidAmountInput === 'number'
      ? Math.max(0, Math.round(params.paidAmountInput))
      : parseInt(String(params.paidAmountInput || '').replace(/\D/g, ''), 10) || 0;

  let depositAmount = 0;

  if (numericPaid > baseMonthlyPrice) {
    const extra = numericPaid - baseMonthlyPrice;
    if (params.lunchBoxDeposit && params.lunchBoxDeposit > 0 && extra >= params.lunchBoxDeposit - 50) {
      depositAmount = Math.round(params.lunchBoxDeposit);
    } else if (extra >= 499 && extra <= 800) {
      depositAmount = extra === 600 || extra === 601 ? 600 : Math.min(699, extra);
    } else if (params.hasInsulatedLunchBox) {
      depositAmount = Math.min(699, extra);
    }
  } else if (numericPaid === 0) {
    depositAmount =
      params.lunchBoxDeposit && params.lunchBoxDeposit > 0
        ? Math.round(params.lunchBoxDeposit)
        : params.hasInsulatedLunchBox
        ? 699
        : 0;
  }

  const subscriptionFee =
    numericPaid > 0 ? Math.max(0, numericPaid - depositAmount) : baseMonthlyPrice;

  return {
    mealTierLabel,
    baseMonthlyPrice,
    subscriptionFee,
    depositAmount,
    effectiveTotalPaid: numericPaid > 0 ? numericPaid : baseMonthlyPrice + depositAmount,
  };
}

export type PlanTransitionType =
  | 'New'
  | 'Upgrade'
  | 'Renewal / Re-activation'
  | 'Downgraded'
  | 'Plan Switch';

export function getPlanTierRank(planName?: string): 1 | 2 | 3 | 0 {
  const lower = (planName || '').toLowerCase();
  if (!lower) return 0;
  if (lower.includes('trial') || lower.includes('single') || lower.includes('daily') || lower.includes('day')) return 1;
  if (lower.includes('month') || lower.includes('stuvvy pro') || lower.includes('stuvvypro') || lower.includes('protein') || lower.includes('3+1') || lower.includes('3plus1')) return 3;
  if (lower.includes('week')) return 2;
  return 0;
}

/**
 * Classifies a subscription transition according to Stuvvy rules:
 * - Daily / Weekly -> Monthly = Upgrade
 * - Same plan (Monthly -> Monthly, Weekly -> Weekly, Daily -> Daily) = Renewal / Re-activation
 * - Higher -> Lower (Monthly -> Weekly/Daily, Weekly -> Daily) = Downgraded
 * - Daily -> Weekly = Plan Switch
 */
export function classifyPlanTransition(
  currentPlan?: string,
  previousPlan?: string,
  rawSubscriberType?: string
): PlanTransitionType {
  const currTier = getPlanTierRank(currentPlan);
  const prevTier = getPlanTierRank(previousPlan);
  const rawLower = (rawSubscriberType || '').toLowerCase().trim();

  if (prevTier > 0 && currTier > 0) {
    if (currTier === prevTier) {
      return 'Renewal / Re-activation';
    }
    if (currTier < prevTier) {
      return 'Downgraded';
    }
    if (currTier === 3) {
      return 'Upgrade';
    }
    return 'Plan Switch';
  }

  if (rawLower.includes('downgrad') || rawLower.includes('degrad')) return 'Downgraded';
  if (rawLower.includes('reactivat') || rawLower.includes('re-activat') || rawLower.includes('renew')) {
    return 'Renewal / Re-activation';
  }
  if (rawLower.includes('switch')) return 'Plan Switch';
  if (rawLower.includes('upgrad')) return 'Upgrade';
  if (rawLower.includes('new')) return 'New';
  return previousPlan ? 'Renewal / Re-activation' : 'New';
}

export function formatPlanTransitionBadge(
  subscriberType?: string,
  previousPlan?: string,
  currentPlan?: string
): { label: string; kind: PlanTransitionType } {
  const kind = classifyPlanTransition(currentPlan, previousPlan, subscriberType);
  if (kind === 'Upgrade') {
    return {
      kind,
      label: previousPlan ? `Upgraded from ${previousPlan}` : 'Upgraded Plan',
    };
  }
  if (kind === 'Downgraded') {
    return {
      kind,
      label: previousPlan ? `Downgraded from ${previousPlan}` : 'Downgraded Plan',
    };
  }
  if (kind === 'Renewal / Re-activation') {
    return {
      kind,
      label: previousPlan ? `Re-activated / Renewed (${previousPlan})` : 'Re-activated / Renewed',
    };
  }
  if (kind === 'Plan Switch') {
    return {
      kind,
      label: previousPlan ? `Switched from ${previousPlan}` : 'Plan Switched',
    };
  }
  return { kind: 'New', label: 'New Subscriber' };
}

export function getStandardBasePlanPrice(planName?: string, mealCount = 3): number {
  const lower = String(planName || '').trim().toLowerCase();
  const count = Math.max(1, Math.min(3, Math.round(mealCount || 3)));
  if (lower.includes('trial') || lower.includes('single')) {
    return isProteinBowlPlanName(lower) ? STUVVY_PRO_SINGLE_TRIAL_PRICE : 149;
  }
  if (isProteinBowlPlanName(lower)) {
    return STUVVY_PRO_MONTHLY_PRICE;
  }
  if (lower.includes('3+1') || lower.includes('3plus1')) {
    if (count <= 1) return 4197;
    if (count === 2) return 5697;
    return 7999;
  }
  if (lower.includes('week')) {
    return 689;
  }
  if (lower.includes('day') || lower.includes('daily')) {
    return 149;
  }
  return getMonthlyBasePriceByMealCount(count);
}

export function calculatePlanModificationQuote(params: {
  currentPlanName?: string;
  currentMealsCount?: number;
  currentPaidAmount?: string | number;
  newPlanName: string;
  newMealsCount: number;
  includeBoxDeposit?: boolean;
  boxDeposit?: number;
}): {
  newPlanBaseAmount: number;
  boxDepositAmount: number;
  newTotalAmount: number;
  previousPaidAmount: number;
  differenceAmount: number;
  modificationKind: 'Upgrade' | 'Downgraded' | 'Meal Change' | 'Renewal / Same';
  summaryLabel: string;
} {
  const prevMeals = Math.max(1, Math.min(3, Math.round(params.currentMealsCount || 3)));
  const nextMeals = Math.max(1, Math.min(3, Math.round(params.newMealsCount || 3)));
  const prevPaidParsed =
    typeof params.currentPaidAmount === 'number'
      ? Math.max(0, Math.round(params.currentPaidAmount))
      : parseInt(String(params.currentPaidAmount || '').replace(/[^\d]/g, ''), 10) || 0;

  const newPlanBaseAmount = getStandardBasePlanPrice(params.newPlanName, nextMeals);
  const boxDepositAmount = params.includeBoxDeposit
    ? Math.max(0, Math.round(params.boxDeposit || 699))
    : 0;
  const newTotalAmount = newPlanBaseAmount + boxDepositAmount;
  const differenceAmount = prevPaidParsed > 0 ? newTotalAmount - prevPaidParsed : newTotalAmount;

  const planTransition = classifyPlanTransition(params.newPlanName, params.currentPlanName);
  let modificationKind: 'Upgrade' | 'Downgraded' | 'Meal Change' | 'Renewal / Same' = 'Renewal / Same';
  if (planTransition === 'Upgrade' || (nextMeals > prevMeals && differenceAmount > 0)) {
    modificationKind = 'Upgrade';
  } else if (planTransition === 'Downgraded' || (nextMeals < prevMeals && differenceAmount < 0)) {
    modificationKind = 'Downgraded';
  } else if (nextMeals !== prevMeals) {
    modificationKind = 'Meal Change';
  }

  const diffBadge =
    differenceAmount > 0
      ? `+₹${differenceAmount.toLocaleString('en-IN')} balance`
      : differenceAmount < 0
      ? `-₹${Math.abs(differenceAmount).toLocaleString('en-IN')} credit/refund`
      : '₹0 difference';

  return {
    newPlanBaseAmount,
    boxDepositAmount,
    newTotalAmount,
    previousPaidAmount: prevPaidParsed,
    differenceAmount,
    modificationKind,
    summaryLabel: `${params.newPlanName} (${nextMeals} Meal${nextMeals > 1 ? 's' : ''}) • ₹${newTotalAmount.toLocaleString('en-IN')} (${diffBadge})`,
  };
}

export function compareSubscribersNewestFirst(
  a: { startDate?: string; purchaseDate?: string; updatedAt?: string; sortOrder?: number },
  b: { startDate?: string; purchaseDate?: string; updatedAt?: string; sortOrder?: number }
): number {
  const tsFor = (item: { startDate?: string; purchaseDate?: string; updatedAt?: string }) => {
    const candidates: number[] = [];
    if (item.purchaseDate && String(item.purchaseDate).trim()) {
      const p = parseDateFlexible(item.purchaseDate).getTime();
      if (!Number.isNaN(p)) candidates.push(p);
    }
    if (item.startDate && String(item.startDate).trim()) {
      const s = parseDateFlexible(item.startDate).getTime();
      if (!Number.isNaN(s)) candidates.push(s);
    }
    if (item.updatedAt) {
      const u = Date.parse(item.updatedAt);
      if (!Number.isNaN(u)) candidates.push(u);
    }
    return candidates.length > 0 ? Math.max(...candidates) : 0;
  };
  const diff = tsFor(b) - tsFor(a);
  if (diff !== 0) return diff;
  return Number(b.sortOrder || 0) - Number(a.sortOrder || 0);
}

