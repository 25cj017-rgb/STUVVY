import type { NotificationCategory } from '@/lib/notificationStorage';

export type DashboardSubScreenTarget =
  | 'menu'
  | 'stuvvy-cards'
  | 'delivery-logs'
  | 'calendar-schedule'
  | 'subscription-logs'
  | 'referrals'
  | 'support'
  | 'notifications';

const CATEGORY_DEFAULT_ROUTES: Record<NotificationCategory, string> = {
  out_for_delivery: '/#delivery-logs',
  delivered: '/#delivery-logs',
  not_delivered: '/#delivery-logs',
  meal_pause: '/#calendar-schedule',
  cancellation: '/#subscription-logs',
  loyalty: '/#stuvvy-cards',
  announcement: '/#delivery-logs',
};

export function resolveNotificationTarget(item: {
  actionUrl?: string;
  category?: NotificationCategory;
}): string {
  const raw = (item.actionUrl || '').trim();
  if (raw) {
    // Strip origin if an absolute URL to stuvvy.in was stored
    const cleaned = raw.replace(/^https?:\/\/(?:www\.)?stuvvy\.in/i, '');
    if (cleaned.startsWith('/#') || cleaned.startsWith('/')) return cleaned;
    if (cleaned.startsWith('#')) return `/${cleaned}`;
    return `/${cleaned}`;
  }
  return (item.category && CATEGORY_DEFAULT_ROUTES[item.category]) || '/#delivery-logs';
}

export function mapHashToDashboardSubScreen(hashOrUrl?: string): {
  subScreen: DashboardSubScreenTarget;
  openPauseModal: boolean;
} | null {
  if (!hashOrUrl) return null;
  const clean = hashOrUrl.toLowerCase().trim();
  const hashPart = clean.includes('#') ? clean.slice(clean.indexOf('#') + 1) : clean.replace(/^\/+/, '');
  if (!hashPart) return null;

  if (hashPart === 'delivery-logs' || hashPart.includes('delivery-log') || hashPart.includes('track')) {
    return { subScreen: 'delivery-logs', openPauseModal: false };
  }
  if (hashPart === 'stuvvy-cards' || hashPart === 'stuvvy-card' || hashPart.includes('reward') || hashPart.includes('loyalty')) {
    return { subScreen: 'stuvvy-cards', openPauseModal: false };
  }
  if (hashPart === 'meal-pause') {
    return { subScreen: 'calendar-schedule', openPauseModal: true };
  }
  if (hashPart === 'calendar-schedule' || hashPart.includes('calendar') || hashPart.includes('pause') || hashPart.includes('schedule')) {
    return { subScreen: 'calendar-schedule', openPauseModal: false };
  }
  if (hashPart === 'referrals' || hashPart.includes('refer')) {
    return { subScreen: 'referrals', openPauseModal: false };
  }
  if (hashPart === 'subscription-logs' || hashPart.includes('subscription') || hashPart.includes('cancel')) {
    return { subScreen: 'subscription-logs', openPauseModal: false };
  }
  if (hashPart === 'notifications' || hashPart.includes('notification')) {
    return { subScreen: 'notifications', openPauseModal: false };
  }
  if (hashPart === 'support' || hashPart.includes('helpline')) {
    return { subScreen: 'support', openPauseModal: false };
  }
  if (hashPart === 'dashboard') {
    return { subScreen: 'menu', openPauseModal: false };
  }
  return null;
}

export function getNotificationActionLabel(
  targetUrl?: string,
  category?: NotificationCategory
): string {
  const url = (targetUrl || '').toLowerCase();
  if (url.includes('delivery-logs') || category === 'out_for_delivery' || category === 'delivered' || category === 'not_delivered') {
    return 'Track Delivery';
  }
  if (url.includes('stuvvy-card') || category === 'loyalty') {
    return 'Open Stuvvy Card';
  }
  if (url.includes('calendar-schedule') || url.includes('meal-pause') || category === 'meal_pause') {
    return 'Open Meal Scheduler';
  }
  if (url.includes('subscription-logs') && category === 'announcement') {
    return 'View & Download Receipt';
  }
  if (url.includes('subscription-logs') || category === 'cancellation') {
    return 'View Subscription';
  }
  if (url.includes('support') || url.includes('ticket') || url.includes('helpline')) {
    return 'Open Support Chat';
  }
  if (url.includes('/menu')) {
    return 'Explore Menu';
  }
  if (url.includes('/plans')) {
    return 'View Meal Plans';
  }
  if (url.includes('support') || url.includes('/contact-us')) {
    return 'Contact Support';
  }
  return 'Open Details';
}

export function getNotificationCategoryLabel(category: NotificationCategory): string {
  switch (category) {
    case 'out_for_delivery':
      return 'Out for Delivery';
    case 'delivered':
      return 'Delivered';
    case 'not_delivered':
      return 'Delivery Alert';
    case 'meal_pause':
      return 'Meal Schedule';
    case 'cancellation':
      return 'Subscription';
    case 'loyalty':
      return 'Loyalty Reward';
    default:
      return 'Kitchen Update';
  }
}
