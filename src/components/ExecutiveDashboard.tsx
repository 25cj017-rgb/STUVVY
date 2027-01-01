'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Truck,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  RefreshCw,
  Calendar,
  Key,
  Lock,
  Utensils,
  Package,
  RotateCcw,
  UserCheck,
  LogIn,
  Eye,
  EyeOff,
  FileText,
  X,
  Navigation,
  Radio,
  CheckSquare,
  Square,
  Filter,
  Wallet,
  Fuel,
  Bell,
  LayoutDashboard,
  Coffee,
  Moon,
  CalendarCheck2,
  ClipboardList,
  Users,
  History,
  User,
  HelpCircle,
  MessageSquare,
  ExternalLink,
  CheckCheck,
  ArrowRight,
} from 'lucide-react';
import type { ExecutiveDeliveryCardItem } from '@/app/api/executive/dashboard/route';
import type { DeliveryLogItem } from '@/app/api/admin/delivery-logs/route';
import {
  getExecutiveNotificationDisplayLabel,
  type ExecutiveNotificationItem,
} from '@/utils/adminNotificationTypes';
import { isSundayDate } from '@/utils/mealScheduleUtils';
import { formatStandardDate } from '@/utils/subscriptionUtils';
import { ExecutivePayrollSection, ExecutivePayrollPayload } from './ExecutivePayrollSection';
import { ExecutiveAttendanceCalendar } from './ExecutiveAttendanceCalendar';
import {
  formatLeaveTypeLabel,
  getGovernmentHolidayForDate,
  MONTHLY_PAID_LEAVE_QUOTA,
  type ExecutiveLeaveType,
} from '@/utils/executivePayrollUtils';
import { StuvvySidebarShell, SidebarNavItem } from './StuvvySidebarShell';
import {
  shouldPromptForDeliveryTime,
  getMealTimePresets,
  getDefaultTime24ForMeal,
  formatTime24ToDisplay12,
  formatDisplay12ToTime24,
  getCurrentIstTimeDisplay,
} from '@/utils/deliveryTimePrompt';

export interface AuthenticatedExecutive {
  id: string;
  name: string;
  mobile: string;
  areas: string[];
  lastLoginAt?: string;
}

interface ExecutiveLoginFormProps {
  onLoginSuccess: (exec: AuthenticatedExecutive) => void;
  onSwitchToCustomer?: () => void;
  onSwitchToAdmin?: () => void;
  compact?: boolean;
}

