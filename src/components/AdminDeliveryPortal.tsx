'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck, CheckCircle2, AlertTriangle, Clock, Truck,
  Search, Calendar, Filter, Phone, MessageSquare, RefreshCw,
  MapPin, User, ChevronRight, ChevronLeft, Lock, Key, ArrowLeft, Plus,
  FileText, Sparkles, X, Check, FileSpreadsheet, Ban, RotateCcw,
  BookOpen, ArrowRight, TrendingUp, Layers, Package, Eye,
  PauseCircle, PlayCircle, History, Info, CalendarRange, Timer, UserCheck, Users,
  LayoutDashboard, LogOut, Globe, ArrowLeftRight, Bell, ChefHat, ShieldAlert, Gift, Trash2, Store
} from 'lucide-react';
import { DeliveryLogItem } from '../app/api/admin/delivery-logs/route';
import { parseDateFlexible, getPlanDurationDays, formatDisplayDate, formatStandardDate, formatStandardDatesInText, classifyPlanTransition, PlanTransitionType, compareSubscribersNewestFirst } from '../utils/subscriptionUtils';
import { MealPauseModal } from './MealPauseModal';
import { CancelSubscriptionModal } from './CancelSubscriptionModal';
import { TransferSubscriptionModal } from './TransferSubscriptionModal';
import { AdminAttendanceTracker } from './AdminAttendanceTracker';
import { AdminOverviewDashboard } from './AdminOverviewDashboard';
import { AdminWebsiteSettings } from './AdminWebsiteSettings';
import { AdminPartnerApplications } from './AdminPartnerApplications';
import { AdminSupportTicketsDesk } from './AdminSupportTicketsDesk';
import { AdminLoyaltyManager } from './AdminLoyaltyManager';
import { AdminReferralsManager } from './AdminReferralsManager';
import { AdminKitchenPosDesk } from './AdminKitchenPosDesk';
import { AdminSubscriberTable } from './AdminSubscriberTable';
import { AdminNotificationCenterCard } from './AdminNotificationCenterCard';
import { AdminNotificationBell, AdminCentralNotificationCentre } from './AdminCentralNotificationCentre';
import { AdminPendingRegistrations } from './AdminPendingRegistrations';
import {
  findMatchingSentReceiptForCustomer,
  splitReceiptPlanAndBoxDeposit,
  type IssuedReceiptSummary,
} from '@/utils/paymentReceiptUtils';
import {
  AdminPaymentReceiptModal,
  PaymentReceiptCustomerOption,
  PaymentReceiptDraft,
} from './AdminPaymentReceiptModal';
import {
  AdminEditSubscriptionModal,
  EditableSubscriptionDraft,
} from './AdminEditSubscriptionModal';
import { StuvvySidebarShell, SidebarNavItem } from './StuvvySidebarShell';
import {
  computeCyclePauseExtension,
  derivePaymentStateFromRaw,
  isSubscriptionTransitionClosedStatus,
  resolveDeliveryAddressForMeal,
  type MealDeliveryLocations,
  RegistrationStatusOverride,
} from '../utils/operationalEligibility';
import type { AdminNotificationItem, AdminNotificationSettings } from '../lib/adminNotificationStorage';
import {
  AdminDeliveryManagement,
  AssignExecutiveModal,
  AdminExecutiveSummary,
  AdminCustomerDirectorySummary,
} from './AdminDeliveryManagement';
import {
  ExecutiveDashboard,
  ExecutiveLoginForm,
  AuthenticatedExecutive,
} from './ExecutiveDashboard';
import { makeCustomerKey, areCustomerNamesMatching, isTestCustomerName } from '../utils/customerMatching';
import { isCancelledOrderStatus } from '../utils/cancellationUtils';
import {
  shouldPromptForDeliveryTime,
  getMealTimePresets,
  getDefaultTime24ForMeal,
  formatTime24ToDisplay12,
  formatDisplay12ToTime24,
  getCurrentIstTimeDisplay,
  getTodayIstIso,
} from '../utils/deliveryTimePrompt';
import {
  getScheduledMealsForDate,
  getPausedMealsForDate,
  getActiveMealsForDate,
  isMealPausedOnDate,
  isWholeDatePaused,
  isSundayDate,
  formatPausedMealsSummary,
  MealSession,
} from '../utils/mealScheduleUtils';
import type { CustomerPauseState, MealPauseEvent } from '../lib/pauseStorage';
import type { SubscriptionCancellationRecord, CancellationAuditEvent } from '../lib/cancellationStorage';

interface AdminDeliveryPortalProps {
  onBackToApp?: () => void;
  onSwitchToCustomerLogin?: () => void;
}

