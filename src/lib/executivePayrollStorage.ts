import fs from 'fs';
import path from 'path';
import os from 'os';
import { fetchGistJsonFile, patchGistJsonFile } from '@/lib/gistClient';
import {
  getCurrentIstMonthKey,
  getMonthSalaryDayIso,
  formatIsoToDisplayDate,
  formatMonthKeyLabel,
  getSalaryWindowMonthKeys,
  calculateMonthlySalaryBreakdown,
  SalaryMonthStatus,
  PetrolClaimStatus,
  PayoutMethod,
  ExecutiveSalaryCalculationBreakdown,
  type GovernmentHolidayEntry,
  type ExecutiveLeaveRecord,
} from '@/utils/executivePayrollUtils';

export interface ExecutivePersonalDetails {
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  joiningDate?: string; // YYYY-MM-DD
  dateOfBirth?: string; // YYYY-MM-DD
  vehicleNumber?: string;
  drivingLicenseNo?: string;
  bloodGroup?: string;
  aadhaarLast4?: string;
}

export interface ExecutiveBankUpiDetails {
  upiId?: string;
  accountHolderName?: string;
  accountNumber?: string;
  ifscCode?: string;
  bankName?: string;
  preferredPayoutMode?: PayoutMethod;
  updatedAt?: string;
  updatedBy?: 'admin' | 'executive';
}

export interface ExecutiveSalaryMonthRecord {
  monthKey: string; // YYYY-MM
  monthLabel: string; // Dec 2026
  salaryDayIso: string; // YYYY-MM-30 or 31 (month end)
  salaryDayDisplay: string; // 31 Dec 2026
  baseSalaryAmount: number;
  bonusOrAdjustment: number;
  netSalaryAmount: number;
  status: SalaryMonthStatus;
  payoutMethod?: PayoutMethod;
  payoutTarget?: string;
  paymentReference?: string;
  approvedAt?: string;
  processedAt?: string;
  adminNote?: string;
  updatedAt: string;
  updatedBy?: string;
  breakdown?: ExecutiveSalaryCalculationBreakdown;
}

export interface PetrolClaimRecord {
  id: string;
  executiveId: string;
  executiveName: string;
  executiveMobile: string;
  claimDate: string; // YYYY-MM-DD
  periodStart?: string;
  periodEnd?: string;
  totalBillAmount: number;
  claimAmount: number;
  billNote?: string;
  payoutMode: PayoutMethod;
  upiId?: string;
  accountHolderName?: string;
  accountNumber?: string;
  ifscCode?: string;
  bankName?: string;
  status: PetrolClaimStatus;
  approvedAmount?: number;
  paidAmount?: number;
  adminRemarks?: string;
  paymentReference?: string;
  processedDate?: string; // YYYY-MM-DD Date of Process
  verifiedAt?: string;
  paidAt?: string;
  submittedAt: string;
  updatedAt: string;
}

export interface ExecutivePayrollProfile {
  executiveId: string;
  executiveName: string;
  executiveMobile: string;
  baseSalary: number;
  personalDetails: ExecutivePersonalDetails;
  bankUpiDetails: ExecutiveBankUpiDetails;
  salaryMonths: Record<string, ExecutiveSalaryMonthRecord>;
  nextPetrolClaimDate?: string;
  nextPetrolClaimStatus?: string;
  updatedAt: string;
}

export interface ExecutivePayrollStoreData {
  profiles: Record<string, ExecutivePayrollProfile>;
  petrolClaims: PetrolClaimRecord[];
}

const REPO_PAYROLL_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_executive_payroll.json');
const TMP_PAYROLL_PATH = path.join(os.tmpdir(), 'stuvvy_executive_payroll.json');
const GIST_FILENAME = 'stuvvy_executive_payroll.json';

const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyPayrollStore: ExecutivePayrollStoreData | undefined;
}

function normalizeStore(raw: any): ExecutivePayrollStoreData {
  return {
    profiles: raw && typeof raw.profiles === 'object' && raw.profiles ? raw.profiles : {},
    petrolClaims: raw && Array.isArray(raw.petrolClaims) ? raw.petrolClaims : [],
  };
}

export async function fetchPayrollStoreFromCloud(): Promise<ExecutivePayrollStoreData | null> {
  if (!GIST_ID) return null;
  const parsed = await fetchGistJsonFile<any>({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: GIST_FILENAME,
  });
  if (parsed) {
    return normalizeStore(parsed);
  }
  return null;
}

export async function savePayrollStoreToCloud(store: ExecutivePayrollStoreData): Promise<boolean> {
  return patchGistJsonFile({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: GIST_FILENAME,
    data: store,
  });
}

