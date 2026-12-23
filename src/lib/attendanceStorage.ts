import fs from 'fs';
import path from 'path';
import os from 'os';
import { enqueueGistWrite, fetchGistJsonFile } from '@/lib/gistClient';

export type AttendanceStatus = 'present' | 'half_day' | 'absent';
export type AttendanceShift = 'Full Day' | 'Breakfast' | 'Lunch' | 'Dinner';

export interface DeliveryExecutive {
  id: string;
  name: string;
  mobile?: string;
  route?: string;
  createdAt: string;
}

export interface AttendanceLogRecord {
  id: string;
  date: string; // YYYY-MM-DD
  executiveId: string;
  executiveName: string;
  executiveMobile?: string;
  shift: AttendanceShift;
  status: AttendanceStatus;
  checkInTime?: string;
  checkInIso?: string;
  checkOutTime?: string;
  checkOutIso?: string;
  route?: string;
  note?: string;
  loggedBy?: 'executive' | 'admin';
  isRegularised?: boolean;
  markedAt: string;
  updatedAt: string;
}

export interface AttendanceActivityEvent {
  id: string;
  logId: string;
  date: string;
  executiveId: string;
  executiveName: string;
  executiveMobile?: string;
  action: 'check_in' | 'check_out' | 'half_day' | 'absent' | 'updated';
  timeDisplay: string;
  shift: AttendanceShift;
  loggedBy?: 'executive' | 'admin';
  note?: string;
  createdAt: string;
}

export interface AttendanceStoreData {
  executives: DeliveryExecutive[];
  records: AttendanceLogRecord[];
  events: AttendanceActivityEvent[];
}

const REPO_ATTENDANCE_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_executive_attendance.json');
const TMP_ATTENDANCE_PATH = path.join(os.tmpdir(), 'stuvvy_executive_attendance.json');
const GIST_FILENAME = 'stuvvy_executive_attendance.json';

const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyAttendanceStore: AttendanceStoreData | undefined;
}

export function normalizeExecSlug(name: string): string {
  return name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function normalizeExecMobile(mobile?: string): string {
  if (!mobile) return '';
  return mobile.replace(/\D/g, '').slice(-10);
}

export function makeExecutiveId(name: string, mobile?: string): string {
  const normMob = normalizeExecMobile(mobile);
  const slug = normalizeExecSlug(name);
  return normMob ? `EXEC-${slug}-${normMob}` : `EXEC-${slug}`;
}

export function formatIstTime(date: Date = new Date()): string {
  return date.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).toUpperCase();
}

export function getTodayIstDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

export async function fetchAttendanceStoreFromCloud(): Promise<AttendanceStoreData | null> {
  if (!GIST_ID) return null;
  const parsed = await fetchGistJsonFile<any>({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: GIST_FILENAME,
  });
  if (parsed && typeof parsed === 'object') {
    return {
      executives: Array.isArray(parsed.executives) ? parsed.executives : [],
      records: Array.isArray(parsed.records) ? parsed.records : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
    };
  }
  return null;
}

export async function saveAttendanceStoreToCloud(store: AttendanceStoreData): Promise<boolean> {
  if (!GIST_ID || !GITHUB_TOKEN) return false;
  return enqueueGistWrite(GIST_ID, async () => {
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
            [GIST_FILENAME]: {
              content: JSON.stringify(store),
            },
          },
        }),
      });
      return res.ok;
    } catch (err) {
      console.warn('Notice: Could not save attendance store to GitHub Gist:', err);
      return false;
    }
  });
}

