import { formatDisplayDate } from './subscriptionUtils';

export type SalaryMonthStatus = 'not_processed' | 'processed';
export type PetrolClaimStatus = 'submitted' | 'verified' | 'approved' | 'paid' | 'rejected';
export type PayoutMethod = 'gpay' | 'phonepe' | 'upi' | 'bank' | 'cash';

/** Stuvvy kitchen started operations in November 2026. */
export const KITCHEN_START_MONTH_KEY = '2026-11';

export function normalizePayoutMethod(raw?: string): PayoutMethod {
  const v = (raw || '').trim().toLowerCase();
  if (v === 'gpay' || v === 'google pay' || v === 'googlepay') return 'gpay';
  if (v === 'phonepe' || v === 'phone pe') return 'phonepe';
  if (v === 'bank' || v === 'bank transfer' || v === 'imps' || v === 'neft') return 'bank';
  if (v === 'cash') return 'cash';
  return 'upi';
}

export function formatPayoutMethodLabel(mode?: string): string {
  const norm = normalizePayoutMethod(mode);
  if (norm === 'gpay') return 'GPay';
  if (norm === 'phonepe') return 'PhonePe';
  if (norm === 'bank') return 'Bank Transfer';
  if (norm === 'cash') return 'Cash';
  return 'UPI';
}

export function isUpiAppMode(mode?: string): boolean {
  const norm = normalizePayoutMethod(mode);
  return norm === 'gpay' || norm === 'phonepe' || norm === 'upi';
}

export interface PetrolClaimCycleSummary {
  isReminderDue: boolean;
  daysSinceLastClaim: number;
  daysUntilNext: number;
  lastClaimDateIso: string | null;
  lastClaimDateDisplay: string | null;
  nextDueDateIso: string;
  nextDueDateDisplay: string;
  effectiveNextDateIso: string;
  effectiveNextDateDisplay: string;
  nextClaimStatusText: string;
  reminderTitle: string;
  reminderMessage: string;
}

/**
 * Returns YYYY-MM-DD for today in IST (Asia/Kolkata).
 */
export function getTodayIstIsoDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

/**
 * Returns YYYY-MM for the current month in IST.
 */
export function getCurrentIstMonthKey(now: Date = new Date()): string {
  return getTodayIstIsoDate(now).slice(0, 7);
}

/**
 * Computes the month-end salary date (30th or 31st based on calendar month, 28th/29th in Feb).
 * Never uses arbitrary offsets so Dec -> 31, Nov -> 30, Feb -> 28/29.
 */
export function getMonthSalaryDayIso(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec((monthKey || '').trim());
  const todayKey = getCurrentIstMonthKey();
  const [yStr, mStr] = match ? [match[1], match[2]] : todayKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const lastDay = new Date(year, month, 0).getDate();
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

/**
 * Formats an ISO YYYY-MM-DD string using the unified Stuvvy format ("31 Dec 2026").
 */
export function formatIsoToDisplayDate(isoDate?: string): string {
  if (!isoDate) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return isoDate;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return formatDisplayDate(dt);
}

/**
 * Formats YYYY-MM as "Dec 2026".
 */
export function formatMonthKeyLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec((monthKey || '').trim());
  if (!match) return monthKey;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return dt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

/**
 * Returns YYYY-MM-DD shifted by deltaDays without timezone drift.
 */
export function addDaysToIsoDate(isoDate: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec((isoDate || '').trim());
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + deltaDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns whole day difference (toIso - fromIso).
 */
export function diffDaysIso(fromIso: string, toIso: string): number {
  const a = /^(\d{4})-(\d{2})-(\d{2})/.exec((fromIso || '').trim());
  const b = /^(\d{4})-(\d{2})-(\d{2})/.exec((toIso || '').trim());
  if (!a || !b) return 0;
  const t1 = Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]));
  const t2 = Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3]));
  return Math.round((t2 - t1) / (24 * 60 * 60 * 1000));
}

/**
 * Returns recent + upcoming month keys around a reference YYYY-MM so Admin and Executive
 * can review past, current, and next month-end salary schedules consistently.
 */
export function getSalaryWindowMonthKeys(centerMonthKey: string, pastCount = 3, futureCount = 1): string[] {
  const match = /^(\d{4})-(\d{2})$/.exec((centerMonthKey || '').trim());
  const year = match ? Number(match[1]) : 2026;
  const month = match ? Number(match[2]) : 12;
  const set = new Set<string>();
  for (let offset = -pastCount; offset <= futureCount; offset++) {
    const dt = new Date(Date.UTC(year, month - 1 + offset, 1));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const key = `${y}-${m}`;
    if (key >= KITCHEN_START_MONTH_KEY) {
      set.add(key);
    }
  }
  // Always ensure kitchen start month (Nov 2026) is included if centerMonthKey >= KITCHEN_START_MONTH_KEY
  if (centerMonthKey >= KITCHEN_START_MONTH_KEY) {
    set.add(KITCHEN_START_MONTH_KEY);
  }
  return Array.from(set).sort();
}

/**
 * Computes the 15-day petrol bill claim cycle, due reminder state, and admin-shared next claim status.
 */
