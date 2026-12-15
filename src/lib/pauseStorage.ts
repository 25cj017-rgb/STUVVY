import fs from 'fs';
import path from 'path';
import os from 'os';
import { parseDateFlexible, formatDisplayDate } from '@/utils/subscriptionUtils';
import { getSavedLogs, saveLogs } from '@/lib/deliveryStorage';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import {
  ALL_MEAL_SESSIONS,
  MealSession,
  getScheduledMealsForDate,
  isWholeDatePaused,
  isSundayDate,
  formatPausedMealsSummary,
  normalizeRequestedMeals,
} from '@/utils/mealScheduleUtils';
import { computePauseLimitStatus, validatePauseRequestRules } from '@/lib/pauseRules';

export type { MealSession };

/**
 * Audit event for every action performed in the Meal Pause & Extension System.
 */
export interface MealPauseEvent {
  id: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  subscriptionId?: string;
  planName: string;

  actionType:
    | 'customer_meal_pause'
    | 'admin_meal_pause'
    | 'pause_cancelled'
    | 'meals_resumed'
    | 'subscription_extended';

  performedBy: 'customer' | 'admin';
  performerName: string;
  performerId?: string;

  pausedDates: string[]; // YYYY-MM-DD format
  pausedMealsByDate?: Record<string, MealSession[]>;
  mealsSummary?: string;
  numberOfDays: number;

  originalStartDate: string;
  originalEndDate: string;
  previousEndDate: string;
  revisedEndDate: string;

  reason?: string;
  note?: string;
  status: 'confirmed' | 'cancelled';
  createdAt: string;
}

export interface PausedDateDetail {
  date: string; // YYYY-MM-DD
  meals?: MealSession[]; // Specific meals paused on this date
  isFullDay?: boolean; // True only if ALL scheduled meals on this date are paused
  performedBy: 'customer' | 'admin';
  performerName: string;
  pausedAt: string;
  reason?: string;
  eventId: string;
}

export interface CustomerPauseState {
  customerId: string;
  customerName: string;
  customerMobile: string;
  planName: string;
  requestedMeals?: MealSession[];

  originalStartDate: string;
  originalEndDate: string;
  currentEndDate: string;
  originalDurationDays: number;

  /** Count of full-day pauses (where ALL scheduled meals for that date are paused) triggering end-date extension */
  totalPausedDays: number;
  fullPausedDays?: number;
  totalPausedMeals?: number;
  pauseDaysUsed?: number;
  pause_days?: number;
  pauseLimit?: number;
  pauseDaysRemaining?: number;
  needsAdminReview?: boolean;
  originalStartDateDisplay?: string;
  originalEndDateDisplay?: string;
  extended_end_date?: string;
  currentEndDateDisplay?: string;
  activePausedDates: string[]; // Sorted YYYY-MM-DD dates with >= 1 paused meal
  pausedMealsByDate?: Record<string, MealSession[]>;
  pausedDatesDetails: PausedDateDetail[];

  events: MealPauseEvent[];
  updatedAt: string;
}

export interface PauseStoreData {
  customers: Record<string, CustomerPauseState>;
  events: MealPauseEvent[];
}

const REPO_PAUSE_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_meal_pauses.json');
const TMP_PAUSE_PATH = path.join(os.tmpdir(), 'stuvvy_meal_pauses.json');

const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyPauseStore: PauseStoreData | undefined;
}

/**
 * Calculates extended end date:
 * Only fully-paused days (all scheduled meals paused) extend the end date by +1 day each.
 */
export function calculateExtendedEndDate(
  originalEndDateStr: string,
  fullPausedDaysCount: number
): string {
  if (fullPausedDaysCount <= 0) return originalEndDateStr;

  const baseEnd = parseDateFlexible(originalEndDateStr);
  const extended = new Date(baseEnd.getFullYear(), baseEnd.getMonth(), baseEnd.getDate() + fullPausedDaysCount);
  return `${extended.getFullYear()}-${String(extended.getMonth() + 1).padStart(2, '0')}-${String(extended.getDate()).padStart(2, '0')}`;
}

export function normalizeMobile(m?: string): string {
  if (!m) return '';
  return m.replace(/\D/g, '').slice(-10);
}

/**
 * Normalizes any legacy or modern CustomerPauseState so consumers always get
 * consistent `pausedMealsByDate`, `fullPausedDays`, `totalPausedMeals`, and Sunday rules.
 */
