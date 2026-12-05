'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  X,
  CheckCircle2,
  AlertCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  User,
  Info,
  PlayCircle,
  PauseCircle,
  RotateCcw,
  Sparkles,
  HelpCircle,
} from 'lucide-react';
import { parseDateFlexible, formatDisplayDate, calculateExtendedEndDate } from '@/utils/subscriptionUtils';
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

export const MealPauseModal: React.FC<MealPauseModalProps> = ({
  isOpen,
  onClose,
  customer,
  mode,
  adminName = 'Stuvvy Admin',
  pauseState,
  onSuccess,
}) => {
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [selectedUnpauseDates, setSelectedUnpauseDates] = useState<string[]>([]);
  const [selectedReason, setSelectedReason] = useState<string>(PAUSE_REASONS[0]);
  const [customReason, setCustomReason] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmAction, setConfirmAction] = useState<'pause' | 'unpause' | null>(null);
  const confirmBoxRef = useRef<HTMLDivElement | null>(null);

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

    // Safety guard: ensure year is not corrupted (e.g. 2001) and end date is after start date
    if (d.getFullYear() < startDate.getFullYear()) {
      d.setFullYear(startDate.getFullYear());
    }
    if (d.getTime() < startDate.getTime()) {
      const dur = customer.durationDays || 30;
      d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + dur - 1);
    }

    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
  }, [customer.endDate, customer.durationDays, startDate, pauseState?.currentEndDate]);

  // Active paused dates set for fast lookup
  const activePausedDates = useMemo(() => {
    return (pauseState?.activePausedDates || []).slice().sort();
  }, [pauseState?.activePausedDates]);

  const activePausedDatesSet = useMemo(() => {
    return new Set(activePausedDates);
  }, [activePausedDates]);

  // Paused date details map
  const pausedDetailsMap = useMemo(() => {
    const map = new Map<string, { performedBy: 'customer' | 'admin'; performerName: string; pausedAt: string; reason?: string }>();
    if (pauseState?.pausedDatesDetails) {
      for (const d of pauseState.pausedDatesDetails) {
        map.set(d.date, d);
      }
    }
    return map;
  }, [pauseState?.pausedDatesDetails]);

  // Calendar month state (opens on current month if plan is active today, else start date month)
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

  // Calculate extended end date with newly selected pause dates
  const projectedEndDateStr = useMemo(() => {
    const totalPausedCount = (pauseState?.totalPausedDays || 0) + selectedDates.length;
    const baseEnd = pauseState?.originalEndDate || formatDisplayDate(parseDateFlexible(customer.endDate));
    return calculateExtendedEndDate(baseEnd, totalPausedCount);
  }, [pauseState, customer.endDate, selectedDates.length]);

  // Calculate adjusted end date if selected paused dates are unpaused
  const projectedUnpauseEndDateStr = useMemo(() => {
    const remainingPausedCount = Math.max(0, (pauseState?.totalPausedDays || 0) - selectedUnpauseDates.length);
    const baseEnd = pauseState?.originalEndDate || formatDisplayDate(parseDateFlexible(customer.endDate));
    return calculateExtendedEndDate(baseEnd, remainingPausedCount);
  }, [pauseState, customer.endDate, selectedUnpauseDates.length]);

  // Navigation & interaction handlers (placed before conditional return only after all hooks)

  // Navigate calendar month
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

  // Toggle paused date for unpausing
  const toggleUnpauseDate = (dateStr: string) => {
    setErrorMessage('');
    setConfirmAction(null);
    if (selectedUnpauseDates.includes(dateStr)) {
      setSelectedUnpauseDates(selectedUnpauseDates.filter((d) => d !== dateStr));
    } else {
      setSelectedUnpauseDates([...selectedUnpauseDates, dateStr].sort());
    }
  };

  // Toggle date selection on calendar
  const handleDateClick = (dateStr: string, isSelectable: boolean, isAlreadyPaused: boolean) => {
    setErrorMessage('');
    setConfirmAction(null);
    if (isAlreadyPaused) {
      toggleUnpauseDate(dateStr);
      return;
    }
    if (!isSelectable) return;

    if (selectedDates.includes(dateStr)) {
      setSelectedDates(selectedDates.filter((d) => d !== dateStr));
    } else {
      setSelectedDates([...selectedDates, dateStr].sort());
    }
  };

  // Submit Pause Request
  const handleSubmitPause = async () => {
    if (selectedDates.length === 0) {
      setErrorMessage('Please select at least one future date to pause meals.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage('');

      const effectiveReason = selectedReason === 'Other Reason' && customReason.trim()
        ? customReason.trim()
        : selectedReason;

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
          datesToPause: selectedDates,
          performedBy: mode,
          performerName: mode === 'admin' ? adminName : `Customer (${customer.name})`,
          reason: effectiveReason,
        }),
      });

      const data = await res.json();
      if (data.success) {
        onSuccess(data.state, data.message);
        setSelectedDates([]);
        setSelectedUnpauseDates([]);
        setConfirmAction(null);
        onClose();
      } else {
        setErrorMessage(data.error || 'Failed to submit meal pause request.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Network error occurred while pausing meals.');
    } finally {
      setSubmitting(false);
    }
  };

  // Unpause / Resume Meals for one or more paused dates
  const handleConfirmUnpause = async (datesToUnpause: string[] = selectedUnpauseDates) => {
    if (datesToUnpause.length === 0) {
      setErrorMessage('Please select at least one paused date to unpause.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage('');

      const res = await fetch('/api/meal-pauses', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerMobile: customer.mobile,
          datesToResume: datesToUnpause,
          performedBy: mode,
          performerName: mode === 'admin' ? adminName : `Customer (${customer.name})`,
          reason: mode === 'admin' ? 'Admin unpaused meals' : 'Customer resumed meals',
        }),
      });

      const data = await res.json();
      if (data.success) {
        onSuccess(data.state, data.message);
        setSelectedUnpauseDates([]);
        setSelectedDates([]);
        setConfirmAction(null);
        onClose();
      } else {
        setErrorMessage(data.error || 'Failed to unpause meals.');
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
    const startDayIndex = firstDay.getDay(); // 0 = Sun, 1 = Mon, ...
    const totalDays = lastDay.getDate();

    const days: Array<{
      dayNum: number;
      dateStr: string;
      isPast: boolean;
      isInSubscription: boolean;
      isAlreadyPaused: boolean;
      isSelected: boolean;
      isSelectedToUnpause: boolean;
      isSelectable: boolean;
      isSunday: boolean;
      pausedDetail?: { performedBy: 'customer' | 'admin'; performerName: string; pausedAt: string; reason?: string };
    }> = [];

    // Blank cells before month start
    for (let i = 0; i < startDayIndex; i++) {
      days.push({
        dayNum: 0,
        dateStr: '',
        isPast: true,
        isInSubscription: false,
        isAlreadyPaused: false,
        isSelected: false,
        isSelectedToUnpause: false,
        isSelectable: false,
        isSunday: false,
      });
    }

    for (let d = 1; d <= totalDays; d++) {
      const cur = new Date(viewYear, viewMonth, d, 0, 0, 0);
      const curStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isPast = cur.getTime() < today.getTime();
      const isSunday = cur.getDay() === 0;

      // Inside subscription window: between startDate and currentEndDate
      const isInSubscription = cur.getTime() >= startDate.getTime() && cur.getTime() <= currentEndDate.getTime();

      const isAlreadyPaused = activePausedDatesSet.has(curStr);
      const isSelected = selectedDates.includes(curStr);
      const isSelectedToUnpause = isAlreadyPaused && selectedUnpauseDates.includes(curStr);

      // Selectable: not past, in subscription, not already paused
      const isSelectable = !isPast && isInSubscription && !isAlreadyPaused;

      days.push({
        dayNum: d,
        dateStr: curStr,
        isPast,
        isInSubscription,
        isAlreadyPaused,
        isSelected,
        isSelectedToUnpause,
        isSelectable,
        isSunday,
        pausedDetail: pausedDetailsMap.get(curStr),
      });
    }

    return days;
  }, [viewYear, viewMonth, today, startDate, currentEndDate, activePausedDatesSet, selectedDates, selectedUnpauseDates, pausedDetailsMap]);

  if (!isOpen) return null;

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-[#EAE6DF] shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 my-auto text-left flex flex-col max-h-[92vh]">

        {/* 1. TOP HEADER */}
        <div className="p-5 sm:p-6 border-b border-zinc-100 bg-zinc-50/70 flex items-center justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                mode === 'admin'
                  ? 'bg-[#EAF7EE] text-[#134E26] border-[#C9E7D2]'
                  : 'bg-emerald-100 text-emerald-900 border-emerald-200'
              }`}>
                {mode === 'admin' ? 'Admin Meal Pause Management' : 'My Account Meal Pause'}
              </span>
              <span className="text-xs font-mono font-bold text-zinc-500">
                +91 {customer.mobile}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black font-heading text-zinc-950 flex items-center gap-2">
              <PauseCircle className="w-5 h-5 text-[#134E26]" />
              <span>{customer.name} • Meal Pause & Extension</span>
            </h2>
            <p className="text-xs text-zinc-500 font-medium mt-0.5">
              Click available dates to <strong>pause</strong>, or click paused dates to <strong>unpause</strong> &amp; resume delivery.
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

        {/* 2. BODY CONTENT (SCROLLABLE) */}
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto flex-1">

          {/* ERROR ALERT */}
          {errorMessage && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-2.5 text-xs text-red-700 font-bold">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* ACTIVE SUBSCRIPTION & EXTENSION SUMMARY CARD */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-zinc-50/80 p-4 rounded-2xl border border-[#EAE6DF]">
            <div>
              <span className="text-[10px] uppercase font-bold text-zinc-400 block">Subscription Start</span>
              <span className="font-black text-zinc-900 text-sm mt-0.5 block">
                {formatDisplayDate(startDate)}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-zinc-400 block">Original End Date</span>
              <span className="font-black text-zinc-900 text-sm mt-0.5 block">
                {(() => {
                  const origStr = pauseState?.originalEndDate || customer.endDate;
                  let d = parseDateFlexible(origStr);
                  if (d.getFullYear() < startDate.getFullYear()) {
                    d.setFullYear(startDate.getFullYear());
                  }
                  return formatDisplayDate(d);
                })()}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-amber-700 block">Total Paused Days</span>
              <span className="font-black text-amber-900 text-sm mt-0.5 block">
                {pauseState?.totalPausedDays || 0} Day(s)
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-emerald-700 block">Current Valid End Date</span>
              <span className="font-black text-emerald-900 text-sm mt-0.5 block">
                {formatDisplayDate(currentEndDate)}
              </span>
            </div>
          </div>

          {/* ACTIVE PAUSED DATES QUICK-UNPAUSE BAR */}
          {activePausedDates.length > 0 && (
            <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-900 mr-1">
                  Paused Dates ({activePausedDates.length}):
                </span>
                {activePausedDates.map((dStr) => {
                  const isMarked = selectedUnpauseDates.includes(dStr);
                  return (
                    <button
                      key={dStr}
                      type="button"
                      onClick={() => toggleUnpauseDate(dStr)}
                      title={isMarked ? 'Click to deselect unpause' : 'Click to select for unpause'}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                        isMarked
                          ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                          : 'bg-white text-amber-950 border-amber-300 hover:border-emerald-500 hover:bg-emerald-50'
                      }`}
                    >
                      <PlayCircle className={`w-3 h-3 ${isMarked ? 'text-emerald-100' : 'text-emerald-600'}`} />
                      <span>{formatDisplayDate(parseDateFlexible(dStr))}</span>
                      {isMarked && <CheckCircle2 className="w-3 h-3 text-white" />}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setErrorMessage('');
                  setConfirmAction(null);
                  if (selectedUnpauseDates.length === activePausedDates.length) {
                    setSelectedUnpauseDates([]);
                  } else {
                    setSelectedUnpauseDates([...activePausedDates]);
                  }
                }}
                className="text-[11px] font-black text-emerald-800 hover:text-emerald-950 bg-white border border-emerald-200 hover:bg-emerald-50 px-2.5 py-1 rounded-lg transition-colors cursor-pointer shrink-0 self-start sm:self-center"
              >
                {selectedUnpauseDates.length === activePausedDates.length ? 'Clear Unpause' : 'Select All to Unpause'}
              </button>
            </div>
          )}

          {/* CALENDAR NAVIGATION */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-heading font-black text-base text-zinc-900">
                {monthNames[viewMonth]} {viewYear}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="w-8 h-8 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 flex items-center justify-center text-zinc-700 transition-colors cursor-pointer shadow-2xs"
                  title="Previous Month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="w-8 h-8 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 flex items-center justify-center text-zinc-700 transition-colors cursor-pointer shadow-2xs"
                  title="Next Month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* WEEKDAY LABELS */}
            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-black uppercase text-zinc-400">
              <span className="text-red-500">Sun</span>
              <span>Mon</span>
              <span>Tue</span>
              <span>Wed</span>
              <span>Thu</span>
              <span>Fri</span>
              <span>Sat</span>
            </div>

            {/* CALENDAR GRID */}
            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (cell.dayNum === 0) {
                  return <div key={`empty-${idx}`} className="h-12 sm:h-14 rounded-xl" />;
                }

                // Styling logic based on state
                let bgClasses = 'bg-zinc-50 text-zinc-900 border border-[#EAE6DF] hover:border-purple-400 cursor-pointer';

                if (cell.isSelectedToUnpause) {
                  bgClasses = 'bg-emerald-600 text-white border-2 border-emerald-800 font-black shadow-sm scale-[1.02] cursor-pointer';
                } else if (cell.isAlreadyPaused) {
                  bgClasses = 'bg-amber-100/90 text-amber-950 border-2 border-amber-400 hover:border-emerald-500 font-black cursor-pointer shadow-2xs';
                } else if (cell.isSelected) {
                  bgClasses = 'bg-[#134E26] text-white border-2 border-[#134E26] font-black shadow-sm scale-[1.02] cursor-pointer';
                } else if (cell.isPast || !cell.isInSubscription) {
                  bgClasses = 'bg-zinc-100/50 text-zinc-300 border border-zinc-200/40 cursor-not-allowed opacity-50';
                }

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    disabled={!cell.isSelectable && !cell.isAlreadyPaused}
                    onClick={() => handleDateClick(cell.dateStr, cell.isSelectable, cell.isAlreadyPaused)}
                    title={
                      cell.isSelectedToUnpause
                        ? `Selected to unpause on ${cell.dateStr}. Click to keep paused.`
                        : cell.isAlreadyPaused
                        ? `Paused on ${cell.dateStr} by ${cell.pausedDetail?.performerName || 'User'}. Click to unpause meals.`
                        : cell.isSelected
                        ? `Selected to pause on ${cell.dateStr}`
                        : cell.isSelectable
                        ? `Click to pause meals on ${cell.dateStr}`
                        : `Not selectable`
                    }
                    className={`h-12 sm:h-14 rounded-xl p-1 sm:p-1.5 flex flex-col justify-between transition-all relative text-left select-none ${bgClasses}`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className={`text-xs sm:text-sm font-bold ${cell.isSunday && !cell.isSelected && !cell.isSelectedToUnpause ? 'text-red-600' : ''}`}>
                        {cell.dayNum}
                      </span>

                      {cell.isSelectedToUnpause ? (
                        <span className="text-[8px] uppercase tracking-wider bg-emerald-800 text-white px-1 py-0.2 rounded font-black">
                          UNPAUSE
                        </span>
                      ) : cell.isAlreadyPaused ? (
                        <span className="text-[8px] uppercase tracking-wider bg-amber-200 text-amber-950 px-1 py-0.2 rounded font-black">
                          PAUSED
                        </span>
                      ) : null}

                      {cell.isSelected && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#D5F2DD] shrink-0" />
                      )}
                    </div>

                    <div className="text-[8px] sm:text-[9px] truncate">
                      {cell.isSelectedToUnpause ? (
                        <span className="text-emerald-100 font-bold block truncate">Resume</span>
                      ) : cell.isAlreadyPaused ? (
                        <span className="text-amber-800 font-bold block truncate">
                          {cell.pausedDetail?.performedBy === 'admin' ? 'Admin' : 'You'} • Tap
                        </span>
                      ) : cell.isSelected ? (
                        <span className="text-[#D5F2DD] font-bold block truncate">Pause</span>
                      ) : cell.isSelectable ? (
                        <span className="text-zinc-400 font-medium block truncate">Available</span>
                      ) : cell.isPast ? (
                        <span className="text-zinc-300 font-medium block truncate">Past</span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* CALENDAR LEGEND */}
          <div className="flex items-center gap-3 sm:gap-4 flex-wrap text-[11px] text-zinc-500 pt-1 border-t border-zinc-100">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-zinc-50 border border-zinc-300" />
              <span>Available Meal Date</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-[#134E26]" />
              <span>Selected to Pause</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-amber-100 border border-amber-400" />
              <span>Paused (Click to Unpause)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-emerald-600" />
              <span>Selected to Unpause</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded bg-zinc-100 opacity-60" />
              <span>Past / Outside Plan</span>
            </div>
          </div>

          {/* SELECTED DATES REVIEW & EXTENSION PREVIEW (PAUSE) */}
          {selectedDates.length > 0 && (
            <div className="bg-[#EAF7EE] border-2 border-[#C9E7D2] rounded-2xl p-4 sm:p-5 space-y-4 text-left">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#134E26]" />
                  <span className="font-heading font-black text-sm text-[#102A18]">
                    {selectedDates.length} Date(s) Selected for Meal Pause
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDates([]);
                    if (confirmAction === 'pause') setConfirmAction(null);
                  }}
                  className="text-xs font-bold text-[#134E26] hover:text-[#134E26] underline cursor-pointer"
                >
                  Clear Selection
                </button>
              </div>

              {/* LIST OF SELECTED DATES */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {selectedDates.map((dateStr) => (
                  <span
                    key={dateStr}
                    className="inline-flex items-center gap-1.5 bg-white border border-[#C9E7D2] text-[#102A18] px-2.5 py-1 rounded-lg text-xs font-black shadow-2xs"
                  >
                    <span>{formatDisplayDate(parseDateFlexible(dateStr))}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedDates(selectedDates.filter((d) => d !== dateStr))}
                      className="text-zinc-400 hover:text-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>

              {/* REASON DROPDOWN */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-black uppercase text-zinc-600">
                  Select Reason for Meal Pause
                </label>
                <select
                  value={selectedReason}
                  onChange={(e) => setSelectedReason(e.target.value)}
                  className="w-full bg-white border border-zinc-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-zinc-900 outline-none focus:ring-2 focus:ring-purple-600"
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
                    className="w-full bg-white border border-zinc-200 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-900 outline-none focus:ring-2 focus:ring-purple-600 mt-1.5"
                  />
                )}
              </div>

              {/* REVISED EXTENSION SUMMARY */}
              <div className="bg-white p-3.5 rounded-xl border border-[#C9E7D2] flex items-center justify-between gap-3 flex-wrap text-xs">
                <div>
                  <span className="text-[10px] text-zinc-400 uppercase font-bold block">Current End Date</span>
                  <span className="font-bold text-zinc-700">{formatDisplayDate(currentEndDate)}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-emerald-700 uppercase font-black block">
                    ➔ New Extended End Date (+{selectedDates.length} Days)
                  </span>
                  <span className="font-black text-emerald-950 text-sm">
                    {formatDisplayDate(parseDateFlexible(projectedEndDateStr))}
                  </span>
                </div>
              </div>

            </div>
          )}

          {/* SELECTED DATES REVIEW & VALIDITY ADJUSTMENT (UNPAUSE) */}
          {selectedUnpauseDates.length > 0 && (
            <div className="bg-emerald-50/80 border-2 border-emerald-300 rounded-2xl p-4 sm:p-5 space-y-4 text-left">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <PlayCircle className="w-4 h-4 text-emerald-700" />
                  <span className="font-heading font-black text-sm text-emerald-950">
                    {selectedUnpauseDates.length} Paused Date(s) Selected to Unpause
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUnpauseDates([]);
                    if (confirmAction === 'unpause') setConfirmAction(null);
                  }}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-950 underline cursor-pointer"
                >
                  Clear Selection
                </button>
              </div>

              {/* LIST OF SELECTED UNPAUSE DATES */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {selectedUnpauseDates.map((dateStr) => (
                  <span
                    key={dateStr}
                    className="inline-flex items-center gap-1.5 bg-white border border-emerald-300 text-emerald-950 px-2.5 py-1 rounded-lg text-xs font-black shadow-2xs"
                  >
                    <span>{formatDisplayDate(parseDateFlexible(dateStr))}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedUnpauseDates(selectedUnpauseDates.filter((d) => d !== dateStr))}
                      className="text-zinc-400 hover:text-red-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>

              {/* ADJUSTED END DATE SUMMARY */}
              <div className="bg-white p-3.5 rounded-xl border border-emerald-200 flex items-center justify-between gap-3 flex-wrap text-xs">
                <div>
                  <span className="text-[10px] text-zinc-400 uppercase font-bold block">Current End Date</span>
                  <span className="font-bold text-zinc-700">{formatDisplayDate(currentEndDate)}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-emerald-700 uppercase font-black block">
                    ➔ Adjusted End Date (-{selectedUnpauseDates.length} Paused Day{selectedUnpauseDates.length > 1 ? 's' : ''})
                  </span>
                  <span className="font-black text-emerald-950 text-sm">
                    {formatDisplayDate(parseDateFlexible(projectedUnpauseEndDateStr))}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* CONFIRMATION STEP */}
          {confirmAction === 'pause' && selectedDates.length > 0 && (
            <div ref={confirmBoxRef} className="p-4 bg-amber-50 border-2 border-amber-300 rounded-2xl space-y-2 text-left">
              <div className="flex items-center gap-2 text-xs font-black text-amber-900">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Confirm Subscription Extension</span>
              </div>
              <p className="text-xs text-amber-800 leading-relaxed font-medium">
                You are about to pause meals for <strong>{selectedDates.length} day(s)</strong>.
                The kitchen will not deliver meals on these dates, and your subscription will automatically extend to <strong>{formatDisplayDate(parseDateFlexible(projectedEndDateStr))}</strong>.
              </p>
            </div>
          )}

          {confirmAction === 'unpause' && selectedUnpauseDates.length > 0 && (
            <div ref={confirmBoxRef} className="p-4 bg-emerald-50 border-2 border-emerald-400 rounded-2xl space-y-2 text-left">
              <div className="flex items-center gap-2 text-xs font-black text-emerald-950">
                <PlayCircle className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Confirm Unpause &amp; Resume Meals</span>
              </div>
              <p className="text-xs text-emerald-900 leading-relaxed font-medium">
                You are about to unpause meals for <strong>{selectedUnpauseDates.length} day(s)</strong> ({selectedUnpauseDates.map((d) => formatDisplayDate(parseDateFlexible(d))).join(', ')}).
                Kitchen delivery will resume on these dates and subscription validity will adjust to <strong>{formatDisplayDate(parseDateFlexible(projectedUnpauseEndDateStr))}</strong>.
              </p>
            </div>
          )}

          {/* AUDIT TRAIL / ACTIVITY HISTORY TABLE */}
          {pauseState?.events && pauseState.events.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-zinc-100">
              <div className="flex items-center justify-between">
                <span className="font-heading font-black text-xs text-zinc-950 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#134E26]" />
                  <span>Meal Pause & Extension Audit History</span>
                </span>
                <span className="text-[10px] text-zinc-400 font-mono">
                  {pauseState.events.length} Action(s) Recorded
                </span>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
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
                          Action by {evt.performedBy === 'admin' ? 'Stuvvy Admin' : 'Customer'}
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

                    <div className="text-[11px] text-zinc-600 flex items-center justify-between gap-2 flex-wrap">
                      <span>
                        Dates: <strong>{evt.pausedDates.map((d) => formatDisplayDate(parseDateFlexible(d))).join(', ')}</strong>
                        {evt.reason && ` (${evt.reason})`}
                      </span>
                      <span className="text-[10px] font-mono text-emerald-700 font-bold">
                        End Date: {formatDisplayDate(parseDateFlexible(evt.revisedEndDate))}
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
            className="px-4 py-2.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 font-bold text-xs transition-colors cursor-pointer"
          >
            Close
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            {!confirmAction ? (
              <>
                {(activePausedDates.length > 0 || selectedUnpauseDates.length > 0) && (
                  selectedUnpauseDates.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('unpause')}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs px-4 sm:px-5 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                    >
                      <PlayCircle className="w-4 h-4 text-emerald-200" />
                      <span>
                        Review &amp; Unpause ({selectedUnpauseDates.length} {selectedUnpauseDates.length === 1 ? 'Day' : 'Days'})
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUnpauseDates([...activePausedDates]);
                        setConfirmAction('unpause');
                      }}
                      className="bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-black text-xs px-4 py-2.5 rounded-xl shadow-2xs transition-all flex items-center gap-2 cursor-pointer"
                      title="Unpause all currently paused dates or tap specific paused dates above"
                    >
                      <PlayCircle className="w-4 h-4 text-emerald-700" />
                      <span>
                        Unpause All ({activePausedDates.length} {activePausedDates.length === 1 ? 'Day' : 'Days'})
                      </span>
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={selectedDates.length === 0}
                  onClick={() => setConfirmAction('pause')}
                  className="bg-[#134E26] hover:bg-[#0E3A1C] text-white font-black text-xs px-4 sm:px-5 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <PauseCircle className="w-4 h-4 text-[#B8E6C5]" />
                  <span>
                    Review &amp; Pause ({selectedDates.length} {selectedDates.length === 1 ? 'Day' : 'Days'})
                  </span>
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
                  className="bg-[#134E26] hover:bg-[#0E3A1C] text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#D5F2DD]" />
                  <span>{submitting ? 'Submitting...' : 'Confirm & Submit Pause'}</span>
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
                  onClick={() => handleConfirmUnpause(selectedUnpauseDates)}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <PlayCircle className="w-4 h-4 text-emerald-100" />
                  <span>
                    {submitting
                      ? 'Unpausing...'
                      : `Confirm & Unpause (${selectedUnpauseDates.length} ${selectedUnpauseDates.length === 1 ? 'Day' : 'Days'})`}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
