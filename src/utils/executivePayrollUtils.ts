import { formatDisplayDate } from './subscriptionUtils';

export type SalaryMonthStatus = 'not_processed' | 'approved' | 'processed';
export type PetrolClaimStatus = 'submitted' | 'verified' | 'approved' | 'paid' | 'rejected';
export type PayoutMethod = 'gpay' | 'phonepe' | 'upi' | 'bank' | 'cash';
export type ExecutiveLeaveType = 'casual' | 'sick' | 'emergency' | 'paid';
export type ExecutiveLeaveStatus = 'pending' | 'approved' | 'rejected';

export const MONTHLY_PAID_LEAVE_QUOTA = 2;

export function normalizeLeaveType(raw?: string): 'casual' | 'sick' | 'emergency' {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'sick') return 'sick';
  if (v === 'emergency') return 'emergency';
  return 'casual'; // 'casual' and legacy 'paid' both map to Casual Leave (Paid)
}

export function formatLeaveTypeLabel(raw?: string): string {
  const norm = normalizeLeaveType(raw);
  if (norm === 'sick') return 'Sick Leave (Unpaid)';
  if (norm === 'emergency') return 'Emergency Leave (Unpaid)';
  return 'Casual Leave (Paid)';
}

export interface ExecutiveLeaveRecord {
  id: string;
  date: string; // YYYY-MM-DD
  executiveId: string;
  executiveName: string;
  executiveMobile?: string;
  leaveType: ExecutiveLeaveType;
  reason?: string;
  receiptNote?: string;
  receiptFileName?: string;
  receiptDataUrl?: string;
  status: ExecutiveLeaveStatus;
  appliedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface MonthlyLeaveBalanceSummary {
  monthKey: string;
  quota: number;
  casualUsed: number;
  sickUsed: number;
  emergencyUsed: number;
  paidUsed: number; // kept for legacy callers (= casualPaidUsed)
  totalApprovedLeaves: number;
  paidLeavesUsed: number;
  remainingPaidLeaves: number;
  lopDays: number;
  pendingLeavesCount: number;
}

export function computeMonthlyLeaveBalance(params: {
  monthKey: string;
  leaveRecords?: ExecutiveLeaveRecord[];
}): MonthlyLeaveBalanceSummary {
  const cleanMonth = String(params.monthKey || '').trim().slice(0, 7);
  const inMonth = (params.leaveRecords || []).filter((l) =>
    String(l.date || '').trim().startsWith(`${cleanMonth}-`)
  );
  const approved = inMonth.filter((l) => l.status === 'approved');
  const pending = inMonth.filter((l) => l.status === 'pending');

  const casualUsed = approved.filter((l) => normalizeLeaveType(l.leaveType) === 'casual').length;
  const sickUsed = approved.filter((l) => normalizeLeaveType(l.leaveType) === 'sick').length;
  const emergencyUsed = approved.filter((l) => normalizeLeaveType(l.leaveType) === 'emergency').length;
  const totalApprovedLeaves = approved.length;
  const paidLeavesUsed = Math.min(MONTHLY_PAID_LEAVE_QUOTA, casualUsed);
  const remainingPaidLeaves = Math.max(0, MONTHLY_PAID_LEAVE_QUOTA - casualUsed);
  const excessCasualLop = Math.max(0, casualUsed - MONTHLY_PAID_LEAVE_QUOTA);
  const lopDays = excessCasualLop + sickUsed + emergencyUsed;

  return {
    monthKey: cleanMonth,
    quota: MONTHLY_PAID_LEAVE_QUOTA,
    casualUsed,
    sickUsed,
    emergencyUsed,
    paidUsed: paidLeavesUsed,
    totalApprovedLeaves,
    paidLeavesUsed,
    remainingPaidLeaves,
    lopDays,
    pendingLeavesCount: pending.length,
  };
}

export interface GovernmentHolidayEntry {
  date: string; // YYYY-MM-DD
  name: string;
  kind: 'national' | 'tn_govt' | 'company';
}

export const STUVVY_GOVERNMENT_HOLIDAYS: GovernmentHolidayEntry[] = [
  { date: '2026-11-08', name: 'Deepavali', kind: 'tn_govt' },
  { date: '2026-12-25', name: 'Christmas Day', kind: 'national' },
  { date: '2027-01-01', name: "New Year's Day", kind: 'tn_govt' },
  { date: '2027-01-14', name: 'Bhogi / Pongal Eve', kind: 'tn_govt' },
  { date: '2027-01-15', name: 'Thai Pongal', kind: 'tn_govt' },
  { date: '2027-01-16', name: 'Thiruvalluvar Day', kind: 'tn_govt' },
  { date: '2027-01-17', name: 'Uzhavar Thirunal', kind: 'tn_govt' },
  { date: '2027-01-26', name: 'Republic Day', kind: 'national' },
  { date: '2027-03-29', name: 'Ugadi / Telugu New Year', kind: 'tn_govt' },
  { date: '2027-04-14', name: 'Tamil New Year & Ambedkar Jayanti', kind: 'tn_govt' },
  { date: '2027-05-01', name: 'May Day / Labour Day', kind: 'tn_govt' },
  { date: '2027-08-15', name: 'Independence Day', kind: 'national' },
  { date: '2027-10-02', name: 'Gandhi Jayanti', kind: 'national' },
  { date: '2027-10-19', name: 'Ayudha Pooja', kind: 'tn_govt' },
  { date: '2027-10-20', name: 'Vijayadashami', kind: 'tn_govt' },
  { date: '2027-10-29', name: 'Deepavali', kind: 'tn_govt' },
  { date: '2027-12-25', name: 'Christmas Day', kind: 'national' },
];

export function getAllMergedHolidays(
  customHolidays?: GovernmentHolidayEntry[]
): GovernmentHolidayEntry[] {
  const byDate = new Map<string, GovernmentHolidayEntry>();
  for (const h of STUVVY_GOVERNMENT_HOLIDAYS) {
    byDate.set(h.date, h);
  }
  for (const h of customHolidays || []) {
    if (h?.date && /^\d{4}-\d{2}-\d{2}$/.test(h.date) && h.name?.trim()) {
      byDate.set(h.date, { date: h.date, name: h.name.trim(), kind: h.kind || 'company' });
    }
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function getGovernmentHolidayForDate(
  dateIso?: string,
  customHolidays?: GovernmentHolidayEntry[]
): GovernmentHolidayEntry | null {
  const clean = String(dateIso || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const match = getAllMergedHolidays(customHolidays).find((h) => h.date === clean);
  return match || null;
}

export function getGovernmentHolidaysForMonth(
  monthKey: string,
  customHolidays?: GovernmentHolidayEntry[]
): GovernmentHolidayEntry[] {
  const cleanMonth = String(monthKey || '').trim().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(cleanMonth)) return [];
  return getAllMergedHolidays(customHolidays).filter((h) => h.date.startsWith(`${cleanMonth}-`));
}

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

export interface ExecutiveSalaryCalculationBreakdown {
  monthKey: string;
  daysInMonth: number;
  joiningDateIso: string | null;
  effectiveStartIso: string;
  effectiveEndIso: string;
  isPreJoining: boolean;
  isPartialJoiningMonth: boolean;
  eligibleDaysInMonth: number;
  eligibleDaysUpToToday: number;
  presentDays: number;
  halfDays: number;
  absentDays: number;
  holidayDays?: number;
  holidayDates?: string[];
  paidLeaveDays?: number;
  lopDays?: number;
  pendingRegularisationDays: number;
  loggedDaysCount: number;
  unloggedElapsedDays: number;
  checkInWorkedDays: number;
  absentDeductionDays: number;
  proRataWorkedDays: number;
  perDayRate: number;
  checkInEarnedSalary: number;
  absentDeductionAmount: number;
  proRataLessAbsentsSalary: number;
  proRataFullPotentialSalary: number;
  suggestedPayableSalary: number;
  summaryText: string;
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

/**
 * Calculates monthly payable salary using:
 * 1) Joining Date pro-rata (e.g. joined 23 Nov in 30-day month -> max 8/30 days eligible, never full salary)
 * 2) Daily Working / Check-In attendance logs (Present = 1.0, Half Day = 0.5, Absent = 0.0)
 * 3) Explicit Absent & Half-Day deductions from eligible days
 */
export function calculateMonthlySalaryBreakdown(params: {
  monthKey: string;
  baseSalary: number;
  joiningDateIso?: string;
  attendanceRecords: Array<{
    date: string;
    status: 'present' | 'half_day' | 'absent' | string;
    isRegularised?: boolean;
    regularisationStatus?: 'pending' | 'approved' | 'rejected' | string;
  }>;
  todayIso?: string;
  customHolidays?: GovernmentHolidayEntry[];
  leaveRecords?: ExecutiveLeaveRecord[];
}): ExecutiveSalaryCalculationBreakdown {
  const match = /^(\d{4})-(\d{2})$/.exec((params.monthKey || '').trim());
  const todayIso = params.todayIso || getTodayIstIsoDate();
  const [yStr, mStr] = match ? [match[1], match[2]] : todayIso.slice(0, 7).split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const monthKey = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
  const daysInMonth = new Date(year, month, 0).getDate();
  const monthStartIso = `${monthKey}-01`;
  const monthEndIso = `${monthKey}-${String(daysInMonth).padStart(2, '0')}`;
  const baseSalary = Math.max(0, Number(params.baseSalary || 0));

  const cleanJoining =
    params.joiningDateIso && /^\d{4}-\d{2}-\d{2}/.test(params.joiningDateIso.trim())
      ? params.joiningDateIso.trim().slice(0, 10)
      : null;

  const isPreJoining = Boolean(cleanJoining && cleanJoining > monthEndIso);
  const effectiveStartIso = cleanJoining && cleanJoining > monthStartIso ? cleanJoining : monthStartIso;
  const isPartialJoiningMonth = Boolean(cleanJoining && cleanJoining > monthStartIso && cleanJoining <= monthEndIso);

  const eligibleDaysInMonth = isPreJoining
    ? 0
    : Math.max(0, diffDaysIso(effectiveStartIso, monthEndIso) + 1);

  let eligibleDaysUpToToday = 0;
  if (!isPreJoining && todayIso >= effectiveStartIso) {
    const elapsedEnd = todayIso < monthEndIso ? todayIso : monthEndIso;
    eligibleDaysUpToToday = Math.max(0, diffDaysIso(effectiveStartIso, elapsedEnd) + 1);
  }

  // Deduplicate attendance logs per date within [effectiveStartIso .. monthEndIso].
  // Unapproved regularised records (pending/rejected) are excluded from Present/Half-Day salary until Admin approves.
  const statusByDate = new Map<string, 'present' | 'half_day' | 'absent'>();
  const pendingRegDates = new Set<string>();
  const monthHolidays = getGovernmentHolidaysForMonth(monthKey, params.customHolidays).filter(
    (h) => h.date >= effectiveStartIso && h.date <= monthEndIso && (h.date <= todayIso || todayIso >= monthEndIso)
  );
  const holidayDateSet = new Set(monthHolidays.map((h) => h.date));

  if (!isPreJoining) {
    for (const rec of params.attendanceRecords || []) {
      const d = (rec.date || '').trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
      if (d < effectiveStartIso || d > monthEndIso) continue;
      // Paid Government / Public Holiday can NEVER be marked Absent
      if (holidayDateSet.has(d)) {
        statusByDate.set(d, 'present');
        continue;
      }
      if (rec.isRegularised && rec.regularisationStatus && rec.regularisationStatus !== 'approved') {
        if (rec.regularisationStatus === 'pending') {
          pendingRegDates.add(d);
        }
        statusByDate.set(d, 'absent');
        continue;
      }
      if (rec.status === 'present' || rec.status === 'half_day' || rec.status === 'absent') {
        statusByDate.set(d, rec.status);
      }
    }
    // Credit every elapsed/current Government Holiday as a full Paid Working Day (never Absent)
    for (const hol of monthHolidays) {
      statusByDate.set(hol.date, 'present');
    }

    // Apply Executive Leaves:
    // - First 2 approved Casual Leaves/month = Paid (present)
    // - 3rd+ Casual Leave, Sick Leave, and Emergency Leave = Unpaid / Loss of Pay (absent)
    const approvedLeaves = (params.leaveRecords || [])
      .filter(
        (l) =>
          l.status === 'approved' &&
          l.date >= effectiveStartIso &&
          l.date <= monthEndIso &&
          !holidayDateSet.has(l.date)
      )
      .sort((a, b) => a.date.localeCompare(b.date));

    let casualPaidCount = 0;
    for (const lv of approvedLeaves) {
      const kind = normalizeLeaveType(lv.leaveType);
      if (kind === 'casual' && casualPaidCount < MONTHLY_PAID_LEAVE_QUOTA) {
        statusByDate.set(lv.date, 'present');
        casualPaidCount++;
      } else {
        statusByDate.set(lv.date, 'absent');
      }
    }
  }
  const holidayDays = isPreJoining ? 0 : monthHolidays.length;
  const holidayDates = isPreJoining ? [] : monthHolidays.map((h) => h.date);
  const leaveBal = isPreJoining
    ? { paidLeavesUsed: 0, lopDays: 0 }
    : computeMonthlyLeaveBalance({ monthKey, leaveRecords: params.leaveRecords });
  const paidLeaveDays = leaveBal.paidLeavesUsed;
  const lopDays = leaveBal.lopDays;
  const pendingRegularisationDays = pendingRegDates.size;

  let presentDays = 0;
  let halfDays = 0;
  let absentDays = 0;
  for (const st of statusByDate.values()) {
    if (st === 'present') presentDays++;
    else if (st === 'half_day') halfDays++;
    else if (st === 'absent') absentDays++;
  }

  const loggedDaysCount = presentDays + halfDays + absentDays;
  const unloggedElapsedDays = Math.max(0, eligibleDaysUpToToday - loggedDaysCount);
  const checkInWorkedDays = presentDays + 0.5 * halfDays;
  const absentDeductionDays = absentDays + 0.5 * halfDays;
  const proRataWorkedDays = Math.max(0, eligibleDaysInMonth - absentDeductionDays);

  const perDayRate = daysInMonth > 0 ? baseSalary / daysInMonth : 0;
  const checkInEarnedSalary = Math.round(perDayRate * checkInWorkedDays);
  const absentDeductionAmount = Math.round(perDayRate * absentDeductionDays);
  const proRataFullPotentialSalary = Math.round(perDayRate * eligibleDaysInMonth);
  const proRataLessAbsentsSalary = Math.round(perDayRate * proRataWorkedDays);

  const suggestedPayableSalary = isPreJoining
    ? 0
    : loggedDaysCount > 0 || todayIso <= monthEndIso
    ? checkInEarnedSalary
    : proRataLessAbsentsSalary;

  let summaryText = '';
  if (isPreJoining) {
    summaryText = `Joined ${formatIsoToDisplayDate(cleanJoining || '')} (Not employed in ${formatMonthKeyLabel(monthKey)})`;
  } else if (loggedDaysCount > 0) {
    const holSuffix = holidayDays > 0 ? ` • ${holidayDays} Paid Holiday${holidayDays > 1 ? 's' : ''}` : '';
    summaryText = `${presentDays}P • ${halfDays}H • ${absentDays}A${holSuffix} (${checkInWorkedDays}/${daysInMonth} paid days = ₹${checkInEarnedSalary.toLocaleString('en-IN')})`;
  } else if (isPartialJoiningMonth) {
    summaryText = `Joined ${formatIsoToDisplayDate(cleanJoining || '')} (${eligibleDaysInMonth}/${daysInMonth} eligible days = ₹${proRataLessAbsentsSalary.toLocaleString('en-IN')})`;
  } else {
    summaryText = `Full month eligible (${eligibleDaysInMonth}/${daysInMonth} days) • 0 check-in logs yet`;
  }

  return {
    monthKey,
    daysInMonth,
    joiningDateIso: cleanJoining,
    effectiveStartIso,
    effectiveEndIso: monthEndIso,
    isPreJoining,
    isPartialJoiningMonth,
    eligibleDaysInMonth,
    eligibleDaysUpToToday,
    presentDays,
    halfDays,
    absentDays,
    holidayDays,
    holidayDates,
    paidLeaveDays,
    lopDays,
    pendingRegularisationDays,
    loggedDaysCount,
    unloggedElapsedDays,
    checkInWorkedDays,
    absentDeductionDays,
    proRataWorkedDays,
    perDayRate: Math.round(perDayRate * 100) / 100,
    checkInEarnedSalary,
    absentDeductionAmount,
    proRataLessAbsentsSalary,
    proRataFullPotentialSalary,
    suggestedPayableSalary,
    summaryText,
  };
}

/** Payslips unlock 3 days after month-end salary date (e.g. 30 Nov -> 03 Dec). */
export const PAYSLIP_RELEASE_OFFSET_DAYS = 3;

export interface PayslipReleaseInfo {
  monthKey: string;
  monthLabel: string;
  salaryDayIso: string;
  salaryDayDisplay: string;
  releaseDateIso: string;
  releaseDateDisplay: string;
  isReleased: boolean;
  isPreJoining: boolean;
  daysRemaining: number;
  statusLabel: string;
}

export interface MonthlyPetrolClaimsSummary {
  monthKey: string;
  claims: Array<{
    id: string;
    claimDate: string;
    claimDateDisplay: string;
    periodLabel: string;
    totalBillAmount: number;
    claimAmount: number;
    approvedAmount: number;
    paidAmount: number;
    status: PetrolClaimStatus;
    payoutModeLabel: string;
    payoutTarget: string;
    paymentReference: string;
    processedDateDisplay: string;
    billNote: string;
  }>;
  totalClaimsCount: number;
  approvedOrPaidCount: number;
  pendingCount: number;
  totalBillAmount: number;
  totalClaimedAmount: number;
  totalApprovedAmount: number;
  totalApprovedOrPaidPetrol: number;
  totalPaidPetrolOnly: number;
  totalPendingPetrolAmount: number;
}

export interface ExecutiveMonthlyPayslipData {
  documentId: string;
  companyName: string;
  companySubTitle: string;
  companyLocation: string;
  monthKey: string;
  monthLabel: string;
  releaseInfo: PayslipReleaseInfo;
  executiveId: string;
  executiveName: string;
  executiveMobile: string;
  joiningDateDisplay: string;
  vehicleNumber: string;
  drivingLicenseNo: string;
  areasLabel: string;
  bankUpiDetails: {
    preferredPayoutModeLabel: string;
    upiId: string;
    accountHolderName: string;
    bankName: string;
    accountNumber: string;
    ifscCode: string;
  };
  salary: {
    baseSalaryAmount: number;
    bonusOrAdjustment: number;
    netSalaryAmount: number;
    status: SalaryMonthStatus;
    statusLabel: string;
    salaryDayDisplay: string;
    processedAtDisplay: string;
    payoutMethodLabel: string;
    payoutTarget: string;
    paymentReference: string;
    adminNote: string;
    breakdown: ExecutiveSalaryCalculationBreakdown;
  };
  petrol: MonthlyPetrolClaimsSummary;
  grandTotalEarningsAndClaims: number;
  generatedAtDisplay: string;
}

/**
 * Returns the payslip release date (month-end salary date + 3 days).
 * E.g. 2026-11 (30 Nov 2026) -> 2026-12-03 (03 Dec 2026).
 */
export function getPayslipReleaseDateIso(monthKey: string): string {
  return addDaysToIsoDate(getMonthSalaryDayIso(monthKey), PAYSLIP_RELEASE_OFFSET_DAYS);
}

/**
 * Computes whether an executive's monthly payslip (and petrol statement) is unlocked.
 * Unlocks immediately once salaryStatus === 'processed' (Credited & Processed by Admin),
 * never on 'approved' or 'not_processed'. Falls back to date-window check when salaryStatus is omitted.
 */
export function getPayslipAvailabilityStatus(params: {
  monthKey: string;
  todayIst?: string;
  isPreJoining?: boolean;
  salaryStatus?: SalaryMonthStatus;
}): PayslipReleaseInfo {
  const todayIst = params.todayIst || getTodayIstIsoDate();
  const salaryDayIso = getMonthSalaryDayIso(params.monthKey);
  const salaryDayDisplay = formatIsoToDisplayDate(salaryDayIso);
  const monthLabel = formatMonthKeyLabel(params.monthKey);
  const releaseDateIso = getPayslipReleaseDateIso(params.monthKey);
  const releaseDateDisplay = formatIsoToDisplayDate(releaseDateIso);
  const isPreJoining = Boolean(params.isPreJoining);

  if (isPreJoining) {
    return {
      monthKey: params.monthKey,
      monthLabel,
      salaryDayIso,
      salaryDayDisplay,
      releaseDateIso,
      releaseDateDisplay,
      isReleased: false,
      isPreJoining: true,
      daysRemaining: 0,
      statusLabel: `Pre-joining (${monthLabel})`,
    };
  }

  if (params.salaryStatus !== undefined) {
    const isReleased = params.salaryStatus === 'processed';
    return {
      monthKey: params.monthKey,
      monthLabel,
      salaryDayIso,
      salaryDayDisplay,
      releaseDateIso,
      releaseDateDisplay,
      isReleased,
      isPreJoining: false,
      daysRemaining: 0,
      statusLabel: isReleased
        ? 'Unlocked • Credited & Processed'
        : params.salaryStatus === 'approved'
        ? 'Approved • Unlocks when Credited & Processed'
        : 'Locked until Credited & Processed',
    };
  }

  const daysRemaining = Math.max(0, diffDaysIso(todayIst, releaseDateIso));
  const isReleased = todayIst >= releaseDateIso;

  return {
    monthKey: params.monthKey,
    monthLabel,
    salaryDayIso,
    salaryDayDisplay,
    releaseDateIso,
    releaseDateDisplay,
    isReleased,
    isPreJoining: false,
    daysRemaining,
    statusLabel: isReleased
      ? `Unlocked (${releaseDateDisplay})`
      : `Available on ${releaseDateDisplay} (${daysRemaining}d left)`,
  };
}

/**
 * Aggregates all non-rejected petrol claims falling in YYYY-MM for payslip inclusion.
 */
export function summarizePetrolClaimsForMonth<
  T extends {
    id: string;
    claimDate: string;
    submittedAt?: string;
    periodStart?: string;
    periodEnd?: string;
    totalBillAmount: number;
    claimAmount: number;
    approvedAmount?: number;
    paidAmount?: number;
    status: PetrolClaimStatus;
    payoutMode: PayoutMethod | string;
    upiId?: string;
    accountNumber?: string;
    ifscCode?: string;
    paymentReference?: string;
    processedDate?: string;
    paidAt?: string;
    billNote?: string;
  }
>(claims: T[], monthKey: string): MonthlyPetrolClaimsSummary {
  const inMonth = (claims || [])
    .filter((c) => {
      if (c.status === 'rejected') return false;
      const dateStr = (c.claimDate || c.submittedAt || '').trim().slice(0, 7);
      return dateStr === monthKey;
    })
    .sort((a, b) => (a.claimDate || a.submittedAt || '').localeCompare(b.claimDate || b.submittedAt || ''));

  let totalBillAmount = 0;
  let totalClaimedAmount = 0;
  let totalApprovedAmount = 0;
  let totalApprovedOrPaidPetrol = 0;
  let totalPaidPetrolOnly = 0;
  let totalPendingPetrolAmount = 0;
  let approvedOrPaidCount = 0;
  let pendingCount = 0;

  const formattedClaims = inMonth.map((c) => {
    const bill = Math.max(0, Number(c.totalBillAmount || 0));
    const claimed = Math.max(0, Number(c.claimAmount || 0));
    const resolvedApproved =
      c.status === 'approved' || c.status === 'paid'
        ? Math.max(0, Number(c.approvedAmount ?? c.claimAmount ?? 0))
        : 0;
    const resolvedPaid =
      c.status === 'paid'
        ? Math.max(0, Number(c.paidAmount ?? c.approvedAmount ?? c.claimAmount ?? 0))
        : 0;

    totalBillAmount += bill;
    totalClaimedAmount += claimed;

    if (c.status === 'approved' || c.status === 'paid') {
      approvedOrPaidCount++;
      totalApprovedAmount += resolvedApproved;
      totalApprovedOrPaidPetrol += c.status === 'paid' ? resolvedPaid : resolvedApproved;
      if (c.status === 'paid') {
        totalPaidPetrolOnly += resolvedPaid;
      }
    } else {
      pendingCount++;
      totalPendingPetrolAmount += claimed;
    }

    const startDisp = c.periodStart ? formatIsoToDisplayDate(c.periodStart) : '';
    const endDisp = c.periodEnd ? formatIsoToDisplayDate(c.periodEnd) : '';
    const periodLabel =
      startDisp && endDisp
        ? `${startDisp} – ${endDisp}`
        : formatIsoToDisplayDate(c.claimDate || c.submittedAt?.slice(0, 10) || '');

    const payoutTarget =
      normalizePayoutMethod(c.payoutMode) === 'cash'
        ? 'Cash Payout'
        : isUpiAppMode(c.payoutMode)
        ? c.upiId || 'Registered UPI'
        : `${c.accountNumber || '-'}${c.ifscCode ? ` (${c.ifscCode})` : ''}`;

    const procIso = c.processedDate || (c.paidAt ? c.paidAt.slice(0, 10) : '');

    return {
      id: c.id,
      claimDate: c.claimDate,
      claimDateDisplay: formatIsoToDisplayDate(c.claimDate || c.submittedAt?.slice(0, 10) || ''),
      periodLabel,
      totalBillAmount: bill,
      claimAmount: claimed,
      approvedAmount: resolvedApproved,
      paidAmount: resolvedPaid,
      status: c.status,
      payoutModeLabel: formatPayoutMethodLabel(c.payoutMode),
      payoutTarget,
      paymentReference: c.paymentReference || '-',
      processedDateDisplay: procIso ? formatIsoToDisplayDate(procIso) : '-',
      billNote: c.billNote || '',
    };
  });

  return {
    monthKey,
    claims: formattedClaims,
    totalClaimsCount: formattedClaims.length,
    approvedOrPaidCount,
    pendingCount,
    totalBillAmount,
    totalClaimedAmount,
    totalApprovedAmount,
    totalApprovedOrPaidPetrol,
    totalPaidPetrolOnly,
    totalPendingPetrolAmount,
  };
}

/**
 * Builds the complete payslip data model for a given month with company branding
 * ("Stuvvy.in", location strictly "Coimbatore, Tamil Nadu"), executive ID & banking/UPI,
 * salary breakdown, and monthly total petrol claims.
 */
export function buildExecutiveMonthlyPayslipData(params: {
  executiveId: string;
  executiveName: string;
  executiveMobile: string;
  areas?: string[];
  personalDetails?: {
    joiningDate?: string;
    vehicleNumber?: string;
    drivingLicenseNo?: string;
  };
  bankUpiDetails?: {
    preferredPayoutMode?: string;
    upiId?: string;
    accountHolderName?: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
  };
  salaryMonth: {
    monthKey: string;
    monthLabel: string;
    salaryDayIso: string;
    salaryDayDisplay: string;
    baseSalaryAmount: number;
    bonusOrAdjustment: number;
    netSalaryAmount: number;
    status: SalaryMonthStatus;
    payoutMethod?: string;
    paymentReference?: string;
    processedAt?: string;
    payoutTarget?: string;
    adminNote?: string;
    breakdown?: ExecutiveSalaryCalculationBreakdown;
  };
  petrolClaims: Array<{
    id: string;
    claimDate: string;
    submittedAt?: string;
    periodStart?: string;
    periodEnd?: string;
    totalBillAmount: number;
    claimAmount: number;
    approvedAmount?: number;
    paidAmount?: number;
    status: PetrolClaimStatus;
    payoutMode: PayoutMethod | string;
    upiId?: string;
    accountNumber?: string;
    ifscCode?: string;
    paymentReference?: string;
    processedDate?: string;
    paidAt?: string;
    billNote?: string;
  }>;
  todayIst?: string;
}): ExecutiveMonthlyPayslipData {
  const todayIst = params.todayIst || getTodayIstIsoDate();
  const { salaryMonth } = params;
  const monthKey = salaryMonth.monthKey;

  const fallbackBreakdown =
    salaryMonth.breakdown ||
    calculateMonthlySalaryBreakdown({
      monthKey,
      baseSalary: salaryMonth.baseSalaryAmount,
      joiningDateIso: params.personalDetails?.joiningDate,
      attendanceRecords: [],
      todayIso: todayIst,
    });

  // Pass salaryStatus so processed/credited unlocks immediately in ExecutivePayslipModal
  const releaseInfo = getPayslipAvailabilityStatus({
    monthKey,
    todayIst,
    isPreJoining: fallbackBreakdown.isPreJoining,
    salaryStatus: salaryMonth.status,
  });

  const petrol = summarizePetrolClaimsForMonth(params.petrolClaims || [], monthKey);
  const bd = params.bankUpiDetails || {};
  const pd = params.personalDetails || {};

  const idSuffix = (params.executiveId || 'EXEC').replace(/[^A-Za-z0-9]/g, '').slice(-6).toUpperCase();
  const documentId = `STV-PAY-${monthKey.replace('-', '')}-${idSuffix || 'EXEC'}`;

  const netSal = Math.max(0, Number(salaryMonth.netSalaryAmount || 0));

  const resolvedSalaryMethod =
    salaryMonth.payoutMethod || bd.preferredPayoutMode || (bd.upiId ? 'gpay' : 'bank');
  const resolvedSalaryTarget =
    (salaryMonth.payoutTarget || '').trim() ||
    (normalizePayoutMethod(resolvedSalaryMethod) === 'cash'
      ? 'Cash'
      : isUpiAppMode(resolvedSalaryMethod)
      ? bd.upiId || params.executiveMobile || '-'
      : bd.accountNumber || '-');

  return {
    documentId,
    companyName: 'Stuvvy.in',
    companySubTitle: 'Stuvvy Cloud Kitchen',
    companyLocation: 'Coimbatore, Tamil Nadu',
    monthKey,
    monthLabel: salaryMonth.monthLabel,
    releaseInfo,
    executiveId: params.executiveId,
    executiveName: params.executiveName,
    executiveMobile: params.executiveMobile,
    joiningDateDisplay: pd.joiningDate ? formatIsoToDisplayDate(pd.joiningDate) : '-',
    vehicleNumber: pd.vehicleNumber || '-',
    drivingLicenseNo: pd.drivingLicenseNo || '-',
    areasLabel: params.areas && params.areas.length > 0 ? params.areas.join(', ') : 'Coimbatore Zones',
    bankUpiDetails: {
      preferredPayoutModeLabel: formatPayoutMethodLabel(bd.preferredPayoutMode || (bd.upiId ? 'gpay' : 'bank')),
      upiId: bd.upiId || '-',
      accountHolderName: bd.accountHolderName || params.executiveName || '-',
      bankName: bd.bankName || '-',
      accountNumber: bd.accountNumber || '-',
      ifscCode: bd.ifscCode || '-',
    },
    salary: {
      baseSalaryAmount: Math.max(0, Number(salaryMonth.baseSalaryAmount || 0)),
      bonusOrAdjustment: Number(salaryMonth.bonusOrAdjustment || 0),
      netSalaryAmount: netSal,
      status: salaryMonth.status,
      statusLabel:
        salaryMonth.status === 'processed'
          ? 'Paid / Processed'
          : salaryMonth.status === 'approved'
          ? 'Approved • Credit Within 24 Hours'
          : 'Scheduled / Pending Settlement',
      salaryDayDisplay: salaryMonth.salaryDayDisplay,
      processedAtDisplay: salaryMonth.processedAt
        ? formatIsoToDisplayDate(salaryMonth.processedAt)
        : '-',
      payoutMethodLabel: formatPayoutMethodLabel(resolvedSalaryMethod),
      payoutTarget: resolvedSalaryTarget,
      paymentReference: salaryMonth.paymentReference || '-',
      adminNote: salaryMonth.adminNote || '',
      breakdown: fallbackBreakdown,
    },
    petrol,
    grandTotalEarningsAndClaims: netSal + petrol.totalApprovedOrPaidPetrol,
    generatedAtDisplay: formatIsoToDisplayDate(todayIst),
  };
}
