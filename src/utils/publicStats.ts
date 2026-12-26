import type { CustomerRow } from '@/lib/customerSheets';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { formatStandardDate, parseDateFlexible } from '@/utils/subscriptionUtils';

export const KITCHEN_COOKING_START_ISO = '2026-11-12';

export interface StuvvyPublicMilestones {
  kitchenStartDisplay: string;
  daysCookingSinceLaunch: number;
  totalSubscribers: number;
  totalSubscriptionsBooked: number;
  repeatCustomersCount: number;
  repeatBookingsCount: number;
  singleCycleCustomersCount: number;
  subscriptionsLast30Days: number;
  repeatRatePercent: number;
  monthlyPlansCount: number;
  weeklyPlansCount: number;
  dailyPlansCount: number;
  proteinBowlCount: number;
  activeServiceAreasCount: number;
  asOfIstDisplay: string;
}

export function getIstDateIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Computes inclusive days of fresh kitchen service from 12 Nov 2026 in IST.
 * Example: 12 Nov 2026 -> 1 day; 26 Dec 2026 -> 45 days.
 */
export function computeDaysSinceKitchenLaunch(
  now: Date = new Date(),
  launchIso: string = KITCHEN_COOKING_START_ISO
): number {
  const todayIso = getIstDateIso(now);
  const [sy, sm, sd] = launchIso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  if (!sy || !sm || !sd || !ty || !tm || !td) return 1;
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const diffDays = Math.floor((todayUtc - startUtc) / (24 * 60 * 60 * 1000)) + 1;
  return Math.max(1, diffDays);
}

function classifyPlanBucket(planRaw?: string): 'monthly' | 'weekly' | 'daily' | 'protein' {
  const p = String(planRaw || '').toLowerCase();
  if (p.includes('protein') || p.includes('bowl')) return 'protein';
  if (p.includes('daily')) return 'daily';
  if (p.includes('weekly')) return 'weekly';
  return 'monthly';
}

function isWithinLastNDaysIst(dateStr: string | undefined, now: Date, days: number): boolean {
  if (!dateStr) return false;
  const parsed = parseDateFlexible(dateStr);
  if (!parsed || isNaN(parsed.getTime())) return false;
  const todayIso = getIstDateIso(now);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const itemUtc = Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  const diffDays = Math.floor((todayUtc - itemUtc) / (24 * 60 * 60 * 1000));
  return diffDays >= 0 && diffDays < days;
}

/**
 * Computes sanitized, aggregate-only milestones across ALL subscribers & plan cycles
 * (including past/completed cycles, without exposing any personal details or closed labels).
 */
export function computePublicMilestones(params: {
  customers: CustomerRow[];
  allSubmissions: CustomerRow[];
  now?: Date;
}): StuvvyPublicMilestones {
  const now = params.now || new Date();
  const customers = Array.isArray(params.customers) ? params.customers : [];
  const rawSubmissions =
    Array.isArray(params.allSubmissions) && params.allSubmissions.length > 0
      ? params.allSubmissions
      : customers;
  // Exclude synthetic transfer-recipient duplicates so sheet total matches real plan purchases (69)
  const submissions = rawSubmissions.filter((r) => !r.transferredFromName);

  let monthlyPlansCount = 0;
  let weeklyPlansCount = 0;
  let dailyPlansCount = 0;
  let proteinBowlCount = 0;
  let subscriptionsLast30Days = 0;

  for (const row of submissions) {
    const bucket = classifyPlanBucket(row.plan);
    if (bucket === 'monthly') monthlyPlansCount += 1;
    else if (bucket === 'weekly') weeklyPlansCount += 1;
    else if (bucket === 'daily') dailyPlansCount += 1;
    else if (bucket === 'protein') proteinBowlCount += 1;

    const refDate = row.startDate || row.purchaseDate;
    if (isWithinLastNDaysIst(refDate, now, 30)) {
      subscriptionsLast30Days += 1;
    }
  }

  const repeatCustomersCount = customers.filter((c) => {
    if (Array.isArray(c.subscriptionHistory) && c.subscriptionHistory.length >= 2) {
      return true;
    }
    if ((c.consecutiveMonths || 0) >= 2) return true;
    const st = (c.subscriberType || '').toLowerCase();
    return (
      st.includes('renewal') ||
      st.includes('upgrade') ||
      st.includes('downgraded') ||
      st.includes('switch')
    );
  }).length;

  const totalSubscribers = customers.length;
  const totalSubscriptionsBooked = submissions.length;
  const repeatBookingsCount = Math.max(0, totalSubscriptionsBooked - totalSubscribers);
  const singleCycleCustomersCount = Math.max(0, totalSubscribers - repeatCustomersCount);
  const repeatRatePercent =
    totalSubscribers > 0 ? Math.round((repeatCustomersCount / totalSubscribers) * 100) : 0;

  return {
    kitchenStartDisplay: formatStandardDate(KITCHEN_COOKING_START_ISO),
    daysCookingSinceLaunch: computeDaysSinceKitchenLaunch(now),
    totalSubscribers,
    totalSubscriptionsBooked,
    repeatCustomersCount,
    repeatBookingsCount,
    singleCycleCustomersCount,
    subscriptionsLast30Days,
    repeatRatePercent,
    monthlyPlansCount,
    weeklyPlansCount,
    dailyPlansCount,
    proteinBowlCount,
    activeServiceAreasCount: STUVVY_CORPORATE.serviceAreas.length,
    asOfIstDisplay: formatStandardDate(getIstDateIso(now)),
  };
}
