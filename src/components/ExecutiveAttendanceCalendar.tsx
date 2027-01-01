'use client';

import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import {
  getAllMergedHolidays,
  getGovernmentHolidayForDate,
  getGovernmentHolidaysForMonth,
  type GovernmentHolidayEntry,
} from '@/utils/executivePayrollUtils';
import { formatStandardDate } from '@/utils/subscriptionUtils';

interface CalendarAttendanceRecord {
  date: string; // YYYY-MM-DD
  status: 'present' | 'half_day' | 'absent' | string;
  checkInTime?: string;
  checkOutTime?: string;
  isRegularised?: boolean;
  regularisationStatus?: string;
}

interface ExecutiveAttendanceCalendarProps {
  records: CalendarAttendanceRecord[];
  customHolidays?: GovernmentHolidayEntry[];
  defaultIsoDate?: string;
  executiveLabel?: string;
  adminControls?: {
    onAddHoliday: (dateIso: string, name: string) => Promise<void>;
    onRemoveHoliday?: (dateIso: string) => Promise<void>;
    busy?: boolean;
  };
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const ExecutiveAttendanceCalendar: React.FC<ExecutiveAttendanceCalendarProps> = ({
  records,
  customHolidays,
  defaultIsoDate,
  executiveLabel,
  adminControls,
}) => {
  const initialDate = useMemo(() => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(defaultIsoDate || '');
    if (m) return { y: Number(m[1]), m: Number(m[2]) - 1 };
    const now = new Date();
    return { y: now.getFullYear(), m: now.getMonth() };
  }, [defaultIsoDate]);

  const [year, setYear] = useState<number>(initialDate.y);
  const [month, setMonth] = useState<number>(initialDate.m);
  const [newHolDate, setNewHolDate] = useState<string>(defaultIsoDate || '');
  const [newHolName, setNewHolName] = useState<string>('');

  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
  const daysInMonth = useMemo(() => new Date(year, month + 1, 0).getDate(), [year, month]);
  const firstWeekday = useMemo(() => new Date(year, month, 1).getDay(), [year, month]);

  const mergedHolidays = useMemo(() => getAllMergedHolidays(customHolidays), [customHolidays]);
  const monthHolidays = useMemo(
    () => getGovernmentHolidaysForMonth(monthKey, customHolidays),
    [monthKey, customHolidays]
  );

  const recordByDate = useMemo(() => {
    const map = new Map<string, CalendarAttendanceRecord>();
    for (const r of records || []) {
      const d = (r.date || '').trim().slice(0, 10);
      if (d) map.set(d, r);
    }
    return map;
  }, [records]);

