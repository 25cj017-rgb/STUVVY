'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  PlayCircle,
  PauseCircle,
  Sparkles,
  Utensils,
  Sun,
} from 'lucide-react';
import { parseDateFlexible, formatDisplayDate, calculateExtendedEndDate } from '@/utils/subscriptionUtils';
import { computePauseLimitStatus } from '@/lib/pauseRules';
import {
  MealSession,
  getScheduledMealsForDate,
  getPausedMealsForDate,
  isSundayDate,
  isWholeDatePaused,
  formatPausedMealsSummary,
  normalizeRequestedMeals,
} from '@/utils/mealScheduleUtils';
import type { CustomerPauseState } from '@/lib/pauseStorage';

export interface MealPauseModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: {
    name: string;
    mobile: string;
    planName: string;
    startDate: string | Date;
    endDate: string | Date;
    durationDays?: number;
    requestedMeals?: string[];
  };
  mode: 'customer' | 'admin';
  adminName?: string;
  pauseState: CustomerPauseState | null;
  onSuccess: (updatedState: CustomerPauseState, message: string) => void;
}

const PAUSE_REASONS = [
  'Personal Leave / Travelling',
  'Native Visit / Out of Town',
  'Holiday / Vacation',
  'Medical / Health Recovery',
  'Fast / Religious Observance',
  'Work from Home / Off-site',
  'Emergency',
  'Other Reason',
];

function formatMealsShortBadge(meals: MealSession[], dateStr: string, requestedMeals?: string[]): string {
  const scheduled = getScheduledMealsForDate(dateStr, requestedMeals);
  if (meals.length === 0) return '';
  if (scheduled.length > 0 && scheduled.every((m) => meals.includes(m))) {
    return isSundayDate(dateStr) ? 'L (Sun)' : 'ALL';
  }
  return meals.map((m) => m[0]).join(',');
}

