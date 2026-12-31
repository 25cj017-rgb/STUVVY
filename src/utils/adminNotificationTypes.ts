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
  | 'salary_payroll'
  | 'fuel_claim'
  | 'attendance_review'
  | 'petrol_payroll';

export const EXECUTIVE_CATEGORY_LABELS: Record<ExecutiveNotificationCategory, string> = {
  assignment: 'Route Assignment',
  cancellation: 'Plan Cancelled',
  pause_change: 'Meal Schedule Update',
  instruction: 'Operations Notice',
  salary_payroll: 'Stuvvy Payroll',
  fuel_claim: 'Fuel Reimbursement',
  attendance_review: 'Attendance Review',
  petrol_payroll: 'Stuvvy Payroll',
};

/**
 * Resolves a human-readable corporate label for executive notifications,
 * mapping legacy `'petrol_payroll'` records accurately by subject context.
 */
export function getExecutiveNotificationDisplayLabel(item: {
  category: ExecutiveNotificationCategory;
  title?: string;
  message?: string;
}): string {
  if (item.category === 'petrol_payroll') {
    const combined = `${item.title || ''} ${item.message || ''}`;
    if (/regularis|attendance/i.test(combined)) return 'Attendance Review';
    if (/petrol|fuel|claim|reimburs/i.test(combined) && !/salary/i.test(combined)) {
      return 'Fuel Reimbursement';
    }
    return 'Stuvvy Payroll';
  }
  return EXECUTIVE_CATEGORY_LABELS[item.category] || 'Operations Notice';
}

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
