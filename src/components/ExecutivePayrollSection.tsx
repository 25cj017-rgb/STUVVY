'use client';

import React, { useState, useEffect } from 'react';
import {
  Wallet,
  Fuel,
  User,
  Landmark,
  CheckCircle2,
  Clock,
  Calendar,
  AlertTriangle,
  Bell,
  Send,
  Edit3,
  Phone,
  ShieldCheck,
  FileText,
  Download,
  Lock,
} from 'lucide-react';
import {
  formatIsoToDisplayDate,
  addDaysToIsoDate,
  formatPayoutMethodLabel,
  isUpiAppMode,
  getPayslipAvailabilityStatus,
  buildExecutiveMonthlyPayslipData,
  PetrolClaimCycleSummary,
  PetrolClaimStatus,
  PayoutMethod,
  type GovernmentHolidayEntry,
  type ExecutiveLeaveRecord,
  type MonthlyLeaveBalanceSummary,
} from '@/utils/executivePayrollUtils';
import { ExecutivePayslipModal } from './ExecutivePayslipModal';
import type {
  ExecutivePersonalDetails,
  ExecutiveBankUpiDetails,
  ExecutiveSalaryMonthRecord,
  PetrolClaimRecord,
} from '@/lib/executivePayrollStorage';

export interface ExecutivePayrollPayload {
  todayIst: string;
  currentMonthKey: string;
  executive?: {
    id: string;
    name: string;
    mobile: string;
    areas?: string[];
  };
  baseSalary: number;
  personalDetails: ExecutivePersonalDetails;
  bankUpiDetails: ExecutiveBankUpiDetails;
  currentMonthSalary: ExecutiveSalaryMonthRecord;
  salarySchedule: ExecutiveSalaryMonthRecord[];
  holidays?: GovernmentHolidayEntry[];
  todayHoliday?: GovernmentHolidayEntry | null;
  leaveRequests?: ExecutiveLeaveRecord[];
  leaveBalance?: MonthlyLeaveBalanceSummary;
  petrolClaims: PetrolClaimRecord[];
  petrolCycle: PetrolClaimCycleSummary;
  petrolSummary: {
    totalClaimed: number;
    totalApprovedAmount?: number;
    approvedPendingPayout?: number;
    totalPaidOut?: number;
    totalApprovedOrPaid: number;
    pendingVerificationCount: number;
    latestClaim: PetrolClaimRecord | null;
  };
}

interface ExecutivePayrollSectionProps {
  activeView: 'salary' | 'petrol';
  executiveId?: string;
  executiveName: string;
  executiveMobile: string;
  data: ExecutivePayrollPayload | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onShowToast: (msg: string) => void;
  onSessionExpired?: () => void;
}

const TRACKER_STEPS: Array<{ key: PetrolClaimStatus; label: string }> = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'verified', label: 'Verified' },
  { key: 'approved', label: 'Approved' },
  { key: 'paid', label: 'Paid' },
];

function getStepIndex(status: PetrolClaimStatus): number {
  if (status === 'paid') return 3;
  if (status === 'approved') return 2;
  if (status === 'verified') return 1;
  if (status === 'submitted') return 0;
  return -1;
}

