import type { CustomerRow } from '@/lib/customerSheets';
import type { CustomerPauseState } from '@/lib/pauseStorage';
import type { SubscriptionCancellationRecord } from '@/lib/cancellationStorage';
import type { DeliveryLogItem } from '@/lib/deliveryStorage';
import type { PosOrderRecord } from '@/utils/kitchenPosTypes';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { formatStandardDate, getPlanDurationDays, parseDateFlexible, toIsoDateOnly } from '@/utils/subscriptionUtils';
import { computeCyclePauseExtension, derivePaymentStateFromRaw } from '@/utils/operationalEligibility';
import { getScheduledMealsForDate, isMealPausedOnDate, isSundayDate } from '@/utils/mealScheduleUtils';
import { isCancelledOrderStatus } from '@/utils/cancellationUtils';
import { areCustomerNamesMatching, isTestCustomerName } from '@/utils/customerMatching';

export const KITCHEN_COOKING_START_ISO = '2026-11-12';

export interface StuvvyPublicMilestones {
  kitchenStartDisplay: string;
  daysCookingSinceLaunch: number;
  totalMealsDelivered: number;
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
  if (p.includes('stuvvy pro') || p.includes('stuvvypro') || p.includes('protein') || p.includes('bowl')) return 'protein';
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

export function isPaidPublicRow(row: CustomerRow): boolean {
  if (row.transferredFromName) return false;
  if (isTestCustomerName(row.name)) return false;
  const ordLow = String(row.orderStatus || '').trim().toLowerCase();
  const rawPay = String(row.paymentStatus || '').trim();
  if (
    ordLow === 'inactive' ||
    ordLow.includes('reject') ||
    ordLow.includes('pending') ||
    ordLow.includes('verification') ||
    ordLow.includes('fail')
  ) {
    return false;
  }
  if (!rawPay && !row.paymentAmount && (!ordLow || ordLow.includes('closed') || ordLow.includes('complet'))) {
    return true;
  }
  return derivePaymentStateFromRaw(row.paymentStatus, row.paymentAmount, row.orderStatus) === 'payment_verified';
}

function getIstHour(now: Date): number {
  const raw = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    hour12: false,
  }).format(now);
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 12;
}

