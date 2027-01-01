'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  UserCheck,
  UserX,
  Clock,
  LogIn,
  LogOut,
  Search,
  Calendar,
  RefreshCw,
  FileSpreadsheet,
  Phone,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Plus,
  History,
  Trash2,
  Users,
  X,
  Timer,
  Navigation,
} from 'lucide-react';
import { AdminLiveFleetTracker } from './AdminLiveFleetTracker';
import { ExecutiveAttendanceCalendar } from './ExecutiveAttendanceCalendar';
import { formatDisplayDate, parseDateFlexible } from '@/utils/subscriptionUtils';
import {
  computeMonthlyLeaveBalance,
  getGovernmentHolidayForDate,
  MONTHLY_PAID_LEAVE_QUOTA,
  type ExecutiveLeaveRecord,
  type GovernmentHolidayEntry,
} from '@/utils/executivePayrollUtils';
import type {
  DeliveryExecutive,
  AttendanceLogRecord,
  AttendanceActivityEvent,
  AttendanceShift,
} from '@/lib/attendanceStorage';

interface AdminAttendanceTrackerProps {
  onShowToast: (msg: string) => void;
  onStatsChange?: (stats: { presentToday: number; totalExecutives: number }) => void;
}

const SHIFTS: AttendanceShift[] = ['Full Day', 'Breakfast', 'Lunch', 'Dinner'];

