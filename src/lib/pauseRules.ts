import {
  formatDisplayDate,
  getPlanDurationDays,
  getPlanPauseLimit,
  MAX_MONTHLY_PAUSE_DAYS,
  parseDateFlexible,
  toIsoDateOnly,
} from '@/utils/subscriptionUtils';

export interface PauseLimitStatus {
  planName: string;
  serviceDays: number;
  pauseDaysUsed: number; // distinct paused dates in cycle
  fullPausedDays: number; // full-day pauses extending end date
  pauseLimit: number;
  pauseDaysRemaining: number;
  isLimitReached: boolean;
  needsAdminReview: boolean; // flagged when legacy pauses > limit (e.g. 9 > 5)
  summaryText: string;
  originalStartDateDisplay: string;
  originalEndDateDisplay: string;
  extendedEndDateDisplay: string;
  extendedEndDateIso: string;
}

export interface PauseValidationFailure {
  ok: false;
  statusCode: 422 | 400;
  code: 'PAUSE_LIMIT_EXCEEDED' | 'PAST_DATE_NOT_ALLOWED' | 'CUTOFF_PASSED' | 'NO_MEALS_SELECTED';
  error: string;
  used: number;
  limit: number;
  remaining: number;
}

export interface PauseValidationSuccess {
  ok: true;
  used: number;
  limit: number;
  remaining: number;
  projectedUsed: number;
}

export function getPauseCutoffHourIST(): number {
  if (typeof process !== 'undefined' && process.env?.STUVVY_PAUSE_CUTOFF_HOUR_IST) {
    const parsed = Number(process.env.STUVVY_PAUSE_CUTOFF_HOUR_IST);
    if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 23) return parsed;
  }
  return 6; // Default configurable cutoff: 6:00 AM IST on the delivery date
}

export function getIstNowParts(referenceDate: Date = new Date()): {
  dateKey: string;
  hourIST: number;
  minuteIST: number;
} {
  // Convert instant to IST (UTC + 5h 30m) deterministically without locale quirks
  const utcMs = referenceDate.getTime() + referenceDate.getTimezoneOffset() * 60_000;
  const istDate = new Date(utcMs + 330 * 60_000);
  const y = istDate.getFullYear();
  const m = String(istDate.getMonth() + 1).padStart(2, '0');
  const d = String(istDate.getDate()).padStart(2, '0');
  return {
    dateKey: `${y}-${m}-${d}`,
    hourIST: istDate.getHours(),
    minuteIST: istDate.getMinutes(),
  };
}

/**
 * Pure computation of pause allowance, flags, and strict service-day extension.
 * Note: 1 Nov + 30 service days = 30 Nov; + 3 paused days = 03 Dec.
 */
export function computePauseLimitStatus(params: {
  planName?: string;
  originalStartDate?: string;
  originalEndDate?: string;
  originalDurationDays?: number;
  activePausedDates?: string[];
  fullPausedDays?: number;
}): PauseLimitStatus {
  const planName = params.planName || 'Monthly Plan';
  const serviceDays = params.originalDurationDays || getPlanDurationDays(planName);
  const pauseLimit = getPlanPauseLimit(planName);
  const activeDates = Array.from(new Set(params.activePausedDates || [])).filter(Boolean);
  const pauseDaysUsed = activeDates.length;
  const fullPausedDays =
    typeof params.fullPausedDays === 'number' ? params.fullPausedDays : pauseDaysUsed;
  const pauseDaysRemaining = Math.max(0, pauseLimit - pauseDaysUsed);
  const isLimitReached = pauseDaysUsed >= pauseLimit;
  const needsAdminReview = pauseLimit > 0 ? pauseDaysUsed > pauseLimit : pauseDaysUsed > 0;

  const startObj = parseDateFlexible(params.originalStartDate || new Date());
  const baseOriginalEnd = params.originalEndDate
    ? parseDateFlexible(params.originalEndDate)
    : new Date(startObj.getFullYear(), startObj.getMonth(), startObj.getDate() + Math.max(0, serviceDays - 1));

  const extendedEnd = new Date(
    baseOriginalEnd.getFullYear(),
    baseOriginalEnd.getMonth(),
    baseOriginalEnd.getDate() + Math.max(0, fullPausedDays)
  );

  const planLabel = (planName || '').toLowerCase().includes('week')
    ? 'Weekly plan'
    : (planName || '').toLowerCase().includes('daily')
    ? 'Daily plan'
    : 'Monthly plan';

  const summaryText =
    pauseLimit === MAX_MONTHLY_PAUSE_DAYS
      ? `Monthly plan allows only ${pauseLimit} pause days. Used ${pauseDaysUsed}, ${pauseDaysRemaining} remaining.`
      : `${planLabel} allows ${pauseLimit} pause days. Used ${pauseDaysUsed}, ${pauseDaysRemaining} remaining.`;

  return {
    planName,
    serviceDays,
    pauseDaysUsed,
    fullPausedDays,
    pauseLimit,
    pauseDaysRemaining,
    isLimitReached,
    needsAdminReview,
    summaryText,
    originalStartDateDisplay: formatDisplayDate(startObj),
    originalEndDateDisplay: formatDisplayDate(baseOriginalEnd),
    extendedEndDateDisplay: formatDisplayDate(extendedEnd),
    extendedEndDateIso: toIsoDateOnly(extendedEnd),
  };
}

