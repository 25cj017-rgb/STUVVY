import { MOCK_MENU_ITEMS } from '@/data/mockData';
import { DayOfWeek, MealTime, MenuItem } from '@/types';
import {
  calculateSubscriptionSchedule,
  formatDisplayDate,
  toIsoDateOnly,
} from '@/utils/subscriptionUtils';
import { getPausedMealsForDate, isSundayDate } from '@/utils/mealScheduleUtils';
import { resolveDishImage } from '@/utils/dishMediaResolver';
import type { StuvvySessionPayload } from '@/lib/authSession';

export interface AuthorizedMealEntry {
  id: string;
  mealTime: MealTime;
  name: string;
  description: string;
  portionSize: string;
  isVeg: boolean;
  calories: number;
  protein: string;
  standardPrice: number;
  image: string;
  tags: string[];
  isPaused: boolean;
}

export interface UnlockedMenuDay {
  dayIndex: number;
  dateIso: string;
  displayDate: string; // Always "13 Nov 2026"
  dayOfWeek: DayOfWeek;
  dayLabel: string;
  isToday: boolean;
  isSunday: boolean;
  isExtendedDay: boolean;
  isFullDayPaused: boolean;
  isLocked: false;
  meals: AuthorizedMealEntry[];
}

export interface LockedMenuDay {
  dayIndex: number;
  dateIso: string;
  displayDate: string;
  dayOfWeek: DayOfWeek;
  dayLabel: string;
  isToday: boolean;
  isSunday: boolean;
  isLocked: true;
}

export interface AuthorizedMenuResponse {
  success: true;
  accessTier: 'active_subscriber' | 'demo_subscriber' | 'expired' | 'visitor';
  isUnlocked: boolean;
  previewLimitDays: number;
  activePlanName?: string;
  activeTillDisplay?: string;
  extendedDaysCount?: number;
  days: UnlockedMenuDay[];
  lockedDays: LockedMenuDay[];
}

