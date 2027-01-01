'use client';

import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Sparkles, CalendarPlus } from 'lucide-react';
import {
  computeMonthlyLeaveBalance,
  getAllMergedHolidays,
  getGovernmentHolidayForDate,
  getGovernmentHolidaysForMonth,
  MONTHLY_PAID_LEAVE_QUOTA,
  type ExecutiveLeaveRecord,
  type ExecutiveLeaveType,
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
  leaveRequests?: ExecutiveLeaveRecord[];
  defaultIsoDate?: string;
  executiveLabel?: string;
  onApplyLeave?: (dateIso: string, leaveType: ExecutiveLeaveType, reason: string) => Promise<void>;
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
  leaveRequests = [],
  defaultIsoDate,
  executiveLabel,
  onApplyLeave,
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

  // Leave application state
  const [showLeaveForm, setShowLeaveForm] = useState(false);
  const [leaveDate, setLeaveDate] = useState<string>(defaultIsoDate || '');
  const [leaveType, setLeaveType] = useState<ExecutiveLeaveType>('casual');
  const [leaveReason, setLeaveReason] = useState('');
  const [submittingLeave, setSubmittingLeave] = useState(false);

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

  const monthLeaveBal = useMemo(
    () => computeMonthlyLeaveBalance({ monthKey, leaveRecords: leaveRequests }),
    [monthKey, leaveRequests]
  );

  // Classify each approved/pending leave in this month as Paid Leave (first 2) or LOP (>2)
  const leaveByDate = useMemo(() => {
    const map = new Map<
      string,
      { record: ExecutiveLeaveRecord; isLop: boolean }
    >();
    const monthApproved = (leaveRequests || [])
      .filter((l) => l.status === 'approved' && l.date.startsWith(`${monthKey}-`))
      .sort((a, b) => a.date.localeCompare(b.date));
    monthApproved.forEach((l, idx) => {
      map.set(l.date, { record: l, isLop: idx >= MONTHLY_PAID_LEAVE_QUOTA });
    });
    for (const l of leaveRequests || []) {
      if (l.status !== 'rejected' && l.date.startsWith(`${monthKey}-`) && !map.has(l.date)) {
        map.set(l.date, {
          record: l,
          isLop: monthApproved.length >= MONTHLY_PAID_LEAVE_QUOTA,
        });
      }
    }
    return map;
  }, [leaveRequests, monthKey]);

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

  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onApplyLeave || !leaveDate) return;
    setSubmittingLeave(true);
    try {
      await onApplyLeave(leaveDate, leaveType, leaveReason);
      setLeaveReason('');
      setShowLeaveForm(false);
    } finally {
      setSubmittingLeave(false);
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
            Attendance, Paid Holidays &amp; Leave Calendar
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
          {onApplyLeave && (
            <button
              type="button"
              onClick={() => setShowLeaveForm((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer mr-1"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>{showLeaveForm ? 'Close' : 'Apply Leave'}</span>
            </button>
          )}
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

      {/* Paid Leave & Loss of Pay (LOP) Quota Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-[#E4D9C5] rounded-xl border border-[#E4D9C5] bg-[#FAF8F2] text-xs">
        <div className="p-2.5">
          <span className="text-[10px] font-bold uppercase text-[#525B55] block">Monthly Paid Leave</span>
          <strong className="text-sm font-black text-[#144D2E]">
            {MONTHLY_PAID_LEAVE_QUOTA} Days / Month
          </strong>
          <span className="text-[10px] text-[#525B55] block">Casual + Paid (Both Paid)</span>
        </div>
        <div className="p-2.5">
          <span className="text-[10px] font-bold uppercase text-[#525B55] block">Paid Leaves Used</span>
          <strong className="text-sm font-black text-[#0B261A]">
            {monthLeaveBal.paidLeavesUsed} / {MONTHLY_PAID_LEAVE_QUOTA}
          </strong>
          <span className="text-[10px] text-[#525B55] block">
            {monthLeaveBal.casualUsed} Casual • {monthLeaveBal.paidUsed} Paid
          </span>
        </div>
        <div className="p-2.5">
          <span className="text-[10px] font-bold uppercase text-[#144D2E] block">Remaining Paid</span>
          <strong className="text-sm font-black text-[#144D2E]">
            {monthLeaveBal.remainingPaidLeaves} Day{monthLeaveBal.remainingPaidLeaves === 1 ? '' : 's'}
          </strong>
          <span className="text-[10px] text-[#525B55] block">No salary deduction</span>
        </div>
        <div className="p-2.5">
          <span className="text-[10px] font-bold uppercase text-red-700 block">Loss of Pay (&gt;2d)</span>
          <strong className={`text-sm font-black ${monthLeaveBal.lopDays > 0 ? 'text-red-700' : 'text-[#0B261A]'}`}>
            {monthLeaveBal.lopDays} Day{monthLeaveBal.lopDays === 1 ? '' : 's'} LOP
          </strong>
          <span className="text-[10px] text-[#525B55] block">
            {monthLeaveBal.pendingLeavesCount > 0 ? `${monthLeaveBal.pendingLeavesCount} pending` : 'After 2 days = LOP'}
          </span>
        </div>
      </div>

      {/* Executive Apply Leave Form */}
      {showLeaveForm && onApplyLeave && (
        <form
          onSubmit={handleLeaveSubmit}
          className="p-4 rounded-2xl bg-[#EFF7F1] border border-[#C6E1CF] space-y-3 text-xs"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="font-black text-[#144D2E]">
              Apply for Casual / Paid Leave ({MONTH_NAMES[month]} Quota: {monthLeaveBal.remainingPaidLeaves} Paid Left)
            </div>
            {monthLeaveBal.remainingPaidLeaves === 0 && (
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200">
                Quota Used — Next Leave Will Be Loss of Pay (LOP)
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-black uppercase text-[#456352] mb-1">Leave Date *</label>
              <input
                type="date"
                required
                value={leaveDate}
                onChange={(e) => setLeaveDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#C6E1CF] bg-white font-bold text-[#0B261A] outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase text-[#456352] mb-1">Leave Type *</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value === 'paid' ? 'paid' : 'casual')}
                className="w-full px-3 py-2 rounded-xl border border-[#C6E1CF] bg-white font-bold text-[#0B261A] outline-none"
              >
                <option value="casual">Casual Leave (Paid • 2/mo Quota)</option>
                <option value="paid">Paid Leave (2/mo Quota)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase text-[#456352] mb-1">Reason *</label>
              <input
                type="text"
                required
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="Personal work / family event"
                className="w-full px-3 py-2 rounded-xl border border-[#C6E1CF] bg-white font-medium text-[#0B261A] outline-none"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowLeaveForm(false)}
              className="px-3.5 py-2 rounded-xl bg-white border border-[#C6E1CF] text-[#456352] font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingLeave}
              className="px-4 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] disabled:opacity-50 text-white font-black cursor-pointer"
            >
              {submittingLeave ? 'Submitting...' : 'Submit Leave Request'}
            </button>
          </div>
        </form>
      )}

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
            const lvInfo = leaveByDate.get(iso);
            const rec = recordByDate.get(iso);
            const isToday = iso === defaultIsoDate;

            const isPendingReg =
              rec?.isRegularised && rec.regularisationStatus && rec.regularisationStatus !== 'approved';
            const effectiveStatus = hol
              ? 'holiday'
              : lvInfo
              ? lvInfo.record.status === 'pending'
                ? 'leave_pending'
                : lvInfo.isLop
                ? 'lop'
                : 'paid_leave'
              : isPendingReg
              ? 'pending_reg'
              : rec?.status || 'none';

            let cellCls = 'bg-white border-[#EAE6DF] text-[#0B261A]';
            let subTag = '';
            if (effectiveStatus === 'holiday') {
              cellCls = 'bg-[#FEF3C7] border-[#F59E0B] text-[#78350F] font-black';
              subTag = 'Paid Hol';
            } else if (effectiveStatus === 'paid_leave') {
              cellCls = 'bg-[#E0F2FE] border-[#7DD3FC] text-[#0369A1] font-black';
              subTag = 'Paid Lve';
            } else if (effectiveStatus === 'lop') {
              cellCls = 'bg-red-50 border-red-300 text-red-800 font-black';
              subTag = 'LOP';
            } else if (effectiveStatus === 'leave_pending') {
              cellCls = 'bg-purple-50 border-purple-200 text-purple-900 font-bold';
              subTag = 'Lve Req';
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
                onClick={() => {
                  if (onApplyLeave && !hol) {
                    setLeaveDate(iso);
                    setShowLeaveForm(true);
                  }
                }}
                title={
                  hol
                    ? `${formatStandardDate(iso)} — ${hol.name} (Paid Government Holiday)`
                    : lvInfo
                    ? `${formatStandardDate(iso)} — ${lvInfo.record.leaveType === 'paid' ? 'Paid Leave' : 'Casual Leave'} (${lvInfo.isLop ? 'LOP >2d' : 'Paid'}) • ${lvInfo.record.status}`
                    : rec
                    ? `${formatStandardDate(iso)} — ${rec.status}${rec.checkInTime ? ` (${rec.checkInTime})` : ''}`
                    : onApplyLeave
                    ? `${formatStandardDate(iso)} — Click to apply leave`
                    : formatStandardDate(iso)
                }
                className={`h-11 sm:h-12 rounded-xl border flex flex-col items-center justify-center p-0.5 text-xs relative ${cellCls} ${
                  isToday ? 'ring-2 ring-[#144D2E]' : ''
                } ${onApplyLeave && !hol ? 'cursor-pointer hover:opacity-90' : ''}`}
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
          <span>Govt Holiday (Paid)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#E0F2FE] border border-[#7DD3FC]" />
          <span>Paid Leave (2/mo)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-red-50 border border-red-300" />
          <span>LOP (&gt;2d) / Absent</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#DCF2E3] border border-[#82CAA0]" />
          <span>Present</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-amber-50 border border-amber-300" />
          <span>Half Day</span>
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
