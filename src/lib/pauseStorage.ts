import fs from 'fs';
import path from 'path';
import os from 'os';
import { parseDateFlexible, formatDisplayDate } from '@/utils/subscriptionUtils';
import { getSavedLogs, saveLogs, DeliveryLogItem } from '@/lib/deliveryStorage';

/**
 * Audit event for every action performed in the Meal Pause & Extension System.
 */
export interface MealPauseEvent {
  id: string; // e.g. "PAUSE-EVT-1733000000000-abcd"
  customerId: string; // Normalized 10-digit mobile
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
  performerName: string; // e.g. "Customer (Yamuna)" or "Stuvvy Admin"
  performerId?: string;

  pausedDates: string[]; // YYYY-MM-DD format
  numberOfDays: number;

  originalStartDate: string;
  originalEndDate: string;
  previousEndDate: string;
  revisedEndDate: string;

  reason?: string; // "Personal Leave", "Native Visit", "Holiday", "Emergency", etc.
  note?: string;
  status: 'confirmed' | 'cancelled';
  createdAt: string; // ISO string
}

export interface PausedDateDetail {
  date: string; // YYYY-MM-DD
  performedBy: 'customer' | 'admin';
  performerName: string;
  pausedAt: string;
  reason?: string;
  eventId: string;
}

export interface CustomerPauseState {
  customerId: string; // Normalized 10-digit mobile
  customerName: string;
  customerMobile: string;
  planName: string;

  originalStartDate: string; // YYYY-MM-DD or display string
  originalEndDate: string;
  currentEndDate: string; // Extended end date
  originalDurationDays: number;

  totalPausedDays: number; // Count of unique active paused dates
  activePausedDates: string[]; // Sorted YYYY-MM-DD strings
  pausedDatesDetails: PausedDateDetail[];

  events: MealPauseEvent[];
  updatedAt: string;
}

export interface PauseStoreData {
  customers: Record<string, CustomerPauseState>; // keyed by 10-digit mobile
  events: MealPauseEvent[]; // Global audit log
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
 * Normalize mobile to 10 digits
 */
export function normalizeMobile(m?: string): string {
  if (!m) return '';
  return m.replace(/\D/g, '').slice(-10);
}

// 1. Fetch from GitHub Gist Cloud Store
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

// 2. Save to GitHub Gist Cloud Store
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

// 3. Read store with multi-layer persistence
export async function getSavedPauseStore(): Promise<PauseStoreData> {
  // A. Check cloud gist first for global sync
  const cloudStore = await fetchPauseStoreFromCloud();
  if (cloudStore) {
    globalThis.__stuvvyPauseStore = cloudStore;
    try {
      fs.writeFileSync(TMP_PAUSE_PATH, JSON.stringify(cloudStore, null, 2), 'utf-8');
    } catch {}
    return cloudStore;
  }

  // B. In-memory cache
  if (globalThis.__stuvvyPauseStore && typeof globalThis.__stuvvyPauseStore === 'object') {
    return globalThis.__stuvvyPauseStore;
  }

  // C. Writable /tmp container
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

  // D. Repo file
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

  // Initial empty store
  const fresh: PauseStoreData = { customers: {}, events: [] };
  globalThis.__stuvvyPauseStore = fresh;
  return fresh;
}

// 4. Save store with multi-layer persistence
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

/**
 * Get or initialize customer pause state
 */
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
    return store.customers[norm];
  }

  // Initialize fresh state
  const fresh: CustomerPauseState = {
    customerId: norm,
    customerName: customerName || norm,
    customerMobile: norm,
    planName: planName || 'Standard Plan',
    originalStartDate: originalStartDateStr,
    originalEndDate: originalEndDateStr,
    currentEndDate: originalEndDateStr,
    originalDurationDays,
    totalPausedDays: 0,
    activePausedDates: [],
    pausedDatesDetails: [],
    events: [],
    updatedAt: new Date().toISOString(),
  };

  return fresh;
}

/**
 * Core operation: Record a Meal Pause Request (initiated by Customer or Admin)
 */
