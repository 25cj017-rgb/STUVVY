export type AdminNotificationCategory =
  | 'customer_activity'
  | 'meal_pause'
  | 'subscription'
  | 'payment'
  | 'enquiry'
  | 'complaint'
  | 'kitchen'
  | 'delivery'
  | 'refund';

export type AdminNotificationPriority = 'low' | 'normal' | 'high' | 'urgent';

export type AdminTargetScreen =
  | 'overview'
  | 'dispatches'
  | 'customer-plans'
  | 'pending-registrations'
  | 'kitchen-prep'
  | 'kitchen-pos'
  | 'delivery-management'
  | 'attendance'
  | 'loyalty'
  | 'referrals'
  | 'website-profile'
  | 'partner-applications'
  | 'support-tickets'
  | 'notifications';

export interface AdminNotificationMetadata {
  customerName?: string;
  customerMobile?: string;
  planName?: string;
  selectedMeals?: string[];
  pauseStartDate?: string;
  pauseEndDate?: string;
  totalPausedDays?: number;
  pauseStatus?: string;
  submittedAtIst?: string;
  targetScreen?: AdminTargetScreen;
  targetDate?: string;
  enquiryId?: string;
  ticketId?: string;
  department?: string;
  fullMessage?: string;
  amount?: number;
  executiveId?: string;
  executiveName?: string;
}

export interface AdminNotificationDeliveryStatus {
  inApp: 'delivered';
  push: 'sent' | 'not_subscribed' | 'disabled' | 'failed';
  email: 'sent' | 'not_configured' | 'disabled' | 'failed';
  attempts: number;
  lastError?: string;
  lastAttemptAt: string;
}

export interface AdminNotificationItem {
  id: string;
  category: AdminNotificationCategory;
  priority: AdminNotificationPriority;
  title: string;
  message: string;
  read: boolean;
  readAt?: string;
  createdBy: 'customer' | 'driver' | 'admin' | 'system';
  createdAt: string;
  dateIst: string; // YYYY-MM-DD
  dedupeKey?: string;
  metadata?: AdminNotificationMetadata;
  deliveryStatus: AdminNotificationDeliveryStatus;
}

export type ExecutiveNotificationCategory =
  | 'assignment'
  | 'cancellation'
  | 'pause_change'
  | 'instruction'
  | 'petrol_payroll';

export interface ExecutiveNotificationItem {
  id: string;
  executiveId: string;
  category: ExecutiveNotificationCategory;
  priority: AdminNotificationPriority;
  title: string;
  message: string;
  date?: string;
  mealSession?: 'Breakfast' | 'Lunch' | 'Dinner';
  customerName?: string;
  read: boolean;
  createdAt: string;
  dedupeKey?: string;
}

export interface AdminNotificationSettings {
  enabledCategories: Record<AdminNotificationCategory, boolean>;
  adminEmails: string[];
  browserPushEnabled: boolean;
  emailAlertsEnabled: boolean;
  retentionDays: number;
}

export const ALL_ADMIN_NOTIFICATION_CATEGORIES: AdminNotificationCategory[] = [
  'customer_activity',
  'meal_pause',
  'subscription',
  'payment',
  'enquiry',
  'complaint',
  'kitchen',
  'delivery',
  'refund',
];

export const ADMIN_CATEGORY_LABELS: Record<AdminNotificationCategory, string> = {
  customer_activity: 'Customer Activities',
  meal_pause: 'Meal Pause & Resume',
  subscription: 'Subscription Activities',
  payment: 'Payments',
  enquiry: 'Enquiries',
  complaint: 'Complaints',
  kitchen: 'Kitchen Operations',
  delivery: 'Delivery Operations',
  refund: 'Refunds',
};