function computeTotalMealsDelivered(params: {
  submissions: CustomerRow[];
  now: Date;
  pauseByMobile?: Record<string, CustomerPauseState>;
  cancellations?: SubscriptionCancellationRecord[];
  deliveryLogs?: DeliveryLogItem[];
  posOrders?: PosOrderRecord[];
}): number {
  const { submissions, now, pauseByMobile = {}, cancellations = [], deliveryLogs = [], posOrders = [] } = params;
  const todayIso = getIstDateIso(now);
  const istHour = getIstHour(now);

  // Track today's explicitly marked-delivered logs so real-time dispatches reflect before meal cutoff
  const todayDeliveredLogSet = new Set<string>();
  for (const log of deliveryLogs) {
    if (!log.isManualEntry && log.date === todayIso && log.status === 'delivered') {
      const mob = String(log.customerMobile || '').replace(/\D/g, '').slice(-10);
      if (mob) todayDeliveredLogSet.add(`${mob}_${log.mealSession}`);
    }
  }

  let totalMeals = 0;

  for (const row of submissions) {
    if (!isPaidPublicRow(row)) continue;
    const rawStart = row.startDate || row.purchaseDate;
    if (!rawStart) continue;
    const parsedStart = parseDateFlexible(rawStart);
    if (!parsedStart || Number.isNaN(parsedStart.getTime())) continue;
    parsedStart.setHours(0, 0, 0, 0);

    const startIso = toIsoDateOnly(parsedStart);
    if (startIso > todayIso) continue;

    const cleanMob = String(row.mobileNo || '').replace(/\D/g, '').slice(-10);
    const pauseState = cleanMob ? pauseByMobile[cleanMob] || null : null;
    const dur = getPlanDurationDays(row.plan);
    const extInfo = computeCyclePauseExtension({
      startDateObj: parsedStart,
      durationDays: dur,
      planName: row.plan,
      pauseState,
      requestedMeals: row.requestedMeals,
    });

    let effectiveStopIso = extInfo.effectiveEndIso < todayIso ? extInfo.effectiveEndIso : todayIso;
    let maxDaysCap: number | null = null;

    const cancelRec = cancellations.find(
      (rec) =>
        rec.status === 'cancelled' &&
        String(rec.customerMobile || '').replace(/\D/g, '').slice(-10) === cleanMob &&
        (!row.name || !rec.customerName || areCustomerNamesMatching(rec.customerName, row.name))
    );
    const isCancelledRow = Boolean(cancelRec) || isCancelledOrderStatus(row.orderStatus);
    if (isCancelledRow) {
      if (typeof cancelRec?.daysCompleted === 'number') {
        maxDaysCap = Math.max(0, cancelRec.daysCompleted);
      } else if (cancelRec?.cancelledAt) {
        const cDate = parseDateFlexible(cancelRec.cancelledAt);
        if (!Number.isNaN(cDate.getTime())) {
          const cIso = toIsoDateOnly(cDate);
          if (cIso < effectiveStopIso) effectiveStopIso = cIso;
        }
      } else {
        continue;
      }
    }

    const isProteinBowl = classifyPlanBucket(row.plan) === 'protein';
    const isTrialBowl = isProteinBowl && dur === 1;
    let cursor = new Date(parsedStart.getFullYear(), parsedStart.getMonth(), parsedStart.getDate());
    let countedDays = 0;

    while (toIsoDateOnly(cursor) <= effectiveStopIso) {
      if (maxDaysCap !== null && countedDays >= maxDaysCap) break;
      const dIso = toIsoDateOnly(cursor);

      if (isProteinBowl) {
        if (!isTrialBowl && isSundayDate(dIso)) {
          cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
          continue;
        }
        const deliveredToday =
          dIso < todayIso ||
          istHour >= 13 ||
          (cleanMob && todayDeliveredLogSet.has(`${cleanMob}_Lunch`));
        if (deliveredToday) {
          totalMeals += 1;
        }
      } else {
        const scheduledMeals = getScheduledMealsForDate(dIso, row.requestedMeals);
        for (const meal of scheduledMeals) {
          if (isMealPausedOnDate(pauseState, dIso, meal, row.requestedMeals)) continue;
          const cutoffMet =
            dIso < todayIso ||
            (meal === 'Breakfast' && istHour >= 9) ||
            (meal === 'Lunch' && istHour >= 13) ||
            (meal === 'Dinner' && istHour >= 20) ||
            Boolean(cleanMob && todayDeliveredLogSet.has(`${cleanMob}_${meal}`));
          if (cutoffMet) {
            totalMeals += 1;
          }
        }
      }

      countedDays += 1;
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
    }
  }

  for (const log of deliveryLogs) {
    if (log.isManualEntry && log.status === 'delivered') {
      totalMeals += Math.max(1, Number(log.mealQuantity) || 1);
    }
  }

  for (const order of posOrders) {
    if (order.status === 'dispatched' || order.status === 'ready') {
      const qty = (order.items || []).reduce((sum, item) => sum + Math.max(1, Number(item.quantity) || 1), 0);
      totalMeals += qty;
    }
  }

  return totalMeals;
}

/**
 * Computes sanitized, aggregate-only milestones across verified subscribers & plan cycles
 * (excluding unpaid, pending, verification-pending, or rejected signups).
 */
export function computePublicMilestones(params: {
  customers: CustomerRow[];
  allSubmissions: CustomerRow[];
  pauseByMobile?: Record<string, CustomerPauseState>;
  cancellations?: SubscriptionCancellationRecord[];
  deliveryLogs?: DeliveryLogItem[];
  posOrders?: PosOrderRecord[];
  now?: Date;
}): StuvvyPublicMilestones {
  const now = params.now || new Date();
  const rawCustomers = Array.isArray(params.customers) ? params.customers : [];
  const rawSubmissions =
    Array.isArray(params.allSubmissions) && params.allSubmissions.length > 0
      ? params.allSubmissions
      : rawCustomers;
  // Strictly exclude unpaid/pending/rejected registrations and synthetic transfer duplicates
  const submissions = rawSubmissions.filter(isPaidPublicRow);
  const paidCustomerMobiles = new Set(
    submissions.map((r) => String(r.mobileNo || '').replace(/\D/g, '').slice(-10)).filter(Boolean)
  );
  const customers = rawCustomers.filter(
    (c) =>
      isPaidPublicRow(c) ||
      (c.mobileNo && paidCustomerMobiles.has(String(c.mobileNo || '').replace(/\D/g, '').slice(-10)))
  );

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
    if (Array.isArray(c.subscriptionHistory)) {
      const paidHist = c.subscriptionHistory.filter((h) =>
        isPaidPublicRow({ ...c, ...h, transferredFromName: undefined } as CustomerRow)
      );
      if (paidHist.length >= 2) return true;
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

  const totalMealsDelivered = computeTotalMealsDelivered({
    submissions,
    now,
    pauseByMobile: params.pauseByMobile,
    cancellations: params.cancellations,
    deliveryLogs: params.deliveryLogs,
    posOrders: params.posOrders,
  });

  return {
    kitchenStartDisplay: formatStandardDate(KITCHEN_COOKING_START_ISO),
    daysCookingSinceLaunch: computeDaysSinceKitchenLaunch(now),
    totalMealsDelivered,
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