export async function getSavedPayrollStore(): Promise<ExecutivePayrollStoreData> {
  const cloudStore = await fetchPayrollStoreFromCloud();
  if (cloudStore) {
    globalThis.__stuvvyPayrollStore = cloudStore;
    try {
      fs.writeFileSync(TMP_PAYROLL_PATH, JSON.stringify(cloudStore, null, 2), 'utf-8');
    } catch {}
    return cloudStore;
  }

  if (globalThis.__stuvvyPayrollStore && typeof globalThis.__stuvvyPayrollStore === 'object') {
    return globalThis.__stuvvyPayrollStore;
  }

  for (const p of [TMP_PAYROLL_PATH, REPO_PAYROLL_PATH]) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
        const store = normalizeStore(parsed);
        globalThis.__stuvvyPayrollStore = store;
        return store;
      }
    } catch {}
  }

  const fresh: ExecutivePayrollStoreData = { profiles: {}, petrolClaims: [] };
  globalThis.__stuvvyPayrollStore = fresh;
  return fresh;
}

export async function savePayrollStore(store: ExecutivePayrollStoreData): Promise<void> {
  globalThis.__stuvvyPayrollStore = store;
  const json = JSON.stringify(store, null, 2);

  try {
    fs.writeFileSync(TMP_PAYROLL_PATH, json, 'utf-8');
  } catch {}

  try {
    const dir = path.dirname(REPO_PAYROLL_PATH);
    if (fs.existsSync(dir)) {
      fs.writeFileSync(REPO_PAYROLL_PATH, json, 'utf-8');
    }
  } catch {}

  await savePayrollStoreToCloud(store);
}

/**
 * Ensures an ExecutivePayrollProfile exists cleanly in memory with synced name/mobile.
 */
export function ensureExecutivePayrollProfile(
  store: ExecutivePayrollStoreData,
  exec: { id: string; name: string; mobile: string; createdAt?: string }
): ExecutivePayrollProfile {
  const existing = store.profiles[exec.id];
  if (existing) {
    existing.executiveName = exec.name;
    existing.executiveMobile = exec.mobile;
    existing.personalDetails = existing.personalDetails || {};
    existing.bankUpiDetails = existing.bankUpiDetails || {};
    existing.salaryMonths = existing.salaryMonths || {};
    return existing;
  }

  const profile: ExecutivePayrollProfile = {
    executiveId: exec.id,
    executiveName: exec.name,
    executiveMobile: exec.mobile,
    baseSalary: 0,
    personalDetails: {
      joiningDate: exec.createdAt ? exec.createdAt.slice(0, 10) : undefined,
    },
    bankUpiDetails: {
      preferredPayoutMode: 'upi',
    },
    salaryMonths: {},
    updatedAt: new Date().toISOString(),
  };
  store.profiles[exec.id] = profile;
  return profile;
}

export function filterAttendanceRecordsForExecutive(
  records: Array<{
    date: string;
    status: string;
    executiveMobile?: string;
    executiveName?: string;
    isRegularised?: boolean;
    regularisationStatus?: 'pending' | 'approved' | 'rejected' | string;
  }>,
  exec: { name?: string; mobile?: string }
): Array<{
  date: string;
  status: 'present' | 'half_day' | 'absent' | string;
  isRegularised?: boolean;
  regularisationStatus?: 'pending' | 'approved' | 'rejected' | string;
}> {
  const cleanMob = (exec.mobile || '').replace(/\D/g, '').slice(-10);
  const normName = (exec.name || '').trim().toUpperCase();
  return (records || []).filter((r) => {
    const rMob = (r.executiveMobile || '').replace(/\D/g, '').slice(-10);
    const rName = (r.executiveName || '').trim().toUpperCase();
    if (cleanMob && rMob && cleanMob === rMob) return true;
    return Boolean(normName && rName && normName === rName);
  });
}

export function filterLeaveRecordsForExecutive(
  leaves: ExecutiveLeaveRecord[] | undefined,
  exec: { id?: string; name?: string; mobile?: string }
): ExecutiveLeaveRecord[] {
  const cleanMob = (exec.mobile || '').replace(/\D/g, '').slice(-10);
  const normName = (exec.name || '').trim().toUpperCase();
  return (leaves || []).filter((l) => {
    if (exec.id && l.executiveId === exec.id) return true;
    const lMob = (l.executiveMobile || '').replace(/\D/g, '').slice(-10);
    if (cleanMob && lMob && cleanMob === lMob) return true;
    return Boolean(normName && l.executiveName?.trim().toUpperCase() === normName);
  });
}

