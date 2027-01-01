import fs from 'fs';
import path from 'path';
import os from 'os';
import { fetchGistJsonFile, patchGistJsonFile } from '@/lib/gistClient';
import {
  getGovernmentHolidayForDate,
  normalizeLeaveType,
  type GovernmentHolidayEntry,
  type ExecutiveLeaveRecord,
  type ExecutiveLeaveType,
} from '@/utils/executivePayrollUtils';

export type AttendanceStatus = 'present' | 'half_day' | 'absent';
export type AttendanceShift = 'Full Day' | 'Breakfast' | 'Lunch' | 'Dinner';

export interface DeliveryExecutive {
  id: string;
  name: string;
  mobile?: string;
  route?: string;
  createdAt: string;
}

export type RegularisationApprovalStatus = 'pending' | 'approved' | 'rejected';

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
  regularisationStatus?: RegularisationApprovalStatus;
  regularisedTargetStatus?: 'present' | 'half_day';
  regularisationReviewedBy?: string;
  regularisationReviewedAt?: string;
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
  holidays?: GovernmentHolidayEntry[];
  leaveRequests?: ExecutiveLeaveRecord[];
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
      holidays: Array.isArray(parsed.holidays) ? parsed.holidays : [],
      leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : [],
    };
  }
  return null;
}

