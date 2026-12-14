import { parseDateFlexible } from './subscriptionUtils';

export type MealSession = 'Breakfast' | 'Lunch' | 'Dinner';

export const ALL_MEAL_SESSIONS: MealSession[] = ['Breakfast', 'Lunch', 'Dinner'];

/**
 * Normalizes a requestedMeals list to valid canonical MealSessions,
 * defaulting to all three meals if unspecified or empty.
 */
export function normalizeRequestedMeals(requestedMeals?: string[]): MealSession[] {
  if (!requestedMeals || requestedMeals.length === 0) {
    return [...ALL_MEAL_SESSIONS];
  }
  const normalized = ALL_MEAL_SESSIONS.filter((session) =>
    requestedMeals.some((m) => String(m || '').trim().toLowerCase() === session.toLowerCase())
  );
  return normalized.length > 0 ? normalized : [...ALL_MEAL_SESSIONS];
}

/**
 * Checks whether the given date falls on a Sunday in the local calendar.
 * Note: YYYY-MM-DD strings are parsed explicitly into local Y-M-D by parseDateFlexible.
 */
export function isSundayDate(dateInput?: string | Date): boolean {
  if (!dateInput) return false;
  const d = parseDateFlexible(dateInput);
  return d.getDay() === 0;
}

/**
 * Resolves the exact scheduled meals for a calendar date and customer plan:
 * - Sunday Rule: Stuvvy prepares and delivers ONLY Lunch on Sundays.
 * - Mon-Sat: Only meals included in customer's requestedMeals (or all 3 by default).
 */
export function getScheduledMealsForDate(
  dateInput: string | Date,
  requestedMeals?: string[]
): MealSession[] {
  const opted = normalizeRequestedMeals(requestedMeals);
  if (isSundayDate(dateInput)) {
    return opted.includes('Lunch') ? ['Lunch'] : [];
  }
  return opted;
}

/**
 * Minimal pause state shape consumed by helper utilities across client & server.
 */
export interface PauseStateLike {
  activePausedDates?: string[];
  pausedMealsByDate?: Record<string, MealSession[]>;
  pausedDatesDetails?: Array<{
    date: string;
    meals?: MealSession[];
    isFullDay?: boolean;
    performedBy?: 'customer' | 'admin';
    performerName?: string;
    pausedAt?: string;
    reason?: string;
  }>;
  requestedMeals?: MealSession[];
}

/**
 * Returns the exact list of paused MealSessions on dateStr.
 * Guarantees full backward compatibility: legacy full-day records lacking
 * pausedMealsByDate treat any date in activePausedDates as all scheduled meals paused.
 */
export function getPausedMealsForDate(
  pauseState: PauseStateLike | null | undefined,
  dateStr: string,
  requestedMeals?: string[]
): MealSession[] {
  if (!pauseState || !dateStr) return [];
  const scheduled = getScheduledMealsForDate(dateStr, requestedMeals || pauseState.requestedMeals);
  if (scheduled.length === 0) return [];

  const explicitMap = pauseState.pausedMealsByDate?.[dateStr];
  if (Array.isArray(explicitMap)) {
    return scheduled.filter((m) => explicitMap.includes(m));
  }

  const detail = pauseState.pausedDatesDetails?.find((d) => d.date === dateStr);
  if (detail && Array.isArray(detail.meals) && detail.meals.length > 0) {
    return scheduled.filter((m) => detail.meals!.includes(m));
  }

  if ((pauseState.activePausedDates || []).includes(dateStr)) {
    return [...scheduled];
  }

  return [];
}

/**
 * Checks whether a single meal session is paused on dateStr.
 */
export function isMealPausedOnDate(
  pauseState: PauseStateLike | null | undefined,
  dateStr: string,
  mealSession: MealSession,
  requestedMeals?: string[]
): boolean {
  const paused = getPausedMealsForDate(pauseState, dateStr, requestedMeals);
  return paused.includes(mealSession);
}

/**
 * Returns true ONLY if all scheduled meals on dateStr are paused.
 * Partial meal pauses (e.g., Lunch only on a 3-meal weekday) return false.
 */
export function isWholeDatePaused(
  pauseState: PauseStateLike | null | undefined,
  dateStr: string,
  requestedMeals?: string[]
): boolean {
  const scheduled = getScheduledMealsForDate(dateStr, requestedMeals || pauseState?.requestedMeals);
  if (scheduled.length === 0) return false;
  const paused = getPausedMealsForDate(pauseState, dateStr, requestedMeals);
  return scheduled.every((m) => paused.includes(m));
}

/**
 * Returns active (non-paused) scheduled meals remaining on dateStr.
 */
export function getActiveMealsForDate(
  pauseState: PauseStateLike | null | undefined,
  dateStr: string,
  requestedMeals?: string[]
): MealSession[] {
  const scheduled = getScheduledMealsForDate(dateStr, requestedMeals || pauseState?.requestedMeals);
  const paused = getPausedMealsForDate(pauseState, dateStr, requestedMeals);
  return scheduled.filter((m) => !paused.includes(m));
}

/**
 * Counts only fully-paused dates (where all scheduled meals on that date are paused),
 * so pausing a single meal never extends the subscription by an entire extra day.
 */
export function getFullPausedDaysCount(
  pauseState: PauseStateLike | null | undefined,
  requestedMeals?: string[]
): number {
  if (!pauseState) return 0;
  const candidateDates = new Set<string>([
    ...(pauseState.activePausedDates || []),
    ...Object.keys(pauseState.pausedMealsByDate || {}),
  ]);
  let fullCount = 0;
  for (const dateStr of candidateDates) {
    if (getPausedMealsForDate(pauseState, dateStr, requestedMeals).length === 0) continue;
    if (isWholeDatePaused(pauseState, dateStr, requestedMeals)) {
      fullCount++;
    }
  }
  return fullCount;
}

/**
 * Formats meal sessions cleanly for badges and audit trails.
 */
export function formatPausedMealsSummary(
  meals: MealSession[],
  dateStr?: string,
  requestedMeals?: string[]
): string {
  if (!meals || meals.length === 0) return 'None';
  if (dateStr) {
    const scheduled = getScheduledMealsForDate(dateStr, requestedMeals);
    if (scheduled.length > 0 && scheduled.every((m) => meals.includes(m))) {
      return isSundayDate(dateStr) ? 'Lunch Only (All Sunday)' : 'All Meals';
    }
  } else if (meals.length === ALL_MEAL_SESSIONS.length) {
    return 'All Meals';
  }
  return meals.join(', ');
}
