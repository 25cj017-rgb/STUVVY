import fs from 'fs';
import path from 'path';
import os from 'os';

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
      const file = data?.files?.[GIST_FILENAME];
      if (file && file.content) {
        const parsed = JSON.parse(file.content);
        if (parsed && typeof parsed === 'object') {
          return {
            executives: Array.isArray(parsed.executives) ? parsed.executives : [],
            records: Array.isArray(parsed.records) ? parsed.records : [],
            events: Array.isArray(parsed.events) ? parsed.events : [],
          };
        }
      }
    }
  } catch (err) {
    console.warn('Notice: Could not fetch attendance store from GitHub Gist:', err);
  }
  return null;
}

export async function saveAttendanceStoreToCloud(store: AttendanceStoreData): Promise<boolean> {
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
          [GIST_FILENAME]: {
            content: JSON.stringify(store, null, 2),
          },
        },
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn('Notice: Could not save attendance store to GitHub Gist:', err);
    return false;
  }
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
  action: 'check_in' | 'check_out' | 'half_day' | 'absent';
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
  const date = (params.date || getTodayIstDate()).trim();
  const shift: AttendanceShift = params.shift || 'Full Day';
  const now = new Date();
  const nowIso = now.toISOString();
  const nowTime = formatIstTime(now);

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

  let nextStatus: AttendanceStatus =
    params.action === 'absent' ? 'absent' : params.action === 'half_day' ? 'half_day' : 'present';

  if (params.action === 'check_out' && existing) {
    nextStatus = existing.status === 'absent' ? 'present' : existing.status;
  }

  const updatedRecord: AttendanceLogRecord = {
    id: existing?.id || recordId,
    date,
    executiveId: executive.id,
    executiveName: executive.name,
    executiveMobile: executive.mobile || cleanMobile || existing?.executiveMobile,
    shift: params.shift || existing?.shift || shift,
    status: nextStatus,
    checkInTime:
      params.action === 'absent'
        ? undefined
        : params.action === 'check_out'
        ? existing?.checkInTime || nowTime
        : existing?.checkInTime || nowTime,
    checkInIso:
      params.action === 'absent'
        ? undefined
        : params.action === 'check_out'
        ? existing?.checkInIso || nowIso
        : existing?.checkInIso || nowIso,
    checkOutTime: params.action === 'check_out' ? nowTime : existing?.checkOutTime,
    checkOutIso: params.action === 'check_out' ? nowIso : existing?.checkOutIso,
    route: params.route?.trim() || existing?.route || executive.route,
    note: params.note?.trim() || existing?.note,
    loggedBy: params.loggedBy || existing?.loggedBy || 'executive',
    markedAt: existing?.markedAt || nowIso,
    updatedAt: nowIso,
  };

  if (existingIdx >= 0) {
    store.records[existingIdx] = updatedRecord;
  } else {
    store.records.unshift(updatedRecord);
  }

  const event: AttendanceActivityEvent = {
    id: `ATT-EVT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    logId: updatedRecord.id,
    date,
    executiveId: executive.id,
    executiveName: executive.name,
    executiveMobile: updatedRecord.executiveMobile,
    action: params.action,
    timeDisplay: nowTime,
    shift: updatedRecord.shift,
    loggedBy: params.loggedBy || 'executive',
    note: params.note?.trim() || (params.route?.trim() ? `Route: ${params.route.trim()}` : undefined),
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

  const actionLabel =
    params.action === 'check_in'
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