export const ExecutiveLoginForm: React.FC<ExecutiveLoginFormProps> = ({
  onLoginSuccess,
  onSwitchToCustomer,
  onSwitchToAdmin,
  compact = false,
}) => {
  const [accessCode, setAccessCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessCode.trim()) {
      setErrorMsg('Please enter your permanent Access Code.');
      return;
    }

    try {
      setLoading(true);
      setErrorMsg('');
      const res = await fetch('/api/executive/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessCode: accessCode.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.executive) {
        onLoginSuccess(data.executive);
      } else {
        setErrorMsg(data.error || 'Invalid Access Code');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error while verifying code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={compact ? 'space-y-4 text-left' : 'space-y-5 text-center'}>
      <div className="bg-[#EEF6F1] border border-[#C4DFCF] rounded-2xl p-3.5 text-left">
        <div className="text-[11px] font-black text-[#144D2E] uppercase tracking-wider flex items-center gap-1.5">
          <Truck className="w-3.5 h-3.5 text-[#144D2E]" />
          <span>Delivery Executive Access</span>
        </div>
        <p className="text-[11px] text-[#355E47] font-medium mt-0.5">
          Sign in with your Access Code to view deliveries, GPS &amp; payslips.
        </p>
      </div>

      {errorMsg && (
        <div className="py-2.5 px-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-xs font-black text-center">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="text-left">
          <label className="block text-[11px] font-bold text-[#4F5E56] mb-1.5 uppercase tracking-wider">
            Permanent Access Code
          </label>
          <div className="relative">
            <Key className="w-4 h-4 text-[#144D2E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showCode ? 'text' : 'password'}
              autoFocus
              required
              value={accessCode}
              onChange={(e) => {
                setAccessCode(e.target.value.toUpperCase());
                setErrorMsg('');
              }}
              placeholder="e.g. STV-4K9M2B"
              className="w-full pl-10 pr-10 py-3 bg-[#FAF6EE]/70 border border-[#DFD4BE] rounded-2xl text-sm font-mono font-black tracking-wider text-[#0B261A] uppercase placeholder:text-[#7D8B83] focus:outline-none focus:bg-white focus:border-[#144D2E] transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowCode(!showCode)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D8B83] hover:text-[#0B261A] cursor-pointer"
              title={showCode ? 'Hide code' : 'Show code'}
            >
              {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="group w-full min-h-[48px] pl-5 pr-2 py-1.5 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white font-bold text-sm shadow-[0_12px_28px_-10px_rgba(20,77,46,0.42)] transition-all flex items-center justify-between cursor-pointer disabled:opacity-50"
        >
          <span className="inline-flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#F7D774]" />
            <span>{loading ? 'Verifying Access Code...' : 'Sign In as Delivery Executive'}</span>
          </span>
          <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
            <ArrowRight className="w-4 h-4" />
          </span>
        </button>
      </form>

      {(onSwitchToCustomer || onSwitchToAdmin) && (
        <div className="flex items-center justify-center gap-4 pt-1 text-[11px] font-bold text-[#4D6155]">
          {onSwitchToCustomer && (
            <button
              type="button"
              onClick={onSwitchToCustomer}
              className="hover:text-[#0B261A] underline cursor-pointer"
            >
              Customer Login
            </button>
          )}
          {onSwitchToAdmin && (
            <button
              type="button"
              onClick={onSwitchToAdmin}
              className="hover:text-[#144D2E] underline cursor-pointer"
            >
              Admin Login
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export type ExecutiveNavScreen =
  | 'dashboard'
  | 'deliveries'
  | 'customers'
  | 'attendance'
  | 'profile';

export type ExecutiveDeliveryTab =
  | 'all'
  | 'breakfast'
  | 'lunch'
  | 'dinner'
  | 'pending'
  | 'completed'
  | 'failed'
  | 'history'
  | 'customers';

interface AssignedCustomerEntry {
  customerKey: string;
  customerName: string;
  customerMobile: string;
  deliveryAddress: string;
  area: string;
  planName: string;
  subscribedMeals: Array<'Breakfast' | 'Lunch' | 'Dinner'>;
  subscriptionStatus: string;
  validTill: string;
  isClosed?: boolean;
  closedReason?: 'expired' | 'cancelled' | null;
}

interface ExecutiveDashboardProps {
  executive: AuthenticatedExecutive;
  onLogout: () => void;
  onSessionExpired?: () => void;
}

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({
  executive,
  onLogout,
  onSessionExpired,
}) => {
  const [selectedDate, _setSelectedDate] = useState<string>(() => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    return `${y}-${m}-${d}`;
  });
  const setSelectedDate = (nextDate: string) => {
    _setSelectedDate(nextDate);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem(`stuvvy_exec_selected_date_${executive.id}`, nextDate);
      } catch {}
    }
  };

  const [activeNav, _setActiveNav] = useState<ExecutiveNavScreen>('dashboard');
  const [deliveryTab, setDeliveryTab] = useState<ExecutiveDeliveryTab>('all');
  const [deliveryViewStyle, setDeliveryViewStyle] = useState<'cards' | 'table' | 'focus'>('cards');
  const [focusIndex, setFocusIndex] = useState<number>(0);
  const [skippedFocusIds, setSkippedFocusIds] = useState<string[]>([]);
  const [profileSubSection, setProfileSubSection] = useState<'salary' | 'petrol' | 'notifications' | 'support'>('salary');
  const setActiveNav = (nextScreen: ExecutiveNavScreen) => {
    _setActiveNav(nextScreen);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem(`stuvvy_exec_nav_screen_${executive.id}`, nextScreen);
      } catch {}
    }
  };

  // Restore Executive sub-screen & selectedDate cleanly across refresh (and map legacy screen IDs)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedNav = sessionStorage.getItem(`stuvvy_exec_nav_screen_${executive.id}`);
      if (savedNav) {
        if (savedNav === 'dashboard' || savedNav === 'deliveries' || savedNav === 'attendance' || savedNav === 'profile') {
          _setActiveNav(savedNav);
        } else if (savedNav === 'customers' || savedNav === 'assigned-orders') {
          _setActiveNav('deliveries');
          setDeliveryTab('customers');
        } else if (savedNav === 'today-deliveries') {
          _setActiveNav('deliveries');
          setDeliveryTab('all');
        } else if (['breakfast', 'lunch', 'dinner', 'pending', 'completed', 'failed', 'history'].includes(savedNav)) {
          _setActiveNav('deliveries');
          setDeliveryTab(savedNav as ExecutiveDeliveryTab);
        } else if (savedNav === 'notifications') {
          _setActiveNav('profile');
          setProfileSubSection('notifications');
        } else if (savedNav === 'support') {
          _setActiveNav('profile');
          setProfileSubSection('support');
        }
      }
      const savedDate = sessionStorage.getItem(`stuvvy_exec_selected_date_${executive.id}`);
      if (savedDate && /^\d{4}-\d{2}-\d{2}$/.test(savedDate)) {
        _setSelectedDate(savedDate);
      }
    } catch {}
  }, [executive.id]);
  // Attendance regularisation form state (when executive missed check-in / check-out)
  const [showRegulariseForm, setShowRegulariseForm] = useState(false);
  const [regDate, setRegDate] = useState<string>(() => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    return `${y}-${m}-${d}`;
  });
  const [regStatus, setRegStatus] = useState<'present' | 'half_day'>('present');
  const [regCheckIn24, setRegCheckIn24] = useState<string>('07:30');
  const [regCheckOut24, setRegCheckOut24] = useState<string>('');
  const [regNote, setRegNote] = useState<string>('');
  const [regSubmitting, setRegSubmitting] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deliveries, setDeliveries] = useState<ExecutiveDeliveryCardItem[]>([]);
  const [assignedCustomers, setAssignedCustomers] = useState<AssignedCustomerEntry[]>([]);
  const [historyLogs, setHistoryLogs] = useState<DeliveryLogItem[]>([]);
  const [attendanceHistory, setAttendanceHistory] = useState<any[]>([]);
  const [customerStatusFilter, setCustomerStatusFilter] = useState<'all' | 'active' | 'closed'>('all');
  const [metrics, setMetrics] = useState({
    totalAssigned: 0,
    pending: 0,
    completed: 0,
    cancelled: 0,
    notDelivered: 0,
    totalCustomers: 0,
    activeCustomers: 0,
    closedCustomers: 0,
    totalMealsDelivered: 0,
  });
  const [attendance, setAttendance] = useState<any | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [toastIsError, setToastIsError] = useState(false);

  // Delivery remark / failure modals
  const [notDeliveredCard, setNotDeliveredCard] = useState<ExecutiveDeliveryCardItem | null>(null);
  const [issueReason, setIssueReason] = useState('');
  const [deliveredRemarkCard, setDeliveredRemarkCard] = useState<ExecutiveDeliveryCardItem | null>(null);
  const [deliveredRemarkText, setDeliveredRemarkText] = useState('');
  const [deliveredTime24, setDeliveredTime24] = useState<string>('');
  const [showBulkTimeModal, setShowBulkTimeModal] = useState<boolean>(false);
  const [bulkTime24, setBulkTime24] = useState<string>('13:15');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const execWriteQueueRef = useRef<Promise<void>>(Promise.resolve());
  const activeWriteCountRef = useRef<number>(0);

  // Batch multi-select & filters
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [mealScopeFilter, setMealScopeFilter] = useState<'all' | 'single' | 'multi'>('all');

  // Payroll + Petrol + Executive Notifications
  const [payrollData, setPayrollData] = useState<ExecutivePayrollPayload | null>(null);
  const [payrollLoading, setPayrollLoading] = useState(true);
  const [execNotifications, setExecNotifications] = useState<ExecutiveNotificationItem[]>([]);
  const [execUnreadCount, setExecUnreadCount] = useState(0);

  // Live GPS location sharing state
  const [isSharingLocation, setIsSharingLocation] = useState(false);
  const [gpsStarting, setGpsStarting] = useState(false);
  const [lastPingAt, setLastPingAt] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState('');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [highlightAttendance, setHighlightAttendance] = useState(false);
  const [showGpsCheckInPromptModal, setShowGpsCheckInPromptModal] = useState(false);
  const [gpsCheckInLoading, setGpsCheckInLoading] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const wakeLockRef = useRef<any>(null);
  const lastSentAtRef = useRef<number>(0);

  const currentMealContext: 'Breakfast' | 'Lunch' | 'Dinner' =
    activeNav === 'deliveries' && deliveryTab === 'breakfast'
      ? 'Breakfast'
      : activeNav === 'deliveries' && deliveryTab === 'lunch'
      ? 'Lunch'
      : activeNav === 'deliveries' && deliveryTab === 'dinner'
      ? 'Dinner'
      : new Date().getHours() < 11
      ? 'Breakfast'
      : new Date().getHours() < 17
      ? 'Lunch'
      : 'Dinner';
  const currentMealRef = useRef(currentMealContext);
  useEffect(() => {
    currentMealRef.current = currentMealContext;
  }, [currentMealContext]);

  const showToast = (msg: string, isError = false) => {
    setToastMsg(msg);
    setToastIsError(isError);
    setTimeout(() => {
      setToastMsg('');
      setToastIsError(false);
    }, isError ? 4200 : 3200);
  };

  const fetchDashboard = async (silent = false) => {
    if (silent && activeWriteCountRef.current > 0) return;
    try {
      const res = await fetch(`/api/executive/dashboard?date=${selectedDate}&t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json();
      if (data.success) {
        if (silent && activeWriteCountRef.current > 0) return;
        setDeliveries(data.deliveries || []);
        setAssignedCustomers(data.assignedCustomers || []);
        setHistoryLogs(data.historyLogs || []);
        setAttendanceHistory(data.attendanceHistory || []);
        setMetrics(
          data.metrics || {
            totalAssigned: 0,
            pending: 0,
            completed: 0,
            cancelled: 0,
            notDelivered: 0,
          }
        );
        setAttendance(data.attendance || null);
      }
    } catch (err) {
      if (!silent) console.warn('Error loading executive dashboard:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchPayroll = async () => {
    try {
      const res = await fetch('/api/executive/payroll', { cache: 'no-store' });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json();
      if (data.success) {
        setPayrollData(data);
        if (
          data.petrolCycle?.isReminderDue &&
          typeof window !== 'undefined' &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          const notifKey = `stuvvy_petrol_notif_${executive.id}_${data.petrolCycle.effectiveNextDateIso}`;
          if (!localStorage.getItem(notifKey)) {
            try {
              new Notification('Stuvvy: 15-Day Petrol Bill Due', {
                body: data.petrolCycle.reminderMessage,
                icon: '/icon-192.png',
              });
              localStorage.setItem(notifKey, '1');
            } catch {}
          }
        }
      }
    } catch (err) {
      console.warn('Error loading executive payroll:', err);
    } finally {
      setPayrollLoading(false);
    }
  };

  const fetchExecNotifications = async () => {
    try {
      const res = await fetch('/api/executive/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setExecNotifications(data.notifications || []);
        setExecUnreadCount(Number(data.unreadCount || 0));
      }
    } catch {}
  };

  useEffect(() => {
    setLoading(true);
    fetchDashboard(false);
  }, [selectedDate]);

  useEffect(() => {
    fetchPayroll();
    fetchExecNotifications();
    const pollTimer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchDashboard(true);
        fetchExecNotifications();
      }
    }, 12000);
    const handleForegroundRefresh = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        fetchDashboard(true);
        fetchExecNotifications();
      }
    };
    window.addEventListener('focus', handleForegroundRefresh);
    document.addEventListener('visibilitychange', handleForegroundRefresh);
    return () => {
      clearInterval(pollTimer);
      window.removeEventListener('focus', handleForegroundRefresh);
      document.removeEventListener('visibilitychange', handleForegroundRefresh);
    };
  }, [executive.id, selectedDate]);

  // GPS Logic
  const sendLocationPing = async (lat: number, lng: number, accuracy?: number, speed?: number | null) => {
    try {
      const res = await fetch('/api/executive/location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat,
          lng,
          accuracy,
          speed,
          mealSession: currentMealRef.current,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data?.code === 'CHECK_IN_REQUIRED') {
        setGpsError(data.error || 'Please mark Check In first before starting Live GPS.');
        showToast('Please mark Check In first to start Live GPS.');
        stopLocationSharing(false);
        return;
      }
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      if (res.ok && data.success) {
        setLastPingAt(data.location?.updatedAt || new Date().toISOString());
        setGpsError('');
      }
    } catch {}
  };

  const stopLocationSharing = async (notifyServer = true) => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch {}
      wakeLockRef.current = null;
    }
    setIsSharingLocation(false);
    setGpsStarting(false);

    if (notifyServer) {
      try {
        await fetch('/api/executive/location', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'stop', mealSession: currentMealRef.current }),
        });
        showToast('Live GPS sharing stopped.');
      } catch {}
    }
  };

  const hasCheckedIn = Boolean(
    attendance &&
      (attendance.status === 'present' || attendance.status === 'half_day') &&
      !attendance.checkOutTime
  );

  const startLocationSharing = async (overrideCheckedIn = false) => {
    if (!hasCheckedIn && !overrideCheckedIn) {
      const msg = 'Check In required: Please mark Check In first before starting Live GPS.';
      setGpsError(msg);
      showToast(msg);
      setShowGpsCheckInPromptModal(true);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('GPS location is not supported in this browser.');
      return;
    }
    setGpsStarting(true);
    setGpsError('');
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    try {
      const navAny = navigator as any;
      if (navAny.wakeLock?.request) {
        wakeLockRef.current = await navAny.wakeLock.request('screen');
      }
    } catch {}
    lastSentAtRef.current = 0;

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy, speed } = pos.coords;
        setGpsCoords({ lat: latitude, lng: longitude, accuracy: accuracy ? Math.round(accuracy) : undefined });
        setIsSharingLocation(true);
        setGpsStarting(false);
        setGpsError('');
        const now = Date.now();
        if (now - lastSentAtRef.current >= 12000) {
          lastSentAtRef.current = now;
          sendLocationPing(latitude, longitude, accuracy, speed);
        }
      },
      (err) => {
        setGpsStarting(false);
        if (err.code === 1) {
          setGpsError('Location permission denied. Enable GPS access in browser settings.');
          stopLocationSharing(false);
        } else if (err.code === 2) {
          setGpsError('GPS signal unavailable right now. Move outdoors and retry.');
        } else {
          setGpsError('GPS timeout. Retrying automatically.');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
    );
  };

  useEffect(() => {
    fetch('/api/executive/location', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data.location) {
          setLastPingAt(data.location.updatedAt);
          setGpsCoords({
            lat: data.location.lat,
            lng: data.location.lng,
            accuracy: data.location.accuracy,
          });
          if (data.freshness === 'live' && data.location.isSharing) {
            setIsSharingLocation(true);
          }
        }
      })
      .catch(() => {});

    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (wakeLockRef.current) {
        wakeLockRef.current.release?.().catch(() => {});
      }
    };
  }, []);

  const isSelectedSunday = useMemo(() => isSundayDate(selectedDate), [selectedDate]);

  const mealCounts = useMemo(
    () => ({
      Breakfast: deliveries.filter((d) => d.mealSession === 'Breakfast').length,
      Lunch: deliveries.filter((d) => d.mealSession === 'Lunch').length,
      Dinner: deliveries.filter((d) => d.mealSession === 'Dinner').length,
    }),
    [deliveries]
  );

  const visibleDeliveriesForNav = useMemo(() => {
    let base = deliveries;
    if (deliveryTab === 'breakfast') base = deliveries.filter((d) => d.mealSession === 'Breakfast');
    else if (deliveryTab === 'lunch') base = deliveries.filter((d) => d.mealSession === 'Lunch');
    else if (deliveryTab === 'dinner') base = deliveries.filter((d) => d.mealSession === 'Dinner');
    else if (deliveryTab === 'completed') base = deliveries.filter((d) => d.status === 'delivered');
    else if (deliveryTab === 'pending')
      base = deliveries.filter((d) => d.status === 'pending' || d.status === 'out_for_delivery');
    else if (deliveryTab === 'failed') base = deliveries.filter((d) => d.status === 'not_received');

    return base.filter((d) => {
      if (areaFilter !== 'ALL' && d.area !== areaFilter) return false;
      const mealCount = d.subscribedMeals?.length || 3;
      if (mealScopeFilter === 'single' && mealCount !== 1) return false;
      if (mealScopeFilter === 'multi' && mealCount < 2) return false;
      return true;
    });
  }, [deliveries, deliveryTab, areaFilter, mealScopeFilter]);

  useEffect(() => {
    setSelectedIds([]);
  }, [activeNav, deliveryTab, selectedDate]);

  useEffect(() => {
    setAreaFilter('ALL');
  }, [selectedDate]);

  const availableAreas = useMemo(() => {
    const set = new Set<string>();
    for (const d of deliveries) {
      if (d.area) set.add(d.area);
    }
    return Array.from(set).sort();
  }, [deliveries]);

  const formattedDateDisplay = useMemo(() => {
    try {
      const [y, m, d] = selectedDate.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      return dt.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return selectedDate;
    }
  }, [selectedDate]);

  const selectedHoliday = useMemo(
    () => getGovernmentHolidayForDate(selectedDate, payrollData?.holidays),
    [selectedDate, payrollData?.holidays]
  );

  const attendanceLabel = attendance
    ? attendance.status === 'present'
      ? attendance.checkOutTime
        ? `Checked Out (${attendance.checkOutTime})`
        : `Present • In ${attendance.checkInTime || ''}`
      : attendance.status === 'half_day'
      ? `Half Day • ${attendance.checkInTime || ''}`
      : selectedHoliday
      ? `Paid Holiday (${selectedHoliday.name})`
      : 'Marked Absent'
    : selectedHoliday
    ? `Paid Government Holiday: ${selectedHoliday.name} (Paid Working)`
    : 'Not Marked Yet';

  const handleSelfAttendance = async (action: 'check_in' | 'check_out' | 'half_day'): Promise<boolean> => {
    try {
      const res = await fetch('/api/executive/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'attendance',
          date: selectedDate,
          action,
          shift: 'Full Day',
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return false;
      }
      const data = await res.json();
      if (data.success) {
        setAttendance(data.attendance);
        showToast(data.message || 'Attendance marked & saved.');
        fetchDashboard();
        if (action === 'check_in' || action === 'half_day') {
          setGpsError('');
          setHighlightAttendance(false);
        } else if (action === 'check_out' && (isSharingLocation || watchIdRef.current !== null)) {
          await stopLocationSharing(true).catch(() => {});
        }
        return true;
      } else {
        showToast(data.error || 'Could not update attendance');
        return false;
      }
    } catch (err: any) {
      showToast(err.message || 'Network error');
      return false;
    }
  };

  const handleCheckInAndStartGps = async () => {
    setGpsCheckInLoading(true);
    try {
      const ok = hasCheckedIn ? true : await handleSelfAttendance('check_in');
      if (ok) {
        setShowGpsCheckInPromptModal(false);
        await startLocationSharing(true);
      }
    } finally {
      setGpsCheckInLoading(false);
    }
  };

  const todayIstStr = useMemo(() => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    return `${y}-${m}-${d}`;
  }, []);

  const handleApplyLeave = async (
    dateIso: string,
    leaveType: ExecutiveLeaveType,
    reason: string,
    meta?: { receiptNote?: string; receiptFileName?: string; receiptDataUrl?: string }
  ) => {
    try {
      const res = await fetch('/api/executive/payroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'apply_leave',
          date: dateIso,
          leaveType,
          reason,
          receiptNote: meta?.receiptNote,
          receiptFileName: meta?.receiptFileName,
          receiptDataUrl: meta?.receiptDataUrl,
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json();
      if (data.success) {
        showToast(data.message || 'Leave request submitted for Admin approval.');
        await fetchPayroll();
      } else {
        showToast(data.error || 'Could not submit leave request.');
      }
    } catch {
      showToast('Network error submitting leave request.');
    }
  };

  const handleEditLeave = async (
    leaveId: string,
    dateIso: string,
    leaveType: ExecutiveLeaveType,
    reason: string,
    meta?: { receiptNote?: string; receiptFileName?: string; receiptDataUrl?: string }
  ) => {
    try {
      const res = await fetch('/api/executive/payroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'edit_leave',
          leaveId,
          date: dateIso,
          leaveType,
          reason,
          receiptNote: meta?.receiptNote,
          receiptFileName: meta?.receiptFileName,
          receiptDataUrl: meta?.receiptDataUrl,
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json();
      if (data.success) {
        showToast(data.message || 'Leave request updated.');
        await fetchPayroll();
      } else {
        showToast(data.error || 'Could not update leave request.');
      }
    } catch {
      showToast('Network error updating leave request.');
    }
  };

  const handleRegulariseAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regDate) {
      showToast('Please select the date to regularise.');
      return;
    }
    if (regDate > todayIstStr) {
      showToast('Future dates cannot be regularised.');
      return;
    }
    const formattedIn = formatTime24ToDisplay12(regCheckIn24) || '7:30 AM';
    const formattedOut = regCheckOut24 ? formatTime24ToDisplay12(regCheckOut24) : undefined;

    try {
      setRegSubmitting(true);
      const res = await fetch('/api/executive/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'attendance',
          action: 'regularise',
          date: regDate,
          regulariseStatus: regStatus,
          customCheckInTime: formattedIn,
          customCheckOutTime: formattedOut,
          shift: 'Full Day',
          note: regNote.trim() || 'Missed check-in regularised by executive',
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json();
      if (data.success) {
        if (regDate === selectedDate) {
          setAttendance(data.attendance);
        }
        showToast(data.message || 'Attendance regularised & saved!');
        setRegNote('');
        setRegCheckOut24('');
        setShowRegulariseForm(false);
        await Promise.all([fetchDashboard(true), fetchPayroll()]);
      } else {
        showToast(data.error || 'Could not regularise attendance.');
      }
    } catch (err: any) {
      showToast(err.message || 'Network error while saving attendance.');
    } finally {
      setRegSubmitting(false);
    }
  };

  useEffect(() => {
    if (loading) return;
    setMetrics((prevMetrics) => ({
      ...prevMetrics,
      totalAssigned: deliveries.length,
      pending: deliveries.filter((d) => d.status === 'pending' || d.status === 'out_for_delivery').length,
      completed: deliveries.filter((d) => d.status === 'delivered').length,
      notDelivered: deliveries.filter((d) => d.status === 'not_received').length,
    }));
  }, [deliveries, loading]);

  const handleUpdateDeliveryStatus = (
    card: ExecutiveDeliveryCardItem,
    nextStatus: 'out_for_delivery' | 'delivered' | 'not_received' | 'pending',
    reasonText?: string,
    remarkNote?: string,
    customDeliveredAt?: string,
    forceDelivered?: boolean
  ) => {
    const targetStatus = !forceDelivered && card.status === nextStatus ? 'pending' : nextStatus;
    const optimisticTime =
      targetStatus === 'delivered'
        ? customDeliveredAt || getCurrentIstTimeDisplay()
        : undefined;

    const prevSnapshot = card;
    setDeliveries((prev) =>
      prev.map((d) =>
        d.id === card.id
          ? {
              ...d,
              status: targetStatus,
              deliveredAt: optimisticTime,
              updatedAt: new Date().toISOString(),
            }
          : d
      )
    );

    activeWriteCountRef.current += 1;
    execWriteQueueRef.current = execWriteQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        try {
          setUpdatingId(card.id);
          const res = await fetch('/api/executive/dashboard', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: 'delivery_status',
              date: selectedDate,
              deliveryId: card.id,
              customerKey: card.customerKey,
              mealSession: card.mealSession,
              status: targetStatus,
              issueReason: reasonText,
              recipientNote: remarkNote,
              deliveredAt: targetStatus === 'delivered' ? optimisticTime : undefined,
            }),
          });
          if (res.status === 401 || res.status === 403) {
            onSessionExpired?.();
            return;
          }
          const data = await res.json().catch(() => null);
          if (res.ok && data?.success && data.log) {
            setDeliveries((prev) =>
              prev.map((d) =>
                d.id === card.id || d.id === data.log.id || (data.clientCardId && d.id === data.clientCardId)
                  ? {
                      ...d,
                      id: data.log.id || d.id,
                      status: data.log.status,
                      deliveredAt: data.log.deliveredAt,
                      updatedAt: data.log.updatedAt,
                    }
                  : d
              )
            );
            showToast(data.message || 'Delivery status updated!');
          } else {
            // Rollback optimistic change on rejection
            setDeliveries((prev) => prev.map((d) => (d.id === card.id ? prevSnapshot : d)));
            showToast(data?.error || `Could not save delivery update (HTTP ${res.status}). Reverted.`, true);
          }
        } catch (err: any) {
          setDeliveries((prev) => prev.map((d) => (d.id === card.id ? prevSnapshot : d)));
          showToast(err?.message || 'Network error saving delivery update. Reverted.', true);
        } finally {
          setUpdatingId(null);
          activeWriteCountRef.current = Math.max(0, activeWriteCountRef.current - 1);
        }
      });

    return execWriteQueueRef.current;
  };

  const handleBulkStatusUpdate = async (
    nextStatus: 'out_for_delivery' | 'delivered',
    customDeliveredAt?: string
  ) => {
    const targets = visibleDeliveriesForNav.filter((d) => selectedIds.includes(d.id) && !d.isPaused);
    if (targets.length === 0) {
      showToast('Select at least one customer checkbox first.');
      return;
    }

    // If bulk-marking Breakfast or Lunch Delivered after 2:00 PM IST without a chosen time yet, prompt first
    if (
      nextStatus === 'delivered' &&
      !customDeliveredAt &&
      targets.some((t) => shouldPromptForDeliveryTime(t.mealSession, selectedDate))
    ) {
      const firstPromptMeal =
        targets.find((t) => shouldPromptForDeliveryTime(t.mealSession, selectedDate))?.mealSession || 'Lunch';
      setBulkTime24(getDefaultTime24ForMeal(firstPromptMeal));
      setShowBulkTimeModal(true);
      return;
    }

    const optimisticTime = nextStatus === 'delivered' ? customDeliveredAt || getCurrentIstTimeDisplay() : undefined;
    const targetIdSet = new Set(targets.map((t) => t.id));
    setDeliveries((prev) =>
      prev.map((d) =>
        targetIdSet.has(d.id)
          ? { ...d, status: nextStatus, deliveredAt: optimisticTime, updatedAt: new Date().toISOString() }
          : d
      )
    );
    setSelectedIds([]);

    // Group cleanly by mealSession so Today's / Pending batch updates work per meal session
    const bySession = new Map<'Breakfast' | 'Lunch' | 'Dinner', ExecutiveDeliveryCardItem[]>();
    for (const t of targets) {
      const arr = bySession.get(t.mealSession) || [];
      arr.push(t);
      bySession.set(t.mealSession, arr);
    }

    const prevSnapshots = new Map<string, ExecutiveDeliveryCardItem>();
    for (const t of targets) prevSnapshots.set(t.id, t);
    activeWriteCountRef.current += 1;

    try {
      setBulkUpdating(true);
      let updatedTotal = 0;
      for (const [mealSession, items] of bySession.entries()) {
        const res = await fetch('/api/executive/dashboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'bulk_delivery_status',
            date: selectedDate,
            mealSession,
            status: nextStatus,
            deliveredAt: nextStatus === 'delivered' ? optimisticTime : undefined,
            items: items.map((t) => ({ deliveryId: t.id, customerKey: t.customerKey })),
          }),
        });
        if (res.status === 401 || res.status === 403) {
          onSessionExpired?.();
          return;
        }
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
          const failedIds = new Set(items.map((t) => t.id));
          setDeliveries((prev) =>
            prev.map((d) => (failedIds.has(d.id) ? prevSnapshots.get(d.id) || d : d))
          );
          showToast(data?.error || `Failed to save ${mealSession} batch update. Reverted.`, true);
          continue;
        }
        if (Array.isArray(data.logs)) {
          updatedTotal += data.logs.length;
          const savedById = new Map<string, any>();
          for (const l of data.logs) savedById.set(l.id, l);
          setDeliveries((prev) =>
            prev.map((d) => {
              const saved =
                savedById.get(d.id) ||
                data.logs.find(
                  (l: any) =>
                    l.mealSession === d.mealSession &&
                    (l.customerMobile || '').replace(/\D/g, '').slice(-10) ===
                      (d.customerMobile || '').replace(/\D/g, '').slice(-10)
                );
              return saved
                ? {
                    ...d,
                    id: saved.id || d.id,
                    status: saved.status,
                    deliveredAt: saved.deliveredAt,
                    updatedAt: saved.updatedAt,
                  }
                : d;
            })
          );
        }
      }
      if (updatedTotal > 0) {
        showToast(`Updated ${updatedTotal} selected deliver${updatedTotal === 1 ? 'y' : 'ies'}!`);
      }
    } catch (err: any) {
      setDeliveries((prev) => prev.map((d) => prevSnapshots.get(d.id) || d));
      showToast(err?.message || 'Could not apply batch update. Reverted.', true);
    } finally {
      setBulkUpdating(false);
      activeWriteCountRef.current = Math.max(0, activeWriteCountRef.current - 1);
    }
  };

  const handleLogoutClick = async () => {
    if (isSharingLocation || watchIdRef.current !== null) {
      await stopLocationSharing(true).catch(() => {});
    }
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem(`stuvvy_exec_nav_screen_${executive.id}`);
        sessionStorage.removeItem(`stuvvy_exec_selected_date_${executive.id}`);
      } catch {}
    }
    await fetch('/api/executive/auth', { method: 'DELETE' }).catch(() => {});
    onLogout();
  };

  const pendingBadgeCount = metrics.pending;
  const petrolDue = Boolean(payrollData?.petrolCycle?.isReminderDue);
  const openDeliveryView = (tab: ExecutiveDeliveryTab) => {
    setDeliveryTab(tab);
    setActiveNav('deliveries');
  };

  // CLEAN 4-ITEM LEFT SIDEBAR (+ Logout bottomAction)
  const sidebarNavItems: SidebarNavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'deliveries',
      label: 'Deliveries & Customers',
      icon: <Truck className="w-4 h-4" />,
      badge: pendingBadgeCount > 0 ? pendingBadgeCount : assignedCustomers.length > 0 ? assignedCustomers.length : undefined,
      badgeColor: pendingBadgeCount > 0 ? 'orange' : 'neutral',
    },
    {
      id: 'attendance',
      label: 'Calendar & Attendance',
      icon: <UserCheck className="w-4 h-4" />,
      badge: hasCheckedIn ? 'In' : undefined,
      badgeColor: 'green',
    },
    {
      id: 'profile',
      label: 'Profile & Pay',
      icon: <User className="w-4 h-4" />,
      badge: petrolDue
        ? 'Due'
        : execUnreadCount > 0
        ? execUnreadCount
        : undefined,
      badgeColor: petrolDue || execUnreadCount > 0 ? 'orange' : 'neutral',
    },
  ];

  const screenMeta: Record<ExecutiveNavScreen, { title: string; subtitle: string }> = {
    dashboard: {
      title: `Welcome, ${executive.name}`,
      subtitle: `${formattedDateDisplay} • ${attendanceLabel}`,
    },
    deliveries: {
      title: 'Deliveries & Customers',
      subtitle: isSelectedSunday
        ? `${formattedDateDisplay} • Sunday Lunch-Only • ${assignedCustomers.length} Assigned`
        : `${formattedDateDisplay} • Daily Routes, History & Customer Directory`,
    },
    customers: {
      title: 'Customers',
      subtitle: 'Assigned payment-verified subscribers, addresses, Maps & phone links.',
    },
    attendance: {
      title: 'Attendance',
      subtitle: 'Daily Check-In, Missed Attendance Regularisation & Live GPS.',
    },
    profile: {
      title: 'Profile & Pay',
      subtitle: 'Salary schedule, UPI/bank details, petrol claims, notifications & support.',
    },
  };

  const renderDeliveryCard = (card: ExecutiveDeliveryCardItem) => {
    const isDelivered = card.status === 'delivered';
    const isOut = card.status === 'out_for_delivery';
    const isNotDelivered = card.status === 'not_received';
    const isChecked = selectedIds.includes(card.id);
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      card.deliveryAddress || `${card.area}, Coimbatore`
    )}`;

    return (
      <div
        key={card.id}
        className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-2xs space-y-3.5 text-left transition-all ${
          isChecked
            ? 'border-[#82CAA0] ring-2 ring-[#134E26]/15'
            : isDelivered
            ? 'border-emerald-300 bg-emerald-50/25'
            : isNotDelivered
            ? 'border-red-300 bg-red-50/20'
            : 'border-[#EAE6DF]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <button
              type="button"
              aria-label={`Select ${card.customerName} for ${card.mealSession}`}
              onClick={() =>
                setSelectedIds((prev) =>
                  prev.includes(card.id) ? prev.filter((id) => id !== card.id) : [...prev, card.id]
                )
              }
              className={`mt-1 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 cursor-pointer border ${
                isChecked
                  ? 'bg-[#DCF2E3] border border-[#82CAA0] border-[#82CAA0] text-[#144D2E]'
                  : 'bg-zinc-50 border-zinc-300 text-zinc-400 hover:border-[#82CAA0]'
              }`}
            >
              {isChecked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
            </button>

            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold font-heading text-[#0B261A] break-words">
                  {card.customerName}
                </h3>
                <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#EEF6F1] border border-[#C4DFCF] text-[#144D2E]">
                  {card.mealSession}
                </span>
                <span className="text-[11px] font-semibold text-[#5E645C]">
                  {card.area} • {card.planName}
                </span>
              </div>

              <div className="flex items-start gap-1.5 text-xs text-zinc-700 font-medium">
                <MapPin className="w-4 h-4 text-[#134E26] shrink-0 mt-0.5" />
                <span className="break-words">{card.deliveryAddress}</span>
              </div>

              <div className="flex items-start gap-1.5 text-[11px] text-zinc-600 bg-zinc-50 border border-zinc-200/70 px-3 py-2 rounded-xl">
                <FileText className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                <span className="break-words">
                  <strong>Instructions:</strong> {card.deliveryInstructions}
                </span>
              </div>
            </div>
          </div>

          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
            <span
              className={`text-[10px] font-black uppercase px-3 py-1 rounded-full border ${
                isDelivered
                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                  : isOut
                  ? 'bg-[#EAF7EE] text-[#134E26] border-[#C9E7D2]'
                  : isNotDelivered
                  ? 'bg-red-100 text-red-900 border-red-300'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}
            >
              {isDelivered
                ? `Delivered (${card.deliveredAt || 'Done'})`
                : isOut
                ? 'Out for Delivery'
                : isNotDelivered
                ? 'Failed / Not Delivered'
                : 'Pending'}
            </span>

            <div className="flex items-center gap-1.5">
              <a
                href={`tel:+91${card.customerMobile}`}
                className="inline-flex items-center gap-1.5 bg-[#EEF6F1] border border-[#C4DFCF] hover:bg-[#DCF2E3] text-[#144D2E] font-mono font-bold text-xs px-3 py-1.5 rounded-full transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#144D2E]" />
                <span>Call</span>
              </a>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 bg-white hover:bg-[#FAF7EE] text-[#0B261A] border border-[#DFD4BE] font-bold text-xs px-3 py-1.5 rounded-full transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#144D2E]" />
                <span>Maps</span>
              </a>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-wrap pt-2.5 border-t border-[#ECE4D3]">
          <button
            type="button"
            disabled={updatingId === card.id}
            onClick={() => {
              const turningOut = card.status !== 'out_for_delivery';
              handleUpdateDeliveryStatus(card, 'out_for_delivery');
              if (turningOut && !isSharingLocation) {
                setShowGpsCheckInPromptModal(true);
              }
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 border transition-colors ${
              isOut
                ? 'bg-[#FDF6E7] border-[#D99B26] text-[#8C5B12]'
                : 'bg-white hover:bg-[#FAF7EE] text-[#0B261A] border-[#DFD4BE]'
            }`}
          >
            <Truck className="w-3.5 h-3.5 text-[#144D2E]" />
            <span>{isOut ? 'Out for Delivery ✓' : 'Start Delivery'}</span>
          </button>

          <button
            type="button"
            disabled={updatingId === card.id}
            onClick={() => {
              if (isDelivered) {
                handleUpdateDeliveryStatus(card, 'delivered');
              } else {
                setDeliveredRemarkCard(card);
                setDeliveredRemarkText('');
                setDeliveredTime24(
                  shouldPromptForDeliveryTime(card.mealSession, selectedDate)
                    ? getDefaultTime24ForMeal(card.mealSession)
                    : formatDisplay12ToTime24(getCurrentIstTimeDisplay()) ||
                      getDefaultTime24ForMeal(card.mealSession)
                );
              }
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors ${
              isDelivered
                ? 'bg-[#144D2E] text-white'
                : 'bg-[#EEF6F1] hover:bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isDelivered ? 'Delivered ✓' : 'Mark as Delivered'}</span>
          </button>

          {isDelivered && (
            <button
              type="button"
              disabled={updatingId === card.id}
              onClick={() => {
                setDeliveredRemarkCard(card);
                setDeliveredRemarkText('');
                setDeliveredTime24(
                  formatDisplay12ToTime24(card.deliveredAt) ||
                    getDefaultTime24ForMeal(card.mealSession)
                );
              }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#FAF7EE] hover:bg-[#F2E9D5] text-[#0B261A] border border-[#DFD4BE] cursor-pointer disabled:opacity-50"
            >
              Edit Time
            </button>
          )}

          <button
            type="button"
            disabled={updatingId === card.id}
            onClick={() => {
              setNotDeliveredCard(card);
              setIssueReason('');
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 border transition-colors ${
              isNotDelivered
                ? 'bg-red-700 border-red-700 text-white'
                : 'bg-white hover:bg-red-50 text-red-800 border-red-200'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Mark as Failed</span>
          </button>

          {card.status !== 'pending' && (
            <button
              type="button"
              disabled={updatingId === card.id}
              onClick={() => handleUpdateDeliveryStatus(card, 'pending')}
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white hover:bg-zinc-100 text-[#525B55] border border-[#DFD4BE] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  const isDeliveryListNav = activeNav === 'deliveries';

  return (
    <div className="select-none font-sans">
      {toastMsg && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-lg flex items-center gap-2 text-xs font-black border max-w-sm ${
            toastIsError
              ? 'bg-red-50 text-red-900 border-red-200'
              : 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0]'
          }`}
        >
          {toastIsError ? (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#227347] shrink-0" />
          )}
          <span>{toastMsg}</span>
        </div>
      )}

      <StuvvySidebarShell
        navItems={sidebarNavItems}
        activeId={activeNav}
        onSelect={(id) => setActiveNav(id as ExecutiveNavScreen)}
        subtitle={`Delivery Portal • ${executive.name}`}
        headerTitle={screenMeta[activeNav]?.title || executive.name}
        headerSubtitle={screenMeta[activeNav]?.subtitle}
        onLogoClick={() => setActiveNav('dashboard')}
        topRightActions={
          <>
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 sm:px-2.5 py-1.5 min-w-0">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0 hidden sm:inline" />
              <span className="sm:hidden text-[11px] font-semibold text-slate-800 whitespace-nowrap">
                {formatStandardDate(selectedDate).slice(0, 6)}
              </span>
              <input
                type="date"
                aria-label="Select executive delivery date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-4 sm:w-auto text-xs font-medium text-slate-800 bg-transparent outline-none cursor-pointer opacity-70 sm:opacity-100 shrink-0"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setProfileSubSection('notifications');
                setActiveNav('profile');
              }}
              className="relative px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 flex items-center gap-1.5 cursor-pointer"
              title="Notifications"
            >
              <Bell className={`w-4 h-4 ${execUnreadCount > 0 ? 'text-amber-600' : 'text-slate-600'}`} />
              {execUnreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-md bg-amber-500 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {execUnreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setRefreshing(true);
                Promise.all([fetchDashboard(), fetchPayroll(), fetchExecNotifications()]);
              }}
              className="p-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 cursor-pointer"
              title="Refresh executive data"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </>
        }
        bottomAction={
          <button
            type="button"
            onClick={handleLogoutClick}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        }
      >
        {/* 15-DAY PETROL REMINDER BANNER (Shown when due) */}
        {petrolDue && (
          <div className="mb-4 bg-[#FDF6E7] border border-[#E6C26B] rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#D99B26] text-[#0D2F22] flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4 animate-bounce" />
              </div>
              <div>
                <div className="text-xs font-black uppercase tracking-wider text-[#6E470A]">
                  15-Day Petrol Bill Notification
                </div>
                <p className="text-xs font-semibold text-[#8C5B12] mt-0.5">
                  {payrollData?.petrolCycle?.reminderMessage}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setProfileSubSection('petrol');
                setActiveNav('profile');
              }}
              className="bg-[#144D2E] hover:bg-[#0F3B22] text-white font-bold text-xs px-4 py-2.5 rounded-full shrink-0 cursor-pointer shadow-xs"
            >
              Fill Petrol Bill Now
            </button>
          </div>
        )}

        {/* VIEW 1: DASHBOARD OVERVIEW (Universal SaaS & Courier App Layout) */}
        {activeNav === 'dashboard' && (
          <div className="space-y-4 text-left">
            {/* Compact Attendance & Live GPS Bar */}
            <div
              className={`rounded-xl border p-4 sm:p-5 shadow-2xs space-y-3 bg-white ${
                !hasCheckedIn && !attendance?.checkOutTime
                  ? 'border-amber-300 ring-1 ring-amber-200/70'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Daily Attendance &amp; Live GPS
                  </span>
                  <div className="text-base font-semibold text-slate-900 mt-0.5">{attendanceLabel}</div>
                  {!hasCheckedIn && !attendance?.checkOutTime && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      Mark Check-In to start today&apos;s deliveries and live GPS route tracking.
                    </p>
                  )}
                  {hasCheckedIn && !isSharingLocation && (
                    <p className="text-xs text-emerald-700 font-medium mt-0.5">
                      Checked In! Tap <strong>Start Live GPS</strong> so customers &amp; Admin see live ETA.
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveNav('attendance')}
                    className="min-h-[38px] px-3 py-2 rounded-lg bg-[#FAF8F2] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#144D2E] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Calendar &amp; Leaves</span>
                  </button>
                  {!hasCheckedIn ? (
                    <button
                      type="button"
                      disabled={gpsCheckInLoading}
                      onClick={handleCheckInAndStartGps}
                      className="min-h-[38px] px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs inline-flex items-center gap-2 cursor-pointer shadow-2xs disabled:opacity-50"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{gpsCheckInLoading ? 'Checking In...' : 'Check In to Start GPS'}</span>
                    </button>
                  ) : (
                    <>
                      {attendance && attendance.status === 'present' && !attendance.checkOutTime && (
                        <button
                          type="button"
                          onClick={() => handleSelfAttendance('check_out')}
                          className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Mark Check Out</span>
                        </button>
                      )}
                      {isSharingLocation ? (
                        <button
                          type="button"
                          onClick={() => stopLocationSharing(true)}
                          className="bg-red-600 hover:bg-red-700 text-white font-semibold text-xs px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Radio className="w-3.5 h-3.5 animate-pulse" />
                          <span>Stop Live GPS</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={gpsStarting}
                          onClick={() => startLocationSharing(false)}
                          className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-semibold text-xs px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          <span>{gpsStarting ? 'Starting GPS...' : 'Start Live GPS'}</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
              {gpsError && (
                <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                  {gpsError}
                </div>
              )}
            </div>

            {/* Unified Today's Delivery Stats + Meal Session Quick Links */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-200">
                <button
                  type="button"
                  onClick={() => openDeliveryView('all')}
                  className="p-4 hover:bg-slate-50 text-left cursor-pointer transition-colors"
                >
                  <span className="text-xs font-medium text-slate-500 block truncate">
                    Today’s Assigned
                  </span>
                  <span className="text-2xl font-bold text-slate-900 mt-1 block tabular-nums">
                    {metrics.totalAssigned}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openDeliveryView('completed')}
                  className="p-4 hover:bg-slate-50 text-left cursor-pointer transition-colors"
                >
                  <span className="text-xs font-medium text-slate-500 block truncate">
                    Completed
                  </span>
                  <span className="text-2xl font-bold text-emerald-700 mt-1 block tabular-nums">
                    {metrics.completed}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openDeliveryView('pending')}
                  className="p-4 hover:bg-slate-50 text-left cursor-pointer transition-colors"
                >
                  <span className="text-xs font-medium text-slate-500 block truncate">
                    Pending
                  </span>
                  <span className="text-2xl font-bold text-amber-700 mt-1 block tabular-nums">
                    {metrics.pending}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openDeliveryView('failed')}
                  className="p-4 hover:bg-slate-50 text-left cursor-pointer transition-colors"
                >
                  <span className="text-xs font-medium text-slate-500 block truncate">
                    Failed
                  </span>
                  <span className={`text-2xl font-bold mt-1 block tabular-nums ${metrics.notDelivered > 0 ? 'text-red-600' : 'text-slate-900'}`}>
                    {metrics.notDelivered}
                  </span>
                </button>
              </div>

              <div className="px-4 py-2.5 bg-slate-50/80 border-t border-slate-200 grid grid-cols-3 divide-x divide-slate-200">
                <button
                  type="button"
                  onClick={() => openDeliveryView('breakfast')}
                  className="px-2 py-1 hover:text-emerald-700 flex items-center justify-center gap-1.5 cursor-pointer text-xs font-medium text-slate-600"
                >
                  <Coffee className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="truncate">
                    Breakfast: <strong className="text-slate-900 tabular-nums">{isSelectedSunday ? 'Sun Off' : mealCounts.Breakfast}</strong>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openDeliveryView('lunch')}
                  className="px-2 py-1 hover:text-emerald-700 flex items-center justify-center gap-1.5 cursor-pointer text-xs font-medium text-slate-600"
                >
                  <Utensils className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="truncate">
                    Lunch: <strong className="text-slate-900 tabular-nums">{mealCounts.Lunch}</strong>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openDeliveryView('dinner')}
                  className="px-2 py-1 hover:text-emerald-700 flex items-center justify-center gap-1.5 cursor-pointer text-xs font-medium text-slate-600"
                >
                  <Moon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">
                    Dinner: <strong className="text-slate-900 tabular-nums">{isSelectedSunday ? 'Sun Off' : mealCounts.Dinner}</strong>
                  </span>
                </button>
              </div>
            </div>

            {/* Customer Portfolio & Lifetime Delivered Summary */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="px-4 py-2 bg-[#FBF7EE] border-b border-[#E4D9C5] flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#525B55]">
                  My Customer Portfolio
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCustomerStatusFilter('all');
                    openDeliveryView('customers');
                  }}
                  className="text-[11px] font-semibold text-[#144D2E] hover:underline cursor-pointer"
                >
                  View Directory
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setCustomerStatusFilter('all');
                    openDeliveryView('customers');
                  }}
                  className="p-3.5 hover:bg-slate-50 text-left cursor-pointer transition-colors"
                >
                  <span className="text-[11px] font-medium text-slate-500 block truncate">
                    Total Customers
                  </span>
                  <span className="text-xl font-bold text-slate-900 mt-0.5 block tabular-nums">
                    {metrics.totalCustomers ?? assignedCustomers.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomerStatusFilter('active');
                    openDeliveryView('customers');
                  }}
                  className="p-3.5 hover:bg-slate-50 text-left cursor-pointer transition-colors"
                >
                  <span className="text-[11px] font-medium text-slate-500 block truncate">
                    Total Active
                  </span>
                  <span className="text-xl font-bold text-emerald-700 mt-0.5 block tabular-nums">
                    {metrics.activeCustomers ?? assignedCustomers.filter((c) => !c.isClosed).length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomerStatusFilter('closed');
                    openDeliveryView('customers');
                  }}
                  className="p-3.5 hover:bg-slate-50 text-left cursor-pointer transition-colors"
                >
                  <span className="text-[11px] font-medium text-slate-500 block truncate">
                    Total Closed
                  </span>
                  <span className="text-xl font-bold text-slate-600 mt-0.5 block tabular-nums">
                    {metrics.closedCustomers ?? assignedCustomers.filter((c) => c.isClosed).length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openDeliveryView('history')}
                  className="p-3.5 hover:bg-slate-50 text-left cursor-pointer transition-colors"
                >
                  <span className="text-[11px] font-medium text-slate-500 block truncate">
                    Total Meals Delivered
                  </span>
                  <span className="text-xl font-bold text-[#144D2E] mt-0.5 block tabular-nums">
                    {metrics.totalMealsDelivered ?? historyLogs.filter((h) => h.status === 'delivered').length}
                  </span>
                </button>
              </div>
            </div>

            {/* Compact Route Alerts Preview */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-amber-600" />
                  <span>Recent Updates ({execUnreadCount} Unread)</span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setProfileSubSection('notifications');
                    setActiveNav('profile');
                  }}
                  className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  View All
                </button>
              </div>
              {execNotifications.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No new route alerts. Assignment updates, payroll status &amp; customer pauses appear here automatically.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {execNotifications.slice(0, 3).map((n) => (
                    <div key={n.id} className="py-2.5 first:pt-0 last:pb-0 text-xs">
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />}
                        <span>{n.title}</span>
                      </div>
                      <p className="text-[11.5px] text-slate-500 mt-0.5 line-clamp-2">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 2: UNIFIED DELIVERIES & CUSTOMERS (With Cards & Table Style Switchers) */}
        {isDeliveryListNav && (
          <div className="space-y-3">
            {/* Compact Toolbar: Sub-tabs + Cards/Table Style Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex max-w-full bg-slate-100 rounded-xl border border-slate-200/80 p-1 flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'all', label: `All (${metrics.totalAssigned})` },
                    { id: 'breakfast', label: isSelectedSunday ? 'Breakfast (Off)' : `Breakfast (${mealCounts.Breakfast})` },
                    { id: 'lunch', label: `Lunch (${mealCounts.Lunch})` },
                    { id: 'dinner', label: isSelectedSunday ? 'Dinner (Off)' : `Dinner (${mealCounts.Dinner})` },
                    { id: 'pending', label: `Pending (${metrics.pending})` },
                    { id: 'completed', label: `Done (${metrics.completed})` },
                    { id: 'failed', label: `Failed (${metrics.notDelivered})` },
                    { id: 'history', label: `History (${historyLogs.length})` },
                    { id: 'customers', label: `Customers (${assignedCustomers.length})` },
                  ] as Array<{ id: ExecutiveDeliveryTab; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDeliveryTab(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      deliveryTab === tab.id
                        ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {deliveryTab !== 'history' && deliveryTab !== 'customers' && (
                <div className="inline-flex items-center bg-white border border-[#E4D9C5] rounded-xl p-0.5 text-[11px] font-bold shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setDeliveryViewStyle('focus');
                      setFocusIndex(0);
                    }}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                      deliveryViewStyle === 'focus' ? 'bg-[#144D2E] text-white' : 'text-[#525B55]'
                    }`}
                  >
                    Slide View
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryViewStyle('cards')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                      deliveryViewStyle === 'cards' ? 'bg-[#144D2E] text-white' : 'text-[#525B55]'
                    }`}
                  >
                    Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryViewStyle('table')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                      deliveryViewStyle === 'table' ? 'bg-[#144D2E] text-white' : 'text-[#525B55]'
                    }`}
                  >
                    Route Table
                  </button>
                </div>
              )}
            </div>

            {deliveryTab === 'customers' ? (
              <div className="space-y-3 text-left">
                {(() => {
                  const activeCount = assignedCustomers.filter((c) => !c.isClosed).length;
                  const closedCount = assignedCustomers.filter((c) => c.isClosed).length;
                  const filteredCustomers = assignedCustomers.filter((c) => {
                    if (customerStatusFilter === 'active') return !c.isClosed;
                    if (customerStatusFilter === 'closed') return Boolean(c.isClosed);
                    return true;
                  });
                  return (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 flex-wrap">
                          {[
                            { id: 'all' as const, label: `All (${assignedCustomers.length})` },
                            { id: 'active' as const, label: `Active (${activeCount})` },
                            { id: 'closed' as const, label: `Closed / Expired (${closedCount})` },
                          ].map((chip) => (
                            <button
                              key={chip.id}
                              type="button"
                              onClick={() => setCustomerStatusFilter(chip.id)}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                                customerStatusFilter === chip.id
                                  ? 'bg-[#144D2E] text-white border-[#144D2E]'
                                  : 'bg-white text-[#525B55] border-[#E4D9C5] hover:bg-[#FBF7EE]'
                              }`}
                            >
                              {chip.label}
                            </button>
                          ))}
                        </div>
                        <span className="text-[10.5px] font-semibold text-zinc-500">
                          Closed/Expired customers are excluded from daily deliveries
                        </span>
                      </div>

                      {filteredCustomers.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-[#EAE6DF] py-8 text-center text-xs text-zinc-500">
                          No customers match this filter right now.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                          {filteredCustomers.map((c) => {
                            const isClosedCard = Boolean(c.isClosed);
                            const isExtended = !isClosedCard && /extended|paused/i.test(c.subscriptionStatus || '');
                            return (
                              <div
                                key={c.customerKey}
                                className={`rounded-2xl border p-3.5 shadow-2xs flex flex-col gap-2.5 transition-colors ${
                                  isClosedCard
                                    ? 'bg-slate-50/80 border-slate-200/90 opacity-90'
                                    : 'bg-white border-[#EAE6DF] hover:border-[#C9E7D2]'
                                }`}
                              >
                                <div className="space-y-2">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className={`text-[13px] font-black truncate ${isClosedCard ? 'text-slate-700' : 'text-[#0B261A]'}`}>
                                        {c.customerName}
                                      </div>
                                      <div className="text-[10.5px] font-bold text-[#525B55] flex items-center gap-1 truncate">
                                        <MapPin className={`w-3 h-3 shrink-0 ${isClosedCard ? 'text-slate-400' : 'text-[#144D2E]'}`} />
                                        <span className="truncate">{c.area}</span>
                                      </div>
                                    </div>
                                    <span className="shrink-0 text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full bg-[#FBF7EE] text-[#0B261A] border border-[#E4D9C5]">
                                      {c.planName}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap gap-1">
                                    {c.subscribedMeals.map((m) => (
                                      <span
                                        key={`${c.customerKey}-${m}`}
                                        className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-md bg-white text-zinc-700 border border-zinc-200/80"
                                      >
                                        {m}
                                      </span>
                                    ))}
                                  </div>

                                  <p className="text-[11px] leading-snug text-zinc-600 line-clamp-2 min-h-[2rem]">
                                    {c.deliveryAddress}
                                  </p>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`inline-block text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full border ${
                                        isClosedCard
                                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                                          : isExtended
                                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                                          : 'bg-[#EAF7EE] text-[#134E26] border-[#C9E7D2]'
                                      }`}
                                    >
                                      {c.subscriptionStatus}
                                    </span>
                                    {isClosedCard && (
                                      <span className="inline-block text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700">
                                        Do Not Deliver
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="pt-2 border-t border-[#F2E9D5] flex items-center gap-2">
                                  <a
                                    href={`tel:+91${c.customerMobile}`}
                                    className="flex-1 px-2.5 py-1.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-[11px] font-black inline-flex items-center justify-center gap-1.5 tabular-nums transition-colors"
                                  >
                                    <Phone className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{c.customerMobile}</span>
                                  </a>
                                  <a
                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.deliveryAddress)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-[11px] font-black inline-flex items-center justify-center gap-1 shrink-0 transition-colors"
                                  >
                                    <Navigation className="w-3 h-3 shrink-0" />
                                    <span>Maps</span>
                                  </a>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            ) : deliveryTab === 'history' ? (
              <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-2xs space-y-4 text-left">
                <div className="border-b border-zinc-100 pb-3">
                  <h3 className="text-base font-black font-heading text-zinc-950">
                    Delivery History ({historyLogs.length})
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Historical deliveries &amp; timestamps logged for your assigned customers.
                  </p>
                </div>
                {historyLogs.length === 0 ? (
                  <div className="py-8 text-center text-xs text-zinc-500">No historical delivery logs recorded yet.</div>
                ) : (
                  <>
                    <div className="hidden md:block overflow-x-auto rounded-2xl border border-[#EAE6DF] bg-white">
                      <table className="w-full border-collapse text-left table-auto min-w-[680px]">
                        <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                          <tr>
                            <th className="py-3 px-4 w-[28%]">Customer &amp; Meal</th>
                            <th className="py-3 px-3 w-[25%]">Date &amp; Locality</th>
                            <th className="py-3 px-3 w-[31%]">Time &amp; Delivery Notes</th>
                            <th className="py-3 px-4 w-[16%] text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F2E9D5] text-xs">
                          {historyLogs.map((h) => (
                            <tr key={h.id} className="align-top hover:bg-[#FBF7EE]/65 transition-colors">
                              <td className="py-3 px-4">
                                <div className="font-black text-zinc-950">{h.customerName}</div>
                                <span className="inline-block mt-0.5 text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]">
                                  {h.mealSession}
                                </span>
                              </td>
                              <td className="py-3 px-3 tabular-nums">
                                <div className="font-bold text-zinc-900 whitespace-nowrap">{formatStandardDate(h.date)}</div>
                                <div className="text-[11px] text-zinc-500">{h.locality || 'Coimbatore'}</div>
                              </td>
                              <td className="py-3 px-3 text-[11px] text-zinc-700">
                                {h.deliveredAt && <div className="font-mono font-bold text-[#144D2E]">Time: {h.deliveredAt}</div>}
                                {(h.recipientNote || h.issueReason) ? (
                                  <div>{h.recipientNote || h.issueReason}</div>
                                ) : (
                                  !h.deliveredAt && <span className="text-zinc-400">-</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <span className="inline-block text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-zinc-50 border border-zinc-200 whitespace-nowrap">
                                  {h.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="md:hidden space-y-2.5">
                      {historyLogs.map((h) => (
                        <div
                          key={`mob-${h.id}`}
                          className="p-3.5 rounded-2xl border border-[#EAE6DF] bg-zinc-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-black text-zinc-950">
                              {h.customerName} • {h.mealSession}
                            </div>
                            <div className="text-[11px] text-zinc-600">
                              {formatStandardDate(h.date)} • {h.locality || 'Coimbatore'}
                              {h.deliveredAt ? ` • Time: ${h.deliveredAt}` : ''}
                            </div>
                            {(h.recipientNote || h.issueReason) && (
                              <div className="text-[11px] text-zinc-700 mt-0.5">
                                {h.recipientNote || h.issueReason}
                              </div>
                            )}
                          </div>
                          <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-white border border-zinc-200 self-start">
                            {h.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
                {isSelectedSunday && (deliveryTab === 'breakfast' || deliveryTab === 'dinner') && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950 text-left">
                    Sunday Schedule: Stuvvy prepares and delivers ONLY Lunch on Sundays. Breakfast &amp; Dinner dispatches are excluded.
                  </div>
                )}

                {/* Area & Meal Scope Filters + Multi-Select Batch Actions */}
                <div className="bg-white rounded-2xl border border-[#EAE6DF] p-4 shadow-2xs space-y-3 text-left">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedIds(
                            visibleDeliveriesForNav.filter((d) => d.status === 'pending').map((d) => d.id)
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] text-xs font-black cursor-pointer"
                      >
                        Select Pending
                      </button>
                      {selectedIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedIds([])}
                          className="px-3 py-1.5 rounded-xl bg-zinc-100 text-zinc-700 text-xs font-bold cursor-pointer"
                        >
                          Clear ({selectedIds.length})
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 bg-zinc-50 border border-zinc-200 rounded-xl px-2.5 py-1.5">
                        <Filter className="w-3.5 h-3.5 text-zinc-500" />
                        <select
                          aria-label="Filter by delivery area"
                          value={areaFilter}
                          onChange={(e) => setAreaFilter(e.target.value)}
                          className="bg-transparent text-xs font-bold text-zinc-800 outline-none cursor-pointer"
                        >
                          <option value="ALL">All Areas</option>
                          {availableAreas.map((a) => (
                            <option key={a} value={a}>
                              {a}
                            </option>
                          ))}
                        </select>
                      </div>

                      <select
                        aria-label="Filter by meal combo"
                        value={mealScopeFilter}
                        onChange={(e) => setMealScopeFilter(e.target.value as any)}
                        className="bg-zinc-50 border border-zinc-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-zinc-800 outline-none cursor-pointer"
                      >
                        <option value="all">All Meal Plans</option>
                        <option value="single">1-Meal Only</option>
                        <option value="multi">2–3 Meal Combo</option>
                      </select>
                    </div>
                  </div>

                  {selectedIds.length > 0 && (
                    <div className="flex items-center gap-2 pt-2 border-t border-zinc-100 flex-wrap">
                      <button
                        type="button"
                        disabled={bulkUpdating}
                        onClick={() => handleBulkStatusUpdate('out_for_delivery')}
                        className="px-4 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black cursor-pointer disabled:opacity-50"
                      >
                        {bulkUpdating ? 'Updating...' : `Start Delivery (${selectedIds.length})`}
                      </button>
                      <button
                        type="button"
                        disabled={bulkUpdating}
                        onClick={() => handleBulkStatusUpdate('delivered')}
                        className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                      >
                        Mark Delivered ({selectedIds.length})
                      </button>
                    </div>
                  )}
                </div>

                {loading ? (
                  <div className="bg-white rounded-2xl border border-[#EAE6DF] p-10 text-center text-xs font-bold text-zinc-500">
                    Loading assigned verified deliveries...
                  </div>
                ) : visibleDeliveriesForNav.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-[#EAE6DF] p-10 text-center space-y-2">
                    <Package className="w-8 h-8 text-zinc-300 mx-auto" />
                    <p className="text-sm font-black text-zinc-900">No Deliveries in This View</p>
                    <p className="text-xs text-zinc-500">
                      Only payment-verified, activated, unpaused subscriptions assigned to you appear here.
                    </p>
                  </div>
                ) : deliveryViewStyle === 'focus' ? (
                  (() => {
                    const totalStops = visibleDeliveriesForNav.length;
                    const deliveredCount = visibleDeliveriesForNav.filter((d) => d.status === 'delivered').length;
                    const safeIdx = Math.min(Math.max(0, focusIndex), Math.max(0, totalStops - 1));
                    const activeStop = visibleDeliveriesForNav[safeIdx];
                    const skippedStops = visibleDeliveriesForNav.filter((d) => skippedFocusIds.includes(d.id) && d.status !== 'delivered');

                    const jumpToNextUndelivered = (fromIdx: number) => {
                      for (let step = 1; step <= totalStops; step++) {
                        const candIdx = (fromIdx + step) % totalStops;
                        const cand = visibleDeliveriesForNav[candIdx];
                        if (cand && cand.status !== 'delivered') {
                          setFocusIndex(candIdx);
                          return;
                        }
                      }
                      setFocusIndex((fromIdx + 1) % totalStops);
                    };

                    if (!activeStop) return null;
                    const progressPct = totalStops > 0 ? Math.round((deliveredCount / totalStops) * 100) : 0;

                    return (
                      <div className="space-y-3">
                        {/* Compact Progress & Prev/Next Bar */}
                        <div className="bg-white rounded-2xl border border-[#EAE6DF] p-3 flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-bold">
                              <span className="text-[#0B261A]">
                                Stop {safeIdx + 1} of {totalStops}
                              </span>
                              <span className="text-[#144D2E] tabular-nums">
                                {deliveredCount}/{totalStops} Delivered ({progressPct}%)
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                              <div
                                className="h-full bg-[#144D2E] rounded-full transition-all duration-300"
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setFocusIndex((i) => (i - 1 + totalStops) % totalStops)}
                              className="px-2.5 py-1.5 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] text-[#0B261A] text-[11px] font-bold cursor-pointer"
                            >
                              Prev
                            </button>
                            <button
                              type="button"
                              onClick={() => setFocusIndex((i) => (i + 1) % totalStops)}
                              className="px-2.5 py-1.5 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] text-[#0B261A] text-[11px] font-bold cursor-pointer"
                            >
                              Next
                            </button>
                          </div>
                        </div>

                        {/* Single Active Delivery Slide Card */}
                        <div className="bg-white rounded-2xl border-2 border-[#C9E7D2] p-4 sm:p-5 shadow-xs space-y-3.5 text-left">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]">
                                  {activeStop.mealSession}
                                </span>
                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#FBF7EE] border border-[#E4D9C5] text-[#525B55]">
                                  {activeStop.planName}
                                </span>
                                {skippedFocusIds.includes(activeStop.id) && activeStop.status !== 'delivered' && (
                                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                                    Skipped Earlier
                                  </span>
                                )}
                              </div>
                              <h3 className="text-lg font-black text-[#0B261A] mt-1.5">
                                {activeStop.customerName}
                              </h3>
                              <p className="text-xs font-bold text-[#525B55] flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3.5 h-3.5 text-[#144D2E] shrink-0" />
                                <span>{activeStop.area}</span>
                              </p>
                            </div>
                            <span
                              className={`shrink-0 text-[10px] font-black uppercase px-2.5 py-1 rounded-full border ${
                                activeStop.status === 'delivered'
                                  ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                  : activeStop.status === 'out_for_delivery'
                                  ? 'bg-blue-100 text-blue-900 border-blue-200'
                                  : activeStop.status === 'not_received'
                                  ? 'bg-red-100 text-red-800 border-red-200'
                                  : 'bg-amber-50 text-amber-900 border-amber-200'
                              }`}
                            >
                              {activeStop.status === 'delivered'
                                ? 'Delivered'
                                : activeStop.status === 'out_for_delivery'
                                ? 'Out for Delivery'
                                : activeStop.status === 'not_received'
                                ? 'Not Received'
                                : 'Pending'}
                            </span>
                          </div>

                          <div className="p-3 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] text-xs text-zinc-800 leading-relaxed">
                            <div className="text-[10px] font-black uppercase tracking-wider text-[#525B55] mb-0.5">
                              Delivery Address
                            </div>
                            {activeStop.deliveryAddress}
                          </div>

                          {activeStop.deliveryInstructions && (
                            <div className="text-[11px] font-semibold text-[#144D2E] bg-[#EFF7F1] border border-[#C9E7D2] px-3 py-2 rounded-xl">
                              Note: {activeStop.deliveryInstructions}
                            </div>
                          )}

                          {/* Action Buttons */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                            <a
                              href={`tel:+91${activeStop.customerMobile}`}
                              className="px-3 py-2.5 rounded-xl bg-[#FAF8F2] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#144D2E] text-xs font-black inline-flex items-center justify-center gap-1.5"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>Call</span>
                            </a>
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(activeStop.deliveryAddress)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 text-xs font-black inline-flex items-center justify-center gap-1.5"
                            >
                              <Navigation className="w-3.5 h-3.5" />
                              <span>Open Maps</span>
                            </a>
                            <button
                              type="button"
                              disabled={activeStop.status === 'out_for_delivery' || activeStop.status === 'delivered'}
                              onClick={() => handleUpdateDeliveryStatus(activeStop, 'out_for_delivery')}
                              className="px-3 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-black cursor-pointer disabled:opacity-50"
                            >
                              Start Delivery
                            </button>
                            <button
                              type="button"
                              disabled={activeStop.status === 'delivered'}
                              onClick={async () => {
                                await handleUpdateDeliveryStatus(activeStop, 'delivered');
                                setSkippedFocusIds((prev) => prev.filter((id) => id !== activeStop.id));
                                if (totalStops > 1) jumpToNextUndelivered(safeIdx);
                              }}
                              className="px-3 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black cursor-pointer disabled:opacity-50"
                            >
                              {activeStop.status === 'delivered' ? 'Delivered' : 'Mark Delivered & Next'}
                            </button>
                          </div>

                          {/* Skip Customer Control Underneath */}
                          {totalStops > 1 && (
                            <div className="pt-2 border-t border-[#F2E9D5] flex flex-wrap items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (activeStop.status !== 'delivered') {
                                    setSkippedFocusIds((prev) =>
                                      prev.includes(activeStop.id) ? prev : [...prev, activeStop.id]
                                    );
                                  }
                                  jumpToNextUndelivered(safeIdx);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold cursor-pointer"
                              >
                                Skip This Customer → Next Delivery
                              </button>
                              <span className="text-[11px] font-semibold text-zinc-500">
                                Skipped stops stay saved below to deliver later
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Skipped Stops Quick Jump Bar */}
                        {skippedStops.length > 0 && (
                          <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3 space-y-2 text-left">
                            <div className="text-[10.5px] font-black uppercase tracking-wider text-amber-900">
                              Skipped Stops ({skippedStops.length}) — Tap to return
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {skippedStops.map((s) => {
                                const origIdx = visibleDeliveriesForNav.findIndex((d) => d.id === s.id);
                                return (
                                  <button
                                    key={`skip-${s.id}`}
                                    type="button"
                                    onClick={() => {
                                      if (origIdx >= 0) setFocusIndex(origIdx);
                                    }}
                                    className="px-2.5 py-1 rounded-full bg-white border border-amber-300 text-amber-950 text-[11px] font-bold hover:bg-amber-100 cursor-pointer"
                                  >
                                    #{origIdx + 1} {s.customerName} ({s.mealSession})
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()
                ) : deliveryViewStyle === 'table' ? (
                  <div className="bg-white rounded-2xl border border-[#EAE6DF] overflow-hidden shadow-2xs">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left table-auto text-xs min-w-[680px]">
                        <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                          <tr>
                            <th className="py-2 px-3">Customer &amp; Meal</th>
                            <th className="py-2 px-2.5">Address / Zone</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">Status</th>
                            <th className="py-2 px-3 text-right whitespace-nowrap">Quick Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F2E9D5]">
                          {visibleDeliveriesForNav.map((card) => (
                            <tr key={card.id} className="align-top hover:bg-[#FBF7EE]/65 transition-colors">
                              <td className="py-2.5 px-3">
                                <div className="font-black text-[#0B261A]">{card.customerName}</div>
                                <div className="text-[10.5px] font-bold text-[#144D2E]">
                                  {card.mealSession} • {card.planName}
                                </div>
                              </td>
                              <td className="py-2.5 px-2.5 text-[11px] text-zinc-700 break-words max-w-[260px]">
                                {card.deliveryAddress}
                              </td>
                              <td className="py-2.5 px-2.5 whitespace-nowrap">
                                <span
                                  className={`inline-block text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full border ${
                                    card.status === 'delivered'
                                      ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                      : card.status === 'out_for_delivery'
                                      ? 'bg-blue-100 text-blue-900 border-blue-200'
                                      : card.status === 'not_received'
                                      ? 'bg-red-100 text-red-800 border-red-200'
                                      : card.status === 'paused'
                                      ? 'bg-zinc-100 text-zinc-700 border-zinc-200'
                                      : 'bg-amber-50 text-amber-900 border-amber-200'
                                  }`}
                                >
                                  {card.status === 'delivered'
                                    ? 'Delivered'
                                    : card.status === 'out_for_delivery'
                                    ? 'Out for Delivery'
                                    : card.status === 'not_received'
                                    ? 'Not Received'
                                    : card.status === 'paused'
                                    ? 'Paused'
                                    : 'Pending'}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <a
                                    href={`tel:+91${card.customerMobile}`}
                                    className="px-2 py-1 rounded-lg bg-[#FAF8F2] border border-[#E4D9C5] text-[#144D2E] text-[10.5px] font-bold"
                                  >
                                    Call
                                  </a>
                                  <a
                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(card.deliveryAddress)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-[10.5px] font-bold"
                                  >
                                    Maps
                                  </a>
                                  {card.status !== 'delivered' && (
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateDeliveryStatus(card, 'delivered')}
                                      className="px-2.5 py-1 rounded-lg bg-[#144D2E] hover:bg-[#0B261A] text-white text-[10.5px] font-black cursor-pointer"
                                    >
                                      Delivered
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {visibleDeliveriesForNav.map((card) => renderDeliveryCard(card))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* VIEW 3: CUSTOMERS */}
        {activeNav === 'customers' && (
          <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-2xs space-y-4 text-left">
            <div className="border-b border-zinc-100 pb-3">
              <h3 className="text-base font-black font-heading text-zinc-950">
                Assigned Customers ({assignedCustomers.length})
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Only payment-verified active customers mapped to your delivery zones are listed.
              </p>
            </div>
            {assignedCustomers.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500">
                No verified subscribers assigned to your routes right now.
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto rounded-2xl border border-[#EAE6DF] bg-white">
                  <table className="w-full border-collapse text-left table-auto min-w-[680px]">
                    <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                      <tr>
                        <th className="py-2 px-2.5">Subscriber &amp; Zone</th>
                        <th className="py-2 px-2">Plan &amp; Meals</th>
                        <th className="py-2 px-2">Delivery Address</th>
                        <th className="py-2 px-2 whitespace-nowrap">Status</th>
                        <th className="py-2 px-2.5 text-right whitespace-nowrap">Call &amp; Maps</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2E9D5] text-xs">
                      {assignedCustomers.map((c) => (
                        <tr key={c.customerKey} className="align-top hover:bg-[#FBF7EE]/65 transition-colors">
                          <td className="py-3.5 px-4 space-y-1">
                            <div className="text-sm font-black font-heading text-zinc-950">{c.customerName}</div>
                            <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 border border-zinc-200 text-zinc-700">
                              {c.area}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="font-bold text-[#0B261A]">{c.planName}</div>
                            <div className="text-[11px] text-zinc-600 mt-0.5">{c.subscribedMeals.join(', ')}</div>
                          </td>
                          <td className="py-3.5 px-3 text-[11px] text-zinc-700 break-words">
                            {c.deliveryAddress}
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] whitespace-nowrap">
                              {c.subscriptionStatus}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                              <a
                                href={`tel:+91${c.customerMobile}`}
                                className="px-2.5 py-1.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[11px] font-black inline-flex items-center gap-1 whitespace-nowrap tabular-nums"
                              >
                                <Phone className="w-3 h-3" />
                                <span>{c.customerMobile}</span>
                              </a>
                              <a
                                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.deliveryAddress)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 rounded-xl bg-blue-50 text-blue-900 border border-blue-200 text-[11px] font-black whitespace-nowrap"
                              >
                                Maps
                              </a>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden space-y-3">
                  {assignedCustomers.map((c) => (
                    <div
                      key={`mob-${c.customerKey}`}
                      className="p-4 rounded-2xl border border-[#EAE6DF] bg-zinc-50/50 flex flex-col gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black font-heading text-zinc-950">
                            {c.customerName}
                          </span>
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2]">
                            {c.subscriptionStatus}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-zinc-200">
                            {c.area}
                          </span>
                        </div>
                        <div className="text-xs text-zinc-600">
                          Plan: <strong>{c.planName}</strong> • Meals: <strong>{c.subscribedMeals.join(', ')}</strong>
                        </div>
                        <p className="text-xs text-zinc-700">{c.deliveryAddress}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={`tel:+91${c.customerMobile}`}
                          className="px-3 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black flex items-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>+91 {c.customerMobile}</span>
                        </a>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.deliveryAddress)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2 rounded-xl bg-blue-50 text-blue-900 border border-blue-200 text-xs font-black"
                        >
                          Maps
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* VIEW 4: ATTENDANCE, REGULARISE MISSED ATTENDANCE & LIVE GPS */}
        {activeNav === 'attendance' && (
          <div className="space-y-4 text-left">
            <div
              className={`bg-white rounded-2xl border p-5 sm:p-6 shadow-2xs space-y-4 ${
                highlightAttendance ? 'border-amber-400 ring-2 ring-amber-400/40' : 'border-[#EAE6DF]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
                <div>
                  <h3 className="text-base font-black font-heading text-zinc-950">
                    Daily Check-In &amp; Shift Log ({formattedDateDisplay})
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Status: <strong className="text-[#134E26]">{attendanceLabel}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {!hasCheckedIn && (
                    <button
                      type="button"
                      disabled={gpsCheckInLoading}
                      onClick={handleCheckInAndStartGps}
                      className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{gpsCheckInLoading ? 'Checking In & Starting GPS...' : 'Check In to Start GPS'}</span>
                    </button>
                  )}
                  {attendance && attendance.status === 'present' && !attendance.checkOutTime && (
                    <button
                      type="button"
                      onClick={() => handleSelfAttendance('check_out')}
                      className="bg-blue-700 hover:bg-blue-800 text-white font-black text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Mark Check Out</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowRegulariseForm((v) => !v)}
                    className={`font-black text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer border ${
                      showRegulariseForm
                        ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                        : 'bg-[#F2E9D5] hover:bg-[#F2E9D5] text-[#0B261A] border-[#D9CEB8]'
                    }`}
                  >
                    <CalendarCheck2 className="w-3.5 h-3.5" />
                    <span>Mark / Regularise Attendance</span>
                  </button>
                </div>
              </div>

              {/* MARK / REGULARISE MISSED ATTENDANCE FORM */}
              {showRegulariseForm && (
                <form
                  onSubmit={handleRegulariseAttendance}
                  className="p-4 sm:p-5 rounded-2xl bg-[#FFFDF7] border-2 border-[#E6D6B8] space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-black text-[#0B261A] uppercase tracking-wider flex items-center gap-1.5">
                        <CalendarCheck2 className="w-4 h-4 text-[#D49B35]" />
                        <span>Mark or Regularise Missed Attendance</span>
                      </div>
                      <p className="text-[11px] text-zinc-600 mt-0.5">
                        Select date &amp; shift timings to regularise attendance.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRegulariseForm(false)}
                      className="text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-600 mb-1">
                        Date (Today / Missed Day)
                      </label>
                      <input
                        type="date"
                        required
                        max={todayIstStr}
                        value={regDate}
                        onChange={(e) => setRegDate(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-xl text-xs font-bold text-zinc-950 outline-none focus:border-[#82CAA0]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-600 mb-1">
                        Attendance Type
                      </label>
                      <select
                        value={regStatus}
                        onChange={(e) => setRegStatus(e.target.value as 'present' | 'half_day')}
                        className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-xl text-xs font-bold text-zinc-950 outline-none focus:border-[#82CAA0]"
                      >
                        <option value="present">Full Day (Present)</option>
                        <option value="half_day">Half Day</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-600 mb-1">
                        Check-In Time
                      </label>
                      <input
                        type="time"
                        required
                        value={regCheckIn24}
                        onChange={(e) => setRegCheckIn24(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-xl text-xs font-bold text-zinc-950 outline-none focus:border-[#82CAA0]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-600 mb-1">
                        Check-Out Time (Optional)
                      </label>
                      <input
                        type="time"
                        value={regCheckOut24}
                        onChange={(e) => setRegCheckOut24(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-xl text-xs font-bold text-zinc-950 outline-none focus:border-[#82CAA0]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        'Forgot to mark check-in on app',
                        'Phone battery / network issue',
                        'Started early morning route',
                        'Missed check-out after last dinner drop',
                      ].map((reason) => (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => setRegNote(reason)}
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border cursor-pointer ${
                            regNote === reason
                              ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                          }`}
                        >
                          {reason}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={regNote}
                      onChange={(e) => setRegNote(e.target.value)}
                      placeholder="Reason for missed check-in / regularisation..."
                      className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-xl text-xs font-semibold text-zinc-950 outline-none focus:border-[#82CAA0]"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRegulariseForm(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={regSubmitting}
                      className="px-4 py-2 rounded-xl text-xs font-black bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] cursor-pointer disabled:opacity-50"
                    >
                      {regSubmitting ? 'Submitting Request...' : 'Submit for Admin Approval'}
                    </button>
                  </div>
                </form>
              )}

              {/* Compact Live GPS Inline Bar */}
              <div className="px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE6DF] flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs min-w-0">
                  <Navigation className="w-3.5 h-3.5 text-[#134E26] shrink-0" />
                  <span className="font-bold text-zinc-900">Live GPS</span>
                  <span
                    className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full ${
                      isSharingLocation ? 'bg-emerald-600 text-white' : 'bg-zinc-200 text-zinc-700'
                    }`}
                  >
                    {isSharingLocation ? 'Live' : 'Offline'}
                  </span>
                  {gpsCoords && (
                    <span className="text-[10.5px] font-mono text-zinc-500 hidden sm:inline">
                      {gpsCoords.lat.toFixed(4)}, {gpsCoords.lng.toFixed(4)}
                    </span>
                  )}
                </div>
                {isSharingLocation ? (
                  <button
                    type="button"
                    onClick={() => stopLocationSharing(true)}
                    className="px-3 py-1 rounded-lg bg-red-600 text-white text-[11px] font-black cursor-pointer"
                  >
                    Stop GPS
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={gpsStarting || gpsCheckInLoading}
                    onClick={() => (hasCheckedIn ? startLocationSharing(false) : handleCheckInAndStartGps())}
                    className="px-3 py-1 rounded-lg bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-[11px] font-black cursor-pointer disabled:opacity-50"
                  >
                    {gpsStarting || gpsCheckInLoading ? 'Starting...' : hasCheckedIn ? 'Start GPS' : 'Check In'}
                  </button>
                )}
              </div>
              {gpsError && (
                <div className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-xl">
                  {gpsError}
                </div>
              )}

              {/* Monthly Attendance, Paid Govt Holidays & Leave Application Calendar */}
              <ExecutiveAttendanceCalendar
                records={attendanceHistory}
                customHolidays={payrollData?.holidays}
                leaveRequests={payrollData?.leaveRequests || []}
                defaultIsoDate={selectedDate}
                executiveLabel={executive.name}
                onApplyLeave={handleApplyLeave}
                onEditLeave={handleEditLeave}
              />

              {/* Submitted Leave Requests Status */}
              {(payrollData?.leaveRequests || []).length > 0 && (
                <div className="bg-white rounded-2xl border border-[#EAE6DF] p-4 sm:p-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="text-xs font-black uppercase tracking-wider text-[#144D2E]">
                      My Leave Applications ({payrollData?.leaveRequests?.length || 0})
                    </h4>
                    <span className="text-[10.5px] font-bold text-[#525B55]">
                      Casual Leave: {MONTHLY_PAID_LEAVE_QUOTA}/mo Paid • Sick &amp; Emergency: Unpaid (LOP)
                    </span>
                  </div>
                  <div className="divide-y divide-[#F2E9D5] rounded-xl border border-[#E4D9C5]">
                    {(payrollData?.leaveRequests || []).map((lv) => (
                      <div key={lv.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-black text-[#144D2E]">{formatStandardDate(lv.date)}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF8F2] border border-[#E4D9C5] text-[#0B261A]">
                            {formatLeaveTypeLabel(lv.leaveType)}
                          </span>
                          <span className="text-zinc-600">{lv.reason}</span>
                          {(lv.receiptFileName || lv.receiptNote) && (
                            <span className="text-[10px] font-bold text-[#144D2E] bg-[#EFF7F1] px-2 py-0.5 rounded">
                              Receipt: {lv.receiptFileName || lv.receiptNote}
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                            lv.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                              : lv.status === 'rejected'
                              ? 'bg-red-50 text-red-800 border-red-200'
                              : 'bg-amber-50 text-amber-900 border-amber-200'
                          }`}
                        >
                          {lv.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Attendance History */}
              <div className="space-y-2 pt-2">
                <h4 className="text-xs font-black uppercase text-zinc-500">
                  Recent Attendance Logs ({attendanceHistory.length})
                </h4>
                {attendanceHistory.length === 0 ? (
                  <p className="text-xs text-zinc-500">No attendance history logged yet.</p>
                ) : (
                  <>
                    <div className="hidden md:block overflow-x-auto rounded-2xl border border-[#EAE6DF] bg-white">
                      <table className="w-full border-collapse text-left table-auto min-w-[680px]">
                        <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                          <tr>
                            <th className="py-2.5 px-3.5 w-[22%]">Date</th>
                            <th className="py-2.5 px-3 w-[16%]">Check-In</th>
                            <th className="py-2.5 px-3 w-[16%]">Check-Out</th>
                            <th className="py-2.5 px-3 w-[30%]">Notes</th>
                            <th className="py-2.5 px-3.5 w-[16%] text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F2E9D5] text-xs">
                          {attendanceHistory.map((r) => (
                            <tr key={r.id} className="align-top hover:bg-[#FBF7EE]/65 transition-colors">
                              <td className="py-3 px-3.5 font-black text-zinc-950 whitespace-nowrap tabular-nums">
                                <div>{formatStandardDate(r.date)}</div>
                                {(r.isRegularised || (r.note && r.note.includes('[Regularised]'))) && (
                                  <span
                                    className={`inline-block mt-0.5 text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full border ${
                                      r.regularisationStatus === 'approved'
                                        ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                        : r.regularisationStatus === 'rejected'
                                        ? 'bg-red-100 text-red-800 border-red-200'
                                        : 'bg-amber-100 text-amber-900 border-amber-300'
                                    }`}
                                  >
                                    {r.regularisationStatus === 'approved'
                                      ? 'Reg. Approved ✓'
                                      : r.regularisationStatus === 'rejected'
                                      ? 'Reg. Rejected'
                                      : 'Pending Admin Approval'}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 font-mono font-bold text-emerald-800 whitespace-nowrap tabular-nums">
                                {r.checkInTime || '-'}
                              </td>
                              <td className="py-3 px-3 font-mono font-bold text-blue-800 whitespace-nowrap tabular-nums">
                                {r.checkOutTime || '-'}
                              </td>
                              <td className="py-3 px-3 text-[11px] text-zinc-600 break-words">
                                {r.note || <span className="text-zinc-400">-</span>}
                              </td>
                              <td className="py-3 px-3.5 text-right">
                                <span className="inline-block text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-zinc-50 border border-zinc-200 whitespace-nowrap">
                                  {r.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="md:hidden grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {attendanceHistory.map((r) => (
                        <div
                          key={`mob-${r.id}`}
                          className="p-3 rounded-xl bg-zinc-50 border border-[#EAE6DF] flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-black text-zinc-950 flex items-center gap-1.5 flex-wrap">
                              <span>{formatStandardDate(r.date)}</span>
                              {(r.isRegularised || (r.note && r.note.includes('[Regularised]'))) && (
                                <span
                                  className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full border ${
                                    r.regularisationStatus === 'approved'
                                      ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                      : r.regularisationStatus === 'rejected'
                                      ? 'bg-red-100 text-red-800 border-red-200'
                                      : 'bg-amber-100 text-amber-900 border-amber-300'
                                  }`}
                                >
                                  {r.regularisationStatus === 'approved'
                                    ? 'Reg. Approved ✓'
                                    : r.regularisationStatus === 'rejected'
                                    ? 'Reg. Rejected'
                                    : 'Pending Admin Approval'}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-zinc-600 tabular-nums">
                              {r.checkInTime ? `In: ${r.checkInTime}` : 'No check-in'}
                              {r.checkOutTime ? ` • Out: ${r.checkOutTime}` : ''}
                            </div>
                            {r.note && (
                              <div className="text-[10px] text-zinc-500 truncate" title={r.note}>
                                {r.note}
                              </div>
                            )}
                          </div>
                          <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-white border border-zinc-200 shrink-0">
                            {r.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 5: PROFILE & PAY (Salary & UPI | Petrol Claims | Notifications | Support) */}
        {activeNav === 'profile' && (
          <div className="space-y-4">
            <div className="bg-slate-100 rounded-xl border border-slate-200/80 p-1 grid grid-cols-2 sm:grid-cols-4 gap-1">
              <button
                type="button"
                onClick={() => setProfileSubSection('salary')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  profileSubSection === 'salary'
                    ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Wallet className="w-4 h-4 text-emerald-700" />
                <span>Salary &amp; UPI</span>
              </button>
              <button
                type="button"
                onClick={() => setProfileSubSection('petrol')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  profileSubSection === 'petrol'
                    ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Fuel className="w-4 h-4 text-emerald-700" />
                <span>Petrol Claims</span>
                {petrolDue && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-600 text-white font-semibold">Due</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setProfileSubSection('notifications')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  profileSubSection === 'notifications'
                    ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Bell className="w-4 h-4 text-emerald-700" />
                <span>Alerts</span>
                {execUnreadCount > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500 text-white font-semibold tabular-nums">
                    {execUnreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setProfileSubSection('support')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  profileSubSection === 'support'
                    ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <HelpCircle className="w-4 h-4 text-emerald-700" />
                <span>Support</span>
              </button>
            </div>

            {(profileSubSection === 'salary' || profileSubSection === 'petrol') && (
              <ExecutivePayrollSection
                activeView={profileSubSection}
                executiveId={executive.id}
                executiveName={executive.name}
                executiveMobile={executive.mobile}
                data={payrollData}
                loading={payrollLoading}
                onRefresh={fetchPayroll}
                onShowToast={showToast}
                onSessionExpired={onSessionExpired}
              />
            )}

            {profileSubSection === 'notifications' && (
              <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-2xs space-y-4 text-left">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3 flex-wrap gap-2">
                  <div>
                    <h3 className="text-base font-black font-heading text-zinc-950">
                      Notification Inbox ({execNotifications.length})
                    </h3>
                    <p className="text-xs text-zinc-500">
                      Assignment alerts, cancelled deliveries, customer meal pause updates &amp; instructions.
                    </p>
                  </div>
                  {execUnreadCount > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch('/api/executive/notifications', {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'mark_all_read' }),
                        });
                        await fetchExecNotifications();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] text-xs font-black flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Mark All Read</span>
                    </button>
                  )}
                </div>

                {execNotifications.length === 0 ? (
                  <div className="py-10 text-center text-xs text-zinc-500">No executive notifications yet.</div>
                ) : (
                  <div className="space-y-2.5">
                    {execNotifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={async () => {
                          if (!n.read) {
                            await fetch('/api/executive/notifications', {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ action: 'mark_read', id: n.id }),
                            });
                            await fetchExecNotifications();
                          }
                        }}
                        className={`p-4 rounded-2xl border cursor-pointer space-y-1 ${
                          !n.read ? 'bg-[#FFFDF7] border-[#F0D6A8]' : 'bg-zinc-50/50 border-[#EAE6DF]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EEF6F1] text-[#144D2E] border border-[#C4DFCF]">
                            {getExecutiveNotificationDisplayLabel(n)}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-500">
                            {formatStandardDate(n.createdAt)}
                          </span>
                        </div>
                        <div className="text-sm font-black text-zinc-950">{n.title}</div>
                        <p className="text-xs text-zinc-700">{n.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {profileSubSection === 'support' && (
              <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-2xs space-y-4 text-left">
                <h3 className="text-base font-black font-heading text-zinc-950">
                  Stuvvy Kitchen &amp; Route Support
                </h3>
                <p className="text-xs text-zinc-600">
                  Contact Kitchen Dispatch or Corporate Management immediately for route changes, customer availability, or app issues.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-2xl bg-[#EAF7EE] border border-[#C9E7D2] space-y-2">
                    <div className="text-xs font-black text-[#134E26] uppercase">Kitchen &amp; Dispatch Team</div>
                    <div className="text-sm font-mono font-black text-zinc-950">+91 9344795832</div>
                    <div className="flex gap-2 pt-1">
                      <a
                        href="tel:+919344795832"
                        className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black flex items-center gap-1"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call Kitchen</span>
                      </a>
                      <a
                        href="https://wa.me/919344795832"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-white border border-[#C9E7D2] text-[#134E26] text-xs font-black flex items-center gap-1"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-zinc-50 border border-[#EAE6DF] space-y-2">
                    <div className="text-xs font-black text-zinc-800 uppercase">Corporate &amp; Payroll Desk</div>
                    <div className="text-sm font-mono font-black text-zinc-950">+91 8438714796</div>
                    <div className="text-xs text-zinc-600">orders@stuvvy.in • stuvvy.in@gmail.com</div>
                    <a
                      href="tel:+918438714796"
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call Corporate</span>
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </StuvvySidebarShell>

      {/* MARK DELIVERED REMARKS & TIME MODAL */}
      {deliveredRemarkCard && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-zinc-200 shadow-2xl space-y-4 text-left">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black font-heading text-zinc-950">
                  Complete Delivery: {deliveredRemarkCard.customerName}
                </h3>
                <p className="text-[11px] font-bold text-zinc-500">{deliveredRemarkCard.mealSession} Session</p>
              </div>
              <button
                type="button"
                onClick={() => setDeliveredRemarkCard(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {shouldPromptForDeliveryTime(deliveredRemarkCard.mealSession, selectedDate) && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
                {deliveredRemarkCard.mealSession} timeline crossed 2:00 PM IST. Confirm the actual time this meal was delivered.
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-[11px] font-black uppercase tracking-wider text-zinc-600">
                Actual Delivery Time
              </label>
              <div className="flex flex-wrap gap-1.5">
                {getMealTimePresets(deliveredRemarkCard.mealSession).map((preset) => {
                  const p24 = formatDisplay12ToTime24(preset);
                  const isSel = p24 === deliveredTime24;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => p24 && setDeliveredTime24(p24)}
                      className={`text-[11px] px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                        isSel
                          ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                          : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    const n24 = formatDisplay12ToTime24(getCurrentIstTimeDisplay());
                    if (n24) setDeliveredTime24(n24);
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-lg font-bold border bg-blue-50 text-blue-800 border-blue-200 cursor-pointer"
                >
                  Now ({getCurrentIstTimeDisplay()})
                </button>
              </div>
              <input
                type="time"
                value={deliveredTime24}
                onChange={(e) => setDeliveredTime24(e.target.value)}
                className="w-full px-3.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-black text-zinc-950 outline-none focus:border-[#82CAA0]"
              />
              <div className="text-[11px] font-semibold text-emerald-700">
                Saved delivery time: <strong>{formatTime24ToDisplay12(deliveredTime24) || getCurrentIstTimeDisplay()}</strong>
              </div>
            </div>

            <input
              type="text"
              value={deliveredRemarkText}
              onChange={(e) => setDeliveredRemarkText(e.target.value)}
              placeholder="Optional delivery remarks (e.g. Left with security / handed over)"
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:border-[#82CAA0]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeliveredRemarkCard(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = deliveredRemarkCard;
                  const remark = deliveredRemarkText.trim();
                  const chosenTime = formatTime24ToDisplay12(deliveredTime24) || getCurrentIstTimeDisplay();
                  setDeliveredRemarkCard(null);
                  await handleUpdateDeliveryStatus(
                    target,
                    'delivered',
                    undefined,
                    remark || 'Food handed over',
                    chosenTime,
                    true
                  );
                }}
                className="px-4 py-2 rounded-xl text-xs font-black bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] cursor-pointer"
              >
                Confirm Delivered
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BULK DELIVERED TIME MODAL (AFTER 2 PM IST FOR BREAKFAST/LUNCH) */}
      {showBulkTimeModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-zinc-200 shadow-2xl space-y-4 text-left">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black font-heading text-zinc-950">
                Confirm Batch Delivery Time ({selectedIds.length} Orders)
              </h3>
              <button
                type="button"
                onClick={() => setShowBulkTimeModal(false)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
              Breakfast/Lunch timeline crossed 2:00 PM IST. Select the delivery time for the selected orders:
            </div>
            <input
              type="time"
              value={bulkTime24}
              onChange={(e) => setBulkTime24(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-black text-zinc-950 outline-none focus:border-[#82CAA0]"
            />
            <div className="text-[11px] font-semibold text-emerald-700">
              Saved delivery time: <strong>{formatTime24ToDisplay12(bulkTime24) || getCurrentIstTimeDisplay()}</strong>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkTimeModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const chosen = formatTime24ToDisplay12(bulkTime24) || getCurrentIstTimeDisplay();
                  setShowBulkTimeModal(false);
                  await handleBulkStatusUpdate('delivered', chosen);
                }}
                className="px-4 py-2 rounded-xl text-xs font-black bg-emerald-700 text-white cursor-pointer"
              >
                Save &amp; Mark Delivered
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MARK FAILED REASON MODAL */}
      {notDeliveredCard && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-zinc-200 shadow-2xl space-y-4 text-left">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black font-heading text-zinc-950">
                Mark Failed: {notDeliveredCard.customerName}
              </h3>
              <button
                type="button"
                onClick={() => setNotDeliveredCard(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                'Customer not reachable on phone',
                'Door locked / No response',
                'Customer asked to skip meal',
                'Address entry restricted',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setIssueReason(preset)}
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border cursor-pointer ${
                    issueReason === preset
                      ? 'bg-red-700 text-white border-red-800'
                      : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={issueReason}
              onChange={(e) => setIssueReason(e.target.value)}
              placeholder="Or type custom failure remarks..."
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:border-red-600"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setNotDeliveredCard(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = notDeliveredCard;
                  setNotDeliveredCard(null);
                  await handleUpdateDeliveryStatus(
                    target,
                    'not_received',
                    issueReason.trim() || 'Marked failed by delivery executive'
                  );
                }}
                className="px-4 py-2 rounded-xl text-xs font-black bg-red-700 hover:bg-red-800 text-white cursor-pointer"
              >
                Confirm Failed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHECK-IN / LIVE GPS PROMPT MODAL */}
      {showGpsCheckInPromptModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-[#E6D6B8] shadow-2xl space-y-4 text-left">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center shrink-0">
                  <Navigation className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black font-heading text-zinc-950">
                    {hasCheckedIn ? 'Start Live GPS for Delivery?' : 'Check In Required for Live GPS'}
                  </h3>
                  <p className="text-[11px] font-semibold text-zinc-500">
                    {formattedDateDisplay} • {attendanceLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGpsCheckInPromptModal(false)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-950">
              {hasCheckedIn
                ? `Checked in (${formattedDateDisplay}) • Start Live GPS to share route & ETA.`
                : attendance?.checkOutTime
                ? `Checked out (${formattedDateDisplay}) • Mark Check-In again to resume GPS.`
                : `Mark Check-In first to enable Live GPS tracking.`}
            </div>

            <div className="flex flex-col gap-2 pt-1">
              {hasCheckedIn ? (
                <>
                  <button
                    type="button"
                    disabled={gpsCheckInLoading}
                    onClick={handleCheckInAndStartGps}
                    className="w-full py-3 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Navigation className="w-4 h-4" />
                    <span>{gpsCheckInLoading ? 'Starting GPS...' : 'Start Live GPS Now'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGpsCheckInPromptModal(false)}
                    className="w-full py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold cursor-pointer"
                  >
                    Later
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={gpsCheckInLoading}
                  onClick={handleCheckInAndStartGps}
                  className="w-full py-3 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Navigation className="w-4 h-4" />
                  <span>{gpsCheckInLoading ? 'Checking In & Starting GPS...' : 'Check In to Start GPS'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