  const todayHoliday = useMemo(
    () => (defaultIsoDate ? getGovernmentHolidayForDate(defaultIsoDate, customHolidays) : null),
    [defaultIsoDate, customHolidays]
  );

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-2xs space-y-4 text-left">
      {todayHoliday && (
        <div className="p-3.5 rounded-2xl bg-[#FFFBEB] border border-[#F6D88C] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-2.5 text-xs">
            <Sparkles className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
            <div>
              <div className="font-black text-[#78350F]">
                Paid Government Holiday Today: {todayHoliday.name} ({formatStandardDate(todayHoliday.date)})
              </div>
              <p className="text-[11px] text-[#92400E] mt-0.5">
                All executives are treated as Paid Working on government holidays (no Absent mark and no salary deduction).
              </p>
            </div>
          </div>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] shrink-0 self-start sm:self-center">
            Paid Working Holiday
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 flex-wrap border-b border-[#F2E9D5] pb-3">
        <div>
          <div className="text-[10px] font-black uppercase tracking-wider text-[#144D2E]">
            Attendance &amp; Paid Holidays Calendar
          </div>
          <h4 className="text-base font-black font-heading text-[#0B261A] flex items-center gap-2 mt-0.5">
            <CalendarDays className="w-4 h-4 text-[#144D2E]" />
            <span>
              {MONTH_NAMES[month]} {year}
              {executiveLabel ? ` • ${executiveLabel}` : ''}
            </span>
          </h4>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
            className="w-8 h-8 rounded-xl bg-[#FAF8F2] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#0B261A] flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            className="w-8 h-8 rounded-xl bg-[#FAF8F2] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#0B261A] flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="bg-[#FAF8F2]/70 rounded-2xl border border-[#E4D9C5] p-3 space-y-2">
        <div className="grid grid-cols-7 text-center">
          {WEEKDAYS.map((w) => (
            <div key={w} className="text-[10px] font-black uppercase text-[#525B55] tracking-wider">
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstWeekday }).map((_, idx) => (
            <div key={`blank-${idx}`} className="h-11 sm:h-12" />
          ))}

          {Array.from({ length: daysInMonth }, (_, idx) => idx + 1).map((dayNum) => {
            const iso = `${monthKey}-${String(dayNum).padStart(2, '0')}`;
            const hol = mergedHolidays.find((h) => h.date === iso) || null;
            const rec = recordByDate.get(iso);
            const isToday = iso === defaultIsoDate;

            const isPendingReg =
              rec?.isRegularised && rec.regularisationStatus && rec.regularisationStatus !== 'approved';
            const effectiveStatus = hol
              ? 'holiday'
              : isPendingReg
              ? 'pending_reg'
              : rec?.status || 'none';

            let cellCls = 'bg-white border-[#EAE6DF] text-[#0B261A]';
            let subTag = '';
            if (effectiveStatus === 'holiday') {
              cellCls = 'bg-[#FEF3C7] border-[#F59E0B] text-[#78350F] font-black';
              subTag = 'Paid Hol';
            } else if (effectiveStatus === 'present') {
              cellCls = 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E] font-black';
              subTag = 'Present';
            } else if (effectiveStatus === 'half_day') {
              cellCls = 'bg-amber-50 border-amber-300 text-amber-900 font-bold';
              subTag = 'Half Day';
            } else if (effectiveStatus === 'absent') {
              cellCls = 'bg-red-50 border-red-200 text-red-800 font-bold';
              subTag = 'Absent';
            } else if (effectiveStatus === 'pending_reg') {
              cellCls = 'bg-sky-50 border-sky-200 text-sky-900 font-bold';
              subTag = 'Pending';
            }

            return (
              <div
                key={iso}
                title={
                  hol
                    ? `${formatStandardDate(iso)} — ${hol.name} (Paid Government Holiday • Treated as Paid Working Day)`
                    : rec
                    ? `${formatStandardDate(iso)} — ${rec.status}${rec.checkInTime ? ` (${rec.checkInTime})` : ''}`
                    : formatStandardDate(iso)
                }
                className={`h-11 sm:h-12 rounded-xl border flex flex-col items-center justify-center p-0.5 text-xs relative ${cellCls} ${
                  isToday ? 'ring-2 ring-[#144D2E]' : ''
                }`}
              >
                <span className="tabular-nums leading-none">{dayNum}</span>
                {subTag && (
                  <span className="text-[8.5px] leading-none mt-1 font-black uppercase truncate max-w-full px-0.5">
                    {subTag}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-[#525B55]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#FEF3C7] border border-[#F59E0B]" />
          <span>Govt Holiday (Paid Working)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#DCF2E3] border border-[#82CAA0]" />
          <span>Present</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-amber-50 border border-amber-300" />
          <span>Half Day</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-red-50 border border-red-200" />
          <span>Absent</span>
        </span>
      </div>

      {/* Govt Holidays This Month */}
      {monthHolidays.length > 0 && (
        <div className="p-3.5 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] space-y-2">
          <div className="text-[10px] font-black uppercase tracking-wider text-[#144D2E]">
            Government &amp; Paid Holidays in {MONTH_NAMES[month]} {year}
          </div>
          <div className="flex flex-wrap gap-2">
            {monthHolidays.map((h) => {
              const isCustom = h.kind === 'company';
              return (
                <div
                  key={h.date}
                  className="px-3 py-1.5 rounded-xl bg-white border border-[#E4D9C5] text-xs flex items-center gap-2"
                >
                  <span className="font-mono font-bold text-[#144D2E]">{formatStandardDate(h.date)}</span>
                  <span className="font-extrabold text-[#0B261A]">{h.name}</span>
                  <span className="text-[9.5px] font-black uppercase px-1.5 py-0.5 rounded-full bg-[#DCF2E3] text-[#144D2E]">
                    Paid Working
                  </span>
                  {isCustom && adminControls?.onRemoveHoliday && (
                    <button
                      type="button"
                      disabled={adminControls.busy}
                      onClick={() => adminControls.onRemoveHoliday?.(h.date)}
                      className="text-red-700 font-black text-[10px] hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Optional Admin Custom Paid Holiday Control */}
      {adminControls && (
        <div className="p-3.5 rounded-xl bg-white border border-[#E4D9C5] flex flex-col sm:flex-row sm:items-end gap-2.5">
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                Declare Extra Paid Holiday Date
              </label>
              <input
                type="date"
                value={newHolDate}
                onChange={(e) => setNewHolDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-[#FAF8F2] text-xs font-bold text-[#0B261A] outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                Holiday Occasion Name
              </label>
              <input
                type="text"
                value={newHolName}
                onChange={(e) => setNewHolName(e.target.value)}
                placeholder="e.g. Pongal Festival / Kitchen Holiday"
                className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-[#FAF8F2] text-xs font-bold text-[#0B261A] outline-none"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={adminControls.busy || !newHolDate || newHolName.trim().length < 2}
            onClick={async () => {
              await adminControls.onAddHoliday(newHolDate, newHolName.trim());
              setNewHolName('');
            }}
            className="px-4 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] disabled:opacity-50 text-white text-xs font-black cursor-pointer shrink-0"
          >
            Add Paid Holiday
          </button>
        </div>
      )}
    </div>
  );
};