export const MealPauseModal: React.FC<MealPauseModalProps> = ({
  isOpen,
  onClose,
  customer,
  mode,
  adminName = 'Stuvvy Admin',
  pauseState,
  onSuccess,
}) => {
  // Independent per-date meal pause & unpause selections
  const [pendingPauseByDate, setPendingPauseByDate] = useState<Record<string, MealSession[]>>({});
  const [pendingResumeByDate, setPendingResumeByDate] = useState<Record<string, MealSession[]>>({});
  // Focused meal picker popup when user clicks a calendar date
  const [pickerDate, setPickerDate] = useState<string | null>(null);
  const [pickerPauseMeals, setPickerPauseMeals] = useState<MealSession[]>([]);
  const [pickerResumeMeals, setPickerResumeMeals] = useState<MealSession[]>([]);

  const [selectedReason, setSelectedReason] = useState<string>(PAUSE_REASONS[0]);
  const [customReason, setCustomReason] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmAction, setConfirmAction] = useState<'pause' | 'unpause' | null>(null);
  const confirmBoxRef = useRef<HTMLDivElement | null>(null);

  const effectiveRequestedMeals = useMemo(
    () => normalizeRequestedMeals(customer.requestedMeals || pauseState?.requestedMeals),
    [customer.requestedMeals, pauseState?.requestedMeals]
  );

  // Today normalized to midnight
  const today = useMemo(() => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), t.getDate(), 0, 0, 0);
  }, []);

  // Normalized Start & End Dates
  const startDate = useMemo(() => {
    const d = parseDateFlexible(customer.startDate);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0);
  }, [customer.startDate]);

  const currentEndDate = useMemo(() => {
    let d: Date;
    if (pauseState?.currentEndDate) {
      d = parseDateFlexible(pauseState.currentEndDate);
    } else if (customer.endDate) {
      d = parseDateFlexible(customer.endDate);
    } else {
      const dur = customer.durationDays || 30;
      d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + dur - 1);
    }

    if (d.getFullYear() < startDate.getFullYear()) {
      d.setFullYear(startDate.getFullYear());
    }
    if (d.getTime() < startDate.getTime()) {
      const dur = customer.durationDays || 30;
      d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + dur - 1);
    }

    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
  }, [customer.endDate, customer.durationDays, startDate, pauseState?.currentEndDate]);

  // Active paused dates list (any date with >= 1 paused meal)
  const activePausedDates = useMemo(() => {
    const set = new Set<string>(pauseState?.activePausedDates || []);
    for (const [d, mList] of Object.entries(pauseState?.pausedMealsByDate || {})) {
      if (mList && mList.length > 0) set.add(d);
    }
    return Array.from(set).filter((d) => getPausedMealsForDate(pauseState, d, effectiveRequestedMeals).length > 0).sort();
  }, [pauseState, effectiveRequestedMeals]);

  const pendingNewPauseDatesCount = useMemo(() => {
    const existingSet = new Set(activePausedDates);
    return Object.keys(pendingPauseByDate).filter(
      (d) => (pendingPauseByDate[d] || []).length > 0 && !existingSet.has(d)
    ).length;
  }, [activePausedDates, pendingPauseByDate]);

  const limitStatus = useMemo(
    () =>
      computePauseLimitStatus({
        planName: customer.planName,
        originalStartDate: typeof customer.startDate === 'string' ? customer.startDate : formatDisplayDate(startDate),
        originalDurationDays: customer.durationDays,
        activePausedDates,
        fullPausedDays: pauseState?.fullPausedDays ?? activePausedDates.length,
      }),
    [customer.planName, customer.startDate, customer.durationDays, activePausedDates, pauseState?.fullPausedDays, startDate]
  );

  const isPickerAtPauseLimit =
    limitStatus.pauseDaysUsed + pendingNewPauseDatesCount >= limitStatus.pauseLimit;

  const pausedDetailsMap = useMemo(() => {
    const map = new Map<string, { performedBy: 'customer' | 'admin'; performerName: string; pausedAt: string; reason?: string }>();
    if (pauseState?.pausedDatesDetails) {
      for (const d of pauseState.pausedDatesDetails) {
        map.set(d.date, d);
      }
    }
    return map;
  }, [pauseState?.pausedDatesDetails]);

  const [pauseViewPeriod, setPauseViewPeriod] = useState<'1M' | '3M' | '6M' | 'CUSTOM'>('1M');
  const [customJumpMonth, setCustomJumpMonth] = useState<string>('');

  const [viewYear, setViewYear] = useState(() => {
    const startM = parseDateFlexible(customer.startDate);
    const now = new Date();
    if (now.getTime() >= startM.getTime() && now.getTime() <= currentEndDate.getTime()) {
      return now.getFullYear();
    }
    return startM.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState(() => {
    const startM = parseDateFlexible(customer.startDate);
    const now = new Date();
    if (now.getTime() >= startM.getTime() && now.getTime() <= currentEndDate.getTime()) {
      return now.getMonth();
    }
    return startM.getMonth();
  });

  useEffect(() => {
    if (confirmAction && confirmBoxRef.current) {
      confirmBoxRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [confirmAction]);

  const selectedPauseDates = useMemo(
    () => Object.keys(pendingPauseByDate).filter((d) => (pendingPauseByDate[d] || []).length > 0).sort(),
    [pendingPauseByDate]
  );

  const selectedUnpauseDates = useMemo(
    () => Object.keys(pendingResumeByDate).filter((d) => (pendingResumeByDate[d] || []).length > 0).sort(),
    [pendingResumeByDate]
  );

  // Projected full-day credits if pending pauses are submitted
  const projectedFullDaysAfterPause = useMemo(() => {
    const simulatedMap: Record<string, MealSession[]> = { ...(pauseState?.pausedMealsByDate || {}) };
    for (const d of activePausedDates) {
      if (!simulatedMap[d]) {
        simulatedMap[d] = getPausedMealsForDate(pauseState, d, effectiveRequestedMeals);
      }
    }
    for (const [d, mList] of Object.entries(pendingPauseByDate)) {
      simulatedMap[d] = Array.from(new Set([...(simulatedMap[d] || []), ...mList]));
    }
    let fullCount = 0;
    for (const d of Object.keys(simulatedMap)) {
      if (isWholeDatePaused({ pausedMealsByDate: simulatedMap, requestedMeals: effectiveRequestedMeals }, d, effectiveRequestedMeals)) {
        fullCount++;
      }
    }
    return fullCount;
  }, [pauseState, activePausedDates, pendingPauseByDate, effectiveRequestedMeals]);

  const projectedEndDateStr = useMemo(() => {
    const baseEnd = pauseState?.originalEndDate || formatDisplayDate(parseDateFlexible(customer.endDate));
    return calculateExtendedEndDate(baseEnd, projectedFullDaysAfterPause);
  }, [pauseState?.originalEndDate, customer.endDate, projectedFullDaysAfterPause]);

  // Projected full-day credits if pending unpauses are submitted
  const projectedFullDaysAfterUnpause = useMemo(() => {
    const simulatedMap: Record<string, MealSession[]> = {};
    for (const d of activePausedDates) {
      const existing = getPausedMealsForDate(pauseState, d, effectiveRequestedMeals);
      const toRemove = pendingResumeByDate[d] || [];
      const rem = existing.filter((m) => !toRemove.includes(m));
      if (rem.length > 0) simulatedMap[d] = rem;
    }
    let fullCount = 0;
    for (const d of Object.keys(simulatedMap)) {
      if (isWholeDatePaused({ pausedMealsByDate: simulatedMap, requestedMeals: effectiveRequestedMeals }, d, effectiveRequestedMeals)) {
        fullCount++;
      }
    }
    return fullCount;
  }, [pauseState, activePausedDates, pendingResumeByDate, effectiveRequestedMeals]);

  const projectedUnpauseEndDateStr = useMemo(() => {
    const baseEnd = pauseState?.originalEndDate || formatDisplayDate(parseDateFlexible(customer.endDate));
    return calculateExtendedEndDate(baseEnd, projectedFullDaysAfterUnpause);
  }, [pauseState?.originalEndDate, customer.endDate, projectedFullDaysAfterUnpause]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(viewYear - 1);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(viewYear + 1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  // Open focused meal selection popup when user clicks any eligible calendar date
  const openMealPickerForDate = (dateStr: string) => {
    setErrorMessage('');
    setConfirmAction(null);
    const scheduled = getScheduledMealsForDate(dateStr, effectiveRequestedMeals);
    if (scheduled.length === 0) return;

    const alreadyPaused = getPausedMealsForDate(pauseState, dateStr, effectiveRequestedMeals);
    const availableToPause = scheduled.filter((m) => !alreadyPaused.includes(m));
    const existingPendingPause = pendingPauseByDate[dateStr];
    const existingPendingResume = pendingResumeByDate[dateStr] || [];

    setPickerDate(dateStr);
    // Default new date selection: pre-select Lunch if available, or if Sunday pre-select Lunch, or load prior selection
    if (existingPendingPause && existingPendingPause.length > 0) {
      setPickerPauseMeals(existingPendingPause);
    } else if (availableToPause.length === 1) {
      setPickerPauseMeals([...availableToPause]);
    } else {
      setPickerPauseMeals([]);
    }
    setPickerResumeMeals(existingPendingResume);
  };

  const handleApplyPicker = () => {
    if (!pickerDate) return;
    setPendingPauseByDate((prev) => {
      const next = { ...prev };
      if (pickerPauseMeals.length > 0) {
        next[pickerDate] = [...pickerPauseMeals];
      } else {
        delete next[pickerDate];
      }
      return next;
    });
    setPendingResumeByDate((prev) => {
      const next = { ...prev };
      if (pickerResumeMeals.length > 0) {
        next[pickerDate] = [...pickerResumeMeals];
      } else {
        delete next[pickerDate];
      }
      return next;
    });
    setPickerDate(null);
  };

  const handleSubmitPause = async () => {
    if (selectedPauseDates.length === 0) {
      setErrorMessage('Please select at least one date and meal to pause.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage('');

      const effectiveReason =
        selectedReason === 'Other Reason' && customReason.trim()
          ? customReason.trim()
          : selectedReason;

      const dateMeals = selectedPauseDates.map((d) => ({
        date: d,
        meals: pendingPauseByDate[d],
      }));

      const res = await fetch('/api/meal-pauses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerMobile: customer.mobile,
          customerName: customer.name,
          planName: customer.planName,
          originalStartDate: formatDisplayDate(startDate),
          originalEndDate: formatDisplayDate(parseDateFlexible(customer.endDate)),
          originalDurationDays: customer.durationDays || 7,
          requestedMeals: effectiveRequestedMeals,
          dateMeals,
          performedBy: mode,
          performerName: mode === 'admin' ? adminName : `Customer (${customer.name})`,
          reason: effectiveReason,
        }),
      });

      const data = await res.json();
      if (data.success) {
        onSuccess(data.state, data.message);
        setPendingPauseByDate({});
        setPendingResumeByDate({});
        setConfirmAction(null);
        onClose();
      } else {
        setErrorMessage(data.error || data.message || 'Failed to submit meal pause request.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Network error occurred while pausing meals.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmUnpause = async (customResumeMap?: Record<string, MealSession[]>) => {
    const sourceMap = customResumeMap || pendingResumeByDate;
    const dates = Object.keys(sourceMap).filter((d) => (sourceMap[d] || []).length > 0).sort();

    if (dates.length === 0) {
      setErrorMessage('Please select at least one paused meal to unpause.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage('');

      const dateMeals = dates.map((d) => ({
        date: d,
        meals: sourceMap[d],
      }));

      const res = await fetch('/api/meal-pauses', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerMobile: customer.mobile,
          dateMeals,
          performedBy: mode,
          performerName: mode === 'admin' ? adminName : `Customer (${customer.name})`,
          reason: mode === 'admin' ? 'Admin unpaused meals' : 'Customer resumed meals',
        }),
      });

      const data = await res.json();
      if (data.success) {
        onSuccess(data.state, data.message);
        setPendingPauseByDate({});
        setPendingResumeByDate({});
        setConfirmAction(null);
        onClose();
      } else {
        setErrorMessage(data.error || data.message || 'Failed to unpause meals.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Network error occurred while unpausing meals.');
    } finally {
      setSubmitting(false);
    }
  };

  // Generate calendar days for viewMonth & viewYear
  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const lastDay = new Date(viewYear, viewMonth + 1, 0);
    const startDayIndex = firstDay.getDay();
    const totalDays = lastDay.getDate();

    const days: Array<{
      dayNum: number;
      dateStr: string;
      isPast: boolean;
      isInSubscription: boolean;
      isSunday: boolean;
      scheduledMeals: MealSession[];
      alreadyPausedMeals: MealSession[];
      isFullDayPaused: boolean;
      isPartiallyPaused: boolean;
      pendingPauseMeals: MealSession[];
      pendingResumeMeals: MealSession[];
      isSelectable: boolean;
      pausedDetail?: { performedBy: 'customer' | 'admin'; performerName: string; pausedAt: string; reason?: string };
    }> = [];

    for (let i = 0; i < startDayIndex; i++) {
      days.push({
        dayNum: 0,
        dateStr: '',
        isPast: true,
        isInSubscription: false,
        isSunday: false,
        scheduledMeals: [],
        alreadyPausedMeals: [],
        isFullDayPaused: false,
        isPartiallyPaused: false,
        pendingPauseMeals: [],
        pendingResumeMeals: [],
        isSelectable: false,
      });
    }

    for (let d = 1; d <= totalDays; d++) {
      const cur = new Date(viewYear, viewMonth, d, 0, 0, 0);
      const curStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isPast = cur.getTime() < today.getTime();
      const isSunday = cur.getDay() === 0;
      const isInSubscription = cur.getTime() >= startDate.getTime() && cur.getTime() <= currentEndDate.getTime();
      const scheduledMeals = getScheduledMealsForDate(curStr, effectiveRequestedMeals);
      const alreadyPausedMeals = getPausedMealsForDate(pauseState, curStr, effectiveRequestedMeals);
      const isFullDayPaused =
        scheduledMeals.length > 0 && scheduledMeals.every((m) => alreadyPausedMeals.includes(m));
      const isPartiallyPaused = alreadyPausedMeals.length > 0 && !isFullDayPaused;
      const pendingPauseMeals = pendingPauseByDate[curStr] || [];
      const pendingResumeMeals = pendingResumeByDate[curStr] || [];

      // Enable pausing for future dates unless cycle pause limit is reached (already-paused dates stay clickable for unpausing)
      const isDateAlreadyPaused = alreadyPausedMeals.length > 0;
      const canAddNewDate = !isPickerAtPauseLimit || pendingPauseMeals.length > 0;
      const isSelectable =
        !isPast &&
        cur.getTime() >= startDate.getTime() &&
        scheduledMeals.length > 0 &&
        (isDateAlreadyPaused || canAddNewDate);

      days.push({
        dayNum: d,
        dateStr: curStr,
        isPast,
        isInSubscription,
        isSunday,
        scheduledMeals,
        alreadyPausedMeals,
        isFullDayPaused,
        isPartiallyPaused,
        pendingPauseMeals,
        pendingResumeMeals,
        isSelectable,
        pausedDetail: pausedDetailsMap.get(curStr),
      });
    }

    return days;
  }, [
    viewYear,
    viewMonth,
    today,
    startDate,
    currentEndDate,
    effectiveRequestedMeals,
    pauseState,
    pendingPauseByDate,
    pendingResumeByDate,
    pausedDetailsMap,
  ]);

  if (!isOpen) return null;

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  // Derived data for focused Meal Picker popup
  const pickerScheduledMeals = pickerDate
    ? getScheduledMealsForDate(pickerDate, effectiveRequestedMeals)
    : [];
  const pickerAlreadyPaused = pickerDate
    ? getPausedMealsForDate(pauseState, pickerDate, effectiveRequestedMeals)
    : [];
  const pickerAvailableMeals = pickerScheduledMeals.filter(
    (m) => !pickerAlreadyPaused.includes(m)
  );
  const pickerIsSunday = pickerDate ? isSundayDate(pickerDate) : false;

  const totalPendingPauseMealsCount = selectedPauseDates.reduce(
    (sum, d) => sum + (pendingPauseByDate[d]?.length || 0),
    0
  );
  const totalPendingResumeMealsCount = selectedUnpauseDates.reduce(
    (sum, d) => sum + (pendingResumeByDate[d]?.length || 0),
    0
  );

  return (
    <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center pt-[max(8px,env(safe-area-inset-top))] pb-[max(8px,env(safe-area-inset-bottom))] px-2 sm:p-4">
      <div className="bg-white rounded-2xl border border-[#EAE6DF] shadow-2xl w-full max-w-2xl overflow-hidden text-left flex flex-col max-h-[calc(100dvh-16px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] relative">

        {/* 1. TOP HEADER */}
        <div className="p-4 sm:p-5 border-b border-zinc-100 bg-zinc-50/70 flex items-center justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                mode === 'admin'
                  ? 'bg-[#EAF7EE] text-[#134E26] border-[#C9E7D2]'
                  : 'bg-emerald-100 text-emerald-900 border-emerald-200'
              }`}>
                {mode === 'admin' ? 'Admin Meal Scheduler' : 'Meal Scheduler'}
              </span>
              <span className="text-xs font-mono font-bold text-zinc-500">
                +91 {customer.mobile}
              </span>
              <span className="text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full">
                Sun: Lunch Only
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black font-heading text-zinc-950 flex items-center gap-2">
              <PauseCircle className="w-5 h-5 text-[#134E26]" />
              <span>{customer.name} • Meal Pause Calendar</span>
            </h2>
            <p className="text-xs text-zinc-500 font-medium mt-0.5">
              Tap any date to choose specific meals (<strong>Breakfast, Lunch, Dinner, or All</strong>). Sundays serve Lunch only.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white border border-zinc-200 hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 flex items-center justify-center transition-colors shrink-0 cursor-pointer shadow-2xs"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2. BODY CONTENT */}
        <div className="p-4 sm:p-5 space-y-5 overflow-y-auto flex-1">
          {errorMessage && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-2.5 text-xs text-red-700 font-bold">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* PAUSE CYCLE ALLOWANCE BANNER */}
          <div
            className={`p-3.5 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              limitStatus.needsAdminReview
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#C62828]'
                : limitStatus.isLimitReached
                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                : 'bg-[#ECFDF5] border-[#BBF7D0] text-[#0F4F2B]'
            }`}
          >
            <div className="font-bold flex items-center gap-2">
              <PauseCircle className="w-4 h-4 shrink-0" />
              <span>{limitStatus.summaryText}</span>
            </div>
            {limitStatus.needsAdminReview && (
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white border border-[#FECACA] text-[#C62828] shrink-0">
                Admin Flagged: {limitStatus.pauseDaysUsed}/{limitStatus.pauseLimit} Exceeded
              </span>
            )}
          </div>

          {/* SUBSCRIPTION & MEAL-WISE PAUSE SUMMARY */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-zinc-50/80 p-3.5 rounded-2xl border border-[#EAE6DF]">
            <div>
              <span className="text-[10px] uppercase font-bold text-zinc-400 block">Plan Meals</span>
              <span className="font-black text-zinc-900 text-xs mt-0.5 block">
                {effectiveRequestedMeals.join(', ')}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-zinc-400 block">Full Days Paused</span>
              <span className="font-black text-[#134E26] text-sm mt-0.5 block">
                {pauseState?.fullPausedDays ?? pauseState?.totalPausedDays ?? 0} Day(s)
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-zinc-400 block">Total Meal Slots Paused</span>
              <span className="font-black text-amber-800 text-sm mt-0.5 block">
                {pauseState?.totalPausedMeals ?? activePausedDates.reduce((s, d) => s + getPausedMealsForDate(pauseState, d, effectiveRequestedMeals).length, 0)} Meal(s)
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-zinc-400 block">Current Valid End</span>
              <span className="font-black text-emerald-800 text-sm mt-0.5 block">
                {formatDisplayDate(currentEndDate)}
              </span>
            </div>
          </div>

          {/* ACTIVE PAUSED DATES WITH MEAL TAGS */}
          {activePausedDates.length > 0 && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5 space-y-2.5 text-left">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                  <PauseCircle className="w-3.5 h-3.5 text-amber-700" />
                  <span>Active Meal Pauses ({activePausedDates.length} Date{activePausedDates.length > 1 ? 's' : ''}) — Tap to Modify or Unpause:</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const allMap: Record<string, MealSession[]> = {};
                    let allSelected = true;
                    for (const d of activePausedDates) {
                      const pMeals = getPausedMealsForDate(pauseState, d, effectiveRequestedMeals);
                      if (pMeals.length > 0) allMap[d] = pMeals;
                      const sel = pendingResumeByDate[d] || [];
                      if (pMeals.some((m) => !sel.includes(m))) allSelected = false;
                    }
                    setPendingResumeByDate(allSelected ? {} : allMap);
                  }}
                  className="text-[10px] font-black text-emerald-800 bg-emerald-100 hover:bg-emerald-200 px-2.5 py-1 rounded-lg border border-emerald-300 cursor-pointer"
                >
                  {selectedUnpauseDates.length === activePausedDates.length ? 'Clear Unpause' : 'Select All Paused to Resume'}
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {activePausedDates.map((dStr) => {
                  const pMeals = getPausedMealsForDate(pauseState, dStr, effectiveRequestedMeals);
                  const isFull = isWholeDatePaused(pauseState, dStr, effectiveRequestedMeals);
                  const summary = formatPausedMealsSummary(pMeals, dStr, effectiveRequestedMeals);
                  const hasResuming = (pendingResumeByDate[dStr] || []).length > 0;
                  return (
                    <button
                      key={dStr}
                      type="button"
                      onClick={() => openMealPickerForDate(dStr)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                        hasResuming
                          ? 'bg-emerald-600 text-white border-emerald-800 shadow-xs'
                          : isFull
                          ? 'bg-white text-amber-950 border-amber-300 hover:border-emerald-500'
                          : 'bg-white text-zinc-900 border-amber-200 hover:border-[#82CAA0]'
                      }`}
                    >
                      <span>{formatDisplayDate(parseDateFlexible(dStr))}</span>
                      <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                        hasResuming ? 'bg-emerald-800 text-white' : isFull ? 'bg-amber-200 text-amber-950' : 'bg-[#EAF7EE] text-[#134E26]'
                      }`}>
                        {summary}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* CALENDAR NAVIGATION + PERIOD PRESETS (1M | 3M | 6M | CUSTOM) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-heading font-black text-base text-zinc-900">
                {monthNames[viewMonth]} {viewYear}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {([
                  { id: '1M', label: '1M', offset: 0 },
                  { id: '3M', label: '3M', offset: 2 },
                  { id: '6M', label: '6M', offset: 5 },
                  { id: 'CUSTOM', label: 'Custom', offset: 0 },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setPauseViewPeriod(opt.id);
                      if (opt.id !== 'CUSTOM') {
                        const base = new Date(startDate.getFullYear(), startDate.getMonth() + opt.offset, 1);
                        setViewYear(base.getFullYear());
                        setViewMonth(base.getMonth());
                      }
                    }}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                      pauseViewPeriod === opt.id
                        ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]'
                        : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                {pauseViewPeriod === 'CUSTOM' && (
                  <input
                    type="month"
                    value={customJumpMonth || `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`}
                    onChange={(e) => {
                      setCustomJumpMonth(e.target.value);
                      const [yy, mm] = e.target.value.split('-');
                      if (yy && mm) {
                        setViewYear(parseInt(yy, 10));
                        setViewMonth(parseInt(mm, 10) - 1);
                      }
                    }}
                    aria-label="Jump to custom month"
                    className="px-2 py-0.5 rounded-lg border border-zinc-300 text-[10px] font-bold bg-white"
                  />
                )}

                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="w-8 h-8 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 flex items-center justify-center text-zinc-700 cursor-pointer"
                  title="Previous Month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="w-8 h-8 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 flex items-center justify-center text-zinc-700 cursor-pointer"
                  title="Next Month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-[10px] sm:text-[11px] font-black uppercase text-zinc-400">
              <span className="text-red-500">Sun<span className="hidden sm:inline"> (Lunch)</span></span>
              <span>Mon</span>
              <span>Tue</span>
              <span>Wed</span>
              <span>Thu</span>
              <span>Fri</span>
              <span>Sat</span>
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (cell.dayNum === 0) {
                  return <div key={`empty-${idx}`} className="h-12 sm:h-16 rounded-xl" />;
                }

                const hasPendingPause = cell.pendingPauseMeals.length > 0;
                const hasPendingResume = cell.pendingResumeMeals.length > 0;

                let bgClasses = 'bg-zinc-50 text-zinc-900 border border-[#EAE6DF] hover:border-[#82CAA0] cursor-pointer';
                if (hasPendingResume) {
                  bgClasses = 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-2 border-[#82CAA0] font-black shadow-sm cursor-pointer';
                } else if (hasPendingPause) {
                  bgClasses = 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-2 border-[#82CAA0] font-black shadow-sm cursor-pointer';
                } else if (cell.isFullDayPaused) {
                  bgClasses = 'bg-[#FEF2F2] text-[#C62828] border-2 border-[#C62828] hover:border-[#82CAA0] font-black cursor-pointer';
                } else if (cell.isPartiallyPaused) {
                  bgClasses = 'bg-[#FFFBEB] text-[#B45309] border-2 border-[#FDE68A] hover:border-[#82CAA0] font-bold cursor-pointer';
                } else if (!cell.isSelectable) {
                  bgClasses = 'bg-zinc-100/50 text-zinc-300 border border-zinc-200/40 cursor-not-allowed opacity-50';
                }

                const existingPausedBadge = formatMealsShortBadge(
                  cell.alreadyPausedMeals,
                  cell.dateStr,
                  effectiveRequestedMeals
                );
                const pendingPauseBadge = formatMealsShortBadge(
                  cell.pendingPauseMeals,
                  cell.dateStr,
                  effectiveRequestedMeals
                );

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    disabled={!cell.isSelectable && cell.alreadyPausedMeals.length === 0}
                    onClick={() => openMealPickerForDate(cell.dateStr)}
                    className={`h-12 sm:h-16 rounded-xl p-1 sm:p-1.5 flex flex-col justify-between transition-all relative text-left select-none min-w-0 ${bgClasses}`}
                  >
                    <div className="flex items-center justify-between w-full gap-0.5">
                      <span className={`text-xs sm:text-sm font-bold ${cell.isSunday && !hasPendingPause && !hasPendingResume ? 'text-red-600' : ''}`}>
                        {cell.dayNum}
                      </span>

                      {hasPendingResume ? (
                        <span className="text-[8px] uppercase bg-emerald-800 text-white px-1 rounded font-black truncate">
                          RES
                        </span>
                      ) : hasPendingPause ? (
                        <span className="text-[8px] uppercase bg-white/20 text-white px-1 rounded font-black truncate">
                          {pendingPauseBadge}
                        </span>
                      ) : cell.isFullDayPaused ? (
                        <span className="text-[8px] uppercase bg-amber-300 text-amber-950 px-1 rounded font-black truncate">
                          ALL
                        </span>
                      ) : cell.isPartiallyPaused ? (
                        <span className="text-[8px] uppercase bg-amber-200 text-amber-950 px-1 rounded font-black truncate">
                          {existingPausedBadge}
                        </span>
                      ) : null}
                    </div>

                    <div className="text-[8px] sm:text-[9px] truncate w-full">
                      {hasPendingResume ? (
                        <span className="text-emerald-100 font-bold block truncate">
                          -{cell.pendingResumeMeals.map((m) => m[0]).join(',')}
                        </span>
                      ) : hasPendingPause ? (
                        <span className="text-[#D5F2DD] font-bold block truncate">
                          Pause: {pendingPauseBadge}
                        </span>
                      ) : cell.alreadyPausedMeals.length > 0 ? (
                        <span className="text-amber-900 font-bold block truncate">
                          Paused: {existingPausedBadge}
                        </span>
                      ) : cell.isSelectable ? (
                        <span className={`${cell.isSunday ? 'text-red-500 font-bold' : 'text-zinc-400 font-medium'} block truncate`}>
                          {cell.isSunday ? 'Lunch only' : 'Select meal'}
                        </span>
                      ) : cell.isPast ? (
                        <span className="text-zinc-300 block truncate">Past</span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* CALENDAR LEGEND */}
          <div className="flex items-center gap-3 flex-wrap text-[11px] text-zinc-500 pt-1 border-t border-zinc-100">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-amber-50 border-2 border-amber-300" />
              <span>Partial Meal Pause</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-amber-100 border-2 border-amber-400" />
              <span>Full Day Paused (All Meals)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-[#48A670]" />
              <span>Selected to Pause</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-emerald-600" />
              <span>Selected to Resume</span>
            </div>
          </div>

          {/* PENDING PAUSE REVIEW */}
          {selectedPauseDates.length > 0 && (
            <div className="bg-[#EAF7EE] border-2 border-[#C9E7D2] rounded-2xl p-4 space-y-3.5 text-left">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#134E26]" />
                  <span className="font-heading font-black text-sm text-[#102A18]">
                    {totalPendingPauseMealsCount} Meal(s) Selected across {selectedPauseDates.length} Date(s)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingPauseByDate({});
                    if (confirmAction === 'pause') setConfirmAction(null);
                  }}
                  className="text-xs font-bold text-[#134E26] underline cursor-pointer"
                >
                  Clear Selection
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {selectedPauseDates.map((dateStr) => {
                  const mList = pendingPauseByDate[dateStr] || [];
                  const summary = formatPausedMealsSummary(mList, dateStr, effectiveRequestedMeals);
                  return (
                    <span
                      key={dateStr}
                      className="inline-flex items-center gap-1.5 bg-white border border-[#C9E7D2] text-[#102A18] px-2.5 py-1 rounded-lg text-xs font-black"
                    >
                      <span>{formatDisplayDate(parseDateFlexible(dateStr))}:</span>
                      <span className="text-[#134E26] font-mono text-[11px]">{summary}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingPauseByDate((prev) => {
                            const next = { ...prev };
                            delete next[dateStr];
                            return next;
                          })
                        }
                        className="text-zinc-400 hover:text-red-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-black uppercase text-zinc-600">
                  Select Reason for Meal Pause
                </label>
                <select
                  value={selectedReason}
                  onChange={(e) => setSelectedReason(e.target.value)}
                  className="w-full bg-white border border-zinc-200 rounded-xl px-3.5 py-2 text-xs font-bold text-zinc-900 outline-none focus:ring-2 focus:ring-[#134E26]"
                >
                  {PAUSE_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>

                {selectedReason === 'Other Reason' && (
                  <input
                    type="text"
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Specify your pause reason..."
                    className="w-full bg-white border border-zinc-200 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-900 outline-none"
                  />
                )}
              </div>

              <div className="bg-white p-3 rounded-xl border border-[#C9E7D2] flex items-center justify-between gap-3 flex-wrap text-xs">
                <div>
                  <span className="text-[10px] text-zinc-400 uppercase font-bold block">Extension Rule</span>
                  <span className="font-semibold text-zinc-700">
                    Only Full-Day Pauses (All Meals) add +1 extension day
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-emerald-700 uppercase font-black block">
                    Projected End Date ({projectedFullDaysAfterPause} Full Days)
                  </span>
                  <span className="font-black text-emerald-950 text-sm">
                    {formatDisplayDate(parseDateFlexible(projectedEndDateStr))}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* PENDING UNPAUSE REVIEW */}
          {selectedUnpauseDates.length > 0 && (
            <div className="bg-emerald-50/80 border-2 border-emerald-300 rounded-2xl p-4 space-y-3 text-left">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <PlayCircle className="w-4 h-4 text-emerald-700" />
                  <span className="font-heading font-black text-sm text-emerald-950">
                    {totalPendingResumeMealsCount} Meal(s) Selected to Resume across {selectedUnpauseDates.length} Date(s)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingResumeByDate({});
                    if (confirmAction === 'unpause') setConfirmAction(null);
                  }}
                  className="text-xs font-bold text-emerald-700 underline cursor-pointer"
                >
                  Clear Selection
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {selectedUnpauseDates.map((dateStr) => {
                  const rMeals = pendingResumeByDate[dateStr] || [];
                  return (
                    <span
                      key={dateStr}
                      className="inline-flex items-center gap-1.5 bg-white border border-emerald-300 text-emerald-950 px-2.5 py-1 rounded-lg text-xs font-black"
                    >
                      <span>{formatDisplayDate(parseDateFlexible(dateStr))}: Resume {rMeals.join(', ')}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingResumeByDate((prev) => {
                            const next = { ...prev };
                            delete next[dateStr];
                            return next;
                          })
                        }
                        className="text-zinc-400 hover:text-red-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>

              <div className="bg-white p-3 rounded-xl border border-emerald-200 flex items-center justify-between gap-3 flex-wrap text-xs">
                <div>
                  <span className="text-[10px] text-zinc-400 uppercase font-bold block">Remaining Full Paused Days</span>
                  <span className="font-bold text-zinc-700">{projectedFullDaysAfterUnpause} Days</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-emerald-700 uppercase font-black block">
                    Adjusted End Date
                  </span>
                  <span className="font-black text-emerald-950 text-sm">
                    {formatDisplayDate(parseDateFlexible(projectedUnpauseEndDateStr))}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* CONFIRMATION CALLOUTS */}
          {confirmAction === 'pause' && selectedPauseDates.length > 0 && (
            <div ref={confirmBoxRef} className="p-4 bg-amber-50 border-2 border-amber-300 rounded-2xl space-y-1.5 text-left">
              <div className="flex items-center gap-2 text-xs font-black text-amber-900">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Confirm Meal-Wise Pause</span>
              </div>
              <p className="text-xs text-amber-800 leading-relaxed font-medium">
                Only your selected meals will be excluded from kitchen &amp; delivery executive dispatches. Non-paused meals on those dates will continue to be delivered normally.
              </p>
            </div>
          )}

          {confirmAction === 'unpause' && selectedUnpauseDates.length > 0 && (
            <div ref={confirmBoxRef} className="p-4 bg-emerald-50 border-2 border-emerald-400 rounded-2xl space-y-1.5 text-left">
              <div className="flex items-center gap-2 text-xs font-black text-emerald-950">
                <PlayCircle className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Confirm Resume Selected Meals</span>
              </div>
              <p className="text-xs text-emerald-900 leading-relaxed font-medium">
                Delivery will resume for the selected meal session(s) on those dates and appear in kitchen &amp; delivery executive queues.
              </p>
            </div>
          )}

          {/* AUDIT HISTORY */}
          {pauseState?.events && pauseState.events.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-zinc-100">
              <div className="flex items-center justify-between">
                <span className="font-heading font-black text-xs text-zinc-950 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#134E26]" />
                  <span>Meal-Wise Pause &amp; Extension History</span>
                </span>
                <span className="text-[10px] text-zinc-400 font-mono">
                  {pauseState.events.length} Action(s)
                </span>
              </div>

              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {pauseState.events.map((evt) => (
                  <div
                    key={evt.id}
                    className="p-3 bg-zinc-50 border border-[#EAE6DF] rounded-xl text-xs space-y-1 text-left"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[9px] font-black uppercase px-2 py-0.2 rounded-full border ${
                          evt.performedBy === 'admin'
                            ? 'bg-[#EAF7EE] text-[#134E26] border-[#C9E7D2]'
                            : 'bg-blue-100 text-blue-900 border-blue-200'
                        }`}>
                          {evt.performedBy === 'admin' ? 'Admin' : 'Customer'}
                        </span>
                        <span className="font-black text-zinc-900">
                          {evt.actionType === 'meals_resumed' ? 'Meals Resumed' : 'Meals Paused'}
                        </span>
                      </div>
                      <span className="text-[10px] text-zinc-400 font-mono">
                        {new Date(evt.createdAt).toLocaleString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div className="text-[11px] text-zinc-700 flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-semibold">
                        {evt.mealsSummary || evt.pausedDates.map((d) => formatDisplayDate(parseDateFlexible(d))).join(', ')}
                        {evt.reason && ` (${evt.reason})`}
                      </span>
                      <span className="text-[10px] font-mono text-emerald-700 font-bold">
                        End: {formatDisplayDate(parseDateFlexible(evt.revisedEndDate))}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 3. FOOTER ACTIONS */}
        <div className="p-4 sm:p-5 border-t border-zinc-100 bg-zinc-50/70 flex items-center justify-between gap-2.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 font-bold text-xs cursor-pointer"
          >
            Close
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            {!confirmAction ? (
              <>
                {activePausedDates.length > 0 && (
                  selectedUnpauseDates.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('unpause')}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-md flex items-center gap-2 cursor-pointer"
                    >
                      <PlayCircle className="w-4 h-4 text-emerald-200" />
                      <span>Review Resume ({totalPendingResumeMealsCount} Meals)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const allMap: Record<string, MealSession[]> = {};
                        for (const d of activePausedDates) {
                          const pMeals = getPausedMealsForDate(pauseState, d, effectiveRequestedMeals);
                          if (pMeals.length > 0) allMap[d] = pMeals;
                        }
                        setPendingResumeByDate(allMap);
                        setConfirmAction('unpause');
                      }}
                      className="bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-black text-xs px-4 py-2.5 rounded-xl cursor-pointer flex items-center gap-2"
                    >
                      <PlayCircle className="w-4 h-4 text-emerald-700" />
                      <span>Unpause All ({activePausedDates.length} Dates)</span>
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={selectedPauseDates.length === 0}
                  onClick={() => setConfirmAction('pause')}
                  className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-xs px-4 sm:px-5 py-2.5 rounded-xl shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <PauseCircle className="w-4 h-4 text-[#B8E6C5]" />
                  <span>Review Pause ({totalPendingPauseMealsCount} Meals)</span>
                </button>
              </>
            ) : confirmAction === 'pause' ? (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-zinc-600 hover:bg-zinc-200 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitPause}
                  className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-xs px-5 py-2.5 rounded-xl shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#D5F2DD]" />
                  <span>{submitting ? 'Submitting...' : 'Confirm Pause'}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-zinc-600 hover:bg-zinc-200 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={submitting || selectedUnpauseDates.length === 0}
                  onClick={() => handleConfirmUnpause()}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <PlayCircle className="w-4 h-4 text-emerald-100" />
                  <span>{submitting ? 'Resuming...' : 'Confirm Resume'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* ===================================================================== */}
        {/* FOCUSED MEAL SELECTION POPUP ("Which meal would you like to pause?")  */}
        {/* ===================================================================== */}
        {pickerDate && (
          <div className="absolute inset-0 z-[95] bg-black/55 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
            <div className="bg-white rounded-2xl border border-[#EAE6DF] shadow-2xl w-full max-w-md max-h-[85dvh] overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-[#EAE6DF] bg-[#FBF7EE] flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-[10px] font-black uppercase bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] px-2.5 py-0.5 rounded-full">
                      {formatDisplayDate(parseDateFlexible(pickerDate))}
                    </span>
                    {pickerIsSunday && (
                      <span className="text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                        <Sun className="w-3 h-3 text-amber-700" />
                        <span>Sunday • Lunch Only</span>
                      </span>
                    )}
                  </div>
                  <h3 className="text-base sm:text-lg font-black font-heading text-[#181A18] flex items-center gap-2">
                    <Utensils className="w-4 h-4 text-[#EA7317]" />
                    <span>Which meal would you like to pause?</span>
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerDate(null)}
                  className="w-7 h-7 rounded-full bg-white border border-zinc-200 hover:bg-zinc-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 min-h-0">
                {pickerIsSunday && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-950">
                    Stuvvy prepares and delivers <strong>ONLY Lunch on Sundays</strong>. Breakfast and Dinner are not scheduled on Sundays.
                  </div>
                )}

                {/* AVAILABLE ACTIVE MEALS TO PAUSE */}
                {pickerAvailableMeals.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500">
                        Active Meals on This Date
                      </span>
                      {pickerAvailableMeals.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const allChosen = pickerAvailableMeals.every((m) => pickerPauseMeals.includes(m));
                            setPickerPauseMeals(allChosen ? [] : [...pickerAvailableMeals]);
                          }}
                          className={`text-[11px] font-black px-2.5 py-1 rounded-lg border cursor-pointer transition-all ${
                            pickerAvailableMeals.every((m) => pickerPauseMeals.includes(m))
                              ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                              : 'bg-[#FBF7EE] text-[#134E26] border-[#C9E7D2] hover:bg-[#EAF7EE]'
                          }`}
                        >
                          All Meals
                        </button>
                      )}
                    </div>

                    <div className="space-y-2">
                      {pickerAvailableMeals.map((meal) => {
                        const checked = pickerPauseMeals.includes(meal);
                        return (
                          <label
                            key={meal}
                            className={`flex items-center justify-between p-3 rounded-xl border-2 cursor-pointer transition-all ${
                              checked
                                ? 'bg-[#EAF7EE] border-[#82CAA0] text-[#102A18]'
                                : 'bg-white border-[#EAE6DF] hover:border-zinc-300 text-zinc-800'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setPickerPauseMeals((prev) => Array.from(new Set([...prev, meal])));
                                  } else {
                                    setPickerPauseMeals((prev) => prev.filter((m) => m !== meal));
                                  }
                                }}
                                className="w-4 h-4 accent-[#134E26] cursor-pointer"
                              />
                              <span className="text-xs font-black">{meal}</span>
                            </div>
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              checked ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]' : 'bg-zinc-100 text-zinc-500'
                            }`}>
                              {checked ? 'Will Pause' : 'Active Delivery'}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ALREADY PAUSED MEALS ON THIS DATE (SELECT TO UNPAUSE/RESUME) */}
                {pickerAlreadyPaused.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-zinc-100">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-amber-800">
                        Currently Paused Meals (Select to Resume)
                      </span>
                      {pickerAlreadyPaused.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const allRes = pickerAlreadyPaused.every((m) => pickerResumeMeals.includes(m));
                            setPickerResumeMeals(allRes ? [] : [...pickerAlreadyPaused]);
                          }}
                          className="text-[10px] font-black text-emerald-800 underline cursor-pointer"
                        >
                          {pickerAlreadyPaused.every((m) => pickerResumeMeals.includes(m)) ? 'Clear' : 'Resume All'}
                        </button>
                      )}
                    </div>

                    <div className="space-y-2">
                      {pickerAlreadyPaused.map((meal) => {
                        const resumeChecked = pickerResumeMeals.includes(meal);
                        return (
                          <label
                            key={`resume-${meal}`}
                            className={`flex items-center justify-between p-3 rounded-xl border-2 cursor-pointer transition-all ${
                              resumeChecked
                                ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                                : 'bg-amber-50/70 border-amber-200 text-amber-950'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={resumeChecked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setPickerResumeMeals((prev) => Array.from(new Set([...prev, meal])));
                                  } else {
                                    setPickerResumeMeals((prev) => prev.filter((m) => m !== meal));
                                  }
                                }}
                                className="w-4 h-4 accent-emerald-700 cursor-pointer"
                              />
                              <span className="text-xs font-black">{meal}</span>
                            </div>
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              resumeChecked ? 'bg-emerald-700 text-white' : 'bg-amber-200 text-amber-950'
                            }`}>
                              {resumeChecked ? 'Will Resume' : 'Currently Paused'}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 border-t border-[#EAE6DF] bg-[#FBF7EE] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPickerDate(null)}
                  className="px-4 py-2 rounded-xl bg-white border border-[#EAE6DF] text-xs font-bold text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyPicker}
                  className="px-5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-black shadow-sm cursor-pointer"
                >
                  Apply Selection
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