export async function recordMealPause(params: {
  customerMobile: string;
  customerName: string;
  planName: string;
  originalStartDate: string;
  originalEndDate: string;
  originalDurationDays?: number;
  datesToPause: string[]; // YYYY-MM-DD
  performedBy: 'customer' | 'admin';
  performerName?: string;
  performerId?: string;
  reason?: string;
  note?: string;
}): Promise<{
  success: boolean;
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
    datesToPause,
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

  const store = await getSavedPauseStore();
  const existingState = store.customers[norm] || {
    customerId: norm,
    customerName,
    customerMobile: norm,
    planName,
    originalStartDate,
    originalEndDate,
    currentEndDate: originalEndDate,
    originalDurationDays,
    totalPausedDays: 0,
    activePausedDates: [],
    pausedDatesDetails: [],
    events: [],
    updatedAt: new Date().toISOString(),
  };

  // Filter out duplicate dates and invalid dates
  const currentActiveSet = new Set(existingState.activePausedDates);
  const validNewDates: string[] = [];

  for (const date of datesToPause) {
    const trimmed = date.trim();
    if (trimmed && !currentActiveSet.has(trimmed)) {
      validNewDates.push(trimmed);
    }
  }

  if (validNewDates.length === 0) {
    return {
      success: false,
      state: existingState,
      event: {} as any,
      message: 'All selected dates are already paused or invalid.',
    };
  }

  const nowIso = new Date().toISOString();
  const eventId = `PAUSE-EVT-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

  // Combine and sort active paused dates
  const updatedActiveDates = Array.from(new Set([...existingState.activePausedDates, ...validNewDates])).sort();
  const totalPausedDays = updatedActiveDates.length;

  // Calculate new extended end date
  const baseEnd = existingState.originalEndDate || originalEndDate;
  const previousEnd = existingState.currentEndDate || baseEnd;
  const revisedEndDate = calculateExtendedEndDate(baseEnd, totalPausedDays);

  // Build new paused date detail objects
  const newDetails: PausedDateDetail[] = validNewDates.map((d) => ({
    date: d,
    performedBy,
    performerName,
    pausedAt: nowIso,
    reason,
    eventId,
  }));

  const updatedDetails = [...existingState.pausedDatesDetails, ...newDetails];

  // Create audit event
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
    pausedDates: validNewDates,
    numberOfDays: validNewDates.length,
    originalStartDate: existingState.originalStartDate || originalStartDate,
    originalEndDate: baseEnd,
    previousEndDate: previousEnd,
    revisedEndDate,
    reason,
    note,
    status: 'confirmed',
    createdAt: nowIso,
  };

  // Update customer state
  const updatedCustomerState: CustomerPauseState = {
    ...existingState,
    customerName,
    planName: existingState.planName || planName,
    originalStartDate: existingState.originalStartDate || originalStartDate,
    originalEndDate: baseEnd,
    currentEndDate: revisedEndDate,
    totalPausedDays,
    activePausedDates: updatedActiveDates,
    pausedDatesDetails: updatedDetails,
    events: [event, ...existingState.events],
    updatedAt: nowIso,
  };

  store.customers[norm] = updatedCustomerState;
  store.events.unshift(event);

  await savePauseStore(store);

  // Synchronize with Kitchen Delivery Storage: Mark meal delivery for these dates as paused
  try {
    const deliveryLogs = await getSavedLogs();
    let logsModified = false;

    for (const pDate of validNewDates) {
      // Find matching delivery logs for this customer on paused date
      const matchingLogs = deliveryLogs.filter(
        (l) =>
          l.date === pDate &&
          normalizeMobile(l.customerMobile) === norm
      );

        const allSessions: Array<'Breakfast' | 'Lunch' | 'Dinner'> = ['Breakfast', 'Lunch', 'Dinner'];
        const existingSessions = new Set(matchingLogs.map(l => l.mealSession));

        for (const log of matchingLogs) {
          log.status = 'paused';
          log.issueReason = `Meal paused by ${performerName} (${reason})`;
          log.markedBy = performedBy;
          log.updatedAt = nowIso;
        }

        // Add any sessions not yet in delivery logs as paused placeholders
        for (const session of allSessions) {
          if (!existingSessions.has(session)) {
            deliveryLogs.push({
              id: `LOG-${pDate}-${norm}-${session.toLowerCase()}-paused`,
              date: pDate,
              customerName,
              customerMobile: norm,
              planName: existingState.planName || planName,
              deliveryAddress: 'Customer Subscription',
              mealSession: session,
              status: 'paused',
              issueReason: `Meal paused by ${performerName} (${reason})`,
              markedBy: performedBy,
              updatedAt: nowIso,
            });
          }
        }
        logsModified = true;
    }

    if (logsModified) {
      await saveLogs(deliveryLogs);
    }
  } catch (syncErr) {
    console.error('Error synchronizing pause with deliveryStorage:', syncErr);
  }

  return {
    success: true,
    state: updatedCustomerState,
    event,
    message: `Successfully paused ${validNewDates.length} day(s). Subscription extended to ${formatDisplayDate(parseDateFlexible(revisedEndDate))}.`,
  };
}

/**
 * Core operation: Cancel a Pause / Resume Meals (initiated by Customer or Admin)
 */
export async function cancelMealPause(params: {
  customerMobile: string;
  datesToResume: string[]; // YYYY-MM-DD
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
    datesToResume,
    performedBy,
    performerName = performedBy === 'admin' ? 'Stuvvy Admin' : 'Customer',
    reason = 'Meals Resumed',
  } = params;

  const norm = normalizeMobile(customerMobile);
  const store = await getSavedPauseStore();
  const existingState = store.customers[norm];

  if (!existingState) {
    throw new Error('No active subscription pause records found for this customer');
  }

  const resumeSet = new Set(datesToResume);
  const remainingActiveDates = existingState.activePausedDates.filter((d) => !resumeSet.has(d));
  const remainingDetails = existingState.pausedDatesDetails.filter((d) => !resumeSet.has(d.date));

  const totalPausedDays = remainingActiveDates.length;
  const baseEnd = existingState.originalEndDate;
  const previousEnd = existingState.currentEndDate;
  const revisedEndDate = calculateExtendedEndDate(baseEnd, totalPausedDays);

  const nowIso = new Date().toISOString();
  const eventId = `RESUME-EVT-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

  const event: MealPauseEvent = {
    id: eventId,
    customerId: norm,
    customerName: existingState.customerName,
    customerMobile: norm,
    planName: existingState.planName,
    actionType: 'meals_resumed',
    performedBy,
    performerName,
    pausedDates: datesToResume,
    numberOfDays: datesToResume.length,
    originalStartDate: existingState.originalStartDate,
    originalEndDate: baseEnd,
    previousEndDate: previousEnd,
    revisedEndDate,
    reason,
    status: 'confirmed',
    createdAt: nowIso,
  };

  const updatedState: CustomerPauseState = {
    ...existingState,
    currentEndDate: revisedEndDate,
    totalPausedDays,
    activePausedDates: remainingActiveDates,
    pausedDatesDetails: remainingDetails,
    events: [event, ...existingState.events],
    updatedAt: nowIso,
  };

  store.customers[norm] = updatedState;
  store.events.unshift(event);
  await savePauseStore(store);

  // Synchronize with Delivery Storage: Revert meals on resumed dates from 'paused' to 'pending'
  try {
    const deliveryLogs = await getSavedLogs();
    let modified = false;

    for (const rDate of datesToResume) {
      const matchingLogs = deliveryLogs.filter(
        (l) =>
          l.date === rDate &&
          normalizeMobile(l.customerMobile) === norm
      );

      for (const log of matchingLogs) {
        if (log.status === 'paused') {
          log.status = 'pending';
          log.issueReason = undefined;
          log.recipientNote = `Meals resumed by ${performerName}`;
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
    message: `Resumed meals for ${datesToResume.length} day(s). Subscription validity adjusted to ${formatDisplayDate(parseDateFlexible(revisedEndDate))}.`,
  };
}