export function normalizeCustomerPauseState(
  state: CustomerPauseState,
  overrideRequestedMeals?: string[]
): CustomerPauseState {
  const reqMeals = overrideRequestedMeals
    ? normalizeRequestedMeals(overrideRequestedMeals)
    : state.requestedMeals
    ? normalizeRequestedMeals(state.requestedMeals)
    : undefined;

  const map: Record<string, MealSession[]> = {};
  const existingMap = state.pausedMealsByDate || {};

  // Candidate dates from map + legacy activePausedDates + details
  const allDates = new Set<string>([
    ...Object.keys(existingMap),
    ...(state.activePausedDates || []),
  ]);

  const normalizedDetails: PausedDateDetail[] = [];

  for (const dateStr of Array.from(allDates).sort()) {
    const scheduled = getScheduledMealsForDate(dateStr, reqMeals);
    if (scheduled.length === 0) continue;

    const existingDetail = (state.pausedDatesDetails || []).find((d) => d.date === dateStr);
    let rawMeals: MealSession[] | undefined = Array.isArray(existingMap[dateStr])
      ? existingMap[dateStr]
      : existingDetail?.meals;

    // Legacy compatibility: if activePausedDates had this date with no meal array, treat all scheduled meals as paused
    if (!rawMeals && (state.activePausedDates || []).includes(dateStr)) {
      rawMeals = [...scheduled];
    }

    const validMeals = scheduled.filter((m) => (rawMeals || []).includes(m));
    if (validMeals.length === 0) continue;

    map[dateStr] = validMeals;
    const fullDay = scheduled.every((m) => validMeals.includes(m));

    normalizedDetails.push({
      date: dateStr,
      meals: validMeals,
      isFullDay: fullDay,
      performedBy: existingDetail?.performedBy || 'customer',
      performerName: existingDetail?.performerName || state.customerName || 'Customer',
      pausedAt: existingDetail?.pausedAt || state.updatedAt || new Date().toISOString(),
      reason: existingDetail?.reason,
      eventId: existingDetail?.eventId || 'LEGACY-MIGRATED',
    });
  }

  const activePausedDates = Object.keys(map).sort();
  let fullPausedDays = 0;
  let totalPausedMeals = 0;
  for (const d of activePausedDates) {
    const meals = map[d] || [];
    totalPausedMeals += meals.length;
    if (isWholeDatePaused({ pausedMealsByDate: map, requestedMeals: reqMeals }, d, reqMeals)) {
      fullPausedDays++;
    }
  }

  const baseEnd = state.originalEndDate || state.currentEndDate;
  const revisedEnd = baseEnd ? calculateExtendedEndDate(baseEnd, fullPausedDays) : state.currentEndDate;
  const limitMeta = computePauseLimitStatus({
    planName: state.planName,
    originalStartDate: state.originalStartDate,
    originalEndDate: baseEnd,
    originalDurationDays: state.originalDurationDays,
    activePausedDates,
    fullPausedDays,
  });

  return {
    ...state,
    requestedMeals: reqMeals,
    activePausedDates,
    pausedMealsByDate: map,
    pausedDatesDetails: normalizedDetails,
    fullPausedDays,
    totalPausedDays: fullPausedDays,
    totalPausedMeals,
    pauseDaysUsed: limitMeta.pauseDaysUsed,
    pause_days: limitMeta.pauseDaysUsed,
    pauseLimit: limitMeta.pauseLimit,
    pauseDaysRemaining: limitMeta.pauseDaysRemaining,
    needsAdminReview: limitMeta.needsAdminReview,
    originalStartDateDisplay: limitMeta.originalStartDateDisplay,
    originalEndDateDisplay: limitMeta.originalEndDateDisplay,
    extended_end_date: limitMeta.extendedEndDateDisplay,
    currentEndDateDisplay: limitMeta.extendedEndDateDisplay,
    currentEndDate: revisedEnd || limitMeta.extendedEndDateIso || state.currentEndDate,
  };
}