export async function getSavedAttendanceStore(): Promise<AttendanceStoreData> {
  const cloudStore = await fetchAttendanceStoreFromCloud();
  if (cloudStore) {
    globalThis.__stuvvyAttendanceStore = cloudStore;
    try {
      fs.writeFileSync(TMP_ATTENDANCE_PATH, JSON.stringify(cloudStore, null, 2), 'utf-8');
    } catch {}
    return cloudStore;
  }

  if (globalThis.__stuvvyAttendanceStore && typeof globalThis.__stuvvyAttendanceStore === 'object') {
    return globalThis.__stuvvyAttendanceStore;
  }

  try {
    if (fs.existsSync(TMP_ATTENDANCE_PATH)) {
      const raw = fs.readFileSync(TMP_ATTENDANCE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const store: AttendanceStoreData = {
          executives: Array.isArray(parsed.executives) ? parsed.executives : [],
          records: Array.isArray(parsed.records) ? parsed.records : [],
          events: Array.isArray(parsed.events) ? parsed.events : [],
        };
        globalThis.__stuvvyAttendanceStore = store;
        return store;
      }
    }
  } catch {}

  try {
    if (fs.existsSync(REPO_ATTENDANCE_PATH)) {
      const raw = fs.readFileSync(REPO_ATTENDANCE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const store: AttendanceStoreData = {
          executives: Array.isArray(parsed.executives) ? parsed.executives : [],
          records: Array.isArray(parsed.records) ? parsed.records : [],
          events: Array.isArray(parsed.events) ? parsed.events : [],
        };
        globalThis.__stuvvyAttendanceStore = store;
        return store;
      }
    }
  } catch {}

  const fresh: AttendanceStoreData = { executives: [], records: [], events: [] };
  globalThis.__stuvvyAttendanceStore = fresh;
  return fresh;
}

export async function saveAttendanceStore(store: AttendanceStoreData): Promise<void> {
  globalThis.__stuvvyAttendanceStore = store;
  const json = JSON.stringify(store, null, 2);

  try {
    fs.writeFileSync(TMP_ATTENDANCE_PATH, json, 'utf-8');
  } catch {}

  try {
    const dir = path.dirname(REPO_ATTENDANCE_PATH);
    if (fs.existsSync(dir)) {
      fs.writeFileSync(REPO_ATTENDANCE_PATH, json, 'utf-8');
    }
  } catch {}

  await saveAttendanceStoreToCloud(store);
}

/**
 * Mark or update attendance for a delivery executive and append an immutable log event.
 */