export function computePetrolClaimCycle(params: {
  claims: Array<{ claimDate: string; status: PetrolClaimStatus }>;
  anchorDateIso?: string;
  todayIst?: string;
  adminNextClaimDate?: string;
  adminNextClaimStatus?: string;
}): PetrolClaimCycleSummary {
  const todayIst = params.todayIst || getTodayIstIsoDate();
  const validClaims = (params.claims || [])
    .filter((c) => c.status !== 'rejected' && /^\d{4}-\d{2}-\d{2}/.test(c.claimDate || ''))
    .sort((a, b) => b.claimDate.localeCompare(a.claimDate));

  const lastClaimDateIso = validClaims[0]?.claimDate?.slice(0, 10) || null;
  const cleanAnchor =
    params.anchorDateIso && /^\d{4}-\d{2}-\d{2}/.test(params.anchorDateIso)
      ? params.anchorDateIso.slice(0, 10)
      : todayIst;

  const cycleStartIso = lastClaimDateIso || cleanAnchor;
  const nextDueDateIso = addDaysToIsoDate(cycleStartIso, 15);

  const effectiveNextDateIso =
    params.adminNextClaimDate && /^\d{4}-\d{2}-\d{2}/.test(params.adminNextClaimDate)
      ? params.adminNextClaimDate.slice(0, 10)
      : nextDueDateIso;

  const daysSinceLastClaim = Math.max(0, diffDaysIso(cycleStartIso, todayIst));
  const daysUntilNext = diffDaysIso(todayIst, effectiveNextDateIso);
  const isReminderDue = daysUntilNext <= 0;

  const nextDueDateDisplay = formatIsoToDisplayDate(nextDueDateIso);
  const effectiveNextDateDisplay = formatIsoToDisplayDate(effectiveNextDateIso);
  const lastClaimDateDisplay = lastClaimDateIso ? formatIsoToDisplayDate(lastClaimDateIso) : null;

  const trimmedAdminStatus = (params.adminNextClaimStatus || '').trim();
  const nextClaimStatusText =
    trimmedAdminStatus ||
    (isReminderDue
      ? `15-day cycle due since ${effectiveNextDateDisplay}. Submit your petrol bill for Admin verification.`
      : `Next 15-day petrol claim scheduled for ${effectiveNextDateDisplay} (${daysUntilNext} day${daysUntilNext === 1 ? '' : 's'} left).`);

  const reminderTitle = isReminderDue
    ? '15-Day Petrol Bill Reminder'
    : 'Petrol Bill Cycle Active';

  const reminderMessage = isReminderDue
    ? `Your 15-day petrol claim window (${effectiveNextDateDisplay}) is due. Fill your total petrol bill, claim amount, and UPI or bank account details to submit for Admin verification.`
    : `Next 15-day petrol claim due on ${effectiveNextDateDisplay} (in ${daysUntilNext} day${daysUntilNext === 1 ? '' : 's'}). You can still submit a claim anytime.`;

  return {
    isReminderDue,
    daysSinceLastClaim,
    daysUntilNext,
    lastClaimDateIso,
    lastClaimDateDisplay,
    nextDueDateIso,
    nextDueDateDisplay,
    effectiveNextDateIso,
    effectiveNextDateDisplay,
    nextClaimStatusText,
    reminderTitle,
    reminderMessage,
  };
}

/**
 * Validates payout details provided during a petrol bill submission or bank/UPI profile save.
 */
export function validatePayoutDetailsInput(input: {
  payoutMode?: string;
  upiId?: string;
  accountHolderName?: string;
  accountNumber?: string;
  ifscCode?: string;
}): { valid: boolean; error?: string } {
  const mode = normalizePayoutMethod(input.payoutMode);
  const upi = (input.upiId || '').trim();
  const holder = (input.accountHolderName || '').trim();
  const acc = (input.accountNumber || '').trim().replace(/\s+/g, '');
  const ifsc = (input.ifscCode || '').trim().toUpperCase();

  if (mode === 'cash') {
    return { valid: true };
  }

  if (mode === 'gpay' || mode === 'phonepe' || mode === 'upi') {
    const cleanDigits = upi.replace(/\D/g, '');
    const isPhoneNumber = cleanDigits.length === 10 && /^[6-9]\d{9}$/.test(cleanDigits);
    const isUpiHandle = upi.includes('@') && upi.length >= 5;
    if (mode === 'gpay' || mode === 'phonepe') {
      if (!isUpiHandle && !isPhoneNumber) {
        return {
          valid: false,
          error: `Please enter a valid ${formatPayoutMethodLabel(mode)} UPI ID (e.g. name@okaxis) or 10-digit mobile number.`,
        };
      }
      return { valid: true };
    }
    if (!isUpiHandle) {
      return { valid: false, error: 'Please enter a valid UPI ID (e.g. name@okicici).' };
    }
    return { valid: true };
  }

  if (!holder) {
    return { valid: false, error: 'Account holder name is required for bank transfer.' };
  }
  if (!/^\d{6,20}$/.test(acc)) {
    return { valid: false, error: 'Please enter a valid bank account number (6–20 digits).' };
  }
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
    return { valid: false, error: 'Please enter a valid 11-character IFSC code (e.g. SBIN0001234).' };
  }
  return { valid: true };
}