/**
 * Builds the effective salary month record for a given YYYY-MM, ensuring month-end Salary Day
 * (30th or 31st based on calendar month, 28th/29th in Feb) and Joining Date / Attendance breakdown
 * are always computed accurately.
 */
export function resolveEffectiveSalaryMonthRecord(
  profile: ExecutivePayrollProfile,
  monthKey: string = getCurrentIstMonthKey(),
  attendanceRecords: Array<{
    date: string;
    status: string;
    isRegularised?: boolean;
    regularisationStatus?: 'pending' | 'approved' | 'rejected' | string;
  }> = [],
  customHolidays?: GovernmentHolidayEntry[],
  leaveRecords?: ExecutiveLeaveRecord[]
): ExecutiveSalaryMonthRecord {
  const salaryDayIso = getMonthSalaryDayIso(monthKey);
  const salaryDayDisplay = formatIsoToDisplayDate(salaryDayIso);
  const monthLabel = formatMonthKeyLabel(monthKey);
  const existing = profile.salaryMonths?.[monthKey];
  const baseForBreakdown =
    existing && typeof existing.baseSalaryAmount === 'number' && existing.baseSalaryAmount > 0
      ? existing.baseSalaryAmount
      : Number(profile.baseSalary || 0);

  const breakdown = calculateMonthlySalaryBreakdown({
    monthKey,
    baseSalary: baseForBreakdown,
    joiningDateIso: profile.personalDetails?.joiningDate,
    attendanceRecords,
    customHolidays,
    leaveRecords,
  });

  if (existing) {
    const resolvedBase =
      typeof existing.baseSalaryAmount === 'number' ? existing.baseSalaryAmount : Number(profile.baseSalary || 0);
    const resolvedBonus = typeof existing.bonusOrAdjustment === 'number' ? existing.bonusOrAdjustment : 0;
    const isAutoUnprocessed = existing.status === 'not_processed' && existing.updatedBy === 'auto';
    const resolvedNet = isAutoUnprocessed
      ? Math.max(0, breakdown.suggestedPayableSalary + resolvedBonus)
      : typeof existing.netSalaryAmount === 'number'
      ? existing.netSalaryAmount
      : Math.max(0, resolvedBase + resolvedBonus);
    const resolvedStatus: SalaryMonthStatus =
      existing.status === 'processed'
        ? 'processed'
        : existing.status === 'approved'
        ? 'approved'
        : 'not_processed';

    return {
      ...existing,
      monthKey,
      monthLabel,
      salaryDayIso,
      salaryDayDisplay,
      baseSalaryAmount: resolvedBase,
      bonusOrAdjustment: resolvedBonus,
      netSalaryAmount: resolvedNet,
      status: resolvedStatus,
      breakdown,
    };
  }

  const base = Number(profile.baseSalary || 0);
  return {
    monthKey,
    monthLabel,
    salaryDayIso,
    salaryDayDisplay,
    baseSalaryAmount: base,
    bonusOrAdjustment: 0,
    netSalaryAmount: breakdown.suggestedPayableSalary,
    status: 'not_processed',
    payoutMethod: profile.bankUpiDetails?.preferredPayoutMode || (profile.bankUpiDetails?.upiId ? 'gpay' : 'bank'),
    updatedAt: profile.updatedAt || new Date().toISOString(),
    breakdown,
  };
}

/**
 * Builds ordered list of salary months (window + any extra saved months) newest-first.
 */
export function getOrderedSalarySchedule(
  profile: ExecutivePayrollProfile,
  centerMonthKey: string = getCurrentIstMonthKey(),
  attendanceRecords: Array<{ date: string; status: string }> = [],
  customHolidays?: GovernmentHolidayEntry[],
  leaveRecords?: ExecutiveLeaveRecord[]
): ExecutiveSalaryMonthRecord[] {
  const keys = new Set<string>(getSalaryWindowMonthKeys(centerMonthKey, 3, 1));
  Object.keys(profile.salaryMonths || {}).forEach((k) => keys.add(k));
  return Array.from(keys)
    .sort((a, b) => b.localeCompare(a))
    .map((mk) => resolveEffectiveSalaryMonthRecord(profile, mk, attendanceRecords, customHolidays, leaveRecords));
}

export async function removeExecutivePayrollProfile(executiveId: string): Promise<void> {
  if (!executiveId) return;
  const store = await getSavedPayrollStore();
  let changed = false;
  if (store.profiles[executiveId]) {
    delete store.profiles[executiveId];
    changed = true;
  }
  if (changed) {
    await savePayrollStore(store);
  }
}