export const AdminDeliveryPortal: React.FC<AdminDeliveryPortalProps> = ({
  onBackToApp,
  onSwitchToCustomerLogin,
}) => {
  // Passcode authentication state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('stuvvy_admin_auth') === 'true';
    }
    return false;
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Data state
  const [logs, setLogs] = useState<DeliveryLogItem[]>([]);
  const [customerDetailsMap, setCustomerDetailsMap] = useState<Map<string, any>>(new Map());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDate, _setSelectedDate] = useState<string>(() => getTodayIstIso());
  const setSelectedDate = (nextDate: string) => {
    _setSelectedDate(nextDate);
    if (!bulkPauseOpen) {
      setBulkPauseDate(nextDate);
    }
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('stuvvy_admin_selected_date', nextDate);
      } catch { }
    }
  };
  const [selectedMealSession, setSelectedMealSession] = useState<'All' | 'Breakfast' | 'Lunch' | 'Dinner'>('All');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'All' | 'delivered' | 'out_for_delivery' | 'pending' | 'not_received' | 'paused'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showClosedPlans, _setShowClosedPlans] = useState<boolean>(false);
  const setShowClosedPlans = (val: boolean) => {
    _setShowClosedPlans(val);
    setSelectedBulkPlanKeys(new Set());
    setBulkPauseOpen(false);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('stuvvy_admin_closed_plans', String(val));
      } catch { }
    }
  };
  const [partnerPendingCount, setPartnerPendingCount] = useState<number>(0);
  const [supportUnreadCount, setSupportUnreadCount] = useState<number>(0);
  const [adminNavScreen, _setAdminNavScreen] = useState<'overview' | 'dispatches' | 'kitchen-pos' | 'pending-registrations' | 'customer-plans' | 'meal-pauses' | 'delivery-management' | 'attendance' | 'loyalty' | 'referrals' | 'notifications' | 'website-profile' | 'partner-applications' | 'support-tickets'>('overview');
  const setAdminNavScreen = (
    screen: 'overview' | 'dispatches' | 'kitchen-pos' | 'pending-registrations' | 'customer-plans' | 'meal-pauses' | 'delivery-management' | 'attendance' | 'loyalty' | 'referrals' | 'notifications' | 'website-profile' | 'partner-applications' | 'support-tickets'
  ) => {
    _setAdminNavScreen(screen);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('stuvvy_admin_nav_screen', screen);
      } catch { }
      if (window.location.pathname === '/admin') {
        const nextUrl = screen === 'overview' ? '/admin' : `/admin?tab=${screen}`;
        window.history.replaceState({ adminScreen: screen }, '', nextUrl);
      }
    }
  };

  // Restore exact Admin sub-screen, dispatch date & closed toggle on refresh (zero-clobber)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const validScreens = [
      'overview', 'dispatches', 'kitchen-pos', 'pending-registrations', 'customer-plans',
      'meal-pauses', 'delivery-management', 'attendance', 'loyalty', 'referrals', 'notifications', 'website-profile', 'partner-applications', 'support-tickets',
    ];
    try {
      const sp = new URLSearchParams(window.location.search);
      const qp = sp.get('tab');
      const savedNav = sessionStorage.getItem('stuvvy_admin_nav_screen');
      const targetScreen = qp && validScreens.includes(qp) ? qp : savedNav && validScreens.includes(savedNav) ? savedNav : null;
      if (targetScreen) {
        _setAdminNavScreen(targetScreen as any);
      }
      const savedDate = sessionStorage.getItem('stuvvy_admin_selected_date');
      if (savedDate && /^\d{4}-\d{2}-\d{2}$/.test(savedDate)) {
        _setSelectedDate(savedDate);
      }
      const savedClosed = sessionStorage.getItem('stuvvy_admin_closed_plans');
      if (savedClosed === 'true') {
        _setShowClosedPlans(true);
      }
    } catch { }
  }, []);
  const pendingUpdatesRef = React.useRef<
    Map<string, { log: DeliveryLogItem; previousLog: DeliveryLogItem; queuedAt: number }>
  >(new Map());
  const queuedPayloadsRef = React.useRef<Map<string, Partial<DeliveryLogItem>>>(new Map());
  const inFlightIdsRef = React.useRef<Set<string>>(new Set());
  const queueFlushTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const queueFlushingRef = React.useRef<boolean>(false);
  const [directorySearch, setDirectorySearch] = useState('');
  const [rawSubmissions, setRawSubmissions] = useState<any[]>([]);
  const [attendanceBadge, setAttendanceBadge] = useState<{ presentToday: number; totalExecutives: number } | null>(null);

  // Admin Centralized Notification Centre + Pending Registrations state
  const [adminNotifications, setAdminNotifications] = useState<AdminNotificationItem[]>([]);
  const [adminUnreadCount, setAdminUnreadCount] = useState<number>(0);
  const [adminNotifSettings, setAdminNotifSettings] = useState<AdminNotificationSettings | null>(null);
  const [adminPushPublicKey, setAdminPushPublicKey] = useState<string | null>(null);
  const [adminPushSubCount, setAdminPushSubCount] = useState<number>(0);
  const [adminEmailConfigured, setAdminEmailConfigured] = useState<boolean>(false);
  const [pendingRegCount, setPendingRegCount] = useState<number>(0);
  const [registrationOverrides, setRegistrationOverrides] = useState<Record<string, RegistrationStatusOverride>>({});
  const lastUnreadSeenRef = React.useRef<number>(0);
  const lastExpiryBgCheckRef = React.useRef<number>(0);
  const isFetchingLogsRef = React.useRef<boolean>(false);
  const lastLogsFetchAtRef = React.useRef<number>(0);
  const notifSignatureRef = React.useRef<string>('');

  // Delivery Executive login gate & management state
  const [gateLoginMode, setGateLoginMode] = useState<'admin' | 'executive'>('admin');
  const [portalExecutive, setPortalExecutive] = useState<AuthenticatedExecutive | null>(null);
  const [executivesList, setExecutivesList] = useState<AdminExecutiveSummary[]>([]);
  const [execCustomersList, setExecCustomersList] = useState<AdminCustomerDirectorySummary[]>([]);
  const [execAssignmentsMap, setExecAssignmentsMap] = useState<Record<string, any>>({});
  const [execOverridesList, setExecOverridesList] = useState<any[]>([]);
  const [assignModalCustomer, setAssignModalCustomer] = useState<{
    customerKey: string;
    name: string;
    mobile: string;
    area: string;
    address?: string;
    assignedExecutiveId?: string | null;
    assignedExecutiveName?: string | null;
  } | null>(null);
  const [assignModalMeal, setAssignModalMeal] = useState<'Breakfast' | 'Lunch' | 'Dinner' | 'ALL'>('ALL');

  // Meal pause & centralized extension state
  const [customerPauseStates, setCustomerPauseStates] = useState<Record<string, CustomerPauseState>>({});
  const [globalPauseEvents, setGlobalPauseEvents] = useState<MealPauseEvent[]>([]);
  const [pauseMetrics, setPauseMetrics] = useState<any>(null);
  const [activePauseCustomer, setActivePauseCustomer] = useState<any | null>(null);
  const [showAdminPauseModal, setShowAdminPauseModal] = useState(false);

  // Daily Dispatches Bulk Customer Selection & Meal Pause state
  const [selectedBulkPlanKeys, setSelectedBulkPlanKeys] = useState<Set<string>>(() => new Set());
  const [bulkPauseOpen, setBulkPauseOpen] = useState(false);
  const [bulkPauseDate, setBulkPauseDate] = useState<string>(() => getTodayIstIso());
  const [bulkPauseMealScope, setBulkPauseMealScope] = useState<'ALL' | 'Breakfast' | 'Lunch' | 'Dinner'>('ALL');
  const [bulkPauseReason, setBulkPauseReason] = useState('Admin Bulk Pause');
  const [bulkPauseSubmitting, setBulkPauseSubmitting] = useState(false);
  const [activePlanDetailsModalCustomer, setActivePlanDetailsModalCustomer] = useState<any | null>(null);
  const [editSubDraft, setEditSubDraft] = useState<EditableSubscriptionDraft | null>(null);
  const [pauseSearchQuery, setPauseSearchQuery] = useState('');
  const [auditFilterPerformedBy, setAuditFilterPerformedBy] = useState<'all' | 'customer' | 'admin'>('all');

  // Two-way Subscription Cancellation state (Admin + Customer + Google Sheet)
  const [cancellationRecords, setCancellationRecords] = useState<Record<string, SubscriptionCancellationRecord>>({});
  const [globalCancelEvents, setGlobalCancelEvents] = useState<CancellationAuditEvent[]>([]);
  const [activeCancelCustomer, setActiveCancelCustomer] = useState<any | null>(null);
  const [showAdminCancelModal, setShowAdminCancelModal] = useState(false);
  const [activeTransferCustomer, setActiveTransferCustomer] = useState<any | null>(null);
  const [showAdminTransferModal, setShowAdminTransferModal] = useState(false);
  const [mergedPlanFilter, setMergedPlanFilter] = useState<'all' | 'active' | 'paused' | 'cancelled'>('all');
  const [auditActivityKind, setAuditActivityKind] = useState<'all' | 'pauses' | 'cancellations'>('all');
  const [deletedSubscribers, setDeletedSubscribers] = useState<Array<{ customerKey: string; name: string; mobile: string; deletedAt?: string; reason?: string }>>([]);

  const fetchCancellations = async () => {
    try {
      const res = await fetch('/api/subscription-cancellations?admin=true', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setCancellationRecords(data.records || {});
        setGlobalCancelEvents(data.events || []);
      }
    } catch (err) {
      console.warn('Failed to fetch admin cancellations:', err);
    }
  };

  const handleReactivatePlan = async (custName: string, custMobile: string, planName?: string, startDate?: string) => {
    try {
      const res = await fetch('/api/subscription-cancellations', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: custName,
          customerMobile: custMobile,
          planName,
          startDate,
          adminName: 'Stuvvy Kitchen Admin',
          reason: 'Admin reactivated subscription',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setCancellationRecords(data.records || {});
        setGlobalCancelEvents(data.events || []);
        showToast(data.message || `Reactivated subscription for ${custName}`);
        fetchLogs();
      }
    } catch {
      showToast('Failed to reactivate subscription.');
    }
  };

  const fetchMealPauses = async () => {
    try {
      const res = await fetch('/api/meal-pauses?admin=true', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setCustomerPauseStates(data.customers || {});
        const evts = data.events || data.globalEvents || [];
        setGlobalPauseEvents(evts);
        setPauseMetrics(data.stats || data.metrics || null);
      }
    } catch (err) {
      console.warn('Failed to fetch admin meal pauses:', err);
    }
  };

  const handleQuickUnpause = async (mobile: string, datesToResume: string[]) => {
    const cleanMob = (mobile || '').replace(/\D/g, '').slice(-10);
    if (!cleanMob || datesToResume.length === 0) return;

    try {
      const res = await fetch('/api/meal-pauses', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerMobile: cleanMob,
          datesToResume,
          performedBy: 'admin',
          performerName: 'Stuvvy Kitchen Admin',
          reason: 'Admin unpaused meals',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setCustomerPauseStates((prev) => ({
          ...prev,
          [cleanMob]: data.state,
        }));
        showToast(data.message || 'Meals unpaused & schedule restored.');
        fetchMealPauses();
        fetchLogs();
      } else {
        showToast(data.error || 'Could not unpause meals.');
      }
    } catch (err: any) {
      showToast(err.message || 'Network error while unpausing meals.');
    }
  };

  const handleDeleteSubscriber = async (item: any) => {
    const cleanMob = (item?.mobile || item?.mobileNo || '').replace(/\D/g, '').slice(-10);
    const custName = (item?.name || '').trim();
    if (!custName && !cleanMob) return;

    try {
      const res = await fetch('/api/customers', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': '8825',
        },
        body: JSON.stringify({
          name: custName,
          mobile: cleanMob,
          reason: 'Deleted by Admin via 3-dots menu',
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || `Deleted subscriber ${custName || cleanMob}`);
        await Promise.all([
          fetchLogs(),
          fetchExecutivesData(),
          fetchMealPauses(),
          fetchCancellations(),
        ]);
      } else {
        showToast(data.error || 'Could not delete subscriber.');
      }
    } catch (err: any) {
      showToast(err?.message || 'Network error while deleting subscriber.');
    }
  };

  const handleRestoreDeletedSubscriber = async (del: { customerKey?: string; name?: string; mobile?: string }) => {
    try {
      const res = await fetch('/api/customers', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': '8825',
        },
        body: JSON.stringify({
          name: del.name,
          mobile: del.mobile,
          customerKey: del.customerKey,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setDeletedSubscribers(Array.isArray(data.deletedList) ? data.deletedList : []);
        showToast(data.message || `Restored subscriber ${del.name || del.mobile}`);
        await Promise.all([
          fetchLogs(),
          fetchExecutivesData(),
          fetchMealPauses(),
          fetchCancellations(),
        ]);
      } else {
        showToast(data.error || 'Could not restore subscriber.');
      }
    } catch (err: any) {
      showToast(err?.message || 'Network error while restoring subscriber.');
    }
  };

  const filteredAuditEvents = useMemo(() => {
    return globalPauseEvents.filter((e) => {
      if (auditFilterPerformedBy === 'all') return true;
      return e.performedBy === auditFilterPerformedBy;
    });
  }, [globalPauseEvents, auditFilterPerformedBy]);

  // Issue modal state
  const [activeIssueLog, setActiveIssueLog] = useState<DeliveryLogItem | null>(null);
  const [issueReasonInput, setIssueReasonInput] = useState('');
  const [deliveryTimePromptLog, setDeliveryTimePromptLog] = useState<DeliveryLogItem | null>(null);
  const [deliveryTime24Input, setDeliveryTime24Input] = useState<string>('08:30');

  // Manual Add Delivery (Single / Bulk Orders & Extended 1-2 Day Subscriber Deliveries)
  const [showManualDeliveryModal, setShowManualDeliveryModal] = useState(false);
  const [manualRecipientType, setManualRecipientType] = useState<'subscriber' | 'external'>('subscriber');
  const [manualSubscriberSearch, setManualSubscriberSearch] = useState('');
  const [manualSelectedSubscriberKey, setManualSelectedSubscriberKey] = useState('');
  const [manualExtName, setManualExtName] = useState('');
  const [manualExtMobile, setManualExtMobile] = useState('');
  const [manualExtAddress, setManualExtAddress] = useState('');
  const [manualExtLocality, setManualExtLocality] = useState('');
  const [manualOrderKind, setManualOrderKind] = useState<'single' | 'bulk'>('single');
  const [manualMealsSelected, setManualMealsSelected] = useState<Record<'Breakfast' | 'Lunch' | 'Dinner', boolean>>({
    Breakfast: false,
    Lunch: true,
    Dinner: false,
  });
  const [manualMealQuantities, setManualMealQuantities] = useState<Record<'Breakfast' | 'Lunch' | 'Dinner', number>>({
    Breakfast: 1,
    Lunch: 1,
    Dinner: 1,
  });
  const [manualStatus, setManualStatus] = useState<'delivered' | 'out_for_delivery' | 'pending'>('delivered');
  const [manualAmount, setManualAmount] = useState('');
  const [manualNote, setManualNote] = useState('');
  const [savingManualDelivery, setSavingManualDelivery] = useState(false);

  // Feedback toast (green for confirmed writes, red for rejected/network errors)
  const [toastMessage, setToastMessage] = useState('');
  const [toastIsError, setToastIsError] = useState(false);

  // Payment Receipt Modal state
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptModalDraft, setReceiptModalDraft] = useState<PaymentReceiptDraft | null>(null);
  const [issuedReceiptsList, setIssuedReceiptsList] = useState<IssuedReceiptSummary[]>([]);

  const fetchIssuedReceiptsList = async () => {
    try {
      const res = await fetch('/api/admin/payment-receipt', {
        cache: 'no-store',
        headers: { 'x-admin-pin': '8825' },
      });
      const data = await res.json();
      if (data?.success && Array.isArray(data.receipts)) {
        setIssuedReceiptsList(data.receipts);
      }
    } catch { }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchIssuedReceiptsList();
    const onReceiptIssued = () => {
      fetchIssuedReceiptsList();
    };
    window.addEventListener('stuvvy-receipt-issued', onReceiptIssued);
    return () => window.removeEventListener('stuvvy-receipt-issued', onReceiptIssued);
  }, [isAuthenticated]);

  const showToast = (msg: string, isError = false) => {
    setToastMessage(msg);
    setToastIsError(isError);
    setTimeout(() => {
      setToastMessage('');
      setToastIsError(false);
    }, isError ? 4500 : 3000);
  };

  // Instant full CSV export with BOM so Excel opens with all customer data perfectly
  const handleExportCsv = (e: React.MouseEvent) => {
    e.preventDefault();
    const candidateLogs = targetQueueLogs.length > 0 ? targetQueueLogs : logs;
    const dateLogs = candidateLogs.filter((l) => l.date === selectedDate);
    const exportData = dateLogs.length > 0 ? dateLogs : candidateLogs;

    if (exportData.length === 0) {
      showToast('No customer orders found to export for ' + selectedDate);
      return;
    }

    const headers = [
      'CUSTOMER NAME',
      'DATE',
      'STATUS',
      'MOBILE NUMBER',
      'SUBSCRIPTION PLAN',
      'MEAL SESSION',
      'DELIVERY ADDRESS',
      'DELIVERED TIME',
      'DELIVERY / ISSUE NOTE'
    ];

    const escapeCsv = (val?: string) => {
      if (!val) return '""';
      return `"${String(val).replace(/"/g, '""')}"`;
    };

    const rows = exportData.map((l) => {
      let statusFormatted = 'PENDING';
      const cleanMob = (l.customerMobile || '').replace(/\D/g, '').slice(-10);
      const isDatePaused = isMealPausedOnDate(
        customerPauseStates[cleanMob],
        l.date || selectedDate,
        l.mealSession as MealSession
      );

      if (isDatePaused) statusFormatted = `PAUSED (${l.mealSession})`;
      else if (l.status === 'delivered') statusFormatted = 'DELIVERED';
      else if (l.status === 'not_received') statusFormatted = 'NOT DELIVERED';
      else if (l.status === 'paused') statusFormatted = 'CANCELED';
      else if (l.status === 'out_for_delivery') statusFormatted = 'OUT FOR DELIVERY';

      return [
        escapeCsv(l.customerName),
        escapeCsv(l.date || selectedDate),
        escapeCsv(statusFormatted),
        escapeCsv(l.customerMobile),
        escapeCsv(l.planName),
        escapeCsv(l.mealSession),
        escapeCsv(l.deliveryAddress),
        escapeCsv(l.deliveredAt || '-'),
        escapeCsv(l.issueReason || l.recipientNote || '-')
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Stuvvy_Delivery_Report_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${exportData.length} delivery records to Excel`);
  };

  // Instant export of Customer Plans Directory to Excel CSV
  const handleExportPlansCsv = () => {
    if (filteredDirectory.length === 0) {
      showToast('No customer plans to export');
      return;
    }

    const headers = [
      'CUSTOMER NAME',
      'MOBILE NUMBER',
      'CURRENT PLAN',
      'PAID STATUS',
      'PAID AMOUNT',
      'START DATE',
      'END DATE',
      'DURATION (DAYS)',
      'PAST PLANS / TRANSITION'
    ];

    const escapeCsv = (val?: string) => {
      if (!val) return '""';
      return `"${String(val).replace(/"/g, '""')}"`;
    };

    const rows = filteredDirectory.map((item) => {
      const pastPlansStr =
        item.previousPlans && item.previousPlans.length > 0
          ? item.previousPlans.map((p) => `${p.name} (${p.startDate || ''})`).join(' -> ')
          : item.transitionType && item.transitionType !== 'New'
            ? item.transitionType
            : item.isUpgraded
              ? 'Upgrade'
              : 'None (Direct Plan)';

      return [
        escapeCsv(item.name),
        escapeCsv(item.mobile),
        escapeCsv(item.currentPlan.name),
        escapeCsv(item.currentPlan.paymentStatus || 'Paid'),
        escapeCsv(item.currentPlan.paymentAmount || '-'),
        escapeCsv(item.currentPlan.startDate),
        escapeCsv(item.currentPlan.endDate),
        escapeCsv(String(item.currentPlan.durationDays || 30)),
        escapeCsv(pastPlansStr),
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Stuvvy_Customer_Plans_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredDirectory.length} customer plan records to Excel`);
  };

  // Quick Date Navigation Helpers
  const handlePrevDay = () => {
    const d = parseDateFlexible(selectedDate);
    d.setDate(d.getDate() - 1);
    setSelectedDate(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    );
  };

  const handleNextDay = () => {
    const d = parseDateFlexible(selectedDate);
    d.setDate(d.getDate() + 1);
    setSelectedDate(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    );
  };

  const handleToday = () => {
    setSelectedDate(getTodayIstIso());
  };

  const formattedDateDisplay = useMemo(() => {
    try {
      const d = parseDateFlexible(selectedDate);
      const now = new Date();
      const isToday =
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate();
      const formatted = d.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
      return isToday ? `Today • ${formatted}` : formatted;
    } catch {
      return selectedDate;
    }
  }, [selectedDate]);

  // Check Admin PIN (8825)
  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (cleaned === '8825') {
      setIsAuthenticated(true);
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('stuvvy_admin_auth', 'true');
      }
      setPinError('');
    } else {
      setPinError('Invalid Passcode. Please enter the 4-digit Kitchen Admin PIN.');
    }
  };

  // Fetch delivery logs + active customers so all 3 meals (Breakfast, Lunch, Dinner) are tracked per customer
  const fetchLogs = async (silent = false) => {
    if (silent && isFetchingLogsRef.current) return;
    isFetchingLogsRef.current = true;
    lastLogsFetchAtRef.current = Date.now();
    if (!silent) setLoading(true);
    try {
      const cacheBust = Date.now();
      const freshQuery = silent ? '' : '&fresh=1';
      const [logsRes, custRes, pauseRes, cancelRes] = await Promise.all([
        fetch(`/api/admin/delivery-logs?date=${selectedDate}&t=${cacheBust}`, { cache: 'no-store' }),
        fetch(`/api/customers?includeDeleted=true${freshQuery}&t=${cacheBust}`, { cache: 'no-store', headers: { 'x-admin-pin': '8825' } }).catch(() => null),
        fetch(`/api/meal-pauses?admin=true&t=${cacheBust}`, { cache: 'no-store' }).catch(() => null),
        fetch(`/api/subscription-cancellations?admin=true&t=${cacheBust}`, { cache: 'no-store' }).catch(() => null),
      ]);
      const data = await logsRes.json();
      const existingLogs: DeliveryLogItem[] = data.success && Array.isArray(data.logs) ? data.logs : [];

      // Update pause states from fresh fetch
      let latestPauseStates: Record<string, CustomerPauseState> = {};
      if (pauseRes && pauseRes.ok) {
        try {
          const pauseData = await pauseRes.json();
          if (pauseData?.success) {
            latestPauseStates = pauseData.customers || {};
            setCustomerPauseStates(latestPauseStates);
            const evts = pauseData.events || pauseData.globalEvents || [];
            setGlobalPauseEvents(evts);
            setPauseMetrics(pauseData.stats || pauseData.metrics || null);
          }
        } catch { }
      }

      // Update cancellation records from fresh fetch
      let latestCancelRecords: Record<string, SubscriptionCancellationRecord> = {};
      if (cancelRes && cancelRes.ok) {
        try {
          const cancelData = await cancelRes.json();
          if (cancelData?.success) {
            latestCancelRecords = cancelData.records || {};
            setCancellationRecords(latestCancelRecords);
            setGlobalCancelEvents(cancelData.events || []);
          }
        } catch { }
      }

      // Server API is ALWAYS the single source of truth across Mobile & Laptop.
      // Never merge stale device-local localStorage over server logs; only preserve
      // clicks on THIS tab that are actively queued or in-flight to the server right now.
      const mergedById = new Map<string, DeliveryLogItem>();
      for (const l of existingLogs) {
        mergedById.set(l.id, l);
      }
      for (const [id, entry] of pendingUpdatesRef.current.entries()) {
        if (queuedPayloadsRef.current.has(id) || inFlightIdsRef.current.has(id)) {
          mergedById.set(id, entry.log);
        } else {
          pendingUpdatesRef.current.delete(id);
        }
      }
      const combinedExisting = Array.from(mergedById.values()).sort(
        (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
      );

      let allPlanSubmissions: any[] = [];
      if (custRes && custRes.ok) {
        const custData = await custRes.json();
        if (custData?.success) {
          allPlanSubmissions = Array.isArray(custData.allSubmissions) && custData.allSubmissions.length > 0
            ? custData.allSubmissions
            : (Array.isArray(custData.customers) ? custData.customers : []);
          if (Array.isArray(custData.deletedList)) {
            setDeletedSubscribers(custData.deletedList);
          }
        }
      }

      // Helper to generate unique key combining customer name and 10-digit mobile number
      const makeCustKey = (name?: string, mobile?: string) => {
        const n = (name || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        const m = (mobile || '').replace(/\D/g, '').slice(-10);
        return `${n}_${m}`;
      };

      // Helper to generate unique plan key so every plan subscription is tracked separately (even when upgraded)
      const makePlanKey = (name?: string, mobile?: string, plan?: string, startDate?: string, sNo?: number | string) => {
        const custKey = makeCustKey(name, mobile);
        const p = (plan || 'plan').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        const d = (startDate || '').replace(/\D/g, '') || String(sNo || '');
        return `${custKey}_${p}_${d}`;
      };

      // Map plan details and their opted meals from Google Sheets
      const customerMap = new Map<
        string,
        {
          planKey: string;
          customerKey: string;
          name: string;
          mobile: string;
          plan: string;
          address: string;
          addresses?: string[];
          sameLocationForAllMeals?: boolean;
          mealDeliveryLocations?: MealDeliveryLocations;
          locality: string;
          paymentAmount?: string;
          paymentStatus?: string;
          orderStatus?: string;
          startDate?: string;
          endDate?: string;
          durationDays?: number;
          isClosed?: boolean;
          isCancelled?: boolean;
          hasInsulatedLunchBox?: boolean;
          lunchBoxDeposit?: number;
          closeReason?: string;
          closeReasonTag?: string;
          isUpcoming?: boolean;
          upcomingReason?: string;
          requestedMeals?: string[];
          isExtendedDelivery?: boolean;
          pauseExtensionDays?: number;
          nominalEndDate?: string;
        }
      >();

      for (let idx = 0; idx < allPlanSubmissions.length; idx++) {
        const c = allPlanSubmissions[idx];
        if (isTestCustomerName(c.name)) continue;
        const mob = (c.mobileNo || '').replace(/\D/g, '').slice(-10);
        if (!mob) continue;
        const custKey = makeCustKey(c.name, mob);
        const planKey = makePlanKey(c.name, mob, c.plan, c.startDate, c.sNo || idx);

        const rawOrderStatus = (c.orderStatus || '').trim().toLowerCase();
        const payState = derivePaymentStateFromRaw(c.paymentStatus, c.paymentAmount, c.orderStatus);
        const isPaymentVerified = payState === 'payment_verified';
        const activeCancel =
          latestCancelRecords[custKey] ||
          Object.values(latestCancelRecords).find(
            (rec) => rec.customerMobile === mob && areCustomerNamesMatching(rec.customerName, c.name)
          );
        const isCustCancelled = activeCancel?.status === 'cancelled' || (!activeCancel && isCancelledOrderStatus(c.orderStatus));

        // Automatic Plan Date & Cycle-Accurate Pause Extension Check:
        // Daily = 1 day, Weekly = 7 days, Monthly = 30 days (+ cycle full-day pause extensions)
        const duration = getPlanDurationDays(c.plan);
        const hasStart = Boolean((c.startDate || '').trim());
        const startDateObj = parseDateFlexible(c.startDate);
        startDateObj.setHours(0, 0, 0, 0);

        const pStateForCustomer = latestPauseStates[mob] || customerPauseStates[mob];
        const cycleExt = computeCyclePauseExtension({
          startDateObj,
          durationDays: duration,
          planName: c.plan,
          pauseState: pStateForCustomer,
          requestedMeals: c.requestedMeals,
        });
        const nominalLastActive = cycleExt.nominalEndObj;
        const lastActiveDate = cycleExt.effectiveEndObj;
        const pauseExtensionDays = cycleExt.extensionDays;

        const selDateObj = parseDateFlexible(selectedDate);
        selDateObj.setHours(0, 0, 0, 0);

        const isTransitionClosed = isSubscriptionTransitionClosedStatus(c.orderStatus);
        const isSheetAutoClosedAfterDuration =
          rawOrderStatus.includes('closed') ||
          rawOrderStatus === 'delivered' ||
          rawOrderStatus === 'completed' ||
          rawOrderStatus === 'expired';
        const hasActiveExtendedPauseDays =
          hasStart &&
          pauseExtensionDays > 0 &&
          selDateObj.getTime() <= lastActiveDate.getTime() &&
          !isTransitionClosed;

        const isExplicitlyClosed =
          (isSheetAutoClosedAfterDuration && !hasActiveExtendedPauseDays) ||
          rawOrderStatus === 'inactive' ||
          rawOrderStatus.includes('reject') ||
          !isPaymentVerified ||
          isCustCancelled;

        // If the selected dispatch date is strictly after the pause-extended end date, the plan has ended!
        const isDateExpired = hasStart && selDateObj.getTime() > lastActiveDate.getTime();
        const isUpcoming = !hasStart || selDateObj.getTime() < startDateObj.getTime();
        const isClosed = isExplicitlyClosed || isDateExpired;
        const isExtendedDelivery =
          !isClosed &&
          !isUpcoming &&
          hasStart &&
          pauseExtensionDays > 0 &&
          selDateObj.getTime() > nominalLastActive.getTime() &&
          selDateObj.getTime() <= lastActiveDate.getTime();

        let closeReason = 'This plan is closed & fully delivered. No kitchen dispatch required.';
        let closeReasonTag = 'Plan Closed';

        if (isCustCancelled) {
          closeReason = activeCancel
            ? `CANCELLED: ${activeCancel.reason}.`
            : 'CANCELLED: Subscription marked Cancelled. Kitchen dispatch permanently stopped.';
          closeReasonTag = 'CANCELLED';
        } else if (!isPaymentVerified || rawOrderStatus === 'inactive' || rawOrderStatus.includes('reject')) {
          closeReason = 'Payment pending or unverified registration. Excluded from Kitchen Prep & Delivery Dispatches until Admin verifies payment and activates subscription.';
          closeReasonTag = payState === 'payment_failed' ? 'Payment Failed' : 'Payment Pending';
        } else if (isExplicitlyClosed && (c.subscriberType?.toLowerCase().includes('upgrad') || c.subscriberType?.toLowerCase().includes('downgrad') || c.subscriberType?.toLowerCase().includes('renew') || c.previousPlan)) {
          const closedTransition = classifyPlanTransition(c.plan, c.previousPlan, c.subscriberType);
          if (closedTransition === 'Upgrade') {
            closeReason = 'This plan was upgraded to a new plan. No dispatch required for this old plan.';
            closeReasonTag = 'Completed / Upgraded';
          } else if (closedTransition === 'Downgraded') {
            closeReason = 'This plan transitioned to a downgraded plan. No dispatch required for this old plan.';
            closeReasonTag = 'Completed / Downgraded';
          } else if (closedTransition === 'Renewal / Re-activation') {
            closeReason = 'This plan period completed and was renewed. No dispatch required for this old plan.';
            closeReasonTag = 'Completed / Renewed';
          } else {
            closeReason = 'This plan period completed and moved to a newer subscription. No dispatch required for this old plan.';
            closeReasonTag = 'Completed / Transitioned';
          }
        } else if (duration === 1) {
          closeReason = `This 1-day Daily Plan ended on ${lastActiveDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}. No active dispatch required today.`;
          closeReasonTag = '1-Day Plan Closed';
        } else if (isDateExpired) {
          closeReason = `This ${duration}-day ${c.plan || ''} Plan ended on ${lastActiveDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}. Plan duration completed.`;
          closeReasonTag = `Plan Ended (${lastActiveDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})`;
        } else if (isExplicitlyClosed) {
          closeReason = `Plan marked as Closed in Google Sheets.`;
          closeReasonTag = 'Plan Closed';
        }

        const upcomingReason = isUpcoming
          ? `Plan begins on ${c.startDate || 'scheduled date'}. No delivery required for ${selectedDate}.`
          : undefined;

        customerMap.set(planKey, {
          planKey,
          customerKey: custKey,
          name: c.name,
          mobile: mob,
          plan: c.plan || 'Monthly',
          address: c.address || '',
          addresses: c.addresses,
          sameLocationForAllMeals: c.sameLocationForAllMeals,
          mealDeliveryLocations: c.mealDeliveryLocations,
          locality: c.locality || '',
          paymentAmount: c.paymentAmount,
          paymentStatus: c.paymentStatus,
          orderStatus: c.orderStatus,
          startDate: c.startDate,
          endDate: formatDisplayDate(lastActiveDate),
          durationDays: duration,
          isClosed,
          isCancelled: isCustCancelled,
          hasInsulatedLunchBox: Boolean(c.hasInsulatedLunchBox),
          lunchBoxDeposit: c.lunchBoxDeposit,
          closeReason,
          closeReasonTag,
          isUpcoming,
          upcomingReason,
          requestedMeals: c.requestedMeals,
          isExtendedDelivery,
          pauseExtensionDays,
          nominalEndDate: cycleExt.nominalEndDisplay,
        });
      }

      // Deduplicate multiple active rows for the SAME subscriber (e.g., when a transferred plan
      // also appears in Google Sheets) so Daily Meal Dispatches shows each customer ONLY ONCE.
      const activeKeysByCustomer = new Map<string, string[]>();
      for (const [pKey, info] of customerMap.entries()) {
        if (!info.isClosed && !info.isUpcoming && !info.isCancelled) {
          const arr = activeKeysByCustomer.get(info.customerKey) || [];
          arr.push(pKey);
          activeKeysByCustomer.set(info.customerKey, arr);
        }
      }
      for (const pKeys of activeKeysByCustomer.values()) {
        if (pKeys.length <= 1) continue;
        // Keep the transferred row if present, otherwise the latest row
        let keepKey = pKeys[pKeys.length - 1];
        const transferredKey = pKeys.find((k) =>
          String(customerMap.get(k)?.orderStatus || '').toLowerCase().includes('transfer')
        );
        if (transferredKey) keepKey = transferredKey;

        for (const k of pKeys) {
          if (k === keepKey) continue;
          const dup = customerMap.get(k);
          if (dup) {
            dup.isClosed = true;
            dup.closeReasonTag = 'Transferred / Merged';
            dup.closeReason = 'Superseded by active transferred subscription to prevent duplicate dispatches.';
          }
        }
      }

      // Only real subscribers from allPlanSubmissions (Google Sheets + verified registrations + transfers)
      // belong in customerMap and allPlansDirectory — never promote orphan paused/offline logs into
      // phantom subscribers (e.g. mistyped mobile numbers from unsubscribed sessions).

      const mergedLogs: DeliveryLogItem[] = [];

      for (const [planKey, info] of customerMap.entries()) {
        const cleanMob = (info.mobile || '').replace(/\D/g, '').slice(-10);
        const pState = latestPauseStates[cleanMob] || customerPauseStates[cleanMob];
        const pauseDetail = pState?.pausedDatesDetails?.find((d: any) => d.date === selectedDate);
        const pausePerformer = pauseDetail?.performerName || (pauseDetail?.performedBy === 'admin' ? 'Stuvvy Admin' : 'Customer');

        const cleanNameSlug = (info.name || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        const cleanPlanSlug = (info.plan || 'plan').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

        // Respect Sunday Lunch-Only rule AND customer's requestedMeals
        const optedMeals = getScheduledMealsForDate(selectedDate, info.requestedMeals);

        for (const session of optedMeals) {
          const isThisMealPaused = isMealPausedOnDate(pState, selectedDate, session, info.requestedMeals);
          const pauseReasonText = `Meal paused (${session}) by ${pausePerformer} (${pauseDetail?.reason || 'Personal Leave / On Hold'})`;

          const matchingCandidates = combinedExisting.filter((l) => {
            const lMob = (l.customerMobile || '').replace(/\D/g, '').slice(-10);
            const lCustKey = makeCustKey(l.customerName, lMob);
            const sameCust = (lMob === info.mobile) || (lCustKey === info.customerKey);
            if (!sameCust) return false;
            if (l.mealSession !== session) return false;
            if ((l as any).planKey && (l as any).planKey !== planKey) return false;
            return true;
          });
          const found =
            matchingCandidates.find((l) => (l as any).planKey === planKey) ||
            matchingCandidates.find(
              (l) => l.planName && info.plan && l.planName.trim().toLowerCase() === info.plan.trim().toLowerCase()
            ) ||
            matchingCandidates[0];

          const mealResolvedAddress = resolveDeliveryAddressForMeal({
            mealSession: session,
            primaryAddress: info.address,
            addresses: (info as any).addresses,
            sameLocationForAllMeals: (info as any).sameLocationForAllMeals,
            mealDeliveryLocations: (info as any).mealDeliveryLocations as MealDeliveryLocations | undefined,
          });

          if (isThisMealPaused) {
            mergedLogs.push({
              id: found?.id || `LOG-${selectedDate}-${cleanNameSlug}-${info.mobile}-${session.toLowerCase()}-${cleanPlanSlug}`,
              planKey,
              date: selectedDate,
              customerName: info.name,
              customerMobile: info.mobile,
              planName: info.plan,
              deliveryAddress: mealResolvedAddress || found?.deliveryAddress || '',
              locality: info.locality || found?.locality,
              mealSession: session,
              status: 'paused',
              issueReason: pauseReasonText,
              markedBy: pauseDetail?.performedBy || 'admin',
              updatedAt: found?.updatedAt || new Date().toISOString(),
            });
          } else if (found) {
            const wasPauseCanceled = found.status === 'paused' && (found.issueReason || '').toLowerCase().includes('meal pause');
            mergedLogs.push({
              ...found,
              id: found.id || `LOG-${selectedDate}-${cleanNameSlug}-${info.mobile}-${session.toLowerCase()}-${cleanPlanSlug}`,
              planKey,
              date: selectedDate,
              customerName: info.name,
              customerMobile: info.mobile,
              planName: info.plan,
              deliveryAddress: mealResolvedAddress || found.deliveryAddress,
              locality: info.locality || found.locality,
              mealSession: session,
              status: wasPauseCanceled ? 'pending' : found.status,
              issueReason: wasPauseCanceled ? undefined : found.issueReason,
            });
          } else {
            mergedLogs.push({
              id: `LOG-${selectedDate}-${cleanNameSlug}-${info.mobile}-${session.toLowerCase()}-${cleanPlanSlug}`,
              planKey,
              date: selectedDate,
              customerName: info.name,
              customerMobile: info.mobile,
              planName: info.plan,
              deliveryAddress: mealResolvedAddress,
              locality: info.locality,
              mealSession: session,
              status: 'pending',
              markedBy: 'admin',
              updatedAt: new Date().toISOString(),
            });
          }
        }
      }

      // Preserve manually added single/bulk or post-subscription deliveries for selectedDate
      for (const extLog of combinedExisting) {
        if (extLog.isManualEntry && !mergedLogs.some((m) => m.id === extLog.id)) {
          mergedLogs.push(extLog);
        }
      }

      setCustomerDetailsMap(new Map(customerMap));
      setRawSubmissions(allPlanSubmissions);
      setLogs(mergedLogs.length > 0 ? mergedLogs : combinedExisting);
    } catch (err) {
      console.error('Failed to load logs:', err);
    } finally {
      isFetchingLogsRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchExecutivesData = async () => {
    try {
      const res = await fetch(`/api/admin/executives?date=${selectedDate}`, {
        cache: 'no-store',
        headers: { 'x-admin-pin': '8825' },
      });
      const data = await res.json();
      if (data.success) {
        setExecutivesList(data.executives || []);
        setExecCustomersList(data.customers || []);
        setExecAssignmentsMap(data.assignments || {});
        setExecOverridesList(data.overrides || []);
      }
    } catch (err) {
      console.warn('Failed to fetch delivery executives data:', err);
    }
  };

  const getCustomerAssignmentInfo = (name: string, mobile: string, dateStr?: string) => {
    const cleanMob = (mobile || '').replace(/\D/g, '').slice(-10);
    const key = makeCustomerKey(name, cleanMob);
    const override = dateStr
      ? execOverridesList.find(
        (ov) =>
          ov.date === dateStr &&
          (ov.customerKey === key ||
            (ov.customerMobile === cleanMob && areCustomerNamesMatching(ov.customerName, name)))
      )
      : undefined;

    if (override) {
      return {
        executiveId: override.executiveId,
        executiveName: override.executiveName,
        isOverride: true,
      };
    }

    const direct =
      execAssignmentsMap[key] ||
      Object.values(execAssignmentsMap).find(
        (a: any) =>
          a.customerMobile === cleanMob && areCustomerNamesMatching(a.customerName, name)
      );

    if (direct) {
      return {
        executiveId: direct.executiveId,
        executiveName: direct.executiveName,
        isOverride: false,
      };
    }

    const fromCust = execCustomersList.find(
      (c) => c.mobile === cleanMob && areCustomerNamesMatching(c.name, name)
    );
    if (fromCust?.assignedExecutiveId) {
      return {
        executiveId: fromCust.assignedExecutiveId,
        executiveName: fromCust.assignedExecutiveName,
        isOverride: false,
      };
    }
    return null;
  };

  const fetchAdminNotifications = async (silent = true) => {
    try {
      const res = await fetch('/api/admin/notifications', {
        headers: { 'x-admin-pin': '8825' },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const d = await res.json();
      if (d?.success) {
        const nextUnread = Number(d.unreadCount || 0);
        // Trigger non-blocking daily/2-day plan expiry check at most once per 60 min from Admin tab
        const nowTs = Date.now();
        if (nowTs - lastExpiryBgCheckRef.current > 60 * 60 * 1000) {
          lastExpiryBgCheckRef.current = nowTs;
          fetch('/api/notifications/expiry-check').catch(() => { });
        }
        if (silent && lastUnreadSeenRef.current > 0 && nextUnread > lastUnreadSeenRef.current && d.notifications?.[0]) {
          showToast(`New Alert: ${d.notifications[0].title}`);
        } else if (silent && lastUnreadSeenRef.current === 0 && nextUnread > 0 && d.notifications?.[0]) {
          // Initialize baseline without spurious toast on initial mount
        }
        lastUnreadSeenRef.current = nextUnread;
        const list = d.notifications || [];
        const sig = `${list.length}:${nextUnread}:${list[0]?.id || ''}:${Number(d.pushSubscribersCount || 0)}`;
        if (notifSignatureRef.current !== sig || !silent) {
          notifSignatureRef.current = sig;
          setAdminNotifications(list);
          setAdminUnreadCount(nextUnread);
          setAdminNotifSettings(d.settings || null);
          setAdminPushPublicKey(d.pushPublicKey || null);
          setAdminPushSubCount(Number(d.pushSubscribersCount || 0));
          setAdminEmailConfigured(Boolean(d.emailConfigured));
        }
      }
    } catch { }
  };

  const fetchPendingRegistrationsSummary = async () => {
    try {
      const res = await fetch(`/api/registrations?date=${selectedDate}`, {
        headers: { 'x-admin-pin': '8825' },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const d = await res.json();
      if (d?.success) {
        setPendingRegCount(Number(d.counts?.pendingTotal || 0));
        setRegistrationOverrides(d.overrides || {});
      }
    } catch { }
  };

  useEffect(() => {
    if (isSundayDate(selectedDate) && (selectedMealSession === 'Breakfast' || selectedMealSession === 'Dinner')) {
      setSelectedMealSession('All');
    }
    if (isAuthenticated) {
      fetchLogs();
      fetchMealPauses();
      fetchCancellations();
      fetchExecutivesData();
      fetchAdminNotifications(false);
      fetchPendingRegistrationsSummary();
      fetch('/api/support-tickets?admin=true', { cache: 'no-store', headers: { 'x-admin-pin': '8825' } })
        .then((r) => r.json())
        .then((d) => {
          if (d?.success) setSupportUnreadCount(Number(d.unreadAdminTotal || 0));
        })
        .catch(() => { });
      fetch('/api/partners', { cache: 'no-store', headers: { 'x-admin-pin': '8825' } })
        .then((r) => r.json())
        .then((d) => {
          if (d?.success && Array.isArray(d.applications)) {
            const pending = d.applications.filter(
              (a: any) =>
                a.status === 'submitted' ||
                a.status === 'under_review' ||
                a.status === 'site_verification'
            ).length;
            setPartnerPendingCount(pending);
          }
        })
        .catch(() => { });
      fetch(`/api/admin/attendance?date=${selectedDate}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          if (d?.success && d.stats) {
            setAttendanceBadge({
              presentToday: (d.stats.presentCount || 0) + (d.stats.halfDayCount || 0),
              totalExecutives: d.stats.totalExecutives || 0,
            });
          }
        })
        .catch(() => { });
    }
  }, [isAuthenticated, selectedDate]);

  // Real-time background polling for Admin Notifications & Dispatches without page refresh
  useEffect(() => {
    if (!isAuthenticated) return;
    const notifTimer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchAdminNotifications(true);
      }
    }, 30000);
    return () => clearInterval(notifTimer);
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (adminNavScreen !== 'dispatches' && adminNavScreen !== 'overview') return;
    const pollIntervalMs = adminNavScreen === 'dispatches' ? 25000 : 60000;
    const pollIfIdle = () => {
      if (Date.now() - lastLogsFetchAtRef.current < 8000) return;
      if (
        (typeof document === 'undefined' || !document.hidden) &&
        !isFetchingLogsRef.current &&
        !queueFlushingRef.current &&
        queuedPayloadsRef.current.size === 0 &&
        inFlightIdsRef.current.size === 0
      ) {
        fetchLogs(true);
      }
    };
    const timer = setInterval(pollIfIdle, pollIntervalMs);
    window.addEventListener('focus', pollIfIdle);
    document.addEventListener('visibilitychange', pollIfIdle);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', pollIfIdle);
      document.removeEventListener('visibilitychange', pollIfIdle);
    };
  }, [isAuthenticated, adminNavScreen, selectedDate]);

  const persistLogsToLocalCache = (updatedItems: DeliveryLogItem[]) => {
    try {
      const rawLocal = localStorage.getItem('stuvvy_delivery_logs');
      const parsedLocal: DeliveryLogItem[] = rawLocal ? JSON.parse(rawLocal) : [];
      const byId = new Map<string, DeliveryLogItem>();
      for (const item of parsedLocal) byId.set(item.id, item);
      for (const item of updatedItems) byId.set(item.id, item);
      localStorage.setItem('stuvvy_delivery_logs', JSON.stringify(Array.from(byId.values())));
      window.dispatchEvent(new Event('stuvvy-logs-updated'));
    } catch { }
  };

  const findMatchedServerLog = (
    item: DeliveryLogItem,
    savedLogs: DeliveryLogItem[]
  ): DeliveryLogItem | undefined => {
    const byId = savedLogs.find((s) => s.id === item.id);
    if (byId) return byId;
    const itemMob = (item.customerMobile || '').replace(/\D/g, '').slice(-10);
    return savedLogs.find((s) => {
      const sMob = (s.customerMobile || '').replace(/\D/g, '').slice(-10);
      const samePlan = !s.planKey || !item.planKey || s.planKey === item.planKey;
      return (
        s.date === item.date &&
        sMob === itemMob &&
        s.mealSession === item.mealSession &&
        samePlan &&
        areCustomerNamesMatching(s.customerName, item.customerName)
      );
    });
  };

  const flushPendingDeliveryQueue = async () => {
    if (queueFlushingRef.current || queuedPayloadsRef.current.size === 0) return;
    queueFlushingRef.current = true;
    try {
      while (queuedPayloadsRef.current.size > 0) {
        const entries = Array.from(queuedPayloadsRef.current.entries());
        queuedPayloadsRef.current.clear();
        inFlightIdsRef.current = new Set(entries.map(([id]) => id));
        const batchPayloads = entries.map(([, p]) => p);

        const rollbackBatch = (errorMsg: string) => {
          const failedIds = new Set(entries.map(([id]) => id));
          setLogs((prev) =>
            prev.map((item) => {
              if (!failedIds.has(item.id) || queuedPayloadsRef.current.has(item.id)) return item;
              const pendingEntry = pendingUpdatesRef.current.get(item.id);
              return pendingEntry ? pendingEntry.previousLog : item;
            })
          );
          for (const [id] of entries) {
            if (!queuedPayloadsRef.current.has(id)) {
              pendingUpdatesRef.current.delete(id);
            }
          }
          showToast(errorMsg, true);
        };

        try {
          const res = await fetch(`/api/admin/delivery-logs?t=${Date.now()}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(batchPayloads.length === 1 ? batchPayloads[0] : { updates: batchPayloads }),
          });
          const data = await res.json().catch(() => null);

          if (!res.ok || !data?.success) {
            rollbackBatch(data?.error || `Save failed (HTTP ${res.status}). Reverted.`);
            continue;
          }

          const savedLogs: DeliveryLogItem[] = Array.isArray(data.logs)
            ? data.logs
            : data.log
              ? [data.log]
              : [];

          if (savedLogs.length > 0) {
            setLogs((prev) =>
              prev.map((item) => {
                if (queuedPayloadsRef.current.has(item.id)) return item;
                const matched = findMatchedServerLog(item, savedLogs);
                if (!matched) return item;
                return {
                  ...item,
                  ...matched,
                  planKey: matched.planKey || (item as any).planKey,
                };
              })
            );
            persistLogsToLocalCache(savedLogs);

            for (const [id] of entries) {
              if (!queuedPayloadsRef.current.has(id)) {
                pendingUpdatesRef.current.delete(id);
              }
            }

            if (savedLogs.length === 1) {
              const single = savedLogs[0];
              if (single.status === 'pending') {
                showToast(`Reverted ${single.customerName} (${single.mealSession}) back to PENDING`);
              } else {
                showToast(`Saved "${single.status.replace(/_/g, ' ').toUpperCase()}" for ${single.customerName}`);
              }
            } else {
              showToast(`Saved ${savedLogs.length} delivery updates!`);
            }
          } else {
            for (const [id] of entries) {
              if (!queuedPayloadsRef.current.has(id)) {
                pendingUpdatesRef.current.delete(id);
              }
            }
          }
        } catch (batchErr: any) {
          console.error('Error flushing delivery batch:', batchErr);
          rollbackBatch(batchErr?.message || 'Network error saving delivery update. Reverted.');
        } finally {
          inFlightIdsRef.current.clear();
        }
      }
    } finally {
      queueFlushingRef.current = false;
      inFlightIdsRef.current.clear();
    }
  };

  // Update order delivery status - optimistic + batched/serialized so rapid clicks never wait or overwrite each other
  const handleUpdateStatus = async (
    log: DeliveryLogItem,
    newStatus: 'delivered' | 'out_for_delivery' | 'pending' | 'not_received' | 'paused',
    issueText?: string,
    customDeliveredAt?: string,
    forceDelivered?: boolean
  ) => {
    // Reversible toggle: if operator clicks the status that is already active (without forcing time edit), toggle back to 'pending'!
    const targetStatus: 'delivered' | 'out_for_delivery' | 'pending' | 'not_received' | 'paused' =
      !forceDelivered && log.status === newStatus ? 'pending' : newStatus;

    // Capture the exact real-time clock from admin's device in IST
    const realTimeNow = getCurrentIstTimeDisplay();

    const deliveredAtTime =
      targetStatus === 'delivered'
        ? customDeliveredAt && customDeliveredAt.trim()
          ? customDeliveredAt.trim()
          : log.deliveredAt || realTimeNow
        : undefined;
    const issueReasonText = targetStatus === 'not_received' ? (issueText || 'Customer reported order not received') : undefined;

    const payload: Partial<DeliveryLogItem> = {
      id: log.id,
      planKey: (log as any).planKey,
      date: log.date || selectedDate,
      customerName: log.customerName,
      customerMobile: log.customerMobile,
      planName: log.planName,
      deliveryAddress: log.deliveryAddress,
      locality: log.locality,
      mealSession: log.mealSession,
      mealQuantity: log.mealQuantity,
      isManualEntry: log.isManualEntry,
      manualRecipientType: log.manualRecipientType,
      manualOrderAmount: log.manualOrderAmount,
      recipientNote: log.recipientNote,
      status: targetStatus,
      deliveredAt: deliveredAtTime,
      issueReason: issueReasonText,
      markedBy: 'admin',
    };

    const optimisticLog: DeliveryLogItem = {
      ...log,
      status: targetStatus,
      deliveredAt: deliveredAtTime,
      issueReason: issueReasonText,
      updatedAt: new Date().toISOString(),
    };

    // Instant optimistic UI + enqueue for serialized cloud write (rollback automatic if rejected)
    setLogs((prev) => prev.map((item) => (item.id === log.id ? optimisticLog : item)));
    const existingPending = pendingUpdatesRef.current.get(log.id);
    pendingUpdatesRef.current.set(log.id, {
      log: optimisticLog,
      previousLog: existingPending?.previousLog || log,
      queuedAt: Date.now(),
    });
    queuedPayloadsRef.current.set(log.id, payload);

    if (queueFlushTimerRef.current) {
      clearTimeout(queueFlushTimerRef.current);
    }
    // 60ms coalescing window batches rapid multi-clicks into a single fast cloud write
    queueFlushTimerRef.current = setTimeout(() => {
      flushPendingDeliveryQueue();
    }, 60);
  };

  const getLogPlanKey = (l: DeliveryLogItem) => {
    if ((l as any).planKey) return (l as any).planKey;
    const mob = (l.customerMobile || '').replace(/\D/g, '').slice(-10);
    for (const [pKey, details] of customerDetailsMap.entries()) {
      if (details.mobile === mob) {
        if (!l.planName || details.plan.toLowerCase() === l.planName.toLowerCase()) {
          return pKey;
        }
      }
    }
    return `${l.customerName}_${mob}_${l.planName}`;
  };

  // Categorize logs into active queue vs closed/cancelled plans (manual entries always remain visible in active queue)
  const closedLogs = useMemo(() => {
    return logs.filter((l) => {
      if (l.isManualEntry) return false;
      const pKey = getLogPlanKey(l);
      const det = customerDetailsMap.get(pKey);
      return det?.isClosed || det?.isCancelled;
    });
  }, [logs, customerDetailsMap]);

  const activeLogs = useMemo(() => {
    return logs.filter((l) => {
      if (l.isManualEntry) return l.status !== 'paused';
      const pKey = getLogPlanKey(l);
      const det = customerDetailsMap.get(pKey);
      // Exclude closed, cancelled, unpaid/pending, upcoming future-start, and paused meals from active dispatch queue
      return !det?.isClosed && !det?.isCancelled && !det?.isUpcoming && l.status !== 'paused';
    });
  }, [logs, customerDetailsMap]);

  // Keep reference to paused/canceled rows in non-closed, already-started plans so Admin can view them under Canceled filter
  const pausedActivePlanLogs = useMemo(() => {
    return logs.filter((l) => {
      if (l.isManualEntry) return l.status === 'paused';
      const pKey = getLogPlanKey(l);
      const det = customerDetailsMap.get(pKey);
      return !det?.isClosed && !det?.isCancelled && !det?.isUpcoming && l.status === 'paused';
    });
  }, [logs, customerDetailsMap]);

  // Count by number of distinct plans (NOT multiplied by meal sessions!)
  const activePlansCount = useMemo(() => {
    return new Set(activeLogs.map((l) => getLogPlanKey(l))).size;
  }, [activeLogs]);

  const closedPlansCount = useMemo(() => {
    return new Set(closedLogs.map((l) => getLogPlanKey(l))).size;
  }, [closedLogs]);

  // The base set of logs for calculating counts on the current view queue (quantity-weighted for bulk orders):
  const sumMealQty = (arr: DeliveryLogItem[]) =>
    arr.reduce((sum, item) => sum + Math.max(1, Number(item.mealQuantity) || 1), 0);

  const targetQueueLogs = showClosedPlans ? closedLogs : [...activeLogs, ...pausedActivePlanLogs];
  const totalScheduledMealsCount = sumMealQty(targetQueueLogs);

  const deliveredCount = sumMealQty(targetQueueLogs.filter(l => l.status === 'delivered'));
  const outForDeliveryCount = sumMealQty(targetQueueLogs.filter(l => l.status === 'out_for_delivery'));
  const pendingCount = sumMealQty(targetQueueLogs.filter(l => l.status === 'pending'));
  const canceledCount = sumMealQty(targetQueueLogs.filter(l => l.status === 'paused'));
  const notReceivedCount = sumMealQty(targetQueueLogs.filter(l => l.status === 'not_received'));

  const deliveredPercent = totalScheduledMealsCount > 0 ? Math.round((deliveredCount / totalScheduledMealsCount) * 100) : 0;

  // Summary helpers for plans marked Closed Plan on selectedDate or Paid & starting Tomorrow
  const selectedDateScheduleHighlights = useMemo(() => {
    const selObj = parseDateFlexible(selectedDate);
    selObj.setHours(0, 0, 0, 0);
    const tmrwObj = new Date(selObj.getFullYear(), selObj.getMonth(), selObj.getDate() + 1);
    const tmrwIso = `${tmrwObj.getFullYear()}-${String(tmrwObj.getMonth() + 1).padStart(2, '0')}-${String(tmrwObj.getDate()).padStart(2, '0')}`;

    const closedTodayNames: string[] = [];
    const startingTomorrowNames: string[] = [];

    for (const det of customerDetailsMap.values()) {
      const startObj = parseDateFlexible(det.startDate);
      startObj.setHours(0, 0, 0, 0);
      const sIso = `${startObj.getFullYear()}-${String(startObj.getMonth() + 1).padStart(2, '0')}-${String(startObj.getDate()).padStart(2, '0')}`;
      const payVerified = derivePaymentStateFromRaw(det.paymentStatus, det.paymentAmount, det.orderStatus) === 'payment_verified';

      if (det.isClosed && !det.isCancelled && payVerified && sIso === selectedDate) {
        closedTodayNames.push(`${det.name} (${det.plan})`);
      }
      if (!det.isClosed && !det.isCancelled && payVerified && sIso === tmrwIso) {
        startingTomorrowNames.push(`${det.name} (${det.plan})`);
      }
    }

    return { tmrwIso, closedTodayNames, startingTomorrowNames };
  }, [customerDetailsMap, selectedDate]);

  // Filtered logs calculation (strictly honors active queue vs closed plans, plus prioritizes selectedDate closed plans at top)
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      if (!log.isManualEntry) {
        const pKey = getLogPlanKey(log);
        const planDetails = customerDetailsMap.get(pKey);
        const isClosed = !!(planDetails?.isClosed || planDetails?.isCancelled);
        const isUpcoming = !!planDetails?.isUpcoming;

        // Exclude closed AND future-start (not started yet) plans when viewing active queue, and exclude active plans when viewing closed plans
        if (!showClosedPlans && (isClosed || isUpcoming)) return false;
        if (showClosedPlans && !isClosed) return false;
      } else if (showClosedPlans) {
        return false;
      }

      // Meal session filter
      if (selectedMealSession !== 'All' && log.mealSession !== selectedMealSession) {
        return false;
      }
      // Status filter
      if (selectedStatusFilter !== 'All' && log.status !== selectedStatusFilter) {
        return false;
      }
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = (log.customerName || '').toLowerCase().includes(q);
        const matchesMobile = (log.customerMobile || '').includes(q);
        const matchesAddress = (log.deliveryAddress || '').toLowerCase().includes(q);
        const matchesLocality = (log.locality || '').toLowerCase().includes(q);
        const matchesPlan = (log.planName || '').toLowerCase().includes(q);
        const matchesSession = (log.mealSession || '').toLowerCase().includes(q);
        const matchesStatus = (log.status || '').toLowerCase().includes(q);
        if (!matchesName && !matchesMobile && !matchesAddress && !matchesLocality && !matchesPlan && !matchesSession && !matchesStatus) {
          return false;
        }
      }
      return true;
    });
  }, [logs, selectedMealSession, selectedStatusFilter, searchQuery, showClosedPlans, customerDetailsMap]);

  const groupedDispatchEntries = useMemo(() => {
    return Array.from(
      filteredLogs.reduce((acc, log) => {
        const key = getLogPlanKey(log);
        const list = acc.get(key) || [];
        const existingIdx = list.findIndex((item) => item.mealSession === log.mealSession);
        if (existingIdx >= 0) {
          const existingTime = new Date(list[existingIdx].updatedAt || 0).getTime();
          const nextTime = new Date(log.updatedAt || 0).getTime();
          if (nextTime > existingTime) {
            list[existingIdx] = log;
          }
        } else {
          list.push(log);
        }
        acc.set(key, list);
        return acc;
      }, new Map<string, DeliveryLogItem[]>())
    ).sort(([keyA], [keyB]) => {
      if (!showClosedPlans) return 0;
      const detA = customerDetailsMap.get(keyA);
      const detB = customerDetailsMap.get(keyB);
      const matchA =
        detA?.startDate && parseDateFlexible(detA.startDate).toDateString() === parseDateFlexible(selectedDate).toDateString()
          ? 1
          : 0;
      const matchB =
        detB?.startDate && parseDateFlexible(detB.startDate).toDateString() === parseDateFlexible(selectedDate).toDateString()
          ? 1
          : 0;
      return matchB - matchA;
    });
  }, [filteredLogs, showClosedPlans, customerDetailsMap, selectedDate]);

  const selectableBulkPlanKeys = useMemo(() => {
    return groupedDispatchEntries
      .filter(([planKey, custLogs]) => {
        const primary = custLogs[0];
        const cleanMob = (primary?.customerMobile || '').replace(/\D/g, '').slice(-10);
        const custDetails = customerDetailsMap.get(planKey);
        return /^[6-9]\d{9}$/.test(cleanMob) && !custDetails?.isCancelled;
      })
      .map(([planKey]) => planKey);
  }, [groupedDispatchEntries, customerDetailsMap]);

  const activeSelectedBulkKeys = useMemo(() => {
    const visibleSet = new Set(selectableBulkPlanKeys);
    return Array.from(selectedBulkPlanKeys).filter((k) => visibleSet.has(k));
  }, [selectedBulkPlanKeys, selectableBulkPlanKeys]);

  const allVisibleSelected =
    selectableBulkPlanKeys.length > 0 &&
    activeSelectedBulkKeys.length === selectableBulkPlanKeys.length;

  const toggleSelectAllBulkCustomers = () => {
    if (allVisibleSelected) {
      setSelectedBulkPlanKeys(new Set());
    } else {
      setSelectedBulkPlanKeys(new Set(selectableBulkPlanKeys));
    }
  };

  const toggleSingleBulkCustomer = (planKey: string) => {
    setSelectedBulkPlanKeys((prev) => {
      const next = new Set(prev);
      if (next.has(planKey)) next.delete(planKey);
      else next.add(planKey);
      return next;
    });
  };

  const handleBulkPauseSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (activeSelectedBulkKeys.length === 0 || bulkPauseSubmitting) return;

    const targetSet = new Set(activeSelectedBulkKeys);
    const targets = groupedDispatchEntries
      .filter(([planKey]) => targetSet.has(planKey))
      .map(([planKey, custLogs]) => {
        const primary = custLogs[0];
        const cleanMob = (primary.customerMobile || '').replace(/\D/g, '').slice(-10);
        const custDetails = customerDetailsMap.get(planKey);
        return {
          customerMobile: cleanMob,
          customerName: primary.customerName || 'Subscriber',
          planName: primary.planName || custDetails?.plan || 'Standard Plan',
          originalStartDate: custDetails?.startDate || bulkPauseDate,
          originalEndDate: custDetails?.endDate || bulkPauseDate,
          originalDurationDays: getPlanDurationDays(primary.planName || custDetails?.plan || ''),
          requestedMeals: custDetails?.requestedMeals,
        };
      });

    if (targets.length === 0) {
      showToast('No eligible subscribers selected for bulk pause.');
      return;
    }

    setBulkPauseSubmitting(true);
    try {
      const res = await fetch('/api/meal-pauses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'bulk_admin_pause',
          pauseDate: bulkPauseDate,
          mealScope: bulkPauseMealScope,
          targets,
          performerName: 'Stuvvy Kitchen Admin',
          reason: bulkPauseReason.trim() || 'Admin Bulk Pause',
          allowCutoffOverride: true,
          allowLimitOverride: false,
        }),
      });
      const data = await res.json();
      if (!res.ok || (!data.success && data.pausedCount === 0)) {
        showToast(data?.error || data?.message || 'Could not apply bulk meal pause.');
        return;
      }

      if (data.updatedCustomers && typeof data.updatedCustomers === 'object') {
        setCustomerPauseStates((prev) => ({ ...prev, ...data.updatedCustomers }));
      }
      setSelectedBulkPlanKeys(new Set());
      setBulkPauseOpen(false);
      showToast(data.message || `Bulk meal pause applied on ${bulkPauseDate}.`);
      await Promise.all([fetchMealPauses(), fetchLogs()]);
    } catch (err: any) {
      showToast(err?.message || 'Network error while applying bulk meal pause.');
    } finally {
      setBulkPauseSubmitting(false);
    }
  };

  const totalOrders = logs.length;

  // Assemble horizontal directory of all plans with previous plan / upgrade tracking
  // Groups by BOTH mobile and matching customer name so family members sharing a phone number
  // (e.g. Sanjana & Chandran on 9444746064) remain distinct subscribers with their own payments.
  const allPlansDirectory = useMemo(() => {
    const customerGroups: Array<{ key: string; mobile: string; primaryName: string; rows: any[] }> = [];

    const findOrCreateGroup = (name?: string, mobile?: string) => {
      const mob = (mobile || '').replace(/\D/g, '').slice(-10);
      const cleanName = (name || '').trim();
      const existing = customerGroups.find((g) => {
        if (mob && g.mobile === mob) {
          if (!cleanName || !g.primaryName) return true;
          return areCustomerNamesMatching(g.primaryName, cleanName);
        }
        if (!mob && !g.mobile && cleanName && g.primaryName) {
          return areCustomerNamesMatching(g.primaryName, cleanName);
        }
        return false;
      });
      if (existing) return existing;
      const newGroup = {
        key: makeCustomerKey(cleanName || 'Subscriber', mob || '0000000000'),
        mobile: mob,
        primaryName: cleanName || 'Subscriber',
        rows: [] as any[],
      };
      customerGroups.push(newGroup);
      return newGroup;
    };

    // 1. Group raw submissions (excluding test accounts like "test" or "admin test")
    for (const sub of rawSubmissions) {
      if (isTestCustomerName(sub.name)) continue;
      const mob = (sub.mobileNo || '').replace(/\D/g, '').slice(-10);
      if (!mob && !(sub.name || '').trim()) continue;
      findOrCreateGroup(sub.name, mob).rows.push(sub);
    }

    // 2. Fallback to customerDetailsMap if rawSubmissions is empty or missing a customer
    for (const info of customerDetailsMap.values()) {
      if (isTestCustomerName(info.name)) continue;
      const mob = (info.mobile || '').replace(/\D/g, '').slice(-10);
      if (!mob && !(info.name || '').trim()) continue;
      const existing = customerGroups.find((g) => {
        if (mob && g.mobile === mob) {
          return areCustomerNamesMatching(g.primaryName, info.name);
        }
        return false;
      });
      if (!existing) {
        findOrCreateGroup(info.name, mob).rows.push({
          name: info.name,
          mobileNo: info.mobile,
          plan: info.plan,
          startDate: info.startDate,
          address: info.address,
          locality: info.locality,
          paymentAmount: info.paymentAmount,
          paymentStatus: info.paymentStatus,
          orderStatus: info.orderStatus,
          requestedMeals: info.requestedMeals,
        });
      }
    }

    const result: Array<{
      customerKey: string;
      name: string;
      mobile: string;
      dob?: string;
      email?: string;
      address: string;
      addresses?: string[];
      sameLocationForAllMeals?: boolean;
      mealDeliveryLocations?: MealDeliveryLocations;
      locality: string;
      sortOrder?: number;
      referralSource?: string;
      isCancelled: boolean;
      cancellationRecord: SubscriptionCancellationRecord | null;
      currentPlan: {
        name: string;
        purchaseDate?: string;
        startDate: string;
        endDate: string;
        durationDays: number;
        status: 'Active' | 'Closed' | 'Upcoming';
        paymentStatus: string;
        paymentAmount: string;
        requestedMeals: string[];
        hasInsulatedLunchBox?: boolean;
        lunchBoxDeposit?: number;
      };
      isUpgraded: boolean;
      transitionType: PlanTransitionType;
      transferredFromName?: string;
      transferredFromMobile?: string;
      transferredAt?: string;
      previousPlans: Array<{
        name: string;
        purchaseDate?: string;
        startDate?: string;
        endDate?: string;
        durationDays?: number;
        paymentStatus?: string;
        paymentAmount?: string;
        requestedMeals?: string[];
        status: string;
      }>;
    }> = [];

    for (const group of customerGroups) {
      const key = group.key;
      const list = group.rows;
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Sort submissions chronologically by startDate ascending (tie-broken by purchaseDate, then sNo)
      const sorted = [...list].sort((a, b) => {
        const dA = parseDateFlexible(a.startDate || a.purchaseDate).getTime();
        const dB = parseDateFlexible(b.startDate || b.purchaseDate).getTime();
        if (dA !== dB) return dA - dB;
        const pA = parseDateFlexible(a.purchaseDate || a.startDate).getTime();
        const pB = parseDateFlexible(b.purchaseDate || b.startDate).getTime();
        if (pA !== pB) return pA - pB;
        return Number(a.sNo || 0) - Number(b.sNo || 0);
      });

      const isSubClosedOrInactive = (s: any) => {
        const st = (s.orderStatus || '').toLowerCase();
        if (st.includes('inactive') || isCancelledOrderStatus(s.orderStatus) || st.includes('reject')) {
          return true;
        }
        if (st.includes('closed') || st.includes('completed') || st.includes('expired')) {
          if (isSubscriptionTransitionClosedStatus(s.orderStatus) || !s.startDate) return true;
          const sStart = parseDateFlexible(s.startDate);
          sStart.setHours(0, 0, 0, 0);
          const cleanMobSub = (s.mobileNo || '').replace(/\D/g, '').slice(-10);
          const pSt = customerPauseStates[cleanMobSub];
          const dirExt = computeCyclePauseExtension({
            startDateObj: sStart,
            durationDays: getPlanDurationDays(s.plan),
            pauseState: pSt,
            requestedMeals: s.requestedMeals,
          });
          return !(dirExt.extensionDays > 0 && today.getTime() <= dirExt.effectiveEndObj.getTime());
        }
        return false;
      };

      const isSubRunningToday = (s: any) => {
        if (isSubClosedOrInactive(s)) return false;
        const payOk = derivePaymentStateFromRaw(s.paymentStatus, s.paymentAmount, s.orderStatus) === 'payment_verified';
        if (!payOk || !s.startDate) return false;
        const sStart = parseDateFlexible(s.startDate);
        sStart.setHours(0, 0, 0, 0);
        const sDur = getPlanDurationDays(s.plan);
        const cleanMobSub = (s.mobileNo || '').replace(/\D/g, '').slice(-10);
        const pSt = customerPauseStates[cleanMobSub];
        const dirExt = computeCyclePauseExtension({
          startDateObj: sStart,
          durationDays: sDur,
          pauseState: pSt,
          requestedMeals: s.requestedMeals,
        });
        return today.getTime() >= sStart.getTime() && today.getTime() <= dirExt.effectiveEndObj.getTime();
      };

      // Priority 1: Active plan running TODAY; Priority 2: Latest non-closed plan; Priority 3: Latest overall
      const currentSub =
        sorted.slice().reverse().find((s) => isSubRunningToday(s)) ||
        sorted.slice().reverse().find((s) => !isSubClosedOrInactive(s)) ||
        sorted[sorted.length - 1];

      const priorSubs = sorted.filter(s => s !== currentSub);

      const planName = currentSub.plan || 'Monthly Plan';
      const duration = getPlanDurationDays(planName);
      const startObj = parseDateFlexible(currentSub.startDate);
      startObj.setHours(0, 0, 0, 0);

      const cleanCustMob = (currentSub.mobileNo || '').replace(/\D/g, '').slice(-10);
      const cKey = makeCustomerKey(currentSub.name || 'Subscriber', cleanCustMob);
      const activeCancel =
        cancellationRecords[cKey] ||
        Object.values(cancellationRecords).find(
          (r) =>
            r.customerMobile === cleanCustMob &&
            areCustomerNamesMatching(r.customerName, currentSub.name)
        );
      const isCustCancelled =
        activeCancel?.status === 'cancelled' ||
        (!activeCancel && isCancelledOrderStatus(currentSub.orderStatus));

      const custPState = customerPauseStates[cleanCustMob];
      const currentCycleExt = computeCyclePauseExtension({
        startDateObj: startObj,
        durationDays: duration,
        pauseState: custPState,
        requestedMeals: currentSub.requestedMeals,
      });
      const effectiveEndObj = currentCycleExt.effectiveEndObj;
      const effectiveEndDate = currentCycleExt.effectiveEndDisplay;

      const rawOrderStatus = (currentSub.orderStatus || '').toLowerCase();
      const dirPayState = derivePaymentStateFromRaw(currentSub.paymentStatus, currentSub.paymentAmount, currentSub.orderStatus);
      const isDirPaymentVerified = dirPayState === 'payment_verified';
      const dirHasExtDays =
        currentCycleExt.extensionDays > 0 &&
        today.getTime() <= effectiveEndObj.getTime() &&
        !isSubscriptionTransitionClosedStatus(currentSub.orderStatus);
      let currentStatus: 'Active' | 'Closed' | 'Upcoming' | 'Cancelled' | 'Pending Payment' = 'Active';
      if (isCustCancelled) {
        currentStatus = 'Cancelled';
      } else if (!isDirPaymentVerified || rawOrderStatus.includes('reject')) {
        currentStatus = 'Pending Payment';
      } else if ((rawOrderStatus.includes('closed') && !dirHasExtDays) || rawOrderStatus.includes('inactive') || today.getTime() > effectiveEndObj.getTime()) {
        currentStatus = 'Closed';
      } else if (!currentSub.startDate || today.getTime() < startObj.getTime()) {
        currentStatus = 'Upcoming';
      }

      const immediatePriorSub = priorSubs.length > 0 ? priorSubs[priorSubs.length - 1] : undefined;
      const inferredPrevPlan = currentSub.previousPlan || immediatePriorSub?.plan;
      const transitionType = classifyPlanTransition(
        currentSub.plan,
        inferredPrevPlan,
        currentSub.subscriberType
      );
      const isUpgraded = transitionType === 'Upgrade';

      const previousPlansList: Array<{
        name: string;
        purchaseDate?: string;
        startDate?: string;
        endDate?: string;
        durationDays?: number;
        paymentStatus?: string;
        paymentAmount?: string;
        requestedMeals?: string[];
        status: string;
      }> = [];

      for (const p of priorSubs) {
        const pDuration = getPlanDurationDays(p.plan);
        const pStart = parseDateFlexible(p.startDate);
        pStart.setHours(0, 0, 0, 0);
        const pEnd = new Date(pStart.getFullYear(), pStart.getMonth(), pStart.getDate() + pDuration - 1);
        const pStatusLow = String(p.orderStatus || '').toLowerCase();
        const isUpcomingNext =
          !isCancelledOrderStatus(p.orderStatus) &&
          !pStatusLow.includes('closed') &&
          !pStatusLow.includes('inactive') &&
          pStart.getTime() > today.getTime();
        previousPlansList.push({
          name: p.plan || 'Daily / Previous Plan',
          purchaseDate: p.purchaseDate,
          startDate: p.startDate,
          endDate: formatDisplayDate(pEnd),
          durationDays: pDuration,
          paymentStatus: p.paymentStatus,
          paymentAmount: p.paymentAmount,
          requestedMeals: p.requestedMeals,
          status: isCancelledOrderStatus(p.orderStatus)
            ? 'Cancelled'
            : pStatusLow.includes('transfer')
              ? 'Closed (Transferred)'
              : isUpcomingNext
                ? `Scheduled Next (Starts ${formatDisplayDate(pStart)})`
                : transitionType === 'Upgrade'
                  ? 'Completed (Upgraded)'
                  : transitionType === 'Downgraded'
                    ? 'Completed (Downgraded)'
                    : transitionType === 'Renewal / Re-activation'
                      ? 'Completed (Renewed)'
                      : 'Completed',
        });
      }

      if (currentSub.previousPlan && previousPlansList.length === 0) {
        previousPlansList.push({
          name: currentSub.previousPlan,
          status:
            transitionType === 'Upgrade'
              ? 'Previous Plan (Upgraded)'
              : transitionType === 'Downgraded'
                ? 'Previous Plan (Downgraded)'
                : transitionType === 'Renewal / Re-activation'
                  ? 'Previous Plan (Renewed)'
                  : 'Previous Plan',
        });
      }

      result.push({
        customerKey: key,
        name: currentSub.name || 'Subscriber',
        mobile: cleanCustMob,
        dob: currentSub.dob || '',
        email: currentSub.email || sorted.find((s) => s.email)?.email || '',
        address: currentSub.address || '',
        addresses: currentSub.addresses,
        sameLocationForAllMeals: currentSub.sameLocationForAllMeals,
        mealDeliveryLocations: currentSub.mealDeliveryLocations,
        locality: currentSub.locality || '',
        sortOrder: Number(currentSub.sNo || 0),
        referralSource: currentSub.referralSource || currentSub.rawReferral || '',
        isCancelled: isCustCancelled,
        cancellationRecord: activeCancel?.status === 'cancelled' ? activeCancel : null,
        currentPlan: {
          name: planName,
          purchaseDate: currentSub.purchaseDate || '',
          startDate: currentSub.startDate || formatDisplayDate(startObj),
          endDate: effectiveEndDate,
          durationDays: duration,
          status: currentStatus as any,
          paymentStatus: currentSub.paymentStatus || (currentSub.paymentAmount ? 'PAID' : 'PENDING'),
          paymentAmount: currentSub.paymentAmount || '',
          requestedMeals: currentSub.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
          hasInsulatedLunchBox: Boolean(currentSub.hasInsulatedLunchBox),
          lunchBoxDeposit: currentSub.lunchBoxDeposit,
        },
        isUpgraded,
        transitionType,
        transferredFromName: currentSub.transferredFromName,
        transferredFromMobile: currentSub.transferredFromMobile,
        transferredAt: currentSub.transferredAt,
        previousPlans: previousPlansList,
      });
    }

    return result.sort((a: any, b: any) =>
      compareSubscribersNewestFirst(
        {
          startDate: a.currentPlan?.startDate,
          purchaseDate: a.currentPlan?.purchaseDate,
          sortOrder: a.sortOrder,
        },
        {
          startDate: b.currentPlan?.startDate,
          purchaseDate: b.currentPlan?.purchaseDate,
          sortOrder: b.sortOrder,
        }
      )
    );
  }, [rawSubmissions, customerDetailsMap, cancellationRecords, customerPauseStates]);

  const receiptCustomerOptions = useMemo<PaymentReceiptCustomerOption[]>(() => {
    return allPlansDirectory.map((item: any) => {
      const cleanMob = (item.mobile || '').replace(/\D/g, '').slice(-10);
      const pastSubs = Array.isArray(item.previousPlans)
        ? item.previousPlans.map((p: any) => {
          const amtNum = Number(String(p.paymentAmount || '0').replace(/[^\d]/g, '') || 0);
          const sDisp = p.startDate ? formatStandardDate(String(p.startDate)) : '';
          const eDisp = p.endDate ? formatStandardDate(String(p.endDate)) : '';
          const val = sDisp && eDisp ? `${sDisp} to ${eDisp}` : sDisp || 'Prior Cycle';
          return {
            planName: p.name || 'Meal Plan',
            validityDisplay: val,
            amountPaid: amtNum > 0 ? amtNum : undefined,
            status: p.status || 'Completed',
          };
        })
        : [];
      return {
        key: item.customerKey || `${item.name}-${cleanMob}`,
        name: item.name,
        mobile: cleanMob,
        stuvvyId: `STV-2026-${cleanMob.slice(-4) || '0000'}`,
        email: item.email || '',
        address: item.address || '',
        planName: item.currentPlan?.name || 'Monthly Plan',
        requestedMeals: item.currentPlan?.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
        startDate: item.currentPlan?.startDate || '',
        endDate: item.currentPlan?.endDate || '',
        paymentAmount: item.currentPlan?.paymentAmount || '',
        hasInsulatedLunchBox: Boolean(item.currentPlan?.hasInsulatedLunchBox),
        lunchBoxDeposit: item.currentPlan?.lunchBoxDeposit,
        subscriptionStatus: item.isCancelled
          ? 'cancelled'
          : item.currentPlan?.status === 'Closed'
            ? 'closed'
            : 'active',
        refundedAmount: item.isCancelled
          ? Math.max(0, Math.round(Number(item.cancellationRecord?.refundableAmount || 0)))
          : 0,
        transferredFromName: item.transferredFromName,
        transferredFromMobile: item.transferredFromMobile,
        transferredAt: item.transferredAt,
        pastSubscriptions: pastSubs,
      };
    });
  }, [allPlansDirectory]);

  const filteredDirectory = useMemo(() => {
    return allPlansDirectory.filter((item: any) => {
      const cleanMob = (item.mobile || '').replace(/\D/g, '').slice(-10);
      const pState = customerPauseStates[cleanMob];
      const hasPaused = Boolean(pState && (pState.activePausedDates || []).length > 0);
      if (mergedPlanFilter === 'paused' && !hasPaused) return false;
      if (mergedPlanFilter === 'cancelled' && !item.isCancelled) return false;
      if (mergedPlanFilter === 'active' && (item.isCancelled || item.currentPlan.status === 'Closed')) return false;

      if (directorySearch.trim()) {
        const q = directorySearch.toLowerCase().trim();
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesMob = item.mobile.includes(q);
        const matchesPlan = item.currentPlan.name.toLowerCase().includes(q);
        const matchesPrev = item.previousPlans.some((p: any) => p.name.toLowerCase().includes(q));
        const matchesLoc = item.locality.toLowerCase().includes(q) || item.address.toLowerCase().includes(q);
        return matchesName || matchesMob || matchesPlan || matchesPrev || matchesLoc;
      }
      return true;
    });
  }, [allPlansDirectory, directorySearch, mergedPlanFilter, customerPauseStates]);

  const sidebarActiveId = useMemo(() => {
    if (
      adminNavScreen === 'customer-plans' ||
      adminNavScreen === 'meal-pauses' ||
      adminNavScreen === 'pending-registrations' ||
      adminNavScreen === 'loyalty' ||
      adminNavScreen === 'referrals'
    ) {
      return 'customer-plans';
    }
    if (adminNavScreen === 'delivery-management' || adminNavScreen === 'attendance') {
      return 'delivery-management';
    }
    if (
      adminNavScreen === 'notifications' ||
      adminNavScreen === 'website-profile' ||
      adminNavScreen === 'partner-applications' ||
      adminNavScreen === 'support-tickets'
    ) {
      return 'notifications';
    }
    return adminNavScreen;
  }, [adminNavScreen]);

  // =========================================================================
  // 1. PIN AUTHENTICATION & 3-OPTION LOGIN GATE (ADMIN | EXECUTIVE | CUSTOMER)
  // =========================================================================
  if (!isAuthenticated && portalExecutive) {
    return (
      <ExecutiveDashboard
        executive={portalExecutive}
        onLogout={() => {
          setPortalExecutive(null);
          setGateLoginMode('admin');
        }}
        onSessionExpired={() => {
          setPortalExecutive(null);
          setGateLoginMode('executive');
        }}
      />
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-dvh bg-[#FBF7EE] relative overflow-x-clip flex items-center justify-center p-4 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -top-24 right-0 w-[560px] h-[480px] rounded-full bg-[radial-gradient(circle,rgba(212,155,53,0.16)_0%,rgba(28,91,56,0.06)_48%,transparent_72%)]"
        />

        <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Heritage Brand Panel (Same Format as Home Page Forest Bento) */}
          <div className="lg:col-span-5 relative overflow-hidden rounded-[2rem] bg-[#0D2F22] border border-[#1E4E3A] p-6 sm:p-7 text-white shadow-[0_24px_56px_-22px_rgba(11,38,26,0.45)] flex flex-col justify-between gap-6 text-left">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#D99B26]/20 blur-2xl"
            />
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D99B26]/40 bg-[#D99B26]/15 px-3 py-1 text-[10.5px] font-bold tracking-[0.1em] uppercase text-[#F7D774]">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>Coimbatore • நம்ம வீட்டுச் சமையல்</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full overflow-hidden border border-[#D99B26]/70 bg-white shrink-0">
                  <img src="/STUVVY-LOGO.jpeg" alt="Stuvvy Logo" className="w-full h-full object-cover" />
                </div>
                <div>
                  <div className="font-heading text-xl font-semibold text-white leading-none">
                    Stuvvy.in
                  </div>
                  <div className="text-[11px] text-white/75 mt-1">
                    Kitchen Operations &amp; Fleet Desk
                  </div>
                </div>
              </div>
              <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-tight">
                {gateLoginMode === 'executive'
                  ? 'Delivery Partner Command.'
                  : 'Admin Dispatch & Command.'}
              </h1>
              <p className="text-xs sm:text-[13px] text-white/80 leading-relaxed">
                Real-time Coimbatore meal schedules, pause approvals, subscriber receipts, live GPS fleet routing, and 15-day petrol claims.
              </p>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/10 backdrop-blur p-3.5 space-y-1 text-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#F7D774]">
                Portal Standard
              </div>
              <div className="font-heading italic text-white/95">
                “Sit back and relax, let Stuvvy serve you.”
              </div>
            </div>
          </div>

          {/* Right Double-Bezel Auth Card */}
          <div className="lg:col-span-7 bento-bezel !rounded-[2rem]">
            <div className="bento-core !rounded-[1.6rem] p-6 sm:p-8 h-full flex flex-col justify-between gap-5 text-center">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-left">
                    <span className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#8C5B12]">
                      Stuvvy Portal Access
                    </span>
                    <h2 className="text-xl sm:text-2xl font-semibold font-heading text-[#0B261A] mt-0.5">
                      {gateLoginMode === 'executive' ? 'Delivery Executive Login' : 'Admin Dispatch Portal'}
                    </h2>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-[#0D2F22] text-[#D99B26] flex items-center justify-center shadow-sm shrink-0">
                    {gateLoginMode === 'executive' ? (
                      <Truck className="w-5 h-5" />
                    ) : (
                      <Lock className="w-5 h-5" />
                    )}
                  </div>
                </div>

                {/* THREE HOME-STYLE PILL LOGIN SWITCHER */}
                <div className="grid grid-cols-3 gap-1 bg-[#F5EFE2] p-1 rounded-full border border-[#E5DAC3]">
                  <button
                    type="button"
                    onClick={() => {
                      if (onSwitchToCustomerLogin) {
                        onSwitchToCustomerLogin();
                      } else if (onBackToApp) {
                        onBackToApp();
                      } else if (typeof window !== 'undefined') {
                        window.location.href = '/';
                      }
                    }}
                    className="py-2 px-2 rounded-full text-[11px] font-bold text-[#4D6155] hover:text-[#0B261A] hover:bg-white transition-all cursor-pointer"
                  >
                    Customer
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGateLoginMode('admin');
                      setPinError('');
                    }}
                    className={`py-2 px-2 rounded-full text-[11px] font-bold transition-all cursor-pointer ${gateLoginMode === 'admin'
                      ? 'bg-[#144D2E] text-white shadow-xs'
                      : 'text-[#4D6155] hover:text-[#0B261A]'
                      }`}
                  >
                    Admin Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGateLoginMode('executive');
                      setPinError('');
                    }}
                    className={`py-2 px-2 rounded-full text-[11px] font-bold transition-all cursor-pointer ${gateLoginMode === 'executive'
                      ? 'bg-[#144D2E] text-white shadow-xs'
                      : 'text-[#4D6155] hover:text-[#0B261A]'
                      }`}
                  >
                    Delivery Exec
                  </button>
                </div>

                {gateLoginMode === 'executive' ? (
                  <ExecutiveLoginForm
                    compact
                    onLoginSuccess={(exec) => setPortalExecutive(exec)}
                  />
                ) : (
                  <form onSubmit={handlePinSubmit} className="space-y-4 text-left">
                    <p className="text-xs text-[#4F5E56] font-medium">
                      Authorized kitchen access. Enter your 4-digit Admin PIN to unlock dispatches, subscriptions, and fleet payroll.
                    </p>

                    <div className="relative">
                      <input
                        type="password"
                        inputMode="numeric"
                        autoFocus
                        placeholder="Enter 4-Digit Admin PIN"
                        value={pinInput}
                        onChange={(e) => {
                          setPinInput(e.target.value);
                          setPinError('');
                        }}
                        className="w-full text-center tracking-widest placeholder:tracking-normal placeholder:text-sm placeholder:font-sans placeholder:font-semibold font-mono text-lg font-black px-4 py-3.5 bg-[#FAF6EE]/70 border border-[#DFD4BE] rounded-2xl outline-none focus:border-[#144D2E] focus:bg-white transition-all text-[#0B261A]"
                      />
                    </div>

                    {pinError && (
                      <p className="text-xs text-red-700 font-bold bg-red-50 py-2 px-3 rounded-xl border border-red-200">
                        {pinError}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="group w-full min-h-[48px] pl-5 pr-2 py-1.5 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white text-sm font-bold flex items-center justify-between cursor-pointer transition-all shadow-[0_12px_28px_-10px_rgba(20,77,46,0.42)]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Key className="w-4 h-4 text-[#F7D774]" />
                        <span>Unlock Dispatch Portal</span>
                      </span>
                      <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </button>
                  </form>
                )}
              </div>

              {onBackToApp && (
                <div className="pt-2 border-t border-[#ECE4D3] flex justify-center">
                  <button
                    type="button"
                    onClick={onBackToApp}
                    className="text-xs font-bold text-[#4D6155] hover:text-[#144D2E] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Return to Stuvvy Website</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. MAIN ADMIN DASHBOARD & OPERATIONS SHELL (FOREST GREEN + WARM CREAM)
  // =========================================================================
  const pausedCustomersCount = Object.keys(customerPauseStates).filter(
    (k) => (customerPauseStates[k]?.activePausedDates || []).length > 0
  ).length;
  const totalPausedDaysAll = Object.values(customerPauseStates).reduce(
    (acc, c) => acc + (c?.totalPausedDays || 0),
    0
  );

  const cancelledCustomersCount = allPlansDirectory.filter((i: any) => i.isCancelled).length;

  // Friendly 5-item left sidebar (matching Executive Portal density); grouped workspaces switch via sleek top tabs
  const sidebarNavItems: SidebarNavItem[] = [
    {
      id: 'overview',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'dispatches',
      label: 'Daily Dispatches',
      icon: <Truck className="w-4 h-4" />,
      badge: activePlansCount > 0 ? activePlansCount : undefined,
      badgeColor: 'neutral',
    },
    {
      id: 'kitchen-pos',
      label: 'Kitchen POS',
      icon: <ChefHat className="w-4 h-4" />,
    },
    {
      id: 'customer-plans',
      label: 'Subscribers',
      icon: <Package className="w-4 h-4" />,
      badge:
        pendingRegCount > 0
          ? `${allPlansDirectory.length} • ${pendingRegCount} due`
          : allPlansDirectory.length > 0
            ? allPlansDirectory.length
            : undefined,
      badgeColor: pendingRegCount > 0 || pausedCustomersCount > 0 || cancelledCustomersCount > 0 ? 'orange' : 'neutral',
    },
    {
      id: 'delivery-management',
      label: 'Delivery Fleet',
      icon: <Users className="w-4 h-4" />,
      badge:
        attendanceBadge && attendanceBadge.totalExecutives > 0
          ? `${attendanceBadge.presentToday}/${attendanceBadge.totalExecutives}`
          : executivesList.length > 0
            ? executivesList.length
            : undefined,
      badgeColor: 'green',
    },
    {
      id: 'notifications',
      label: 'Inbox & Brand',
      icon: <Bell className="w-4 h-4" />,
      badge: adminUnreadCount + supportUnreadCount > 0 ? adminUnreadCount + supportUnreadCount : undefined,
      badgeColor: adminUnreadCount + supportUnreadCount > 0 ? 'orange' : 'neutral',
    },
  ];

  const screenMeta: Record<string, { title: string; subtitle: string }> = {
    overview: {
      title: 'Operations Command Center',
      subtitle: `Live subscriber analytics, next-day kitchen forecast & revenue summary for ${formattedDateDisplay}.`,
    },
    dispatches: {
      title: 'Daily Meal Dispatches',
      subtitle: `Breakfast, lunch & dinner dispatch verification and prep lists for ${formattedDateDisplay}.`,
    },
    'kitchen-pos': {
      title: 'Kitchen POS & Aggregators',
      subtitle: 'Receive live Zomato, Swiggy, Zepto & walk-in orders, print KOT tickets & manage webhook keys.',
    },
    'pending-registrations': {
      title: 'Pending Registrations & Payments',
      subtitle: 'Verify payments, review receipts & activate eligible subscriptions without polluting active prep lists.',
    },
    'customer-plans': {
      title: 'Subscriber Directory',
      subtitle: 'Manage plans, pause schedules, executive routes & Google Sheet synchronization.',
    },
    'meal-pauses': {
      title: 'Subscriber Directory',
      subtitle: 'Manage plans, pause schedules, executive routes & Google Sheet synchronization.',
    },
    'delivery-management': {
      title: 'Delivery Fleet',
      subtitle: 'Manage rider accounts, permanent STV access codes, and area assignments.',
    },
    attendance: {
      title: 'Attendance Monitor',
      subtitle: 'Live rider GPS pins across Coimbatore, daily shift check-ins, and persistent attendance logs.',
    },
    notifications: {
      title: 'Admin Notification Centre',
      subtitle: 'Centralized real-time meal pauses, registrations, payments, enquiries, complaints & dispatch alerts.',
    },
    loyalty: {
      title: 'Loyalty Ledger',
      subtitle: 'Track consecutive Monthly streaks, free meal pass claims, and audit logs.',
    },
    referrals: {
      title: 'Refer & Eat Desk',
      subtitle: 'Review friend 30-day Monthly progress and approve ₹200 referral credits.',
    },
    'website-profile': {
      title: 'Brand Management',
      subtitle: 'Update Our Team profiles and reply to Contact Us enquiries.',
    },
    'partner-applications': {
      title: 'Franchise & Cloud Kitchen Partners',
      subtitle: 'Review collaboration requests, location coverage & FSSAI readiness, and update live applicant status.',
    },
    'support-tickets': {
      title: 'Customer Support Tickets & Live Chat',
      subtitle: 'Reply live to customer delivery issues, track open tickets & coordinate kitchen resolutions in real time.',
    },
  };

  return (
    <div className="select-none font-sans">
      {/* TOAST ALERT */}
      {toastMessage && (
        <div
          className={`fixed top-5 right-5 z-50 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-black border max-w-sm ${toastIsError
            ? 'bg-red-700 border-red-400'
            : 'bg-[#48A670] border-[#1E8E3E]'
            }`}
        >
          {toastIsError ? (
            <AlertTriangle className="w-4 h-4 text-red-200 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          )}
          <span>{toastMessage}</span>
        </div>
      )}

      <StuvvySidebarShell
        navItems={sidebarNavItems}
        activeId={sidebarActiveId}
        onSelect={(id) => setAdminNavScreen(id as any)}
        subtitle="Operations Control"
        headerTitle={screenMeta[adminNavScreen]?.title || 'Operations Command Center'}
        headerSubtitle={screenMeta[adminNavScreen]?.subtitle}
        onLogoClick={() => setAdminNavScreen('overview')}
        topRightActions={
          <>
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 sm:px-2.5 py-1.5 min-w-0">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0 hidden sm:inline" />
              <span className="text-[11px] sm:text-xs font-semibold text-slate-800 whitespace-nowrap">
                <span className="sm:hidden">{formatDisplayDate(parseDateFlexible(selectedDate)).slice(0, 6)}</span>
                <span className="hidden sm:inline">{formattedDateDisplay}</span>
              </span>
              <input
                type="date"
                aria-label="Select dispatch date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-4 sm:w-5 text-xs font-medium text-slate-700 bg-transparent outline-none cursor-pointer opacity-70 hover:opacity-100 shrink-0"
              />
            </div>

            <button
              type="button"
              onClick={() => setAdminNavScreen('attendance')}
              className={`px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 sm:gap-1.5 border ${adminNavScreen === 'attendance'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                }`}
              title="Delivery Executives: Mark daily attendance & view live GPS tracking"
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
              <span className="hidden sm:inline">Attendance</span>
              {attendanceBadge && attendanceBadge.totalExecutives > 0 && (
                <span className="text-[10px] px-1.5 py-0.2 rounded-md font-semibold bg-emerald-100 text-emerald-800 tabular-nums">
                  {attendanceBadge.presentToday}/{attendanceBadge.totalExecutives}
                </span>
              )}
            </button>

            <AdminNotificationBell
              unreadCount={adminUnreadCount}
              recentNotifications={adminNotifications}
              onOpenCentre={() => setAdminNavScreen('notifications')}
              onMarkRead={async (id) => {
                await fetch('/api/admin/notifications', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json', 'x-admin-pin': '8825' },
                  body: JSON.stringify({ action: 'mark_read', id }),
                });
                await fetchAdminNotifications(false);
              }}
              onNavigateTarget={(item) => {
                if (item.metadata?.targetDate) setSelectedDate(item.metadata.targetDate);
                if (item.metadata?.customerMobile && item.metadata.targetScreen === 'customer-plans') {
                  const targetMob = item.metadata.customerMobile.replace(/\D/g, '').slice(-10);
                  setDirectorySearch(targetMob);
                  const targetName = item.metadata?.customerName;
                  const foundSub =
                    allPlansDirectory.find(
                      (p) =>
                        (p.mobile || '').replace(/\D/g, '').slice(-10) === targetMob &&
                        (!targetName || areCustomerNamesMatching(p.name, targetName))
                    ) ||
                    allPlansDirectory.find(
                      (p) => (p.mobile || '').replace(/\D/g, '').slice(-10) === targetMob
                    );
                  if (foundSub) setActivePlanDetailsModalCustomer(foundSub);
                }
                if (item.metadata?.targetScreen) {
                  setAdminNavScreen(
                    item.metadata.targetScreen === 'kitchen-prep'
                      ? 'overview'
                      : (item.metadata.targetScreen as any)
                  );
                } else {
                  setAdminNavScreen('notifications');
                }
              }}
            />

            <button
              type="button"
              onClick={async () => {
                setRefreshing(true);
                await Promise.all([
                  fetchLogs(),
                  fetchMealPauses(),
                  fetchCancellations(),
                  fetchExecutivesData(),
                  fetchAdminNotifications(false),
                  fetchPendingRegistrationsSummary(),
                ]);
              }}
              disabled={refreshing}
              className="p-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
              title="Refresh all live admin data"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </>
        }
        bottomAction={
          <div className="w-full grid grid-cols-2 gap-1.5">
            {onBackToApp && (
              <button
                type="button"
                onClick={onBackToApp}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3 h-3 text-slate-500" />
                <span>Customer</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  sessionStorage.removeItem('stuvvy_admin_auth');
                  sessionStorage.removeItem('stuvvy_admin_nav_screen');
                  sessionStorage.removeItem('stuvvy_admin_selected_date');
                  sessionStorage.removeItem('stuvvy_admin_closed_plans');
                }
                setIsAuthenticated(false);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3 h-3" />
              <span>Logout</span>
            </button>
          </div>
        }
      >

        {adminNavScreen === 'overview' ? (
          <div className="space-y-6">
            <AdminOverviewDashboard
              selectedDate={selectedDate}
              activePlansCount={activePlansCount}
              activeLogs={activeLogs}
              totalPausedDays={totalPausedDaysAll}
              executivesOnDuty={attendanceBadge || { presentToday: 0, totalExecutives: executivesList.length }}
              plansDirectory={allPlansDirectory}
              rawSubmissions={rawSubmissions}
              cancellationRecords={cancellationRecords}
              customerPauseStates={customerPauseStates}
              registrationOverrides={registrationOverrides}
              getAssignedExecName={(name, mob) => getCustomerAssignmentInfo(name, mob, selectedDate)?.executiveName || null}
              onNavigate={(screen) => setAdminNavScreen(screen)}
              onOpenSubscriberDetails={(item) => {
                const mob = (item?.mobile || '').replace(/\D/g, '').slice(-10);
                const found =
                  allPlansDirectory.find((p) => p.customerKey === item?.customerKey) ||
                  allPlansDirectory.find((p) => (p.mobile || '').replace(/\D/g, '').slice(-10) === mob) ||
                  item;
                if (found) {
                  setActivePlanDetailsModalCustomer(found);
                } else {
                  setAdminNavScreen('customer-plans');
                }
              }}
              onShowToast={showToast}
              onOpenTomorrowDispatches={(tomorrowIso, mealFilter) => {
                setSelectedDate(tomorrowIso);
                setSelectedMealSession(mealFilter || 'All');
                setShowClosedPlans(false);
                setSelectedStatusFilter('All');
                setAdminNavScreen('dispatches');
              }}
            />
            <AdminNotificationCenterCard
              customers={allPlansDirectory.map((p) => ({ name: p.name, mobile: p.mobile }))}
              onShowToast={showToast}
            />
          </div>
        ) : (adminNavScreen === 'pending-registrations' ||
          adminNavScreen === 'customer-plans' ||
          adminNavScreen === 'meal-pauses' ||
          adminNavScreen === 'loyalty' ||
          adminNavScreen === 'referrals') ? (
          <div className="space-y-4">
            {/* SUBSCRIBERS WORKSPACE SUB-TABS */}
            <div className="inline-flex max-w-full items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setAdminNavScreen('customer-plans')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${adminNavScreen === 'customer-plans' || adminNavScreen === 'meal-pauses'
                  ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Package className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                <span>Subscriber Registry</span>
                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10.5px] font-semibold tabular-nums">
                  {allPlansDirectory.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAdminNavScreen('pending-registrations')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${adminNavScreen === 'pending-registrations'
                  ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                <span>Pending Payments</span>
                {pendingRegCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10.5px] font-semibold tabular-nums">
                    {pendingRegCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setAdminNavScreen('loyalty')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${adminNavScreen === 'loyalty'
                  ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                <span>Loyalty Rewards</span>
              </button>
              <button
                type="button"
                onClick={() => setAdminNavScreen('referrals')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${adminNavScreen === 'referrals'
                  ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Gift className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                <span>Refer &amp; Eat</span>
              </button>
            </div>

            {adminNavScreen === 'pending-registrations' ? (
              <AdminPendingRegistrations
                selectedDate={selectedDate}
                customerOptions={receiptCustomerOptions}
                onRefreshOperationalData={async () => {
                  await Promise.all([fetchLogs(), fetchExecutivesData(), fetchPendingRegistrationsSummary()]);
                }}
                onShowToast={showToast}
              />
            ) : adminNavScreen === 'loyalty' ? (
              <AdminLoyaltyManager onShowToast={showToast} />
            ) : adminNavScreen === 'referrals' ? (
              <AdminReferralsManager onShowToast={showToast} />
            ) : (
              /* ========================================================================= */
              /* MERGED SCREEN: CUSTOMER PLANS, MEAL PAUSES & SUBSCRIPTION CANCELLATIONS   */
              /* ========================================================================= */
              <div className="space-y-6">
                {/* 1. TOP SUMMARY, KPI METRICS, SEARCH & FILTER TABS */}
                <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 pb-4 text-left">
                    <div>
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-[10px] font-black uppercase tracking-wider bg-[#EAF7EE] text-[#134E26] px-3 py-1 rounded-full border border-[#C9E7D2]">
                          Merged Control Center
                        </span>
                        <span className="text-xs font-bold text-zinc-500">Customer Plans • Meal Pauses • Cancellations ⇄ Sheet Sync</span>
                      </div>
                      <h2 className="text-xl sm:text-2xl font-black font-heading text-zinc-950 flex items-center gap-2">
                        <Package className="w-6 h-6 text-[#134E26]" />
                        <span>Subscriber Directory</span>
                      </h2>
                      <p className="text-xs text-zinc-500 font-medium mt-0.5">
                        Manage customer plans, assign delivery executives, pause/unpause meals, and process 5-day non-refundable cancellations in two-way sync with customers &amp; Google Sheets.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-start md:self-center flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setReceiptModalDraft({ startDate: selectedDate });
                          setShowReceiptModal(true);
                        }}
                        className="bg-[#DCF2E3] hover:bg-[#CBEAD5] text-[#144D2E] border border-[#82CAA0] font-black text-xs px-3.5 py-2 rounded-xl transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Send Payment Receipt</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          fetchMealPauses();
                          fetchCancellations();
                          showToast('Refreshed plans, meal pauses & cancellation records');
                        }}
                        className="bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 font-bold text-xs px-3 py-2 rounded-xl transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-[#134E26]" />
                        <span>Refresh</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportPlansCsv}
                        className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-black text-xs px-3 py-2 rounded-xl flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                        title="Export all customer plans and upgrade history to Excel"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Export Plans Excel</span>
                      </button>
                    </div>
                  </div>

                  {/* 6-METRIC UNIFIED SUMMARY CARDS */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-left">
                    <div className="p-3.5 rounded-2xl bg-[#FBF7EE] border border-[#EAE6DF]">
                      <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500">Total Plans</div>
                      <div className="text-xl font-black font-heading text-zinc-950 mt-0.5">{allPlansDirectory.length}</div>
                      <div className="text-[10px] text-zinc-400">Directory total</div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#EAF7EE] border border-[#C9E7D2]">
                      <div className="text-[10px] font-black uppercase tracking-wider text-[#1A5D30]">Active Queue</div>
                      <div className="text-xl font-black font-heading text-[#102A18] mt-0.5">{activePlansCount}</div>
                      <div className="text-[10px] text-[#1D6D36]">Deliveries running</div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#FFF4E6] border border-[#FADCB9]">
                      <div className="text-[10px] font-black uppercase tracking-wider text-[#9A4205]">Paused Meals</div>
                      <div className="text-xl font-black font-heading text-[#5C2D05] mt-0.5">{pausedCustomersCount}</div>
                      <div className="text-[10px] text-[#B44F06]">{totalPausedDaysAll} total paused days</div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-red-50/80 border border-red-200">
                      <div className="text-[10px] font-black uppercase tracking-wider text-red-700">Cancelled Plans</div>
                      <div className="text-xl font-black font-heading text-red-900 mt-0.5">{cancelledCustomersCount}</div>
                      <div className="text-[10px] text-red-600">Customer / Admin / Sheet</div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80">
                      <div className="text-[10px] font-black uppercase tracking-wider text-emerald-800">Extended Plans</div>
                      <div className="text-xl font-black font-heading text-emerald-950 mt-0.5">
                        {Object.values(customerPauseStates).filter(c => (c?.totalPausedDays || 0) > 0).length}
                      </div>
                      <div className="text-[10px] text-emerald-600">End dates shifted</div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#FBF7EE] border border-[#EAE6DF]">
                      <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500">Two-Way Actions</div>
                      <div className="text-[11px] font-bold text-zinc-900 mt-1 flex items-center justify-between">
                        <span>Cust:</span>
                        <span className="font-mono font-black text-[#134E26]">
                          {globalPauseEvents.filter(e => e.performedBy === 'customer').length + globalCancelEvents.filter(e => e.performedBy === 'customer').length}
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-zinc-900 flex items-center justify-between">
                        <span>Admin:</span>
                        <span className="font-mono font-black text-[#134E26]">
                          {globalPauseEvents.filter(e => e.performedBy === 'admin').length + globalCancelEvents.filter(e => e.performedBy === 'admin').length}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. REBUILT FIXED-GRID SUBSCRIBER TABLE WITH TRAIN-ROUTE JOURNEYS */}
                <AdminSubscriberTable
                  records={allPlansDirectory}
                  rawSubmissions={rawSubmissions}
                  loading={loading}
                  customerPauseStates={customerPauseStates}
                  getCustomerAssignmentInfo={getCustomerAssignmentInfo}
                  onAssignExec={(item) => {
                    const assigned = getCustomerAssignmentInfo(item.name, item.mobile);
                    setAssignModalMeal('ALL');
                    setAssignModalCustomer({
                      customerKey: makeCustomerKey(item.name, item.mobile),
                      name: item.name,
                      mobile: item.mobile,
                      area: item.locality || 'Coimbatore',
                      address: item.address,
                      assignedExecutiveId: assigned?.executiveId || null,
                      assignedExecutiveName: assigned?.executiveName || null,
                    });
                  }}
                  onOpenDetails={(item) => setActivePlanDetailsModalCustomer(item)}
                  onOpenPauseModal={(item) => {
                    setActivePauseCustomer({
                      name: item.name,
                      mobile: item.mobile,
                      planName: item.currentPlan.name,
                      startDate: item.currentPlan.startDate,
                      endDate: item.currentPlan.endDate,
                      durationDays: item.currentPlan.durationDays || 30,
                      requestedMeals: item.currentPlan.requestedMeals,
                    });
                    setShowAdminPauseModal(true);
                  }}
                  onQuickUnpause={handleQuickUnpause}
                  onDeleteSubscriber={handleDeleteSubscriber}
                  onEditSubscriber={(item) => {
                    const st = String(item.currentPlan?.status || '').toLowerCase();
                    const pSt = String(item.currentPlan?.paymentStatus || '').toUpperCase();
                    setEditSubDraft({
                      name: item.name,
                      mobile: item.mobile,
                      email: item.email,
                      dob: item.dob,
                      locality: item.locality,
                      address: item.addresses?.[0] || item.address,
                      secondaryAddress: item.addresses?.[1] || '',
                      sameLocationForAllMeals: item.sameLocationForAllMeals,
                      mealDeliveryLocations: item.mealDeliveryLocations,
                      planName: item.currentPlan?.name || 'Monthly Plan',
                      requestedMeals: item.currentPlan?.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
                      startDate: item.currentPlan?.startDate,
                      paymentAmount: item.currentPlan?.paymentAmount,
                      paymentState: pSt.includes('PAID')
                        ? 'payment_verified'
                        : pSt.includes('FAIL')
                        ? 'payment_failed'
                        : 'payment_pending',
                      subscriptionState: item.isCancelled
                        ? 'cancelled'
                        : st.includes('closed')
                        ? 'expired'
                        : 'active',
                      hasInsulatedLunchBox: item.currentPlan?.hasInsulatedLunchBox,
                      lunchBoxDeposit: item.currentPlan?.lunchBoxDeposit,
                    });
                  }}
                  onRetainSubscription={(item) =>
                    handleReactivatePlan(
                      item.name,
                      item.mobile,
                      item.currentPlan?.name,
                      item.currentPlan?.startDate
                    )
                  }
                  onOpenTransferModal={(item) => {
                    const assigned = getCustomerAssignmentInfo(item.name, item.mobile);
                    setActiveTransferCustomer({
                      name: item.name,
                      mobile: item.mobile,
                      planName: item.currentPlan.name,
                      startDate: item.currentPlan.startDate,
                      endDate: item.currentPlan.endDate,
                      address: item.address,
                      locality: item.locality,
                      requestedMeals: item.currentPlan.requestedMeals,
                      assignedExecName: assigned?.executiveName || null,
                    });
                    setShowAdminTransferModal(true);
                  }}
                  onOpenCancelModal={(item) => {
                    const priorDepRec = issuedReceiptsList.find(
                      (r) =>
                        r.customerMobile === item.mobile &&
                        Number(r.lunchBoxDeposit || 0) > 0 &&
                        Number(r.refundedAmount || 0) === 0
                    );
                    setActiveCancelCustomer({
                      name: item.name,
                      mobile: item.mobile,
                      planName: item.currentPlan.name,
                      startDate: item.currentPlan.startDate,
                      endDate: item.currentPlan.endDate,
                      paidAmount: item.currentPlan.paymentAmount,
                      hasInsulatedLunchBox: item.currentPlan.hasInsulatedLunchBox,
                      lunchBoxDeposit: item.currentPlan.lunchBoxDeposit,
                      carriedForwardDeposit: priorDepRec?.lunchBoxDeposit,
                      priorDepositPaidDate: priorDepRec?.receiptDateDisplay,
                      priorDepositReceiptId: priorDepRec?.receiptId,
                    });
                    setShowAdminCancelModal(true);
                  }}
                />

                {deletedSubscribers.length > 0 && (
                  <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 sm:p-5 space-y-3 text-left">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <h3 className="text-sm font-black font-heading text-amber-950 flex items-center gap-2">
                          <RotateCcw className="w-4 h-4 text-amber-700" />
                          <span>Removed / Deleted Subscribers Recovery ({deletedSubscribers.length})</span>
                        </h3>
                        <p className="text-[11px] text-amber-900">
                          Mistakenly deleted a subscriber from the 3-dots menu? Restore them back to the active registry in 1 click.
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {deletedSubscribers.map((del) => (
                        <div
                          key={del.customerKey}
                          className="bg-white rounded-xl border border-amber-200 p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-black text-zinc-950 truncate">{del.name || 'Subscriber'}</div>
                            <div className="text-[10px] font-mono font-bold text-zinc-500">+91 {del.mobile}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRestoreDeletedSubscriber(del)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. MERGED TWO-WAY AUDIT TRAIL (MEAL PAUSES + SUBSCRIPTION CANCELLATIONS) */}
                <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-4 text-left">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-zinc-100 pb-3">
                    <div>
                      <h3 className="text-base font-black font-heading text-zinc-950 flex items-center gap-2">
                        <History className="w-5 h-5 text-[#134E26]" />
                        <span>Subscription Activity Ledger</span>
                      </h3>
                      <p className="text-xs text-zinc-500">
                        Tracks customer-initiated, admin-initiated, and Google Sheet imported pause/cancellation events permanently.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl">
                        {(['all', 'pauses', 'cancellations'] as const).map((kind) => (
                          <button
                            key={kind}
                            type="button"
                            onClick={() => setAuditActivityKind(kind)}
                            className={`text-[11px] font-black px-2.5 py-1 rounded-lg transition-all cursor-pointer capitalize ${auditActivityKind === kind ? 'bg-[#EA7317] text-white shadow-2xs' : 'text-zinc-600 hover:text-zinc-950'
                              }`}
                          >
                            {kind === 'all' ? 'All Events' : kind === 'pauses' ? 'Meal Pauses' : 'Cancellations'}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl">
                        {(['all', 'customer', 'admin'] as const).map((filter) => (
                          <button
                            key={filter}
                            type="button"
                            onClick={() => setAuditFilterPerformedBy(filter)}
                            className={`text-[11px] font-black px-2.5 py-1 rounded-lg transition-all cursor-pointer capitalize ${auditFilterPerformedBy === filter
                              ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] shadow-2xs'
                              : 'text-zinc-600 hover:text-zinc-950'
                              }`}
                          >
                            {filter === 'all' ? 'All Actors' : `${filter}`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const combinedEvents = [
                      ...(auditActivityKind !== 'cancellations'
                        ? filteredAuditEvents.map((e) => ({ kind: 'pause' as const, createdAt: e.createdAt, raw: e }))
                        : []),
                      ...(auditActivityKind !== 'pauses'
                        ? globalCancelEvents
                          .filter((e) => auditFilterPerformedBy === 'all' || e.performedBy === auditFilterPerformedBy)
                          .map((e) => ({ kind: 'cancel' as const, createdAt: e.createdAt, raw: e }))
                        : []),
                    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

                    if (combinedEvents.length === 0) {
                      return (
                        <div className="p-10 text-center space-y-2">
                          <CalendarRange className="w-8 h-8 text-zinc-300 mx-auto" />
                          <h4 className="text-sm font-black text-zinc-800">No Pause or Cancellation Events Logged Yet</h4>
                          <p className="text-xs text-zinc-500 max-w-md mx-auto">
                            Actions submitted by customers in their dashboard, admins here, or Google Sheet updates appear here in real-time.
                          </p>
                        </div>
                      );
                    }

                    return (
                      <>
                        {/* DESKTOP ALIGNED LEDGER TABLE */}
                        <div className="hidden lg:block overflow-x-auto rounded-2xl border border-[#EAE6DF] bg-white">
                          <table className="w-full border-collapse text-left table-auto">
                            <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                              <tr>
                                <th className="py-2 px-2.5">Event &amp; Subscriber</th>
                                <th className="py-2 px-2">Meals / 5-Day Window</th>
                                <th className="py-2 px-2 whitespace-nowrap">Performed By</th>
                                <th className="py-2 px-2 whitespace-nowrap">Validity Shift</th>
                                <th className="py-2 px-2.5">Reason</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EAE6DF] text-xs">
                              {combinedEvents.map((entry, idx) => {
                                if (entry.kind === 'cancel') {
                                  const ce = entry.raw as CancellationAuditEvent;
                                  const isByCust = ce.performedBy === 'customer';
                                  const isReact = ce.actionType === 'admin_reactivated' || ce.actionType === 'customer_retained';
                                  return (
                                    <tr
                                      key={ce.id || idx}
                                      className={`align-top transition-colors ${isReact ? 'bg-emerald-50/45 hover:bg-emerald-50/70' : 'bg-red-50/45 hover:bg-red-50/70'}`}
                                    >
                                      <td className="py-3.5 px-4">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <span className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase whitespace-nowrap ${isReact ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                                            {ce.actionType.replace(/_/g, ' ')}
                                          </span>
                                          <span className="text-[10px] text-zinc-500 font-mono whitespace-nowrap tabular-nums">
                                            {new Date(ce.createdAt).toLocaleString('en-IN', {
                                              day: 'numeric',
                                              month: 'short',
                                              year: 'numeric',
                                              hour: '2-digit',
                                              minute: '2-digit',
                                            })}
                                          </span>
                                        </div>
                                        <div className="font-bold text-zinc-900 mt-1.5 break-words">
                                          {ce.customerName}{' '}
                                          <span className="text-zinc-500 font-mono text-[11px] whitespace-nowrap tabular-nums">
                                            (+91 {ce.customerMobile})
                                          </span>
                                        </div>
                                      </td>

                                      <td className="py-3.5 px-3.5">
                                        <div className={`font-black leading-relaxed break-words tabular-nums ${ce.hasCrossedFiveDays ? 'text-red-700' : 'text-[#134E26]'}`}>
                                          {ce.daysCompleted}d completed •{' '}
                                          {ce.hasCrossedFiveDays ? `Non-Refundable (₹${ce.nonRefundableAmount})` : 'Within 5-day window'}
                                        </div>
                                      </td>

                                      <td className="py-3.5 px-3.5">
                                        <div className="flex items-center gap-2 font-bold">
                                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isByCust ? 'bg-blue-600' : ce.performedBy === 'sheet' ? 'bg-amber-500' : 'bg-red-600'}`} />
                                          <span className={isByCust ? 'text-blue-900' : isReact ? 'text-[#134E26]' : 'text-red-900'}>
                                            {ce.performerName}
                                          </span>
                                        </div>
                                      </td>

                                      <td className="py-3.5 px-3.5">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border whitespace-nowrap ${isReact ? 'bg-emerald-100/80 text-emerald-800 border-emerald-200' : 'bg-red-100/80 text-red-800 border-red-200'}`}>
                                          {isReact ? 'Subscription Active' : 'Cancelled • Frozen'}
                                        </span>
                                      </td>

                                      <td className="py-3.5 px-4 text-zinc-600 italic text-[11px] break-words">
                                        {ce.reason ? `“${ce.reason}”` : <span className="text-zinc-400">No reason specified</span>}
                                      </td>
                                    </tr>
                                  );
                                }

                                const evt = entry.raw as MealPauseEvent;
                                const isByCustomer = evt.performedBy === 'customer';
                                const isResume = evt.actionType === 'meals_resumed' || evt.actionType === 'pause_cancelled';
                                return (
                                  <tr
                                    key={evt.id || idx}
                                    className="align-top bg-white hover:bg-[#FBF7EE]/65 transition-colors"
                                  >
                                    <td className="py-3.5 px-4">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase whitespace-nowrap ${isResume ? 'bg-emerald-100 text-emerald-800' : 'bg-[#EAF7EE] text-[#134E26]'}`}>
                                          {evt.actionType.replace(/_/g, ' ')}
                                        </span>
                                        <span className="text-[10px] text-zinc-500 font-mono whitespace-nowrap tabular-nums">
                                          {new Date(evt.createdAt).toLocaleString('en-IN', {
                                            day: 'numeric',
                                            month: 'short',
                                            year: 'numeric',
                                            hour: '2-digit',
                                            minute: '2-digit',
                                          })}
                                        </span>
                                      </div>
                                      <div className="font-bold text-zinc-900 mt-1.5 break-words">
                                        {evt.customerName}{' '}
                                        <span className="text-zinc-500 font-mono text-[11px] whitespace-nowrap tabular-nums">
                                          (+91 {evt.customerMobile})
                                        </span>
                                      </div>
                                    </td>

                                    <td className="py-3.5 px-3.5">
                                      <div className="font-mono text-[#102A18] font-bold leading-relaxed break-words">
                                        {formatStandardDatesInText(evt.mealsSummary) ||
                                          (evt.pausedDates || []).map((d) => formatDisplayDate(parseDateFlexible(d))).join(', ')}
                                      </div>
                                    </td>

                                    <td className="py-3.5 px-3.5">
                                      <div className="flex items-center gap-2 font-bold">
                                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isByCustomer ? 'bg-blue-600' : 'bg-[#48A670]'}`} />
                                        <span className={isByCustomer ? 'text-blue-900' : 'text-[#134E26]'}>
                                          {evt.performerName || (isByCustomer ? 'Customer' : 'Stuvvy Admin')}
                                        </span>
                                      </div>
                                    </td>

                                    <td className="py-3.5 px-3.5">
                                      <div className="font-mono text-[11px] text-zinc-700 font-bold whitespace-nowrap tabular-nums">
                                        {evt.previousEndDate ? formatDisplayDate(parseDateFlexible(evt.previousEndDate)) : '-'}
                                        <span className="mx-1 text-zinc-400">➔</span>
                                        <span className="text-[#102A18] font-black">
                                          {evt.revisedEndDate ? formatDisplayDate(parseDateFlexible(evt.revisedEndDate)) : '-'}
                                        </span>
                                      </div>
                                    </td>

                                    <td className="py-3.5 px-4 text-zinc-600 italic text-[11px] break-words">
                                      {evt.reason ? `“${evt.reason}”` : <span className="text-zinc-400">No reason specified</span>}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {/* MOBILE / TABLET STACKED LEDGER CARDS */}
                        <div className="lg:hidden space-y-2.5">
                          {combinedEvents.map((entry, idx) => {
                            if (entry.kind === 'cancel') {
                              const ce = entry.raw as CancellationAuditEvent;
                              const isByCust = ce.performedBy === 'customer';
                              const isReact = ce.actionType === 'admin_reactivated' || ce.actionType === 'customer_retained';
                              return (
                                <div
                                  key={`mob-c-${ce.id || idx}`}
                                  className={`p-4 rounded-2xl border space-y-2.5 text-xs ${isReact ? 'border-emerald-200 bg-emerald-50/45' : 'border-red-200 bg-red-50/45'}`}
                                >
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase ${isReact ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                                      {ce.actionType.replace(/_/g, ' ')}
                                    </span>
                                    <span className="text-[10px] text-zinc-500 font-mono whitespace-nowrap tabular-nums">
                                      {new Date(ce.createdAt).toLocaleString('en-IN', {
                                        day: 'numeric',
                                        month: 'short',
                                        year: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}
                                    </span>
                                  </div>
                                  <div className="font-bold text-zinc-900">
                                    {ce.customerName}{' '}
                                    <span className="text-zinc-500 font-mono text-[11px] whitespace-nowrap">(+91 {ce.customerMobile})</span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1.5 border-t border-black/5">
                                    <div>
                                      <div className="text-[10px] uppercase font-black tracking-wider text-zinc-400">Refund / 5-Day Status</div>
                                      <div className={`font-black mt-0.5 ${ce.hasCrossedFiveDays ? 'text-red-700' : 'text-[#134E26]'}`}>
                                        {ce.daysCompleted}d completed • {ce.hasCrossedFiveDays ? `Non-Refundable (₹${ce.nonRefundableAmount})` : 'Within 5-day window'}
                                      </div>
                                    </div>
                                    <div>
                                      <div className="text-[10px] uppercase font-black tracking-wider text-zinc-400">Performed By</div>
                                      <div className="flex items-center gap-1.5 font-bold mt-0.5">
                                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isByCust ? 'bg-blue-600' : ce.performedBy === 'sheet' ? 'bg-amber-500' : 'bg-red-600'}`} />
                                        <span>{ce.performerName}</span>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="text-zinc-600 italic text-[11px] pt-1 border-t border-black/5">
                                    {ce.reason ? `“${ce.reason}”` : 'No reason specified'}
                                  </div>
                                </div>
                              );
                            }

                            const evt = entry.raw as MealPauseEvent;
                            const isByCustomer = evt.performedBy === 'customer';
                            const isResume = evt.actionType === 'meals_resumed' || evt.actionType === 'pause_cancelled';
                            return (
                              <div
                                key={`mob-p-${evt.id || idx}`}
                                className="p-4 rounded-2xl border border-[#EAE6DF] bg-white space-y-2.5 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase ${isResume ? 'bg-emerald-100 text-emerald-800' : 'bg-[#EAF7EE] text-[#134E26]'}`}>
                                    {evt.actionType.replace(/_/g, ' ')}
                                  </span>
                                  <span className="text-[10px] text-zinc-500 font-mono whitespace-nowrap tabular-nums">
                                    {new Date(evt.createdAt).toLocaleString('en-IN', {
                                      day: 'numeric',
                                      month: 'short',
                                      year: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                </div>
                                <div className="font-bold text-zinc-900">
                                  {evt.customerName}{' '}
                                  <span className="text-zinc-500 font-mono text-[11px] whitespace-nowrap">(+91 {evt.customerMobile})</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1.5 border-t border-zinc-100">
                                  <div>
                                    <div className="text-[10px] uppercase font-black tracking-wider text-zinc-400">
                                      {isResume ? 'Resumed Meals' : 'Paused Meals'}
                                    </div>
                                    <div className="font-mono text-[#102A18] font-bold mt-0.5">
                                      {formatStandardDatesInText(evt.mealsSummary) ||
                                        (evt.pausedDates || []).map((d) => formatDisplayDate(parseDateFlexible(d))).join(', ')}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[10px] uppercase font-black tracking-wider text-zinc-400">Performed By</div>
                                    <div className="flex items-center gap-1.5 font-bold mt-0.5">
                                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isByCustomer ? 'bg-blue-600' : 'bg-[#48A670]'}`} />
                                      <span className={isByCustomer ? 'text-blue-900' : 'text-[#134E26]'}>
                                        {evt.performerName || (isByCustomer ? 'Customer' : 'Stuvvy Admin')}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="sm:col-span-2">
                                    <div className="text-[10px] uppercase font-black tracking-wider text-zinc-400">End Date Adjustment</div>
                                    <div className="font-mono text-zinc-700 font-bold mt-0.5 whitespace-nowrap tabular-nums">
                                      {evt.previousEndDate ? formatDisplayDate(parseDateFlexible(evt.previousEndDate)) : '-'} ➔{' '}
                                      <span className="text-[#102A18] font-black">
                                        {evt.revisedEndDate ? formatDisplayDate(parseDateFlexible(evt.revisedEndDate)) : '-'}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <div className="text-zinc-600 italic text-[11px] pt-1 border-t border-zinc-100">
                                  {evt.reason ? `“${evt.reason}”` : <span className="text-zinc-400">No reason specified</span>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        ) : (adminNavScreen === 'delivery-management' || adminNavScreen === 'attendance') ? (
          <div className="space-y-4">
            {/* FLEET WORKSPACE SUB-TABS */}
            <div className="inline-flex max-w-full items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setAdminNavScreen('delivery-management')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${adminNavScreen === 'delivery-management'
                  ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                <span>Executives &amp; Routes</span>
                {executivesList.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10.5px] font-semibold tabular-nums">
                    {executivesList.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setAdminNavScreen('attendance')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${adminNavScreen === 'attendance'
                  ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                <span>Attendance &amp; Live GPS</span>
                {attendanceBadge && attendanceBadge.totalExecutives > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10.5px] font-semibold tabular-nums">
                    {attendanceBadge.presentToday}/{attendanceBadge.totalExecutives}
                  </span>
                )}
              </button>
            </div>

            {adminNavScreen === 'delivery-management' ? (
              <AdminDeliveryManagement
                executives={executivesList}
                customers={execCustomersList}
                overrides={execOverridesList}
                selectedDate={selectedDate}
                onRefreshData={fetchExecutivesData}
                onShowToast={showToast}
                onOpenAssignModal={(cust) => {
                  setAssignModalMeal('ALL');
                  setAssignModalCustomer(cust);
                }}
              />
            ) : (
              <AdminAttendanceTracker
                onShowToast={showToast}
                onStatsChange={(stats) => setAttendanceBadge(stats)}
              />
            )}
          </div>
        ) : (adminNavScreen === 'notifications' || adminNavScreen === 'website-profile' || adminNavScreen === 'partner-applications' || adminNavScreen === 'support-tickets') ? (
          <div className="space-y-4">
            {/* INBOX & BRAND WORKSPACE SUB-TABS */}
            <div className="inline-flex max-w-full items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setAdminNavScreen('notifications')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${adminNavScreen === 'notifications'
                  ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Bell className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                <span>Notification Centre</span>
                {adminUnreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10.5px] font-semibold tabular-nums">
                    {adminUnreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setAdminNavScreen('support-tickets')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${adminNavScreen === 'support-tickets'
                  ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                <span>Support Tickets &amp; Live Chat</span>
                {supportUnreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10.5px] font-semibold tabular-nums">
                    {supportUnreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setAdminNavScreen('partner-applications')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${adminNavScreen === 'partner-applications'
                  ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Store className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                <span>Partners &amp; Franchise</span>
                {partnerPendingCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10.5px] font-semibold tabular-nums">
                    {partnerPendingCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setAdminNavScreen('website-profile')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${adminNavScreen === 'website-profile'
                  ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Globe className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                <span>Brand &amp; Enquiries</span>
              </button>
            </div>

            {adminNavScreen === 'notifications' ? (
              <AdminCentralNotificationCentre
                notifications={adminNotifications}
                unreadCount={adminUnreadCount}
                settings={adminNotifSettings}
                pushPublicKey={adminPushPublicKey}
                pushSubscribersCount={adminPushSubCount}
                emailConfigured={adminEmailConfigured}
                customers={allPlansDirectory.map((p) => ({ name: p.name, mobile: p.mobile }))}
                onRefresh={() => fetchAdminNotifications(false)}
                onNavigateScreen={(screen, opts) => {
                  if (opts?.targetDate) setSelectedDate(opts.targetDate);
                  if (opts?.searchMobile && screen === 'customer-plans') {
                    setDirectorySearch(opts.searchMobile);
                  }
                  setAdminNavScreen(screen as any);
                }}
                onShowToast={showToast}
              />
            ) : adminNavScreen === 'support-tickets' ? (
              <AdminSupportTicketsDesk
                onShowToast={showToast}
                onCountsChange={({ unreadCount }) => setSupportUnreadCount(unreadCount)}
              />
            ) : adminNavScreen === 'partner-applications' ? (
              <AdminPartnerApplications
                onShowToast={showToast}
                onPendingCountChange={setPartnerPendingCount}
              />
            ) : (
              <AdminWebsiteSettings onShowToast={showToast} />
            )}
          </div>
        ) : adminNavScreen === 'kitchen-pos' ? (
          <AdminKitchenPosDesk selectedDate={selectedDate} onShowToast={showToast} />
        ) : (
          <>
            {/* UNIFIED DISPATCH METRIC BAR + QUICK ACTIONS */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden text-left">
              <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[11px] font-semibold">
                    {showClosedPlans ? 'Closed Archive' : 'Active Dispatch Queue'}
                  </span>
                  <span className="text-xs text-slate-500 hidden sm:inline tabular-nums">
                    {totalScheduledMealsCount} meals scheduled for {formattedDateDisplay}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setManualSubscriberSearch('');
                      setShowManualDeliveryModal(true);
                    }}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-xs px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    title="Manually add a delivery for an existing/ended subscriber or walk-in bulk order"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Manual Add Delivery</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-medium text-xs px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    title="Download Excel / CSV Dispatch Sheet for this date"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Export Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      setRefreshing(true);
                      await Promise.all([fetchLogs(), fetchMealPauses()]);
                    }}
                    disabled={refreshing}
                    className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-medium text-xs px-3 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    title="Refresh logs & meal pauses from server"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${refreshing ? 'animate-spin' : ''}`} />
                    <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-x divide-y sm:divide-y-0 divide-slate-200">
                <div className="px-4 py-3 flex flex-col justify-between min-w-0">
                  <span className="text-[11px] font-medium text-slate-500 truncate">
                    Scheduled
                  </span>
                  <div className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
                    {showClosedPlans ? closedPlansCount : activePlansCount}{' '}
                    <span className="text-xs text-slate-400 font-normal">({totalScheduledMealsCount}m)</span>
                  </div>
                </div>

                <div className="px-4 py-3 flex flex-col justify-between min-w-0">
                  <span className="text-[11px] font-medium text-slate-500 truncate">
                    Delivered
                  </span>
                  <div className="text-xl font-bold text-emerald-700 mt-0.5 flex items-baseline gap-1.5 tabular-nums">
                    <span>{deliveredCount}</span>
                    <span className="text-xs font-medium text-emerald-600">({deliveredPercent}%)</span>
                  </div>
                </div>

                <div className="px-4 py-3 flex flex-col justify-between min-w-0">
                  <span className="text-[11px] font-medium text-slate-500 truncate">
                    Out for Delivery
                  </span>
                  <div className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
                    {outForDeliveryCount}
                  </div>
                </div>

                <div className="px-4 py-3 flex flex-col justify-between min-w-0">
                  <span className="text-[11px] font-medium text-slate-500 truncate">
                    Pending Prep
                  </span>
                  <div className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
                    {pendingCount}
                  </div>
                </div>

                <div className="px-4 py-3 flex flex-col justify-between min-w-0">
                  <span className="text-[11px] font-medium text-slate-500 truncate">
                    Paused
                  </span>
                  <div className="text-xl font-bold text-amber-700 mt-0.5 tabular-nums">
                    {canceledCount}
                  </div>
                </div>

                <div className={`px-4 py-3 flex flex-col justify-between min-w-0 ${notReceivedCount > 0 ? 'bg-red-50/70' : ''}`}>
                  <span className={`text-[11px] font-medium truncate ${notReceivedCount > 0 ? 'text-red-700' : 'text-slate-500'}`}>
                    Issues
                  </span>
                  <div className={`text-xl font-bold mt-0.5 tabular-nums ${notReceivedCount > 0 ? 'text-red-700' : 'text-slate-900'}`}>
                    {notReceivedCount}
                  </div>
                </div>
              </div>
            </div>

            {/* CLEAN SAAS FILTER & SEARCH BAR */}
            <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
              <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between">

                {/* SEARCH INPUT */}
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search customer, mobile, plan, meal, or address..."
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium outline-none focus:border-emerald-600 focus:bg-white transition-colors text-slate-900"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* DATE PICKER & MEAL SESSION */}
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg p-1">
                    <button
                      type="button"
                      onClick={handlePrevDay}
                      title="Previous Day"
                      className="w-7 h-7 rounded-md hover:bg-white text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-1.5 px-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="text-xs font-medium text-slate-900 bg-transparent outline-none cursor-pointer"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleNextDay}
                      title="Next Day"
                      className="w-7 h-7 rounded-md hover:bg-white text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={handleToday}
                      className="text-[11px] font-semibold px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-800 transition-colors cursor-pointer"
                    >
                      Today
                    </button>
                  </div>

                  {/* Session buttons (Sunday automatically shows Lunch Only) */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {isSundayDate(selectedDate) && (
                      <span className="text-[10.5px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-md">
                        Sunday • Lunch Only
                      </span>
                    )}
                    <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200/80 text-xs font-medium">
                      {(isSundayDate(selectedDate)
                        ? (['All', 'Lunch'] as const)
                        : (['All', 'Breakfast', 'Lunch', 'Dinner'] as const)
                      ).map(session => (
                        <button
                          key={session}
                          onClick={() => setSelectedMealSession(session)}
                          className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${selectedMealSession === session
                            ? 'bg-white text-slate-900 font-semibold shadow-2xs ring-1 ring-slate-200/80'
                            : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                          {session}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* STATUS FILTER PILLS & ACTIVE/CLOSED TOGGLE */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pt-2.5 border-t border-slate-200/80 text-xs">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: 'All', label: `All (${targetQueueLogs.length})` },
                    { id: 'delivered', label: `Delivered (${deliveredCount})` },
                    { id: 'out_for_delivery', label: `Out (${outForDeliveryCount})` },
                    { id: 'pending', label: `Pending (${pendingCount})` },
                    { id: 'paused', label: `Paused (${canceledCount})` },
                    { id: 'not_received', label: `Issues (${notReceivedCount})` },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      onClick={() => setSelectedStatusFilter(pill.id as any)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium shrink-0 transition-colors cursor-pointer border ${selectedStatusFilter === pill.id
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold'
                        : 'bg-slate-50 border-slate-200/80 text-slate-600 hover:bg-slate-100'
                        }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                {/* ACTIVE DISPATCHES VS CLOSED PLANS TOGGLE */}
                <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200/80 shrink-0 self-start sm:self-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowClosedPlans(false);
                      setSelectedStatusFilter('All');
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${!showClosedPlans
                      ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    Active Queue ({activePlansCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowClosedPlans(true);
                      setSelectedStatusFilter('All');
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${showClosedPlans
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    Closed Plans ({closedPlansCount})
                  </button>
                </div>
              </div>
            </div>

            {/* DATE SCHEDULE NOTICE: SHOW PLANS MARKED CLOSED FOR TODAY OR STARTING TOMORROW */}
            {(selectedDateScheduleHighlights.closedTodayNames.length > 0 ||
              selectedDateScheduleHighlights.startingTomorrowNames.length > 0) && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/75 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-950">
                  <div className="space-y-1">
                    {selectedDateScheduleHighlights.closedTodayNames.length > 0 && (
                      <div>
                        <strong>Marked &ldquo;Closed Plan&rdquo; in Sheet for {formattedDateDisplay}:</strong>{' '}
                        <span>{selectedDateScheduleHighlights.closedTodayNames.join(', ')}</span>
                      </div>
                    )}
                    {selectedDateScheduleHighlights.startingTomorrowNames.length > 0 && (
                      <div>
                        <strong>Paid &amp; Starting Next Day ({formatDisplayDate(parseDateFlexible(selectedDateScheduleHighlights.tmrwIso))}):</strong>{' '}
                        <span>{selectedDateScheduleHighlights.startingTomorrowNames.join(', ')}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {selectedDateScheduleHighlights.closedTodayNames.length > 0 && !showClosedPlans && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowClosedPlans(true);
                          setSelectedStatusFilter('All');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-950 font-black text-[11px] hover:bg-amber-100 cursor-pointer"
                      >
                        View Closed ({selectedDateScheduleHighlights.closedTodayNames.length})
                      </button>
                    )}
                    {selectedDateScheduleHighlights.startingTomorrowNames.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(selectedDateScheduleHighlights.tmrwIso);
                          setShowClosedPlans(false);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] font-black text-[11px] hover:bg-[#CBEAD5] cursor-pointer"
                      >
                        Open {formatDisplayDate(parseDateFlexible(selectedDateScheduleHighlights.tmrwIso))} Dispatches →
                      </button>
                    )}
                  </div>
                </div>
              )}

            {/* BULK CUSTOMER CHECKBOX SELECTION & MEAL PAUSE BAR */}
            {!loading && groupedDispatchEntries.length > 0 && !showClosedPlans && (
              <div className="bg-[#FAF8F2] border border-[#E4D9C5] rounded-2xl p-3.5 sm:p-4 shadow-2xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 flex-wrap">
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAllBulkCustomers}
                        className="w-4 h-4 rounded accent-[#134E26] cursor-pointer"
                      />
                      <span className="text-xs font-black text-[#0B261A]">
                        Choose All Customers ({selectableBulkPlanKeys.length})
                      </span>
                    </label>

                    {activeSelectedBulkKeys.length > 0 && (
                      <div className="inline-flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[11px] font-black">
                          {activeSelectedBulkKeys.length} Selected
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBulkPlanKeys(new Set());
                            setBulkPauseOpen(false);
                          }}
                          className="text-[11px] font-bold text-zinc-500 hover:text-zinc-900 underline cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {activeSelectedBulkKeys.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBulkPlanKeys(new Set(selectableBulkPlanKeys));
                          setBulkPauseDate(selectedDate);
                          setBulkPauseOpen(true);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-xs font-black inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <PauseCircle className="w-3.5 h-3.5 text-amber-700" />
                        <span>Select All &amp; Bulk Pause</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setBulkPauseOpen((v) => !v)}
                        className="px-3.5 py-2 rounded-xl bg-[#0D2F22] hover:bg-[#164633] text-white text-xs font-black inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <PauseCircle className="w-3.5 h-3.5 text-[#D99B26]" />
                        <span>{bulkPauseOpen ? 'Hide Bulk Pause Options' : `Bulk Pause (${activeSelectedBulkKeys.length})`}</span>
                      </button>
                    )}
                  </div>
                </div>

                {(bulkPauseOpen || activeSelectedBulkKeys.length > 0) && (
                  <form
                    onSubmit={handleBulkPauseSubmit}
                    className="pt-3 border-t border-[#E4D9C5] grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                  >
                    <div className="md:col-span-3 space-y-1">
                      <label className="block text-[10px] font-black uppercase tracking-wider text-[#6E470A]">
                        Date of Meal Pause
                      </label>
                      <div className="flex items-center gap-2 bg-white border border-[#D8C79D] rounded-xl px-2.5 py-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#134E26] shrink-0" />
                        <input
                          type="date"
                          required
                          min={getTodayIstIso()}
                          value={bulkPauseDate}
                          onChange={(e) => {
                            const nextD = e.target.value;
                            setBulkPauseDate(nextD);
                            if (isSundayDate(nextD) && (bulkPauseMealScope === 'Breakfast' || bulkPauseMealScope === 'Dinner')) {
                              setBulkPauseMealScope('ALL');
                            }
                          }}
                          className="w-full text-xs font-bold text-zinc-900 bg-transparent outline-none cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="md:col-span-4 space-y-1">
                      <label className="block text-[10px] font-black uppercase tracking-wider text-[#6E470A]">
                        Pause Scope (One Meal or All)
                        {isSundayDate(bulkPauseDate) && (
                          <span className="ml-1.5 text-amber-800 normal-case font-bold">• Sunday: Lunch Only</span>
                        )}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {([
                          { id: 'ALL', label: 'All Meals' },
                          { id: 'Breakfast', label: 'Breakfast' },
                          { id: 'Lunch', label: 'Lunch' },
                          { id: 'Dinner', label: 'Dinner' },
                        ] as const).map((opt) => {
                          const disabledOpt = isSundayDate(bulkPauseDate) && opt.id !== 'ALL' && opt.id !== 'Lunch';
                          const active = bulkPauseMealScope === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={disabledOpt}
                              onClick={() => setBulkPauseMealScope(opt.id)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${active
                                ? 'bg-[#0D2F22] text-white border-[#0D2F22]'
                                : 'bg-white text-zinc-700 border-zinc-200 hover:border-[#82CAA0]'
                                }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <label className="block text-[10px] font-black uppercase tracking-wider text-[#6E470A]">
                        Pause Reason (Optional)
                      </label>
                      <input
                        type="text"
                        value={bulkPauseReason}
                        onChange={(e) => setBulkPauseReason(e.target.value)}
                        placeholder="e.g. Festival Holiday / Kitchen Off"
                        className="w-full bg-white border border-zinc-200 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-900 outline-none focus:border-[#0D2F22]"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <button
                        type="submit"
                        disabled={bulkPauseSubmitting || activeSelectedBulkKeys.length === 0}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-[#0B261A] font-black text-xs inline-flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                      >
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>
                          {bulkPauseSubmitting
                            ? 'Pausing...'
                            : `Pause (${activeSelectedBulkKeys.length})`}
                        </span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* ========================================================================= */}
            {/* 3. LOGS LIST (DESKTOP TABLE + MOBILE TOUCH CARDS)                         */}
            {/* ========================================================================= */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-1">
                <span className="text-xs font-black uppercase tracking-wider text-zinc-500">
                  Showing {new Set(filteredLogs.map(l => getLogPlanKey(l))).size} of {showClosedPlans ? closedPlansCount : activePlansCount} {showClosedPlans ? 'closed' : 'active'} delivery plans
                </span>
                <span className="text-xs text-zinc-500 font-bold flex items-center gap-1.5">
                  <span>Dispatch Date:</span>
                  <strong className="text-zinc-950 font-black bg-zinc-100 px-2.5 py-0.5 rounded-md border border-zinc-200">
                    {formattedDateDisplay}
                  </strong>
                </span>
              </div>

              {loading ? (
                <div className="bg-white/95 rounded-3xl p-12 text-center border border-zinc-200 space-y-3">
                  <RefreshCw className="w-8 h-8 text-[#1D6D36] animate-spin mx-auto" />
                  <p className="text-xs text-zinc-500 font-bold">Loading live customer delivery logs...</p>
                </div>
              ) : filteredLogs.length === 0 ? (
                <div className="bg-white/95 rounded-3xl p-12 text-center border border-zinc-200 space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto">
                    <FileText className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-black font-heading text-zinc-900">No Delivery Logs Found</h3>
                  <p className="text-xs text-zinc-500 font-medium">
                    No orders matched your active filters for {selectedDate}. Try clearing the search or switching filters.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {groupedDispatchEntries.map(([planKey, custLogs]) => {
                    const primary = custLogs[0];
                    const mealOrder: Record<string, number> = { Breakfast: 0, Lunch: 1, Dinner: 2 };
                    const sortedMeals = [...custLogs].sort(
                      (a, b) => (mealOrder[a.mealSession] ?? 9) - (mealOrder[b.mealSession] ?? 9)
                    );
                    const custDetails = customerDetailsMap.get(planKey);
                    const cleanMobForCheck = (primary.customerMobile || '').replace(/\D/g, '').slice(-10);
                    const canSelectForBulk =
                      !showClosedPlans && /^[6-9]\d{9}$/.test(cleanMobForCheck) && !custDetails?.isCancelled;
                    const isBulkChecked = selectedBulkPlanKeys.has(planKey);

                    return (
                      <div
                        key={planKey}
                        className={`bg-white rounded-2xl p-3.5 sm:p-4 shadow-2xs space-y-2.5 border transition-colors ${isBulkChecked ? 'border-amber-400 bg-amber-50/20' : 'border-[#EAE6DF]'
                          }`}
                      >
                        {/* CUSTOMER HEADER */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-zinc-100">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              {canSelectForBulk && (
                                <input
                                  type="checkbox"
                                  checked={isBulkChecked}
                                  onChange={() => toggleSingleBulkCustomer(planKey)}
                                  aria-label={`Select ${primary.customerName} for bulk meal pause`}
                                  className="w-4 h-4 rounded accent-[#134E26] cursor-pointer shrink-0"
                                />
                              )}
                              <span className="font-heading text-base sm:text-lg font-black text-zinc-950 tracking-tight">
                                {primary.customerName}
                              </span>
                              <span className="text-[10px] font-black uppercase bg-zinc-100 text-zinc-700 px-2 py-0.5 rounded-md border border-zinc-200">
                                {primary.planName} Plan
                              </span>
                              {primary.isManualEntry && (
                                <span className="text-[10px] font-black uppercase bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md border border-amber-300">
                                  {primary.manualRecipientType === 'external' ? 'Manual • External' : 'Manual • Subscriber'}
                                </span>
                              )}
                              {/* PAYMENT DISPLAY FROM GOOGLE SHEETS */}
                              {custDetails?.paymentAmount && (
                                <span className="text-[10px] font-black uppercase bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-md">
                                  Paid: ₹{custDetails.paymentAmount} ({custDetails.paymentStatus || 'PAID'})
                                </span>
                              )}
                              {/* ASSIGNED DELIVERY EXECUTIVE PILL & OVERRIDE */}
                              {!custDetails?.isCancelled && (() => {
                                const assigned = getCustomerAssignmentInfo(
                                  primary.customerName,
                                  primary.customerMobile,
                                  selectedDate
                                );
                                return (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAssignModalMeal('ALL');
                                      setAssignModalCustomer({
                                        customerKey: makeCustomerKey(primary.customerName, primary.customerMobile),
                                        name: primary.customerName,
                                        mobile: primary.customerMobile,
                                        area: primary.locality || custDetails?.locality || 'Coimbatore',
                                        address: primary.deliveryAddress,
                                        assignedExecutiveId: assigned?.executiveId || null,
                                        assignedExecutiveName: assigned?.executiveName || null,
                                      });
                                    }}
                                    className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-md border flex items-center gap-1 cursor-pointer transition-colors ${assigned
                                      ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200'
                                      : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                                      }`}
                                    title="Click to assign or override delivery executive for this customer/date"
                                  >
                                    <Truck className="w-3 h-3" />
                                    <span>
                                      {assigned
                                        ? `Exec: ${assigned.executiveName}${assigned.isOverride ? ' (Override)' : ''}`
                                        : 'Assign Exec'}
                                    </span>
                                  </button>
                                );
                              })()}
                              {/* CANCELLED, CLOSED OR UPCOMING PLAN BADGE */}
                              {custDetails?.isCancelled ? (
                                <span className="text-[10px] font-black uppercase bg-red-600 text-white border border-red-700 px-2.5 py-0.5 rounded-md">
                                  CANCELLED
                                </span>
                              ) : custDetails?.isClosed ? (
                                <span className="text-[10px] font-black uppercase bg-zinc-200 text-zinc-700 border border-zinc-300 px-2.5 py-0.5 rounded-md">
                                  ✓ Plan Closed ({custDetails.closeReasonTag || 'Completed'})
                                </span>
                              ) : custDetails?.isExtendedDelivery ? (
                                <span
                                  className="text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-md"
                                  title={`Original cycle ended ${custDetails.nominalEndDate}; extended +${custDetails.pauseExtensionDays} paused day(s) till ${custDetails.endDate}`}
                                >
                                  🔄 Extended (+{custDetails.pauseExtensionDays}d Paused • till {custDetails.endDate})
                                </span>
                              ) : null}
                              {custDetails?.isUpcoming && (
                                <span className="text-[10px] font-black uppercase bg-blue-100 text-blue-800 border border-blue-200 px-2.5 py-0.5 rounded-md">
                                  ⏱ Starts {custDetails.startDate}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-zinc-600 font-medium flex items-start gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0 mt-0.5" />
                              <span className="line-clamp-2">{primary.deliveryAddress}</span>
                            </p>
                          </div>

                          {/* QUICK CALL & WHATSAPP BUTTONS */}
                          <div className="flex items-center gap-1.5 bg-zinc-50 p-1 rounded-xl border border-zinc-200 shrink-0 self-start sm:self-center">
                            <a
                              href={`tel:+91${primary.customerMobile}`}
                              className="px-2.5 py-1.5 bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] rounded-lg text-xs font-bold hover:bg-[#CBEAD5] flex items-center gap-1 transition-all"
                              title="Call Customer"
                            >
                              <Phone className="w-3 h-3 text-orange-400" />
                              <span>+91 {primary.customerMobile}</span>
                            </a>
                            <a
                              href={`https://wa.me/91${primary.customerMobile}?text=${encodeURIComponent(
                                `Hi ${primary.customerName}, this is Stuvvy Kitchen regarding your ${primary.planName} meal delivery today.`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 bg-emerald-600 text-white rounded-lg text-xs hover:bg-emerald-700 transition-all"
                              title="Chat on WhatsApp"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </div>

                        {/* SEPARATE 3-MEAL STATUS ROWS (BREAKFAST, LUNCH, DINNER) */}
                        <div className="space-y-1.5">
                          {custDetails?.isCancelled ? (
                            <div className="bg-red-50/90 border border-red-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-red-900 font-bold">
                              <div className="flex items-center gap-2">
                                <Ban className="w-4 h-4 text-red-600 shrink-0" />
                                <span>{custDetails?.closeReason || 'Subscription status is CANCELLED. Kitchen dispatch permanently stopped.'}</span>
                              </div>
                              <span className="text-[10px] uppercase font-mono px-2.5 py-0.5 rounded-full bg-red-600 text-white shrink-0 self-start sm:self-center font-black">
                                CANCELLED
                              </span>
                            </div>
                          ) : custDetails?.isClosed ? (
                            <div className="bg-zinc-100/90 border border-zinc-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-600 font-bold">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>{custDetails?.closeReason || 'This plan is closed & fully delivered. No kitchen dispatch required.'}</span>
                              </div>
                              <span className="text-[10px] uppercase font-mono px-2.5 py-0.5 rounded-full bg-zinc-200 text-zinc-700 shrink-0 self-start sm:self-center font-black">
                                {custDetails?.closeReasonTag || 'Plan Closed'}
                              </span>
                            </div>
                          ) : custDetails?.isUpcoming ? (
                            <div className="bg-blue-50/90 border border-blue-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-blue-900 font-bold">
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                                <span>{custDetails?.upcomingReason || `Plan scheduled to start on ${custDetails?.startDate}. No delivery required for ${selectedDate}.`}</span>
                              </div>
                              <span className="text-[10px] uppercase font-mono px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 shrink-0 self-start sm:self-center font-black">
                                Upcoming Plan
                              </span>
                            </div>
                          ) : (
                            <>
                              {sortedMeals.map((log) => {
                                const isDelivered = log.status === 'delivered';
                                const isOutForDelivery = log.status === 'out_for_delivery';
                                const isPending = log.status === 'pending';
                                const isNotReceived = log.status === 'not_received';
                                const isPausedStatus = log.status === 'paused';

                                return (
                                  <div
                                    key={log.id}
                                    className={`rounded-xl border px-3 py-2 grid grid-cols-1 lg:grid-cols-12 lg:items-center gap-2 transition-all ${isNotReceived
                                      ? 'bg-red-50/70 border-red-200 text-red-950'
                                      : isDelivered
                                        ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
                                        : isPausedStatus
                                          ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                                          : 'bg-zinc-50/70 border-[#EAE6DF]'
                                      }`}
                                  >
                                    <div className="lg:col-span-2 flex items-center gap-1.5 flex-wrap">
                                      <span className="text-[11px] font-black uppercase tracking-wider text-zinc-900">
                                        {log.mealSession}
                                      </span>
                                      {(log.mealQuantity || 1) > 1 && (
                                        <span className="text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full">
                                          BULK ×{log.mealQuantity}
                                        </span>
                                      )}
                                      {log.isManualEntry && (
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            try {
                                              const res = await fetch('/api/admin/delivery-logs', {
                                                method: 'POST',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify({ action: 'delete_manual', id: log.id }),
                                              });
                                              const d = await res.json();
                                              if (d?.success) {
                                                setLogs((prev) => prev.filter((x) => x.id !== log.id));
                                                showToast(`Removed manual ${log.mealSession} entry`);
                                              }
                                            } catch {
                                              showToast('Failed to delete manual entry', true);
                                            }
                                          }}
                                          title="Delete manual dispatch entry"
                                          className="p-1 rounded-md text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>

                                    <div className="lg:col-span-4 space-y-0.5">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        {isDelivered && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setDeliveryTimePromptLog(log);
                                              setDeliveryTime24Input(
                                                formatDisplay12ToTime24(log.deliveredAt) ||
                                                getDefaultTime24ForMeal(log.mealSession)
                                              );
                                            }}
                                            title="Click to update or correct delivery time"
                                            className="text-[10px] font-black uppercase bg-emerald-100 hover:bg-emerald-200 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-300 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                                          >
                                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                            <span>Delivered ({log.deliveredAt || 'Confirmed'}) • Edit</span>
                                          </button>
                                        )}
                                        {isOutForDelivery && (
                                          <span className="text-[10px] font-black uppercase bg-[#EAF7EE] text-[#134E26] px-2 py-0.5 rounded-full border border-[#C9E7D2] inline-flex items-center gap-1 whitespace-nowrap">
                                            <Truck className="w-3 h-3 text-[#134E26]" />
                                            <span>Out for Delivery</span>
                                          </span>
                                        )}
                                        {isPending && (
                                          <span className="text-[10px] font-bold bg-white text-zinc-600 px-2 py-0.5 rounded-full border border-zinc-200 inline-flex items-center gap-1 whitespace-nowrap">
                                            <Clock className="w-3 h-3 text-zinc-500" />
                                            <span>Pending</span>
                                          </span>
                                        )}
                                        {isNotReceived && (
                                          <span className="text-[10px] font-black uppercase bg-red-100 text-red-800 px-2 py-0.5 rounded-full border border-red-300 inline-flex items-center gap-1 whitespace-nowrap">
                                            <AlertTriangle className="w-3 h-3 text-red-600" />
                                            <span>Not Delivered</span>
                                          </span>
                                        )}
                                        {isPausedStatus && (
                                          <span className="text-[10px] font-black uppercase bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full border border-amber-300 inline-flex items-center gap-1 whitespace-nowrap">
                                            <PauseCircle className="w-3 h-3 text-amber-700" />
                                            <span>Paused</span>
                                          </span>
                                        )}
                                      </div>

                                      {log.issueReason && isNotReceived && (
                                        <div className="text-[10px] text-red-700 font-semibold truncate" title={log.issueReason}>
                                          Reason: {log.issueReason}
                                        </div>
                                      )}
                                    </div>

                                    {/* PER-MEAL STATUS BUTTONS (MOBILE & DESKTOP FRIENDLY TAP TARGETS) */}
                                    <div className="lg:col-span-6 flex items-center lg:justify-end gap-1.5 flex-wrap">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (!isDelivered && shouldPromptForDeliveryTime(log.mealSession, selectedDate)) {
                                            setDeliveryTimePromptLog(log);
                                            setDeliveryTime24Input(getDefaultTime24ForMeal(log.mealSession));
                                            return;
                                          }
                                          handleUpdateStatus(log, 'delivered');
                                        }}
                                        title={isDelivered ? "Active (Click again to revert back to Pending)" : "Mark as Delivered"}
                                        className={`min-h-[34px] px-3 py-1.5 rounded-lg text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer shadow-2xs whitespace-nowrap ${isDelivered
                                          ? 'bg-emerald-600 text-white ring-1 ring-emerald-300'
                                          : 'bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                                          }`}
                                      >
                                        <Check className="w-3 h-3 stroke-[3] shrink-0" />
                                        <span>Delivered</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => handleUpdateStatus(log, 'out_for_delivery')}
                                        title={isOutForDelivery ? "Active (Click again to revert back to Pending)" : "Mark as Out for Delivery"}
                                        className={`min-h-[34px] px-3 py-1.5 rounded-lg text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer shadow-2xs whitespace-nowrap ${isOutForDelivery
                                          ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] ring-1 ring-[#B8E6C5]'
                                          : 'bg-white hover:bg-[#DCF1E3] text-[#134E26] border border-[#C9E7D2]'
                                          }`}
                                      >
                                        <Truck className="w-3 h-3 shrink-0" />
                                        <span>Out</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveIssueLog(log);
                                          setIssueReasonInput(log.issueReason || '');
                                        }}
                                        title="Report Delivery Issue"
                                        className={`min-h-[34px] px-3 py-1.5 rounded-lg text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer shadow-2xs whitespace-nowrap ${isNotReceived
                                          ? 'bg-red-600 text-white'
                                          : 'bg-white hover:bg-red-100 text-red-800 border border-red-200'
                                          }`}
                                      >
                                        <AlertTriangle className="w-3 h-3 shrink-0" />
                                        <span>Issue</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => handleUpdateStatus(log, 'paused', 'Meal paused by customer/admin')}
                                        title={isPausedStatus ? "Active (Click again to revert back to Pending)" : "Mark as Paused"}
                                        className={`min-h-[34px] px-3 py-1.5 rounded-lg text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer shadow-2xs whitespace-nowrap ${isPausedStatus
                                          ? 'bg-amber-600 text-white'
                                          : 'bg-white hover:bg-amber-100 text-amber-800 border border-amber-200'
                                          }`}
                                      >
                                        <PauseCircle className="w-3 h-3 shrink-0" />
                                        <span>Paused</span>
                                      </button>

                                      {/* ONE-CLICK REVERT / RESET BUTTON (IF MISTAKENLY CLICKED) */}
                                      {log.status !== 'pending' && (
                                        <button
                                          type="button"
                                          onClick={() => handleUpdateStatus(log, 'pending')}
                                          title="Mistakenly clicked? Click to reset back to Pending"
                                          className="min-h-[34px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border border-zinc-200 whitespace-nowrap"
                                        >
                                          <RotateCcw className="w-3 h-3 text-zinc-500" />
                                          <span>Reset</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* ========================================================================= */}
        {/* 4B. CROSSED-TIMELINE / EDIT DELIVERY TIME PROMPT MODAL                    */}
        {/* ========================================================================= */}
        {deliveryTimePromptLog && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-zinc-200 shadow-2xl space-y-4 text-left">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black font-heading text-zinc-950">
                      Confirm Actual Delivery Time
                    </h3>
                    <p className="text-xs text-zinc-500 font-medium">
                      <strong className="text-zinc-900">{deliveryTimePromptLog.customerName}</strong> • {deliveryTimePromptLog.mealSession}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeliveryTimePromptLog(null)}
                  className="w-8 h-8 rounded-full bg-zinc-100 text-zinc-600 hover:bg-zinc-200 flex items-center justify-center font-bold cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {shouldPromptForDeliveryTime(deliveryTimePromptLog.mealSession, selectedDate) && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
                  {deliveryTimePromptLog.mealSession} timeline crossed 2:00 PM IST. Please select the actual time this meal was delivered so Customer &amp; Executive logs stay accurate.
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-600">
                  Quick {deliveryTimePromptLog.mealSession} Presets
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {getMealTimePresets(deliveryTimePromptLog.mealSession).map((preset) => {
                    const p24 = formatDisplay12ToTime24(preset);
                    const isSelected = p24 === deliveryTime24Input;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => p24 && setDeliveryTime24Input(p24)}
                        className={`text-[11px] px-2.5 py-1.5 rounded-lg font-bold border cursor-pointer transition-colors ${isSelected
                          ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                          : 'bg-zinc-50 text-zinc-800 border-zinc-200 hover:bg-zinc-100'
                          }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      const nowDisplay = getCurrentIstTimeDisplay();
                      const now24 = formatDisplay12ToTime24(nowDisplay);
                      if (now24) setDeliveryTime24Input(now24);
                    }}
                    className="text-[11px] px-2.5 py-1.5 rounded-lg font-bold border bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100 cursor-pointer"
                  >
                    Now ({getCurrentIstTimeDisplay()})
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-600">
                  Or Pick Exact Time
                </label>
                <input
                  type="time"
                  value={deliveryTime24Input}
                  onChange={(e) => setDeliveryTime24Input(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-black text-zinc-950 outline-none focus:border-[#82CAA0]"
                />
                <div className="text-[11px] font-semibold text-emerald-700">
                  Will be saved as: <strong>{formatTime24ToDisplay12(deliveryTime24Input) || getCurrentIstTimeDisplay()}</strong>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeliveryTimePromptLog(null)}
                  className="flex-1 py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = deliveryTimePromptLog;
                    const formattedTime =
                      formatTime24ToDisplay12(deliveryTime24Input) || getCurrentIstTimeDisplay();
                    setDeliveryTimePromptLog(null);
                    handleUpdateStatus(target, 'delivered', undefined, formattedTime, true);
                  }}
                  className="flex-1 py-2.5 bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] rounded-xl font-black text-xs cursor-pointer shadow-md"
                >
                  Save Delivered Time
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 4. ISSUE / NOT RECEIVED MODAL                                             */}
        {/* ========================================================================= */}
        {activeIssueLog && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 sm:p-7 border border-zinc-200 shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black font-heading text-zinc-950">
                      Record Delivery Exception
                    </h3>
                    <p className="text-xs text-zinc-500 font-medium">
                      Order for <strong className="text-zinc-900">{activeIssueLog.customerName}</strong>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveIssueLog(null)}
                  className="w-8 h-8 rounded-full bg-zinc-100 text-zinc-600 hover:bg-zinc-200 flex items-center justify-center font-bold"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-zinc-600 font-medium">
                Specify why the meal was not received or any delivery obstacle encountered by the rider:
              </p>

              {/* Quick Reason Chips */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Customer unreachable by phone',
                  'Security denied entrance',
                  'Door locked / Nobody home',
                  'Wrong location / moved address',
                  'Customer requested pause on door'
                ].map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setIssueReasonInput(reason)}
                    className="text-[11px] px-2.5 py-1 bg-zinc-100 hover:bg-zinc-200 rounded-lg text-zinc-700 font-semibold cursor-pointer"
                  >
                    {reason}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                value={issueReasonInput}
                onChange={(e) => setIssueReasonInput(e.target.value)}
                placeholder="Enter exact details or action taken..."
                className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-red-500 resize-none text-zinc-950"
              />

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveIssueLog(null)}
                  className="flex-1 py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleUpdateStatus(activeIssueLog, 'not_received', issueReasonInput);
                    setActiveIssueLog(null);
                  }}
                  className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-black text-xs cursor-pointer shadow-md"
                >
                  Save as Not Received
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 5. VIEW PLAN DETAILS MODAL (REQUIREMENT 5)                                */}
        {/* ========================================================================= */}
        {/* 4B. MANUAL ADD DELIVERY MODAL (SUBSCRIBERS + BULK / EXTERNAL ORDERS)      */}
        {/* ========================================================================= */}
        {showManualDeliveryModal && (() => {
          const selectedSessions = (['Breakfast', 'Lunch', 'Dinner'] as const).filter(
            (m) => manualMealsSelected[m]
          );
          const totalBoxes = selectedSessions.reduce(
            (sum, m) => sum + Math.max(1, Number(manualMealQuantities[m]) || 1),
            0
          );
          const filteredSubs = allPlansDirectory.filter((s: any) => {
            if (!manualSubscriberSearch.trim()) return true;
            const q = manualSubscriberSearch.toLowerCase().trim();
            return (
              (s.name || '').toLowerCase().includes(q) ||
              (s.mobile || '').includes(q) ||
              (s.currentPlan?.name || '').toLowerCase().includes(q)
            );
          });
          const chosenSub = allPlansDirectory.find(
            (s: any) => s.customerKey === manualSelectedSubscriberKey
          );

          const submitManualEntry = async (e: React.FormEvent) => {
            e.preventDefault();
            if (selectedSessions.length === 0) {
              showToast('Please select at least one meal (Breakfast, Lunch, or Dinner)', true);
              return;
            }
            const targetName =
              manualRecipientType === 'subscriber'
                ? chosenSub?.name || ''
                : manualExtName.trim();
            const targetMobile =
              manualRecipientType === 'subscriber'
                ? (chosenSub?.mobile || '').replace(/\D/g, '').slice(-10)
                : manualExtMobile.replace(/\D/g, '').slice(-10);
            const targetAddress =
              manualRecipientType === 'subscriber'
                ? chosenSub?.address || 'Coimbatore'
                : manualExtAddress.trim() || 'Coimbatore';
            const targetLocality =
              manualRecipientType === 'subscriber'
                ? chosenSub?.locality || 'Coimbatore'
                : manualExtLocality.trim() || 'Coimbatore';

            if (!targetName) {
              showToast(
                manualRecipientType === 'subscriber'
                  ? 'Please choose a subscriber from the dropdown'
                  : 'Please enter the customer name',
                true
              );
              return;
            }
            if (manualRecipientType === 'external' && targetMobile && !/^[6-9]\d{9}$/.test(targetMobile)) {
              showToast('Enter a valid 10-digit Indian mobile number or leave blank', true);
              return;
            }

            setSavingManualDelivery(true);
            const nowSlug = Date.now().toString().slice(-6);
            const nameSlug = targetName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'guest';
            const uniquePlanKey = `MANUAL_${selectedDate}_${nameSlug}_${nowSlug}`;
            const istNow = getCurrentIstTimeDisplay();
            const totalAmt = Math.max(0, Number(manualAmount) || 0);
            const perMealAmt =
              totalAmt > 0 && selectedSessions.length > 0
                ? Math.round(totalAmt / selectedSessions.length)
                : 0;

            const updates = selectedSessions.map((session) => {
              const qty = Math.max(1, Number(manualMealQuantities[session]) || 1);
              return {
                id: `LOG-${selectedDate}-${nameSlug}-${targetMobile || '0000000000'}-${session.toLowerCase()}-manual-${nowSlug}`,
                planKey: uniquePlanKey,
                date: selectedDate,
                customerName: targetName,
                customerMobile: targetMobile || '0000000000',
                planName:
                  manualOrderKind === 'bulk' || qty > 1
                    ? `Manual Bulk (${qty} Meals)`
                    : manualRecipientType === 'subscriber'
                      ? 'Manual Extra Day'
                      : 'Manual Single Order',
                deliveryAddress: targetAddress,
                locality: targetLocality,
                mealSession: session,
                mealQuantity: qty,
                isManualEntry: true,
                manualRecipientType,
                ...(perMealAmt > 0 ? { manualOrderAmount: perMealAmt } : {}),
                status: manualStatus,
                ...(manualStatus === 'delivered' ? { deliveredAt: istNow } : {}),
                recipientNote:
                  manualNote.trim() ||
                  (qty > 1
                    ? `Bulk order (${qty} ${session} meals)`
                    : manualRecipientType === 'subscriber'
                      ? 'Manual extra-day subscriber delivery'
                      : 'Manual external delivery'),
                markedBy: 'admin',
              };
            });

            try {
              const res = await fetch('/api/admin/delivery-logs', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ updates }),
              });
              const data = await res.json();
              if (!data?.success) {
                showToast(data?.error || 'Could not save manual delivery', true);
              } else {
                setShowManualDeliveryModal(false);
                setManualExtName('');
                setManualExtMobile('');
                setManualExtAddress('');
                setManualExtLocality('');
                setManualAmount('');
                setManualNote('');
                await fetchLogs();
                showToast(
                  `Added manual delivery for ${targetName} (+${totalBoxes} meal${totalBoxes > 1 ? 's' : ''})`
                );
              }
            } catch {
              showToast('Network error saving manual delivery', true);
            } finally {
              setSavingManualDelivery(false);
            }
          };

          return (
            <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
              <div className="bg-white rounded-2xl max-w-xl w-full p-5 sm:p-6 border border-[#EAE6DF] shadow-2xl space-y-4 text-left max-h-[92vh] overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-wider text-[#0F4F2B]">
                      Dispatch Override • {formatDisplayDate(parseDateFlexible(selectedDate))}
                    </div>
                    <h3 className="text-lg font-black font-heading text-[#0B261A]">
                      Manual Add Delivery
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowManualDeliveryModal(false)}
                    className="w-8 h-8 rounded-full bg-zinc-100 text-zinc-600 hover:bg-zinc-200 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={submitManualEntry} className="space-y-4 text-xs">
                  {/* 1. RECIPIENT TYPE DROPDOWN */}
                  <div className="space-y-1.5">
                    <label className="block font-black text-[#0B261A]">
                      Delivered To
                    </label>
                    <select
                      value={manualRecipientType}
                      onChange={(e) => setManualRecipientType(e.target.value as 'subscriber' | 'external')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-bold text-[#0B261A] outline-none focus:border-[#82CAA0]"
                    >
                      <option value="subscriber">Subscribed Customer (Active or Ended Plan • 1–2 Extra Days)</option>
                      <option value="external">New Customer / Out of Subscriber (Single or Bulk Order)</option>
                    </select>
                  </div>

                  {/* 2A. IF SUBSCRIBER: SEARCH + FULL SUBSCRIBER DROPDOWN */}
                  {manualRecipientType === 'subscriber' ? (
                    <div className="p-3.5 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-2.5">
                      <label className="block font-black text-[#0B261A]">
                        Choose Subscriber ({filteredSubs.length} available)
                      </label>
                      <input
                        type="text"
                        value={manualSubscriberSearch}
                        onChange={(e) => setManualSubscriberSearch(e.target.value)}
                        placeholder="Search subscriber by name or phone..."
                        className="w-full px-3 py-2 rounded-xl border border-[#D4CEBF] bg-white font-semibold text-[#0B261A] outline-none"
                      />
                      <select
                        value={manualSelectedSubscriberKey}
                        onChange={(e) => setManualSelectedSubscriberKey(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-[#D4CEBF] bg-white font-bold text-[#0B261A] outline-none focus:border-[#82CAA0]"
                      >
                        <option value="">Select Subscriber Name</option>
                        {filteredSubs.map((sub: any) => (
                          <option key={sub.customerKey} value={sub.customerKey}>
                            {sub.name} (+91 {sub.mobile}) • {sub.currentPlan?.name} [{sub.currentPlan?.status}]
                          </option>
                        ))}
                      </select>
                      {chosenSub && (
                        <div className="text-[11px] font-semibold text-[#0F4F2B] bg-[#ECFDF5] border border-[#BBF7D0] px-3 py-2 rounded-xl">
                          Selected: <strong>{chosenSub.name}</strong> (+91 {chosenSub.mobile}) • {chosenSub.address}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* 2B. IF NEW / EXTERNAL CUSTOMER */
                    <div className="p-3.5 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-2.5">
                      <label className="block font-black text-[#0B261A]">
                        Customer Details
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={manualExtName}
                          onChange={(e) => setManualExtName(e.target.value)}
                          placeholder="Customer / Group Name *"
                          className="w-full px-3 py-2.5 rounded-xl border border-[#D4CEBF] bg-white font-bold text-[#0B261A] outline-none"
                        />
                        <input
                          type="tel"
                          value={manualExtMobile}
                          onChange={(e) => setManualExtMobile(e.target.value)}
                          placeholder="Mobile Number (10 digits)"
                          className="w-full px-3 py-2.5 rounded-xl border border-[#D4CEBF] bg-white font-bold text-[#0B261A] outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={manualExtAddress}
                          onChange={(e) => setManualExtAddress(e.target.value)}
                          placeholder="Delivery Address (optional)"
                          className="w-full px-3 py-2 rounded-xl border border-[#D4CEBF] bg-white font-medium text-[#0B261A] outline-none"
                        />
                        <input
                          type="text"
                          value={manualExtLocality}
                          onChange={(e) => setManualExtLocality(e.target.value)}
                          placeholder="Area / Locality (e.g. Peelamedu)"
                          className="w-full px-3 py-2 rounded-xl border border-[#D4CEBF] bg-white font-medium text-[#0B261A] outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* 3. SINGLE VS BULK ORDER & SEPARATE BF / LUNCH / DINNER QUANTITIES */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="font-black text-[#0B261A]">
                        Meals Delivered &amp; Quantities
                      </label>
                      <div className="inline-flex rounded-xl bg-[#FBF7EE] border border-[#D4CEBF] p-0.5 text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() => {
                            setManualOrderKind('single');
                            setManualMealQuantities({ Breakfast: 1, Lunch: 1, Dinner: 1 });
                          }}
                          className={`px-3 py-1 rounded-lg cursor-pointer ${manualOrderKind === 'single' ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]' : 'text-[#525B55]'
                            }`}
                        >
                          Single Delivery (1)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setManualOrderKind('bulk');
                            setManualMealQuantities((prev) => ({
                              Breakfast: prev.Breakfast < 2 ? 3 : prev.Breakfast,
                              Lunch: prev.Lunch < 2 ? 4 : prev.Lunch,
                              Dinner: prev.Dinner < 2 ? 3 : prev.Dinner,
                            }));
                          }}
                          className={`px-3 py-1 rounded-lg cursor-pointer ${manualOrderKind === 'bulk' ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]' : 'text-[#525B55]'
                            }`}
                        >
                          Bulk Order (3–5+ Meals)
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {(['Breakfast', 'Lunch', 'Dinner'] as const).map((meal) => {
                        const checked = manualMealsSelected[meal];
                        const qty = manualMealQuantities[meal];
                        return (
                          <div
                            key={meal}
                            className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${checked
                              ? 'bg-[#ECFDF5]/70 border-[#BBF7D0]'
                              : 'bg-zinc-50 border-[#EAE6DF]'
                              }`}
                          >
                            <label className="flex items-center gap-2.5 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setManualMealsSelected((prev) => ({ ...prev, [meal]: e.target.checked }))
                                }
                                className="w-4 h-4 accent-[#0F4F2B] cursor-pointer"
                              />
                              <span className="font-black text-[#0B261A]">{meal}</span>
                            </label>

                            {checked && (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[11px] font-bold text-[#525B55]">Qty:</span>
                                {[1, 3, 4, 5].map((preset) => (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() => {
                                      setManualMealQuantities((prev) => ({ ...prev, [meal]: preset }));
                                      if (preset > 1) setManualOrderKind('bulk');
                                    }}
                                    className={`px-2 py-1 rounded-lg text-[11px] font-black border cursor-pointer ${qty === preset
                                      ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                                      : 'bg-white text-[#0B261A] border-[#D4CEBF]'
                                      }`}
                                  >
                                    {preset}
                                  </button>
                                ))}
                                <input
                                  type="number"
                                  min={1}
                                  max={999}
                                  value={qty}
                                  onChange={(e) => {
                                    const val = Math.max(1, Number(e.target.value) || 1);
                                    setManualMealQuantities((prev) => ({ ...prev, [meal]: val }));
                                    if (val > 1) setManualOrderKind('bulk');
                                  }}
                                  className="w-16 px-2 py-1 rounded-lg border border-[#D4CEBF] bg-white font-mono font-black text-center text-[#0B261A]"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. STATUS, AMOUNT & NOTE */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block font-black text-[#525B55] mb-1">Delivery Status</label>
                      <select
                        value={manualStatus}
                        onChange={(e) => setManualStatus(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-bold text-[#0B261A]"
                      >
                        <option value="delivered">Delivered (Count Now)</option>
                        <option value="out_for_delivery">Out for Delivery</option>
                        <option value="pending">Pending</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-black text-[#525B55] mb-1">Total Amount ₹ (Opt)</label>
                      <input
                        type="number"
                        min={0}
                        value={manualAmount}
                        onChange={(e) => setManualAmount(e.target.value)}
                        placeholder="e.g. 600"
                        className="w-full px-3 py-2 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-bold text-[#0B261A]"
                      />
                    </div>
                    <div>
                      <label className="block font-black text-[#525B55] mb-1">Note (Optional)</label>
                      <input
                        type="text"
                        value={manualNote}
                        onChange={(e) => setManualNote(e.target.value)}
                        placeholder="Bulk / Extra 2 days"
                        className="w-full px-3 py-2 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-medium text-[#0B261A]"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] flex items-center justify-between text-xs font-bold text-[#0B261A]">
                    <span>Total Meal Count Added to Home Dashboard &amp; Dispatches:</span>
                    <span className="font-mono font-black text-sm text-[#0F4F2B]">
                      +{totalBoxes} Meal{totalBoxes !== 1 ? 's' : ''}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
                    <button
                      type="button"
                      onClick={() => setShowManualDeliveryModal(false)}
                      className="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingManualDelivery || selectedSessions.length === 0}
                      className="px-5 py-2.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] disabled:opacity-50 text-[#144D2E] font-black cursor-pointer shadow-sm"
                    >
                      {savingManualDelivery ? 'Saving...' : 'Submit Manual Delivery'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
        })()}

        {/* ========================================================================= */}
        {/* 5. VIEW PLAN DETAILS MODAL (REQUIREMENT 5)                                */}
        {/* ========================================================================= */}
        {activePlanDetailsModalCustomer && (() => {
          const item = activePlanDetailsModalCustomer;
          const cleanMob = item.mobile.replace(/\D/g, '').slice(-10);
          const pState = customerPauseStates[cleanMob];
          const totalPausedDays = pState?.totalPausedDays || 0;
          const revisedEndDate = pState?.currentEndDate || item.currentPlan.endDate;
          const duration = item.currentPlan.durationDays || getPlanDurationDays(item.currentPlan.name);

          return (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
              <div className="bg-white rounded-2xl max-w-2xl w-full p-6 sm:p-8 border border-zinc-200 shadow-2xl space-y-6 text-left max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-[#EAF7EE] text-[#134E26] flex items-center justify-center font-bold">
                      <Package className="w-6 h-6 text-[#134E26]" />
                    </div>
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-wider text-[#134E26]">
                        Customer Plan Dossier
                      </div>
                      <h3 className="text-xl font-black font-heading text-zinc-950">
                        {item.name}
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePlanDetailsModalCustomer(null)}
                    className="w-8 h-8 rounded-full bg-zinc-100 text-zinc-600 hover:bg-zinc-200 flex items-center justify-center font-bold cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* 1. SUBSCRIPTION INFORMATION */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#102A18] border-b border-[#C9E7D2] pb-1.5">
                    <Package className="w-4 h-4 text-[#134E26]" />
                    <span>Subscription Information</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                      <span className="text-[10px] text-zinc-400 block font-bold uppercase">Customer ID</span>
                      <span className="font-mono font-black text-zinc-900">STUVVY-{cleanMob.slice(-4)}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                      <span className="text-[10px] text-zinc-400 block font-bold uppercase">Contact Number</span>
                      <span className="font-mono font-bold text-zinc-900">+91 {item.mobile}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#EAF7EE] border border-[#C9E7D2]">
                      <span className="text-[10px] text-[#1A5D30] block font-bold uppercase">Plan Type</span>
                      <span className="font-black text-[#102A18]">{item.currentPlan.name}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                      <span className="text-[10px] text-zinc-400 block font-bold uppercase">Purchase Date</span>
                      <span className="font-bold text-zinc-900">
                        {item.currentPlan.purchaseDate ? formatDisplayDate(parseDateFlexible(item.currentPlan.purchaseDate)) : 'Payment Verified'}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                      <span className="text-[10px] text-zinc-400 block font-bold uppercase">Delivery Start Date</span>
                      <span className="font-bold text-zinc-900">{formatDisplayDate(parseDateFlexible(item.currentPlan.startDate))}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                      <span className="text-[10px] text-zinc-400 block font-bold uppercase">Original End Date</span>
                      <span className="font-bold text-zinc-900">{formatDisplayDate(parseDateFlexible(item.currentPlan.endDate))}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                      <span className="text-[10px] text-emerald-800 block font-bold uppercase">Current End Date</span>
                      <span className="font-black text-emerald-950 flex items-center gap-1">
                        {formatDisplayDate(parseDateFlexible(revisedEndDate))}
                        {totalPausedDays > 0 && (
                          <span className="text-[9px] bg-emerald-200 text-emerald-950 px-1 py-0.2 rounded font-mono font-bold">
                            +{totalPausedDays}d
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                      <span className="text-[10px] text-emerald-800 block font-bold uppercase">Total Paid Amount</span>
                      <span className="font-black text-emerald-950">
                        {item.currentPlan.paymentAmount
                          ? `${item.currentPlan.paymentAmount.includes('₹') ? item.currentPlan.paymentAmount : `₹${item.currentPlan.paymentAmount}`} (${item.currentPlan.paymentStatus || 'PAID'})`
                          : `Not Paid Yet (${item.currentPlan.paymentStatus || 'PENDING'})`}
                      </span>
                      {(item.currentPlan.hasInsulatedLunchBox || (item.currentPlan.lunchBoxDeposit || 0) > 0) && (
                        <span className="text-[10px] font-bold text-emerald-800 block mt-0.5">
                          Includes Insulated Box Deposit: ₹{item.currentPlan.lunchBoxDeposit || 699}
                        </span>
                      )}
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                      <span className="text-[10px] text-zinc-400 block font-bold uppercase">Subscription Status</span>
                      <span className={`font-black ${item.isCancelled ? 'text-red-700 uppercase' : 'text-zinc-900 capitalize'}`}>
                        {item.isCancelled ? 'CANCELLED' : totalPausedDays > 0 ? 'Active (Paused Extended)' : item.currentPlan.status || 'Active & Running'}
                      </span>
                    </div>
                    {(item.email || item.referralSource) && (
                      <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 col-span-2 sm:col-span-3 flex flex-wrap gap-4">
                        {item.email && (
                          <div>
                            <span className="text-[10px] text-zinc-400 block font-bold uppercase">Email Address</span>
                            <span className="font-bold text-zinc-900">{item.email}</span>
                          </div>
                        )}
                        {item.referralSource && (
                          <div>
                            <span className="text-[10px] text-zinc-400 block font-bold uppercase">Acquisition / Referral</span>
                            <span className="font-bold text-zinc-900">{item.referralSource}</span>
                          </div>
                        )}
                      </div>
                    )}
                    {!item.isCancelled && (
                      <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 col-span-2 sm:col-span-3 flex items-center justify-between gap-2 flex-wrap">
                        <div>
                          <span className="text-[10px] text-emerald-800 block font-bold uppercase">
                            Assigned Delivery Executive
                          </span>
                          <span className="font-black text-emerald-950">
                            {getCustomerAssignmentInfo(item.name, item.mobile)?.executiveName || 'Not Assigned Yet'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const assigned = getCustomerAssignmentInfo(item.name, item.mobile);
                            setActivePlanDetailsModalCustomer(null);
                            setAssignModalMeal('ALL');
                            setAssignModalCustomer({
                              customerKey: makeCustomerKey(item.name, item.mobile),
                              name: item.name,
                              mobile: item.mobile,
                              area: item.locality || 'Coimbatore',
                              address: item.address,
                              assignedExecutiveId: assigned?.executiveId || null,
                              assignedExecutiveName: assigned?.executiveName || null,
                            });
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer flex items-center gap-1"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Assign Delivery Executive</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. MEAL PAUSE INFORMATION */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#102A18] border-b border-[#C9E7D2] pb-1.5">
                    <PauseCircle className="w-4 h-4 text-[#134E26]" />
                    <span>Meal Pause Information</span>
                  </div>
                  <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-3 text-xs">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <span className="text-[10px] font-bold text-zinc-400 uppercase block">Total Paused Days</span>
                        <span className="text-base font-black text-[#102A18] font-mono">
                          {totalPausedDays} Days Paused
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-zinc-400 uppercase block">Current Pause Status</span>
                        <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${totalPausedDays > 0 ? 'bg-[#EAF7EE] text-[#134E26]' : 'bg-zinc-200 text-zinc-700'
                          }`}>
                          {totalPausedDays > 0 ? 'Pauses Active' : 'No Pauses Active'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block mb-1">
                        All Paused Dates Detail
                      </span>
                      {!pState?.pausedDatesDetails || pState.pausedDatesDetails.length === 0 ? (
                        <p className="text-zinc-500 italic text-[11px]">No paused dates recorded for this subscriber.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {pState.pausedDatesDetails.map((detail: any, dIdx: number) => {
                            const dMeals = getPausedMealsForDate(pState, detail.date, item.currentPlan.requestedMeals);
                            const activeLeft = getActiveMealsForDate(pState, detail.date, item.currentPlan.requestedMeals);
                            return (
                              <div
                                key={dIdx}
                                className="p-2.5 rounded-xl bg-white border border-zinc-200 flex items-center justify-between gap-2 text-xs flex-wrap"
                              >
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono font-black text-[#134E26]">
                                    {formatDisplayDate(parseDateFlexible(detail.date))}
                                  </span>
                                  <span className="text-[10px] font-black bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 rounded">
                                    Paused: {formatPausedMealsSummary(dMeals, detail.date, item.currentPlan.requestedMeals)}
                                  </span>
                                  {activeLeft.length > 0 && (
                                    <span className="text-[10px] font-bold text-emerald-700">
                                      Active: {activeLeft.join(', ')}
                                    </span>
                                  )}
                                  <span className="text-zinc-500 text-[11px]">({detail.reason || 'Personal Leave'})</span>
                                </div>
                                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded ${detail.performedBy === 'admin' ? 'bg-amber-100 text-amber-900' : 'bg-blue-100 text-blue-900'
                                  }`}>
                                  Initiated by: {detail.performedBy === 'admin' ? 'Stuvvy Admin' : 'Customer'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. SUBSCRIPTION EXTENSION INFORMATION */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#102A18] border-b border-[#C9E7D2] pb-1.5">
                    <CalendarRange className="w-4 h-4 text-[#134E26]" />
                    <span>Subscription Extension Information</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                      <span className="text-[10px] text-zinc-400 block font-bold uppercase">Original Duration</span>
                      <span className="font-black text-zinc-900">{duration} Days</span>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                      <span className="text-[10px] text-emerald-800 block font-bold uppercase">Total Extended Days</span>
                      <span className="font-black text-emerald-950">+{totalPausedDays} Days Added</span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                      <span className="text-[10px] text-zinc-400 block font-bold uppercase">Current Validity</span>
                      <span className="font-bold text-zinc-900 font-mono text-[11px]">
                        {item.currentPlan.startDate} ➔ {revisedEndDate}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#EAF7EE] border border-[#C9E7D2]">
                      <span className="text-[10px] text-[#1A5D30] block font-bold uppercase">Meal Entitlement</span>
                      <span className="font-black text-[#102A18]">{duration} Meals Guaranteed</span>
                    </div>
                  </div>
                </div>

                {/* 4. PAYMENT HISTORY & PAST PLANS */}
                {Array.isArray(item.previousPlans) && item.previousPlans.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#102A18] border-b border-[#C9E7D2] pb-1.5">
                      <FileText className="w-4 h-4 text-[#134E26]" />
                      <span>4. Past Plans &amp; Payment History ({item.previousPlans.length})</span>
                    </div>
                    <div className="space-y-2">
                      {item.previousPlans.map((prev: any, pIdx: number) => (
                        <div
                          key={pIdx}
                          className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-2 text-xs flex-wrap"
                        >
                          <div className="space-y-0.5">
                            <div className="font-black text-zinc-950">{prev.name}</div>
                            <div className="text-[11px] text-zinc-600">
                              {prev.startDate ? formatDisplayDate(parseDateFlexible(prev.startDate)) : '-'}
                              {prev.endDate ? ` ➔ ${prev.endDate}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-800 border border-emerald-200">
                              {prev.paymentAmount
                                ? `₹${String(prev.paymentAmount).replace(/[^\d]/g, '')} (${prev.paymentStatus || 'PAID'})`
                                : prev.paymentStatus || 'Recorded'}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-zinc-200 text-zinc-800">
                              {prev.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Actions Footer */}
                <div className="pt-4 border-t border-zinc-100 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    {!item.isCancelled ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const custToPause = {
                              name: item.name,
                              mobile: item.mobile,
                              planName: item.currentPlan.name,
                              startDate: item.currentPlan.startDate,
                              endDate: item.currentPlan.endDate,
                              durationDays: duration,
                              requestedMeals: item.currentPlan.requestedMeals,
                            };
                            setActivePlanDetailsModalCustomer(null);
                            setActivePauseCustomer(custToPause);
                            setShowAdminPauseModal(true);
                          }}
                          className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-xs px-4 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                        >
                          <PauseCircle className="w-4 h-4 text-[#B8E6C5]" />
                          <span>Manage Meal Pauses</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const assigned = getCustomerAssignmentInfo(item.name, item.mobile);
                            const custToTransfer = {
                              name: item.name,
                              mobile: item.mobile,
                              planName: item.currentPlan.name,
                              startDate: item.currentPlan.startDate,
                              endDate: item.currentPlan.endDate,
                              address: item.address,
                              locality: item.locality,
                              requestedMeals: item.currentPlan.requestedMeals,
                              assignedExecName: assigned?.executiveName || null,
                            };
                            setActivePlanDetailsModalCustomer(null);
                            setActiveTransferCustomer(custToTransfer);
                            setShowAdminTransferModal(true);
                          }}
                          className="bg-[#EFF6FF] hover:bg-blue-100 text-[#1D4ED8] border border-[#BFDBFE] font-black text-xs px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <ArrowLeftRight className="w-4 h-4" />
                          <span>Transfer Subscription</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const priorDepRec = issuedReceiptsList.find(
                              (r) =>
                                r.customerMobile === item.mobile &&
                                Number(r.lunchBoxDeposit || 0) > 0 &&
                                Number(r.refundedAmount || 0) === 0
                            );
                            const custToCancel = {
                              name: item.name,
                              mobile: item.mobile,
                              planName: item.currentPlan.name,
                              startDate: item.currentPlan.startDate,
                              endDate: item.currentPlan.endDate,
                              paidAmount: item.currentPlan.paymentAmount,
                              hasInsulatedLunchBox: item.currentPlan.hasInsulatedLunchBox,
                              lunchBoxDeposit: item.currentPlan.lunchBoxDeposit,
                              carriedForwardDeposit: priorDepRec?.lunchBoxDeposit,
                              priorDepositPaidDate: priorDepRec?.receiptDateDisplay,
                              priorDepositReceiptId: priorDepRec?.receiptId,
                            };
                            setActivePlanDetailsModalCustomer(null);
                            setActiveCancelCustomer(custToCancel);
                            setShowAdminCancelModal(true);
                          }}
                          className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-black text-xs px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Ban className="w-4 h-4 text-red-600" />
                          <span>Cancel Subscription</span>
                        </button>
                      </>
                    ) : (
                      <span className="px-4 py-2 rounded-xl text-xs font-black uppercase bg-red-600 text-white border border-red-700 inline-flex items-center gap-1.5">
                        <Ban className="w-4 h-4" />
                        <span>CANCELLED</span>
                      </span>
                    )}

                    {(() => {
                      const totalAmt = Number(String(item.currentPlan.paymentAmount || '0').replace(/[^0-9.]/g, '') || 0);
                      const sentMatch = findMatchingSentReceiptForCustomer({
                        mobile: item.mobile,
                        customerName: item.name,
                        planName: item.currentPlan.name,
                        startDate: item.currentPlan.startDate,
                        totalPaid: totalAmt,
                        issuedReceipts: issuedReceiptsList,
                      }).matchedReceipt;
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            const split = splitReceiptPlanAndBoxDeposit({
                              planName: item.currentPlan.name,
                              requestedMeals: item.currentPlan.requestedMeals,
                              totalPaid: totalAmt,
                              hasInsulatedLunchBox: item.currentPlan.hasInsulatedLunchBox,
                              lunchBoxDeposit: item.currentPlan.lunchBoxDeposit,
                            });
                            setReceiptModalDraft({
                              customerName: item.name,
                              customerMobile: item.mobile,
                              customerEmail: item.email,
                              customerAddress: item.address,
                              planName: item.currentPlan.name,
                              requestedMeals: item.currentPlan.requestedMeals,
                              startDate: item.currentPlan.startDate,
                              endDate: revisedEndDate,
                              planAmount: split.planAmount,
                              lunchBoxDeposit: split.lunchBoxDeposit,
                              subscriptionStatus: item.isCancelled
                                ? 'cancelled'
                                : item.currentPlan.status === 'Closed'
                                  ? 'closed'
                                  : 'active',
                              refundedAmount: item.isCancelled
                                ? Math.max(0, Math.round(Number(item.cancellationRecord?.refundableAmount || 0)))
                                : 0,
                              transferredFromName: item.transferredFromName,
                              transferredFromMobile: item.transferredFromMobile,
                              transferredAt: item.transferredAt,
                            });
                            setShowReceiptModal(true);
                          }}
                          className={`border font-black text-xs px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${sentMatch
                            ? 'bg-[#DCF2E3] hover:bg-[#CBEAD5] text-[#144D2E] border-[#82CAA0]'
                            : 'bg-[#FAF8F2] hover:bg-[#F2E9D5] text-[#0B261A] border-[#D8C79D]'
                            }`}
                        >
                          <FileText className="w-4 h-4 text-[#144D2E]" />
                          <span>{sentMatch ? `Receipt Sent (${sentMatch.receiptId})` : 'Payment Receipt'}</span>
                        </button>
                      );
                    })()}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const st = String(item.currentPlan?.status || '').toLowerCase();
                        const pSt = String(item.currentPlan?.paymentStatus || '').toUpperCase();
                        setEditSubDraft({
                          name: item.name,
                          mobile: item.mobile,
                          email: item.email,
                          dob: item.dob,
                          locality: item.locality,
                          address: item.addresses?.[0] || item.address,
                          secondaryAddress: item.addresses?.[1] || '',
                          sameLocationForAllMeals: item.sameLocationForAllMeals,
                          mealDeliveryLocations: item.mealDeliveryLocations,
                          planName: item.currentPlan?.name || 'Monthly Plan',
                          requestedMeals: item.currentPlan?.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
                          startDate: item.currentPlan?.startDate,
                          paymentAmount: item.currentPlan?.paymentAmount,
                          paymentState: pSt.includes('PAID')
                            ? 'payment_verified'
                            : pSt.includes('FAIL')
                            ? 'payment_failed'
                            : 'payment_pending',
                          subscriptionState: item.isCancelled
                            ? 'cancelled'
                            : st.includes('closed')
                            ? 'expired'
                            : 'active',
                          hasInsulatedLunchBox: item.currentPlan?.hasInsulatedLunchBox,
                          lunchBoxDeposit: item.currentPlan?.lunchBoxDeposit,
                        });
                        setActivePlanDetailsModalCustomer(null);
                      }}
                      className="bg-[#144D2E] hover:bg-[#0B261A] text-white font-black text-xs px-4 py-2.5 rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <span>Edit / Change Plan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePlanDetailsModalCustomer(null)}
                      className="bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
                    >
                      Close Dossier
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ========================================================================= */}
        {/* 6. ADMIN MEAL PAUSE MODAL                                                 */}
        {/* ========================================================================= */}
        {showAdminPauseModal && activePauseCustomer && (
          <MealPauseModal
            isOpen={showAdminPauseModal}
            onClose={() => {
              setShowAdminPauseModal(false);
              setActivePauseCustomer(null);
            }}
            customer={activePauseCustomer}
            mode="admin"
            adminName="Stuvvy Kitchen Admin"
            pauseState={customerPauseStates[activePauseCustomer.mobile.replace(/\D/g, '').slice(-10)] || null}
            onSuccess={(updatedState, msg) => {
              const cleanMob = activePauseCustomer.mobile.replace(/\D/g, '').slice(-10);
              setCustomerPauseStates(prev => ({
                ...prev,
                [cleanMob]: updatedState
              }));
              showToast(msg);
              setShowAdminPauseModal(false);
              fetchMealPauses();
              fetchLogs();
            }}
          />
        )}

        {/* ========================================================================= */}
        {/* 7. ADMIN SUBSCRIPTION CANCELLATION MODAL (5-DAY NON-REFUNDABLE CHECK)     */}
        {/* ========================================================================= */}
        {showAdminCancelModal && activeCancelCustomer && (
          <CancelSubscriptionModal
            isOpen={showAdminCancelModal}
            onClose={() => {
              setShowAdminCancelModal(false);
              setActiveCancelCustomer(null);
            }}
            customer={activeCancelCustomer}
            mode="admin"
            adminName="Stuvvy Kitchen Admin"
            onSwitchToTransfer={() => {
              const target = allPlansDirectory.find(
                (p: any) =>
                  p.mobile === activeCancelCustomer.mobile.replace(/\D/g, '').slice(-10) &&
                  areCustomerNamesMatching(p.name, activeCancelCustomer.name)
              );
              const assigned = getCustomerAssignmentInfo(activeCancelCustomer.name, activeCancelCustomer.mobile);
              setShowAdminCancelModal(false);
              setActiveCancelCustomer(null);
              setActiveTransferCustomer({
                name: target?.name || activeCancelCustomer.name,
                mobile: target?.mobile || activeCancelCustomer.mobile,
                planName: target?.currentPlan?.name || activeCancelCustomer.planName,
                startDate: target?.currentPlan?.startDate || activeCancelCustomer.startDate,
                endDate: target?.currentPlan?.endDate || activeCancelCustomer.endDate,
                address: target?.address || '',
                locality: target?.locality || '',
                requestedMeals: target?.currentPlan?.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
                assignedExecName: assigned?.executiveName || null,
              });
              setShowAdminTransferModal(true);
            }}
            onSuccess={(record, msg) => {
              setCancellationRecords((prev) => ({
                ...prev,
                [record.customerKey]: record,
              }));
              showToast(msg);
              setShowAdminCancelModal(false);
              setActiveCancelCustomer(null);
              fetchCancellations();
              fetchLogs();
            }}
          />
        )}

        {/* ========================================================================= */}
        {/* 8. ADMIN TRANSFER SUBSCRIPTION MODAL                                      */}
        {/* ========================================================================= */}
        <TransferSubscriptionModal
          isOpen={showAdminTransferModal}
          mode="admin"
          onClose={() => {
            setShowAdminTransferModal(false);
            setActiveTransferCustomer(null);
          }}
          customer={activeTransferCustomer}
          onSuccess={async (_record, msg) => {
            showToast(msg);
            setShowAdminTransferModal(false);
            setActiveTransferCustomer(null);
            await Promise.all([fetchLogs(), fetchMealPauses(), fetchExecutivesData()]);
          }}
        />

        {/* ========================================================================= */}
        {/* 9. ASSIGN DELIVERY EXECUTIVE MODAL                                        */}
        {/* ========================================================================= */}
        <AssignExecutiveModal
          isOpen={!!assignModalCustomer}
          onClose={() => setAssignModalCustomer(null)}
          customer={assignModalCustomer}
          executives={executivesList}
          defaultDate={selectedDate}
          defaultMealSession={assignModalMeal}
          onAssignSuccess={async (msg) => {
            showToast(msg);
            await fetchExecutivesData();
          }}
        />

        {/* ========================================================================= */}
        {/* 10. ADMIN PAYMENT RECEIPT GENERATOR & EMAIL / WHATSAPP DISPATCH MODAL     */}
        {/* ========================================================================= */}
        <AdminPaymentReceiptModal
          isOpen={showReceiptModal}
          initialDraft={receiptModalDraft}
          customerOptions={receiptCustomerOptions}
          onClose={() => {
            setShowReceiptModal(false);
            setReceiptModalDraft(null);
          }}
          onShowToast={showToast}
        />

        <AdminEditSubscriptionModal
          isOpen={Boolean(editSubDraft)}
          draft={editSubDraft}
          onClose={() => setEditSubDraft(null)}
          onSaved={async () => {
            await fetchLogs();
          }}
          onShowToast={showToast}
        />

      </StuvvySidebarShell>
    </div>
  );
};

