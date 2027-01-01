'use client';

import React, { useState, useMemo } from 'react';
import {
  Wallet,
  Fuel,
  User,
  Landmark,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Edit3,
  X,
  Calendar,
  Phone,
  ShieldCheck,
  Search,
  BadgeIndianRupee,
  FileCheck2,
  FileText,
  Send,
  Trash2,
  Plus,
} from 'lucide-react';
import {
  formatIsoToDisplayDate,
  formatMonthKeyLabel,
  getMonthSalaryDayIso,
  getTodayIstIsoDate,
  formatPayoutMethodLabel,
  isUpiAppMode,
  KITCHEN_START_MONTH_KEY,
  PetrolClaimCycleSummary,
  PetrolClaimStatus,
  SalaryMonthStatus,
  PayoutMethod,
} from '@/utils/executivePayrollUtils';
import type {
  ExecutivePersonalDetails,
  ExecutiveBankUpiDetails,
  ExecutiveSalaryMonthRecord,
  PetrolClaimRecord,
} from '@/lib/executivePayrollStorage';

export interface AdminExecPayrollProfileView {
  executiveId: string;
  executiveName: string;
  executiveMobile: string;
  active: boolean;
  areas: string[];
  baseSalary: number;
  personalDetails: ExecutivePersonalDetails;
  bankUpiDetails: ExecutiveBankUpiDetails;
  selectedMonthSalary: ExecutiveSalaryMonthRecord;
  salarySchedule: ExecutiveSalaryMonthRecord[];
  nextPetrolClaimDate: string;
  nextPetrolClaimStatus: string;
  petrolCycle: PetrolClaimCycleSummary;
  petrolClaims: PetrolClaimRecord[];
  pendingClaimsCount: number;
  totalClaimedAmount: number;
  pendingPayoutPetrolAmount?: number;
  totalApprovedPetrolAmount?: number;
  totalPaidPetrolAmount: number;
  updatedAt: string;
}

interface AdminExecutivePayrollSectionProps {
  mode: 'payroll' | 'petrol';
  profiles: AdminExecPayrollProfileView[];
  petrolClaims: PetrolClaimRecord[];
  selectedMonthKey: string;
  onChangeMonthKey: (monthKey: string) => void;
  onRefreshPayroll: () => Promise<void>;
  onShowToast: (msg: string) => void;
  onOpenProfileModal: (profile: AdminExecPayrollProfileView, initialTab?: 'personal' | 'bank' | 'salary' | 'petrol') => void;
}

const CLAIM_STATUS_BADGE: Record<PetrolClaimStatus, { label: string; cls: string }> = {
  submitted: {
    label: 'Submitted',
    cls: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  verified: {
    label: 'Verified',
    cls: 'bg-[#FDF6E7] text-[#8C5B12] border-[#E6C26B]',
  },
  approved: {
    label: 'Approved • Ready to Pay',
    cls: 'bg-[#EEF6F1] text-[#144D2E] border-[#82CAA0]',
  },
  paid: {
    label: 'Paid',
    cls: 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0]',
  },
  rejected: {
    label: 'Rejected',
    cls: 'bg-red-50 text-red-800 border-red-200',
  },
};

