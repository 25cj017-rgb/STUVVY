'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Truck,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Ban,
  LogOut,
  RefreshCw,
  Calendar,
  Key,
  Lock,
  Utensils,
  Sparkles,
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
} from 'lucide-react';
import type { ExecutiveDeliveryCardItem } from '@/app/api/executive/dashboard/route';
import { isSundayDate } from '@/utils/mealScheduleUtils';
import { ExecutivePayrollSection, ExecutivePayrollPayload } from './ExecutivePayrollSection';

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
    <div className={compact ? 'space-y-3 text-left' : 'space-y-5 text-center'}>
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-left">
        <div className="text-[11px] font-black text-emerald-950 uppercase tracking-wider flex items-center gap-1.5">
          <Truck className="w-3.5 h-3.5 text-emerald-700" />
          <span>Delivery Executive Access</span>
        </div>
        <p className="text-[11px] text-emerald-800 font-medium mt-0.5">
          Enter the permanent Access Code assigned to you by Kitchen Admin to view your assigned deliveries &amp; mark attendance.
        </p>
      </div>

      {errorMsg && (
        <div className="py-2.5 px-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-xs font-black text-center">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="text-left">
          <label className="block text-[11px] font-bold text-zinc-700 mb-1 uppercase tracking-wider">
            Permanent Access Code
          </label>
          <div className="relative">
            <Key className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2" />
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
              className="w-full pl-10 pr-10 py-3 bg-white border-2 border-zinc-200 rounded-2xl text-sm font-mono font-black tracking-wider text-zinc-950 uppercase placeholder:text-zinc-400 focus:outline-none focus:border-emerald-600 transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowCode(!showCode)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              title={showCode ? 'Hide code' : 'Show code'}
            >
              {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-black py-3.5 rounded-2xl text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Lock className="w-4 h-4 text-emerald-200" />
          <span>{loading ? 'Verifying Access Code...' : 'Sign In as Delivery Executive'}</span>
        </button>
      </form>

      {(onSwitchToCustomer || onSwitchToAdmin) && (
        <div className="flex items-center justify-center gap-4 pt-1 text-[11px] font-bold text-zinc-500">
          {onSwitchToCustomer && (
            <button
              type="button"
              onClick={onSwitchToCustomer}
              className="hover:text-zinc-900 underline cursor-pointer"
            >
              Customer Login
            </button>
          )}
          {onSwitchToAdmin && (
            <button
              type="button"
              onClick={onSwitchToAdmin}
              className="hover:text-purple-900 underline cursor-pointer"
            >
              Admin Login
            </button>
          )}
        </div>
      )}
    </div>
  );
};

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
  const [selectedDate, setSelectedDate] = useState<string>(() => {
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

  const [activeMealTab, setActiveMealTab] = useState<'Breakfast' | 'Lunch' | 'Dinner'>(() => {
    const hour = new Date().getHours();
    if (hour < 11) return 'Breakfast';
    if (hour < 17) return 'Lunch';
    return 'Dinner';
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deliveries, setDeliveries] = useState<ExecutiveDeliveryCardItem[]>([]);
  const [metrics, setMetrics] = useState({
    totalAssigned: 0,
    pending: 0,
    completed: 0,
    cancelled: 0,
    notDelivered: 0,
  });
  const [attendance, setAttendance] = useState<any | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [notDeliveredCard, setNotDeliveredCard] = useState<ExecutiveDeliveryCardItem | null>(null);
  const [issueReason, setIssueReason] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Batch multi-select state (strictly isolated to activeMealTab to prevent cross-meal mistakes)
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [mealScopeFilter, setMealScopeFilter] = useState<'all' | 'single' | 'multi'>('all');

  // Live GPS location sharing state
  const [isSharingLocation, setIsSharingLocation] = useState(false);
  const [gpsStarting, setGpsStarting] = useState(false);
  const [lastPingAt, setLastPingAt] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState('');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const wakeLockRef = useRef<any>(null);
  const lastSentAtRef = useRef<number>(0);
  const activeMealTabRef = useRef<'Breakfast' | 'Lunch' | 'Dinner'>(activeMealTab);

  useEffect(() => {
    activeMealTabRef.current = activeMealTab;
  }, [activeMealTab]);

  const [portalSection, setPortalSection] = useState<'deliveries' | 'salary' | 'petrol'>('deliveries');
  const [payrollData, setPayrollData] = useState<ExecutivePayrollPayload | null>(null);
  const [payrollLoading, setPayrollLoading] = useState(true);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3200);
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
              new Notification('Stuvvy — 15-Day Petrol Bill Due', {
                body: data.petrolCycle.reminderMessage,
                icon: '/icon-192.png',
              });
              localStorage.setItem(notifKey, '1');
            } catch {
              // Ignore browser notification exceptions
            }
          }
        }
      }
    } catch (err) {
      console.warn('Error loading executive payroll:', err);
    } finally {
      setPayrollLoading(false);
    }
  };

  const fetchDashboard = async () => {
    try {
      const res = await fetch(`/api/executive/dashboard?date=${selectedDate}`, {
        cache: 'no-store',
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json();
      if (data.success) {
        setDeliveries(data.deliveries || []);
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
      console.warn('Error loading executive dashboard:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const isSelectedSunday = useMemo(() => isSundayDate(selectedDate), [selectedDate]);

  useEffect(() => {
    setLoading(true);
    if (isSelectedSunday && activeMealTab !== 'Lunch') {
      setActiveMealTab('Lunch');
    }
    fetchDashboard();
  }, [selectedDate]);

  useEffect(() => {
    fetchPayroll();
  }, [executive.id]);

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
          mealSession: activeMealTabRef.current,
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
    } catch {
      // Silent retry on next watchPosition tick
    }
  };

  const stopLocationSharing = async (notifyServer = true) => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch {
        // Ignore wake lock release errors
      }
      wakeLockRef.current = null;
    }
    setIsSharingLocation(false);
    setGpsStarting(false);

    if (notifyServer) {
      try {
        await fetch('/api/executive/location', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'stop', mealSession: activeMealTabRef.current }),
        });
        showToast('Live GPS sharing stopped.');
      } catch {
        // Ignore network errors on stop
      }
    }
  };

  const hasCheckedIn = Boolean(
    attendance &&
      (attendance.status === 'present' || attendance.status === 'half_day') &&
      !attendance.checkOutTime
  );
  const [highlightAttendance, setHighlightAttendance] = useState(false);

  const startLocationSharing = async () => {
    if (!hasCheckedIn) {
      const msg = 'Check In required: Please click "Mark Check In" above before starting Live GPS.';
      setGpsError(msg);
      showToast('Please mark Check In first before starting Live GPS.');
      setHighlightAttendance(true);
      setTimeout(() => setHighlightAttendance(false), 3500);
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
    } catch {
      // Optional on iOS / restricted browsers
    }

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
          setGpsError('Location permission denied. Enable browser location access or use Traccar app.');
          stopLocationSharing(false);
        } else if (err.code === 2) {
          setGpsError('GPS signal unavailable right now. Move outdoors and retry.');
        } else {
          setGpsError('GPS timeout — retrying automatically.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 5000,
      }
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

  const mealCounts = useMemo(
    () => ({
      Breakfast: deliveries.filter((d) => d.mealSession === 'Breakfast').length,
      Lunch: deliveries.filter((d) => d.mealSession === 'Lunch').length,
      Dinner: deliveries.filter((d) => d.mealSession === 'Dinner').length,
    }),
    [deliveries]
  );

  const visibleDeliveries = useMemo(
    () => deliveries.filter((d) => d.mealSession === activeMealTab),
    [deliveries, activeMealTab]
  );

  const availableAreasForTab = useMemo(() => {
    const set = new Set<string>();
    for (const d of visibleDeliveries) {
      if (d.area) set.add(d.area);
    }
    return Array.from(set).sort();
  }, [visibleDeliveries]);

  const filteredDeliveries = useMemo(() => {
    return visibleDeliveries.filter((d) => {
      if (areaFilter !== 'ALL' && d.area !== areaFilter) return false;
      const mealCount = d.subscribedMeals?.length || 3;
      if (mealScopeFilter === 'single' && mealCount !== 1) return false;
      if (mealScopeFilter === 'multi' && mealCount < 2) return false;
      return true;
    });
  }, [visibleDeliveries, areaFilter, mealScopeFilter]);

  // Clear checkbox selections immediately when switching meal tabs, dates, or filters
  useEffect(() => {
    setSelectedIds([]);
  }, [activeMealTab, selectedDate, areaFilter, mealScopeFilter]);

  useEffect(() => {
    setAreaFilter('ALL');
  }, [activeMealTab, selectedDate]);

  const toggleCardSelection = (cardId: string) => {
    setSelectedIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const eligibleFilteredIds = useMemo(
    () => filteredDeliveries.filter((d) => !d.isPaused).map((d) => d.id),
    [filteredDeliveries]
  );

  const pendingFilteredIds = useMemo(
    () => filteredDeliveries.filter((d) => !d.isPaused && d.status === 'pending').map((d) => d.id),
    [filteredDeliveries]
  );

  const handleBulkStatusUpdate = async (nextStatus: 'out_for_delivery' | 'delivered') => {
    const targetItems = filteredDeliveries.filter(
      (d) => selectedIds.includes(d.id) && !d.isPaused
    );
    if (targetItems.length === 0) {
      showToast('Select at least one customer checkbox first.');
      return;
    }

    try {
      setBulkUpdating(true);
      const res = await fetch('/api/executive/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'bulk_delivery_status',
          date: selectedDate,
          mealSession: activeMealTab,
          status: nextStatus,
          items: targetItems.map((t) => ({
            deliveryId: t.id,
            customerKey: t.customerKey,
          })),
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json();
      if (data.success) {
        showToast(data.message || `Updated ${targetItems.length} ${activeMealTab} orders!`);
        setSelectedIds([]);
        await fetchDashboard();
      } else {
        showToast(data.error || 'Could not apply batch update');
      }
    } catch (err: any) {
      showToast(err.message || 'Network error');
    } finally {
      setBulkUpdating(false);
    }
  };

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

  const handleUpdateDeliveryStatus = async (
    card: ExecutiveDeliveryCardItem,
    nextStatus: 'out_for_delivery' | 'delivered' | 'not_received' | 'pending',
    reasonText?: string
  ) => {
    try {
      setUpdatingId(card.id);
      const targetStatus = card.status === nextStatus ? 'pending' : nextStatus;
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
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const data = await res.json();
      if (data.success) {
        showToast(data.message || 'Delivery status updated!');
        await fetchDashboard();
      } else {
        showToast(data.error || 'Could not update delivery');
      }
    } catch (err: any) {
      showToast(err.message || 'Network error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSelfAttendance = async (action: 'check_in' | 'check_out' | 'half_day') => {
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
        return;
      }
      const data = await res.json();
      if (data.success) {
        setAttendance(data.attendance);
        showToast(data.message || 'Attendance marked & saved.');
        if (action === 'check_in' || action === 'half_day') {
          setGpsError('');
          setHighlightAttendance(false);
        } else if (action === 'check_out' && (isSharingLocation || watchIdRef.current !== null)) {
          await stopLocationSharing(true).catch(() => {});
        }
      } else {
        showToast(data.error || 'Could not update attendance');
      }
    } catch (err: any) {
      showToast(err.message || 'Network error');
    }
  };

  const handleLogoutClick = async () => {
    if (isSharingLocation || watchIdRef.current !== null) {
      await stopLocationSharing(true).catch(() => {});
    }
    await fetch('/api/executive/auth', { method: 'DELETE' }).catch(() => {});
    onLogout();
  };

  const attendanceLabel = attendance
    ? attendance.status === 'present'
      ? attendance.checkOutTime
        ? `Checked Out (${attendance.checkOutTime})`
        : `Present • In ${attendance.checkInTime || ''}`
      : attendance.status === 'half_day'
      ? `Half Day • ${attendance.checkInTime || ''}`
      : 'Marked Absent'
    : 'Not Marked Yet';

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5 font-sans">
      {/* TOAST */}
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 bg-[#134E26] text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-black border border-zinc-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. TOP EXECUTIVE HEADER CARD */}
      <div className="bg-white border border-[#EAE6DF] rounded-2xl p-5 sm:p-6 shadow-sm space-y-5 text-left">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-900 px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                <Truck className="w-3 h-3" />
                Delivery Executive Portal
              </span>
              <span className="text-[11px] font-mono font-bold text-zinc-500">
                +91 {executive.mobile}
              </span>
              {executive.areas && executive.areas.length > 0 && (
                <span className="text-[10px] font-bold bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] px-2 py-0.5 rounded-full">
                  Areas: {executive.areas.join(', ')}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-black font-heading text-zinc-950 tracking-tight">
              {executive.name}
            </h1>
            <div className="flex items-center gap-2 text-xs font-bold text-zinc-500 flex-wrap">
              <Calendar className="w-3.5 h-3.5 text-[#134E26]" />
              <span>{formattedDateDisplay}</span>
              <span>•</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                  attendance?.status === 'present'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : attendance?.status === 'half_day'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                }`}
              >
                Attendance: {attendanceLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap self-start sm:self-center">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold text-zinc-900 outline-none focus:border-emerald-600 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => {
                setRefreshing(true);
                fetchDashboard();
                fetchPayroll();
              }}
              className="bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 font-bold text-xs px-3 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#134E26] ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleLogoutClick}
              className="bg-[#134E26] hover:bg-[#0E3A1C] text-white font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-orange-400" />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* SELF ATTENDANCE QUICK BAR */}
        <div
          className={`border rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
            highlightAttendance
              ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-400/50'
              : 'bg-zinc-50 border-[#EAE6DF]'
          }`}
        >
          <div className="flex items-center gap-2 text-xs">
            <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <div>
              <span className="font-black text-zinc-950">Daily Attendance Status: </span>
              <span className="font-bold text-emerald-800">{attendanceLabel}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {(!attendance || attendance.status === 'absent') && (
              <button
                type="button"
                onClick={() => handleSelfAttendance('check_in')}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Mark Check In</span>
              </button>
            )}
            {attendance && attendance.status === 'present' && !attendance.checkOutTime && (
              <button
                type="button"
                onClick={() => handleSelfAttendance('check_out')}
                className="bg-blue-700 hover:bg-blue-800 text-white font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Mark Check Out</span>
              </button>
            )}
            {!attendance && (
              <button
                type="button"
                onClick={() => handleSelfAttendance('half_day')}
                className="bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-black text-xs px-3 py-2 rounded-xl cursor-pointer"
              >
                Half Day
              </button>
            )}
          </div>
        </div>

        {/* LIVE GPS SHARING BAR FOR CUSTOMERS & ADMIN */}
        <div
          className={`rounded-2xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
            isSharingLocation
              ? 'bg-emerald-50/70 border-emerald-200'
              : 'bg-[#FAF9F6] border-[#EAE6DF]'
          }`}
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                isSharingLocation
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-white text-zinc-700 border-[#EAE6DF]'
              }`}
            >
              {isSharingLocation ? (
                <Radio className="w-4 h-4 animate-pulse" />
              ) : (
                <Navigation className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-zinc-900 flex items-center gap-2 flex-wrap">
                <span>Live GPS Delivery Tracking</span>
                {isSharingLocation ? (
                  <span className="text-[10px] font-black uppercase bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                    Sharing Live
                  </span>
                ) : (
                  <span className="text-[10px] font-black uppercase bg-zinc-200 text-zinc-700 px-2 py-0.5 rounded-full">
                    Offline
                  </span>
                )}
              </div>
              <div className="text-[11px] font-semibold text-zinc-600 break-words mt-0.5">
                {gpsError ? (
                  <div className="flex flex-wrap items-center gap-2 text-red-700 font-bold">
                    <span>{gpsError}</span>
                    {!hasCheckedIn && (!attendance || attendance.status === 'absent') && (
                      <button
                        type="button"
                        onClick={() => handleSelfAttendance('check_in')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-black cursor-pointer"
                      >
                        Mark Check In Now
                      </button>
                    )}
                  </div>
                ) : isSharingLocation && gpsCoords ? (
                  <span>
                    Pin active ({gpsCoords.lat.toFixed(4)}, {gpsCoords.lng.toFixed(4)}
                    {gpsCoords.accuracy ? ` • ±${gpsCoords.accuracy}m` : ''})
                    {lastPingAt
                      ? ` • Updated ${new Date(lastPingAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`
                      : ''}
                  </span>
                ) : !hasCheckedIn ? (
                  <span className="text-amber-800 font-bold">
                    Mark Check In above first to unlock Live GPS delivery tracking.
                  </span>
                ) : (
                  <span>
                    Turn on while out for delivery so customers &amp; Kitchen Admin can track your live route.
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isSharingLocation ? (
              <>
                {gpsCoords && (
                  <button
                    type="button"
                    onClick={() => sendLocationPing(gpsCoords.lat, gpsCoords.lng, gpsCoords.accuracy)}
                    className="bg-white hover:bg-zinc-50 text-zinc-800 border border-emerald-200 font-bold text-xs px-3 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Ping</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => stopLocationSharing(true)}
                  className="bg-red-600 hover:bg-red-700 text-white font-black text-xs px-4 py-2 rounded-xl cursor-pointer"
                >
                  Stop GPS
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={gpsStarting}
                onClick={startLocationSharing}
                className={`disabled:opacity-60 font-black text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer w-full sm:w-auto justify-center transition-colors ${
                  !hasCheckedIn
                    ? 'bg-zinc-200 hover:bg-amber-100 text-zinc-700 border border-zinc-300'
                    : 'bg-[#183B2B] hover:bg-[#102A1E] text-white'
                }`}
                title={!hasCheckedIn ? 'Mark Check In first to enable Live GPS' : 'Start Live GPS sharing'}
              >
                {!hasCheckedIn ? <Lock className="w-3.5 h-3.5 text-amber-700" /> : <Navigation className="w-3.5 h-3.5" />}
                <span>
                  {gpsStarting
                    ? 'Locating GPS...'
                    : !hasCheckedIn
                      ? 'Check In to Start GPS'
                      : 'Start Live GPS'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* 5 REQUIRED DELIVERY SUMMARY COUNTERS */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div className="p-3.5 rounded-2xl bg-zinc-50 border border-[#EAE6DF]">
            <span className="text-[10px] font-black uppercase text-zinc-500 block">
              Total Assigned
            </span>
            <span className="text-2xl font-black font-heading text-zinc-950 mt-0.5 block">
              {metrics.totalAssigned}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200">
            <span className="text-[10px] font-black uppercase text-amber-800 block">
              Pending
            </span>
            <span className="text-2xl font-black font-heading text-amber-950 mt-0.5 block">
              {metrics.pending}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200">
            <span className="text-[10px] font-black uppercase text-emerald-800 block">
              Completed
            </span>
            <span className="text-2xl font-black font-heading text-emerald-950 mt-0.5 block">
              {metrics.completed}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-zinc-100/80 border border-zinc-200">
            <span className="text-[10px] font-black uppercase text-zinc-600 block">
              Cancelled
            </span>
            <span className="text-2xl font-black font-heading text-zinc-800 mt-0.5 block">
              {metrics.cancelled}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-red-50/70 border border-red-200 col-span-2 sm:col-span-1">
            <span className="text-[10px] font-black uppercase text-red-800 block">
              Not Delivered
            </span>
            <span className="text-2xl font-black font-heading text-red-950 mt-0.5 block">
              {metrics.notDelivered}
            </span>
          </div>
        </div>
      </div>

      {/* 15-DAY PETROL BILL REMINDER NOTIFICATION BANNER */}
      {payrollData?.petrolCycle?.isReminderDue && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-200/80 text-amber-950 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 animate-bounce" />
            </div>
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-amber-950">
                15-Day Petrol Bill Notification
              </div>
              <p className="text-xs font-semibold text-amber-900 mt-0.5">
                {payrollData.petrolCycle.reminderMessage}
              </p>
            </div>
          </div>
          {portalSection !== 'petrol' && (
            <button
              type="button"
              onClick={() => setPortalSection('petrol')}
              className="bg-[#134E26] hover:bg-[#0E3A1C] text-white font-black text-xs px-4 py-2.5 rounded-xl shrink-0 cursor-pointer"
            >
              Fill Petrol Bill Now
            </button>
          )}
        </div>
      )}

      {/* TOP-LEVEL EXECUTIVE PORTAL SECTIONS */}
      <div className="grid grid-cols-3 gap-2 bg-white p-1.5 rounded-2xl border border-[#EAE6DF] shadow-2xs">
        <button
          type="button"
          onClick={() => setPortalSection('deliveries')}
          className={`py-2.5 px-2 sm:px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            portalSection === 'deliveries'
              ? 'bg-[#134E26] text-white shadow-sm'
              : 'text-zinc-700 hover:bg-zinc-100'
          }`}
        >
          <Package className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Daily Deliveries</span>
        </button>

        <button
          type="button"
          onClick={() => setPortalSection('salary')}
          className={`py-2.5 px-2 sm:px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            portalSection === 'salary'
              ? 'bg-[#134E26] text-white shadow-sm'
              : 'text-zinc-700 hover:bg-zinc-100'
          }`}
        >
          <Wallet className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Salary Overview</span>
        </button>

        <button
          type="button"
          onClick={() => setPortalSection('petrol')}
          className={`py-2.5 px-2 sm:px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            portalSection === 'petrol'
              ? 'bg-[#134E26] text-white shadow-sm'
              : 'text-zinc-700 hover:bg-zinc-100'
          }`}
        >
          <Fuel className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Petrol Claims</span>
          {payrollData?.petrolCycle?.isReminderDue && (
            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-red-600 text-white shrink-0">
              Due
            </span>
          )}
        </button>
      </div>

      {portalSection === 'salary' || portalSection === 'petrol' ? (
        <ExecutivePayrollSection
          activeView={portalSection}
          executiveName={executive.name}
          executiveMobile={executive.mobile}
          data={payrollData}
          loading={payrollLoading}
          onRefresh={fetchPayroll}
          onShowToast={showToast}
          onSessionExpired={onSessionExpired}
        />
      ) : (
        <>

      {/* 2. MEAL TABS: MON-SAT (BREAKFAST | LUNCH | DINNER) OR SUNDAY (LUNCH ONLY) */}
      {isSelectedSunday && (
        <div className="bg-amber-50 border border-amber-200 text-amber-950 rounded-2xl px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2">
          <span>Sunday Schedule: Stuvvy delivers ONLY Lunch on Sundays (Breakfast &amp; Dinner excluded).</span>
          <span className="text-[10px] font-black uppercase bg-amber-200 px-2 py-0.5 rounded-full shrink-0">
            Lunch Only
          </span>
        </div>
      )}
      <div className={`grid gap-2 bg-white p-1.5 rounded-2xl border border-[#EAE6DF] shadow-2xs ${isSelectedSunday ? 'grid-cols-1' : 'grid-cols-3'}`}>
        {(isSelectedSunday ? (['Lunch'] as const) : (['Breakfast', 'Lunch', 'Dinner'] as const)).map((meal) => {
          const isActive = activeMealTab === meal;
          const count = mealCounts[meal];
          return (
            <button
              key={meal}
              type="button"
              onClick={() => setActiveMealTab(meal)}
              className={`py-3 px-2 sm:px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                isActive
                  ? 'bg-[#134E26] text-white shadow-sm'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
              }`}
            >
              <Utensils className="w-3.5 h-3.5 shrink-0" />
              <span>{meal}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  isActive ? 'bg-[#196331] text-white' : 'bg-zinc-200 text-zinc-800'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. CUSTOMER DELIVERY CARDS (ISOLATED TO THIS EXECUTIVE + SELECTED MEAL) */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-[#EAE6DF] p-12 text-center space-y-3">
          <RefreshCw className="w-7 h-7 text-emerald-700 animate-spin mx-auto" />
          <p className="text-xs font-bold text-zinc-500">
            Loading your assigned {activeMealTab} deliveries...
          </p>
        </div>
      ) : visibleDeliveries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#EAE6DF] p-12 text-center space-y-2">
          <Package className="w-8 h-8 text-zinc-300 mx-auto" />
          <h3 className="text-sm font-black text-zinc-900">
            No Assigned {activeMealTab} Deliveries
          </h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            You have no customers assigned for {activeMealTab} on {formattedDateDisplay}. Check the other meal tabs or contact Admin for assignments.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* BATCH SELECTION & MEAL-SCOPE FILTER BAR */}
          <div className="bg-white rounded-2xl border border-[#EAE6DF] p-4 shadow-xs space-y-3 text-left">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setSelectedIds(pendingFilteredIds)}
                  disabled={pendingFilteredIds.length === 0}
                  className="px-3 py-1.5 rounded-xl text-xs font-black bg-[#EAF7EE] hover:bg-[#DCF1E3] text-[#134E26] border border-[#C9E7D2] disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>Select All Pending ({pendingFilteredIds.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(eligibleFilteredIds)}
                  disabled={eligibleFilteredIds.length === 0}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 disabled:opacity-40 cursor-pointer"
                >
                  Select All ({eligibleFilteredIds.length})
                </button>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-zinc-100 text-zinc-600 border border-zinc-200 cursor-pointer"
                  >
                    Clear ({selectedIds.length})
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 bg-zinc-50 border border-zinc-200 rounded-xl px-2.5 py-1.5">
                  <Filter className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <select
                    aria-label="Filter by area"
                    value={areaFilter}
                    onChange={(e) => setAreaFilter(e.target.value)}
                    className="bg-transparent text-xs font-bold text-zinc-800 outline-none cursor-pointer"
                  >
                    <option value="ALL">All Areas ({visibleDeliveries.length})</option>
                    {availableAreasForTab.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>

                <select
                  aria-label="Filter by meal plan scope"
                  value={mealScopeFilter}
                  onChange={(e) => setMealScopeFilter(e.target.value as 'all' | 'single' | 'multi')}
                  className="bg-zinc-50 border border-zinc-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-zinc-800 outline-none cursor-pointer"
                >
                  <option value="all">All Meal Combos</option>
                  <option value="single">1-Meal Only (e.g. {activeMealTab} Only)</option>
                  <option value="multi">2–3 Meal Combo (B+L+D)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-zinc-100">
              <div className="text-[11px] font-bold text-zinc-600 flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-full bg-[#134E26]/10 text-[#134E26] font-black uppercase text-[10px]">
                  {activeMealTab} Tab Only
                </span>
                <span>
                  {selectedIds.length > 0
                    ? `${selectedIds.length} ${activeMealTab} ${selectedIds.length === 1 ? 'customer' : 'customers'} selected — other meals remain untouched.`
                    : `Tick customer checkboxes below or click Select All Pending to mark ${activeMealTab} Out for Delivery together.`}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  disabled={selectedIds.length === 0 || bulkUpdating}
                  onClick={() => handleBulkStatusUpdate('out_for_delivery')}
                  className="px-4 py-2 rounded-xl bg-[#134E26] hover:bg-[#0E3A1C] disabled:opacity-45 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>
                    {bulkUpdating
                      ? 'Updating...'
                      : `Mark ${selectedIds.length || ''} ${activeMealTab} Out for Delivery`}
                  </span>
                </button>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    disabled={bulkUpdating}
                    onClick={() => handleBulkStatusUpdate('delivered')}
                    className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark {selectedIds.length} Delivered</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {filteredDeliveries.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#EAE6DF] p-8 text-center text-xs font-bold text-zinc-500">
              No {activeMealTab} customers match the selected area / meal combo filter.
            </div>
          ) : (
            filteredDeliveries.map((card) => {
            const isDelivered = card.status === 'delivered';
            const isOut = card.status === 'out_for_delivery';
            const isNotDelivered = card.status === 'not_received';
            const isPaused = card.isPaused || card.status === 'paused';
            const isChecked = selectedIds.includes(card.id);
            const isSingleMealSub = (card.subscribedMeals?.length || 3) === 1;

            return (
              <div
                key={card.id}
                className={`bg-white rounded-2xl border p-5 shadow-xs space-y-4 text-left transition-all ${
                  isChecked
                    ? 'border-[#134E26] ring-2 ring-[#134E26]/15'
                    : isDelivered
                    ? 'border-emerald-300 bg-emerald-50/30'
                    : isNotDelivered
                    ? 'border-red-300 bg-red-50/20'
                    : isPaused
                    ? 'border-zinc-300 bg-zinc-50/80 opacity-85'
                    : 'border-[#EAE6DF]'
                }`}
              >
                {/* Top Card Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {!isPaused && (
                      <button
                        type="button"
                        aria-label={`Select ${card.customerName} for ${card.mealSession}`}
                        onClick={() => toggleCardSelection(card.id)}
                        className={`mt-1 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer border ${
                          isChecked
                            ? 'bg-[#134E26] border-[#134E26] text-white'
                            : 'bg-zinc-50 border-zinc-300 text-zinc-400 hover:border-[#134E26]'
                        }`}
                      >
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    )}

                    <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-black font-heading text-zinc-950 break-words">
                        {card.customerName}
                      </h3>
                      <span
                        className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                          isSingleMealSub
                            ? 'bg-purple-50 text-purple-900 border-purple-200'
                            : 'bg-blue-50 text-blue-900 border-blue-200'
                        }`}
                      >
                        {card.mealScopeLabel || `${card.mealSession} Plan`}
                      </span>
                      <span className="text-[10px] font-black uppercase bg-[#EAF7EE] text-[#102A18] border border-[#C9E7D2] px-2.5 py-0.5 rounded-full">
                        {card.planName}
                      </span>
                      <span className="text-[10px] font-black uppercase bg-zinc-100 text-zinc-800 border border-zinc-200 px-2.5 py-0.5 rounded-full">
                        Area: {card.area}
                      </span>
                      {card.isOverride && (
                        <span className="text-[9px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-full">
                          Date Override
                        </span>
                      )}
                    </div>

                    {/* Complete Delivery Address */}
                    <div className="flex items-start gap-1.5 text-xs text-zinc-700 font-medium min-w-0">
                      <MapPin className="w-4 h-4 text-[#134E26] shrink-0 mt-0.5" />
                      <span className="break-words">{card.deliveryAddress}</span>
                    </div>

                    {/* Delivery Instructions */}
                    <div className="flex items-start gap-1.5 text-[11px] text-zinc-600 bg-zinc-50 border border-zinc-200/70 px-3 py-2 rounded-xl min-w-0">
                      <FileText className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                      <span className="break-words">
                        <strong>Instructions:</strong> {card.deliveryInstructions}
                      </span>
                    </div>
                    </div>
                  </div>

                  {/* Call Button & Status Pill */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <span
                      className={`text-[10px] font-black uppercase px-3 py-1 rounded-full border ${
                        isDelivered
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          : isOut
                          ? 'bg-[#EAF7EE] text-[#134E26] border-[#C9E7D2]'
                          : isNotDelivered
                          ? 'bg-red-100 text-red-900 border-red-300'
                          : isPaused
                          ? 'bg-zinc-200 text-zinc-700 border-zinc-300'
                          : 'bg-amber-100 text-amber-900 border-amber-300'
                      }`}
                    >
                      {isDelivered
                        ? `Delivered (${card.deliveredAt || 'Done'})`
                        : isOut
                        ? 'Out for Delivery'
                        : isNotDelivered
                        ? 'Not Delivered'
                        : isPaused
                        ? 'Cancelled / Paused'
                        : 'Pending'}
                    </span>

                    <a
                      href={`tel:${card.customerMobile}`}
                      className="inline-flex items-center gap-1.5 bg-[#134E26] hover:bg-[#0E3A1C] text-white font-mono font-black text-xs px-3.5 py-2 rounded-xl shadow-2xs transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-400" />
                      <span>+91 {card.customerMobile}</span>
                    </a>
                  </div>
                </div>

                {/* Delivery Action Buttons */}
                {!isPaused && (
                  <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-zinc-100">
                    <button
                      type="button"
                      disabled={updatingId === card.id}
                      onClick={() => handleUpdateDeliveryStatus(card, 'delivered')}
                      className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                        isDelivered
                          ? 'bg-emerald-700 text-white shadow-xs'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isDelivered ? 'Delivered ✓' : 'Mark Delivered'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={updatingId === card.id}
                      onClick={() => handleUpdateDeliveryStatus(card, 'out_for_delivery')}
                      className={`flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                        isOut
                          ? 'bg-[#134E26] text-white shadow-xs'
                          : 'bg-[#EAF7EE] hover:bg-[#DCF1E3] text-[#134E26] border border-[#C9E7D2]'
                      }`}
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>Out for Delivery</span>
                    </button>

                    <button
                      type="button"
                      disabled={updatingId === card.id}
                      onClick={() => {
                        setNotDeliveredCard(card);
                        setIssueReason('');
                      }}
                      className={`flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                        isNotDelivered
                          ? 'bg-red-700 text-white shadow-xs'
                          : 'bg-red-50 hover:bg-red-100 text-red-900 border border-red-200'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Not Delivered</span>
                    </button>

                    {card.status !== 'pending' && (
                      <button
                        type="button"
                        disabled={updatingId === card.id}
                        onClick={() => handleUpdateDeliveryStatus(card, 'pending')}
                        className="px-3 py-2 rounded-xl text-xs font-bold bg-zinc-100 hover:bg-zinc-200 text-zinc-700 flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
          )}
        </div>
      )}
        </>
      )}

      {/* NOT DELIVERED REASON MODAL */}
      {notDeliveredCard && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-zinc-200 shadow-2xl space-y-4 text-left">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black font-heading text-zinc-950">
                Report Not Delivered — {notDeliveredCard.customerName}
              </h3>
              <button
                type="button"
                onClick={() => setNotDeliveredCard(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-500">
              Specify why {notDeliveredCard.mealSession} could not be delivered:
            </p>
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
              placeholder="Or type custom reason..."
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:border-red-600"
            />
            <div className="flex items-center justify-end gap-2 pt-1">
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
                    issueReason.trim() || 'Not delivered by executive'
                  );
                }}
                className="px-4 py-2 rounded-xl text-xs font-black bg-red-700 hover:bg-red-800 text-white cursor-pointer"
              >
                Confirm Not Delivered
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
