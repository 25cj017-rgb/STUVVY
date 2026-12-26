'use client';

import React, { useMemo, useState } from 'react';
import {
  PauseCircle,
  TrainFront,
  Flag,
  RotateCcw,
  AlertTriangle,
  CalendarPlus,
  X,
} from 'lucide-react';
import {
  formatDisplayDate,
  formatShortDayMonth,
  getPlanDurationDays,
  getPlanPauseLimit,
  parseDateFlexible,
  toIsoDateOnly,
} from '@/utils/subscriptionUtils';
import { formatPausedMealsSummary, MealSession } from '@/utils/mealScheduleUtils';
import type { CustomerPauseState, PausedDateDetail } from '@/lib/pauseStorage';

export interface PastPlanSegment {
  planName: string;
  startDateDisplay: string;
  endDateDisplay: string;
  statusLabel?: string;
}

export interface TrainRouteTimelineProps {
  customerName?: string;
  planName: string;
  startDateInput: string | Date;
  originalEndDateInput?: string | Date;
  currentEndDateInput?: string | Date;
  pauseState?: CustomerPauseState | null;
  pastPlans?: PastPlanSegment[];
  referenceDate?: Date;
  compact?: boolean;
  onUndoPauseDates?: (dates: string[]) => Promise<void> | void;
}

interface MergedPauseCluster {
  id: string;
  dates: string[]; // YYYY-MM-DD sorted
  label: string; // e.g. "5-7 Dec, 3 days" or "5 Dec, 1 day"
  mealsSummary: string;
  performedBy: string;
  reason: string;
  positionPct: number;
}

