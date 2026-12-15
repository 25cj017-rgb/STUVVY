'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck, CheckCircle2, AlertTriangle, Clock, Truck,
  Search, Calendar, Filter, Phone, MessageSquare, RefreshCw,
  MapPin, User, ChevronRight, ChevronLeft, Lock, Key, ArrowLeft, Plus,
  FileText, Sparkles, X, Check, FileSpreadsheet, Ban, RotateCcw,
  BookOpen, ArrowRight, TrendingUp, Layers, Package, Eye,
  PauseCircle, PlayCircle, History, Info, CalendarRange, Timer, UserCheck, Users,
  LayoutDashboard, LogOut, Globe
} from 'lucide-react';
import { DeliveryLogItem } from '../app/api/admin/delivery-logs/route';
import { parseDateFlexible, getPlanDurationDays, formatDisplayDate } from '../utils/subscriptionUtils';
import { MealPauseModal } from './MealPauseModal';
import { CancelSubscriptionModal } from './CancelSubscriptionModal';
import { AdminAttendanceTracker } from './AdminAttendanceTracker';
import { AdminOverviewDashboard } from './AdminOverviewDashboard';
import { AdminWebsiteSettings } from './AdminWebsiteSettings';
import { AdminLoyaltyManager } from './AdminLoyaltyManager';
import { StuvvySidebarShell, SidebarNavItem } from './StuvvySidebarShell';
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
import { makeCustomerKey, areCustomerNamesMatching } from '../utils/customerMatching';
import { isCancelledOrderStatus } from '../utils/cancellationUtils';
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
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  });
  const [selectedMealSession, setSelectedMealSession] = useState<'All' | 'Breakfast' | 'Lunch' | 'Dinner'>('All');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'All' | 'delivered' | 'out_for_delivery' | 'pending' | 'not_received' | 'paused'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showClosedPlans, setShowClosedPlans] = useState<boolean>(false);
  const [adminNavScreen, setAdminNavScreen] = useState<'overview' | 'dispatches' | 'customer-plans' | 'meal-pauses' | 'delivery-management' | 'attendance' | 'loyalty' | 'website-profile'>('overview');
  const [directorySearch, setDirectorySearch] = useState('');
  const [rawSubmissions, setRawSubmissions] = useState<any[]>([]);
  const [attendanceBadge, setAttendanceBadge] = useState<{ presentToday: number; totalExecutives: number } | null>(null);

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
  const [activePlanDetailsModalCustomer, setActivePlanDetailsModalCustomer] = useState<any | null>(null);
  const [pauseSearchQuery, setPauseSearchQuery] = useState('');
  const [auditFilterPerformedBy, setAuditFilterPerformedBy] = useState<'all' | 'customer' | 'admin'>('all');

  // Two-way Subscription Cancellation state (Admin + Customer + Google Sheet)
  const [cancellationRecords, setCancellationRecords] = useState<Record<string, SubscriptionCancellationRecord>>({});
  const [globalCancelEvents, setGlobalCancelEvents] = useState<CancellationAuditEvent[]>([]);
  const [activeCancelCustomer, setActiveCancelCustomer] = useState<any | null>(null);
  const [showAdminCancelModal, setShowAdminCancelModal] = useState(false);
  const [mergedPlanFilter, setMergedPlanFilter] = useState<'all' | 'active' | 'paused' | 'cancelled'>('all');
  const [auditActivityKind, setAuditActivityKind] = useState<'all' | 'pauses' | 'cancellations'>('all');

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

  const filteredAuditEvents = useMemo(() => {
    return globalPauseEvents.filter((e) => {
      if (auditFilterPerformedBy === 'all') return true;
      return e.performedBy === auditFilterPerformedBy;
    });
  }, [globalPauseEvents, auditFilterPerformedBy]);

  // Issue modal state
  const [activeIssueLog, setActiveIssueLog] = useState<DeliveryLogItem | null>(null);
  const [issueReasonInput, setIssueReasonInput] = useState('');

  // Success toast
  const [toastMessage, setToastMessage] = useState('');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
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
      'PAST PLANS / UPGRADES'
    ];

    const escapeCsv = (val?: string) => {
      if (!val) return '""';
      return `"${String(val).replace(/"/g, '""')}"`;
    };

    const rows = filteredDirectory.map((item) => {
      const pastPlansStr =
        item.previousPlans && item.previousPlans.length > 0
          ? item.previousPlans.map((p) => `${p.name} (${p.startDate || ''})`).join(' -> ')
          : item.isUpgraded
            ? 'Upgraded'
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
    const now = new Date();
    setSelectedDate(
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    );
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
    if (pinInput.trim() === '8825') {
      setIsAuthenticated(true);
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('stuvvy_admin_auth', 'true');
      }
      setPinError('');
    } else {
      setPinError('Invalid Admin Passcode. Please enter 8825 to verify.');
    }
  };

  // Fetch delivery logs + active customers so all 3 meals (Breakfast, Lunch, Dinner) are tracked per customer
  const fetchLogs = async () => {
    setLoading(true);
    try {
      const [logsRes, custRes, pauseRes, cancelRes] = await Promise.all([
        fetch(`/api/admin/delivery-logs?date=${selectedDate}`, { cache: 'no-store' }),
        fetch('/api/customers', { cache: 'no-store' }).catch(() => null),
        fetch('/api/meal-pauses?admin=true', { cache: 'no-store' }).catch(() => null),
        fetch('/api/subscription-cancellations?admin=true', { cache: 'no-store' }).catch(() => null),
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

      // Merge any locally persisted logs for this date (ensures persistence even on serverless cold starts)
      let localLogsForDate: DeliveryLogItem[] = [];
      try {
        const rawLocal = localStorage.getItem('stuvvy_delivery_logs');
        if (rawLocal) {
          const parsedLocal = JSON.parse(rawLocal) as DeliveryLogItem[];
          if (Array.isArray(parsedLocal)) {
            localLogsForDate = parsedLocal.filter((l) => l.date === selectedDate);
          }
        }
      } catch { }

      const mergedById = new Map<string, DeliveryLogItem>();
      for (const l of existingLogs) {
        mergedById.set(l.id, l);
      }
      for (const l of localLogsForDate) {
        const prev = mergedById.get(l.id);
        if (!prev || new Date(l.updatedAt).getTime() >= new Date(prev.updatedAt).getTime()) {
          mergedById.set(l.id, l);
        }
      }
      const combinedExisting = Array.from(mergedById.values());

      let allPlanSubmissions: any[] = [];
      if (custRes && custRes.ok) {
        const custData = await custRes.json();
        if (custData?.success) {
          allPlanSubmissions = Array.isArray(custData.allSubmissions) && custData.allSubmissions.length > 0
            ? custData.allSubmissions
            : (Array.isArray(custData.customers) ? custData.customers : []);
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
        }
      >();

      for (let idx = 0; idx < allPlanSubmissions.length; idx++) {
        const c = allPlanSubmissions[idx];
        const mob = (c.mobileNo || '').replace(/\D/g, '').slice(-10);
        if (!mob) continue;
        const custKey = makeCustKey(c.name, mob);
        const planKey = makePlanKey(c.name, mob, c.plan, c.startDate, c.sNo || idx);

        const rawOrderStatus = (c.orderStatus || '').trim().toLowerCase();
        const activeCancel =
          latestCancelRecords[custKey] ||
          Object.values(latestCancelRecords).find(
            (rec) => rec.customerMobile === mob && areCustomerNamesMatching(rec.customerName, c.name)
          );
        const isCustCancelled = activeCancel?.status === 'cancelled' || (!activeCancel && isCancelledOrderStatus(c.orderStatus));

        const isExplicitlyClosed =
          rawOrderStatus.includes('closed') ||
          rawOrderStatus === 'delivered' ||
          rawOrderStatus === 'completed' ||
          rawOrderStatus === 'expired' ||
          rawOrderStatus === 'inactive' ||
          isCustCancelled;

        // Automatic Plan Date Check:
        // Daily = 1 day, Weekly = 7 days, Monthly = 30 days
        const duration = getPlanDurationDays(c.plan);
        const startDateObj = parseDateFlexible(c.startDate);
        startDateObj.setHours(0, 0, 0, 0);

        // The last active day of the customer's subscription
        const lastActiveDate = new Date(
          startDateObj.getFullYear(),
          startDateObj.getMonth(),
          startDateObj.getDate() + duration - 1
        );
        lastActiveDate.setHours(23, 59, 59, 999);

        const selDateObj = parseDateFlexible(selectedDate);
        selDateObj.setHours(0, 0, 0, 0);

        // If the selected dispatch date is strictly after the plan's end date, the plan has ended!
        const isDateExpired = selDateObj.getTime() > lastActiveDate.getTime();
        const isUpcoming = selDateObj.getTime() < startDateObj.getTime();
        const isClosed = isExplicitlyClosed || isDateExpired;

        let closeReason = 'This plan is closed & fully delivered. No kitchen dispatch required.';
        let closeReasonTag = 'Plan Closed';

        if (isCustCancelled) {
          closeReason = activeCancel
            ? `CANCELLED: ${activeCancel.reason}.`
            : 'CANCELLED: Subscription marked Cancelled. Kitchen dispatch permanently stopped.';
          closeReasonTag = 'CANCELLED';
        } else if (isExplicitlyClosed && (c.subscriberType?.toLowerCase().includes('upgrad') || c.previousPlan)) {
          closeReason = 'This plan was upgraded to a new plan. No dispatch required for this old plan.';
          closeReasonTag = 'Completed / Upgraded';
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
        });
      }

      // Avoid duplicate customer cards from existingLogs if the customer is already in customerMap from Google Sheets
      const existingMobileSet = new Set(Array.from(customerMap.values()).map(c => c.mobile));
      for (const l of existingLogs) {
        const mob = (l.customerMobile || '').replace(/\D/g, '').slice(-10);
        if (!mob || existingMobileSet.has(mob)) continue;
        const custKey = makeCustKey(l.customerName, mob);
        const planKey = `OFFLINE_${custKey}_${(l.planName || 'PLAN').toUpperCase()}`;
        const activeCancel =
          latestCancelRecords[custKey] ||
          Object.values(latestCancelRecords).find(
            (rec) => rec.customerMobile === mob && areCustomerNamesMatching(rec.customerName, l.customerName)
          );
        const isOfflineCancelled = activeCancel?.status === 'cancelled';
        if (!customerMap.has(planKey)) {
          customerMap.set(planKey, {
            planKey,
            customerKey: custKey,
            name: l.customerName,
            mobile: mob,
            plan: l.planName || 'Monthly',
            address: l.deliveryAddress,
            locality: l.locality || '',
            isClosed: isOfflineCancelled,
            isCancelled: isOfflineCancelled,
            closeReason: isOfflineCancelled ? 'CANCELLED: No kitchen dispatch required.' : undefined,
            closeReasonTag: isOfflineCancelled ? 'CANCELLED' : undefined,
          });
          existingMobileSet.add(mob);
        }
      }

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

          const found = combinedExisting.find((l) => {
            const lMob = (l.customerMobile || '').replace(/\D/g, '').slice(-10);
            const lCustKey = makeCustKey(l.customerName, lMob);
            const sameCust = (lMob === info.mobile) || (lCustKey === info.customerKey);
            if (!sameCust) return false;
            if (l.mealSession !== session) return false;
            if ((l as any).planKey && (l as any).planKey === planKey) return true;
            if (l.planName && info.plan && l.planName.trim().toLowerCase() === info.plan.trim().toLowerCase()) return true;
            return true;
          });

          if (isThisMealPaused) {
            mergedLogs.push({
              id: found?.id || `LOG-${selectedDate}-${cleanNameSlug}-${info.mobile}-${session.toLowerCase()}-${cleanPlanSlug}`,
              planKey,
              date: selectedDate,
              customerName: info.name,
              customerMobile: info.mobile,
              planName: info.plan,
              deliveryAddress: info.address || found?.deliveryAddress || '',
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
              deliveryAddress: info.address || found.deliveryAddress,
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
              deliveryAddress: info.address,
              locality: info.locality,
              mealSession: session,
              status: 'pending',
              markedBy: 'admin',
              updatedAt: new Date().toISOString(),
            });
          }
        }
      }

      setCustomerDetailsMap(new Map(customerMap));
      setRawSubmissions(allPlanSubmissions);
      setLogs(mergedLogs.length > 0 ? mergedLogs : combinedExisting);
    } catch (err) {
      console.error('Failed to load logs:', err);
    } finally {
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

  useEffect(() => {
    if (isSundayDate(selectedDate) && (selectedMealSession === 'Breakfast' || selectedMealSession === 'Dinner')) {
      setSelectedMealSession('All');
    }
    if (isAuthenticated) {
      fetchLogs();
      fetchMealPauses();
      fetchCancellations();
      fetchExecutivesData();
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

  // Update order delivery status - completely changeable and reversible
  const handleUpdateStatus = async (
    log: DeliveryLogItem,
    newStatus: 'delivered' | 'out_for_delivery' | 'pending' | 'not_received' | 'paused',
    issueText?: string
  ) => {
    try {
      // Reversible toggle: if operator clicks the status that is already active, toggle back to 'pending'!
      const targetStatus: 'delivered' | 'out_for_delivery' | 'pending' | 'not_received' | 'paused' =
        log.status === newStatus ? 'pending' : newStatus;

      // Capture the exact real-time clock from admin's device right at the moment they mark it
      const realTimeNow = new Intl.DateTimeFormat('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).format(new Date()).toUpperCase();

      const deliveredAtTime = targetStatus === 'delivered' ? (log.deliveredAt || realTimeNow) : undefined;
      const issueReasonText = targetStatus === 'not_received' ? (issueText || 'Customer reported order not received') : undefined;

      const payload: Partial<DeliveryLogItem> = {
        id: log.id,
        date: log.date || selectedDate,
        customerName: log.customerName,
        customerMobile: log.customerMobile,
        planName: log.planName,
        deliveryAddress: log.deliveryAddress,
        locality: log.locality,
        mealSession: log.mealSession,
        status: targetStatus,
        deliveredAt: deliveredAtTime,
        issueReason: issueReasonText,
        markedBy: 'admin'
      };

      // Optimistic update so UI reflects real-time delivered timestamp or reversal instantly
      const optimisticLog: DeliveryLogItem = {
        ...log,
        status: targetStatus,
        deliveredAt: deliveredAtTime,
        issueReason: issueReasonText,
        updatedAt: new Date().toISOString(),
      };
      setLogs((prev) => prev.map((item) => (item.id === log.id ? optimisticLog : item)));

      const res = await fetch('/api/admin/delivery-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.success && data.log) {
        setLogs(prev => prev.map(item => item.id === log.id ? data.log : item));
        try {
          const rawLocal = localStorage.getItem('stuvvy_delivery_logs');
          const parsedLocal: DeliveryLogItem[] = rawLocal ? JSON.parse(rawLocal) : [];
          const idx = parsedLocal.findIndex((item) => item.id === data.log.id);
          if (idx >= 0) {
            parsedLocal[idx] = data.log;
          } else {
            parsedLocal.unshift(data.log);
          }
          localStorage.setItem('stuvvy_delivery_logs', JSON.stringify(parsedLocal));
          window.dispatchEvent(new Event('stuvvy-logs-updated'));
        } catch { }

        if (targetStatus === 'pending') {
          showToast(`Reverted ${log.customerName} (${log.mealSession}) back to PENDING`);
        } else {
          showToast(`Saved "${targetStatus.replace(/_/g, ' ').toUpperCase()}" for ${log.customerName}`);
        }
      }
    } catch (err) {
      console.error('Error updating status:', err);
      showToast('Failed to update status. Please try again.');
    }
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

  // Categorize logs into active queue vs closed/cancelled plans
  const closedLogs = useMemo(() => {
    return logs.filter((l) => {
      const pKey = getLogPlanKey(l);
      const det = customerDetailsMap.get(pKey);
      return det?.isClosed || det?.isCancelled;
    });
  }, [logs, customerDetailsMap]);

  const activeLogs = useMemo(() => {
    return logs.filter((l) => {
      const pKey = getLogPlanKey(l);
      const det = customerDetailsMap.get(pKey);
      // Exclude closed, cancelled, and individually paused meals from active dispatch queue
      return !det?.isClosed && !det?.isCancelled && l.status !== 'paused';
    });
  }, [logs, customerDetailsMap]);

  // Keep reference to paused/canceled rows in non-closed plans so Admin can view them under Canceled filter
  const pausedActivePlanLogs = useMemo(() => {
    return logs.filter((l) => {
      const pKey = getLogPlanKey(l);
      const det = customerDetailsMap.get(pKey);
      return !det?.isClosed && !det?.isCancelled && l.status === 'paused';
    });
  }, [logs, customerDetailsMap]);

  // Count by number of distinct plans (NOT multiplied by meal sessions!)
  const activePlansCount = useMemo(() => {
    return new Set(activeLogs.map((l) => getLogPlanKey(l))).size;
  }, [activeLogs]);

  const closedPlansCount = useMemo(() => {
    return new Set(closedLogs.map((l) => getLogPlanKey(l))).size;
  }, [closedLogs]);

  // The base set of logs for calculating counts on the current view queue:
  const targetQueueLogs = showClosedPlans ? closedLogs : [...activeLogs, ...pausedActivePlanLogs];

  const deliveredCount = targetQueueLogs.filter(l => l.status === 'delivered').length;
  const outForDeliveryCount = targetQueueLogs.filter(l => l.status === 'out_for_delivery').length;
  const pendingCount = targetQueueLogs.filter(l => l.status === 'pending').length;
  const canceledCount = targetQueueLogs.filter(l => l.status === 'paused').length;
  const notReceivedCount = targetQueueLogs.filter(l => l.status === 'not_received').length;

  const deliveredPercent = targetQueueLogs.length > 0 ? Math.round((deliveredCount / targetQueueLogs.length) * 100) : 0;

  // Filtered logs calculation (strictly honors active queue vs closed plans, plus excludes paused meals from active dispatch list)
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      const pKey = getLogPlanKey(log);
      const planDetails = customerDetailsMap.get(pKey);
      const isClosed = !!(planDetails?.isClosed || planDetails?.isCancelled);

      // Exclude closed plans when viewing active queue, and exclude active plans when viewing closed plans
      if (!showClosedPlans && isClosed) return false;
      if (showClosedPlans && !isClosed) return false;

      // In Active Queue, paused meals only show when explicitly filtering by 'paused'; never appear under All/Pending/Delivered/Out
      if (!showClosedPlans && selectedStatusFilter !== 'paused' && log.status === 'paused') {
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

  const totalOrders = logs.length;

  // Assemble horizontal directory of all plans with previous plan / upgrade tracking
  const allPlansDirectory = useMemo(() => {
    const customerGroups = new Map<string, any[]>();

    const makeKey = (name?: string, mobile?: string) => {
      const mob = (mobile || '').replace(/\D/g, '').slice(-10);
      if (mob) return mob;
      return (name || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    };

    // 1. Group raw submissions
    for (const sub of rawSubmissions) {
      const key = makeKey(sub.name, sub.mobileNo);
      if (!key) continue;
      const list = customerGroups.get(key) || [];
      list.push(sub);
      customerGroups.set(key, list);
    }

    // 2. Fallback to customerDetailsMap if rawSubmissions is empty or missing a customer
    for (const info of customerDetailsMap.values()) {
      const key = makeKey(info.name, info.mobile);
      if (!key) continue;
      if (!customerGroups.has(key)) {
        customerGroups.set(key, [{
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
        }]);
      }
    }

    const result: Array<{
      customerKey: string;
      name: string;
      mobile: string;
      address: string;
      locality: string;
      isCancelled: boolean;
      cancellationRecord: SubscriptionCancellationRecord | null;
      currentPlan: {
        name: string;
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
      previousPlans: Array<{
        name: string;
        startDate?: string;
        endDate?: string;
        durationDays?: number;
        status: string;
      }>;
    }> = [];

    for (const [key, list] of customerGroups.entries()) {
      // Sort submissions chronologically
      const sorted = [...list].sort((a, b) => {
        const sA = Number(a.sNo || 0);
        const sB = Number(b.sNo || 0);
        if (sA && sB) return sA - sB;
        const dA = parseDateFlexible(a.startDate).getTime();
        const dB = parseDateFlexible(b.startDate).getTime();
        return dA - dB;
      });

      // Latest active plan is current plan (prioritize active over closed/cancelled)
      const currentSub = sorted.slice().reverse().find(s => {
        const st = (s.orderStatus || '').toLowerCase();
        return !st.includes('closed') && !st.includes('inactive') && !isCancelledOrderStatus(s.orderStatus);
      }) || sorted[sorted.length - 1];

      const priorSubs = sorted.filter(s => s !== currentSub);

      const planName = currentSub.plan || 'Monthly Plan';
      const duration = getPlanDurationDays(planName);
      const startObj = parseDateFlexible(currentSub.startDate);
      const endObj = new Date(startObj.getFullYear(), startObj.getMonth(), startObj.getDate() + duration - 1);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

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

      const rawOrderStatus = (currentSub.orderStatus || '').toLowerCase();
      let currentStatus: 'Active' | 'Closed' | 'Upcoming' | 'Cancelled' = 'Active';
      if (isCustCancelled) {
        currentStatus = 'Cancelled';
      } else if (rawOrderStatus.includes('closed') || rawOrderStatus.includes('inactive') || today.getTime() > endObj.getTime()) {
        currentStatus = 'Closed';
      } else if (today.getTime() < startObj.getTime()) {
        currentStatus = 'Upcoming';
      }

      const isUpgraded =
        priorSubs.length > 0 ||
        Boolean(currentSub.previousPlan) ||
        (currentSub.subscriberType || '').toLowerCase().includes('upgrad');

      const previousPlansList: Array<{
        name: string;
        startDate?: string;
        endDate?: string;
        durationDays?: number;
        status: string;
      }> = [];

      for (const p of priorSubs) {
        const pDuration = getPlanDurationDays(p.plan);
        const pStart = parseDateFlexible(p.startDate);
        const pEnd = new Date(pStart.getFullYear(), pStart.getMonth(), pStart.getDate() + pDuration - 1);
        previousPlansList.push({
          name: p.plan || 'Daily / Previous Plan',
          startDate: p.startDate,
          endDate: formatDisplayDate(pEnd),
          durationDays: pDuration,
          status: isCancelledOrderStatus(p.orderStatus) ? 'Cancelled' : 'Upgraded & Completed',
        });
      }

      if (currentSub.previousPlan && previousPlansList.length === 0) {
        previousPlansList.push({
          name: currentSub.previousPlan,
          status: 'Previous Plan (Upgraded)',
        });
      }

      const custPState = customerPauseStates[cleanCustMob];
      const effectiveEndDate = custPState?.currentEndDate
        ? formatDisplayDate(parseDateFlexible(custPState.currentEndDate))
        : formatDisplayDate(endObj);

      result.push({
        customerKey: key,
        name: currentSub.name || 'Subscriber',
        mobile: cleanCustMob,
        address: currentSub.address || '',
        locality: currentSub.locality || '',
        isCancelled: isCustCancelled,
        cancellationRecord: activeCancel?.status === 'cancelled' ? activeCancel : null,
        currentPlan: {
          name: planName,
          startDate: currentSub.startDate || formatDisplayDate(startObj),
          endDate: effectiveEndDate,
          durationDays: duration,
          status: currentStatus as any,
          paymentStatus: currentSub.paymentStatus || 'Paid',
          paymentAmount: currentSub.paymentAmount || '',
          requestedMeals: currentSub.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
          hasInsulatedLunchBox: Boolean(currentSub.hasInsulatedLunchBox),
          lunchBoxDeposit: currentSub.lunchBoxDeposit,
        },
        isUpgraded,
        previousPlans: previousPlansList,
      });
    }

    return result;
  }, [rawSubmissions, customerDetailsMap, cancellationRecords, customerPauseStates]);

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
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <div className="bg-white/95 backdrop-blur-xl border border-zinc-200/90 rounded-[32px] p-7 sm:p-9 max-w-md w-full shadow-2xl space-y-5 text-center">
          <div className={`w-16 h-16 rounded-3xl text-white flex items-center justify-center mx-auto shadow-lg ${gateLoginMode === 'executive' ? 'bg-emerald-700' : 'bg-purple-900'
            }`}>
            {gateLoginMode === 'executive' ? (
              <Truck className="w-8 h-8 text-emerald-100" />
            ) : (
              <Lock className="w-8 h-8 text-purple-200" />
            )}
          </div>

          <div>
            <span className="font-heading text-xl sm:text-2xl font-black text-purple-950 tracking-tight block">
              STUVVY PORTAL ACCESS
            </span>
            <h2 className="text-xl sm:text-2xl font-black font-heading text-zinc-950 mt-1">
              {gateLoginMode === 'executive' ? 'Delivery Executive Login' : 'Admin Dispatch Portal'}
            </h2>
          </div>

          {/* THREE LOGIN OPTIONS */}
          <div className="grid grid-cols-3 gap-1 bg-zinc-100 p-1 rounded-2xl border border-zinc-200">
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
              className="py-2 px-1 rounded-xl text-[11px] font-black text-zinc-600 hover:text-zinc-950 hover:bg-white transition-all cursor-pointer"
            >
              Customer Login
            </button>
            <button
              type="button"
              onClick={() => {
                setGateLoginMode('admin');
                setPinError('');
              }}
              className={`py-2 px-1 rounded-xl text-[11px] font-black transition-all cursor-pointer ${gateLoginMode === 'admin'
                ? 'bg-purple-900 text-white shadow-xs'
                : 'text-zinc-600 hover:text-zinc-950'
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
              className={`py-2 px-1 rounded-xl text-[11px] font-black transition-all cursor-pointer ${gateLoginMode === 'executive'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-zinc-600 hover:text-zinc-950'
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
            <form onSubmit={handlePinSubmit} className="space-y-4">
              <p className="text-xs text-zinc-500 font-medium">
                Authorized access only. Enter your Kitchen Admin PIN to verify delivery logs &amp; executive management.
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
                  className="w-full text-center tracking-widest font-mono text-lg font-black px-4 py-3.5 bg-zinc-50 border-2 border-zinc-200 rounded-2xl outline-none focus:border-purple-600 focus:bg-white transition-all text-zinc-950"
                />
              </div>

              {pinError && (
                <p className="text-xs text-red-600 font-bold bg-red-50 py-2 px-3 rounded-xl border border-red-200">
                  {pinError}
                </p>
              )}

              <button
                type="submit"
                className="w-full bg-purple-900 hover:bg-purple-950 text-white font-black py-3.5 rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
              >
                <Key className="w-4 h-4 text-purple-300" />
                <span>Unlock Dispatch Portal</span>
              </button>
            </form>
          )}

          {onBackToApp && (
            <button
              type="button"
              onClick={onBackToApp}
              className="text-xs font-bold text-zinc-400 hover:text-zinc-600 underline cursor-pointer"
            >
              ← Return to Stuvvy Customer App
            </button>
          )}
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

  const cancelledCustomersCount = useMemo(
    () => allPlansDirectory.filter((i: any) => i.isCancelled).length,
    [allPlansDirectory]
  );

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
      id: 'customer-plans',
      label: 'Customer Plans & Pauses',
      icon: <Package className="w-4 h-4" />,
      badge: allPlansDirectory.length > 0 ? allPlansDirectory.length : undefined,
      badgeColor: pausedCustomersCount > 0 || cancelledCustomersCount > 0 ? 'orange' : 'neutral',
    },
    {
      id: 'delivery-management',
      label: 'Delivery Executives',
      icon: <Users className="w-4 h-4" />,
      badge: executivesList.length > 0 ? executivesList.length : undefined,
      badgeColor: 'neutral',
    },
    {
      id: 'attendance',
      label: 'Attendance',
      icon: <UserCheck className="w-4 h-4" />,
      badge:
        attendanceBadge && attendanceBadge.totalExecutives > 0
          ? `${attendanceBadge.presentToday}/${attendanceBadge.totalExecutives}`
          : undefined,
      badgeColor: 'green',
    },
    {
      id: 'loyalty',
      label: 'Loyalty & Rewards',
      icon: <Sparkles className="w-4 h-4" />,
    },
    {
      id: 'website-profile',
      label: 'Team & Enquiries',
      icon: <Globe className="w-4 h-4" />,
    },
  ];

  const screenMeta: Record<string, { title: string; subtitle: string }> = {
    overview: {
      title: 'Admin Dashboard',
      subtitle: `Welcome back! Live kitchen overview for ${formattedDateDisplay}.`,
    },
    dispatches: {
      title: 'Daily Delivery Dispatches',
      subtitle: `Meal handover verification & dispatch logs for ${formattedDateDisplay}.`,
    },
    'customer-plans': {
      title: 'Customer Plans, Meal Pauses & Cancellations',
      subtitle: 'Unified two-way management for active plans, meal pauses, cancellations & Google Sheet sync.',
    },
    'meal-pauses': {
      title: 'Customer Plans, Meal Pauses & Cancellations',
      subtitle: 'Unified two-way management for active plans, meal pauses, cancellations & Google Sheet sync.',
    },
    'delivery-management': {
      title: 'Delivery Management & Access Codes',
      subtitle: 'Add delivery executives, generate STV access codes, and assign routes.',
    },
    attendance: {
      title: 'Delivery Executive Attendance',
      subtitle: 'Daily executive check-ins, check-outs, and persistent shift logs.',
    },
    loyalty: {
      title: '12-Star Loyalty & Free Meal Passes',
      subtitle: 'Track consecutive Monthly subscriptions, lost-streak exclusions, claims & audited verification.',
    },
    'website-profile': {
      title: 'Team Profiles & Customer Enquiries',
      subtitle: 'Manage Our Team photos/profiles and respond to Contact Us enquiries.',
    },
  };

  return (
    <div className="select-none font-sans">
      {/* TOAST ALERT */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#134E26] text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-black border border-[#1E8E3E]">
          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <StuvvySidebarShell
        navItems={sidebarNavItems}
        activeId={adminNavScreen}
        onSelect={(id) => setAdminNavScreen(id as any)}
        subtitle="Admin Operations"
        headerTitle={screenMeta[adminNavScreen]?.title || 'Admin Dashboard'}
        headerSubtitle={screenMeta[adminNavScreen]?.subtitle}
        onLogoClick={() => setAdminNavScreen('overview')}
        topRightActions={
          <>
            <div className="flex items-center gap-1.5 bg-white border border-[#EAE6DF] rounded-xl px-2.5 py-1.5 shadow-2xs">
              <Calendar className="w-3.5 h-3.5 text-[#134E26]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="text-xs font-bold text-[#181A18] bg-transparent outline-none cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => setAdminNavScreen('attendance')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 border ${adminNavScreen === 'attendance'
                  ? 'bg-[#134E26] text-white border-[#134E26]'
                  : 'bg-[#EAF7EE] hover:bg-[#D4EBD9] text-[#134E26] border-[#C5E4CD]'
                }`}
              title="Delivery Executives: Mark daily attendance & check-in/out logs"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Delivery Attendance</span>
              {attendanceBadge && attendanceBadge.totalExecutives > 0 && (
                <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-[#1E8E3E] text-white">
                  {attendanceBadge.presentToday}/{attendanceBadge.totalExecutives}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={async () => {
                setRefreshing(true);
                await Promise.all([fetchLogs(), fetchMealPauses(), fetchCancellations(), fetchExecutivesData()]);
              }}
              disabled={refreshing}
              className="p-2 rounded-xl bg-white hover:bg-[#F3F0EA] text-[#181A18] border border-[#EAE6DF] transition-colors cursor-pointer"
              title="Refresh all live admin data"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#134E26] ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#EAE6DF] text-xs font-black text-[#181A18]">
              <span className="w-5 h-5 rounded-full bg-[#134E26] text-white text-[10px] flex items-center justify-center font-black">
                A
              </span>
              <span>Admin</span>
            </span>
          </>
        }
        bottomAction={
          <div className="space-y-1.5">
            {onBackToApp && (
              <button
                type="button"
                onClick={onBackToApp}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Customer App</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  sessionStorage.removeItem('stuvvy_admin_auth');
                }
                setIsAuthenticated(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-[#FADCB9] hover:bg-white/10 text-xs font-bold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout Admin</span>
            </button>
          </div>
        }
      >

        {adminNavScreen === 'overview' ? (
          <AdminOverviewDashboard
            selectedDate={selectedDate}
            activePlansCount={activePlansCount}
            activeLogs={activeLogs}
            totalPausedDays={totalPausedDaysAll}
            executivesOnDuty={attendanceBadge || { presentToday: 0, totalExecutives: executivesList.length }}
            plansDirectory={allPlansDirectory}
            getAssignedExecName={(name, mob) => getCustomerAssignmentInfo(name, mob, selectedDate)?.executiveName || null}
            onNavigate={(screen) => setAdminNavScreen(screen)}
          />
        ) : (adminNavScreen === 'customer-plans' || adminNavScreen === 'meal-pauses') ? (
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
                    <span>Customer Plans, Meal Pauses &amp; Cancellations</span>
                  </h2>
                  <p className="text-xs text-zinc-500 font-medium mt-0.5">
                    Manage customer plans, assign delivery executives, pause/unpause meals, and process 5-day non-refundable cancellations in two-way sync with customers &amp; Google Sheets.
                  </p>
                </div>

                <div className="flex items-center gap-2 self-start md:self-center flex-wrap">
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
                <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#EAE6DF]">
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

                <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#EAE6DF]">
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

              {/* SEARCH + FILTER PILLS */}
              <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={directorySearch}
                    onChange={(e) => setDirectorySearch(e.target.value)}
                    placeholder="Search by customer name, phone (+91), locality, or plan..."
                    className="w-full pl-9 pr-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:border-[#134E26] focus:bg-white transition-all text-zinc-950"
                  />
                  {directorySearch && (
                    <button
                      onClick={() => setDirectorySearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: 'all', label: `All (${allPlansDirectory.length})` },
                    { id: 'active', label: 'Active' },
                    { id: 'paused', label: `Paused (${pausedCustomersCount})` },
                    { id: 'cancelled', label: `Cancelled (${cancelledCustomersCount})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMergedPlanFilter(tab.id as any)}
                      className={`px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        mergedPlanFilter === tab.id
                          ? tab.id === 'cancelled'
                            ? 'bg-red-600 text-white shadow-xs'
                            : 'bg-[#134E26] text-white shadow-xs'
                          : 'bg-[#FAF8F4] text-zinc-700 border border-[#EAE6DF] hover:bg-[#EAF7EE]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 2. UNIFIED SUBSCRIBER PLAN, PAUSE & CANCELLATION RECORDS */}
            <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-3 text-left">
                <div>
                  <h3 className="text-base font-black font-heading text-zinc-950">
                    Subscriber Plan, Meal Pause &amp; Cancellation Records
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Showing {filteredDirectory.length} of {allPlansDirectory.length} records. Cancel Subscription, Pause/Unpause, and Assign Exec live right under each customer plan.
                  </p>
                </div>
              </div>

              {loading ? (
                <div className="p-12 text-center space-y-3">
                  <RefreshCw className="w-8 h-8 text-[#1D6D36] animate-spin mx-auto" />
                  <p className="text-xs text-zinc-500 font-bold">Loading customer plans &amp; pauses...</p>
                </div>
              ) : filteredDirectory.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <FileText className="w-8 h-8 text-zinc-300 mx-auto" />
                  <h3 className="text-sm font-black text-zinc-900">No Matching Customers</h3>
                  <p className="text-xs text-zinc-500">Try clearing the filter or search query.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredDirectory.map((item: any, idx) => {
                    const cleanMob = (item.mobile || '').replace(/\D/g, '').slice(-10);
                    const pState = customerPauseStates[cleanMob];
                    const hasActivePauses = Boolean(pState && (pState.activePausedDates || []).length > 0);
                    const totalPausedDays = pState?.totalPausedDays || 0;
                    const cancelRec: SubscriptionCancellationRecord | null = item.cancellationRecord || null;
                    const isCancelled = Boolean(item.isCancelled);

                    return (
                      <div
                        key={item.customerKey || idx}
                        className={`p-4 sm:p-5 rounded-2xl border transition-all text-left flex flex-col xl:flex-row xl:items-stretch gap-4 xl:gap-0 ${
                          isCancelled
                            ? 'bg-red-50/40 border-red-200'
                            : 'bg-white border-[#EAE6DF] hover:bg-[#FAF8F4]/70'
                        }`}
                      >
                        {/* 1. NAME, NUMBER, EXEC & CANCELLATION BADGE */}
                        <div className="xl:w-[21%] xl:pr-4 shrink-0 space-y-1.5 min-w-0">
                          <div className="flex items-start gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setActivePlanDetailsModalCustomer(item)}
                              className="text-base font-black font-heading text-zinc-950 hover:text-[#134E26] underline decoration-dotted text-left cursor-pointer break-words leading-snug"
                              title="Open Customer Profile"
                            >
                              {item.name}
                            </button>
                            {isCancelled && (
                              <span className="text-[10px] font-black uppercase bg-red-600 text-white border border-red-700 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                                <Ban className="w-2.5 h-2.5" />
                                <span>CANCELLED</span>
                              </span>
                            )}
                          </div>
                          <div>
                            <a
                              href={`tel:${item.mobile}`}
                              className="text-xs font-mono font-bold text-[#134E26] inline-flex items-center gap-1.5 hover:underline whitespace-nowrap"
                            >
                              <Phone className="w-3.5 h-3.5 shrink-0" />
                              <span>+91 {item.mobile}</span>
                            </a>
                          </div>
                          {!isCancelled && (() => {
                            const assigned = getCustomerAssignmentInfo(item.name, item.mobile);
                            return assigned ? (
                              <div>
                                <span className="inline-flex items-center gap-1 text-[10px] font-black bg-emerald-100 text-emerald-900 border border-emerald-200 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                                  <Truck className="w-3 h-3 shrink-0" />
                                  <span>Exec: {assigned.executiveName}</span>
                                </span>
                              </div>
                            ) : (
                              <div>
                                <span className="inline-block text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                                  No Exec Assigned
                                </span>
                              </div>
                            );
                          })()}
                        </div>

                        {/* 2. CURRENT PLAN & PAID STATUS */}
                        <div className="xl:w-[15%] xl:px-4 xl:border-l xl:border-zinc-100 shrink-0 space-y-1.5 min-w-0">
                          <div className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                            Current Plan
                          </div>
                          <div className="flex flex-wrap xl:flex-col xl:items-start items-center gap-1.5">
                            <span className="text-xs font-black text-[#102A18] bg-[#EAF7EE] px-2.5 py-1 rounded-full border border-[#C9E7D2] whitespace-nowrap">
                              {item.currentPlan.name}
                            </span>
                            <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 whitespace-nowrap ${(item.currentPlan.paymentStatus || '').toLowerCase().includes('paid')
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}>
                              <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span>{item.currentPlan.paymentStatus || 'Paid'}</span>
                              {item.currentPlan.paymentAmount && (
                                <span className="font-mono">({item.currentPlan.paymentAmount.includes('₹') ? '' : '₹'}{item.currentPlan.paymentAmount})</span>
                              )}
                            </span>
                          </div>
                        </div>

                        {/* 3. VALIDITY DATES & DURATION */}
                        <div className="xl:w-[17%] xl:px-4 xl:border-l xl:border-zinc-100 shrink-0 space-y-1.5 min-w-0">
                          <div className="text-[10px] font-black uppercase tracking-wider text-zinc-400 leading-tight">
                            Validity &amp; Meal Pauses
                          </div>
                          <div className="text-xs font-bold text-zinc-900 flex items-start gap-1.5 leading-snug">
                            <Calendar className="w-3.5 h-3.5 text-[#134E26] shrink-0 mt-0.5" />
                            <div className="space-y-0.5">
                              <div className="whitespace-nowrap">{item.currentPlan.startDate} ➔</div>
                              <div className="whitespace-nowrap">{item.currentPlan.endDate}</div>
                            </div>
                          </div>
                          {totalPausedDays > 0 && (
                            <div>
                              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-md font-mono inline-block">
                                +{totalPausedDays}d
                              </span>
                            </div>
                          )}
                        </div>

                        {/* 4. PAST PLANS + ACTIVE MEAL PAUSES OR CANCELLATION DETAILS */}
                        <div className="flex-1 min-w-0 xl:px-4 xl:border-l xl:border-zinc-100 space-y-2">
                          <div className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                            {isCancelled ? 'Cancellation Details' : 'Past Plans & Meal Pauses'}
                          </div>
                          {isCancelled ? (
                            <div className="text-xs space-y-1">
                              <div className="font-black text-red-800">
                                {cancelRec
                                  ? `${cancelRec.daysCompleted}d completed • Refund Eligible: ₹${(cancelRec.refundableAmount ?? 0).toLocaleString('en-IN')}`
                                  : 'CANCELLED (No Refund Eligible)'}
                              </div>
                              {cancelRec?.tiffinBoxDeposit ? (
                                <div className="text-[11px] font-bold text-[#134E26]">
                                  Tiffin Deposit: ₹{cancelRec.tiffinBoxDeposit} (On box return)
                                </div>
                              ) : null}
                              {cancelRec?.reason && (
                                <div className="text-zinc-600 italic text-[11px] break-words leading-relaxed">
                                  “{cancelRec.reason}”
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {item.previousPlans && item.previousPlans.length > 0 ? (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {item.previousPlans.map((prev: any, pIdx: number) => (
                                    <React.Fragment key={pIdx}>
                                      <div className="inline-flex items-center gap-1 text-[11px] bg-zinc-100 border border-zinc-200 text-zinc-700 px-2.5 py-0.5 rounded-lg font-bold whitespace-nowrap">
                                        <span>{prev.name}</span>
                                        <span className="text-[8.5px] uppercase tracking-wider bg-zinc-200 text-zinc-600 px-1 rounded font-black">
                                          Past
                                        </span>
                                      </div>
                                      {pIdx < item.previousPlans.length - 1 && (
                                        <ArrowRight className="w-3 h-3 text-zinc-400 shrink-0" />
                                      )}
                                    </React.Fragment>
                                  ))}
                                </div>
                              ) : item.isUpgraded ? (
                                <span className="text-xs font-bold text-[#134E26] bg-[#EAF7EE] border border-[#C9E7D2] px-2.5 py-0.5 rounded-lg inline-block">
                                  Upgraded from Previous Plan
                                </span>
                              ) : (
                                <span className="text-xs text-zinc-400 italic block">None (Direct Plan)</span>
                              )}

                              {hasActivePauses && (
                                <div className="space-y-1.5 pt-0.5">
                                  {pState.activePausedDates.map((dateStr) => {
                                    const detail = pState.pausedDatesDetails?.find((d: any) => d.date === dateStr);
                                    const isByAdmin = detail?.performedBy === 'admin';
                                    const pMeals = getPausedMealsForDate(pState, dateStr, item.currentPlan.requestedMeals);
                                    const activeLeft = getActiveMealsForDate(pState, dateStr, item.currentPlan.requestedMeals);
                                    const mealTag = formatPausedMealsSummary(pMeals, dateStr, item.currentPlan.requestedMeals);
                                    return (
                                      <div
                                        key={dateStr}
                                        title={activeLeft.length > 0 ? `Remaining active: ${activeLeft.join(', ')}` : 'Full day paused'}
                                        className="flex items-center justify-between gap-2 bg-[#EAF7EE]/85 border border-[#C9E7D2] text-[#102A18] px-2.5 py-1.5 rounded-xl text-[11px] font-bold"
                                      >
                                        <span className="font-mono font-black text-zinc-900 whitespace-nowrap shrink-0">
                                          {dateStr}
                                        </span>
                                        <span className="text-[10px] font-black text-red-700 bg-white px-2 py-0.5 rounded-md border border-red-200 text-center leading-tight">
                                          {mealTag}
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 shrink-0">
                                          <span className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-black ${isByAdmin ? 'bg-amber-200 text-amber-900' : 'bg-[#D5EEDF] text-[#134E26]'}`}>
                                            {isByAdmin ? 'A' : 'U'}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => handleQuickUnpause(item.mobile, [dateStr])}
                                            title={`Unpause ${dateStr}`}
                                            className="text-zinc-500 hover:text-red-600 cursor-pointer p-0.5"
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* 5. VERTICAL ACTION RAIL UNDER CUSTOMER PLAN */}
                        <div className="w-full xl:w-[138px] xl:pl-4 xl:border-l xl:border-zinc-100 shrink-0 grid grid-cols-2 sm:flex sm:flex-wrap xl:flex xl:flex-col xl:justify-center gap-1.5 pt-3 border-t border-zinc-100 xl:border-t-0 xl:pt-0">
                          {!isCancelled && (
                            <button
                              type="button"
                              onClick={() => {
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
                              className="w-full sm:w-auto xl:w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 font-black text-xs px-3 py-1.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                              title="Assign or change delivery executive"
                            >
                              <Truck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                              <span>Assign</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setActivePlanDetailsModalCustomer(item)}
                            className="w-full sm:w-auto xl:w-full bg-[#EAF7EE] hover:bg-[#DCF1E3] text-[#102A18] border border-[#C9E7D2] font-black text-xs px-3 py-1.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                            title="View comprehensive plan details"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#134E26] shrink-0" />
                            <span>Details</span>
                          </button>

                          {!isCancelled && (
                            <button
                              type="button"
                              onClick={() => {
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
                              className="w-full sm:w-auto xl:w-full bg-[#134E26] hover:bg-[#0E3A1C] text-white font-black text-xs px-3 py-1.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                              title="Pause or unpause meals for this customer"
                            >
                              <PauseCircle className="w-3.5 h-3.5 text-[#B8E6C5] shrink-0" />
                              <span>{hasActivePauses ? `Pause (${pState.activePausedDates.length})` : 'Pause'}</span>
                            </button>
                          )}

                          {hasActivePauses && !isCancelled && (
                            <button
                              type="button"
                              onClick={() => handleQuickUnpause(item.mobile, pState.activePausedDates)}
                              className="w-full sm:w-auto xl:w-full bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs px-3 py-1.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                              title="Unpause all dates"
                            >
                              <PlayCircle className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                              <span>Unpause</span>
                            </button>
                          )}

                          {!isCancelled && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCancelCustomer({
                                  name: item.name,
                                  mobile: item.mobile,
                                  planName: item.currentPlan.name,
                                  startDate: item.currentPlan.startDate,
                                  endDate: item.currentPlan.endDate,
                                  paidAmount: item.currentPlan.paymentAmount,
                                  hasInsulatedLunchBox: item.currentPlan.hasInsulatedLunchBox,
                                  lunchBoxDeposit: item.currentPlan.lunchBoxDeposit,
                                });
                                setShowAdminCancelModal(true);
                              }}
                              className="w-full sm:w-auto xl:w-full bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-black text-xs px-3 py-1.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                              title="Cancel customer subscription"
                            >
                              <Ban className="w-3.5 h-3.5 text-red-600 shrink-0" />
                              <span>Cancel</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. MERGED TWO-WAY AUDIT TRAIL (MEAL PAUSES + SUBSCRIPTION CANCELLATIONS) */}
            <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-4 text-left">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-zinc-100 pb-3">
                <div>
                  <h3 className="text-base font-black font-heading text-zinc-950 flex items-center gap-2">
                    <History className="w-5 h-5 text-[#134E26]" />
                    <span>Two-Way Activity Trail (Meal Pauses &amp; Cancellations)</span>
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
                        className={`text-[11px] font-black px-2.5 py-1 rounded-lg transition-all cursor-pointer capitalize ${
                          auditActivityKind === kind ? 'bg-[#EA7317] text-white shadow-2xs' : 'text-zinc-600 hover:text-zinc-950'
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
                          ? 'bg-[#134E26] text-white shadow-2xs'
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
                  <div className="space-y-2.5">
                    {combinedEvents.map((entry, idx) => {
                      if (entry.kind === 'cancel') {
                        const ce = entry.raw as CancellationAuditEvent;
                        const isByCust = ce.performedBy === 'customer';
                        const isReact = ce.actionType === 'admin_reactivated';
                        return (
                          <div
                            key={ce.id || idx}
                            className={`p-4 rounded-2xl border transition-all grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-start text-xs ${
                              isReact ? 'border-emerald-200 bg-emerald-50/40' : 'border-red-200 bg-red-50/40'
                            }`}
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase ${
                                  isReact ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                                }`}>
                                  {ce.actionType.replace(/_/g, ' ')}
                                </span>
                                <span className="text-[10px] text-zinc-400 font-mono whitespace-nowrap">
                                  {new Date(ce.createdAt).toLocaleString('en-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <div className="font-bold text-zinc-900 break-words">
                                {ce.customerName} <span className="text-zinc-400 font-mono text-[11px] whitespace-nowrap">(+91 {ce.customerMobile})</span>
                              </div>
                            </div>

                            <div className="min-w-0 space-y-0.5">
                              <div className="text-[10px] uppercase font-black tracking-wider text-zinc-400">Refund / 5-Day Status</div>
                              <div className={`font-black break-words ${ce.hasCrossedFiveDays ? 'text-red-700' : 'text-[#134E26]'}`}>
                                {ce.daysCompleted}d completed • {ce.hasCrossedFiveDays ? `Non-Refundable (₹${ce.nonRefundableAmount})` : 'Within 5-day window'}
                              </div>
                            </div>

                            <div className="min-w-0 space-y-0.5">
                              <div className="text-[10px] uppercase font-black tracking-wider text-zinc-400">Performed By</div>
                              <div className="flex items-center gap-1.5 font-bold">
                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isByCust ? 'bg-blue-600' : ce.performedBy === 'sheet' ? 'bg-amber-500' : 'bg-red-600'}`} />
                                <span className="break-words">{ce.performerName}</span>
                              </div>
                            </div>

                            <div className="min-w-0 text-zinc-600 italic text-[11px] break-words">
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
                          key={evt.id || idx}
                          className="p-4 rounded-2xl border border-[#EAE6DF] bg-white hover:bg-zinc-50/70 transition-all grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 items-start text-xs"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase ${isResume ? 'bg-emerald-100 text-emerald-800' : 'bg-[#EAF7EE] text-[#134E26]'}`}>
                                {evt.actionType.replace(/_/g, ' ')}
                              </span>
                              <span className="text-[10px] text-zinc-400 font-mono whitespace-nowrap">
                                {new Date(evt.createdAt).toLocaleString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <div className="font-bold text-zinc-900 break-words">
                              {evt.customerName} <span className="text-zinc-400 font-mono text-[11px] whitespace-nowrap">(+91 {evt.customerMobile})</span>
                            </div>
                          </div>

                          <div className="min-w-0 space-y-0.5">
                            <div className="text-[10px] uppercase font-black tracking-wider text-zinc-400">
                              {isResume ? 'Resumed Meals' : 'Paused Meals'}
                            </div>
                            <div className="font-mono text-[#102A18] font-bold break-words">
                              {evt.mealsSummary || (evt.pausedDates || []).join(', ')}
                            </div>
                          </div>

                          <div className="min-w-0 space-y-0.5">
                            <div className="text-[10px] uppercase font-black tracking-wider text-zinc-400">Performed By</div>
                            <div className="flex items-center gap-1.5 font-bold">
                              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isByCustomer ? 'bg-blue-600' : 'bg-[#134E26]'}`} />
                              <span className={isByCustomer ? 'text-blue-900' : 'text-[#134E26]'}>
                                {evt.performerName || (isByCustomer ? 'Customer' : 'Stuvvy Admin')}
                              </span>
                            </div>
                          </div>

                          <div className="min-w-0 space-y-0.5">
                            <div className="text-[10px] uppercase font-black tracking-wider text-zinc-400">End Date Adjustment</div>
                            <div className="font-mono text-zinc-700 font-bold break-words">
                              {evt.previousEndDate} ➔ <span className="text-[#102A18] font-black">{evt.revisedEndDate}</span>
                            </div>
                          </div>

                          <div className="min-w-0 text-zinc-600 italic text-[11px] break-words">
                            {evt.reason ? `"${evt.reason}"` : <span className="text-zinc-300">No reason specified</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        ) : adminNavScreen === 'delivery-management' ? (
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
        ) : adminNavScreen === 'attendance' ? (
          <AdminAttendanceTracker
            onShowToast={showToast}
            onStatsChange={(stats) => setAttendanceBadge(stats)}
          />
        ) : adminNavScreen === 'loyalty' ? (
          <AdminLoyaltyManager onShowToast={showToast} />
        ) : adminNavScreen === 'website-profile' ? (
          <AdminWebsiteSettings onShowToast={showToast} />
        ) : (
          <>
            {/* TOP HEADER: NORMAL STUVVY HEADING TYPOGRAPHY */}
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-[#EAE6DF] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-heading text-2xl sm:text-3xl text-zinc-950 font-black tracking-tight leading-none">
                    Stuvvy Kitchen Dispatch
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-[#EAF7EE] text-[#134E26] px-3 py-1 rounded-full border border-[#C9E7D2]">
                    Live Order Logs
                  </span>
                </div>

                <h1 className="text-xl sm:text-2xl font-black font-heading text-zinc-950 mt-1 tracking-tight">
                  Customer Meal Delivery Verification & Receipts
                </h1>
                <p className="text-xs text-zinc-500 font-medium mt-0.5">
                  Monitor real-time delivery logs, record customer handovers, and resolve delivery exceptions instantly.
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 self-start md:self-center flex-wrap">
                {/* EXCEL EXPORT DIRECT DOWNLOAD */}
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-black text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                  title="Download Excel / CSV Dispatch Sheet for this date"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>Export Excel</span>
                </button>

                {/* MANUAL REFRESH BUTTON */}
                <button
                  type="button"
                  onClick={async () => {
                    setRefreshing(true);
                    await Promise.all([fetchLogs(), fetchMealPauses()]);
                  }}
                  disabled={refreshing}
                  className="bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 font-bold text-xs px-3 py-2.5 rounded-xl transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="Refresh logs & meal pauses from server"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#134E26] ${refreshing ? 'animate-spin' : ''}`} />
                  <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
                </button>

                {onBackToApp && (
                  <button
                    type="button"
                    onClick={onBackToApp}
                    className="bg-zinc-950 hover:bg-zinc-800 text-white font-black text-xs px-4 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Customer App</span>
                  </button>
                )}
              </div>
            </div>

            {/* STATS OVERVIEW CARDS (6-CARD COMPREHENSIVE DISPATCH GRID) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {/* Total Scheduled */}
              <div className="bg-white/95 p-4 rounded-2xl border border-[#EAE6DF] shadow-2xs">
                <span className="font-mono text-[10px] sm:text-[11px] font-bold text-zinc-500 uppercase tracking-wider block">
                  TOTAL SCHEDULED
                </span>
                <div className="text-2xl font-black font-heading text-zinc-950 mt-1">
                  {showClosedPlans ? closedPlansCount : activePlansCount} <span className="text-xs text-zinc-400 font-normal">Plans ({targetQueueLogs.length} Meals)</span>
                </div>
                <div className="text-[10px] text-zinc-400 font-medium mt-0.5">
                  {showClosedPlans ? 'Closed Plans' : 'Active Queue'}
                </div>
              </div>

              {/* Delivered */}
              <div className="bg-emerald-50/80 p-4 rounded-2xl border border-emerald-200/90 shadow-2xs">
                <span className="font-mono text-[10px] sm:text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
                  DELIVERED
                </span>
                <div className="text-2xl font-black font-heading text-emerald-950 mt-1 flex items-baseline gap-1.5">
                  <span>{deliveredCount}</span>
                  <span className="text-xs font-bold text-emerald-700">({deliveredPercent}%)</span>
                </div>
                <div className="text-[10px] text-emerald-700 font-medium mt-0.5">Customer Confirmed</div>
              </div>

              {/* Out for Delivery */}
              <div className="bg-[#EAF7EE] p-4 rounded-2xl border border-[#C9E7D2] shadow-2xs">
                <span className="font-mono text-[10px] sm:text-[11px] font-bold text-[#1A5D30] uppercase tracking-wider block">
                  OUT FOR DELIVERY
                </span>
                <div className="text-2xl font-black font-heading text-[#102A18] mt-1">
                  {outForDeliveryCount}
                </div>
                <div className="text-[10px] text-[#134E26] font-medium mt-0.5">With Delivery Rider</div>
              </div>

              {/* Pending Dispatch */}
              <div className="bg-zinc-50 p-4 rounded-2xl border border-[#EAE6DF] shadow-2xs">
                <span className="font-mono text-[10px] sm:text-[11px] font-bold text-zinc-500 uppercase tracking-wider block">
                  PENDING
                </span>
                <div className="text-2xl font-black font-heading text-zinc-900 mt-1">
                  {pendingCount}
                </div>
                <div className="text-[10px] text-zinc-400 font-medium mt-0.5">In Kitchen Prep</div>
              </div>

              {/* Canceled / Paused */}
              <div className="bg-zinc-100/90 p-4 rounded-2xl border border-zinc-300 shadow-2xs">
                <span className="font-mono text-[10px] sm:text-[11px] font-bold text-zinc-700 uppercase tracking-wider block">
                  CANCELED
                </span>
                <div className="text-2xl font-black font-heading text-zinc-900 mt-1">
                  {canceledCount}
                </div>
                <div className="text-[10px] text-zinc-500 font-medium mt-0.5">Order Paused</div>
              </div>

              {/* Issues / Not Received */}
              <div className={`p-4 rounded-2xl border shadow-2xs ${notReceivedCount > 0 ? 'bg-red-50 border-red-300 text-red-950' : 'bg-zinc-50 border-[#EAE6DF] text-zinc-500'
                }`}>
                <span className={`font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider block ${notReceivedCount > 0 ? 'text-red-700 font-black' : 'text-zinc-500'}`}>
                  NOT RECEIVED
                </span>
                <div className={`text-2xl font-black font-heading mt-1 ${notReceivedCount > 0 ? 'text-red-700' : 'text-zinc-900'}`}>
                  {notReceivedCount}
                </div>
                <div className={`text-[10px] font-medium mt-0.5 ${notReceivedCount > 0 ? 'text-red-600 font-bold' : 'text-zinc-400'}`}>
                  {notReceivedCount > 0 ? 'Attention Needed' : 'Zero Issues'}
                </div>
              </div>
            </div>

            {/* FILTER & SEARCH BAR */}
            <div className="bg-white p-4 sm:p-5 rounded-3xl border border-[#EAE6DF] shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">

                {/* SEARCH INPUT */}
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by customer name, mobile (+91), plan, meal, or address..."
                    className="w-full pl-9 pr-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:border-[#134E26] focus:bg-white transition-all text-zinc-950"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* DATE PICKER & MEAL SESSION */}
                <div className="flex items-center gap-2.5 flex-wrap">
                  {/* QUICK DATE CONTROLS: PREV, DATE PICKER, NEXT, TODAY */}
                  <div className="flex items-center gap-1 bg-zinc-50 border border-zinc-200 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={handlePrevDay}
                      title="Previous Day"
                      className="w-7 h-7 rounded-lg hover:bg-zinc-200 text-zinc-600 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-1.5 px-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#134E26]" />
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="text-xs font-bold text-zinc-900 bg-transparent outline-none cursor-pointer"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleNextDay}
                      title="Next Day"
                      className="w-7 h-7 rounded-lg hover:bg-zinc-200 text-zinc-600 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={handleToday}
                      className="text-[10px] font-black uppercase px-2 py-1 rounded-md bg-[#EAF7EE] hover:bg-[#D5EEDF] text-[#134E26] transition-colors cursor-pointer"
                    >
                      Today
                    </button>
                  </div>

                  {/* Session buttons (Sunday automatically shows Lunch Only) */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {isSundayDate(selectedDate) && (
                      <span className="text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-1 rounded-lg">
                        Sunday • Lunch Only
                      </span>
                    )}
                    <div className="flex items-center bg-zinc-100 p-1 rounded-xl border border-zinc-200 text-xs font-bold">
                      {(isSundayDate(selectedDate)
                        ? (['All', 'Lunch'] as const)
                        : (['All', 'Breakfast', 'Lunch', 'Dinner'] as const)
                      ).map(session => (
                        <button
                          key={session}
                          onClick={() => setSelectedMealSession(session)}
                          className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${selectedMealSession === session
                            ? 'bg-[#134E26] text-white shadow-xs'
                            : 'text-zinc-600 hover:text-zinc-950'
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
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2 border-t border-zinc-100 text-xs">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 shrink-0">
                    Filter Status:
                  </span>

                  {[
                    { id: 'All', label: `All Orders (${targetQueueLogs.length})` },
                    { id: 'delivered', label: `✓ Delivered (${deliveredCount})` },
                    { id: 'out_for_delivery', label: `🚚 Out for Delivery (${outForDeliveryCount})` },
                    { id: 'pending', label: `⏳ Pending (${pendingCount})` },
                    { id: 'paused', label: `🚫 Canceled (${canceledCount})` },
                    { id: 'not_received', label: `⚠️ Not Received (${notReceivedCount})` },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      onClick={() => setSelectedStatusFilter(pill.id as any)}
                      className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${selectedStatusFilter === pill.id
                        ? 'bg-zinc-950 text-white shadow-xs'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                        }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                {/* ACTIVE DISPATCHES VS CLOSED PLANS TOGGLE */}
                <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowClosedPlans(false);
                      setSelectedStatusFilter('All');
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-black transition-all cursor-pointer ${!showClosedPlans
                      ? 'bg-[#134E26] text-white shadow-xs'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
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
                    className={`px-3 py-1 rounded-full text-xs font-black transition-all cursor-pointer ${showClosedPlans
                      ? 'bg-zinc-800 text-white shadow-xs'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                      }`}
                  >
                    Closed Plans ({closedPlansCount})
                  </button>
                </div>
              </div>
            </div>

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
                  {Array.from(
                    filteredLogs.reduce((acc, log) => {
                      const key = getLogPlanKey(log);
                      const list = acc.get(key) || [];
                      const existingIdx = list.findIndex(item => item.mealSession === log.mealSession);
                      if (existingIdx >= 0) {
                        if (log.status !== 'pending' && list[existingIdx].status === 'pending') {
                          list[existingIdx] = log;
                        }
                      } else {
                        list.push(log);
                      }
                      acc.set(key, list);
                      return acc;
                    }, new Map<string, DeliveryLogItem[]>())
                  ).map(([planKey, custLogs]) => {
                    const primary = custLogs[0];
                    const mealOrder: Record<string, number> = { Breakfast: 0, Lunch: 1, Dinner: 2 };
                    const sortedMeals = [...custLogs].sort(
                      (a, b) => (mealOrder[a.mealSession] ?? 9) - (mealOrder[b.mealSession] ?? 9)
                    );
                    const custDetails = customerDetailsMap.get(planKey);

                    return (
                      <div
                        key={planKey}
                        className="bg-white border border-[#EAE6DF] rounded-3xl p-4 sm:p-5 shadow-2xs space-y-4"
                      >
                        {/* CUSTOMER HEADER */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <span className="font-heading text-base sm:text-lg font-black text-zinc-950 tracking-tight">
                                {primary.customerName}
                              </span>
                              <span className="text-[10px] font-black uppercase bg-zinc-100 text-zinc-700 px-2 py-0.5 rounded-md border border-zinc-200">
                                {primary.planName} Plan
                              </span>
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
                              className="px-2.5 py-1.5 bg-zinc-950 text-white rounded-lg text-xs font-bold hover:bg-zinc-800 flex items-center gap-1 transition-all"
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
                        <div className="space-y-2.5">
                          {custDetails?.isCancelled ? (
                            <div className="bg-red-50/90 border border-red-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-900 font-bold">
                              <div className="flex items-center gap-2">
                                <Ban className="w-4 h-4 text-red-600 shrink-0" />
                                <span>{custDetails?.closeReason || 'Subscription status is CANCELLED. Kitchen dispatch permanently stopped.'}</span>
                              </div>
                              <span className="text-[10px] uppercase font-mono px-2.5 py-0.5 rounded-full bg-red-600 text-white shrink-0 self-start sm:self-center font-black">
                                CANCELLED
                              </span>
                            </div>
                          ) : custDetails?.isClosed ? (
                            <div className="bg-zinc-100/90 border border-zinc-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-zinc-600 font-bold">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>{custDetails?.closeReason || 'This plan is closed & fully delivered. No kitchen dispatch required.'}</span>
                              </div>
                              <span className="text-[10px] uppercase font-mono px-2.5 py-0.5 rounded-full bg-zinc-200 text-zinc-700 shrink-0 self-start sm:self-center font-black">
                                {custDetails?.closeReasonTag || 'Plan Closed'}
                              </span>
                            </div>
                          ) : custDetails?.isUpcoming ? (
                            <div className="bg-blue-50/90 border border-blue-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-blue-900 font-bold">
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                                <span>{custDetails?.upcomingReason || `Plan scheduled to start on ${custDetails?.startDate}. No delivery required for ${selectedDate}.`}</span>
                              </div>
                              <span className="text-[10px] uppercase font-mono px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 shrink-0 self-start sm:self-center font-black">
                                Upcoming Plan
                              </span>
                            </div>
                          ) : (() => {
                            const cleanCustMob = (primary.customerMobile || '').replace(/\D/g, '').slice(-10);
                            const custPauseState = customerPauseStates[cleanCustMob];
                            return isWholeDatePaused(custPauseState, selectedDate, custDetails?.requestedMeals);
                          })() ? (
                            (() => {
                              const cleanCustMob = (primary.customerMobile || '').replace(/\D/g, '').slice(-10);
                              const custPauseState = customerPauseStates[cleanCustMob];
                              const pauseDetail = custPauseState?.pausedDatesDetails?.find((d: any) => d.date === selectedDate);
                              const isByAdmin = pauseDetail?.performedBy === 'admin';
                              const pMeals = getPausedMealsForDate(custPauseState, selectedDate, custDetails?.requestedMeals);
                              return (
                                <div className="bg-[#EAF7EE] border border-[#C9E7D2] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#134E26] font-bold">
                                  <div className="flex items-center gap-2">
                                    <PauseCircle className="w-4 h-4 text-[#134E26] shrink-0" />
                                    <span>
                                      All Meals Paused for {selectedDate} ({formatPausedMealsSummary(pMeals, selectedDate, custDetails?.requestedMeals)}).
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[10px] uppercase font-mono px-2.5 py-0.5 rounded-full bg-[#D5EEDF] text-[#102A18] shrink-0 font-black">
                                      {isByAdmin ? 'Paused by Admin' : 'Paused by Customer'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleQuickUnpause(primary.customerMobile, [selectedDate])}
                                      className="text-[10px] bg-emerald-700 hover:bg-emerald-800 text-white font-black px-2.5 py-1 rounded-md cursor-pointer transition-all inline-flex items-center gap-1"
                                    >
                                      <PlayCircle className="w-3 h-3" />
                                      <span>Unpause Day</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActivePauseCustomer({
                                          name: primary.customerName,
                                          mobile: primary.customerMobile,
                                          planName: primary.planName,
                                          startDate: custDetails?.startDate || selectedDate,
                                          endDate: custDetails?.endDate || selectedDate,
                                          durationDays: custDetails?.durationDays || 30,
                                          requestedMeals: custDetails?.requestedMeals,
                                        });
                                        setShowAdminPauseModal(true);
                                      }}
                                      className="text-[10px] bg-[#134E26] hover:bg-[#0E3A1C] text-white font-bold px-2.5 py-1 rounded-md cursor-pointer transition-all"
                                    >
                                      Manage Pause
                                    </button>
                                  </div>
                                </div>
                              );
                            })()
                          ) : (
                            <>
                              {(() => {
                                const cleanCustMob = (primary.customerMobile || '').replace(/\D/g, '').slice(-10);
                                const custPauseState = customerPauseStates[cleanCustMob];
                                const pausedMealsToday = getPausedMealsForDate(custPauseState, selectedDate, custDetails?.requestedMeals);
                                if (pausedMealsToday.length === 0) return null;
                                return (
                                  <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 flex-wrap text-[11px] text-amber-950 font-bold">
                                    <span>
                                      Paused Today: <strong>{pausedMealsToday.join(', ')}</strong> (Excluded from active dispatch)
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActivePauseCustomer({
                                          name: primary.customerName,
                                          mobile: primary.customerMobile,
                                          planName: primary.planName,
                                          startDate: custDetails?.startDate || selectedDate,
                                          endDate: custDetails?.endDate || selectedDate,
                                          durationDays: custDetails?.durationDays || 30,
                                          requestedMeals: custDetails?.requestedMeals,
                                        });
                                        setShowAdminPauseModal(true);
                                      }}
                                      className="text-[10px] bg-amber-200 hover:bg-amber-300 text-amber-950 px-2 py-0.5 rounded font-black cursor-pointer"
                                    >
                                      Modify / Unpause
                                    </button>
                                  </div>
                                );
                              })()}
                              {sortedMeals.map((log) => {
                              const isDelivered = log.status === 'delivered';
                              const isOutForDelivery = log.status === 'out_for_delivery';
                              const isPending = log.status === 'pending';
                              const isNotReceived = log.status === 'not_received';

                              return (
                                <div
                                  key={log.id}
                                  className={`rounded-2xl border p-3 sm:px-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-all ${isNotReceived
                                    ? 'bg-red-50 border-red-200 text-red-950'
                                    : isDelivered
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                                      : 'bg-zinc-50/70 border-[#EAE6DF]'
                                    }`}
                                >
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-xs font-black uppercase tracking-wider text-zinc-900 min-w-[76px]">
                                        {log.mealSession}
                                      </span>

                                      {isDelivered && (
                                        <span className="text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full border border-emerald-300 flex items-center gap-1">
                                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                          <span>Delivered ({log.deliveredAt || 'Confirmed'})</span>
                                        </span>
                                      )}
                                      {isOutForDelivery && (
                                        <span className="text-[10px] font-black uppercase bg-[#EAF7EE] text-[#134E26] px-2.5 py-0.5 rounded-full border border-[#C9E7D2] flex items-center gap-1">
                                          <Truck className="w-3 h-3 text-[#134E26]" />
                                          <span>Out for Delivery</span>
                                        </span>
                                      )}
                                      {isPending && (
                                        <span className="text-[10px] font-bold bg-white text-zinc-600 px-2.5 py-0.5 rounded-full border border-zinc-200 flex items-center gap-1">
                                          <Clock className="w-3 h-3 text-zinc-500" />
                                          <span>Pending</span>
                                        </span>
                                      )}
                                      {isNotReceived && (
                                        <span className="text-[10px] font-black uppercase bg-red-100 text-red-800 px-2.5 py-0.5 rounded-full border border-red-300 flex items-center gap-1">
                                          <AlertTriangle className="w-3 h-3 text-red-600" />
                                          <span>Not Delivered</span>
                                        </span>
                                      )}
                                      {log.status === 'paused' && (
                                        <span className="text-[10px] font-black uppercase bg-zinc-200 text-zinc-800 px-2.5 py-0.5 rounded-full border border-zinc-300 flex items-center gap-1">
                                          <Ban className="w-3 h-3 text-zinc-600" />
                                          <span>Canceled</span>
                                        </span>
                                      )}
                                    </div>

                                    {log.issueReason && isNotReceived && (
                                      <div className="text-[11px] text-red-700 font-semibold">
                                        Reason: {log.issueReason}
                                      </div>
                                    )}
                                  </div>

                                  {/* PER-MEAL STATUS BUTTONS (CHANGEABLE & REVERSIBLE) */}
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateStatus(log, 'delivered')}
                                      title={isDelivered ? "Active (Click again to revert back to Pending)" : "Mark as Delivered"}
                                      className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap ${isDelivered
                                        ? 'bg-emerald-600 text-white ring-2 ring-emerald-300'
                                        : 'bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                                        }`}
                                    >
                                      <Check className="w-3.5 h-3.5 stroke-[3] shrink-0" />
                                      <span>Delivered</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleUpdateStatus(log, 'out_for_delivery')}
                                      title={isOutForDelivery ? "Active (Click again to revert back to Pending)" : "Mark as Out for Delivery"}
                                      className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap ${isOutForDelivery
                                        ? 'bg-[#134E26] text-white ring-2 ring-[#B8E6C5]'
                                        : 'bg-white hover:bg-[#DCF1E3] text-[#134E26] border border-[#C9E7D2]'
                                        }`}
                                    >
                                      <Truck className="w-3.5 h-3.5 shrink-0" />
                                      <span>Out</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveIssueLog(log);
                                        setIssueReasonInput(log.issueReason || '');
                                      }}
                                      title="Report Delivery Issue"
                                      className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap ${isNotReceived
                                        ? 'bg-red-600 text-white'
                                        : 'bg-white hover:bg-red-100 text-red-800 border border-red-200'
                                        }`}
                                    >
                                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                      <span>Not Delivered</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleUpdateStatus(log, 'paused', 'Order paused or canceled by customer/admin')}
                                      title={log.status === 'paused' ? "Active (Click again to revert back to Pending)" : "Mark as Canceled"}
                                      className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap ${log.status === 'paused'
                                        ? 'bg-zinc-800 text-white'
                                        : 'bg-white hover:bg-zinc-200 text-zinc-700 border border-zinc-200'
                                        }`}
                                    >
                                      <Ban className="w-3.5 h-3.5 shrink-0" />
                                      <span>Canceled</span>
                                    </button>

                                    {/* ONE-CLICK REVERT / RESET BUTTON (IF MISTAKENLY CLICKED) */}
                                    {log.status !== 'pending' && (
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateStatus(log, 'pending')}
                                        title="Mistakenly clicked? Click to reset back to Pending"
                                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border border-zinc-200 shadow-2xs"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5 text-zinc-500" />
                                        <span className="hidden sm:inline">Reset</span>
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
        {/* 4. ISSUE / NOT RECEIVED MODAL                                             */}
        {/* ========================================================================= */}
        {activeIssueLog && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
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
                    <span>1. Subscription Information</span>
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
                      <span className="font-bold text-zinc-900">{item.currentPlan.purchaseDate || 'Payment Verified'}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                      <span className="text-[10px] text-zinc-400 block font-bold uppercase">Delivery Start Date</span>
                      <span className="font-bold text-zinc-900">{item.currentPlan.startDate}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                      <span className="text-[10px] text-zinc-400 block font-bold uppercase">Original End Date</span>
                      <span className="font-bold text-zinc-900">{item.currentPlan.endDate}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                      <span className="text-[10px] text-emerald-800 block font-bold uppercase">Current End Date</span>
                      <span className="font-black text-emerald-950 flex items-center gap-1">
                        {revisedEndDate}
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
                        {item.currentPlan.paymentAmount ? (item.currentPlan.paymentAmount.includes('₹') ? item.currentPlan.paymentAmount : `₹${item.currentPlan.paymentAmount}`) : '₹2500'} ({item.currentPlan.paymentStatus || 'PAID'})
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                      <span className="text-[10px] text-zinc-400 block font-bold uppercase">Subscription Status</span>
                      <span className={`font-black ${item.isCancelled ? 'text-red-700 uppercase' : 'text-zinc-900 capitalize'}`}>
                        {item.isCancelled ? 'CANCELLED' : totalPausedDays > 0 ? 'Active (Paused Extended)' : 'Active & Running'}
                      </span>
                    </div>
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
                    <span>2. Meal Pause Information</span>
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
                                  <span className="font-mono font-black text-[#134E26]">{detail.date}</span>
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
                    <span>3. Subscription Extension Information</span>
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
                          className="bg-[#134E26] hover:bg-[#0E3A1C] text-white font-black text-xs px-4 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                        >
                          <PauseCircle className="w-4 h-4 text-[#B8E6C5]" />
                          <span>Manage Meal Pauses</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const custToCancel = {
                              name: item.name,
                              mobile: item.mobile,
                              planName: item.currentPlan.name,
                              startDate: item.currentPlan.startDate,
                              endDate: item.currentPlan.endDate,
                              paidAmount: item.currentPlan.paymentAmount,
                              hasInsulatedLunchBox: item.currentPlan.hasInsulatedLunchBox,
                              lunchBoxDeposit: item.currentPlan.lunchBoxDeposit,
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
                  </div>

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
        {/* 8. ASSIGN DELIVERY EXECUTIVE MODAL                                        */}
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

      </StuvvySidebarShell>
    </div>
  );
};

