'use client';

import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, CalendarPlus, X, Trash2, Pencil } from 'lucide-react';
import {
  computeMonthlyLeaveBalance,
  formatLeaveTypeLabel,
  getAllMergedHolidays,
  getGovernmentHolidayForDate,
  getGovernmentHolidaysForMonth,
  MONTHLY_PAID_LEAVE_QUOTA,
  normalizeLeaveType,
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
  onApplyLeave?: (
    dateIso: string,
    leaveType: ExecutiveLeaveType,
    reason: string,
    meta?: { receiptNote?: string; receiptFileName?: string; receiptDataUrl?: string }
  ) => Promise<void>;
  onEditLeave?: (
    leaveId: string,
    dateIso: string,
    leaveType: ExecutiveLeaveType,
    reason: string,
    meta?: { receiptNote?: string; receiptFileName?: string; receiptDataUrl?: string }
  ) => Promise<void>;
  adminControls?: {
    onAddHoliday: (dateIso: string, name: string) => Promise<void>;
    onRemoveHoliday?: (dateIso: string) => Promise<void>;
    busy?: boolean;
  };
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const ExecutiveAttendanceCalendar: React.FC<ExecutiveAttendanceCalendarProps> = ({
  records,
  customHolidays,
  leaveRequests = [],
  defaultIsoDate,
  executiveLabel,
  onApplyLeave,
  onEditLeave,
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

  // Leave application & edit state
  const [showLeaveForm, setShowLeaveForm] = useState(false);
  const [editingLeaveId, setEditingLeaveId] = useState<string | null>(null);
  const [leaveDate, setLeaveDate] = useState<string>(defaultIsoDate || '');
  const [leaveType, setLeaveType] = useState<ExecutiveLeaveType>('casual');
  const [leaveReason, setLeaveReason] = useState('');
  const [receiptNote, setReceiptNote] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState('');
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

  const leaveByDate = useMemo(() => {
    const map = new Map<string, { record: ExecutiveLeaveRecord; isLop: boolean; normType: 'casual' | 'sick' | 'emergency' }>();
    const monthApproved = (leaveRequests || [])
      .filter((l) => l.status === 'approved' && l.date.startsWith(`${monthKey}-`))
      .sort((a, b) => a.date.localeCompare(b.date));
    let casualApprovedCount = 0;
    for (const l of monthApproved) {
      const nt = normalizeLeaveType(l.leaveType);
      if (nt === 'casual') {
        map.set(l.date, { record: l, normType: nt, isLop: casualApprovedCount >= MONTHLY_PAID_LEAVE_QUOTA });
        casualApprovedCount++;
      } else {
        // Sick & Emergency leaves are always non-paid (LOP)
        map.set(l.date, { record: l, normType: nt, isLop: true });
      }
    }
    for (const l of leaveRequests || []) {
      if (l.status !== 'rejected' && l.date.startsWith(`${monthKey}-`) && !map.has(l.date)) {
        const nt = normalizeLeaveType(l.leaveType);
        map.set(l.date, {
          record: l,
          normType: nt,
          isLop: nt !== 'casual' || casualApprovedCount >= MONTHLY_PAID_LEAVE_QUOTA,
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

  const handleStartEditLeave = (l: ExecutiveLeaveRecord) => {
    setEditingLeaveId(l.id);
    setLeaveDate(l.date);
    setLeaveType(normalizeLeaveType(l.leaveType));
    setLeaveReason(l.reason || '');
    setReceiptNote(l.receiptNote || '');
    setReceiptFileName(l.receiptFileName || '');
    setReceiptDataUrl(l.receiptDataUrl || '');
    setShowLeaveForm(true);
  };

  const handleCancelLeaveForm = () => {
    setEditingLeaveId(null);
    setLeaveReason('');
    setReceiptNote('');
    setReceiptFileName('');
    setReceiptDataUrl('');
    setShowLeaveForm(false);
  };

  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveDate) return;
    if (editingLeaveId && onEditLeave) {
      setSubmittingLeave(true);
      try {
        await onEditLeave(editingLeaveId, leaveDate, leaveType, leaveReason, {
          receiptNote: leaveType === 'sick' ? receiptNote.trim() || undefined : undefined,
          receiptFileName: leaveType === 'sick' ? receiptFileName || undefined : undefined,
          receiptDataUrl: leaveType === 'sick' ? receiptDataUrl || undefined : undefined,
        });
        handleCancelLeaveForm();
      } finally {
        setSubmittingLeave(false);
      }
      return;
    }
    if (!onApplyLeave) return;
    setSubmittingLeave(true);
    try {
      await onApplyLeave(leaveDate, leaveType, leaveReason, {
        receiptNote: leaveType === 'sick' ? receiptNote.trim() || undefined : undefined,
        receiptFileName: leaveType === 'sick' ? receiptFileName || undefined : undefined,
        receiptDataUrl: leaveType === 'sick' ? receiptDataUrl || undefined : undefined,
      });
      handleCancelLeaveForm();
    } finally {
      setSubmittingLeave(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#EAE6DF] shadow-2xs overflow-hidden text-left">
      {/* Compact Header */}
      <div className="px-4 py-2.5 bg-[#FAF8F2] border-b border-[#E4D9C5] flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <CalendarDays className="w-4 h-4 text-[#144D2E] shrink-0" />
          <span className="text-sm font-black font-heading text-[#0B261A] whitespace-nowrap">
            {MONTH_NAMES[month]} {year}
          </span>
          {executiveLabel && (
            <span className="text-[11px] font-bold text-[#525B55] truncate">
              • {executiveLabel}
            </span>
          )}
          {todayHoliday && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#FEF3C7] border border-[#F59E0B] text-[#78350F] whitespace-nowrap">
              Holiday: {todayHoliday.name} (Paid)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onApplyLeave && (
            <button
              type="button"
              onClick={() => setShowLeaveForm((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-[#144D2E] hover:bg-[#0B261A] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              {showLeaveForm ? <X className="w-3 h-3" /> : <CalendarPlus className="w-3 h-3" />}
              <span>{showLeaveForm ? 'Close' : 'Apply Leave'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
            className="w-7 h-7 rounded-lg bg-white hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#0B261A] flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            className="w-7 h-7 rounded-lg bg-white hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#0B261A] flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Compact Two-Column Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#EAE6DF]">
        {/* Left: Compact Calendar Grid */}
        <div className="lg:col-span-7 p-3 space-y-2">
          <div className="grid grid-cols-7 text-center">
            {WEEKDAYS.map((w) => (
              <div key={w} className="text-[10px] font-black uppercase text-[#6D7A72] py-0.5">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstWeekday }).map((_, idx) => (
              <div key={`blank-${idx}`} className="h-9" />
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

              let cellCls = 'bg-[#FAF8F2]/60 border-transparent text-[#0B261A]';
              let dotCls = '';
              let shortTag = '';

              if (effectiveStatus === 'holiday') {
                cellCls = 'bg-[#FEF3C7] border-[#F59E0B]/70 text-[#78350F] font-black';
                shortTag = 'HOL';
              } else if (effectiveStatus === 'paid_leave') {
                cellCls = 'bg-[#E0F2FE] border-[#7DD3FC] text-[#0369A1] font-bold';
                shortTag = 'CL';
              } else if (effectiveStatus === 'lop') {
                cellCls = 'bg-red-50 border-red-300 text-red-800 font-bold';
                shortTag =
                  lvInfo?.normType === 'sick'
                    ? 'SL'
                    : lvInfo?.normType === 'emergency'
                    ? 'EL'
                    : 'LOP';
              } else if (effectiveStatus === 'leave_pending') {
                cellCls = 'bg-purple-50 border-purple-200 text-purple-900 font-bold';
                shortTag = 'REQ';
              } else if (effectiveStatus === 'present') {
                cellCls = 'bg-[#DCF2E3] border-[#82CAA0]/80 text-[#144D2E] font-bold';
                dotCls = 'bg-[#144D2E]';
              } else if (effectiveStatus === 'half_day') {
                cellCls = 'bg-amber-50 border-amber-300 text-amber-900 font-bold';
                shortTag = '½';
              } else if (effectiveStatus === 'absent') {
                cellCls = 'bg-red-50 border-red-200 text-red-700 font-bold';
                shortTag = 'A';
              } else if (effectiveStatus === 'pending_reg') {
                cellCls = 'bg-sky-50 border-sky-200 text-sky-900 font-bold';
                dotCls = 'bg-sky-600';
              }

              return (
                <button
                  type="button"
                  key={iso}
                  onClick={() => {
                    if (onApplyLeave && !hol) {
                      setLeaveDate(iso);
                      setShowLeaveForm(true);
                    }
                  }}
                  title={
                    hol
                      ? `${formatStandardDate(iso)} — ${hol.name} (Paid Holiday)`
                      : lvInfo
                      ? `${formatStandardDate(iso)} — ${formatLeaveTypeLabel(lvInfo.normType)} (${lvInfo.isLop ? 'LOP' : 'Paid'})`
                      : rec
                      ? `${formatStandardDate(iso)} — ${rec.status}`
                      : formatStandardDate(iso)
                  }
                  className={`h-9 rounded-lg border flex flex-col items-center justify-center leading-none text-[11px] tabular-nums ${cellCls} ${
                    isToday ? 'ring-2 ring-[#144D2E]' : ''
                  } ${onApplyLeave && !hol ? 'cursor-pointer hover:opacity-85' : 'cursor-default'}`}
                >
                  <span>{dayNum}</span>
                  {shortTag ? (
                    <span className="text-[7.5px] font-black uppercase leading-none mt-0.5">{shortTag}</span>
                  ) : dotCls ? (
                    <span className={`w-1 h-1 rounded-full mt-0.5 ${dotCls}`} />
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Single-Line Legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1.5 border-t border-[#F2E9D5] text-[10px] font-bold text-[#525B55]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#DCF2E3] border border-[#82CAA0]" /> Present
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-50 border border-amber-300" /> Half Day
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#FEF3C7] border border-[#F59E0B]" /> Paid Holiday
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#E0F2FE] border border-[#7DD3FC]" /> CL (Paid)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-red-50 border border-red-300" /> SL / EL / LOP (Unpaid)
            </span>
          </div>
        </div>

        {/* Right: Compact Quota, Holidays & Actions Rail */}
        <div className="lg:col-span-5 divide-y divide-[#EAE6DF] text-xs flex flex-col justify-between bg-[#FAF8F2]/40">
          {/* Leave Quota (Casual Leave = 2/mo Paid; Sick & Emergency = Unpaid LOP) */}
          <div className="p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#144D2E]">
                Casual Leave ({MONTHLY_PAID_LEAVE_QUOTA}/Mo Paid)
              </span>
              {monthLeaveBal.pendingLeavesCount > 0 && (
                <span className="text-[9.5px] font-black px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-900">
                  {monthLeaveBal.pendingLeavesCount} pending
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
              <div className="py-1.5 px-2 rounded-lg bg-white border border-[#E4D9C5]">
                <span className="text-[9px] font-bold uppercase text-[#6D7A72] block">CL Used</span>
                <strong className="text-sm font-black text-[#0B261A]">
                  {monthLeaveBal.paidLeavesUsed}/{MONTHLY_PAID_LEAVE_QUOTA}
                </strong>
              </div>
              <div className="py-1.5 px-2 rounded-lg bg-white border border-[#E4D9C5]">
                <span className="text-[9px] font-bold uppercase text-[#144D2E] block">CL Left</span>
                <strong className="text-sm font-black text-[#144D2E]">
                  {monthLeaveBal.remainingPaidLeaves}
                </strong>
              </div>
              <div className="py-1.5 px-2 rounded-lg bg-white border border-[#E4D9C5]">
                <span className="text-[9px] font-bold uppercase text-red-700 block">Unpaid / LOP</span>
                <strong className={`text-sm font-black ${monthLeaveBal.lopDays > 0 ? 'text-red-700' : 'text-[#0B261A]'}`}>
                  {monthLeaveBal.lopDays}d
                </strong>
              </div>
            </div>
          </div>

          {/* Inline Apply / Edit Leave Form */}
          {showLeaveForm && (onApplyLeave || (editingLeaveId && onEditLeave)) && (
            <form onSubmit={handleLeaveSubmit} className="p-3 bg-[#EFF7F1] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase text-[#144D2E]">
                  {editingLeaveId ? 'Edit Leave Request' : 'Apply Leave'}
                </span>
                <div className="flex items-center gap-1.5">
                  {(leaveType !== 'casual' || monthLeaveBal.remainingPaidLeaves === 0) && (
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-red-100 text-red-800">
                      Unpaid / LOP
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleCancelLeaveForm}
                    className="p-0.5 rounded text-[#525B55] hover:text-[#0B261A] cursor-pointer"
                    title="Close leave form"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="date"
                  required
                  value={leaveDate}
                  onChange={(e) => setLeaveDate(e.target.value)}
                  className="px-2 py-1.5 rounded-lg border border-[#C6E1CF] bg-white text-[11px] font-bold outline-none"
                />
                <select
                  value={leaveType}
                  onChange={(e) => {
                    const v = e.target.value;
                    setLeaveType(v === 'sick' ? 'sick' : v === 'emergency' ? 'emergency' : 'casual');
                  }}
                  className="px-2 py-1.5 rounded-lg border border-[#C6E1CF] bg-white text-[11px] font-bold outline-none"
                >
                  <option value="casual">Casual Leave (Paid • 2/mo)</option>
                  <option value="sick">Sick Leave (Unpaid • LOP)</option>
                  <option value="emergency">Emergency Leave (Unpaid)</option>
                </select>
              </div>
              {leaveType === 'sick' && (
                <div className="space-y-1">
                  <input
                    type="text"
                    value={receiptNote}
                    onChange={(e) => setReceiptNote(e.target.value)}
                    placeholder="Hospital / clinic receipt ref (optional)"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#C6E1CF] bg-white text-[11px] outline-none"
                  />
                  <label className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-white border border-dashed border-[#82CAA0] text-[10.5px] font-bold text-[#144D2E] cursor-pointer">
                    <span className="truncate">
                      {receiptFileName ? `Attached: ${receiptFileName}` : 'Attach hospital receipt (optional)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setReceiptFileName(file.name);
                        if (file.size <= 300_000) {
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') setReceiptDataUrl(reader.result);
                          };
                          reader.readAsDataURL(file);
                        } else {
                          setReceiptDataUrl('');
                        }
                      }}
                    />
                  </label>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  required
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="Reason..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#C6E1CF] bg-white text-[11px] outline-none"
                />
                <button
                  type="submit"
                  disabled={submittingLeave}
                  className="px-3 py-1.5 rounded-lg bg-[#144D2E] hover:bg-[#0B261A] disabled:opacity-50 text-white text-[11px] font-black cursor-pointer shrink-0"
                >
                  {submittingLeave ? '...' : editingLeaveId ? 'Save' : 'Apply'}
                </button>
              </div>
            </form>
          )}

          {/* Applied Leaves for Selected Month (with Edit for Pending) */}
          {(leaveRequests || []).some((l) => l.date.startsWith(monthKey)) && (
            <div className="p-3 space-y-1.5 bg-white">
              <div className="text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                Applied Leaves ({(leaveRequests || []).filter((l) => l.date.startsWith(monthKey)).length})
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                {(leaveRequests || [])
                  .filter((l) => l.date.startsWith(monthKey))
                  .map((l) => {
                    const nt = normalizeLeaveType(l.leaveType);
                    return (
                      <div
                        key={l.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#FAF8F2] border border-[#E4D9C5] text-[11px]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-[#0B261A]">
                              {formatStandardDate(l.date).slice(0, 6)}
                            </span>
                            <span className="font-bold text-[#144D2E] truncate">
                              {formatLeaveTypeLabel(nt)}
                            </span>
                            <span
                              className={`text-[8.5px] font-black uppercase px-1.5 py-0.5 rounded ${
                                l.status === 'approved'
                                  ? 'bg-[#DCF2E3] text-[#144D2E]'
                                  : l.status === 'rejected'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {l.status}
                            </span>
                          </div>
                          {l.reason && (
                            <div className="text-[10px] text-[#525B55] truncate">{l.reason}</div>
                          )}
                        </div>
                        {l.status === 'pending' && onEditLeave && (
                          <button
                            type="button"
                            onClick={() => handleStartEditLeave(l)}
                            className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-[#C6E1CF] text-[#144D2E] hover:bg-[#DCF2E3] text-[10px] font-black cursor-pointer"
                            title="Edit pending leave request"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                            <span>Edit</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Holidays List */}
          <div className="p-3 space-y-1.5 flex-1">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#144D2E]">
              Paid Holidays ({monthHolidays.length})
            </div>
            {monthHolidays.length === 0 ? (
              <p className="text-[11px] text-[#6D7A72]">No public holidays in {MONTH_NAMES[month]} {year}.</p>
            ) : (
              <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
                {monthHolidays.map((h) => (
                  <div
                    key={h.date}
                    className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-white border border-[#E4D9C5] text-[11px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-[#144D2E] shrink-0">
                        {formatStandardDate(h.date).slice(0, 6)}
                      </span>
                      <span className="font-bold text-[#0B261A] truncate">{h.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[9px] font-black uppercase text-[#144D2E] bg-[#DCF2E3] px-1.5 py-0.5 rounded">
                        Paid
                      </span>
                      {h.kind === 'company' && adminControls?.onRemoveHoliday && (
                        <button
                          type="button"
                          disabled={adminControls.busy}
                          onClick={() => adminControls.onRemoveHoliday?.(h.date)}
                          className="text-red-600 hover:text-red-800 cursor-pointer"
                          title="Remove custom holiday"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Compact Admin Add Custom Holiday */}
          {adminControls && (
            <div className="p-3 space-y-1.5 bg-white">
              <div className="text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                Add Paid Holiday
              </div>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                <input
                  type="date"
                  value={newHolDate}
                  onChange={(e) => setNewHolDate(e.target.value)}
                  className="w-[125px] px-2 py-1.5 rounded-lg border border-[#E4D9C5] bg-[#FAF8F2] text-[11px] font-bold outline-none"
                />
                <input
                  type="text"
                  value={newHolName}
                  onChange={(e) => setNewHolName(e.target.value)}
                  placeholder="Holiday name"
                  className="flex-1 min-w-[100px] px-2 py-1.5 rounded-lg border border-[#E4D9C5] bg-[#FAF8F2] text-[11px] font-medium outline-none"
                />
                <button
                  type="button"
                  disabled={adminControls.busy || !newHolDate || newHolName.trim().length < 2}
                  onClick={async () => {
                    await adminControls.onAddHoliday(newHolDate, newHolName.trim());
                    setNewHolName('');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#144D2E] hover:bg-[#0B261A] disabled:opacity-50 text-white text-[11px] font-black cursor-pointer shrink-0"
                >
                  Add
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