export const TrainRouteTimeline: React.FC<TrainRouteTimelineProps> = ({
  planName,
  startDateInput,
  originalEndDateInput,
  pauseState,
  pastPlans = [],
  referenceDate = new Date(),
  compact = false,
  onUndoPauseDates,
}) => {
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [undoingId, setUndoingId] = useState<string | null>(null);

  const serviceDays = getPlanDurationDays(planName);
  const pauseLimit = getPlanPauseLimit(planName);

  const startObj = useMemo(() => {
    const d = parseDateFlexible(startDateInput);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  }, [startDateInput]);

  const originalEndObj = useMemo(() => {
    if (originalEndDateInput) {
      const d = parseDateFlexible(originalEndDateInput);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
    }
    return new Date(startObj.getFullYear(), startObj.getMonth(), startObj.getDate() + Math.max(0, serviceDays - 1));
  }, [originalEndDateInput, startObj, serviceDays]);

  const activePausedDates = useMemo(() => {
    const raw = pauseState?.activePausedDates || Object.keys(pauseState?.pausedMealsByDate || {});
    return Array.from(new Set(raw)).filter(Boolean).sort();
  }, [pauseState]);

  const fullPausedDaysCount =
    typeof pauseState?.fullPausedDays === 'number'
      ? pauseState.fullPausedDays
      : typeof pauseState?.totalPausedDays === 'number'
      ? pauseState.totalPausedDays
      : activePausedDates.length;

  const pauseDaysUsed = activePausedDates.length;
  const needsAdminReview = pauseLimit > 0 ? pauseDaysUsed > pauseLimit : pauseDaysUsed > 0;

  const currentEndObj = useMemo(() => {
    return new Date(
      originalEndObj.getFullYear(),
      originalEndObj.getMonth(),
      originalEndObj.getDate() + Math.max(0, fullPausedDaysCount)
    );
  }, [originalEndObj, fullPausedDaysCount]);

  // Group consecutive paused dates into single merged red segments ("5-7 Dec, 3 days")
  const mergedClusters = useMemo<MergedPauseCluster[]>(() => {
    if (activePausedDates.length === 0) return [];

    const detailMap = new Map<string, PausedDateDetail>();
    for (const det of pauseState?.pausedDatesDetails || []) {
      detailMap.set(det.date, det);
    }

    const groups: string[][] = [];
    let currentGroup: string[] = [];

    for (const dStr of activePausedDates) {
      if (currentGroup.length === 0) {
        currentGroup.push(dStr);
      } else {
        const prevDate = parseDateFlexible(currentGroup[currentGroup.length - 1]);
        const curDate = parseDateFlexible(dStr);
        const diffDays = Math.round((curDate.getTime() - prevDate.getTime()) / 86_400_000);
        if (diffDays === 1) {
          currentGroup.push(dStr);
        } else {
          groups.push(currentGroup);
          currentGroup = [dStr];
        }
      }
    }
    if (currentGroup.length > 0) groups.push(currentGroup);

    const totalSpanMs = Math.max(1, currentEndObj.getTime() - startObj.getTime());

    return groups.map((grp) => {
      const first = parseDateFlexible(grp[0]);
      const last = parseDateFlexible(grp[grp.length - 1]);
      const daysLen = grp.length;

      let label: string;
      if (daysLen === 1) {
        label = `${formatShortDayMonth(first)}, 1 day`;
      } else if (first.getMonth() === last.getMonth()) {
        const mShort = formatShortDayMonth(last).split(' ')[1];
        label = `${first.getDate()}–${last.getDate()} ${mShort}, ${daysLen} days`;
      } else {
        label = `${formatShortDayMonth(first)}–${formatShortDayMonth(last)}, ${daysLen} days`;
      }

      const firstDetail = detailMap.get(grp[0]);
      const sampleMeals =
        (pauseState?.pausedMealsByDate?.[grp[0]] as MealSession[] | undefined) ||
        (['Breakfast', 'Lunch', 'Dinner'] as MealSession[]);

      const rawPct = Math.round(((first.getTime() - startObj.getTime()) / totalSpanMs) * 100);
      const positionPct = Math.min(84, Math.max(14, rawPct));

      return {
        id: grp.join('_'),
        dates: grp,
        label,
        mealsSummary: formatPausedMealsSummary(sampleMeals, grp[0], pauseState?.requestedMeals),
        performedBy:
          firstDetail?.performerName ||
          (firstDetail?.performedBy === 'admin' ? 'Stuvvy Admin' : 'Subscriber'),
        reason: firstDetail?.reason || 'Scheduled Meal Pause',
        positionPct,
      };
    });
  }, [activePausedDates, pauseState, startObj, currentEndObj]);

  // Today pulsing marker position
  const todayMid = useMemo(
    () =>
      new Date(
        referenceDate.getFullYear(),
        referenceDate.getMonth(),
        referenceDate.getDate(),
        0,
        0,
        0,
        0
      ),
    [referenceDate]
  );

  const todayInRange =
    todayMid.getTime() >= startObj.getTime() && todayMid.getTime() <= currentEndObj.getTime();

  const todayPct = useMemo(() => {
    const totalMs = Math.max(1, currentEndObj.getTime() - startObj.getTime());
    const raw = Math.round(((todayMid.getTime() - startObj.getTime()) / totalMs) * 100);
    return Math.min(92, Math.max(8, raw));
  }, [startObj, currentEndObj, todayMid]);

  const activeCluster = mergedClusters.find((c) => c.id === selectedStationId) || null;
  const endsShort = formatShortDayMonth(currentEndObj);
  const startDisplay = formatDisplayDate(startObj);
  const origEndDisplay = formatDisplayDate(originalEndObj);
  const curEndDisplay = formatDisplayDate(currentEndObj);

  return (
    <div className={`bg-white border border-[#E4D9C5] rounded-2xl ${compact ? 'p-4' : 'p-5 sm:p-6'} space-y-4 text-left`}>
      {/* Header & Summary Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#F2E9D5]">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0B261A]">
            <TrainFront className="w-4 h-4 text-[#0F4F2B]" />
            <span>Subscription Journey Timeline</span>
          </span>
          {needsAdminReview && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#C62828] text-[10px] font-extrabold">
              <AlertTriangle className="w-3 h-3" />
              <span>Admin Review Flag ({pauseDaysUsed}/{pauseLimit} pauses)</span>
            </span>
          )}
        </div>

        <div className="text-xs font-bold text-[#1A1F1C] bg-[#FBF7EE] border border-[#E4D9C5] px-3 py-1.5 rounded-xl inline-flex items-center gap-2 flex-wrap">
          <span>
            Pauses used{' '}
            <strong className={pauseDaysUsed > pauseLimit ? 'text-[#C62828]' : 'text-[#0B261A]'}>
              {pauseDaysUsed}/{pauseLimit}
            </strong>
          </span>
          <span className="text-[#9CA3AF]">|</span>
          <span className="text-[#1D4ED8]">
            Extended <strong>+{fullPausedDaysCount}d</strong>
          </span>
          <span className="text-[#9CA3AF]">|</span>
          <span className="text-[#0F4F2B]">
            Ends <strong>{endsShort}</strong>
          </span>
        </div>
      </div>

      {/* Past Plans Track (Greyed Earlier Segments) */}
      {pastPlans.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap text-[11px] pb-1">
          <span className="font-bold uppercase tracking-wider text-[#6B7280]">Past Journey:</span>
          {pastPlans.map((p, idx) => (
            <div
              key={`${p.planName}-${idx}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3F4F6] border border-[#D1D5DB] text-[#6B7280] font-semibold"
            >
              <span className="w-2 h-2 rounded-full bg-[#9CA3AF]" />
              <span>
                {p.planName} ({p.startDateDisplay} – {p.endDateDisplay})
              </span>
            </div>
          ))}
        </div>
      )}

      {/* DESKTOP HORIZONTAL METRO-LINE (>= md) */}
      <div className="hidden md:block py-4 px-2">
        <div className="flex items-center gap-0 w-full">
          {/* Active Core Line (Start -> Original End) */}
          <div className={`relative ${fullPausedDaysCount > 0 ? 'w-[78%]' : 'w-full'} h-14 flex items-center`}>
            {/* Base Green Track */}
            <div className="w-full h-1.5 bg-[#48A670]/25 rounded-full relative">
              <div
                className="h-full bg-[#48A670] rounded-full transition-all"
                style={{ width: todayInRange ? `${todayPct}%` : '100%' }}
              />
            </div>

            {/* Start Station */}
            <div className="absolute left-0 top-1/2 -translate-y-1/2 flex flex-col items-start">
              <div className="w-4 h-4 rounded-full bg-[#48A670] border-2 border-white shadow-xs" />
              <div className="mt-6 whitespace-nowrap text-[11px] font-bold text-[#0B261A]">
                Start • {formatShortDayMonth(startObj)}
              </div>
              <div className="text-[10px] text-[#525B55] whitespace-nowrap">{startDisplay}</div>
            </div>

            {/* Paused Stations (Red Merged Segments) */}
            {mergedClusters.map((cluster) => {
              const isSelected = selectedStationId === cluster.id;
              return (
                <div
                  key={cluster.id}
                  style={{ left: `${cluster.positionPct}%` }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-10 flex flex-col items-center"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedStationId(isSelected ? null : cluster.id)}
                    onMouseEnter={() => setSelectedStationId(cluster.id)}
                    title={`${cluster.label} (${cluster.mealsSummary}) • Click to inspect`}
                    className={`h-7 px-2.5 rounded-full border-2 font-bold text-[10px] inline-flex items-center gap-1 shadow-xs transition-transform cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#C62828] text-white border-white scale-105'
                        : 'bg-[#FEF2F2] text-[#C62828] border-[#C62828] hover:scale-105'
                    }`}
                  >
                    <PauseCircle className="w-3 h-3 shrink-0" />
                    <span>{cluster.label}</span>
                  </button>
                </div>
              );
            })}

            {/* Today Pulsing Train Marker */}
            {todayInRange && (
              <div
                style={{ left: `${todayPct}%` }}
                className="absolute -top-3 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none"
              >
                <div className="train-pulse w-7 h-7 rounded-full bg-[#FEF0C7] text-[#6E470A] border-2 border-[#E6C26B] shadow-sm flex items-center justify-center">
                  <TrainFront className="w-3.5 h-3.5" />
                </div>
                <span className="mt-10 px-2 py-0.5 rounded bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[9px] font-extrabold uppercase whitespace-nowrap">
                  Today • {formatShortDayMonth(todayMid)}
                </span>
              </div>
            )}

            {/* Original End Marker (if extended, marks transition to dashed blue line) */}
            {fullPausedDaysCount > 0 ? (
              <div className="absolute right-0 top-1/2 -translate-y-1/2 flex flex-col items-center">
                <div className="w-3.5 h-3.5 rounded-full bg-white border-2 border-[#82CAA0]" />
                <div className="mt-6 text-[10px] font-semibold text-[#525B55] whitespace-nowrap">
                  Orig: {formatShortDayMonth(originalEndObj)}
                </div>
              </div>
            ) : (
              <div className="absolute right-0 top-1/2 -translate-y-1/2 flex flex-col items-end">
                <div className="w-4 h-4 rounded-full bg-[#48A670] border-2 border-white shadow-xs flex items-center justify-center">
                  <Flag className="w-2.5 h-2.5 text-white" />
                </div>
                <div className="mt-6 whitespace-nowrap text-[11px] font-bold text-[#0B261A]">
                  Ends • {endsShort}
                </div>
                <div className="text-[10px] text-[#525B55] whitespace-nowrap">{curEndDisplay}</div>
              </div>
            )}
          </div>

          {/* Extended Blue Dashed Segment (+N days extended) */}
          {fullPausedDaysCount > 0 && (
            <div className="relative w-[22%] h-14 flex items-center pl-1">
              <div className="w-full border-t-2 border-dashed border-[#1D4ED8] relative">
                <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-[10px] font-extrabold">
                  +{fullPausedDaysCount} day{fullPausedDaysCount > 1 ? 's' : ''} extended
                </span>
              </div>
              <div className="absolute right-0 top-1/2 -translate-y-1/2 flex flex-col items-end">
                <div className="w-4 h-4 rounded-full bg-[#1D4ED8] border-2 border-white shadow-xs" />
                <div className="mt-6 whitespace-nowrap text-[11px] font-extrabold text-[#1D4ED8]">
                  Ends • {endsShort}
                </div>
                <div className="text-[10px] font-semibold text-[#525B55] whitespace-nowrap">{curEndDisplay}</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MOBILE VERTICAL METRO-LINE (< md) */}
      <div className="md:hidden pl-3 space-y-4 border-l-2 border-[#82CAA0]/30 ml-2 my-2">
        <div className="relative pl-5">
          <span className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-[#48A670] border-2 border-white" />
          <div className="text-xs font-extrabold text-[#0B261A]">Start Station • {startDisplay}</div>
          <div className="text-[11px] text-[#525B55]">{planName} ({serviceDays} service days)</div>
        </div>

        {todayInRange && (
          <div className="relative pl-5">
            <span className="train-pulse absolute -left-[11px] top-0.5 w-5 h-5 rounded-full bg-[#FEF0C7] text-[#6E470A] border border-[#E6C26B] flex items-center justify-center">
              <TrainFront className="w-3 h-3" />
            </span>
            <div className="text-xs font-extrabold text-[#0B261A]">
              Today ({formatDisplayDate(todayMid)}) • Service Active
            </div>
          </div>
        )}

        {mergedClusters.map((cluster) => (
          <div key={cluster.id} className="relative pl-5">
            <span className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-[#C62828] border-2 border-white" />
            <button
              type="button"
              onClick={() =>
                setSelectedStationId(selectedStationId === cluster.id ? null : cluster.id)
              }
              className="w-full text-left p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#C62828] space-y-1 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold inline-flex items-center gap-1">
                  <PauseCircle className="w-3.5 h-3.5" />
                  <span>Paused: {cluster.label}</span>
                </span>
                <span className="text-[10px] font-bold underline">Details</span>
              </div>
              <div className="text-[11px] font-medium text-[#7F1D1D]">
                {cluster.mealsSummary} • By {cluster.performedBy}
              </div>
            </button>
          </div>
        ))}

        {fullPausedDaysCount > 0 && (
          <div className="relative pl-5 pt-1 border-l-2 border-dashed border-[#1D4ED8] -ml-[2px]">
            <span className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-[#1D4ED8] border-2 border-white" />
            <div className="p-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-extrabold inline-flex items-center gap-1.5">
              <CalendarPlus className="w-4 h-4" />
              <span>+{fullPausedDaysCount} days extended (Orig: {origEndDisplay})</span>
            </div>
          </div>
        )}

        <div className="relative pl-5">
          <span
            className={`absolute -left-[9px] top-1 w-4 h-4 rounded-full border-2 border-white ${
              fullPausedDaysCount > 0 ? 'bg-[#1D4ED8]' : 'bg-[#48A670]'
            }`}
          />
          <div className="text-xs font-extrabold text-[#0B261A]">
            End Station • {curEndDisplay}
          </div>
        </div>
      </div>

      {/* STATION POPOVER / TOOLTIP (Shows exact date, meal type, who paused, Undo) */}
      {activeCluster && (
        <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-extrabold text-[#C62828]">
              <PauseCircle className="w-4 h-4" />
              <span>Paused Segment: {activeCluster.label}</span>
            </div>
            <div className="text-[#1A1F1C] font-semibold">
              Dates: {activeCluster.dates.map((d) => formatDisplayDate(parseDateFlexible(d))).join(', ')}
            </div>
            <div className="text-[#525B55]">
              Meals: <strong>{activeCluster.mealsSummary}</strong> • Paused by{' '}
              <strong>{activeCluster.performedBy}</strong> ({activeCluster.reason})
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onUndoPauseDates && (
              <button
                type="button"
                disabled={undoingId === activeCluster.id}
                onClick={async () => {
                  setUndoingId(activeCluster.id);
                  try {
                    await onUndoPauseDates(activeCluster.dates);
                    setSelectedStationId(null);
                  } finally {
                    setUndoingId(null);
                  }
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#C62828] text-[#C62828] hover:bg-[#C62828] hover:text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{undoingId === activeCluster.id ? 'Resuming...' : 'Undo Pause'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedStationId(null)}
              aria-label="Close station details"
              className="w-8 h-8 rounded-lg bg-white border border-[#FECACA] text-[#525B55] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="pt-2 border-t border-[#F2E9D5] flex flex-wrap items-center gap-4 text-[11px] font-semibold text-[#525B55]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#48A670]" />
          <span>Active Service Day</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#C62828]" />
          <span>Paused (Extends End Date)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-[#1D4ED8]" />
          <span>Extended Validity</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <TrainFront className="w-3.5 h-3.5 text-[#0B261A]" />
          <span>Today</span>
        </span>
      </div>
    </div>
  );
};