export async function saveAttendanceStoreToCloud(store: AttendanceStoreData): Promise<boolean> {
  if (!GITHUB_TOKEN) return false;
  return patchGistJsonFile({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: GIST_FILENAME,
    data: store,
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
          holidays: Array.isArray(parsed.holidays) ? parsed.holidays : [],
          leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : [],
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
          holidays: Array.isArray(parsed.holidays) ? parsed.holidays : [],
          leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : [],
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

  // Protect Paid Government / Public Holidays from being marked Absent
  const holidayEntry = getGovernmentHolidayForDate(date, store.holidays);
  if (params.action === 'absent' && holidayEntry) {
    throw new Error(
      `${date} (${holidayEntry.name}) is a Paid Government Holiday and must be treated as a Paid Working Day — it cannot be marked Absent.`
    );
  }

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

  const needsAdminApproval = isRegularise && params.loggedBy !== 'admin';
  const requestedTargetStatus: 'present' | 'half_day' =
    params.regulariseStatus === 'half_day' ? 'half_day' : 'present';

  let nextStatus: AttendanceStatus = needsAdminApproval
    ? existing?.status === 'present' || existing?.status === 'half_day'
      ? existing.status
      : 'absent'
    : isRegularise
    ? requestedTargetStatus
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
    regularisationStatus: needsAdminApproval
      ? 'pending'
      : isRegularise && params.loggedBy === 'admin'
      ? 'approved'
      : params.action === 'check_in' || params.action === 'half_day' || params.action === 'absent'
      ? undefined
      : existing?.regularisationStatus,
    regularisedTargetStatus: isRegularise ? requestedTargetStatus : existing?.regularisedTargetStatus,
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

  const actionLabel = needsAdminApproval
    ? `Regularisation request submitted (${requestedTargetStatus === 'half_day' ? 'Half Day' : 'Present'} • pending Admin approval before salary credit)`
    : isRegularise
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
    message: `${executive.name}: ${actionLabel}`,
  };
}

/**
 * Admin approval or rejection for an executive's regularised attendance request.
 * Only once Admin approves (`regularisationStatus: 'approved'`) does the day count toward whole salary.
 */
export async function reviewExecutiveRegularisation(params: {
  recordId: string;
  decision: 'approved' | 'rejected';
  reviewerName?: string;
  reviewNote?: string;
}): Promise<{
  success: boolean;
  record: AttendanceLogRecord;
  event: AttendanceActivityEvent;
  store: AttendanceStoreData;
  message: string;
}> {
  const store = await getSavedAttendanceStore();
  const idx = store.records.findIndex((r) => r.id === params.recordId);
  if (idx < 0) {
    throw new Error('Attendance regularisation record not found.');
  }

  const existing = store.records[idx];
  const now = new Date();
  const nowIso = now.toISOString();
  const nowTime = formatIstTime(now);
  const reviewer = params.reviewerName?.trim() || 'Stuvvy Admin';

  const approvedTarget: AttendanceStatus =
    existing.regularisedTargetStatus === 'half_day' ? 'half_day' : 'present';

  const isHol = Boolean(getGovernmentHolidayForDate(existing.date, store.holidays));
  const updatedStatus: AttendanceStatus =
    params.decision === 'approved' ? approvedTarget : isHol ? 'present' : 'absent';

  const noteSuffix = params.reviewNote?.trim() ? ` (${params.reviewNote.trim()})` : '';
  const updatedNote =
    params.decision === 'approved'
      ? `[Regularisation Approved] ${(existing.note || '').replace(/^\[Regularised\]\s*/i, '')}${noteSuffix}`.trim()
      : `[Regularisation Rejected] ${(existing.note || '').replace(/^\[Regularised\]\s*/i, '')}${noteSuffix}`.trim();

  const updatedRecord: AttendanceLogRecord = {
    ...existing,
    status: updatedStatus,
    regularisationStatus: params.decision,
    regularisationReviewedBy: reviewer,
    regularisationReviewedAt: nowIso,
    note: updatedNote,
    updatedAt: nowIso,
  };

  store.records[idx] = updatedRecord;

  const event: AttendanceActivityEvent = {
    id: `ATT-EVT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    logId: updatedRecord.id,
    date: updatedRecord.date,
    executiveId: updatedRecord.executiveId,
    executiveName: updatedRecord.executiveName,
    executiveMobile: updatedRecord.executiveMobile,
    action: 'updated',
    timeDisplay: nowTime,
    shift: updatedRecord.shift,
    loggedBy: 'admin',
    note: updatedNote,
    createdAt: nowIso,
  };

  store.events.unshift(event);
  if (store.events.length > 500) {
    store.events = store.events.slice(0, 500);
  }

  await saveAttendanceStore(store);

  const label =
    params.decision === 'approved'
      ? `Approved regularised attendance (${updatedStatus === 'half_day' ? 'Half Day' : 'Present'}) — now included in whole salary calculation.`
      : `Rejected regularised attendance request for ${updatedRecord.date}.`;

  return {
    success: true,
    record: updatedRecord,
    event,
    store,
    message: `${updatedRecord.executiveName}: ${label}`,
  };
}

export async function addCustomHoliday(input: {
  date: string;
  name: string;
  kind?: 'national' | 'tn_govt' | 'company';
}): Promise<AttendanceStoreData> {
  const date = String(input.date || '').trim().slice(0, 10);
  const name = String(input.name || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || name.length < 2) {
    throw new Error('Valid holiday date (YYYY-MM-DD) and name are required.');
  }
  const store = await getSavedAttendanceStore();
  const existing = Array.isArray(store.holidays) ? store.holidays : [];
  const filtered = existing.filter((h) => h.date !== date);
  filtered.push({ date, name, kind: input.kind || 'company' });
  store.holidays = filtered.sort((a, b) => a.date.localeCompare(b.date));
  await saveAttendanceStore(store);
  return store;
}

export async function removeCustomHoliday(date: string): Promise<AttendanceStoreData> {
  const clean = String(date || '').trim().slice(0, 10);
  const store = await getSavedAttendanceStore();
  store.holidays = (store.holidays || []).filter((h) => h.date !== clean);
  await saveAttendanceStore(store);
  return store;
}

export async function applyExecutiveLeave(params: {
  executiveId?: string;
  executiveName: string;
  executiveMobile?: string;
  date: string;
  leaveType: ExecutiveLeaveType;
  reason?: string;
  receiptNote?: string;
  receiptFileName?: string;
  receiptDataUrl?: string;
}): Promise<{ record: ExecutiveLeaveRecord; store: AttendanceStoreData }> {
  const date = String(params.date || '').trim().slice(0, 10);
  const execName = String(params.executiveName || '').trim().toUpperCase();
  const cleanMob = normalizeExecMobile(params.executiveMobile);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !execName) {
    throw new Error('Valid leave date (YYYY-MM-DD) and executive name are required.');
  }
  const store = await getSavedAttendanceStore();
  const hol = getGovernmentHolidayForDate(date, store.holidays);
  if (hol) {
    throw new Error(`${date} (${hol.name}) is already a Paid Government Holiday — no leave needed.`);
  }

  const execId = params.executiveId || makeExecutiveId(execName, cleanMob);
  const leaves = Array.isArray(store.leaveRequests) ? store.leaveRequests : [];
  const dup = leaves.find(
    (l) =>
      l.date === date &&
      l.status !== 'rejected' &&
      (l.executiveId === execId ||
        (cleanMob && l.executiveMobile && l.executiveMobile === cleanMob) ||
        l.executiveName === execName)
  );
  if (dup) {
    throw new Error(`A leave request for ${date} already exists (${dup.status}).`);
  }

  const normType = normalizeLeaveType(params.leaveType);
  const defaultReason =
    normType === 'sick'
      ? 'Sick Leave'
      : normType === 'emergency'
      ? 'Emergency Leave'
      : 'Casual Leave';
  const cleanReceiptData =
    params.receiptDataUrl && params.receiptDataUrl.length <= 450_000
      ? params.receiptDataUrl
      : undefined;

  const nowIso = new Date().toISOString();
  const record: ExecutiveLeaveRecord = {
    id: `LVE-${date}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    date,
    executiveId: execId,
    executiveName: execName,
    executiveMobile: cleanMob || undefined,
    leaveType: normType,
    reason: params.reason?.trim() || defaultReason,
    receiptNote: params.receiptNote?.trim() || undefined,
    receiptFileName: params.receiptFileName?.trim() || undefined,
    receiptDataUrl: cleanReceiptData,
    status: 'pending',
    appliedAt: nowIso,
  };
  store.leaveRequests = [record, ...leaves].slice(0, 500);
  await saveAttendanceStore(store);
  return { record, store };
}

export async function editExecutiveLeave(params: {
  leaveId: string;
  executiveId?: string;
  executiveName: string;
  executiveMobile?: string;
  date: string;
  leaveType: ExecutiveLeaveType;
  reason?: string;
  receiptNote?: string;
  receiptFileName?: string;
  receiptDataUrl?: string;
}): Promise<{ record: ExecutiveLeaveRecord; store: AttendanceStoreData }> {
  const leaveId = String(params.leaveId || '').trim();
  const date = String(params.date || '').trim().slice(0, 10);
  const execName = String(params.executiveName || '').trim().toUpperCase();
  const cleanMob = normalizeExecMobile(params.executiveMobile);
  if (!leaveId || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !execName) {
    throw new Error('Leave ID, valid date (YYYY-MM-DD), and executive name are required.');
  }

  const store = await getSavedAttendanceStore();
  const leaves = Array.isArray(store.leaveRequests) ? store.leaveRequests : [];
  const idx = leaves.findIndex((l) => l.id === leaveId);
  if (idx < 0) {
    throw new Error('Leave request not found.');
  }

  const existing = leaves[idx];
  const execId = params.executiveId || makeExecutiveId(execName, cleanMob);
  const ownsRecord =
    existing.executiveId === execId ||
    (cleanMob && existing.executiveMobile && existing.executiveMobile === cleanMob) ||
    existing.executiveName === execName;
  if (!ownsRecord) {
    throw new Error('You can only edit your own leave requests.');
  }
  if (existing.status !== 'pending') {
    throw new Error(`Only pending leave requests can be edited (current status: ${existing.status}).`);
  }

  const hol = getGovernmentHolidayForDate(date, store.holidays);
  if (hol) {
    throw new Error(`${date} (${hol.name}) is already a Paid Government Holiday — no leave needed.`);
  }

  const dup = leaves.find(
    (l) =>
      l.id !== leaveId &&
      l.date === date &&
      l.status !== 'rejected' &&
      (l.executiveId === execId ||
        (cleanMob && l.executiveMobile && l.executiveMobile === cleanMob) ||
        l.executiveName === execName)
  );
  if (dup) {
    throw new Error(`Another leave request for ${date} already exists (${dup.status}).`);
  }

  const normType = normalizeLeaveType(params.leaveType);
  const defaultReason =
    normType === 'sick'
      ? 'Sick Leave'
      : normType === 'emergency'
      ? 'Emergency Leave'
      : 'Casual Leave';
  const cleanReceiptData =
    params.receiptDataUrl && params.receiptDataUrl.length <= 450_000
      ? params.receiptDataUrl
      : existing.receiptDataUrl;

  const updated: ExecutiveLeaveRecord = {
    ...existing,
    date,
    leaveType: normType,
    reason: params.reason?.trim() || defaultReason,
    receiptNote:
      normType === 'sick'
        ? params.receiptNote !== undefined
          ? params.receiptNote.trim() || undefined
          : existing.receiptNote
        : undefined,
    receiptFileName:
      normType === 'sick'
        ? params.receiptFileName !== undefined
          ? params.receiptFileName.trim() || undefined
          : existing.receiptFileName
        : undefined,
    receiptDataUrl: normType === 'sick' ? cleanReceiptData : undefined,
  };

  leaves[idx] = updated;
  store.leaveRequests = leaves;
  await saveAttendanceStore(store);
  return { record: updated, store };
}

export async function reviewExecutiveLeave(params: {
  leaveId: string;
  decision: 'approved' | 'rejected';
  reviewerName?: string;
}): Promise<{ record: ExecutiveLeaveRecord; store: AttendanceStoreData }> {
  const store = await getSavedAttendanceStore();
  const leaves = Array.isArray(store.leaveRequests) ? store.leaveRequests : [];
  const idx = leaves.findIndex((l) => l.id === params.leaveId);
  if (idx < 0) {
    throw new Error('Leave request not found.');
  }
  const nowIso = new Date().toISOString();
  const updated: ExecutiveLeaveRecord = {
    ...leaves[idx],
    status: params.decision,
    reviewedBy: params.reviewerName || 'Stuvvy Admin',
    reviewedAt: nowIso,
  };
  leaves[idx] = updated;
  store.leaveRequests = leaves;
  await saveAttendanceStore(store);
  return { record: updated, store };
}
