import fs from 'fs';
import path from 'path';
import os from 'os';
import {
  getCurrentIstMonthKey,
  getMonthSalaryDayIso,
  formatIsoToDisplayDate,
  formatMonthKeyLabel,
  getSalaryWindowMonthKeys,
  SalaryMonthStatus,
  PetrolClaimStatus,
  PayoutMethod,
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
  paymentReference?: string;
  processedAt?: string;
  adminNote?: string;
  updatedAt: string;
  updatedBy?: string;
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
        return normalizeStore(JSON.parse(file.content));
      }
    }
  } catch (err) {
    console.warn('Notice: Could not fetch executive payroll store from GitHub Gist:', err);
  }
  return null;
}

export async function savePayrollStoreToCloud(store: ExecutivePayrollStoreData): Promise<boolean> {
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
    console.warn('Notice: Could not save executive payroll store to GitHub Gist:', err);
    return false;
  }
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

/**
 * Builds the effective salary month record for a given YYYY-MM, ensuring month-end Salary Day
 * (30th or 31st based on calendar month, 28th/29th in Feb) is always computed accurately.
 */
export function resolveEffectiveSalaryMonthRecord(
  profile: ExecutivePayrollProfile,
  monthKey: string = getCurrentIstMonthKey()
): ExecutiveSalaryMonthRecord {
  const salaryDayIso = getMonthSalaryDayIso(monthKey);
  const salaryDayDisplay = formatIsoToDisplayDate(salaryDayIso);
  const monthLabel = formatMonthKeyLabel(monthKey);
  const existing = profile.salaryMonths?.[monthKey];

  if (existing) {
    return {
      ...existing,
      monthKey,
      monthLabel,
      salaryDayIso,
      salaryDayDisplay,
      baseSalaryAmount:
        typeof existing.baseSalaryAmount === 'number' ? existing.baseSalaryAmount : profile.baseSalary || 0,
      bonusOrAdjustment: typeof existing.bonusOrAdjustment === 'number' ? existing.bonusOrAdjustment : 0,
      netSalaryAmount:
        typeof existing.netSalaryAmount === 'number'
          ? existing.netSalaryAmount
          : (profile.baseSalary || 0) + (existing.bonusOrAdjustment || 0),
      status: existing.status === 'processed' ? 'processed' : 'not_processed',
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
    netSalaryAmount: base,
    status: 'not_processed',
    payoutMethod: profile.bankUpiDetails?.preferredPayoutMode || (profile.bankUpiDetails?.upiId ? 'upi' : 'bank'),
    updatedAt: profile.updatedAt || new Date().toISOString(),
  };
}

/**
 * Builds ordered list of salary months (window + any extra saved months) newest-first.
 */
export function getOrderedSalarySchedule(
  profile: ExecutivePayrollProfile,
  centerMonthKey: string = getCurrentIstMonthKey()
): ExecutiveSalaryMonthRecord[] {
  const keys = new Set<string>(getSalaryWindowMonthKeys(centerMonthKey, 3, 1));
  Object.keys(profile.salaryMonths || {}).forEach((k) => keys.add(k));
  return Array.from(keys)
    .sort((a, b) => b.localeCompare(a))
    .map((mk) => resolveEffectiveSalaryMonthRecord(profile, mk));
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