export async function recordExecutiveAttendance(params: {
  executiveName: string;
  executiveMobile?: string;
  date?: string;
  action: 'check_in' | 'check_out' | 'half_day' | 'absent' | 'regularise';
  regulariseStatus?: 'present' | 'half_day';
  customCheckInTime?: string;
  customCheckOutTime?: string;
  shift?: AttendanceShift;
  route?: string;
  note?: string;
  loggedBy?: 'executive' | 'admin';
}): Promise<{
  success: boolean;
  record: AttendanceLogRecord;
  event: AttendanceActivityEvent;
  store: AttendanceStoreData;
  message: string;
}> {
  const cleanName = params.executiveName.trim().toUpperCase();
  if (!cleanName) {
    throw new Error('Delivery executive name is required.');
  }

  const cleanMobile = normalizeExecMobile(params.executiveMobile);
  const todayIst = getTodayIstDate();
  const date = (params.date || todayIst).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Invalid date format. Expected YYYY-MM-DD.');
  }
  if (params.action === 'regularise' && date > todayIst) {
    throw new Error('Cannot regularise attendance for a future date.');
  }

  const shift: AttendanceShift = params.shift || 'Full Day';
  const now = new Date();
  const nowIso = now.toISOString();
  const nowTime = formatIstTime(now);
  const isRegularise = params.action === 'regularise';

  const store = await getSavedAttendanceStore();

  // Match existing executive in roster by mobile or normalized name
  let executive = store.executives.find((e) => {
    const eName = normalizeExecSlug(e.name);
    const targetName = normalizeExecSlug(cleanName);
    if (cleanMobile && e.mobile && normalizeExecMobile(e.mobile) === cleanMobile) return true;
    return eName === targetName;
  });

  if (!executive) {
    executive = {
      id: makeExecutiveId(cleanName, cleanMobile),
      name: cleanName,
      mobile: cleanMobile || undefined,
      route: params.route?.trim() || undefined,
      createdAt: nowIso,
    };
    store.executives.push(executive);
  } else {
    if (cleanMobile && !executive.mobile) executive.mobile = cleanMobile;
    if (params.route?.trim()) executive.route = params.route.trim();
  }

  const execSlug = normalizeExecSlug(executive.name);
  const recordId = `ATT-${date}-${execSlug}`;

  const existingIdx = store.records.findIndex(
    (r) => r.date === date && (r.executiveId === executive!.id || normalizeExecSlug(r.executiveName) === execSlug)
  );
  const existing = existingIdx >= 0 ? store.records[existingIdx] : undefined;

  let nextStatus: AttendanceStatus = isRegularise
    ? params.regulariseStatus === 'half_day'
      ? 'half_day'
      : 'present'
    : params.action === 'absent'
    ? 'absent'
    : params.action === 'half_day'
    ? 'half_day'
    : 'present';

  if (params.action === 'check_out' && existing) {
    nextStatus = existing.status === 'absent' ? 'present' : existing.status;
  }

  const cleanCustomIn = params.customCheckInTime?.trim();
  const cleanCustomOut = params.customCheckOutTime?.trim();
  const rawNote = params.note?.trim();
  const resolvedNote = isRegularise
    ? rawNote
      ? rawNote.startsWith('[Regularised]')
        ? rawNote
        : `[Regularised] ${rawNote}`
      : '[Regularised] Missed check-in regularised by executive'
    : rawNote || existing?.note;

  const updatedRecord: AttendanceLogRecord = {
    id: existing?.id || recordId,
    date,
    executiveId: executive.id,
    executiveName: executive.name,
    executiveMobile: executive.mobile || cleanMobile || existing?.executiveMobile,
    shift: params.shift || existing?.shift || shift,
    status: nextStatus,
    checkInTime: isRegularise
      ? cleanCustomIn || existing?.checkInTime || nowTime
      : params.action === 'absent'
      ? undefined
      : params.action === 'check_out'
      ? existing?.checkInTime || nowTime
      : existing?.checkInTime || nowTime,
    checkInIso: isRegularise
      ? existing?.checkInIso || nowIso
      : params.action === 'absent'
      ? undefined
      : params.action === 'check_out'
      ? existing?.checkInIso || nowIso
      : existing?.checkInIso || nowIso,
    checkOutTime: isRegularise
      ? cleanCustomOut || existing?.checkOutTime
      : params.action === 'check_out'
      ? nowTime
      : existing?.checkOutTime,
    checkOutIso: isRegularise
      ? cleanCustomOut
        ? nowIso
        : existing?.checkOutIso
      : params.action === 'check_out'
      ? nowIso
      : existing?.checkOutIso,
    route: params.route?.trim() || existing?.route || executive.route,
    note: resolvedNote,
    loggedBy: params.loggedBy || existing?.loggedBy || 'executive',
    isRegularised: isRegularise || existing?.isRegularised,
    markedAt: existing?.markedAt || nowIso,
    updatedAt: nowIso,
  };

  if (existingIdx >= 0) {
    store.records[existingIdx] = updatedRecord;
  } else {
    store.records.unshift(updatedRecord);
  }

  const eventAction: AttendanceActivityEvent['action'] =
    params.action === 'regularise' ? 'updated' : params.action;

  const event: AttendanceActivityEvent = {
    id: `ATT-EVT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    logId: updatedRecord.id,
    date,
    executiveId: executive.id,
    executiveName: executive.name,
    executiveMobile: updatedRecord.executiveMobile,
    action: eventAction,
    timeDisplay: isRegularise ? `${updatedRecord.checkInTime || nowTime}` : nowTime,
    shift: updatedRecord.shift,
    loggedBy: params.loggedBy || 'executive',
    note: resolvedNote || (params.route?.trim() ? `Route: ${params.route.trim()}` : undefined),
    createdAt: nowIso,
  };

  store.events.unshift(event);
  if (store.events.length > 500) {
    store.events = store.events.slice(0, 500);
  }

  // Sort records newest date + latest updated first
  store.records.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  await saveAttendanceStore(store);

  const actionLabel = isRegularise
    ? `Regularised (${nextStatus === 'half_day' ? 'Half Day' : 'Present'} • In ${updatedRecord.checkInTime || nowTime}${updatedRecord.checkOutTime ? ` • Out ${updatedRecord.checkOutTime}` : ''})`
    : params.action === 'check_in'
    ? `Checked In at ${nowTime}`
    : params.action === 'check_out'
    ? `Checked Out at ${nowTime}`
    : params.action === 'half_day'
    ? `Marked Half Day (${nowTime})`
    : `Marked Absent / Leave`;

  return {
    success: true,
    record: updatedRecord,
    event,
    store,
    message: `${executive.name} — ${actionLabel}`,
  };
}