export const AdminAttendanceTracker: React.FC<AdminAttendanceTrackerProps> = ({
  onShowToast,
  onStatsChange,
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

  const [executives, setExecutives] = useState<DeliveryExecutive[]>([]);
  const [records, setRecords] = useState<AttendanceLogRecord[]>([]);
  const [events, setEvents] = useState<AttendanceActivityEvent[]>([]);
  const [customHolidays, setCustomHolidays] = useState<GovernmentHolidayEntry[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<ExecutiveLeaveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Mark attendance form state
  const [execName, setExecName] = useState('');
  const [execMobile, setExecMobile] = useState('');
  const [execRoute, setExecRoute] = useState('');
  const [selectedShift, setSelectedShift] = useState<AttendanceShift>('Full Day');
  const [attendanceNote, setAttendanceNote] = useState('');

  // Log view filters (compact tabbed view so page is never overly lengthy)
  const [viewSection, setViewSection] = useState<'attendance' | 'calendar' | 'live'>('attendance');
  const [logViewMode, setLogViewMode] = useState<'records' | 'timeline'>('records');
  const [dateScope, setDateScope] = useState<'selected' | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'present' | 'half_day' | 'absent'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchAttendance = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/attendance?date=${selectedDate}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        const execList: DeliveryExecutive[] = data.executives || [];
        const recList: AttendanceLogRecord[] = data.records || [];
        setExecutives(execList);
        setRecords(recList);
        setEvents(data.events || []);
        setCustomHolidays(Array.isArray(data.customHolidays) ? data.customHolidays : []);
        setLeaveRequests(Array.isArray(data.leaveRequests) ? data.leaveRequests : []);

        const presentToday = recList.filter(
          (r) => r.date === selectedDate && (r.status === 'present' || r.status === 'half_day')
        ).length;
        onStatsChange?.({ presentToday, totalExecutives: execList.length });
      }
    } catch (err) {
      console.warn('Error fetching attendance:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendance();
  }, [selectedDate]);

  // Daily stats for selectedDate
  const dailySummary = useMemo(() => {
    const dayRecs = records.filter((r) => r.date === selectedDate);
    const present = dayRecs.filter((r) => r.status === 'present').length;
    const checkedOut = dayRecs.filter((r) => !!r.checkOutTime).length;
    const halfDay = dayRecs.filter((r) => r.status === 'half_day').length;
    const absent = dayRecs.filter((r) => r.status === 'absent').length;
    return {
      totalExecutives: executives.length,
      present,
      checkedOut,
      halfDay,
      absent,
    };
  }, [records, executives, selectedDate]);

  const activeHoliday = useMemo(
    () => getGovernmentHolidayForDate(selectedDate, customHolidays),
    [selectedDate, customHolidays]
  );

  const handleAddHoliday = async (dateIso: string, name: string) => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_holiday', date: dateIso, name, kind: 'company' }),
      });
      const data = await res.json();
      if (data.success) {
        setCustomHolidays(Array.isArray(data.customHolidays) ? data.customHolidays : []);
        onShowToast(data.message || 'Paid holiday added.');
      } else {
        onShowToast(data.error || 'Could not add holiday.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveHoliday = async (dateIso: string) => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove_holiday', date: dateIso }),
      });
      const data = await res.json();
      if (data.success) {
        setCustomHolidays(Array.isArray(data.customHolidays) ? data.customHolidays : []);
        onShowToast(data.message || 'Custom holiday removed.');
      } else {
        onShowToast(data.error || 'Could not remove holiday.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const pendingLeaves = useMemo(
    () => leaveRequests.filter((l) => l.status === 'pending'),
    [leaveRequests]
  );

  const handleReviewLeave = async (
    leaveId: string,
    decision: 'approve_leave' | 'reject_leave'
  ) => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: decision, leaveId }),
      });
      const data = await res.json();
      if (data.success) {
        setLeaveRequests(Array.isArray(data.leaveRequests) ? data.leaveRequests : []);
        onShowToast(data.message || 'Leave status updated.');
      } else {
        onShowToast(data.error || 'Could not update leave request.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const pendingRegularisations = useMemo(() => {
    return records.filter((r) => r.isRegularised && r.regularisationStatus === 'pending');
  }, [records]);

  const handleReviewRegularisation = async (
    recordId: string,
    decision: 'approve_regularisation' | 'reject_regularisation'
  ) => {
    try {
      setSubmitting(true);
      const res = await fetch('/api/admin/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: decision,
          recordId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setRecords(data.records || []);
        setEvents(data.events || []);
        onShowToast(
          data.message ||
            (decision === 'approve_regularisation'
              ? 'Regularisation approved & included in salary calculation.'
              : 'Regularisation request rejected.')
        );
      } else {
        onShowToast(data.error || 'Could not update regularisation request.');
      }
    } catch (err: any) {
      onShowToast(err?.message || 'Network error reviewing regularisation.');
    } finally {
      setSubmitting(false);
    }
  };

  // Submit attendance action (from form or 1-click roster card)
  const handleMarkAttendance = async (
    action: 'check_in' | 'check_out' | 'half_day' | 'absent',
    overrideExec?: { name: string; mobile?: string; route?: string; shift?: AttendanceShift }
  ) => {
    const targetName = (overrideExec?.name ?? execName).trim();
    if (!targetName) {
      onShowToast('Please enter or select the Delivery Executive name.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch('/api/admin/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          executiveName: targetName,
          executiveMobile: overrideExec?.mobile ?? execMobile,
          route: overrideExec?.route ?? execRoute,
          date: selectedDate,
          action,
          shift: overrideExec?.shift ?? selectedShift,
          note: attendanceNote.trim() || undefined,
          loggedBy: 'executive',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setExecutives(data.executives || []);
        setRecords(data.records || []);
        setEvents(data.events || []);
        const presentToday = (data.records || []).filter(
          (r: AttendanceLogRecord) =>
            r.date === selectedDate && (r.status === 'present' || r.status === 'half_day')
        ).length;
        onStatsChange?.({ presentToday, totalExecutives: (data.executives || []).length });
        onShowToast(data.message || 'Attendance marked & saved to log.');
        if (!overrideExec) {
          setAttendanceNote('');
        }
      } else {
        onShowToast(data.error || 'Could not save attendance.');
      }
    } catch (err: any) {
      onShowToast(err.message || 'Network error saving attendance.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    try {
      const res = await fetch('/api/admin/attendance', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recordId }),
      });
      const data = await res.json();
      if (data.success) {
        setRecords(data.records || []);
        setEvents(data.events || []);
        onShowToast('Attendance log entry deleted.');
      }
    } catch (err: any) {
      onShowToast(err.message || 'Failed to delete log entry.');
    }
  };

  // Filtered records for Admin log table
  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (dateScope === 'selected' && r.date !== selectedDate) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = r.executiveName.toLowerCase().includes(q);
        const matchMob = (r.executiveMobile || '').includes(q);
        const matchRoute = (r.route || '').toLowerCase().includes(q);
        const matchNote = (r.note || '').toLowerCase().includes(q);
        return matchName || matchMob || matchRoute || matchNote;
      }
      return true;
    });
  }, [records, dateScope, selectedDate, statusFilter, searchQuery]);

  // Filtered timeline events
  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (dateScope === 'selected' && e.date !== selectedDate) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          e.executiveName.toLowerCase().includes(q) ||
          (e.executiveMobile || '').includes(q) ||
          (e.note || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [events, dateScope, selectedDate, searchQuery]);

  // Export CSV for Admin
  const handleExportAttendanceCsv = () => {
    const headers = [
      'DATE',
      'EXECUTIVE NAME',
      'MOBILE NUMBER',
      'SHIFT',
      'STATUS',
      'CHECK-IN TIME',
      'CHECK-OUT TIME',
      'ROUTE / ZONE',
      'LOGGED BY',
      'NOTES',
      'LAST UPDATED',
    ];

    const esc = (v?: string) => `"${String(v || '').replace(/"/g, '""')}"`;

    const rows = filteredRecords.map((r) =>
      [
        esc(r.date),
        esc(r.executiveName),
        esc(r.executiveMobile || '-'),
        esc(r.shift),
        esc(r.status === 'present' ? (r.checkOutTime ? 'PRESENT (CHECKED OUT)' : 'PRESENT') : r.status === 'half_day' ? 'HALF DAY' : 'ABSENT'),
        esc(r.checkInTime || '-'),
        esc(r.checkOutTime || '-'),
        esc(r.route || '-'),
        esc(r.loggedBy === 'admin' ? 'ADMIN' : 'DELIVERY EXECUTIVE'),
        esc(r.note || '-'),
        esc(new Date(r.updatedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })),
      ].join(',')
    );

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `stuvvy_executive_attendance_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast('Exported attendance logs to Excel CSV.');
  };

  return (
    <div className="space-y-6">
      {/* 1. HEADER & DAILY ATTENDANCE SUMMARY METRICS */}
      <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6 text-left">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider bg-[#EAF7EE] text-[#134E26] px-3 py-1 rounded-full border border-[#C9E7D2]">
                Fleet Telemetry
              </span>
              <span className="text-xs font-bold text-zinc-500">Live Shift Logs &amp; OpenStreetMap • IST</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black font-heading text-zinc-950 flex items-center gap-2">
              <UserCheck className="w-6 h-6 text-[#134E26]" />
              <span>Attendance Monitor</span>
            </h2>
            <p className="text-xs text-zinc-500 font-medium mt-0.5">
              Monitor live Coimbatore rider GPS pins, daily check-ins, check-outs, half-days, and persistent attendance logs in one place.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2">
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
              onClick={() => {
                fetchAttendance();
                onShowToast('Attendance logs refreshed.');
              }}
              className="bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 font-bold text-xs px-3 py-2 rounded-xl transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#134E26] ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleExportAttendanceCsv}
              className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-black text-xs px-3 py-2 rounded-xl transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Export Excel</span>
            </button>
          </div>
        </div>

        {/* METRIC CARDS FOR SELECTED DATE */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="p-4 rounded-2xl bg-zinc-50/80 border border-[#EAE6DF]">
            <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
              Registered Team
            </div>
            <div className="text-xl sm:text-2xl font-black font-heading text-zinc-950 mt-1">
              {dailySummary.totalExecutives}
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5">Delivery executives</div>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200/80">
            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-800">
              Present ({selectedDate})
            </div>
            <div className="text-xl sm:text-2xl font-black font-heading text-emerald-950 mt-1">
              {dailySummary.present}
            </div>
            <div className="text-[10px] text-emerald-700 mt-0.5">Checked in on duty</div>
          </div>

          <div className="p-4 rounded-2xl bg-blue-50/80 border border-blue-200/80">
            <div className="text-[10px] font-black uppercase tracking-wider text-blue-800">
              Checked Out
            </div>
            <div className="text-xl sm:text-2xl font-black font-heading text-blue-950 mt-1">
              {dailySummary.checkedOut}
            </div>
            <div className="text-[10px] text-blue-700 mt-0.5">Shift completed</div>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80">
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-800">
              Half Day
            </div>
            <div className="text-xl sm:text-2xl font-black font-heading text-amber-950 mt-1">
              {dailySummary.halfDay}
            </div>
            <div className="text-[10px] text-amber-700 mt-0.5">Partial shift logged</div>
          </div>

          <div className="p-4 rounded-2xl bg-red-50/80 border border-red-200/80">
            <div className="text-[10px] font-black uppercase tracking-wider text-red-800">
              Absent / Leave
            </div>
            <div className="text-xl sm:text-2xl font-black font-heading text-red-950 mt-1">
              {dailySummary.absent}
            </div>
            <div className="text-[10px] text-red-700 mt-0.5">Off duty on {selectedDate}</div>
          </div>
        </div>

        {/* COMPACT TAB SWITCHER */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-zinc-100">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 mr-1">Tab:</span>
          {[
            { id: 'attendance', label: 'Quick Attendance & Logs' },
            { id: 'calendar', label: 'Paid Holiday Calendar' },
            { id: 'live', label: 'Live GPS Fleet' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewSection(tab.id as 'attendance' | 'calendar' | 'live')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                viewSection === tab.id
                  ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] shadow-2xs'
                  : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
              }`}
            >
              {tab.id === 'live' && <Navigation className="w-3 h-3" />}
              {tab.id === 'calendar' && <Calendar className="w-3 h-3" />}
              {tab.id === 'attendance' && <UserCheck className="w-3 h-3" />}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* LIVE GPS TRACKER TAB */}
      {viewSection === 'live' && (
        <AdminLiveFleetTracker onShowToast={onShowToast} embedded />
      )}

      {/* PAID HOLIDAY & LEAVE CALENDAR TAB */}
      {viewSection === 'calendar' && (
        <ExecutiveAttendanceCalendar
          records={records}
          customHolidays={customHolidays}
          leaveRequests={leaveRequests}
          defaultIsoDate={selectedDate}
          executiveLabel={execName.trim() || undefined}
          adminControls={{
            onAddHoliday: handleAddHoliday,
            onRemoveHoliday: handleRemoveHoliday,
            busy: submitting,
          }}
        />
      )}

      {viewSection === 'attendance' && (
        <div className="space-y-4">
      {/* PENDING EXECUTIVE LEAVE REQUESTS (2 PAID LEAVES/MONTH, BEYOND 2 = LOP) */}
      {pendingLeaves.length > 0 && (
        <div className="bg-[#EFF7F1] border border-[#82CAA0] rounded-2xl p-4 sm:p-5 space-y-3 text-left">
          <div className="flex items-center justify-between gap-2 flex-wrap border-b border-[#C6E1CF] pb-2.5">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider bg-white text-[#144D2E] border border-[#82CAA0] px-2.5 py-0.5 rounded-full">
                Leave Approvals • {MONTHLY_PAID_LEAVE_QUOTA} Paid Days/Mo
              </span>
              <h3 className="text-sm font-black font-heading text-[#0B261A] mt-1">
                Pending Leave Applications ({pendingLeaves.length})
              </h3>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {pendingLeaves.map((lv) => {
              const execMonthLeaves = leaveRequests.filter(
                (x) => x.executiveName === lv.executiveName && x.date.slice(0, 7) === lv.date.slice(0, 7)
              );
              const bal = computeMonthlyLeaveBalance({
                monthKey: lv.date.slice(0, 7),
                leaveRecords: execMonthLeaves,
              });
              const willBeLop = bal.remainingPaidLeaves === 0;
              return (
                <div key={lv.id} className="bg-white rounded-xl border border-[#C6E1CF] p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-black text-[#0B261A]">{lv.executiveName}</span>
                    <span
                      className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                        willBeLop
                          ? 'bg-red-50 text-red-800 border-red-200'
                          : 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0]'
                      }`}
                    >
                      {willBeLop ? 'Loss of Pay (>2d)' : `Paid (${bal.paidLeavesUsed + 1}/${MONTHLY_PAID_LEAVE_QUOTA})`}
                    </span>
                  </div>
                  <div className="font-bold text-[#144D2E]">
                    {formatDisplayDate(parseDateFlexible(lv.date))} • {lv.leaveType === 'paid' ? 'Paid Leave' : 'Casual Leave'}
                  </div>
                  {lv.reason && <p className="text-[11px] text-zinc-600">{lv.reason}</p>}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleReviewLeave(lv.id, 'approve_leave')}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-[#144D2E] hover:bg-[#0B261A] text-white font-black cursor-pointer disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleReviewLeave(lv.id, 'reject_leave')}
                      className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 font-black cursor-pointer disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {/* PENDING REGULARISATION APPROVALS (EXCLUDED FROM SALARY UNTIL APPROVED BY ADMIN) */}
      {pendingRegularisations.length > 0 && (
        <div className="bg-[#FDF6E7] border-2 border-[#E6C26B] rounded-2xl p-5 sm:p-6 shadow-sm space-y-3 text-left">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EFE0BC] pb-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider bg-amber-200/80 text-amber-950 px-2.5 py-0.5 rounded-full">
                Salary Approval Gate
              </span>
              <h3 className="text-base font-black font-heading text-[#0B261A] mt-1">
                Pending Attendance Regularisations ({pendingRegularisations.length})
              </h3>
              <p className="text-xs text-[#6E470A] font-semibold">
                Regularised days stay excluded from whole salary calculation until Admin approves them here.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingRegularisations.map((rec) => {
              const targetLabel = rec.regularisedTargetStatus === 'half_day' ? 'Half Day' : 'Present';
              return (
                <div
                  key={`pending-reg-${rec.id}`}
                  className="bg-white rounded-2xl border border-[#E4D9C5] p-4 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-black text-sm text-[#0B261A] font-heading">
                        {rec.executiveName}
                      </span>
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                        Requested: {targetLabel}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-[#144D2E] tabular-nums">
                      Date: {formatDisplayDate(parseDateFlexible(rec.date))}
                      {rec.checkInTime ? ` • In: ${rec.checkInTime}` : ''}
                      {rec.checkOutTime ? ` • Out: ${rec.checkOutTime}` : ''}
                    </div>
                    {rec.note && (
                      <p className="text-[11px] text-zinc-600 italic">{rec.note}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleReviewRegularisation(rec.id, 'approve_regularisation')}
                      className="flex-1 px-3 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#F7D774]" />
                      <span>Approve &amp; Include in Salary</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleReviewRegularisation(rec.id, 'reject_regularisation')}
                      className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 text-xs font-black cursor-pointer disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. MARK ATTENDANCE FORM (FOR DELIVERY EXECUTIVES) */}
      <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-5 text-left">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-100 pb-3">
          <div>
            <h3 className="text-base font-black font-heading text-zinc-950 flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#134E26]" />
              <span>Mark Daily Attendance</span>
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Select your name below or enter your details to log attendance for <strong>{selectedDate}</strong>.
            </p>
          </div>
        </div>

        {/* Quick pick chips for existing executives */}
        {executives.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
              Quick Select Executive
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              {executives.map((ex) => {
                const todayRec = records.find(
                  (r) => r.date === selectedDate && (r.executiveId === ex.id || r.executiveName === ex.name)
                );
                const isSelected = execName.trim().toUpperCase() === ex.name.toUpperCase();
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      setExecName(ex.name);
                      setExecMobile(ex.mobile || '');
                      setExecRoute(ex.route || '');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0] shadow-xs'
                        : 'bg-zinc-50 hover:bg-[#EAF7EE] text-zinc-900 border-zinc-200'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        todayRec?.status === 'present'
                          ? 'bg-emerald-500'
                          : todayRec?.status === 'half_day'
                          ? 'bg-amber-500'
                          : todayRec?.status === 'absent'
                          ? 'bg-red-500'
                          : 'bg-zinc-300'
                      }`}
                    />
                    <span>{ex.name}</span>
                    {todayRec?.checkInTime && (
                      <span className={`text-[10px] font-mono ${isSelected ? 'text-[#D5F2DD]' : 'text-zinc-400'}`}>
                        ({todayRec.checkInTime})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Input fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-black uppercase text-zinc-500 mb-1">
              Executive Name *
            </label>
            <input
              type="text"
              value={execName}
              onChange={(e) => setExecName(e.target.value)}
              placeholder="e.g. Karthik / Vignesh"
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold text-zinc-950 outline-none focus:border-[#82CAA0] focus:bg-white transition-all"
            />
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase text-zinc-500 mb-1">
              Mobile Number
            </label>
            <input
              type="tel"
              value={execMobile}
              onChange={(e) => setExecMobile(e.target.value)}
              placeholder="10-digit mobile (optional)"
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold text-zinc-950 outline-none focus:border-[#82CAA0] focus:bg-white transition-all"
            />
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase text-zinc-500 mb-1">
              Shift / Session
            </label>
            <select
              value={selectedShift}
              onChange={(e) => setSelectedShift(e.target.value as AttendanceShift)}
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold text-zinc-950 outline-none focus:border-[#82CAA0] focus:bg-white transition-all cursor-pointer"
            >
              {SHIFTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase text-zinc-500 mb-1">
              Delivery Route / Zone
            </label>
            <input
              type="text"
              value={execRoute}
              onChange={(e) => setExecRoute(e.target.value)}
              placeholder="e.g. Saravanampatti, RS Puram"
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold text-zinc-950 outline-none focus:border-[#82CAA0] focus:bg-white transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-black uppercase text-zinc-500 mb-1">
            Attendance Note / Remarks (Optional)
          </label>
          <input
            type="text"
            value={attendanceNote}
            onChange={(e) => setAttendanceNote(e.target.value)}
            placeholder="e.g. Picked up lunch boxes on time / Vehicle check done"
            className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold text-zinc-950 outline-none focus:border-[#82CAA0] focus:bg-white transition-all"
          />
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2.5 flex-wrap pt-1">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleMarkAttendance('check_in')}
            className="bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <LogIn className="w-4 h-4 text-emerald-200" />
            <span>Mark Present (Check In)</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => handleMarkAttendance('check_out')}
            className="bg-blue-700 hover:bg-blue-800 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <LogOut className="w-4 h-4 text-blue-200" />
            <span>Mark Check Out</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => handleMarkAttendance('half_day')}
            className="bg-amber-500 hover:bg-amber-600 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Timer className="w-4 h-4 text-amber-100" />
            <span>Mark Half Day</span>
          </button>

          <button
            type="button"
            disabled={submitting || Boolean(activeHoliday)}
            onClick={() => handleMarkAttendance('absent')}
            title={activeHoliday ? `${activeHoliday.name} is a Paid Government Holiday (cannot mark Absent)` : 'Mark Absent / Leave'}
            className="bg-red-600 hover:bg-red-700 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <UserX className="w-4 h-4 text-red-100" />
            <span>{activeHoliday ? 'Paid Holiday (Not Absent)' : 'Mark Absent / Leave'}</span>
          </button>
        </div>
      </div>

      {/* 3. TODAY'S 1-TAP ROSTER CARDS */}
      {executives.length > 0 && (
        <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-4 text-left">
          <div className="flex items-center justify-between gap-2 flex-wrap border-b border-zinc-100 pb-3">
            <div>
              <h3 className="text-base font-black font-heading text-zinc-950 flex items-center gap-2">
                <Users className="w-5 h-5 text-[#134E26]" />
                <span>Quick Attendance Roster for {selectedDate}</span>
              </h3>
              <p className="text-xs text-zinc-500">
                Registered delivery executives can tap Check In or Check Out directly in 1 click.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {executives.map((ex) => {
              const rec = records.find(
                (r) => r.date === selectedDate && (r.executiveId === ex.id || r.executiveName === ex.name)
              );

              return (
                <div
                  key={ex.id}
                  className="p-4 rounded-2xl border border-[#EAE6DF] bg-zinc-50/50 space-y-3 flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-black font-heading text-zinc-950">{ex.name}</div>
                      <div className="text-[11px] font-mono text-zinc-500 flex items-center gap-2 flex-wrap mt-0.5">
                        {ex.mobile && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3 h-3 text-[#134E26]" />
                            +91 {ex.mobile}
                          </span>
                        )}
                        {ex.route && (
                          <span className="inline-flex items-center gap-1 font-sans text-zinc-600">
                            <MapPin className="w-3 h-3 text-[#134E26]" />
                            {ex.route}
                          </span>
                        )}
                      </div>
                    </div>

                    {rec ? (
                      <span
                        className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border shrink-0 ${
                          rec.status === 'present'
                            ? rec.checkOutTime
                              ? 'bg-blue-100 text-blue-900 border-blue-200'
                              : 'bg-emerald-100 text-emerald-900 border-emerald-200'
                            : rec.status === 'half_day'
                            ? 'bg-amber-100 text-amber-900 border-amber-200'
                            : 'bg-red-100 text-red-900 border-red-200'
                        }`}
                      >
                        {rec.status === 'present'
                          ? rec.checkOutTime
                            ? 'Checked Out'
                            : 'Present'
                          : rec.status === 'half_day'
                          ? 'Half Day'
                          : 'Absent'}
                      </span>
                    ) : (
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-zinc-200/70 text-zinc-600 shrink-0">
                        Not Marked
                      </span>
                    )}
                  </div>

                  {rec && (
                    <div className="text-[11px] text-zinc-600 font-medium bg-white px-3 py-2 rounded-xl border border-zinc-200/70 flex items-center justify-between gap-2">
                      <span>In: <strong>{rec.checkInTime || '-'}</strong></span>
                      <span>Out: <strong>{rec.checkOutTime || '-'}</strong></span>
                      <span className="text-[10px] text-zinc-400">{rec.shift}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleMarkAttendance('check_in', { name: ex.name, mobile: ex.mobile, route: ex.route })}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all disabled:opacity-50"
                    >
                      Check In
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleMarkAttendance('check_out', { name: ex.name, mobile: ex.mobile, route: ex.route })}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-black text-[11px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all disabled:opacity-50"
                    >
                      Check Out
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleMarkAttendance('half_day', { name: ex.name, mobile: ex.mobile, route: ex.route })}
                      className="bg-amber-100 hover:bg-amber-200 text-amber-900 font-black text-[11px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all disabled:opacity-50"
                    >
                      Half
                    </button>
                    <button
                      type="button"
                      disabled={submitting || Boolean(activeHoliday)}
                      onClick={() => handleMarkAttendance('absent', { name: ex.name, mobile: ex.mobile, route: ex.route })}
                      title={activeHoliday ? `${activeHoliday.name} is a Paid Holiday` : 'Mark Absent'}
                      className="bg-red-100 hover:bg-red-200 text-red-900 font-black text-[11px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {activeHoliday ? 'Holiday' : 'Absent'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. SAVED ATTENDANCE LOGS & ADMIN AUDIT TRAIL */}
      <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-4 text-left">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
          <div>
            <h3 className="text-base font-black font-heading text-zinc-950 flex items-center gap-2">
              <History className="w-5 h-5 text-[#134E26]" />
              <span>Saved Attendance Logs (Admin View)</span>
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Complete persistent attendance register and timestamped check-in/check-out activity log.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Sub-view switcher */}
            <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setLogViewMode('records')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer transition-all ${
                  logViewMode === 'records'
                    ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                Daily Register ({records.length})
              </button>
              <button
                type="button"
                onClick={() => setLogViewMode('timeline')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer transition-all ${
                  logViewMode === 'timeline'
                    ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                Activity Timeline ({events.length})
              </button>
            </div>

            {/* Date scope toggle */}
            <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setDateScope('all')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer transition-all ${
                  dateScope === 'all' ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]' : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                All Dates
              </button>
              <button
                type="button"
                onClick={() => setDateScope('selected')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer transition-all ${
                  dateScope === 'selected' ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]' : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {selectedDate} Only
              </button>
            </div>
          </div>
        </div>

        {/* Search & Status Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search attendance logs by executive name, mobile, route, or note..."
              className="w-full pl-9 pr-8 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:border-[#82CAA0] focus:bg-white text-zinc-950"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {logViewMode === 'records' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['all', 'present', 'half_day', 'absent'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-2 rounded-xl text-[11px] font-black uppercase cursor-pointer transition-all border ${
                    statusFilter === st
                      ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                      : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                  }`}
                >
                  {st === 'all' ? 'All' : st === 'half_day' ? 'Half Day' : st}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* LOG LISTING */}
        {logViewMode === 'records' ? (
          filteredRecords.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <UserCheck className="w-8 h-8 text-zinc-300 mx-auto" />
              <h4 className="text-sm font-black text-zinc-800">No Attendance Records Found</h4>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                When a delivery executive marks their attendance above, it is immediately logged and displayed here for Admin review.
              </p>
            </div>
          ) : (
            <>
              {/* DESKTOP FIXED-COLUMN TABLE */}
              <div className="hidden md:block overflow-x-auto border border-[#EAE6DF] rounded-2xl bg-white">
                <table className="w-full border-collapse text-left table-auto">
                  <thead>
                    <tr className="bg-[#F2E9D5] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                      <th className="py-3 px-3.5 w-[118px]">Date</th>
                      <th className="py-3 px-3.5 w-[205px]">Executive</th>
                      <th className="py-3 px-3.5 w-[195px]">Attendance Status</th>
                      <th className="py-3 px-3 w-[95px]">Check In</th>
                      <th className="py-3 px-3 w-[95px]">Check Out</th>
                      <th className="py-3 px-3.5 w-[165px]">Assigned Route</th>
                      <th className="py-3 px-3.5 w-[125px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E9D5] text-xs">
                    {filteredRecords.map((rec) => {
                      const isPresent = rec.status === 'present';
                      const isHalfDay = rec.status === 'half_day';
                      const displayDate = formatDisplayDate(parseDateFlexible(rec.date));

                      return (
                        <tr key={rec.id} className="hover:bg-[#FBF7EE] transition-colors align-top">
                          <td className="py-3 px-3.5 font-bold text-[#181A18] whitespace-nowrap tabular-nums">
                            {displayDate}
                          </td>
                          <td className="py-3 px-3.5 min-w-0">
                            <div className="font-black text-sm text-zinc-950 font-heading truncate" title={rec.executiveName}>
                              {rec.executiveName}
                            </div>
                            {rec.executiveMobile && (
                              <div className="font-mono text-[11px] text-zinc-500 font-semibold">
                                +91 {rec.executiveMobile}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3.5">
                            <div className="flex flex-col items-start gap-1">
                              <span
                                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border whitespace-nowrap ${
                                  isPresent
                                    ? rec.checkOutTime
                                      ? 'bg-blue-100 text-blue-900 border-blue-200'
                                      : 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                    : isHalfDay
                                    ? 'bg-amber-100 text-amber-900 border-amber-200'
                                    : 'bg-red-100 text-red-900 border-red-200'
                                }`}
                              >
                                {isPresent
                                  ? rec.checkOutTime
                                    ? 'Present • Checked Out'
                                    : 'Present'
                                  : isHalfDay
                                  ? 'Half Day'
                                  : 'Absent / Leave'}
                              </span>
                              <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] whitespace-nowrap">
                                {rec.loggedBy === 'admin' ? 'Logged by Admin' : 'Logged by Executive'}
                              </span>
                              {rec.isRegularised && rec.regularisationStatus === 'pending' && (
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 whitespace-nowrap">
                                  Reg. Pending Approval
                                </span>
                              )}
                              {rec.isRegularised && rec.regularisationStatus === 'approved' && (
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200 whitespace-nowrap">
                                  Reg. Approved ✓
                                </span>
                              )}
                              {rec.isRegularised && rec.regularisationStatus === 'rejected' && (
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200 whitespace-nowrap">
                                  Reg. Rejected
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-emerald-800 whitespace-nowrap">
                            {rec.checkInTime || '-'}
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-blue-800 whitespace-nowrap">
                            {rec.checkOutTime || '-'}
                          </td>
                          <td className="py-3 px-3.5 min-w-0">
                            <div className="font-bold text-zinc-800">{rec.shift}</div>
                            {rec.route && (
                              <div className="text-[11px] font-bold text-[#134E26] flex items-center gap-1 truncate" title={rec.route}>
                                <MapPin className="w-3 h-3 text-[#134E26] shrink-0" />
                                <span className="truncate">{rec.route}</span>
                              </div>
                            )}
                            {rec.note && (
                              <div className="text-[10px] text-zinc-500 italic truncate" title={rec.note}>
                                {rec.note}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {isPresent && !rec.checkOutTime && (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() =>
                                    handleMarkAttendance('check_out', {
                                      name: rec.executiveName,
                                      mobile: rec.executiveMobile,
                                      route: rec.route,
                                      shift: rec.shift,
                                    })
                                  }
                                  className="bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 font-black text-[11px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all whitespace-nowrap"
                                >
                                  Check Out
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteRecord(rec.id)}
                                title="Delete log entry"
                                className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* MOBILE STACKED CARDS */}
              <div className="md:hidden space-y-2.5">
                {filteredRecords.map((rec) => {
                  const isPresent = rec.status === 'present';
                  const isHalfDay = rec.status === 'half_day';
                  const displayDate = formatDisplayDate(parseDateFlexible(rec.date));

                  return (
                    <div
                      key={`mob-${rec.id}`}
                      className="p-4 rounded-2xl border border-[#EAE6DF] bg-white space-y-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap mb-1">
                            <span className="font-bold text-[11px] bg-zinc-100 text-zinc-800 px-2 py-0.5 rounded-md">
                              {displayDate}
                            </span>
                            <span
                              className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                                isPresent
                                  ? rec.checkOutTime
                                    ? 'bg-blue-100 text-blue-900 border-blue-200'
                                    : 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                  : isHalfDay
                                  ? 'bg-amber-100 text-amber-900 border-amber-200'
                                  : 'bg-red-100 text-red-900 border-red-200'
                              }`}
                            >
                              {isPresent
                                ? rec.checkOutTime
                                  ? 'Present • Checked Out'
                                  : 'Present'
                                : isHalfDay
                                ? 'Half Day'
                                : 'Absent / Leave'}
                            </span>
                          </div>
                          <div className="font-black text-sm text-zinc-950 font-heading">
                            {rec.executiveName}
                          </div>
                          {rec.executiveMobile && (
                            <div className="font-mono text-[11px] text-zinc-500 font-semibold">
                              +91 {rec.executiveMobile}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(rec.id)}
                          title="Delete log entry"
                          className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2 bg-zinc-50 rounded-xl p-2.5 border border-zinc-200/70">
                        <div>
                          <span className="text-[9px] uppercase font-black text-zinc-400 block">Check In</span>
                          <span className="font-mono font-bold text-emerald-800">{rec.checkInTime || '-'}</span>
                        </div>
                        <div>
                          <span className="text-[9px] uppercase font-black text-zinc-400 block">Check Out</span>
                          <span className="font-mono font-bold text-blue-800">{rec.checkOutTime || '-'}</span>
                        </div>
                        <div>
                          <span className="text-[9px] uppercase font-black text-zinc-400 block">Shift</span>
                          <span className="font-bold text-zinc-800">{rec.shift}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="text-[11px] text-zinc-600 min-w-0">
                          {rec.route && (
                            <span className="font-bold text-[#134E26] inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 shrink-0" /> {rec.route}
                            </span>
                          )}
                        </div>
                        {isPresent && !rec.checkOutTime && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() =>
                              handleMarkAttendance('check_out', {
                                name: rec.executiveName,
                                mobile: rec.executiveMobile,
                                route: rec.route,
                                shift: rec.shift,
                              })
                            }
                            className="bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 font-black text-[11px] px-3 py-1.5 rounded-lg cursor-pointer"
                          >
                            Check Out
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )
        ) : filteredEvents.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <History className="w-8 h-8 text-zinc-300 mx-auto" />
            <h4 className="text-sm font-black text-zinc-800">No Attendance Activity Events Yet</h4>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto border border-[#EAE6DF] rounded-2xl bg-white">
              <table className="w-full border-collapse text-left table-auto">
                <thead>
                  <tr className="bg-[#F2E9D5] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                    <th className="py-2.5 px-3.5 w-[115px]">Action</th>
                    <th className="py-2.5 px-3.5 w-[170px]">Executive</th>
                    <th className="py-2.5 px-3.5 w-[190px]">Timestamp</th>
                    <th className="py-2.5 px-3.5 w-[95px]">Shift</th>
                    <th className="py-2.5 px-3.5 w-[125px]">Source</th>
                    <th className="py-2.5 px-3.5">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9D5] text-xs">
                  {filteredEvents.map((evt) => (
                    <tr key={evt.id} className="hover:bg-[#FBF7EE] transition-colors align-top">
                      <td className="py-2.5 px-3.5">
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md font-mono whitespace-nowrap ${
                            evt.action === 'check_in'
                              ? 'bg-emerald-100 text-emerald-900'
                              : evt.action === 'check_out'
                              ? 'bg-blue-100 text-blue-900'
                              : evt.action === 'half_day'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-red-100 text-red-900'
                          }`}
                        >
                          {evt.action.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 font-black text-zinc-950 truncate">{evt.executiveName}</td>
                      <td className="py-2.5 px-3.5 text-zinc-600 font-semibold whitespace-nowrap">
                        {formatDisplayDate(parseDateFlexible(evt.date))} • <strong>{evt.timeDisplay}</strong>
                      </td>
                      <td className="py-2.5 px-3.5 font-bold text-zinc-700 whitespace-nowrap">{evt.shift}</td>
                      <td className="py-2.5 px-3.5">
                        <span className="text-[9px] bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] px-2 py-0.5 rounded-full font-black uppercase whitespace-nowrap">
                          {evt.loggedBy === 'admin' ? 'By Admin' : 'By Executive'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-[11px] text-zinc-500 italic truncate">{evt.note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden space-y-2">
              {filteredEvents.map((evt) => (
                <div
                  key={`mob-${evt.id}`}
                  className="p-3.5 rounded-2xl border border-[#EAE6DF] bg-zinc-50/60 flex flex-col gap-1.5 text-xs"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md font-mono ${
                        evt.action === 'check_in'
                          ? 'bg-emerald-100 text-emerald-900'
                          : evt.action === 'check_out'
                          ? 'bg-blue-100 text-blue-900'
                          : evt.action === 'half_day'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-red-100 text-red-900'
                      }`}
                    >
                      {evt.action.replace('_', ' ')}
                    </span>
                    <span className="font-black text-zinc-950">{evt.executiveName}</span>
                    <span className="text-[9px] bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] px-2 py-0.5 rounded-full font-black uppercase ml-auto">
                      {evt.loggedBy === 'admin' ? 'By Admin' : 'By Executive'}
                    </span>
                  </div>
                  <div className="text-zinc-500 text-[11px]">
                    {formatDisplayDate(parseDateFlexible(evt.date))} at <strong>{evt.timeDisplay}</strong> • {evt.shift}
                  </div>
                  {evt.note && <span className="text-[11px] text-zinc-500 italic">{evt.note}</span>}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
        </div>
      )}
    </div>
  );
};