export async function fetchPauseStoreFromCloud(): Promise<PauseStoreData | null> {
  if (!GIST_ID) return null;
  try {
    const headers: Record<string, string> = {
      'User-Agent': 'Stuvvy-App',
      Accept: 'application/vnd.github.v3+json',
    };
    if (GITHUB_TOKEN) {
      headers['Authorization'] = `token ${GITHUB_TOKEN}`;
    }

    const res = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      headers,
      cache: 'no-store',
    });

    if (res.ok) {
      const data = await res.json();
      const file = data?.files?.['stuvvy_meal_pauses.json'];
      if (file && file.content) {
        const parsed = JSON.parse(file.content);
        if (parsed && typeof parsed === 'object') {
          return {
            customers: parsed.customers || {},
            events: parsed.events || [],
          };
        }
      }
    }
  } catch (err) {
    console.warn('Notice: Could not fetch pause store from GitHub Gist:', err);
  }
  return null;
}

export async function savePauseStoreToCloud(store: PauseStoreData): Promise<boolean> {
  if (!GIST_ID || !GITHUB_TOKEN) return false;
  try {
    const res = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      method: 'PATCH',
      headers: {
        'User-Agent': 'Stuvvy-App',
        Authorization: `token ${GITHUB_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        files: {
          'stuvvy_meal_pauses.json': {
            content: JSON.stringify(store, null, 2),
          },
        },
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn('Notice: Could not save pause store to GitHub Gist:', err);
    return false;
  }
}

export async function getSavedPauseStore(): Promise<PauseStoreData> {
  const cloudStore = await fetchPauseStoreFromCloud();
  if (cloudStore) {
    globalThis.__stuvvyPauseStore = cloudStore;
    try {
      fs.writeFileSync(TMP_PAUSE_PATH, JSON.stringify(cloudStore, null, 2), 'utf-8');
    } catch {}
    return cloudStore;
  }

  if (globalThis.__stuvvyPauseStore && typeof globalThis.__stuvvyPauseStore === 'object') {
    return globalThis.__stuvvyPauseStore;
  }

  try {
    if (fs.existsSync(TMP_PAUSE_PATH)) {
      const raw = fs.readFileSync(TMP_PAUSE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const store: PauseStoreData = {
          customers: parsed.customers || {},
          events: parsed.events || [],
        };
        globalThis.__stuvvyPauseStore = store;
        return store;
      }
    }
  } catch {}

  try {
    if (fs.existsSync(REPO_PAUSE_PATH)) {
      const raw = fs.readFileSync(REPO_PAUSE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const store: PauseStoreData = {
          customers: parsed.customers || {},
          events: parsed.events || [],
        };
        globalThis.__stuvvyPauseStore = store;
        return store;
      }
    }
  } catch {}

  const fresh: PauseStoreData = { customers: {}, events: [] };
  globalThis.__stuvvyPauseStore = fresh;
  return fresh;
}

export async function savePauseStore(store: PauseStoreData): Promise<void> {
  globalThis.__stuvvyPauseStore = store;
  const json = JSON.stringify(store, null, 2);

  try {
    fs.writeFileSync(TMP_PAUSE_PATH, json, 'utf-8');
  } catch {}

  try {
    fs.writeFileSync(REPO_PAUSE_PATH, json, 'utf-8');
  } catch {}

  await savePauseStoreToCloud(store);
}

export async function getCustomerPauseState(
  mobile: string,
  customerName: string = '',
  planName: string = '',
  originalStartDateStr: string = '',
  originalEndDateStr: string = '',
  originalDurationDays: number = 7
): Promise<CustomerPauseState> {
  const norm = normalizeMobile(mobile);
  const store = await getSavedPauseStore();

  if (store.customers[norm]) {
    return normalizeCustomerPauseState(store.customers[norm]);
  }

  return {
    customerId: norm,
    customerName: customerName || norm,
    customerMobile: norm,
    planName: planName || 'Standard Plan',
    originalStartDate: originalStartDateStr,
    originalEndDate: originalEndDateStr,
    currentEndDate: originalEndDateStr,
    originalDurationDays,
    totalPausedDays: 0,
    fullPausedDays: 0,
    totalPausedMeals: 0,
    activePausedDates: [],
    pausedMealsByDate: {},
    pausedDatesDetails: [],
    events: [],
    updatedAt: new Date().toISOString(),
  };
}

async function resolveCustomerRequestedMeals(
  normMobile: string,
  customerName: string,
  explicitMeals?: string[]
): Promise<MealSession[]> {
  if (explicitMeals && explicitMeals.length > 0) {
    return normalizeRequestedMeals(explicitMeals);
  }
  try {
    const { allSubmissions, customers } = await fetchCustomersFromSource();
    const list = [...(allSubmissions || []), ...(customers || [])].reverse();
    const matched = list.find(
      (r) =>
        normalizeMobile(r.mobileNo) === normMobile &&
        (!customerName || areCustomerNamesMatching(r.name, customerName))
    );
    if (matched?.requestedMeals && matched.requestedMeals.length > 0) {
      return normalizeRequestedMeals(matched.requestedMeals);
    }
  } catch {}
  return [...ALL_MEAL_SESSIONS];
}

/**
 * Core operation: Record a Meal-wise Pause Request (initiated by Customer or Admin).
 * Supports per-date meal lists (`dateMeals` / `mealsByDate`) as well as legacy `datesToPause`.
 * Strictly enforces customer requestedMeals AND Sunday Lunch-Only rule.
 */
export async function recordMealPause(params: {
  customerMobile: string;
  customerName: string;
  planName: string;
  originalStartDate: string;
  originalEndDate: string;
  originalDurationDays?: number;
  requestedMeals?: string[];
  datesToPause?: string[];
  dateMeals?: Array<{ date: string; meals: string[] }>;
  mealsByDate?: Record<string, string[]>;
  replaceForDates?: boolean;
  performedBy: 'customer' | 'admin';
  performerName?: string;
  performerId?: string;
  reason?: string;
  note?: string;
  allowCutoffOverride?: boolean;
}): Promise<{
  success: boolean;
  statusCode?: number;
  code?: string;
  used?: number;
  limit?: number;
  remaining?: number;
  state: CustomerPauseState;
  event: MealPauseEvent;
  message: string;
}> {
  const {
    customerMobile,
    customerName,
    planName,
    originalStartDate,
    originalEndDate,
    originalDurationDays = 7,
    requestedMeals,
    datesToPause = [],
    dateMeals,
    mealsByDate,
    replaceForDates = false,
    performedBy,
    performerName = performedBy === 'admin' ? 'Stuvvy Admin' : `Customer (${customerName})`,
    performerId,
    reason = 'Personal Leave',
    note,
  } = params;

  const norm = normalizeMobile(customerMobile);
  if (!norm) {
    throw new Error('Valid customer mobile number is required');
  }

  const resolvedRequestedMeals = await resolveCustomerRequestedMeals(
    norm,
    customerName,
    requestedMeals
  );

  const store = await getSavedPauseStore();
  const baseRaw: CustomerPauseState = store.customers[norm] || {
    customerId: norm,
    customerName,
    customerMobile: norm,
    planName,
    requestedMeals: resolvedRequestedMeals,
    originalStartDate,
    originalEndDate,
    currentEndDate: originalEndDate,
    originalDurationDays,
    totalPausedDays: 0,
    fullPausedDays: 0,
    totalPausedMeals: 0,
    activePausedDates: [],
    pausedMealsByDate: {},
    pausedDatesDetails: [],
    events: [],
    updatedAt: new Date().toISOString(),
  };

  const existingState = normalizeCustomerPauseState(baseRaw, resolvedRequestedMeals);

  // Build normalized date -> requested meals map from whichever input format was passed
  const requestedMap = new Map<string, MealSession[]>();
  if (Array.isArray(dateMeals) && dateMeals.length > 0) {
    for (const entry of dateMeals) {
      const d = (entry?.date || '').trim();
      if (!d) continue;
      const valid = getScheduledMealsForDate(d, resolvedRequestedMeals).filter((m) =>
        (entry.meals || []).some((rm) => String(rm).trim().toLowerCase() === m.toLowerCase())
      );
      if (valid.length > 0) requestedMap.set(d, valid);
    }
  } else if (mealsByDate && Object.keys(mealsByDate).length > 0) {
    for (const [dateStr, mList] of Object.entries(mealsByDate)) {
      const d = dateStr.trim();
      if (!d) continue;
      const valid = getScheduledMealsForDate(d, resolvedRequestedMeals).filter((m) =>
        (mList || []).some((rm) => String(rm).trim().toLowerCase() === m.toLowerCase())
      );
      if (valid.length > 0) requestedMap.set(d, valid);
    }
  } else {
    for (const dateStr of datesToPause) {
      const d = (dateStr || '').trim();
      if (!d) continue;
      const scheduled = getScheduledMealsForDate(d, resolvedRequestedMeals);
      if (scheduled.length > 0) requestedMap.set(d, scheduled);
    }
  }

  if (requestedMap.size === 0) {
    return {
      success: false,
      statusCode: 422,
      code: 'NO_MEALS_SELECTED',
      state: existingState,
      event: {} as any,
      message: 'No eligible scheduled meals selected to pause (Sundays serve Lunch only).',
    };
  }

  // Enforce backend Monthly 5-day pause limit, no past dates, and same-day cutoff (returns 422 on violation)
  const validation = validatePauseRequestRules({
    planName: existingState.planName || planName,
    existingPausedDates: existingState.activePausedDates || [],
    requestedDates: Array.from(requestedMap.keys()),
    allowCutoffOverride: Boolean(params.allowCutoffOverride),
  });

  if (!validation.ok) {
    return {
      success: false,
      statusCode: validation.statusCode,
      code: validation.code,
      used: validation.used,
      limit: validation.limit,
      remaining: validation.remaining,
      state: existingState,
      event: {} as any,
      message: validation.error,
    };
  }

  const nextMealsByDate: Record<string, MealSession[]> = {
    ...(existingState.pausedMealsByDate || {}),
  };
  const changedByDate: Record<string, MealSession[]> = {};

  for (const [dateStr, mealsToAdd] of requestedMap.entries()) {
    const scheduled = getScheduledMealsForDate(dateStr, resolvedRequestedMeals);
    const prevMeals = nextMealsByDate[dateStr] || [];

    const combined = replaceForDates
      ? scheduled.filter((m) => mealsToAdd.includes(m))
      : scheduled.filter((m) => prevMeals.includes(m) || mealsToAdd.includes(m));

    const added = mealsToAdd.filter((m) => !prevMeals.includes(m));
    if (added.length > 0 || (replaceForDates && combined.join(',') !== prevMeals.join(','))) {
      if (combined.length > 0) {
        nextMealsByDate[dateStr] = combined;
      } else {
        delete nextMealsByDate[dateStr];
      }
      changedByDate[dateStr] = added.length > 0 ? added : combined;
    }
  }

  const changedDates = Object.keys(changedByDate).sort();
  if (changedDates.length === 0) {
    return {
      success: false,
      state: existingState,
      event: {} as any,
      message: 'All selected meal(s) on those date(s) are already paused.',
    };
  }

  const nowIso = new Date().toISOString();
  const eventId = `PAUSE-EVT-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

  // Update per-date detail objects cleanly without duplicate entries
  const detailMap = new Map<string, PausedDateDetail>();
  for (const d of existingState.pausedDatesDetails || []) {
    detailMap.set(d.date, d);
  }
  for (const dateStr of changedDates) {
    const pausedList = nextMealsByDate[dateStr] || [];
    if (pausedList.length === 0) {
      detailMap.delete(dateStr);
      continue;
    }
    const scheduled = getScheduledMealsForDate(dateStr, resolvedRequestedMeals);
    detailMap.set(dateStr, {
      date: dateStr,
      meals: pausedList,
      isFullDay: scheduled.length > 0 && scheduled.every((m) => pausedList.includes(m)),
      performedBy,
      performerName,
      pausedAt: nowIso,
      reason,
      eventId,
    });
  }

  const updatedActiveDates = Object.keys(nextMealsByDate).sort();
  let fullPausedDays = 0;
  let totalPausedMeals = 0;
  for (const d of updatedActiveDates) {
    const mList = nextMealsByDate[d] || [];
    totalPausedMeals += mList.length;
    if (isWholeDatePaused({ pausedMealsByDate: nextMealsByDate, requestedMeals: resolvedRequestedMeals }, d, resolvedRequestedMeals)) {
      fullPausedDays++;
    }
  }

  const baseEnd = existingState.originalEndDate || originalEndDate;
  const previousEnd = existingState.currentEndDate || baseEnd;
  const revisedEndDate = calculateExtendedEndDate(baseEnd, fullPausedDays);

  const summaryParts = changedDates.map(
    (d) => `${d}: ${formatPausedMealsSummary(changedByDate[d], d, resolvedRequestedMeals)}`
  );

  const event: MealPauseEvent = {
    id: eventId,
    customerId: norm,
    customerName,
    customerMobile: norm,
    planName: existingState.planName || planName,
    actionType: performedBy === 'admin' ? 'admin_meal_pause' : 'customer_meal_pause',
    performedBy,
    performerName,
    performerId,
    pausedDates: changedDates,
    pausedMealsByDate: changedByDate,
    mealsSummary: summaryParts.join(' | '),
    numberOfDays: changedDates.length,
    originalStartDate: existingState.originalStartDate || originalStartDate,
    originalEndDate: baseEnd,
    previousEndDate: previousEnd,
    revisedEndDate,
    reason,
    note,
    status: 'confirmed',
    createdAt: nowIso,
  };

  const limitMeta = computePauseLimitStatus({
    planName: existingState.planName || planName,
    originalStartDate: existingState.originalStartDate || originalStartDate,
    originalEndDate: baseEnd,
    originalDurationDays: existingState.originalDurationDays || originalDurationDays,
    activePausedDates: updatedActiveDates,
    fullPausedDays,
  });

  const updatedCustomerState: CustomerPauseState = {
    ...existingState,
    customerName,
    planName: existingState.planName || planName,
    requestedMeals: resolvedRequestedMeals,
    originalStartDate: existingState.originalStartDate || originalStartDate,
    originalEndDate: baseEnd,
    currentEndDate: revisedEndDate,
    totalPausedDays: fullPausedDays,
    fullPausedDays,
    totalPausedMeals,
    pauseDaysUsed: limitMeta.pauseDaysUsed,
    pause_days: limitMeta.pauseDaysUsed,
    pauseLimit: limitMeta.pauseLimit,
    pauseDaysRemaining: limitMeta.pauseDaysRemaining,
    needsAdminReview: limitMeta.needsAdminReview,
    originalStartDateDisplay: limitMeta.originalStartDateDisplay,
    originalEndDateDisplay: limitMeta.originalEndDateDisplay,
    extended_end_date: limitMeta.extendedEndDateDisplay,
    currentEndDateDisplay: limitMeta.extendedEndDateDisplay,
    activePausedDates: updatedActiveDates,
    pausedMealsByDate: nextMealsByDate,
    pausedDatesDetails: Array.from(detailMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    events: [event, ...existingState.events],
    updatedAt: nowIso,
  };

  store.customers[norm] = updatedCustomerState;
  store.events.unshift(event);
  await savePauseStore(store);

  // Sync ONLY the newly paused meal sessions to deliveryStorage (never touching remaining active meals!)
  try {
    const deliveryLogs = await getSavedLogs();
    let logsModified = false;

    for (const pDate of changedDates) {
      const targetMeals = nextMealsByDate[pDate] || [];
      const scheduled = getScheduledMealsForDate(pDate, resolvedRequestedMeals);

      for (const session of scheduled) {
        const shouldPause = targetMeals.includes(session);
        const existingLog = deliveryLogs.find(
          (l) =>
            l.date === pDate &&
            normalizeMobile(l.customerMobile) === norm &&
            l.mealSession === session
        );

        if (shouldPause) {
          if (existingLog) {
            existingLog.status = 'paused';
            existingLog.issueReason = `Meal paused (${session}) by ${performerName} (${reason})`;
            existingLog.markedBy = performedBy;
            existingLog.updatedAt = nowIso;
          } else {
            deliveryLogs.push({
              id: `LOG-${pDate}-${norm}-${session.toLowerCase()}-paused`,
              date: pDate,
              customerName,
              customerMobile: norm,
              planName: existingState.planName || planName,
              deliveryAddress: 'Customer Subscription',
              mealSession: session,
              status: 'paused',
              issueReason: `Meal paused (${session}) by ${performerName} (${reason})`,
              markedBy: performedBy,
              updatedAt: nowIso,
            });
          }
          logsModified = true;
        }
      }
    }

    if (logsModified) {
      await saveLogs(deliveryLogs);
    }
  } catch (syncErr) {
    console.error('Error synchronizing meal pause with deliveryStorage:', syncErr);
  }

  const totalNewlyPausedMeals = changedDates.reduce((sum, d) => sum + (changedByDate[d]?.length || 0), 0);
  const fullDayMsg =
    fullPausedDays > (existingState.fullPausedDays || 0)
      ? ` End date extended to ${formatDisplayDate(parseDateFlexible(revisedEndDate))}.`
      : ' Remaining meals on selected date(s) stay active for delivery.';

  return {
    success: true,
    state: updatedCustomerState,
    event,
    message: `Paused ${totalNewlyPausedMeals} meal slot(s) (${summaryParts.join('; ')}).${fullDayMsg}`,
  };
}

/**
 * Core operation: Unpause / Resume specific meals or full dates.
 */
export async function cancelMealPause(params: {
  customerMobile: string;
  datesToResume?: string[];
  dateMeals?: Array<{ date: string; meals: string[] }>;
  mealsByDate?: Record<string, string[]>;
  performedBy: 'customer' | 'admin';
  performerName?: string;
  reason?: string;
}): Promise<{
  success: boolean;
  state: CustomerPauseState;
  event: MealPauseEvent;
  message: string;
}> {
  const {
    customerMobile,
    datesToResume = [],
    dateMeals,
    mealsByDate,
    performedBy,
    performerName = performedBy === 'admin' ? 'Stuvvy Admin' : 'Customer',
    reason = 'Meals Resumed',
  } = params;

  const norm = normalizeMobile(customerMobile);
  const store = await getSavedPauseStore();
  const existingRaw = store.customers[norm];

  if (!existingRaw) {
    throw new Error('No active subscription pause records found for this customer');
  }

  const existingState = normalizeCustomerPauseState(existingRaw);
  const nextMealsByDate: Record<string, MealSession[]> = {
    ...(existingState.pausedMealsByDate || {}),
  };

  // Resolve exact meals to resume per date
  const resumeMap = new Map<string, MealSession[]>();
  if (Array.isArray(dateMeals) && dateMeals.length > 0) {
    for (const entry of dateMeals) {
      const d = (entry?.date || '').trim();
      if (!d || !nextMealsByDate[d]) continue;
      const matches = (nextMealsByDate[d] || []).filter((m) =>
        (entry.meals || []).some((rm) => String(rm).trim().toLowerCase() === m.toLowerCase())
      );
      if (matches.length > 0) resumeMap.set(d, matches);
    }
  } else if (mealsByDate && Object.keys(mealsByDate).length > 0) {
    for (const [dateStr, mList] of Object.entries(mealsByDate)) {
      const d = dateStr.trim();
      if (!d || !nextMealsByDate[d]) continue;
      const matches = (nextMealsByDate[d] || []).filter((m) =>
        (mList || []).some((rm) => String(rm).trim().toLowerCase() === m.toLowerCase())
      );
      if (matches.length > 0) resumeMap.set(d, matches);
    }
  } else {
    for (const d of datesToResume) {
      const trimmed = (d || '').trim();
      if (trimmed && nextMealsByDate[trimmed]?.length) {
        resumeMap.set(trimmed, [...nextMealsByDate[trimmed]]);
      }
    }
  }

  const resumedDates = Array.from(resumeMap.keys()).sort();
  if (resumedDates.length === 0) {
    return {
      success: false,
      state: existingState,
      event: {} as any,
      message: 'No matching paused meals found to resume.',
    };
  }

  const resumedByDateRecord: Record<string, MealSession[]> = {};
  const detailMap = new Map<string, PausedDateDetail>();
  for (const d of existingState.pausedDatesDetails || []) {
    detailMap.set(d.date, d);
  }

  const nowIso = new Date().toISOString();
  const eventId = `RESUME-EVT-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

  for (const d of resumedDates) {
    const toRemove = resumeMap.get(d) || [];
    resumedByDateRecord[d] = toRemove;
    const remainingMeals = (nextMealsByDate[d] || []).filter((m) => !toRemove.includes(m));
    if (remainingMeals.length === 0) {
      delete nextMealsByDate[d];
      detailMap.delete(d);
    } else {
      nextMealsByDate[d] = remainingMeals;
      const prevDet = detailMap.get(d);
      const scheduled = getScheduledMealsForDate(d, existingState.requestedMeals);
      detailMap.set(d, {
        date: d,
        meals: remainingMeals,
        isFullDay: scheduled.length > 0 && scheduled.every((m) => remainingMeals.includes(m)),
        performedBy: prevDet?.performedBy || performedBy,
        performerName: prevDet?.performerName || performerName,
        pausedAt: prevDet?.pausedAt || nowIso,
        reason: prevDet?.reason,
        eventId: prevDet?.eventId || eventId,
      });
    }
  }

  const remainingActiveDates = Object.keys(nextMealsByDate).sort();
  let fullPausedDays = 0;
  let totalPausedMeals = 0;
  for (const d of remainingActiveDates) {
    const mList = nextMealsByDate[d] || [];
    totalPausedMeals += mList.length;
    if (isWholeDatePaused({ pausedMealsByDate: nextMealsByDate, requestedMeals: existingState.requestedMeals }, d, existingState.requestedMeals)) {
      fullPausedDays++;
    }
  }

  const baseEnd = existingState.originalEndDate;
  const previousEnd = existingState.currentEndDate;
  const revisedEndDate = calculateExtendedEndDate(baseEnd, fullPausedDays);

  const summaryParts = resumedDates.map(
    (d) => `${d}: ${formatPausedMealsSummary(resumedByDateRecord[d], d, existingState.requestedMeals)}`
  );

  const event: MealPauseEvent = {
    id: eventId,
    customerId: norm,
    customerName: existingState.customerName,
    customerMobile: norm,
    planName: existingState.planName,
    actionType: 'meals_resumed',
    performedBy,
    performerName,
    pausedDates: resumedDates,
    pausedMealsByDate: resumedByDateRecord,
    mealsSummary: summaryParts.join(' | '),
    numberOfDays: resumedDates.length,
    originalStartDate: existingState.originalStartDate,
    originalEndDate: baseEnd,
    previousEndDate: previousEnd,
    revisedEndDate,
    reason,
    status: 'confirmed',
    createdAt: nowIso,
  };

  const updatedLimitMeta = computePauseLimitStatus({
    planName: existingState.planName,
    originalStartDate: existingState.originalStartDate,
    originalEndDate: baseEnd,
    originalDurationDays: existingState.originalDurationDays,
    activePausedDates: remainingActiveDates,
    fullPausedDays,
  });

  const updatedState: CustomerPauseState = {
    ...existingState,
    currentEndDate: revisedEndDate,
    totalPausedDays: fullPausedDays,
    fullPausedDays,
    totalPausedMeals,
    pauseDaysUsed: updatedLimitMeta.pauseDaysUsed,
    pause_days: updatedLimitMeta.pauseDaysUsed,
    pauseLimit: updatedLimitMeta.pauseLimit,
    pauseDaysRemaining: updatedLimitMeta.pauseDaysRemaining,
    needsAdminReview: updatedLimitMeta.needsAdminReview,
    originalStartDateDisplay: updatedLimitMeta.originalStartDateDisplay,
    originalEndDateDisplay: updatedLimitMeta.originalEndDateDisplay,
    extended_end_date: updatedLimitMeta.extendedEndDateDisplay,
    currentEndDateDisplay: updatedLimitMeta.extendedEndDateDisplay,
    activePausedDates: remainingActiveDates,
    pausedMealsByDate: nextMealsByDate,
    pausedDatesDetails: Array.from(detailMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    events: [event, ...existingState.events],
    updatedAt: nowIso,
  };

  store.customers[norm] = updatedState;
  store.events.unshift(event);
  await savePauseStore(store);

  // Sync ONLY resumed meal sessions back to pending
  try {
    const deliveryLogs = await getSavedLogs();
    let modified = false;

    for (const rDate of resumedDates) {
      const resumedSessions = resumedByDateRecord[rDate] || [];
      const matchingLogs = deliveryLogs.filter(
        (l) =>
          l.date === rDate &&
          normalizeMobile(l.customerMobile) === norm &&
          resumedSessions.includes(l.mealSession as MealSession)
      );

      for (const log of matchingLogs) {
        if (log.status === 'paused') {
          log.status = 'pending';
          log.issueReason = undefined;
          log.recipientNote = `Meal resumed (${log.mealSession}) by ${performerName}`;
          log.updatedAt = nowIso;
          modified = true;
        }
      }
    }

    if (modified) {
      await saveLogs(deliveryLogs);
    }
  } catch (syncErr) {
    console.error('Error synchronizing resume with deliveryStorage:', syncErr);
  }

  return {
    success: true,
    state: updatedState,
    event,
    message: `Resumed (${summaryParts.join('; ')}). Subscription validity: ${formatDisplayDate(parseDateFlexible(revisedEndDate))}.`,
  };
}