/**
 * Pure server + client validator for pause requests.
 * Rejects past dates, post-cutoff same-day requests, and >limit cycle pauses (422).
 */
export function validatePauseRequestRules(params: {
  planName?: string;
  existingPausedDates: string[];
  requestedDates: string[];
  referenceDate?: Date;
  cutoffHourIST?: number;
  allowCutoffOverride?: boolean;
  allowLimitOverride?: boolean;
}): PauseValidationSuccess | PauseValidationFailure {
  const {
    planName,
    existingPausedDates,
    requestedDates,
    referenceDate = new Date(),
    cutoffHourIST = getPauseCutoffHourIST(),
    allowCutoffOverride = false,
    allowLimitOverride = false,
  } = params;

  const pauseLimit = getPlanPauseLimit(planName);
  const existingSet = new Set(existingPausedDates.filter(Boolean));
  const used = existingSet.size;
  const remaining = Math.max(0, pauseLimit - used);

  const uniqueRequested = Array.from(new Set(requestedDates.filter(Boolean))).sort();
  if (uniqueRequested.length === 0) {
    return {
      ok: false,
      statusCode: 422,
      code: 'NO_MEALS_SELECTED',
      error: 'Please select at least one eligible date and meal session to pause.',
      used,
      limit: pauseLimit,
      remaining,
    };
  }

  const { dateKey: todayIstKey, hourIST } = getIstNowParts(referenceDate);

  for (const dateKey of uniqueRequested) {
    const parsed = parseDateFlexible(dateKey);
    const normDateKey = toIsoDateOnly(parsed);

    if (normDateKey < todayIstKey) {
      return {
        ok: false,
        statusCode: 422,
        code: 'PAST_DATE_NOT_ALLOWED',
        error: `Cannot pause past date (${formatDisplayDate(parsed)}). Select today before cutoff or a future date.`,
        used,
        limit: pauseLimit,
        remaining,
      };
    }

    if (!allowCutoffOverride && normDateKey === todayIstKey && hourIST >= cutoffHourIST) {
      return {
        ok: false,
        statusCode: 422,
        code: 'CUTOFF_PASSED',
        error: `Same-day pause cutoff (${cutoffHourIST}:00 AM IST) has passed for ${formatDisplayDate(parsed)}. You can pause from tomorrow onward.`,
        used,
        limit: pauseLimit,
        remaining,
      };
    }
  }

  // Distinct date projection after applying new pauses
  const mergedSet = new Set(existingSet);
  let introducesNewDate = false;
  for (const dateKey of uniqueRequested) {
    const normKey = toIsoDateOnly(parseDateFlexible(dateKey));
    if (!mergedSet.has(normKey)) {
      introducesNewDate = true;
      mergedSet.add(normKey);
    }
  }

  const projectedUsed = mergedSet.size;
  if (!allowLimitOverride && introducesNewDate && projectedUsed > pauseLimit) {
    const planLabel = (planName || '').toLowerCase().includes('week')
      ? 'Weekly plan'
      : 'Monthly plan';
    const msg =
      pauseLimit === 0
        ? 'Daily plan does not allow pause days.'
        : `${planLabel} allows only ${pauseLimit} pause days. Used ${used}, ${remaining} remaining.`;
    return {
      ok: false,
      statusCode: 422,
      code: 'PAUSE_LIMIT_EXCEEDED',
      error: msg,
      used,
      limit: pauseLimit,
      remaining,
    };
  }

  return {
    ok: true,
    used,
    limit: pauseLimit,
    remaining,
    projectedUsed,
  };
}