export async function adminPayrollRequest(payload: Record<string, any>) {
  const res = await fetch('/api/admin/executive-payroll', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-pin': '8825',
    },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export const AdminExecutivePayrollSection: React.FC<AdminExecutivePayrollSectionProps> = ({
  mode,
  profiles,
  petrolClaims,
  selectedMonthKey,
  onChangeMonthKey,
  onRefreshPayroll,
  onShowToast,
  onOpenProfileModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedExecFilter, setSelectedExecFilter] = useState<'ALL' | string>('ALL');
  const [claimFilter, setClaimFilter] = useState<'all' | 'pending' | 'approved' | 'paid' | 'rejected'>('all');
  const [salaryEditTarget, setSalaryEditTarget] = useState<AdminExecPayrollProfileView | null>(null);
  const [salBase, setSalBase] = useState('');
  const [salBonus, setSalBonus] = useState('0');
  const [salNetAmount, setSalNetAmount] = useState('');
  const [salStatus, setSalStatus] = useState<SalaryMonthStatus>('not_processed');
  const [salMethod, setSalMethod] = useState<PayoutMethod>('gpay');
  const [salPayoutTarget, setSalPayoutTarget] = useState('');
  const [salProcessedAt, setSalProcessedAt] = useState('');
  const [salRef, setSalRef] = useState('');
  const [salNote, setSalNote] = useState('');
  const [savingSalary, setSavingSalary] = useState(false);

  // Claim verification modal state
  const [reviewClaim, setReviewClaim] = useState<PetrolClaimRecord | null>(null);
  const [claimStatus, setClaimStatus] = useState<PetrolClaimStatus>('verified');
  const [claimApprovedAmt, setClaimApprovedAmt] = useState('');
  const [claimPaidAmt, setClaimPaidAmt] = useState('');
  const [claimPaidManualOverride, setClaimPaidManualOverride] = useState(false);
  const [claimPayMode, setClaimPayMode] = useState<PayoutMethod>('gpay');
  const [claimProcessedDate, setClaimProcessedDate] = useState('');
  const [claimAdminRemarks, setClaimAdminRemarks] = useState('');
  const [claimPayRef, setClaimPayRef] = useState('');
  const [claimNextDate, setClaimNextDate] = useState('');
  const [claimNextStatus, setClaimNextStatus] = useState('');
  const [savingClaim, setSavingClaim] = useState(false);

  // Record old/historical processed petrol claim modal state
  const [showAddOldClaim, setShowAddOldClaim] = useState(false);
  const [oldExecId, setOldExecId] = useState('');
  const [oldClaimDate, setOldClaimDate] = useState('2026-11-30');
  const [oldProcessedDate, setOldProcessedDate] = useState('2026-11-30');
  const [oldTotalBill, setOldTotalBill] = useState('');
  const [oldClaimAmt, setOldClaimAmt] = useState('');
  const [oldApprovedAmt, setOldApprovedAmt] = useState('');
  const [oldPaidAmt, setOldPaidAmt] = useState('');
  const [oldPayMode, setOldPayMode] = useState<PayoutMethod>('gpay');
  const [oldUpiId, setOldUpiId] = useState('');
  const [oldStatus, setOldStatus] = useState<PetrolClaimStatus>('paid');
  const [oldPayRef, setOldPayRef] = useState('');
  const [oldNote, setOldNote] = useState('');
  const [savingOldClaim, setSavingOldClaim] = useState(false);

  // Quick share next claim status modal
  const [nextStatusExec, setNextStatusExec] = useState<AdminExecPayrollProfileView | null>(null);
  const [nextDateInput, setNextDateInput] = useState('');
  const [nextTextInput, setNextTextInput] = useState('');
  const [savingNextStatus, setSavingNextStatus] = useState(false);

  const salaryDayIso = getMonthSalaryDayIso(selectedMonthKey);
  const salaryDayDisplay = formatIsoToDisplayDate(salaryDayIso);
  const monthLabel = formatMonthKeyLabel(selectedMonthKey);

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        p.executiveName.toLowerCase().includes(q) ||
        p.executiveMobile.includes(q) ||
        (p.bankUpiDetails?.upiId || '').toLowerCase().includes(q) ||
        (p.personalDetails?.vehicleNumber || '').toLowerCase().includes(q)
    );
  }, [profiles, searchQuery]);

  const execScopedClaims = useMemo(() => {
    if (selectedExecFilter === 'ALL') return petrolClaims;
    const matchedProf = profiles.find((p) => p.executiveId === selectedExecFilter);
    return petrolClaims.filter(
      (c) =>
        c.executiveId === selectedExecFilter ||
        (matchedProf?.executiveMobile && c.executiveMobile === matchedProf.executiveMobile)
    );
  }, [petrolClaims, selectedExecFilter, profiles]);

  const filteredClaims = useMemo(() => {
    return execScopedClaims.filter((c) => {
      if (claimFilter === 'pending' && c.status !== 'submitted' && c.status !== 'verified') return false;
      if (claimFilter === 'approved' && c.status !== 'approved' && !(c.status === 'verified' && c.approvedAmount !== undefined)) return false;
      if (claimFilter === 'paid' && c.status !== 'paid') return false;
      if (claimFilter === 'rejected' && c.status !== 'rejected') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          c.executiveName.toLowerCase().includes(q) ||
          c.executiveMobile.includes(q) ||
          (c.upiId || '').toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [execScopedClaims, claimFilter, searchQuery]);

  const payrollTotals = useMemo(() => {
    let totalPayable = 0;
    let approvedCount = 0;
    let processedCount = 0;
    let notProcessedCount = 0;
    for (const p of profiles) {
      totalPayable += Number(p.selectedMonthSalary?.netSalaryAmount || 0);
      if (p.selectedMonthSalary?.status === 'processed') processedCount++;
      else if (p.selectedMonthSalary?.status === 'approved') approvedCount++;
      else notProcessedCount++;
    }
    return { totalPayable, approvedCount, processedCount, notProcessedCount };
  }, [profiles]);

  const petrolTotals = useMemo(() => {
    let pendingCount = 0;
    let pendingAmount = 0;
    let approvedReadyCount = 0;
    let approvedReadyAmount = 0;
    let paidCount = 0;
    let paidAmount = 0;
    for (const c of execScopedClaims) {
      if (c.status === 'submitted' || (c.status === 'verified' && c.approvedAmount === undefined)) {
        pendingCount++;
        pendingAmount += Number(c.claimAmount || 0);
      } else if (c.status === 'approved' || (c.status === 'verified' && c.approvedAmount !== undefined)) {
        approvedReadyCount++;
        approvedReadyAmount += Number(c.approvedAmount ?? c.claimAmount ?? 0);
      } else if (c.status === 'paid') {
        paidCount++;
        paidAmount += Number(c.paidAmount ?? c.approvedAmount ?? c.claimAmount ?? 0);
      }
    }
    return { pendingCount, pendingAmount, approvedReadyCount, approvedReadyAmount, paidCount, paidAmount };
  }, [execScopedClaims]);

  const openSalaryModal = (p: AdminExecPayrollProfileView) => {
    setSalaryEditTarget(p);
    setSalBase(String(p.selectedMonthSalary?.baseSalaryAmount ?? p.baseSalary ?? 0));
    setSalBonus(String(p.selectedMonthSalary?.bonusOrAdjustment ?? 0));
    setSalNetAmount(
      String(
        p.selectedMonthSalary?.netSalaryAmount ??
          p.selectedMonthSalary?.breakdown?.suggestedPayableSalary ??
          p.baseSalary ??
          0
      )
    );
    setSalStatus(p.selectedMonthSalary?.status || 'not_processed');
    const resolvedMethod =
      p.selectedMonthSalary?.payoutMethod ||
      p.bankUpiDetails?.preferredPayoutMode ||
      'gpay';
    setSalMethod(resolvedMethod);
    setSalPayoutTarget(
      p.selectedMonthSalary?.payoutTarget ||
        (isUpiAppMode(resolvedMethod)
          ? p.bankUpiDetails?.upiId || p.executiveMobile || ''
          : p.bankUpiDetails?.accountNumber || '')
    );
    setSalProcessedAt(p.selectedMonthSalary?.processedAt || salaryDayIso);
    setSalRef(p.selectedMonthSalary?.paymentReference || '');
    setSalNote(p.selectedMonthSalary?.adminNote || '');
  };

  const handleQuickToggleSalaryStatus = async (p: AdminExecPayrollProfileView) => {
    const curStatus = p.selectedMonthSalary?.status || 'not_processed';
    const nextStatus: SalaryMonthStatus =
      curStatus === 'not_processed'
        ? 'approved'
        : curStatus === 'approved'
        ? 'processed'
        : 'not_processed';
    const breakdown = p.selectedMonthSalary?.breakdown;
    const calculatedPayable =
      nextStatus !== 'not_processed'
        ? breakdown?.suggestedPayableSalary ?? p.selectedMonthSalary?.netSalaryAmount ?? p.baseSalary ?? 0
        : undefined;
    const data = await adminPayrollRequest({
      action: 'update_salary_month',
      executiveId: p.executiveId,
      monthKey: selectedMonthKey,
      status: nextStatus,
      baseSalaryAmount: p.selectedMonthSalary?.baseSalaryAmount ?? p.baseSalary ?? 0,
      bonusOrAdjustment: p.selectedMonthSalary?.bonusOrAdjustment ?? 0,
      netSalaryAmount: calculatedPayable,
      payoutMethod:
        p.selectedMonthSalary?.payoutMethod ||
        p.bankUpiDetails?.preferredPayoutMode ||
        'gpay',
      payoutTarget:
        p.selectedMonthSalary?.payoutTarget ||
        p.bankUpiDetails?.upiId ||
        p.executiveMobile,
      processedAt: nextStatus === 'processed' ? getTodayIstIsoDate() : undefined,
    });
    if (data.success) {
      onShowToast(data.message);
      await onRefreshPayroll();
    } else {
      onShowToast(data.error || 'Could not update salary status');
    }
  };

  const handleSaveSalaryModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!salaryEditTarget) return;
    try {
      setSavingSalary(true);
      const data = await adminPayrollRequest({
        action: 'update_salary_month',
        executiveId: salaryEditTarget.executiveId,
        monthKey: selectedMonthKey,
        status: salStatus,
        baseSalaryAmount: Number(salBase || 0),
        bonusOrAdjustment: Number(salBonus || 0),
        netSalaryAmount: salNetAmount !== '' ? Number(salNetAmount) : undefined,
        payoutMethod: salMethod,
        payoutTarget: salPayoutTarget.trim(),
        processedAt: salStatus === 'processed' ? salProcessedAt : undefined,
        paymentReference: salRef,
        adminNote: salNote,
      });
      if (data.success) {
        onShowToast(data.message);
        setSalaryEditTarget(null);
        await onRefreshPayroll();
      } else {
        onShowToast(data.error || 'Could not update salary');
      }
    } finally {
      setSavingSalary(false);
    }
  };

  const openClaimReviewModal = (claim: PetrolClaimRecord, initialStatusOverride?: PetrolClaimStatus) => {
    const execProfile = profiles.find((p) => p.executiveId === claim.executiveId);
    const baseApproved = String(claim.approvedAmount ?? claim.claimAmount);
    const targetStatus: PetrolClaimStatus =
      initialStatusOverride || (claim.status === 'submitted' ? 'approved' : claim.status);
    setReviewClaim(claim);
    setClaimStatus(targetStatus);
    setClaimApprovedAmt(baseApproved);
    setClaimPaidAmt(String(claim.paidAmount ?? baseApproved));
    setClaimPaidManualOverride(false);
    setClaimPayMode(claim.payoutMode || 'gpay');
    setClaimProcessedDate(claim.processedDate || claim.paidAt?.slice(0, 10) || getTodayIstIsoDate());
    setClaimAdminRemarks(claim.adminRemarks || '');
    setClaimPayRef(claim.paymentReference || '');
    setClaimNextDate(execProfile?.nextPetrolClaimDate || execProfile?.petrolCycle?.nextDueDateIso || '');
    setClaimNextStatus(execProfile?.nextPetrolClaimStatus || '');
  };

  const handleSaveClaimReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewClaim) return;
    try {
      setSavingClaim(true);
      const data = await adminPayrollRequest({
        action: 'update_petrol_claim',
        claimId: reviewClaim.id,
        status: claimStatus,
        approvedAmount: claimApprovedAmt !== '' ? Number(claimApprovedAmt) : reviewClaim.claimAmount,
        paidAmount:
          claimStatus === 'paid'
            ? claimPaidAmt !== ''
              ? Number(claimPaidAmt)
              : claimApprovedAmt !== ''
              ? Number(claimApprovedAmt)
              : reviewClaim.claimAmount
            : undefined,
        payoutMode: claimPayMode,
        processedDate: claimProcessedDate,
        adminRemarks: claimAdminRemarks,
        paymentReference: claimPayRef,
        nextPetrolClaimDate: claimNextDate,
        nextPetrolClaimStatus: claimNextStatus,
      });
      if (data.success) {
        onShowToast(data.message);
        setReviewClaim(null);
        await onRefreshPayroll();
      } else {
        onShowToast(data.error || 'Could not update petrol claim');
      }
    } finally {
      setSavingClaim(false);
    }
  };

  const handleCreateOldClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldExecId) {
      onShowToast('Please select an executive.');
      return;
    }
    try {
      setSavingOldClaim(true);
      const data = await adminPayrollRequest({
        action: 'create_petrol_claim',
        executiveId: oldExecId,
        claimDate: oldClaimDate,
        processedDate: oldProcessedDate,
        totalBillAmount: Number(oldTotalBill || oldClaimAmt || 0),
        claimAmount: Number(oldClaimAmt || oldTotalBill || 0),
        approvedAmount: oldApprovedAmt !== '' ? Number(oldApprovedAmt) : Number(oldClaimAmt || oldTotalBill || 0),
        paidAmount:
          oldStatus === 'paid'
            ? oldPaidAmt !== ''
              ? Number(oldPaidAmt)
              : oldApprovedAmt !== ''
              ? Number(oldApprovedAmt)
              : Number(oldClaimAmt || oldTotalBill || 0)
            : undefined,
        payoutMode: oldPayMode,
        upiId: oldUpiId,
        status: oldStatus,
        paymentReference: oldPayRef,
        adminRemarks: oldNote,
      });
      if (data.success) {
        onShowToast(data.message);
        setShowAddOldClaim(false);
        setOldTotalBill('');
        setOldClaimAmt('');
        setOldApprovedAmt('');
        setOldPaidAmt('');
        setOldPayRef('');
        setOldNote('');
        await onRefreshPayroll();
      } else {
        onShowToast(data.error || 'Could not log petrol claim');
      }
    } finally {
      setSavingOldClaim(false);
    }
  };

  const handleSaveNextStatusOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nextStatusExec) return;
    try {
      setSavingNextStatus(true);
      const data = await adminPayrollRequest({
        action: 'update_next_claim_status',
        executiveId: nextStatusExec.executiveId,
        nextPetrolClaimDate: nextDateInput,
        nextPetrolClaimStatus: nextTextInput,
      });
      if (data.success) {
        onShowToast(data.message);
        setNextStatusExec(null);
        await onRefreshPayroll();
      } else {
        onShowToast(data.error || 'Could not save next claim status');
      }
    } finally {
      setSavingNextStatus(false);
    }
  };

  if (mode === 'payroll') {
    return (
      <div className="space-y-4 text-left">
        {/* Compact Payroll Header + Month Selector & Unified KPI Strip */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-emerald-700" />
                <span>{monthLabel} Salary Register</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Salary day: <strong className="text-slate-800">{salaryDayDisplay}</strong>
              </p>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { key: '2026-11', label: 'Nov 2026' },
                { key: '2026-12', label: 'Dec 2026' },
                { key: '2027-01', label: 'Jan 2027' },
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => onChangeMonthKey(m.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                    selectedMonthKey === m.key
                      ? 'bg-emerald-700 border-emerald-700 text-white'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <input
                  type="month"
                  min={KITCHEN_START_MONTH_KEY}
                  aria-label="Select payroll month"
                  value={selectedMonthKey}
                  onChange={(e) => {
                    if (e.target.value) onChangeMonthKey(e.target.value);
                  }}
                  className="bg-transparent text-xs font-semibold text-slate-800 outline-none cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Unified 4-Metric Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/60">
            <div className="px-4 py-2.5">
              <span className="text-[11px] font-medium text-slate-500 block">
                {monthLabel} Salary Day
              </span>
              <span className="text-base font-bold text-slate-900 block tabular-nums mt-0.5">
                {salaryDayDisplay}
              </span>
            </div>

            <div className="px-4 py-2.5 bg-emerald-50/40">
              <span className="text-[11px] font-medium text-emerald-700 block">
                Payroll Total
              </span>
              <span className="text-base font-bold text-slate-900 block tabular-nums mt-0.5">
                ₹{payrollTotals.totalPayable.toLocaleString('en-IN')}{' '}
                <span className="text-xs font-medium text-slate-500">({profiles.length})</span>
              </span>
            </div>

            <div className="px-4 py-2.5">
              <span className="text-[11px] font-medium text-emerald-700 block">
                Processed / Approved
              </span>
              <span className="text-base font-bold text-slate-900 block tabular-nums mt-0.5">
                {payrollTotals.processedCount}
                {payrollTotals.approvedCount > 0 && (
                  <span className="text-xs font-semibold text-amber-700 ml-1.5">
                    • {payrollTotals.approvedCount} in 24h
                  </span>
                )}
              </span>
            </div>

            <div className="px-4 py-2.5 bg-amber-50/30">
              <span className="text-[11px] font-medium text-amber-800 block">
                Not Processed
              </span>
              <span className="text-base font-bold text-amber-800 block tabular-nums mt-0.5">
                {payrollTotals.notProcessedCount}
              </span>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search executive by name, mobile, UPI ID, or vehicle number..."
              className="w-full pl-9 pr-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:border-[#82CAA0] focus:bg-white"
            />
          </div>

          {filteredProfiles.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No delivery executives found matching your search.
            </div>
          ) : (
            <>
              {/* Desktop Aligned Executive Payroll Table */}
              <div className="hidden xl:block overflow-x-auto rounded-2xl border border-[#EAE6DF] bg-white">
                <table className="w-full border-collapse text-left table-auto min-w-[680px]">
                  <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                    <tr>
                      <th className="py-2.5 px-3 w-[27%]">Executive &amp; Payout Account</th>
                      <th className="py-2.5 px-2.5 w-[22%]">Attendance &amp; Earned</th>
                      <th className="py-2.5 px-2.5 w-[13%] text-right">Salary</th>
                      <th className="py-2.5 px-2.5 w-[18%]">Salary Day &amp; Process</th>
                      <th className="py-2.5 px-3 w-[20%] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E9D5] text-xs">
                    {filteredProfiles.map((p) => {
                      const isProcessed = p.selectedMonthSalary?.status === 'processed';
                      const isApproved = p.selectedMonthSalary?.status === 'approved';
                      const pendingRegCount = p.selectedMonthSalary?.breakdown?.pendingRegularisationDays || 0;
                      const hasBank = !!(p.bankUpiDetails?.accountNumber && p.bankUpiDetails?.ifscCode);
                      const hasUpi = !!p.bankUpiDetails?.upiId;

                      return (
                        <tr key={p.executiveId} className="align-top hover:bg-[#FBF7EE]/65 transition-colors">
                          <td className="py-2.5 px-3 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-black font-heading text-zinc-950">{p.executiveName}</span>
                              <span
                                className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full border whitespace-nowrap ${
                                  isProcessed
                                    ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                    : isApproved
                                    ? 'bg-[#FDF6E7] text-[#8C5B12] border-[#E6C26B]'
                                    : 'bg-amber-50 text-amber-900 border-amber-200'
                                }`}
                              >
                                {isProcessed
                                  ? 'Processed'
                                  : isApproved
                                  ? 'Approved • Credit 24h'
                                  : 'Pending'}
                              </span>
                              {pendingRegCount > 0 && (
                                <span className="text-[9.5px] font-black uppercase bg-amber-100 text-amber-950 border border-amber-300 px-2 py-0.5 rounded-full whitespace-nowrap">
                                  {pendingRegCount} Reg. Pending
                                </span>
                              )}
                              {p.pendingClaimsCount > 0 && (
                                <span className="text-[9.5px] font-black uppercase bg-red-50 text-red-800 border border-red-200 px-2 py-0.5 rounded-full whitespace-nowrap">
                                  {p.pendingClaimsCount} Claim Due
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-zinc-600 flex flex-wrap gap-x-2 gap-y-0.5 tabular-nums">
                              <span className="whitespace-nowrap">+91 {p.executiveMobile}</span>
                              {p.personalDetails?.joiningDate && (
                                <span className="font-sans font-bold text-[#134E26]">
                                  Joined {formatIsoToDisplayDate(p.personalDetails.joiningDate)}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-zinc-600 space-y-0.5">
                              <div className="truncate">
                                UPI:{' '}
                                <strong className={hasUpi ? 'text-[#134E26] font-mono' : 'text-zinc-400'}>
                                  {p.bankUpiDetails?.upiId || 'Not set'}
                                </strong>
                              </div>
                              <div className="truncate">
                                Bank:{' '}
                                <strong className={hasBank ? 'text-zinc-800 font-mono' : 'text-zinc-400'}>
                                  {hasBank
                                    ? `${p.bankUpiDetails.bankName || 'A/C'} ••${p.bankUpiDetails.accountNumber?.slice(-4)} (${p.bankUpiDetails.ifscCode})`
                                    : 'Not set'}
                                </strong>
                              </div>
                            </div>
                          </td>

                          <td
                            onClick={() => onOpenProfileModal(p, 'salary')}
                            title={`Click to view ${monthLabel} & all monthly salary details`}
                            className="py-2.5 px-2.5 tabular-nums cursor-pointer hover:bg-[#EFF7F1]/70 transition-colors"
                          >
                            {p.selectedMonthSalary?.breakdown ? (
                              p.selectedMonthSalary.breakdown.isPreJoining ? (
                                <span className="text-red-700 font-black">
                                  Pre-Joining ({p.selectedMonthSalary.breakdown.summaryText})
                                </span>
                              ) : (
                                <div className="space-y-1 text-[11px] text-zinc-700">
                                  <div className="font-bold text-zinc-950 whitespace-nowrap">
                                    {p.selectedMonthSalary.breakdown.presentDays}P /{' '}
                                    {p.selectedMonthSalary.breakdown.halfDays}H /{' '}
                                    {p.selectedMonthSalary.breakdown.absentDays}A
                                    {(p.selectedMonthSalary.breakdown.holidayDays || 0) > 0 && (
                                      <span className="ml-1 text-[9.5px] font-black text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-full">
                                        +{p.selectedMonthSalary.breakdown.holidayDays} Hol
                                      </span>
                                    )}
                                  </div>
                                  <div className="whitespace-nowrap">
                                    Payable: <strong>{p.selectedMonthSalary.breakdown.checkInWorkedDays}/{p.selectedMonthSalary.breakdown.daysInMonth}d</strong>
                                  </div>
                                  <div className="whitespace-nowrap">
                                    Earned:{' '}
                                    <strong className="text-[#134E26] underline decoration-[#82CAA0]">
                                      ₹{p.selectedMonthSalary.breakdown.checkInEarnedSalary.toLocaleString('en-IN')}
                                    </strong>
                                  </div>
                                </div>
                              )
                            ) : (
                              <span className="text-zinc-400">-</span>
                            )}
                          </td>

                          <td className="py-2.5 px-2.5 text-right tabular-nums">
                            <div className="font-black text-sm text-zinc-950 whitespace-nowrap">
                              ₹{Number(p.selectedMonthSalary?.netSalaryAmount || 0).toLocaleString('en-IN')}
                            </div>
                            <div className="text-[10px] text-zinc-500 font-bold whitespace-nowrap">
                              Base ₹{Number(p.selectedMonthSalary?.baseSalaryAmount || p.baseSalary || 0).toLocaleString('en-IN')}
                            </div>
                            {isProcessed &&
                              p.selectedMonthSalary?.breakdown?.isPartialJoiningMonth &&
                              Number(p.selectedMonthSalary.netSalaryAmount) >
                                p.selectedMonthSalary.breakdown.proRataFullPotentialSalary && (
                                <span className="text-[9.5px] font-black text-red-700 block mt-0.5">
                                  &gt; pro-rata ₹{p.selectedMonthSalary.breakdown.proRataFullPotentialSalary}
                                </span>
                              )}
                          </td>

                          <td className="py-3.5 px-3 tabular-nums">
                            <div className="font-black text-zinc-900 whitespace-nowrap">
                              {p.selectedMonthSalary?.salaryDayDisplay || salaryDayDisplay}
                            </div>
                            <div className="text-[11px] font-semibold text-zinc-600 mt-0.5">
                              {isProcessed
                                ? `${p.selectedMonthSalary?.processedAt ? formatIsoToDisplayDate(p.selectedMonthSalary.processedAt) : 'Processed'} • ${formatPayoutMethodLabel(p.selectedMonthSalary?.payoutMethod)}${p.selectedMonthSalary?.payoutTarget ? ` (${p.selectedMonthSalary.payoutTarget})` : ''}`
                                : isApproved
                                ? 'Approved • Credit in next 24h'
                                : 'Awaiting approval'}
                            </div>
                            {p.selectedMonthSalary?.paymentReference && (
                              <div className="text-[10px] font-mono text-zinc-500 truncate">
                                Ref: {p.selectedMonthSalary.paymentReference}
                              </div>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-right">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleQuickToggleSalaryStatus(p)}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black inline-flex items-center gap-1 cursor-pointer border whitespace-nowrap ${
                                  isProcessed
                                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200'
                                    : isApproved
                                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700'
                                    : 'bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E]'
                                }`}
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>
                                  {isProcessed ? 'Revert' : isApproved ? 'Mark Credited' : 'Approve (24h)'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openSalaryModal(p)}
                                className="px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-900 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Modify</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenProfileModal(p, 'salary')}
                                className="px-2.5 py-1.5 rounded-lg bg-[#EFF7F1] hover:bg-[#DCF2E3] border border-[#C6E1CF] text-[#144D2E] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                title={`View ${monthLabel} & all monthly salary details & payslips`}
                              >
                                <FileText className="w-3 h-3" />
                                <span>Details / Payslip</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenProfileModal(p, 'personal')}
                                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <User className="w-3 h-3 text-[#134E26]" />
                                <span>Profile</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenProfileModal(p, 'bank')}
                                className="px-2.5 py-1.5 rounded-lg bg-[#EAF7EE] hover:bg-[#DCF1E3] border border-[#C9E7D2] text-[#134E26] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <Landmark className="w-3 h-3" />
                                <span>Bank</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Tablet Stacked Payroll Cards */}
              <div className="xl:hidden space-y-3">
                {filteredProfiles.map((p) => {
                const isProcessed = p.selectedMonthSalary?.status === 'processed';
                const isApproved = p.selectedMonthSalary?.status === 'approved';
                const pendingRegCount = p.selectedMonthSalary?.breakdown?.pendingRegularisationDays || 0;
                const hasBank = !!(p.bankUpiDetails?.accountNumber && p.bankUpiDetails?.ifscCode);
                const hasUpi = !!p.bankUpiDetails?.upiId;

                return (
                  <div
                    key={p.executiveId}
                    className="p-4 sm:p-5 rounded-2xl border border-[#EAE6DF] bg-white hover:bg-zinc-50/50 transition-all space-y-3"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-black font-heading text-zinc-950">
                            {p.executiveName}
                          </span>
                          <span
                            className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                              isProcessed
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                : isApproved
                                ? 'bg-[#FDF6E7] text-[#8C5B12] border-[#E6C26B]'
                                : 'bg-amber-50 text-amber-900 border-amber-200'
                            }`}
                          >
                            {isProcessed
                              ? 'Salary Processed'
                              : isApproved
                              ? 'Approved • Credit in 24 hrs'
                              : 'Not Processed'}
                          </span>
                          {pendingRegCount > 0 && (
                            <span className="text-[10px] font-black uppercase bg-amber-100 text-amber-950 border border-amber-300 px-2 py-0.5 rounded-full">
                              {pendingRegCount} Regularisation Pending
                            </span>
                          )}
                          {p.pendingClaimsCount > 0 && (
                            <span className="text-[10px] font-black uppercase bg-red-50 text-red-800 border border-red-200 px-2 py-0.5 rounded-full">
                              {p.pendingClaimsCount} Petrol Claim Due
                            </span>
                          )}
                        </div>

                        <div className="text-xs font-mono text-zinc-600 flex items-center gap-3 flex-wrap">
                          <span>+91 {p.executiveMobile}</span>
                          {p.personalDetails?.joiningDate && (
                            <span className="font-sans font-bold text-[#134E26] bg-[#EAF7EE] px-2 py-0.5 rounded-full text-[10px]">
                              Joined: {formatIsoToDisplayDate(p.personalDetails.joiningDate)}
                            </span>
                          )}
                          {p.personalDetails?.vehicleNumber && (
                            <span className="font-sans font-bold text-zinc-700">
                              Vehicle: {p.personalDetails.vehicleNumber}
                            </span>
                          )}
                        </div>

                        {p.selectedMonthSalary?.breakdown && (
                          <div className="text-[11px] font-semibold bg-zinc-50 border border-[#EAE6DF] rounded-xl px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-zinc-700">
                            {p.selectedMonthSalary.breakdown.isPreJoining ? (
                              <span className="text-red-700 font-black">
                                Pre-Joining ({p.selectedMonthSalary.breakdown.summaryText})
                              </span>
                            ) : (
                              <>
                                <span>
                                  Logs:{' '}
                                  <strong className="text-zinc-950">
                                    {p.selectedMonthSalary.breakdown.presentDays}P /{' '}
                                    {p.selectedMonthSalary.breakdown.halfDays}H /{' '}
                                    {p.selectedMonthSalary.breakdown.absentDays}A
                                  </strong>
                                </span>
                                <span>•</span>
                                <span>
                                  Payable:{' '}
                                  <strong className="text-zinc-950">
                                    {p.selectedMonthSalary.breakdown.checkInWorkedDays}/
                                    {p.selectedMonthSalary.breakdown.daysInMonth} days
                                  </strong>
                                </span>
                                {(p.selectedMonthSalary.breakdown.holidayDays || 0) > 0 && (
                                  <>
                                    <span>•</span>
                                    <span className="text-[10px] font-black text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full">
                                      {p.selectedMonthSalary.breakdown.holidayDays} Paid Holiday
                                    </span>
                                  </>
                                )}
                                <span>•</span>
                                <span>
                                  Check-In Earned:{' '}
                                  <strong className="text-[#134E26]">
                                    ₹{p.selectedMonthSalary.breakdown.checkInEarnedSalary.toLocaleString('en-IN')}
                                  </strong>
                                </span>
                                {p.selectedMonthSalary.breakdown.isPartialJoiningMonth && (
                                  <span className="text-[10px] font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                                    Joining Pro-Rata: ₹{p.selectedMonthSalary.breakdown.proRataLessAbsentsSalary.toLocaleString('en-IN')}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        )}

                        <div className="text-[11px] text-zinc-600 flex items-center gap-3 flex-wrap pt-0.5">
                          <span>
                            UPI:{' '}
                            <strong className={hasUpi ? 'text-[#134E26] font-mono' : 'text-zinc-400'}>
                              {p.bankUpiDetails?.upiId || 'Not set'}
                            </strong>
                          </span>
                          <span>•</span>
                          <span>
                            Bank:{' '}
                            <strong className={hasBank ? 'text-zinc-800 font-mono' : 'text-zinc-400'}>
                              {hasBank
                                ? `${p.bankUpiDetails.bankName || 'A/C'} ••${p.bankUpiDetails.accountNumber?.slice(-4)} (${p.bankUpiDetails.ifscCode})`
                                : 'Not set'}
                            </strong>
                          </span>
                        </div>
                      </div>

                      {/* Monthly Salary Box */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs shrink-0">
                        <div className="px-3 py-2 rounded-xl bg-zinc-50 border border-[#EAE6DF]">
                          <span className="text-[9.5px] font-black uppercase text-zinc-400 block">
                            {isProcessed ? 'Processed Salary' : 'Payable Salary'}
                          </span>
                          <span className="font-black text-sm text-zinc-950">
                            ₹{Number(p.selectedMonthSalary?.netSalaryAmount || 0).toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] text-zinc-500 font-bold block">
                            Base: ₹{Number(p.selectedMonthSalary?.baseSalaryAmount || p.baseSalary || 0).toLocaleString('en-IN')}
                          </span>
                          {isProcessed &&
                            p.selectedMonthSalary?.breakdown?.isPartialJoiningMonth &&
                            Number(p.selectedMonthSalary.netSalaryAmount) >
                              p.selectedMonthSalary.breakdown.proRataFullPotentialSalary && (
                              <span className="text-[9.5px] font-black text-red-700 block mt-0.5">
                                Exceeds pro-rata ₹{p.selectedMonthSalary.breakdown.proRataFullPotentialSalary}
                              </span>
                            )}
                        </div>

                        <div className="px-3 py-2 rounded-xl bg-zinc-50 border border-[#EAE6DF]">
                          <span className="text-[9.5px] font-black uppercase text-zinc-400 block">
                            Salary Day
                          </span>
                          <span className="font-black text-zinc-900">
                            {p.selectedMonthSalary?.salaryDayDisplay || salaryDayDisplay}
                          </span>
                        </div>

                        <div className="px-3 py-2 rounded-xl bg-zinc-50 border border-[#EAE6DF] col-span-2 sm:col-span-1">
                          <span className="text-[9.5px] font-black uppercase text-zinc-400 block">
                            Process Details
                          </span>
                          <span className="font-bold text-zinc-700 block max-w-[180px] truncate">
                            {isProcessed
                              ? `${p.selectedMonthSalary?.processedAt ? formatIsoToDisplayDate(p.selectedMonthSalary.processedAt) : 'Processed'} • ${formatPayoutMethodLabel(p.selectedMonthSalary?.payoutMethod)}${p.selectedMonthSalary?.payoutTarget ? ` (${p.selectedMonthSalary.payoutTarget})` : ''}`
                              : isApproved
                              ? 'Approved • Credit in next 24h'
                              : 'Awaiting approval'}
                          </span>
                          {p.selectedMonthSalary?.paymentReference && (
                            <span className="text-[10px] font-mono text-zinc-500 block truncate max-w-[180px]">
                              Ref: {p.selectedMonthSalary.paymentReference}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-zinc-100">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleQuickToggleSalaryStatus(p)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer border ${
                            isProcessed
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200'
                              : isApproved
                              ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700'
                              : 'bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {isProcessed
                              ? 'Revert to Not Processed'
                              : isApproved
                              ? 'Mark Credited'
                              : 'Approve Salary (24h)'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openSalaryModal(p)}
                          className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Modify {monthLabel} Salary</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenProfileModal(p, 'salary')}
                          className="px-3 py-1.5 rounded-xl bg-[#EFF7F1] hover:bg-[#DCF2E3] border border-[#C6E1CF] text-[#144D2E] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Details &amp; Payslip</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onOpenProfileModal(p, 'personal')}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <User className="w-3.5 h-3.5 text-[#134E26]" />
                          <span>Personal Profile</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenProfileModal(p, 'bank')}
                          className="px-3 py-1.5 rounded-xl bg-[#EAF7EE] hover:bg-[#DCF1E3] border border-[#C9E7D2] text-[#134E26] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                        >
                          <Landmark className="w-3.5 h-3.5" />
                          <span>Bank Payout</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
            </>
          )}
        </div>

        {/* Modify Month Salary Modal */}
        {salaryEditTarget && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-zinc-200 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                <div>
                  <h3 className="text-base font-black font-heading text-zinc-950">
                    Salary Update: {salaryEditTarget.executiveName}
                  </h3>
                  <p className="text-xs text-zinc-500">
                    {monthLabel} • Salary Day: <strong>{salaryDayDisplay}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSalaryEditTarget(null)}
                  className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveSalaryModal} className="space-y-3">
                {salaryEditTarget.selectedMonthSalary?.breakdown && (() => {
                  const bd = salaryEditTarget.selectedMonthSalary.breakdown;
                  const liveRate = bd.daysInMonth > 0 ? Number(salBase || 0) / bd.daysInMonth : 0;
                  const liveCheckIn = Math.round(liveRate * bd.checkInWorkedDays) + Number(salBonus || 0);
                  const liveProRata = Math.round(liveRate * bd.proRataWorkedDays) + Number(salBonus || 0);
                  const exceedsCap =
                    !bd.isPreJoining &&
                    bd.isPartialJoiningMonth &&
                    Number(salNetAmount || 0) > liveProRata;
                  return (
                    <div className="p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EAE6DF] space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#134E26]">
                          Attendance &amp; Joining Breakdown
                        </span>
                        <span className="text-[10px] font-bold text-zinc-600">
                          {bd.joiningDateIso
                            ? `Joined: ${formatIsoToDisplayDate(bd.joiningDateIso)}`
                            : 'Joining date not set'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                        <div className="bg-white px-2.5 py-1.5 rounded-lg border border-zinc-200">
                          <span className="text-zinc-500 block text-[9.5px] font-bold">Payable Days</span>
                          <strong>{bd.checkInWorkedDays}/{bd.daysInMonth} days</strong>
                        </div>
                        <div className="bg-white px-2.5 py-1.5 rounded-lg border border-zinc-200">
                          <span className="text-zinc-500 block text-[9.5px] font-bold">Check-Ins</span>
                          <strong>{bd.presentDays}P • {bd.halfDays}H • {bd.absentDays}A</strong>
                        </div>
                        <div className="bg-white px-2.5 py-1.5 rounded-lg border border-zinc-200">
                          <span className="text-zinc-500 block text-[9.5px] font-bold">Daily Rate</span>
                          <strong>₹{Math.round(liveRate)}/day</strong>
                        </div>
                      </div>
                      {bd.isPreJoining && (
                        <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-[11px] font-black text-red-800">
                          Executive joined on {formatIsoToDisplayDate(bd.joiningDateIso || '')} and was not active in {monthLabel} (Recommended ₹0).
                        </div>
                      )}
                      {(bd.pendingRegularisationDays || 0) > 0 && (
                        <div className="p-2 rounded-lg bg-amber-50 border border-amber-300 text-[11px] font-bold text-amber-950">
                          {bd.pendingRegularisationDays} regularised day(s) awaiting Admin approval in Attendance Monitor (excluded until approved).
                        </div>
                      )}
                      {exceedsCap && (
                        <div className="p-2 rounded-lg bg-amber-50 border border-amber-300 text-[11px] font-bold text-amber-950">
                          Partial-month alert: Only {bd.eligibleDaysInMonth}/{bd.daysInMonth} days eligible from joining date (Pro-rata: ₹{liveProRata.toLocaleString('en-IN')}). Do not pay full salary!
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setSalNetAmount(String(Math.max(0, liveCheckIn)))}
                          className="px-2.5 py-1.5 rounded-lg bg-[#EAF7EE] hover:bg-[#DCF1E3] text-[#134E26] border border-[#C9E7D2] text-[10px] font-black cursor-pointer"
                        >
                          Use Check-In Earned (₹{Math.max(0, liveCheckIn).toLocaleString('en-IN')})
                        </button>
                        <button
                          type="button"
                          onClick={() => setSalNetAmount(String(Math.max(0, liveProRata)))}
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-zinc-100 text-zinc-900 border border-zinc-300 text-[10px] font-black cursor-pointer"
                        >
                          Use Pro-Rata Less Absents (₹{Math.max(0, liveProRata).toLocaleString('en-IN')})
                        </button>
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                      Base Salary (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={salBase}
                      onChange={(e) => setSalBase(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                      Bonus / Adj (₹)
                    </label>
                    <input
                      type="number"
                      value={salBonus}
                      onChange={(e) => setSalBonus(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-[#134E26] mb-1">
                      Payable Net (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={salNetAmount}
                      onChange={(e) => setSalNetAmount(e.target.value)}
                      className="w-full px-3 py-2 bg-[#EAF7EE] border border-[#C9E7D2] rounded-xl text-xs font-black text-[#102A18]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                      Salary Status
                    </label>
                    <select
                      value={salStatus}
                      onChange={(e) => setSalStatus(e.target.value as SalaryMonthStatus)}
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-black"
                    >
                      <option value="not_processed">Not Processed</option>
                      <option value="approved">Approved (Salary Process • Credit in 24h)</option>
                      <option value="processed">Processed (Credited)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                      Payment App / Mode
                    </label>
                    <select
                      value={salMethod}
                      onChange={(e) => setSalMethod(e.target.value as PayoutMethod)}
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                    >
                      <option value="gpay">GPay (Google Pay)</option>
                      <option value="phonepe">PhonePe</option>
                      <option value="upi">Other UPI / Paytm</option>
                      <option value="bank">Bank Transfer</option>
                      <option value="cash">Cash</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    {salMethod === 'bank'
                      ? 'Bank Account Paid To'
                      : salMethod === 'cash'
                      ? 'Cash Handover Note / Receiver'
                      : `${formatPayoutMethodLabel(salMethod)} Number / UPI ID Paid To`}
                  </label>
                  <input
                    type="text"
                    value={salPayoutTarget}
                    onChange={(e) => setSalPayoutTarget(e.target.value)}
                    placeholder={
                      salMethod === 'bank'
                        ? 'e.g. A/c ending 1234'
                        : 'e.g. 9790421276 or name@okicici'
                    }
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono font-semibold"
                  />
                </div>

                {salStatus === 'approved' && (
                  <div className="p-2.5 rounded-xl bg-[#FDF6E7] border border-[#E6C26B] text-[11px] font-bold text-[#8C5B12]">
                    Salary process begins: Executive will see status as Approved and that salary will be credited in the next 24 hours.
                  </div>
                )}

                {salStatus === 'processed' && (
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                      Date of Process (Actual Paid Date)
                    </label>
                    <input
                      type="date"
                      value={salProcessedAt}
                      onChange={(e) => setSalProcessedAt(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    UTR / Payment Reference
                  </label>
                  <input
                    type="text"
                    value={salRef}
                    onChange={(e) => setSalRef(e.target.value)}
                    placeholder="e.g. UPI Ref / Bank Txn ID"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Note Shared With Executive
                  </label>
                  <input
                    type="text"
                    value={salNote}
                    onChange={(e) => setSalNote(e.target.value)}
                    placeholder="e.g. Salary credited on 31 Dec via UPI"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSalaryEditTarget(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingSalary}
                    className="px-4 py-2 rounded-xl text-xs font-black bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] cursor-pointer disabled:opacity-50"
                  >
                    {savingSalary ? 'Saving...' : 'Save Salary Status'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // PETROL CLAIMS ADMIN VIEW
  return (
    <div className="space-y-6 text-left">
      <div className="bg-white border border-[#EAE6DF] rounded-2xl p-5 sm:p-7 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider bg-amber-50 text-amber-900 px-3 py-1 rounded-full border border-amber-200">
              15-Day Reimbursement Queue
            </span>
            <h3 className="text-xl font-black font-heading text-zinc-950 mt-2 flex items-center gap-2">
              <Fuel className="w-5 h-5 text-[#134E26]" />
              <span>Petrol Claims</span>
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Verify executive petrol bills, inspect GPay, PhonePe, UPI, Bank, or Cash payout details, track Date of Process, and maintain each executive’s next 15-day claim status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setOldExecId(profiles[0]?.executiveId || '');
              setOldUpiId(profiles[0]?.bankUpiDetails?.upiId || '');
              setOldPayMode(profiles[0]?.bankUpiDetails?.preferredPayoutMode || 'gpay');
              setShowAddOldClaim(true);
            }}
            className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer shrink-0 self-start md:self-center shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Log Historical Claim</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-zinc-50 border border-[#EAE6DF]">
            <span className="text-[10px] font-black uppercase text-zinc-500 block">
              {selectedExecFilter === 'ALL' ? 'Total Claims' : 'Executive Claims'}
            </span>
            <span className="text-xl font-black font-heading text-zinc-950 mt-1 block tabular-nums">
              {execScopedClaims.length}
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
            <span className="text-[10px] font-black uppercase text-amber-800 block">
              Pending Review
            </span>
            <span className="text-xl font-black font-heading text-amber-950 mt-1 block tabular-nums">
              {petrolTotals.pendingCount}
            </span>
            <span className="text-[10px] text-amber-700 font-bold tabular-nums">
              ₹{petrolTotals.pendingAmount.toLocaleString('en-IN')} awaiting approval
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-[#FDF6E7] border border-[#E6C26B]">
            <span className="text-[10px] font-black uppercase text-[#8C5B12] block">
              Approved (To Pay)
            </span>
            <span className="text-xl font-black font-heading text-[#0B261A] mt-1 block tabular-nums">
              ₹{petrolTotals.approvedReadyAmount.toLocaleString('en-IN')}
            </span>
            <span className="text-[10px] text-[#8C5B12] font-bold tabular-nums">
              {petrolTotals.approvedReadyCount} claim(s) payable later
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-[#EAF7EE] border border-[#C9E7D2]">
            <span className="text-[10px] font-black uppercase text-[#1A5D30] block">
              Paid Out
            </span>
            <span className="text-xl font-black font-heading text-[#102A18] mt-1 block tabular-nums">
              ₹{petrolTotals.paidAmount.toLocaleString('en-IN')}
            </span>
            <span className="text-[10px] text-[#1A5D30] font-bold tabular-nums">
              {petrolTotals.paidCount} paid claim(s)
            </span>
          </div>
        </div>

        {/* Next Claim Status & Independent Petrol Totals per Executive */}
        {profiles.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-zinc-500">
                Per-Executive Petrol Ledger &amp; Cycle (Click to Filter)
              </h4>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setSelectedExecFilter('ALL')}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                    selectedExecFilter === 'ALL'
                      ? 'bg-[#144D2E] text-white border-[#144D2E]'
                      : 'bg-white text-[#3C4B42] border-[#DFD4BE] hover:bg-[#FAF7EE]'
                  }`}
                >
                  All Executives ({petrolClaims.length})
                </button>
                {profiles.map((p) => (
                  <button
                    key={`pill-${p.executiveId}`}
                    type="button"
                    onClick={() =>
                      setSelectedExecFilter(
                        selectedExecFilter === p.executiveId ? 'ALL' : p.executiveId
                      )
                    }
                    className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                      selectedExecFilter === p.executiveId
                        ? 'bg-[#144D2E] text-white border-[#144D2E]'
                        : 'bg-white text-[#3C4B42] border-[#DFD4BE] hover:bg-[#FAF7EE]'
                    }`}
                  >
                    {p.executiveName} ({p.petrolClaims.length})
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {profiles.map((p) => {
                const isSelectedExec = selectedExecFilter === p.executiveId;
                const unpaidAppr = Number(p.pendingPayoutPetrolAmount || 0);
                return (
                  <div
                    key={p.executiveId}
                    onClick={() =>
                      setSelectedExecFilter(isSelectedExec ? 'ALL' : p.executiveId)
                    }
                    className={`p-4 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                      isSelectedExec
                        ? 'bg-[#EEF6F1] border-[#144D2E] ring-1 ring-[#144D2E]/25'
                        : 'bg-zinc-50/70 border-[#EAE6DF] hover:border-[#C4DFCF]'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-zinc-950">{p.executiveName}</span>
                        {p.petrolCycle.isReminderDue ? (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                            15-Day Bill Due
                          </span>
                        ) : (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200">
                            Next: {p.petrolCycle.effectiveNextDateDisplay}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-bold tabular-nums">
                        <span className="text-zinc-600">
                          Applied: ₹{Number(p.totalClaimedAmount || 0).toLocaleString('en-IN')}
                        </span>
                        <span className={unpaidAppr > 0 ? 'text-[#8C5B12]' : 'text-zinc-500'}>
                          Approved (To Pay): ₹{unpaidAppr.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[#144D2E]">
                          Paid: ₹{Number(p.totalPaidPetrolAmount || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-600 line-clamp-1">
                        {p.petrolCycle.nextClaimStatusText}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setNextStatusExec(p);
                        setNextDateInput(p.nextPetrolClaimDate || p.petrolCycle.effectiveNextDateIso);
                        setNextTextInput(p.nextPetrolClaimStatus || '');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200 text-[11px] font-black text-[#134E26] shrink-0 cursor-pointer"
                    >
                      Update Status
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-zinc-100">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search claims by executive, Claim ID, or UPI..."
              className="w-full pl-9 pr-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:border-[#82CAA0] focus:bg-white"
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(['all', 'pending', 'approved', 'paid', 'rejected'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setClaimFilter(f)}
                className={`px-3 py-2 rounded-xl text-[11px] font-black uppercase cursor-pointer border ${
                  claimFilter === f
                    ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                    : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Claims Queue */}
        {filteredClaims.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Fuel className="w-8 h-8 text-zinc-300 mx-auto" />
            <p className="text-sm font-black text-zinc-800">No Petrol Claims Found</p>
            <p className="text-xs text-zinc-500">
              Petrol bill submissions from delivery executives appear here for verification and payout.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Aligned Petrol Claims Queue Table */}
            <div className="hidden xl:block overflow-x-auto rounded-2xl border border-[#EAE6DF] bg-white">
              <table className="w-full border-collapse text-left table-auto min-w-[680px]">
                <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                  <tr>
                    <th className="py-3 px-4 w-[21%]">Claim &amp; Executive</th>
                    <th className="py-3 px-3 w-[25%]">Period &amp; Payout Account</th>
                    <th className="py-3 px-3 w-[22%] text-right">Bill / Claimed / Approved / Paid</th>
                    <th className="py-3 px-3 w-[16%]">Status &amp; Process Date</th>
                    <th className="py-3 px-4 w-[16%] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9D5] text-xs">
                  {filteredClaims.map((c) => {
                    const badge = CLAIM_STATUS_BADGE[c.status] || CLAIM_STATUS_BADGE.submitted;
                    return (
                      <tr key={c.id} className="align-top hover:bg-[#FBF7EE]/65 transition-colors">
                        <td className="py-3.5 px-4 space-y-1">
                          <div className="font-mono text-[10.5px] font-bold text-zinc-400">{c.id}</div>
                          <div className="text-sm font-black font-heading text-zinc-950">{c.executiveName}</div>
                          <div className="text-[11px] text-zinc-600 tabular-nums whitespace-nowrap">
                            Claimed: <strong>{formatIsoToDisplayDate(c.claimDate)}</strong>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 space-y-1">
                          {c.periodStart && c.periodEnd && (
                            <div className="text-[11px] font-semibold text-zinc-700 whitespace-nowrap tabular-nums">
                              {formatIsoToDisplayDate(c.periodStart)} – {formatIsoToDisplayDate(c.periodEnd)}
                            </div>
                          )}
                          <div className="text-[11px] font-bold text-zinc-800 break-all">
                            {formatPayoutMethodLabel(c.payoutMode)}:{' '}
                            <span className="font-mono text-[#134E26]">
                              {c.payoutMode === 'cash'
                                ? 'Cash Payout'
                                : isUpiAppMode(c.payoutMode)
                                ? c.upiId || 'Number / UPI on file'
                                : `${c.accountHolderName || ''} • ${c.accountNumber || ''} (${c.ifscCode || ''}) ${c.bankName || ''}`}
                            </span>
                          </div>
                          {c.billNote && <div className="text-[10.5px] text-zinc-500 italic">{c.billNote}</div>}
                          {c.adminRemarks && (
                            <div className="text-[10.5px] text-[#134E26] font-bold">Admin: {c.adminRemarks}</div>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-right tabular-nums space-y-0.5 whitespace-nowrap">
                          <div className="text-[11px] text-zinc-600">
                            Bill: <strong className="text-zinc-950">₹{Number(c.totalBillAmount || 0).toLocaleString('en-IN')}</strong>
                          </div>
                          <div className="text-[11px] text-amber-800">
                            Claimed: <strong>₹{Number(c.claimAmount || 0).toLocaleString('en-IN')}</strong>
                          </div>
                          <div className="text-xs font-bold text-[#1A5D30]">
                            Approved:{' '}
                            {c.approvedAmount !== undefined
                              ? `₹${Number(c.approvedAmount).toLocaleString('en-IN')}`
                              : 'Pending'}
                          </div>
                          {(c.status === 'paid' || c.paidAmount !== undefined) && (
                            <div className="text-xs font-black text-[#0B261A]">
                              Paid:{' '}
                              <span className="bg-[#DCF2E3] border border-[#82CAA0] px-1.5 py-0.5 rounded">
                                ₹{Number(c.paidAmount ?? c.approvedAmount ?? c.claimAmount ?? 0).toLocaleString('en-IN')}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3 space-y-1.5">
                          <span className={`inline-block text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border whitespace-nowrap ${badge.cls}`}>
                            {badge.label}
                          </span>
                          {(c.processedDate || c.paidAt) && (
                            <div className="text-[10.5px] font-bold text-[#134E26] whitespace-nowrap tabular-nums">
                              Processed: {formatIsoToDisplayDate(c.processedDate || c.paidAt?.slice(0, 10))}
                            </div>
                          )}
                          {c.paymentReference && (
                            <div className="text-[10px] font-mono text-zinc-600 truncate">Ref: {c.paymentReference}</div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                            {(c.status === 'approved' || (c.status === 'verified' && c.approvedAmount !== undefined)) && (
                              <button
                                type="button"
                                onClick={() => openClaimReviewModal(c, 'paid')}
                                className="px-2.5 py-1.5 rounded-lg bg-[#144D2E] hover:bg-[#0F3B22] text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                title="Settle strictly the Admin-approved amount"
                              >
                                <BadgeIndianRupee className="w-3 h-3 text-[#F7D774]" />
                                <span>Pay Approved ₹{Number(c.approvedAmount ?? c.claimAmount).toLocaleString('en-IN')}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openClaimReviewModal(c)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <FileCheck2 className="w-3 h-3" />
                              <span>Verify</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await adminPayrollRequest({
                                  action: 'delete_petrol_claim',
                                  claimId: c.id,
                                });
                                if (res.success) {
                                  onShowToast('Removed petrol claim record.');
                                  await onRefreshPayroll();
                                }
                              }}
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Delete claim record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile / Tablet Stacked Petrol Claims Cards */}
            <div className="xl:hidden space-y-3">
              {filteredClaims.map((c) => {
              const badge = CLAIM_STATUS_BADGE[c.status] || CLAIM_STATUS_BADGE.submitted;
              return (
                <div
                  key={c.id}
                  className="p-4 sm:p-5 rounded-2xl border border-[#EAE6DF] bg-white hover:bg-zinc-50/40 space-y-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-zinc-400">{c.id}</span>
                        <span className="text-base font-black font-heading text-zinc-950">
                          {c.executiveName}
                        </span>
                        <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-600 flex items-center gap-2 flex-wrap">
                        <span>Claim Date: <strong>{formatIsoToDisplayDate(c.claimDate)}</strong></span>
                        {c.periodStart && c.periodEnd && (
                          <>
                            <span>•</span>
                            <span>
                              Period: {formatIsoToDisplayDate(c.periodStart)} – {formatIsoToDisplayDate(c.periodEnd)}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-xs text-zinc-700 flex items-center gap-2 flex-wrap">
                        <span className="font-bold">
                          Via {formatPayoutMethodLabel(c.payoutMode)}:{' '}
                          <span className="font-mono text-[#134E26]">
                            {c.payoutMode === 'cash'
                              ? 'Cash Payout'
                              : isUpiAppMode(c.payoutMode)
                              ? c.upiId || 'Number / UPI on file'
                              : `${c.accountHolderName || ''} • ${c.accountNumber || ''} (${c.ifscCode || ''}) ${c.bankName || ''}`}
                          </span>
                        </span>
                        {(c.processedDate || c.paidAt) && (
                          <span className="text-[11px] font-black bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] px-2.5 py-0.5 rounded-full">
                            Date of Process: {formatIsoToDisplayDate(c.processedDate || c.paidAt?.slice(0, 10))}
                          </span>
                        )}
                      </div>
                      {c.billNote && (
                        <p className="text-[11px] text-zinc-600 italic">Note: {c.billNote}</p>
                      )}
                      {c.adminRemarks && (
                        <p className="text-[11px] text-[#134E26] font-bold">
                          Admin Remarks: {c.adminRemarks}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs shrink-0">
                      <div className="px-3 py-2 rounded-xl bg-zinc-50 border border-[#EAE6DF]">
                        <span className="text-[9.5px] font-black uppercase text-zinc-400 block">
                          Total Bill
                        </span>
                        <span className="font-black text-zinc-950">
                          ₹{Number(c.totalBillAmount || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200">
                        <span className="text-[9.5px] font-black uppercase text-amber-800 block">
                          Claimed
                        </span>
                        <span className="font-black text-amber-950">
                          ₹{Number(c.claimAmount || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-[#EAF7EE] border border-[#C9E7D2]">
                        <span className="text-[9.5px] font-black uppercase text-[#1A5D30] block">
                          Approved
                        </span>
                        <span className="font-black text-[#102A18]">
                          {c.approvedAmount !== undefined
                            ? `₹${Number(c.approvedAmount).toLocaleString('en-IN')}`
                            : 'Pending'}
                        </span>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0]">
                        <span className="text-[9.5px] font-black uppercase text-[#144D2E] block">
                          Paid Out
                        </span>
                        <span className="font-black text-[#0B261A]">
                          {c.status === 'paid' || c.paidAmount !== undefined
                            ? `₹${Number(c.paidAmount ?? c.approvedAmount ?? c.claimAmount ?? 0).toLocaleString('en-IN')}`
                            : 'Unpaid'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-zinc-100">
                    <div className="flex items-center gap-2 flex-wrap">
                      {(c.status === 'approved' || (c.status === 'verified' && c.approvedAmount !== undefined)) && (
                        <button
                          type="button"
                          onClick={() => openClaimReviewModal(c, 'paid')}
                          className="px-3.5 py-1.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                        >
                          <BadgeIndianRupee className="w-3.5 h-3.5 text-[#F7D774]" />
                          <span>Pay Approved ₹{Number(c.approvedAmount ?? c.claimAmount).toLocaleString('en-IN')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openClaimReviewModal(c)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        <span>Verify &amp; Process Claim</span>
                      </button>

                      {c.paymentReference && (
                        <span className="text-[11px] font-mono font-bold bg-zinc-100 text-zinc-700 px-2.5 py-1 rounded-lg">
                          Ref: {c.paymentReference}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        const res = await adminPayrollRequest({
                          action: 'delete_petrol_claim',
                          claimId: c.id,
                        });
                        if (res.success) {
                          onShowToast('Removed petrol claim record.');
                          await onRefreshPayroll();
                        }
                      }}
                      className="p-2 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Delete claim record"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
            </div>
          </>
        )}
      </div>

      {/* Verify / Process Claim Modal */}
      {reviewClaim && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-zinc-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-base font-black font-heading text-zinc-950">
                  Verify Petrol Claim: {reviewClaim.executiveName}
                </h3>
                <p className="text-xs text-zinc-500">
                  Total Bill: ₹{reviewClaim.totalBillAmount} • Claimed: ₹{reviewClaim.claimAmount} •{' '}
                  {reviewClaim.payoutMode.toUpperCase()}:{' '}
                  {reviewClaim.payoutMode === 'upi'
                    ? reviewClaim.upiId
                    : `${reviewClaim.accountNumber} (${reviewClaim.ifscCode})`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewClaim(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveClaimReview} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Verification Status
                  </label>
                  <select
                    value={claimStatus}
                    onChange={(e) => {
                      const next = e.target.value as PetrolClaimStatus;
                      setClaimStatus(next);
                      if (next === 'paid' && !claimPaidManualOverride) {
                        setClaimPaidAmt(claimApprovedAmt || String(reviewClaim.approvedAmount ?? reviewClaim.claimAmount));
                      }
                    }}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-black"
                  >
                    <option value="submitted">Submitted</option>
                    <option value="verified">Verified</option>
                    <option value="approved">Approved (Pending Payout)</option>
                    <option value="paid">Paid (Settled)</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Approved Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={claimApprovedAmt}
                    onChange={(e) => {
                      const nextAppr = e.target.value;
                      setClaimApprovedAmt(nextAppr);
                      if (!claimPaidManualOverride) {
                        setClaimPaidAmt(nextAppr);
                      }
                    }}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Paid Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    disabled={claimStatus !== 'paid'}
                    value={claimStatus === 'paid' ? claimPaidAmt : ''}
                    placeholder={claimStatus === 'paid' ? claimApprovedAmt : 'Paid later'}
                    onChange={(e) => {
                      setClaimPaidManualOverride(true);
                      setClaimPaidAmt(e.target.value);
                    }}
                    className="w-full px-3 py-2 bg-[#EAF7EE]/70 border border-[#82CAA0] rounded-xl text-xs font-black text-[#144D2E] disabled:opacity-50"
                  />
                </div>
              </div>
              {claimApprovedAmt !== '' && Number(claimApprovedAmt) < Number(reviewClaim.claimAmount || 0) && (
                <p className="text-[11px] font-bold text-[#8C5B12] bg-[#FDF6E7] border border-[#E6C26B] rounded-xl px-3 py-1.5">
                  Applied ₹{Number(reviewClaim.claimAmount).toLocaleString('en-IN')} → Approved ₹{Number(claimApprovedAmt).toLocaleString('en-IN')}. Only the approved ₹{Number(claimApprovedAmt).toLocaleString('en-IN')} will be payable for {reviewClaim.executiveName}.
                </p>
              )}
              {claimStatus === 'paid' &&
                claimPaidAmt !== '' &&
                claimApprovedAmt !== '' &&
                Number(claimPaidAmt) !== Number(claimApprovedAmt) && (
                  <p className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
                    Note: Approved (₹{Number(claimApprovedAmt).toLocaleString('en-IN')}) and Paid Out (₹{Number(claimPaidAmt).toLocaleString('en-IN')}) differ and both will be recorded separately.
                  </p>
                )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Payment App / Mode
                  </label>
                  <select
                    value={claimPayMode}
                    onChange={(e) => setClaimPayMode(e.target.value as PayoutMethod)}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                  >
                    <option value="gpay">GPay (Google Pay)</option>
                    <option value="phonepe">PhonePe</option>
                    <option value="upi">Other UPI / Paytm</option>
                    <option value="bank">Bank Transfer</option>
                    <option value="cash">Cash</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Date of Process
                  </label>
                  <input
                    type="date"
                    value={claimProcessedDate}
                    onChange={(e) => setClaimProcessedDate(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  GPay / PhonePe / UTR / Payment Reference
                </label>
                <input
                  type="text"
                  value={claimPayRef}
                  onChange={(e) => setClaimPayRef(e.target.value)}
                  placeholder="Enter UPI UTR / Transaction ID once paid"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Admin Remarks (Visible to Executive)
                </label>
                <input
                  type="text"
                  value={claimAdminRemarks}
                  onChange={(e) => setClaimAdminRemarks(e.target.value)}
                  placeholder="e.g. Bill verified and ₹650 sent via UPI"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold"
                />
              </div>

              <div className="p-3 rounded-2xl bg-[#EAF7EE] border border-[#C9E7D2] space-y-2.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#134E26] block">
                  Share Next Claim Status With Executive
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-700 mb-1">
                      Next Claim Date
                    </label>
                    <input
                      type="date"
                      value={claimNextDate}
                      onChange={(e) => setClaimNextDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#C9E7D2] rounded-xl text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-700 mb-1">
                      Next Claim Status Message
                    </label>
                    <input
                      type="text"
                      value={claimNextStatus}
                      onChange={(e) => setClaimNextStatus(e.target.value)}
                      placeholder="e.g. Next 15-day petrol claim opens on 04 Jan"
                      className="w-full px-3 py-2 bg-white border border-[#C9E7D2] rounded-xl text-xs font-semibold"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewClaim(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingClaim}
                  className="px-4 py-2 rounded-xl text-xs font-black bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] cursor-pointer disabled:opacity-50"
                >
                  {savingClaim ? 'Saving...' : 'Update Claim Status'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Next Claim Status Quick Update Modal */}
      {nextStatusExec && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-zinc-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="text-base font-black font-heading text-zinc-950">
                Next Petrol Claim Status: {nextStatusExec.executiveName}
              </h3>
              <button
                type="button"
                onClick={() => setNextStatusExec(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNextStatusOnly} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Next 15-Day Claim Date
                </label>
                <input
                  type="date"
                  value={nextDateInput}
                  onChange={(e) => setNextDateInput(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Shared Next Claim Status Note
                </label>
                <textarea
                  rows={3}
                  value={nextTextInput}
                  onChange={(e) => setNextTextInput(e.target.value)}
                  placeholder="Share next claim date, instructions, or status note for this executive..."
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNextStatusExec(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNextStatus}
                  className="px-4 py-2 rounded-xl text-xs font-black bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] cursor-pointer disabled:opacity-50"
                >
                  {savingNextStatus ? 'Saving...' : 'Share With Executive'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Old / Processed Petrol Claim Modal */}
      {showAddOldClaim && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-zinc-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-base font-black font-heading text-zinc-950">
                  Record Old Processed Petrol Claim
                </h3>
                <p className="text-xs text-zinc-500">
                  Log November 2026 or earlier petrol bills with their exact Date of Process and GPay/PhonePe/Cash details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddOldClaim(false)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateOldClaim} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Delivery Executive *
                </label>
                <select
                  required
                  value={oldExecId}
                  onChange={(e) => {
                    setOldExecId(e.target.value);
                    const found = profiles.find((p) => p.executiveId === e.target.value);
                    if (found) {
                      setOldUpiId(found.bankUpiDetails?.upiId || '');
                      setOldPayMode(found.bankUpiDetails?.preferredPayoutMode || 'gpay');
                    }
                  }}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-black"
                >
                  <option value="">Select Executive...</option>
                  {profiles.map((p) => (
                    <option key={p.executiveId} value={p.executiveId}>
                      {p.executiveName} (+91 {p.executiveMobile})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Original Claim / Bill Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={oldClaimDate}
                    onChange={(e) => setOldClaimDate(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Date of Process (Paid Date) *
                  </label>
                  <input
                    type="date"
                    required
                    value={oldProcessedDate}
                    onChange={(e) => setOldProcessedDate(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Total Bill (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={oldTotalBill}
                    onChange={(e) => setOldTotalBill(e.target.value)}
                    placeholder="e.g. 900"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-black"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Claimed (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={oldClaimAmt}
                    onChange={(e) => setOldClaimAmt(e.target.value)}
                    placeholder="e.g. 750"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-black"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Approved (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={oldApprovedAmt}
                    onChange={(e) => setOldApprovedAmt(e.target.value)}
                    placeholder={oldClaimAmt || 'Same'}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Paid Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    disabled={oldStatus !== 'paid'}
                    value={oldStatus === 'paid' ? oldPaidAmt : ''}
                    onChange={(e) => setOldPaidAmt(e.target.value)}
                    placeholder={oldApprovedAmt || oldClaimAmt || 'Paid'}
                    className="w-full px-3 py-2 bg-[#EAF7EE]/70 border border-[#82CAA0] rounded-xl text-xs font-black text-[#144D2E] disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Paid Via (GPay / PhonePe / Other)
                  </label>
                  <select
                    value={oldPayMode}
                    onChange={(e) => setOldPayMode(e.target.value as PayoutMethod)}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                  >
                    <option value="gpay">GPay (Google Pay)</option>
                    <option value="phonepe">PhonePe</option>
                    <option value="upi">Other UPI / Paytm</option>
                    <option value="bank">Bank Transfer</option>
                    <option value="cash">Cash</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Claim Status
                  </label>
                  <select
                    value={oldStatus}
                    onChange={(e) => setOldStatus(e.target.value as PetrolClaimStatus)}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-black"
                  >
                    <option value="paid">Paid / Processed</option>
                    <option value="approved">Approved</option>
                    <option value="verified">Verified</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    UPI ID / GPay / PhonePe Number
                  </label>
                  <input
                    type="text"
                    value={oldUpiId}
                    onChange={(e) => setOldUpiId(e.target.value)}
                    placeholder="UPI ID or mobile number"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    UTR / Transaction Reference
                  </label>
                  <input
                    type="text"
                    value={oldPayRef}
                    onChange={(e) => setOldPayRef(e.target.value)}
                    placeholder="GPay / PhonePe Txn ID"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Remarks / Period Note
                </label>
                <input
                  type="text"
                  value={oldNote}
                  onChange={(e) => setOldNote(e.target.value)}
                  placeholder="e.g. Nov 2026 old claim settled via GPay"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddOldClaim(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOldClaim}
                  className="px-4 py-2 rounded-xl text-xs font-black bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] cursor-pointer disabled:opacity-50"
                >
                  {savingOldClaim ? 'Saving...' : 'Save Processed Claim'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
