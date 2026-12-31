import fs from 'fs';
import path from 'path';
import os from 'os';
import { parseDateFlexible, formatDisplayDate, getPlanPauseLimit } from '@/utils/subscriptionUtils';
import { mutateDeliveryLogs, upsertDeliveryLogRecord } from '@/lib/deliveryStorage';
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
import { fetchGistJsonFile, patchGistJsonFile } from '@/lib/gistClient';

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
  const maxExtDays = getPlanPauseLimit(state.planName);
  const cappedFullPausedDays = Math.min(Math.max(0, fullPausedDays), Math.max(0, maxExtDays));
  const revisedEnd = baseEnd ? calculateExtendedEndDate(baseEnd, cappedFullPausedDays) : state.currentEndDate;
  const limitMeta = computePauseLimitStatus({
    planName: state.planName,
    originalStartDate: state.originalStartDate,
    originalEndDate: baseEnd,
    originalDurationDays: state.originalDurationDays,
    activePausedDates,
    fullPausedDays: cappedFullPausedDays,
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
  const parsed = await fetchGistJsonFile<any>({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: 'stuvvy_meal_pauses.json',
  });
  if (parsed && typeof parsed === 'object') {
    return {
      customers: parsed.customers || {},
      events: parsed.events || [],
    };
  }
  return null;
}

export async function savePauseStoreToCloud(store: PauseStoreData): Promise<boolean> {
  return patchGistJsonFile({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: 'stuvvy_meal_pauses.json',
    data: store,
  });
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

export interface BulkPauseTarget {
  customerMobile: string;
  customerName: string;
  planName: string;
  originalStartDate?: string;
  originalEndDate?: string;
  originalDurationDays?: number;
  requestedMeals?: string[];
}

export interface BulkPauseResultItem {
  customerMobile: string;
  customerName: string;
  status: 'paused' | 'skipped' | 'failed';
  pausedMeals: MealSession[];
  revisedEndDate?: string;
  message: string;
  state?: CustomerPauseState;
  event?: MealPauseEvent;
}

interface PendingLogSyncEntry {
  normMobile: string;
  customerName: string;
  planName: string;
  resolvedRequestedMeals: MealSession[];
  changedDates: string[];
  nextMealsByDate: Record<string, MealSession[]>;
  performedBy: 'customer' | 'admin';
  performerName: string;
  reason: string;
  nowIso: string;
}

/**
 * Atomically applies paused status markers into delivery logs across one or more customer pause mutations.
 */
async function syncPausedDatesToDeliveryLogs(entries: PendingLogSyncEntry[]): Promise<void> {
  if (entries.length === 0) return;
  try {
    await mutateDeliveryLogs((currentLogs) => {
      let workingLogs = [...currentLogs];
      let logsModified = false;

      for (const entry of entries) {
        for (const pDate of entry.changedDates) {
          const targetMeals = entry.nextMealsByDate[pDate] || [];
          const scheduled = getScheduledMealsForDate(pDate, entry.resolvedRequestedMeals);

          for (const session of scheduled) {
            if (!targetMeals.includes(session)) continue;
            const existingLog = workingLogs.find(
              (l) =>
                l.date === pDate &&
                normalizeMobile(l.customerMobile) === entry.normMobile &&
                l.mealSession === session
            );

            workingLogs = upsertDeliveryLogRecord(workingLogs, {
              ...(existingLog || {}),
              id: existingLog?.id || `LOG-${pDate}-${entry.normMobile}-${session.toLowerCase()}-paused`,
              date: pDate,
              customerName: entry.customerName,
              customerMobile: entry.normMobile,
              planName: entry.planName || existingLog?.planName || 'Standard Plan',
              deliveryAddress: existingLog?.deliveryAddress || 'Customer Subscription',
              mealSession: session,
              status: 'paused',
              issueReason: `Meal paused (${session}) by ${entry.performerName} (${entry.reason})`,
              markedBy: entry.performedBy,
              updatedAt: entry.nowIso,
            });
            logsModified = true;
          }
        }
      }

      return { nextLogs: logsModified ? workingLogs : currentLogs, result: logsModified };
    });
  } catch (syncErr) {
    console.error('Error synchronizing meal pause with deliveryStorage:', syncErr);
  }
}

/**
 * Mutates an in-memory PauseStoreData for a single customer without disk/Gist I/O.
 */
export function applyPauseMutationOnStore(
  store: PauseStoreData,
  params: {
    normMobile: string;
    customerName: string;
    planName: string;
    originalStartDate: string;
    originalEndDate: string;
    originalDurationDays: number;
    resolvedRequestedMeals: MealSession[];
    datesToPause?: string[];
    dateMeals?: Array<{ date: string; meals: string[] }>;
    mealsByDate?: Record<string, string[]>;
    replaceForDates?: boolean;
    performedBy: 'customer' | 'admin';
    performerName: string;
    performerId?: string;
    reason: string;
    note?: string;
    allowCutoffOverride?: boolean;
    allowLimitOverride?: boolean;
  }
): {
  success: boolean;
  statusCode?: number;
  code?: string;
  used?: number;
  limit?: number;
  remaining?: number;
  state: CustomerPauseState;
  event: MealPauseEvent;
  message: string;
  pausedMealsOnChangedDates: MealSession[];
  logSync?: PendingLogSyncEntry;
} {
  const {
    normMobile: norm,
    customerName,
    planName,
    originalStartDate,
    originalEndDate,
    originalDurationDays,
    resolvedRequestedMeals,
    datesToPause = [],
    dateMeals,
    mealsByDate,
    replaceForDates = false,
    performedBy,
    performerName,
    performerId,
    reason,
    note,
  } = params;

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

  if (
    originalStartDate &&
    baseRaw.originalStartDate &&
    originalStartDate > baseRaw.originalStartDate
  ) {
    baseRaw.originalStartDate = originalStartDate;
    if (originalEndDate) baseRaw.originalEndDate = originalEndDate;
    if (planName) baseRaw.planName = planName;
    if (originalDurationDays) baseRaw.originalDurationDays = originalDurationDays;
  }

  const existingState = normalizeCustomerPauseState(baseRaw, resolvedRequestedMeals);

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
      pausedMealsOnChangedDates: [],
    };
  }

  const validation = validatePauseRequestRules({
    planName: existingState.planName || planName,
    existingPausedDates: existingState.activePausedDates || [],
    requestedDates: Array.from(requestedMap.keys()),
    allowCutoffOverride: Boolean(params.allowCutoffOverride),
    allowLimitOverride: Boolean(params.allowLimitOverride),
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
      pausedMealsOnChangedDates: [],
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
      pausedMealsOnChangedDates: [],
    };
  }

  const nowIso = new Date().toISOString();
  const eventId = `PAUSE-EVT-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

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
  const effectivePlanName = existingState.planName || planName;
  const maxExtDays = getPlanPauseLimit(effectivePlanName);
  const cappedExtDays = Math.min(Math.max(0, fullPausedDays), Math.max(0, maxExtDays));
  const revisedEndDate = calculateExtendedEndDate(baseEnd, cappedExtDays);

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
    fullPausedDays: cappedExtDays,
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

  const newlyPausedMeals = Array.from(
    new Set(changedDates.flatMap((d) => changedByDate[d] || []))
  ) as MealSession[];
  const fullDayMsg =
    fullPausedDays > (existingState.fullPausedDays || 0)
      ? ` End date extended to ${formatDisplayDate(parseDateFlexible(revisedEndDate))}.`
      : ' Remaining meals on selected date(s) stay active for delivery.';

  return {
    success: true,
    state: updatedCustomerState,
    event,
    message: `Paused ${newlyPausedMeals.length} meal slot(s) (${summaryParts.join('; ')}).${fullDayMsg}`,
    pausedMealsOnChangedDates: newlyPausedMeals,
    logSync: {
      normMobile: norm,
      customerName,
      planName: updatedCustomerState.planName,
      resolvedRequestedMeals,
      changedDates,
      nextMealsByDate,
      performedBy,
      performerName,
      reason,
      nowIso,
    },
  };
}

/**
 * Core operation: Record a Meal-wise Pause Request (initiated by Customer or Admin).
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
  allowLimitOverride?: boolean;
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
  const norm = normalizeMobile(params.customerMobile);
  if (!norm) {
    throw new Error('Valid customer mobile number is required');
  }

  const resolvedRequestedMeals = await resolveCustomerRequestedMeals(
    norm,
    params.customerName,
    params.requestedMeals
  );

  const store = await getSavedPauseStore();
  const res = applyPauseMutationOnStore(store, {
    normMobile: norm,
    customerName: params.customerName,
    planName: params.planName,
    originalStartDate: params.originalStartDate,
    originalEndDate: params.originalEndDate,
    originalDurationDays: params.originalDurationDays || 7,
    resolvedRequestedMeals,
    datesToPause: params.datesToPause,
    dateMeals: params.dateMeals,
    mealsByDate: params.mealsByDate,
    replaceForDates: params.replaceForDates,
    performedBy: params.performedBy,
    performerName:
      params.performerName ||
      (params.performedBy === 'admin' ? 'Stuvvy Admin' : `Customer (${params.customerName})`),
    performerId: params.performerId,
    reason: params.reason || 'Personal Leave',
    note: params.note,
    allowCutoffOverride: params.allowCutoffOverride,
    allowLimitOverride: params.allowLimitOverride,
  });

  if (!res.success) {
    return {
      success: false,
      statusCode: res.statusCode,
      code: res.code,
      used: res.used,
      limit: res.limit,
      remaining: res.remaining,
      state: res.state,
      event: res.event,
      message: res.message,
    };
  }

  await savePauseStore(store);
  if (res.logSync) {
    await syncPausedDatesToDeliveryLogs([res.logSync]);
  }

  return {
    success: true,
    state: res.state,
    event: res.event,
    message: res.message,
  };
}

/**
 * Atomic Admin Bulk Pause: pauses either ALL meals or one chosen meal (`Breakfast` | `Lunch` | `Dinner`)
 * on a selected `pauseDate` across multiple selected customers in a single store & log sync write.
 */
export async function bulkRecordAdminMealPause(params: {
  pauseDate: string;
  mealScope: 'ALL' | MealSession;
  targets: BulkPauseTarget[];
  performerName?: string;
  reason?: string;
  note?: string;
  allowCutoffOverride?: boolean;
  allowLimitOverride?: boolean;
}): Promise<{
  success: boolean;
  statusCode?: number;
  error?: string;
  pauseDate: string;
  mealScope: 'ALL' | MealSession;
  pausedCount: number;
  skippedCount: number;
  failedCount: number;
  results: BulkPauseResultItem[];
  updatedCustomers: Record<string, CustomerPauseState>;
}> {
  const {
    pauseDate,
    mealScope,
    targets,
    performerName = 'Stuvvy Kitchen Admin',
    reason = 'Admin Bulk Pause',
    note,
    allowCutoffOverride = true,
    allowLimitOverride = false,
  } = params;

  const cleanDate = (pauseDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    return {
      success: false,
      statusCode: 400,
      error: 'Valid pause date (YYYY-MM-DD) is required.',
      pauseDate: cleanDate,
      mealScope,
      pausedCount: 0,
      skippedCount: 0,
      failedCount: 0,
      results: [],
      updatedCustomers: {},
    };
  }

  // Deduplicate targets by normalized 10-digit mobile cleanly
  const dedupedTargets = new Map<string, BulkPauseTarget>();
  for (const t of targets || []) {
    const mob = normalizeMobile(t?.customerMobile || '');
    if (mob.length === 10 && !dedupedTargets.has(mob)) {
      dedupedTargets.set(mob, { ...t, customerMobile: mob });
    }
  }

  if (dedupedTargets.size === 0) {
    return {
      success: false,
      statusCode: 400,
      error: 'Select at least one customer with a valid 10-digit mobile number.',
      pauseDate: cleanDate,
      mealScope,
      pausedCount: 0,
      skippedCount: 0,
      failedCount: 0,
      results: [],
      updatedCustomers: {},
    };
  }

  // Pre-fetch sheet customer preferences once so we never re-fetch in the batch loop
  let sheetRows: Array<{ mobileNo: string; name: string; requestedMeals?: string[] }> = [];
  try {
    const { allSubmissions, customers } = await fetchCustomersFromSource();
    sheetRows = [...(allSubmissions || []), ...(customers || [])].reverse();
  } catch {}

  const store = await getSavedPauseStore();
  const results: BulkPauseResultItem[] = [];
  const logSyncEntries: PendingLogSyncEntry[] = [];
  const updatedCustomers: Record<string, CustomerPauseState> = {};

  let pausedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (const [norm, target] of dedupedTargets.entries()) {
    let resolvedMeals: MealSession[];
    if (target.requestedMeals && target.requestedMeals.length > 0) {
      resolvedMeals = normalizeRequestedMeals(target.requestedMeals);
    } else {
      const sheetMatch = sheetRows.find(
        (r) =>
          normalizeMobile(r.mobileNo) === norm &&
          (!target.customerName || areCustomerNamesMatching(r.name, target.customerName))
      );
      resolvedMeals =
        sheetMatch?.requestedMeals && sheetMatch.requestedMeals.length > 0
          ? normalizeRequestedMeals(sheetMatch.requestedMeals)
          : [...ALL_MEAL_SESSIONS];
    }

    const scheduledForDate = getScheduledMealsForDate(cleanDate, resolvedMeals);
    const mealsToPause: MealSession[] =
      mealScope === 'ALL'
        ? scheduledForDate
        : scheduledForDate.filter((m) => m === mealScope);

    if (mealsToPause.length === 0) {
      skippedCount++;
      results.push({
        customerMobile: norm,
        customerName: target.customerName || 'Customer',
        status: 'skipped',
        pausedMeals: [],
        message: `${mealScope === 'ALL' ? 'No meals' : mealScope} scheduled on ${cleanDate}`,
      });
      continue;
    }

    const defaultDur = (target.planName || '').toLowerCase().includes('month')
      ? 30
      : (target.planName || '').toLowerCase().includes('week')
      ? 7
      : 1;

    const mutation = applyPauseMutationOnStore(store, {
      normMobile: norm,
      customerName: target.customerName || 'Customer',
      planName: target.planName || 'Standard Plan',
      originalStartDate: target.originalStartDate || cleanDate,
      originalEndDate: target.originalEndDate || cleanDate,
      originalDurationDays: target.originalDurationDays || defaultDur,
      resolvedRequestedMeals: resolvedMeals,
      dateMeals: [{ date: cleanDate, meals: mealsToPause }],
      performedBy: 'admin',
      performerName,
      reason,
      note,
      allowCutoffOverride,
      allowLimitOverride,
    });

    if (!mutation.success) {
      if (mutation.code === 'PAST_DATE_NOT_ALLOWED' || mutation.statusCode === 422) {
        failedCount++;
        results.push({
          customerMobile: norm,
          customerName: target.customerName || 'Customer',
          status: 'failed',
          pausedMeals: [],
          message: mutation.message,
        });
      } else {
        skippedCount++;
        results.push({
          customerMobile: norm,
          customerName: target.customerName || 'Customer',
          status: 'skipped',
          pausedMeals: [],
          message: mutation.message,
        });
      }
      continue;
    }

    pausedCount++;
    updatedCustomers[norm] = mutation.state;
    if (mutation.logSync) logSyncEntries.push(mutation.logSync);
    results.push({
      customerMobile: norm,
      customerName: target.customerName || 'Customer',
      status: 'paused',
      pausedMeals: mutation.pausedMealsOnChangedDates,
      revisedEndDate: mutation.state.currentEndDate,
      message: mutation.message,
      state: mutation.state,
      event: mutation.event,
    });
  }

  if (pausedCount > 0) {
    await savePauseStore(store);
    await syncPausedDatesToDeliveryLogs(logSyncEntries);
  }

  return {
    success: pausedCount > 0,
    statusCode: pausedCount === 0 && failedCount > 0 ? 422 : 200,
    pauseDate: cleanDate,
    mealScope,
    pausedCount,
    skippedCount,
    failedCount,
    results,
    updatedCustomers,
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
  const maxExtDays = getPlanPauseLimit(existingState.planName);
  const cappedExtDays = Math.min(Math.max(0, fullPausedDays), Math.max(0, maxExtDays));
  const revisedEndDate = calculateExtendedEndDate(baseEnd, cappedExtDays);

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

  // Sync ONLY resumed meal sessions back to pending atomically
  try {
    await mutateDeliveryLogs((currentLogs) => {
      let modified = false;
      const nextLogs = currentLogs.map((log) => {
        if (normalizeMobile(log.customerMobile) !== norm) return log;
        if (!resumedDates.includes(log.date)) return log;
        const resumedSessions = resumedByDateRecord[log.date] || [];
        if (!resumedSessions.includes(log.mealSession as MealSession)) return log;
        if (log.status !== 'paused') return log;
        modified = true;
        return {
          ...log,
          status: 'pending' as const,
          issueReason: undefined,
          recipientNote: `Meal resumed (${log.mealSession}) by ${performerName}`,
          updatedAt: nowIso,
        };
      });
      return { nextLogs: modified ? nextLogs : currentLogs, result: modified };
    });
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