export const ExecutivePayrollSection: React.FC<ExecutivePayrollSectionProps> = ({
  activeView,
  executiveId,
  executiveName,
  executiveMobile,
  data,
  loading,
  onRefresh,
  onShowToast,
  onSessionExpired,
}) => {
  // Bank & UPI editing state (Salary Overview tab)
  const [editingBank, setEditingBank] = useState(false);
  const [bankMode, setBankMode] = useState<PayoutMethod>('gpay');
  const [bankUpiId, setBankUpiId] = useState('');
  const [bankHolder, setBankHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAcc, setBankAcc] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [savingBank, setSavingBank] = useState(false);

  // Monthly Payslip & Petrol Statement download modal state
  const [selectedStatementMonth, setSelectedStatementMonth] = useState<string>('');
  const [payslipModalState, setPayslipModalState] = useState<{
    monthKey: string;
    focus: 'combined' | 'petrol';
  } | null>(null);

  // Petrol Claim submission form state
  const [totalBillAmount, setTotalBillAmount] = useState('');
  const [claimAmount, setClaimAmount] = useState('');
  const [claimDate, setClaimDate] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [billNote, setBillNote] = useState('');
  const [claimPayoutMode, setClaimPayoutMode] = useState<PayoutMethod>('gpay');
  const [claimUpiId, setClaimUpiId] = useState('');
  const [claimHolder, setClaimHolder] = useState('');
  const [claimBankName, setClaimBankName] = useState('');
  const [claimAcc, setClaimAcc] = useState('');
  const [claimIfsc, setClaimIfsc] = useState('');
  const [saveToProfile, setSaveToProfile] = useState(true);
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [claimError, setClaimError] = useState('');

  useEffect(() => {
    if (!data) return;
    const bd = data.bankUpiDetails || {};
    const prefMode: PayoutMethod = bd.preferredPayoutMode || (bd.upiId ? 'gpay' : 'bank');
    setBankMode(prefMode);
    setBankUpiId(bd.upiId || '');
    setBankHolder(bd.accountHolderName || executiveName);
    setBankName(bd.bankName || '');
    setBankAcc(bd.accountNumber || '');
    setBankIfsc(bd.ifscCode || '');

    // Pre-fill petrol claim form defaults
    const today = data.todayIst;
    setClaimDate((prev) => prev || today);
    setPeriodEnd((prev) => prev || today);
    setPeriodStart((prev) => prev || addDaysToIsoDate(today, -14));

    setClaimPayoutMode(prefMode);
    setClaimUpiId((prev) => prev || bd.upiId || '');
    setClaimHolder((prev) => prev || bd.accountHolderName || executiveName);
    setClaimBankName((prev) => prev || bd.bankName || '');
    setClaimAcc((prev) => prev || bd.accountNumber || '');
    setClaimIfsc((prev) => prev || bd.ifscCode || '');

    setSelectedStatementMonth((prev) => {
      if (prev && data.salarySchedule.some((s) => s.monthKey === prev)) return prev;
      const latestUnlocked = data.salarySchedule.find(
        (s) =>
          getPayslipAvailabilityStatus({
            monthKey: s.monthKey,
            todayIst: data.todayIst,
            isPreJoining: s.breakdown?.isPreJoining,
          }).isReleased
      );
      return latestUnlocked?.monthKey || data.currentMonthKey;
    });
  }, [data, executiveName]);

  const handleSaveBankProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingBank(true);
      const res = await fetch('/api/executive/payroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_bank_upi',
          payoutMode: bankMode,
          upiId: bankUpiId,
          accountHolderName: bankHolder,
          bankName,
          accountNumber: bankAcc,
          ifscCode: bankIfsc,
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const json = await res.json();
      if (json.success) {
        onShowToast(json.message || 'Payout details updated!');
        setEditingBank(false);
        await onRefresh();
      } else {
        onShowToast(json.error || 'Could not update payout details');
      }
    } finally {
      setSavingBank(false);
    }
  };

  const handleSubmitPetrolClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimError('');
    try {
      setSubmittingClaim(true);
      const res = await fetch('/api/executive/payroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit_petrol_claim',
          totalBillAmount: Number(totalBillAmount),
          claimAmount: Number(claimAmount),
          claimDate,
          periodStart,
          periodEnd,
          billNote,
          payoutMode: claimPayoutMode,
          upiId: claimUpiId,
          accountHolderName: claimHolder,
          bankName: claimBankName,
          accountNumber: claimAcc,
          ifscCode: claimIfsc,
          saveToProfile,
        }),
      });
      if (res.status === 401 || res.status === 403) {
        onSessionExpired?.();
        return;
      }
      const json = await res.json();
      if (json.success) {
        onShowToast(json.message || 'Petrol bill submitted for Admin verification!');
        setTotalBillAmount('');
        setClaimAmount('');
        setBillNote('');
        await onRefresh();
      } else {
        setClaimError(json.error || 'Could not submit petrol claim');
      }
    } catch (err: any) {
      setClaimError(err?.message || 'Network error submitting petrol claim');
    } finally {
      setSubmittingClaim(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="bg-white rounded-2xl border border-[#EAE6DF] p-10 text-center text-xs font-bold text-zinc-500">
        Loading your payroll and claim records...
      </div>
    );
  }

  const resolvedExecutiveId = data.executive?.id || executiveId || 'EXEC';
  const activeModalSalaryRow = payslipModalState
    ? data.salarySchedule.find((s) => s.monthKey === payslipModalState.monthKey) || data.currentMonthSalary
    : null;
  const activePayslipData =
    payslipModalState && activeModalSalaryRow
      ? buildExecutiveMonthlyPayslipData({
          executiveId: resolvedExecutiveId,
          executiveName,
          executiveMobile,
          areas: data.executive?.areas || [],
          personalDetails: data.personalDetails,
          bankUpiDetails: data.bankUpiDetails,
          salaryMonth: activeModalSalaryRow,
          petrolClaims: data.petrolClaims,
          todayIst: data.todayIst,
        })
      : null;

  const statementMonthKey =
    selectedStatementMonth || data.salarySchedule[0]?.monthKey || data.currentMonthKey;
  const statementMonthRow =
    data.salarySchedule.find((s) => s.monthKey === statementMonthKey) || data.currentMonthSalary;
  const statementAvailability = getPayslipAvailabilityStatus({
    monthKey: statementMonthKey,
    todayIst: data.todayIst,
    isPreJoining: statementMonthRow?.breakdown?.isPreJoining,
    salaryStatus: statementMonthRow?.status,
  });

  const openPayslip = (monthKey: string, focus: 'combined' | 'petrol') => {
    const row = data.salarySchedule.find((s) => s.monthKey === monthKey);
    const avail = getPayslipAvailabilityStatus({
      monthKey,
      todayIst: data.todayIst,
      isPreJoining: row?.breakdown?.isPreJoining,
      salaryStatus: row?.status,
    });
    if (!avail.isReleased) {
      onShowToast(
        avail.isPreJoining
          ? `${avail.monthLabel} is before your joining date.`
          : `${avail.monthLabel} payslip unlocks once salary is marked Credited & Processed by Admin.`
      );
      return;
    }
    setPayslipModalState({ monthKey, focus });
  };

  if (activeView === 'salary') {
    const curSal = data.currentMonthSalary;
    const isProcessed = curSal?.status === 'processed';
    const isApproved = curSal?.status === 'approved';
    const pd = data.personalDetails || {};
    const bd = data.bankUpiDetails || {};

    return (
      <div className="space-y-5 text-left">
        {/* Current Month Salary Status Card */}
        <div className="bg-white rounded-2xl border border-[#DFD4BE] p-4 sm:p-6 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#ECE4D3] pb-3.5">
            <div>
              <h2 className="text-lg font-bold font-heading text-[#0B261A] flex items-center gap-2">
                <Wallet className="w-5 h-5 text-[#144D2E]" />
                <span>Executive Payroll — {curSal.monthLabel}</span>
              </h2>
              <p className="text-xs text-[#5E645C] mt-0.5">
                Salary is settled at month-end (30th or 31st) and updated directly by Admin.
              </p>
            </div>

            <span
              className={`self-start sm:self-center text-xs font-bold px-3.5 py-1.5 rounded-full border ${
                isProcessed
                  ? 'bg-[#EEF6F1] text-[#144D2E] border-[#82CAA0]'
                  : isApproved
                  ? 'bg-[#FDF6E7] text-[#8C5B12] border-[#E6C26B]'
                  : 'bg-[#FAF7EE] text-[#6B7065] border-[#DFD4BE]'
              }`}
            >
              {isProcessed
                ? 'Salary Processed ✓'
                : isApproved
                ? 'Approved • Credit in Next 24 Hours'
                : 'Not Processed Yet'}
            </span>
          </div>

          {isApproved && (
            <div className="p-3.5 rounded-xl bg-[#FDF6E7] border border-[#E6C26B] flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#B87D14] shrink-0 mt-0.5" />
              <div className="text-xs text-[#5C3D0C]">
                <strong>Salary Approved • Processing Begun:</strong> Your {curSal.monthLabel} salary (₹{curSal.netSalaryAmount.toLocaleString('en-IN')}) will be credited within the next 24 hours.
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="p-3.5">
              <span className="text-[11px] font-medium text-emerald-700 block">
                {isProcessed ? `${curSal.monthLabel} Processed` : `${curSal.monthLabel} Payable`}
              </span>
              <span className="text-2xl font-bold text-slate-900 mt-0.5 block tabular-nums">
                {curSal.netSalaryAmount > 0 || curSal.breakdown?.isPreJoining
                  ? `₹${curSal.netSalaryAmount.toLocaleString('en-IN')}`
                  : data.baseSalary > 0
                  ? `₹${data.baseSalary.toLocaleString('en-IN')}`
                  : 'Not Set'}
              </span>
              <span className="text-[11px] font-medium text-slate-500 block mt-0.5 tabular-nums">
                Base: ₹{Number(curSal.baseSalaryAmount || data.baseSalary || 0).toLocaleString('en-IN')}
                {curSal.bonusOrAdjustment !== 0 ? ` • Adj: ₹${curSal.bonusOrAdjustment}` : ''}
              </span>
            </div>

            <div className="p-3.5">
              <span className="text-[11px] font-medium text-slate-500 block">
                Salary Day
              </span>
              <span className="text-lg font-bold text-slate-900 mt-1 flex items-center gap-1.5 tabular-nums">
                <Calendar className="w-4 h-4 text-emerald-700" />
                <span>{curSal.salaryDayDisplay}</span>
              </span>
              <span className="text-[11px] text-slate-500">Month-end payout date</span>
            </div>

            <div className="p-3.5">
              <span className="text-[11px] font-medium text-slate-500 block">
                Status
              </span>
              <span
                className={`text-base font-bold mt-1 block ${
                  isProcessed ? 'text-emerald-700' : isApproved ? 'text-amber-700' : 'text-slate-600'
                }`}
              >
                {isProcessed
                  ? 'Processed'
                  : isApproved
                  ? 'Approved • Credit in 24 hrs'
                  : 'Not Processed'}
              </span>
              <span className="text-[11px] text-slate-500 block">
                {isProcessed
                  ? `Processed ${curSal.processedAt ? `on ${formatIsoToDisplayDate(curSal.processedAt)}` : ''} via ${formatPayoutMethodLabel(curSal.payoutMethod)}${curSal.payoutTarget ? ` (${curSal.payoutTarget})` : ''}${curSal.paymentReference ? ` • Ref: ${curSal.paymentReference}` : ''}`
                  : isApproved
                  ? 'Will get credited within next 24 hours.'
                  : curSal.adminNote || 'Updated by Stuvvy Admin'}
              </span>
            </div>
          </div>

          {curSal.breakdown && (
            <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EAE6DF] space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#134E26]">
                  Attendance &amp; Joining Salary Breakdown ({curSal.monthLabel})
                </span>
                <span className="text-[11px] font-bold text-zinc-600">
                  {curSal.breakdown.joiningDateIso
                    ? `Joined: ${formatIsoToDisplayDate(curSal.breakdown.joiningDateIso)}`
                    : 'Full Month Eligible'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-white p-2.5 rounded-xl border border-zinc-200">
                  <span className="text-[10px] font-bold text-zinc-500 block">Daily Check-In Earned</span>
                  <strong className="text-sm font-black text-[#134E26]">
                    ₹{curSal.breakdown.checkInEarnedSalary.toLocaleString('en-IN')}
                  </strong>
                  <span className="text-[10px] text-zinc-500 block">
                    {curSal.breakdown.checkInWorkedDays}/{curSal.breakdown.daysInMonth} days checked in
                  </span>
                </div>

                <div className="bg-white p-2.5 rounded-xl border border-zinc-200">
                  <span className="text-[10px] font-bold text-zinc-500 block">Working Log</span>
                  <strong className="text-sm font-black text-zinc-950">
                    {curSal.breakdown.presentDays}P • {curSal.breakdown.halfDays}H • {curSal.breakdown.absentDays}A
                  </strong>
                  <span className="text-[10px] text-zinc-500 block">
                    Absent deduct: ₹{curSal.breakdown.absentDeductionAmount.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="bg-white p-2.5 rounded-xl border border-zinc-200">
                  <span className="text-[10px] font-bold text-zinc-500 block">Payable Days (Present + Hol)</span>
                  <strong className="text-sm font-black text-zinc-950">
                    {curSal.breakdown.checkInWorkedDays}/{curSal.breakdown.daysInMonth} days
                  </strong>
                  <span className="text-[10px] text-zinc-500 block">
                    Rate: ₹{Math.round(curSal.breakdown.perDayRate)}/day
                  </span>
                </div>

                <div className="bg-white p-2.5 rounded-xl border border-zinc-200">
                  <span className="text-[10px] font-bold text-zinc-500 block">Month Capacity Cap</span>
                  <strong className="text-sm font-black text-zinc-950">
                    {curSal.breakdown.eligibleDaysInMonth}/{curSal.breakdown.daysInMonth} days
                  </strong>
                  <span className="text-[10px] text-zinc-500 block">
                    {(curSal.breakdown.holidayDays || 0) > 0
                      ? `${curSal.breakdown.holidayDays} Paid Holiday incl.`
                      : 'Joining limit'}
                  </span>
                </div>
              </div>
              {(curSal.breakdown.pendingRegularisationDays || 0) > 0 && (
                <div className="text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
                  {curSal.breakdown.pendingRegularisationDays} regularised day(s) pending Admin approval — will be included in salary once Admin approves.
                </div>
              )}
            </div>
          )}

          {curSal.adminNote && (
            <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 text-xs text-emerald-950 font-semibold">
              <strong>Admin Note:</strong> {curSal.adminNote}
            </div>
          )}

          {/* Monthly Salary & Payslip Download Tracker */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#FAF8F2] p-3.5 rounded-2xl border border-[#E4D9C5]">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-[#144D2E] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Monthly Payslip Downloads (Includes Total Petrol Claims)</span>
                </h3>
                <p className="text-[11px] text-zinc-600 mt-0.5">
                  Payslips &amp; petrol statements unlock immediately once salary is marked Credited &amp; Processed.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <select
                  value={statementMonthKey}
                  onChange={(e) => setSelectedStatementMonth(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#D8C79D] bg-white text-xs font-bold text-zinc-900"
                >
                  {data.salarySchedule.map((row) => (
                    <option key={row.monthKey} value={row.monthKey}>
                      {row.monthLabel}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => openPayslip(statementMonthKey, 'combined')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 border cursor-pointer transition-all ${
                    statementAvailability.isReleased
                      ? 'bg-[#DCF2E3] hover:bg-[#CBEAD5] text-[#144D2E] border-[#82CAA0]'
                      : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                  }`}
                >
                  {statementAvailability.isReleased ? (
                    <Download className="w-3.5 h-3.5" />
                  ) : (
                    <Lock className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {statementAvailability.isReleased
                      ? 'Download Payslip'
                      : 'Locked Until Credited'}
                  </span>
                </button>
              </div>
            </div>

            {/* Desktop Aligned Monthly Salary Schedule Table */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-[#EAE6DF] bg-white">
              <table className="w-full border-collapse text-left table-auto min-w-[680px]">
                <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                  <tr>
                    <th className="py-3 px-4 w-[24%]">Month &amp; Attendance</th>
                    <th className="py-3 px-3 w-[28%]">Salary Day &amp; Settlement</th>
                    <th className="py-3 px-3 w-[14%] text-right">Net Pay</th>
                    <th className="py-3 px-3 w-[15%]">Status</th>
                    <th className="py-3 px-4 w-[19%] text-right">Payslip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9D5] text-xs">
                  {data.salarySchedule.map((row) => {
                    const proc = row.status === 'processed';
                    const appr = row.status === 'approved';
                    const avail = getPayslipAvailabilityStatus({
                      monthKey: row.monthKey,
                      todayIst: data.todayIst,
                      isPreJoining: row.breakdown?.isPreJoining,
                      salaryStatus: row.status,
                    });
                    return (
                      <tr
                        key={row.monthKey}
                        onClick={() => setSelectedStatementMonth(row.monthKey)}
                        className={`align-top hover:bg-[#FBF7EE]/65 transition-colors cursor-pointer ${
                          selectedStatementMonth === row.monthKey ? 'bg-[#EFF7F1]/60' : ''
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-black text-zinc-950">{row.monthLabel}</div>
                          {row.breakdown && (
                            <div className="text-[10.5px] font-bold text-[#134E26] mt-0.5">
                              {proc && row.breakdown.isPartialJoiningMonth && row.netSalaryAmount < row.baseSalaryAmount
                                ? `Joined ${formatIsoToDisplayDate(row.breakdown.joiningDateIso || '')} (${row.breakdown.eligibleDaysInMonth}/${row.breakdown.daysInMonth} eligible days • Settled ₹${row.netSalaryAmount.toLocaleString('en-IN')})`
                                : row.breakdown.summaryText}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-[11px] text-zinc-600 font-semibold tabular-nums">
                          <div>Salary Day: {row.salaryDayDisplay}</div>
                          {proc ? (
                            <div className="text-zinc-700 mt-0.5">
                              Processed {row.processedAt ? formatIsoToDisplayDate(row.processedAt) : ''} via {formatPayoutMethodLabel(row.payoutMethod)}
                              {row.payoutTarget ? ` (${row.payoutTarget})` : ''}
                            </div>
                          ) : appr ? (
                            <div className="text-[#8C5B12] font-bold mt-0.5">
                              Approved • Will get credited in next 24 hours
                            </div>
                          ) : null}
                          {row.paymentReference && (
                            <div className="font-mono text-[10px] text-zinc-500">Ref: {row.paymentReference}</div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-black text-sm text-zinc-950 whitespace-nowrap tabular-nums">
                          ₹{row.netSalaryAmount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-block text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border whitespace-nowrap ${
                              proc
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                : appr
                                ? 'bg-[#FDF6E7] text-[#8C5B12] border-[#E6C26B]'
                                : 'bg-amber-50 text-amber-900 border-amber-200'
                            }`}
                          >
                            {proc ? 'Processed' : appr ? 'Approved (24h Credit)' : 'Not Processed'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openPayslip(row.monthKey, 'combined')}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black inline-flex items-center gap-1 border cursor-pointer whitespace-nowrap ${
                              avail.isReleased
                                ? 'bg-[#DCF2E3] hover:bg-[#CBEAD5] text-[#144D2E] border-[#82CAA0]'
                                : 'bg-zinc-50 text-zinc-400 border-zinc-200'
                            }`}
                            title={
                              avail.isPreJoining
                                ? 'Pre-joining'
                                : avail.isReleased
                                ? 'Credited & Processed — Click to view Payslip'
                                : 'Unlocks once salary is Credited & Processed'
                            }
                          >
                            {avail.isReleased ? <Download className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            <span>{avail.isReleased ? 'Payslip' : 'Locked'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Salary Cards */}
            <div className="md:hidden grid grid-cols-1 gap-2.5">
              {data.salarySchedule.map((row) => {
                const proc = row.status === 'processed';
                const appr = row.status === 'approved';
                const avail = getPayslipAvailabilityStatus({
                  monthKey: row.monthKey,
                  todayIst: data.todayIst,
                  isPreJoining: row.breakdown?.isPreJoining,
                  salaryStatus: row.status,
                });
                return (
                  <div
                    key={`mob-${row.monthKey}`}
                    className="p-3.5 rounded-2xl border border-[#EAE6DF] bg-zinc-50/60 flex flex-col gap-2.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-black text-zinc-950">
                          {row.monthLabel} • ₹{row.netSalaryAmount.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[11px] text-zinc-500 font-semibold">
                          Salary Day: {row.salaryDayDisplay}
                          {proc
                            ? ` • Processed ${row.processedAt ? formatIsoToDisplayDate(row.processedAt) : ''} via ${formatPayoutMethodLabel(row.payoutMethod)}${row.payoutTarget ? ` (${row.payoutTarget})` : ''}`
                            : appr
                            ? ' • Approved (Credit in next 24 hours)'
                            : ''}
                          {row.paymentReference ? ` • Ref: ${row.paymentReference}` : ''}
                        </div>
                        {row.breakdown && (
                          <div className="text-[10px] font-bold text-[#134E26] mt-0.5">
                            {proc && row.breakdown.isPartialJoiningMonth && row.netSalaryAmount < row.baseSalaryAmount
                              ? `Joined ${formatIsoToDisplayDate(row.breakdown.joiningDateIso || '')} (${row.breakdown.eligibleDaysInMonth}/${row.breakdown.daysInMonth} eligible days • Settled ₹${row.netSalaryAmount.toLocaleString('en-IN')})`
                              : row.breakdown.summaryText}
                          </div>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border shrink-0 ${
                          proc
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                            : appr
                            ? 'bg-[#FDF6E7] text-[#8C5B12] border-[#E6C26B]'
                            : 'bg-amber-50 text-amber-900 border-amber-200'
                        }`}
                      >
                        {proc ? 'Processed' : appr ? 'Approved (24h)' : 'Not Processed'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200/70">
                      <span className="text-[10px] font-bold text-zinc-500">
                        {avail.isPreJoining
                          ? 'Pre-joining'
                          : avail.isReleased
                          ? 'Credited & Processed — Payslip Ready'
                          : 'Unlocks when Credited & Processed'}
                      </span>
                      <button
                        type="button"
                        onClick={() => openPayslip(row.monthKey, 'combined')}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black inline-flex items-center gap-1 border cursor-pointer ${
                          avail.isReleased
                            ? 'bg-[#DCF2E3] hover:bg-[#CBEAD5] text-[#144D2E] border-[#82CAA0]'
                            : 'bg-white text-zinc-400 border-zinc-200'
                        }`}
                      >
                        {avail.isReleased ? (
                          <Download className="w-3 h-3" />
                        ) : (
                          <Lock className="w-3 h-3" />
                        )}
                        <span>{avail.isReleased ? 'Payslip' : 'Locked'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Personal Profile + Bank Payout Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Personal Profile Card */}
          <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 shadow-sm space-y-3">
            <div className="border-b border-zinc-100 pb-3">
              <h3 className="text-base font-black font-heading text-zinc-950 flex items-center gap-2">
                <User className="w-4 h-4 text-[#134E26]" />
                <span>Personal Profile</span>
              </h3>
              <p className="text-[11px] text-zinc-500">Executive personal records maintained by Admin.</p>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-zinc-100">
                <span className="text-zinc-500 font-bold">Mobile</span>
                <span className="font-mono font-black text-zinc-950">+91 {executiveMobile}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-zinc-100">
                <span className="text-zinc-500 font-bold">Joining Date</span>
                <span className="font-bold text-zinc-900">
                  {pd.joiningDate ? formatIsoToDisplayDate(pd.joiningDate) : '-'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-zinc-100">
                <span className="text-zinc-500 font-bold">Vehicle Number</span>
                <span className="font-mono font-black text-zinc-900">{pd.vehicleNumber || '-'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-zinc-100">
                <span className="text-zinc-500 font-bold">License No</span>
                <span className="font-mono font-bold text-zinc-900">{pd.drivingLicenseNo || '-'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-zinc-100">
                <span className="text-zinc-500 font-bold">Blood Group</span>
                <span className="font-bold text-zinc-900">{pd.bloodGroup || '-'}</span>
              </div>
              <div className="flex justify-between gap-3 py-1.5 border-b border-zinc-100">
                <span className="text-zinc-500 font-bold shrink-0">Emergency Contact</span>
                <span className="font-bold text-zinc-900 text-right">
                  {pd.emergencyContactName || '-'}
                  {pd.emergencyContactPhone ? ` (+91 ${pd.emergencyContactPhone})` : ''}
                </span>
              </div>
              <div className="py-1.5">
                <span className="text-zinc-500 font-bold block mb-0.5">Address</span>
                <span className="font-semibold text-zinc-800">{pd.address || 'Not updated by Admin yet'}</span>
              </div>
            </div>
          </div>

          {/* Bank & UPI Payout Card */}
          <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 shadow-sm space-y-3">
            <div className="border-b border-zinc-100 pb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black font-heading text-zinc-950 flex items-center gap-2">
                  <Landmark className="w-4 h-4 text-[#134E26]" />
                  <span>Bank Payout Details</span>
                </h3>
                <p className="text-[11px] text-zinc-500">Used for salary &amp; petrol reimbursement transfers.</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingBank(!editingBank)}
                className="px-3 py-1.5 rounded-xl bg-[#EAF7EE] hover:bg-[#DCF1E3] text-[#134E26] border border-[#C9E7D2] text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Edit3 className="w-3 h-3" />
                <span>{editingBank ? 'Cancel' : 'Edit'}</span>
              </button>
            </div>

            {editingBank ? (
              <form onSubmit={handleSaveBankProfile} className="space-y-2.5 text-xs">
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {(['gpay', 'phonepe', 'upi', 'bank', 'cash'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setBankMode(m)}
                      className={`py-2 rounded-xl text-[11px] font-black border cursor-pointer ${
                        bankMode === m
                          ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                          : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                      }`}
                    >
                      {formatPayoutMethodLabel(m)}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-600 mb-1">UPI ID</label>
                  <input
                    type="text"
                    value={bankUpiId}
                    onChange={(e) => setBankUpiId(e.target.value)}
                    placeholder="name@okaxis"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-600 mb-1">Account Holder</label>
                    <input
                      type="text"
                      value={bankHolder}
                      onChange={(e) => setBankHolder(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-600 mb-1">Bank Name</label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl font-bold"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-600 mb-1">Account Number</label>
                    <input
                      type="text"
                      value={bankAcc}
                      onChange={(e) => setBankAcc(e.target.value.replace(/\s+/g, ''))}
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-600 mb-1">IFSC Code</label>
                    <input
                      type="text"
                      value={bankIfsc}
                      onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl font-mono font-bold uppercase"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingBank}
                  className="w-full py-2.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] font-black cursor-pointer disabled:opacity-50"
                >
                  {savingBank ? 'Saving...' : 'Save Account Details'}
                </button>
              </form>
            ) : (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-zinc-100">
                  <span className="text-zinc-500 font-bold">Preferred Mode</span>
                  <span className="font-black uppercase text-[#134E26]">
                    {bd.preferredPayoutMode || 'UPI'}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-zinc-100">
                  <span className="text-zinc-500 font-bold">UPI ID</span>
                  <span className="font-mono font-black text-zinc-950">{bd.upiId || 'Not set'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-zinc-100">
                  <span className="text-zinc-500 font-bold">Account Holder</span>
                  <span className="font-bold text-zinc-900">{bd.accountHolderName || '-'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-zinc-100">
                  <span className="text-zinc-500 font-bold">Bank Name</span>
                  <span className="font-bold text-zinc-900">{bd.bankName || '-'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-zinc-100">
                  <span className="text-zinc-500 font-bold">Account Number</span>
                  <span className="font-mono font-bold text-zinc-900">{bd.accountNumber || '-'}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-zinc-500 font-bold">IFSC Code</span>
                  <span className="font-mono font-bold text-zinc-900">{bd.ifscCode || '-'}</span>
                </div>
              </div>
            )}
          </div>
        </div>
        {payslipModalState && activePayslipData && (
          <ExecutivePayslipModal
            payslip={activePayslipData}
            initialFocus={payslipModalState.focus}
            onClose={() => setPayslipModalState(null)}
            onShowToast={onShowToast}
          />
        )}
      </div>
    );
  }

  // PETROL CLAIMS VIEW
  const { petrolCycle, petrolSummary, petrolClaims } = data;

  return (
    <div className="space-y-5 text-left">
      {/* 15-Day Petrol Cycle Status Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="text-[11px] font-semibold bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded-md border border-amber-200">
              15-Day Petrol Bill Cycle
            </span>
            <h2 className="text-lg font-bold text-slate-900 mt-2 flex items-center gap-2">
              <Fuel className="w-5 h-5 text-emerald-700" />
              <span>Petrol Claims</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              15-day petrol claim cycle • UPI or bank payout.
            </p>
          </div>
          <span
            className={`self-start sm:self-center text-xs font-semibold px-3 py-1.5 rounded-lg border ${
              petrolCycle.isReminderDue
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {petrolCycle.isReminderDue
              ? '15-Day Claim Due Now'
              : `Next Due: ${petrolCycle.effectiveNextDateDisplay}`}
          </span>
        </div>

        {/* Summary Cards (Strictly for this Executive) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-medium text-slate-500 block">
              Applied / Claimed
            </span>
            <span className="text-xl font-bold text-slate-900 mt-0.5 block tabular-nums">
              ₹{petrolSummary.totalClaimed.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-amber-50/70 border border-amber-200">
            <span className="text-[11px] font-medium text-amber-800 block">
              Approved (Payable)
            </span>
            <span className="text-xl font-bold text-slate-900 mt-0.5 block tabular-nums">
              ₹{(petrolSummary.approvedPendingPayout ?? 0).toLocaleString('en-IN')}
            </span>
            <span className="text-[11px] text-amber-800 block mt-0.5">
              Only approved amt is payable
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200">
            <span className="text-[11px] font-medium text-emerald-800 block">
              Paid Out
            </span>
            <span className="text-xl font-bold text-slate-900 mt-0.5 block tabular-nums">
              ₹{(petrolSummary.totalPaidOut ?? petrolSummary.totalApprovedOrPaid).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="p-3.5 rounded-lg bg-white border border-slate-200">
            <span className="text-[11px] font-medium text-slate-500 block">
              Next Claim Date
            </span>
            <span className="text-base font-bold text-slate-900 mt-0.5 block">
              {petrolCycle.effectiveNextDateDisplay}
            </span>
            <span className="text-[11px] text-slate-500">
              {petrolSummary.pendingVerificationCount} pending review
            </span>
          </div>
        </div>

        {/* Admin Shared Next Claim Status Box */}
        <div
          className={`p-4 rounded-2xl border flex items-start gap-3 ${
            petrolCycle.isReminderDue
              ? 'bg-amber-50 border-amber-300'
              : 'bg-zinc-50 border-[#EAE6DF]'
          }`}
        >
          <Bell
            className={`w-5 h-5 shrink-0 mt-0.5 ${
              petrolCycle.isReminderDue ? 'text-amber-700 animate-bounce' : 'text-[#134E26]'
            }`}
          />
          <div className="text-xs space-y-1">
            <div className="font-black text-zinc-950">
              Reimbursement &amp; Cycle Status:
            </div>
            <p className="font-semibold text-zinc-700">{petrolCycle.nextClaimStatusText}</p>
          </div>
        </div>

        {/* Monthly Petrol Claims Statement Download Bar */}
        <div className="p-4 rounded-2xl bg-[#FAF8F2] border border-[#E4D9C5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-black text-[#144D2E] uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>Monthly Petrol Claims Statement Download</span>
            </div>
            <p className="text-[11px] text-zinc-600 mt-0.5">
              Unlocks 3 days after month-end salary date.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <select
              value={statementMonthKey}
              onChange={(e) => setSelectedStatementMonth(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#D8C79D] bg-white text-xs font-bold text-zinc-900"
            >
              {data.salarySchedule.map((row) => (
                <option key={row.monthKey} value={row.monthKey}>
                  {row.monthLabel}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => openPayslip(statementMonthKey, 'petrol')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 border cursor-pointer transition-all ${
                statementAvailability.isReleased
                  ? 'bg-[#DCF2E3] hover:bg-[#CBEAD5] text-[#144D2E] border-[#82CAA0]'
                  : 'bg-zinc-100 text-zinc-500 border-zinc-200'
              }`}
            >
              {statementAvailability.isReleased ? (
                <Download className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              <span>
                {statementAvailability.isReleased
                  ? 'Petrol Statement PDF'
                  : `Unlocks ${statementAvailability.releaseDateDisplay}`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Submit Petrol Bill Form */}
      <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="border-b border-zinc-100 pb-3">
          <h3 className="text-base font-black font-heading text-zinc-950 flex items-center gap-2">
            <Send className="w-4 h-4 text-[#134E26]" />
            <span>Submit Petrol Bill Claim</span>
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Enter bill amount, claim amount, and payout details.
          </p>
        </div>

        {claimError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
            {claimError}
          </div>
        )}

        <form onSubmit={handleSubmitPetrolClaim} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-black uppercase text-zinc-600 mb-1">
                Total Petrol Bill (₹) *
              </label>
              <input
                type="number"
                min="1"
                required
                value={totalBillAmount}
                onChange={(e) => setTotalBillAmount(e.target.value)}
                placeholder="e.g. 950"
                className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl font-black text-zinc-950 outline-none focus:border-[#82CAA0]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-zinc-600 mb-1">
                Claim Amount (₹) *
              </label>
              <input
                type="number"
                min="1"
                required
                value={claimAmount}
                onChange={(e) => setClaimAmount(e.target.value)}
                placeholder="e.g. 750"
                className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl font-black text-zinc-950 outline-none focus:border-[#82CAA0]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-zinc-600 mb-1">
                Bill Date *
              </label>
              <input
                type="date"
                required
                value={claimDate}
                onChange={(e) => setClaimDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl font-bold text-zinc-950 outline-none focus:border-[#82CAA0]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                15-Day Period Start
              </label>
              <input
                type="date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                15-Day Period End
              </label>
              <input
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                Bill Reference / Distance Note
              </label>
              <input
                type="text"
                value={billNote}
                onChange={(e) => setBillNote(e.target.value)}
                placeholder="e.g. 240 km delivery, IndianOil bill #412"
                className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl font-semibold"
              />
            </div>
          </div>

          {/* Required Payout Details Section */}
          <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EAE6DF] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-black uppercase tracking-wider text-zinc-800 block">
                  Payout Details (Choose GPay, PhonePe, UPI, Bank, or Cash) *
                </span>
                <span className="text-[11px] text-zinc-500">
                  Admin uses these details to process your petrol reimbursement.
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 shrink-0">
                {(['gpay', 'phonepe', 'upi', 'bank', 'cash'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setClaimPayoutMode(m)}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-black border cursor-pointer ${
                      claimPayoutMode === m
                        ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                        : 'bg-white text-zinc-700 border-zinc-200'
                    }`}
                  >
                    {formatPayoutMethodLabel(m)}
                  </button>
                ))}
              </div>
            </div>

            {claimPayoutMode === 'cash' ? (
              <div className="p-3 rounded-xl bg-white border border-zinc-200 text-xs font-semibold text-zinc-700">
                Cash reimbursement selected. Admin will record your Cash Date of Process once handed over.
              </div>
            ) : isUpiAppMode(claimPayoutMode) ? (
              <div>
                <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                  {formatPayoutMethodLabel(claimPayoutMode)} UPI ID or 10-Digit Number *
                </label>
                <input
                  type="text"
                  required
                  value={claimUpiId}
                  onChange={(e) => setClaimUpiId(e.target.value)}
                  placeholder="e.g. yourname@okicici or 9876543210"
                  className="w-full px-3.5 py-2.5 bg-white border border-zinc-200 rounded-xl font-mono font-bold text-zinc-950 outline-none focus:border-[#82CAA0]"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Account Holder Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={claimHolder}
                    onChange={(e) => setClaimHolder(e.target.value)}
                    placeholder="Account holder name"
                    className="w-full px-3.5 py-2.5 bg-white border border-zinc-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={claimBankName}
                    onChange={(e) => setClaimBankName(e.target.value)}
                    placeholder="e.g. SBI, HDFC, ICICI"
                    className="w-full px-3.5 py-2.5 bg-white border border-zinc-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Bank Account Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={claimAcc}
                    onChange={(e) => setClaimAcc(e.target.value.replace(/\s+/g, ''))}
                    placeholder="Account number"
                    className="w-full px-3.5 py-2.5 bg-white border border-zinc-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    IFSC Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={claimIfsc}
                    onChange={(e) => setClaimIfsc(e.target.value.toUpperCase())}
                    placeholder="e.g. SBIN0001234"
                    className="w-full px-3.5 py-2.5 bg-white border border-zinc-200 rounded-xl font-mono font-bold uppercase"
                  />
                </div>
              </div>
            )}

            <label className="flex items-center gap-2 text-[11px] font-semibold text-zinc-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={saveToProfile}
                onChange={(e) => setSaveToProfile(e.target.checked)}
                className="w-4 h-4 accent-[#134E26] rounded"
              />
              <span>Save these UPI / Bank details to my Executive profile</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submittingClaim}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-xs shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>{submittingClaim ? 'Submitting...' : 'Submit for Admin Verification'}</span>
          </button>
        </form>
      </div>

      {/* Petrol Claim Status Tracker */}
      <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="border-b border-zinc-100 pb-3">
          <h3 className="text-base font-black font-heading text-zinc-950 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#134E26]" />
            <span>Claim Verification Tracker ({petrolClaims.length})</span>
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Track every petrol bill claim through Admin verification, approval, and payout.
          </p>
        </div>

        {petrolClaims.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            No petrol claims submitted yet. Fill the form above to submit your first claim.
          </div>
        ) : (
          <>
            {/* Desktop Aligned Petrol Claims Verification Table */}
            <div className="hidden lg:block overflow-x-auto rounded-2xl border border-[#EAE6DF] bg-white">
              <table className="w-full border-collapse text-left table-auto min-w-[680px]">
                <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                  <tr>
                    <th className="py-3 px-4 w-[16%]">Claim &amp; Date</th>
                    <th className="py-3 px-3 w-[22%]">Bill / Claimed / Approved / Paid</th>
                    <th className="py-3 px-3 w-[22%]">Payout &amp; Ref</th>
                    <th className="py-3 px-3 w-[13%]">Status</th>
                    <th className="py-3 px-4 w-[27%] min-w-[235px]">Stage Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9D5] text-xs">
                  {petrolClaims.map((c) => {
                    const stepIdx = getStepIndex(c.status);
                    const isRejected = c.status === 'rejected';
                    return (
                      <tr key={c.id} className="align-top hover:bg-[#FBF7EE]/65 transition-colors">
                        <td className="py-3.5 px-4 tabular-nums">
                          <div className="font-mono text-[10.5px] font-bold text-zinc-400">{c.id}</div>
                          <div className="font-black text-zinc-950 whitespace-nowrap mt-0.5">
                            {formatIsoToDisplayDate(c.claimDate)}
                          </div>
                          {(c.processedDate || c.paidAt) && (
                            <div className="text-[10px] font-bold text-[#134E26] mt-0.5 whitespace-nowrap">
                              Processed: {formatIsoToDisplayDate(c.processedDate || c.paidAt?.slice(0, 10))}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3 tabular-nums space-y-0.5 whitespace-nowrap">
                          <div className="text-zinc-600">
                            Total Bill: <strong className="text-zinc-950">₹{c.totalBillAmount}</strong>
                          </div>
                          <div className="text-zinc-700">
                            Claimed: <strong className="text-zinc-950">₹{c.claimAmount}</strong>
                          </div>
                          {c.approvedAmount !== undefined && (
                            <div className="text-[#1A5D30] font-bold">
                              Approved Payable: <strong>₹{c.approvedAmount}</strong>
                              {c.approvedAmount !== c.claimAmount && (
                                <span className="block text-[10px] font-semibold text-[#8C5B12]">
                                  Approved ₹{c.approvedAmount} of ₹{c.claimAmount} applied
                                </span>
                              )}
                            </div>
                          )}
                          {(c.status === 'paid' || c.paidAmount !== undefined) && (
                            <div className="text-[#0B261A] font-black">
                              Paid:{' '}
                              <strong className="bg-[#DCF2E3] border border-[#82CAA0] px-1.5 py-0.5 rounded">
                                ₹{c.paidAmount ?? c.approvedAmount ?? c.claimAmount}
                              </strong>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3 space-y-1">
                          <div className="font-mono text-[11px] text-zinc-700 break-all">
                            Via {formatPayoutMethodLabel(c.payoutMode)}:{' '}
                            {c.payoutMode === 'cash'
                              ? 'Cash Payout'
                              : isUpiAppMode(c.payoutMode)
                              ? c.upiId || 'Number / UPI'
                              : `${c.accountNumber} (${c.ifscCode})`}
                          </div>
                          {c.paymentReference && (
                            <div className="text-[10.5px] font-mono font-bold text-zinc-600">
                              Ref: {c.paymentReference}
                            </div>
                          )}
                          {c.adminRemarks && (
                            <div className={`text-[10.5px] font-bold ${isRejected ? 'text-red-700' : 'text-[#134E26]'}`}>
                              {isRejected ? `Rejected: ${c.adminRemarks}` : `Remarks: ${c.adminRemarks}`}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <span
                            className={`inline-block text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border whitespace-nowrap ${
                              isRejected
                                ? 'bg-red-50 text-red-800 border-red-200'
                                : c.status === 'paid'
                                ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]'
                                : 'bg-amber-50 text-amber-900 border-amber-200'
                            }`}
                          >
                            {c.status === 'submitted' ? 'Submitted' : c.status}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 min-w-[235px]">
                          {!isRejected ? (
                            <div className="grid grid-cols-4 gap-2 pt-1">
                              {TRACKER_STEPS.map((st, idx) => {
                                const done = idx <= stepIdx;
                                return (
                                  <div key={st.key} className="min-w-0 space-y-1">
                                    <div className={`h-1.5 rounded-full ${done ? 'bg-[#48A670]' : 'bg-zinc-200'}`} />
                                    <span
                                      className={`block text-[9px] leading-tight font-bold text-center whitespace-nowrap ${
                                        done ? 'text-[#134E26]' : 'text-zinc-400'
                                      }`}
                                    >
                                      {st.label}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-[11px] font-bold text-red-700">Rejected</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Claim Cards */}
            <div className="lg:hidden space-y-3">
              {petrolClaims.map((c) => {
                const stepIdx = getStepIndex(c.status);
                const isRejected = c.status === 'rejected';
                return (
                  <div
                    key={`mob-${c.id}`}
                    className="p-4 rounded-2xl border border-[#EAE6DF] bg-zinc-50/60 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] font-bold text-zinc-500">{c.id}</span>
                          <span className="text-sm font-black text-zinc-950">
                            {formatIsoToDisplayDate(c.claimDate)}
                          </span>
                          <span
                            className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                              isRejected
                                ? 'bg-red-50 text-red-800 border-red-200'
                                : c.status === 'paid'
                                ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                                : 'bg-amber-50 text-amber-900 border-amber-200'
                            }`}
                          >
                            {c.status === 'submitted' ? 'Submitted for Verification' : c.status}
                          </span>
                        </div>
                        <div className="text-xs text-zinc-600 mt-1 flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
                          <span>
                            Total Bill: <strong>₹{c.totalBillAmount}</strong>
                          </span>
                          <span>
                            Claimed: <strong>₹{c.claimAmount}</strong>
                          </span>
                          {c.approvedAmount !== undefined && (
                            <span className="text-[#1A5D30]">
                              Approved Payable: <strong>₹{c.approvedAmount}</strong>
                              {c.approvedAmount !== c.claimAmount ? ` (of ₹${c.claimAmount})` : ''}
                            </span>
                          )}
                          {(c.status === 'paid' || c.paidAmount !== undefined) && (
                            <span className="text-[#0B261A] font-black">
                              Paid: <strong>₹{c.paidAmount ?? c.approvedAmount ?? c.claimAmount}</strong>
                            </span>
                          )}
                          <span className="font-mono text-zinc-700">
                            Via {formatPayoutMethodLabel(c.payoutMode)}:{' '}
                            {c.payoutMode === 'cash'
                              ? 'Cash Payout'
                              : isUpiAppMode(c.payoutMode)
                              ? c.upiId || 'Number / UPI'
                              : `${c.accountNumber} (${c.ifscCode})`}
                          </span>
                          {(c.processedDate || c.paidAt) && (
                            <span className="text-[11px] font-black bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] px-2 py-0.5 rounded-full">
                              Date of Process: {formatIsoToDisplayDate(c.processedDate || c.paidAt?.slice(0, 10))}
                            </span>
                          )}
                        </div>
                      </div>
                      {c.paymentReference && (
                        <span className="text-[11px] font-mono font-bold bg-white border border-zinc-200 px-2.5 py-1 rounded-lg self-start">
                          Ref: {c.paymentReference}
                        </span>
                      )}
                    </div>

                    {!isRejected ? (
                      <div className="grid grid-cols-4 gap-2 pt-1">
                        {TRACKER_STEPS.map((st, idx) => {
                          const done = idx <= stepIdx;
                          return (
                            <div key={st.key} className="min-w-0 space-y-1">
                              <div className={`h-1.5 rounded-full ${done ? 'bg-[#48A670]' : 'bg-zinc-200'}`} />
                              <span
                                className={`block text-[9.5px] leading-tight font-bold text-center truncate ${
                                  done ? 'text-[#134E26]' : 'text-zinc-400'
                                }`}
                              >
                                {st.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-800">
                        Claim Rejected by Admin{c.adminRemarks ? `: ${c.adminRemarks}` : ''}
                      </div>
                    )}

                    {c.adminRemarks && !isRejected && (
                      <div className="text-[11px] text-[#134E26] font-bold bg-[#EAF7EE] px-3 py-2 rounded-xl border border-[#C9E7D2]">
                        Admin Remarks: {c.adminRemarks}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {payslipModalState && activePayslipData && (
        <ExecutivePayslipModal
          payslip={activePayslipData}
          initialFocus={payslipModalState.focus}
          onClose={() => setPayslipModalState(null)}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
};
