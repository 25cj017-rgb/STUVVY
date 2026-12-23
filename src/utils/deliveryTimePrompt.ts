export type MealSessionType = 'Breakfast' | 'Lunch' | 'Dinner';

export function getTodayIstIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value || String(now.getFullYear());
  const m = parts.find((p) => p.type === 'month')?.value || String(now.getMonth() + 1).padStart(2, '0');
  const d = parts.find((p) => p.type === 'day')?.value || String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentIstHour(now: Date = new Date()): number {
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  }).format(now);
  const parsed = parseInt(hourStr, 10);
  return Number.isFinite(parsed) ? parsed % 24 : now.getHours();
}

export function getCurrentIstTimeDisplay(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  })
    .format(now)
    .toUpperCase();
}

/**
 * Prompts for actual delivery time when marking Breakfast or Lunch as Delivered
 * after 2:00 PM IST (14:00) on today's date, or when catching up on a past date.
 */
export function shouldPromptForDeliveryTime(
  mealSession: MealSessionType | string,
  targetDateIso: string,
  now: Date = new Date()
): boolean {
  const session = String(mealSession || '').trim();
  const isBreakfastOrLunch = session === 'Breakfast' || session === 'Lunch';
  if (!isBreakfastOrLunch) return false;

  const todayIst = getTodayIstIso(now);
  if (targetDateIso && targetDateIso < todayIst) {
    return true;
  }
  if (!targetDateIso || targetDateIso === todayIst) {
    return getCurrentIstHour(now) >= 14; // 2:00 PM IST cutoff crossed
  }
  return false;
}

export function getMealTimePresets(mealSession: MealSessionType | string): string[] {
  if (mealSession === 'Breakfast') {
    return ['7:45 AM', '8:15 AM', '8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM'];
  }
  if (mealSession === 'Lunch') {
    return ['12:15 PM', '12:45 PM', '1:00 PM', '1:30 PM', '1:55 PM', '2:15 PM'];
  }
  return ['7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM', '9:30 PM'];
}

export function getDefaultTime24ForMeal(mealSession: MealSessionType | string): string {
  if (mealSession === 'Breakfast') return '08:30';
  if (mealSession === 'Lunch') return '13:15';
  return '20:30';
}

export function formatTime24ToDisplay12(hhmm: string): string {
  const match = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return '';
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  if (!Number.isFinite(hours) || !Number.isFinite(mins) || hours < 0 || hours > 23 || mins < 0 || mins > 59) {
    return '';
  }
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${hours}:${String(mins).padStart(2, '0')} ${period}`;
}

export function formatDisplay12ToTime24(display?: string): string {
  if (!display) return '';
  const match = String(display).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return '';
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const period = match[3].toUpperCase();
  if (hours < 1 || hours > 12 || mins < 0 || mins > 59) return '';
  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}