const JS_DAY_TO_KEY: DayOfWeek[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const JS_DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function resolveLocalDishImage(mealTime: MealTime, dayKey: DayOfWeek, isVeg: boolean, dishName?: string): string {
  if (dishName) {
    return resolveDishImage(
      dishName,
      mealTime === 'breakfast' ? 'breakfast' : mealTime === 'lunch' ? 'meals' : 'meals'
    );
  }
  if (dayKey === 'Sun' && !isVeg) return '/dishes/sunday_nonveg_feast.jpg';
  if (mealTime === 'breakfast') {
    if (dayKey === 'Mon' || dayKey === 'Wed') return '/dishes/ven_pongal.jpg';
    if (dayKey === 'Tue' || dayKey === 'Fri') return '/dishes/rava_upma.jpg';
    return '/dishes/steamed_idli.jpg';
  }
  if (mealTime === 'lunch') {
    return '/dishes/south_thali.jpg';
  }
  if (dayKey === 'Mon' || dayKey === 'Thu') return '/dishes/masala_dosa.jpg';
  if (dayKey === 'Tue' || dayKey === 'Fri') return '/dishes/poori_masala.jpg';
  return '/dishes/medu_vada.jpg';
}

function buildDayMeals(
  dayKey: DayOfWeek,
  dateIso: string,
  pausedMealsOnDate: string[]
): AuthorizedMealEntry[] {
  const isSun = dayKey === 'Sun';
  const targetSessions: MealTime[] = isSun ? ['lunch'] : ['breakfast', 'lunch', 'dinner'];
  const list: AuthorizedMealEntry[] = [];

  for (const session of targetSessions) {
    const matched = MOCK_MENU_ITEMS.find(
      (item: MenuItem) => item.days.includes(dayKey) && item.mealTimes.includes(session)
    );
    if (!matched) continue;

    const sessionLabel =
      session === 'breakfast' ? 'Breakfast' : session === 'lunch' ? 'Lunch' : 'Dinner';
    const isPaused = pausedMealsOnDate.some((p) => p.toLowerCase() === sessionLabel.toLowerCase());

    list.push({
      id: `${matched.id}-${dateIso}`,
      mealTime: session,
      name: matched.name,
      description: matched.description,
      portionSize: matched.portionSize,
      isVeg: matched.isVeg,
      calories: matched.nutritionalInfo?.calories || 420,
      protein: matched.nutritionalInfo?.protein || '12g',
      standardPrice: matched.standardPrice || 99,
      image: resolveLocalDishImage(session, dayKey, matched.isVeg, matched.name),
      tags: matched.tags.slice(0, 3),
      isPaused,
    });
  }

  return list;
}

/**
 * Pure backend menu compiler enforcing strict 3-day ceiling for non-subscribers & expired accounts.
 * Locked days NEVER serialize dish names, descriptions, images, or nutrition to API responses.
 */
export function buildAuthorizedMenuPayload(params: {
  session: StuvvySessionPayload | null;
  subscriberStatus?: {
    isActive: boolean;
    isExpired: boolean;
    isCancelled: boolean;
    planName?: string;
    startDate?: string;
    purchaseDate?: string;
    pausedMealsByDate?: Record<string, any>;
    requestedMeals?: string[];
    fullPausedDays?: number;
  };
  referenceDate?: Date;
  previewDaysCount?: number;
  totalHorizonDays?: number;
}): AuthorizedMenuResponse {
  const {
    session,
    subscriberStatus,
    referenceDate = new Date(),
    previewDaysCount = 3,
    totalHorizonDays = 14,
  } = params;

  const isDemo = session?.role === 'demo';
  const isActive =
    isDemo ||
    Boolean(subscriberStatus?.isActive && !subscriberStatus?.isExpired && !subscriberStatus?.isCancelled);

  const accessTier: AuthorizedMenuResponse['accessTier'] = isDemo
    ? 'demo_subscriber'
    : isActive
    ? 'active_subscriber'
    : subscriberStatus?.isExpired || subscriberStatus?.isCancelled
    ? 'expired'
    : 'visitor';

  const pausedCount = subscriberStatus?.fullPausedDays || (isDemo ? 1 : 0);
  const sched =
    isActive && subscriberStatus?.startDate
      ? calculateSubscriptionSchedule(
          subscriberStatus.startDate,
          subscriberStatus.purchaseDate,
          subscriberStatus.planName,
          referenceDate,
          pausedCount
        )
      : null;

  const originalEndIso = sched ? toIsoDateOnly(sched.originalEndDate) : '';
  const planEndIso = sched ? toIsoDateOnly(sched.endDate) : '';

  let maxUnlockedCount = previewDaysCount;
  let horizonCount = totalHorizonDays;

  if (isActive && sched) {
    const todayMid = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate()
    );
    const diffToEnd = Math.max(
      14,
      Math.min(38, Math.ceil((sched.endDate.getTime() - todayMid.getTime()) / 86_400_000) + 1)
    );
    maxUnlockedCount = diffToEnd;
    horizonCount = diffToEnd;
  } else if (isDemo) {
    maxUnlockedCount = 24;
    horizonCount = 24;
  }

  const days: UnlockedMenuDay[] = [];
  const lockedDays: LockedMenuDay[] = [];

  const baseToday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0
  );

  for (let i = 0; i < horizonCount; i++) {
    const d = new Date(baseToday.getFullYear(), baseToday.getMonth(), baseToday.getDate() + i);
    const dateIso = toIsoDateOnly(d);
    const displayDate = formatDisplayDate(d);
    const jsDay = d.getDay();
    const dayKey = JS_DAY_TO_KEY[jsDay];
    const dayLabel = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : JS_DAY_NAMES[jsDay];
    const isSunday = isSundayDate(dateIso);

    if (isActive || i < maxUnlockedCount) {
      const pausedOnDate = subscriberStatus?.pausedMealsByDate
        ? getPausedMealsForDate(
            {
              pausedMealsByDate: subscriberStatus.pausedMealsByDate,
              requestedMeals: subscriberStatus.requestedMeals as any,
            },
            dateIso,
            subscriberStatus.requestedMeals as any
          )
        : [];
      const meals = buildDayMeals(dayKey, dateIso, pausedOnDate);
      const isExtendedDay = Boolean(originalEndIso && dateIso > originalEndIso && dateIso <= planEndIso);

      days.push({
        dayIndex: i + 1,
        dateIso,
        displayDate,
        dayOfWeek: dayKey,
        dayLabel,
        isToday: i === 0,
        isSunday,
        isExtendedDay,
        isFullDayPaused: meals.length > 0 && meals.every((m) => m.isPaused),
        isLocked: false,
        meals,
      });
    } else {
      // Strictly strip all dish/meal metadata for locked Day 4+
      lockedDays.push({
        dayIndex: i + 1,
        dateIso,
        displayDate,
        dayOfWeek: dayKey,
        dayLabel,
        isToday: false,
        isSunday,
        isLocked: true,
      });
    }
  }

  return {
    success: true,
    accessTier,
    isUnlocked: isActive,
    previewLimitDays: previewDaysCount,
    activePlanName: subscriberStatus?.planName || (isDemo ? 'Monthly Plan (Demo)' : undefined),
    activeTillDisplay: sched?.endDateStr || (isDemo ? formatDisplayDate(new Date(baseToday.getTime() + 24 * 86_400_000)) : undefined),
    extendedDaysCount: pausedCount,
    days,
    lockedDays,
  };
}
