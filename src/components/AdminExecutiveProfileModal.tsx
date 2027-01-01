'use client';

import React, { useState, useEffect } from 'react';
import {
  User,
  Landmark,
  Wallet,
  Fuel,
  X,
  CheckCircle2,
  Calendar,
  FileText,
} from 'lucide-react';
import {
  AdminExecPayrollProfileView,
  adminPayrollRequest,
} from './AdminExecutivePayrollSection';
import {
  formatIsoToDisplayDate,
  formatPayoutMethodLabel,
  buildExecutiveMonthlyPayslipData,
  PayoutMethod,
  SalaryMonthStatus,
} from '@/utils/executivePayrollUtils';
import { ExecutivePayslipModal } from './ExecutivePayslipModal';

interface AdminExecutiveProfileModalProps {
  profile: AdminExecPayrollProfileView | null;
  initialTab?: 'personal' | 'bank' | 'salary' | 'petrol';
  onClose: () => void;
  onRefreshPayroll: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

export const AdminExecutiveProfileModal: React.FC<AdminExecutiveProfileModalProps> = ({
  profile,
  initialTab = 'personal',
  onClose,
  onRefreshPayroll,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<'personal' | 'bank' | 'salary' | 'petrol'>(initialTab);
  const [saving, setSaving] = useState(false);

  // Personal fields
  const [address, setAddress] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [drivingLicenseNo, setDrivingLicenseNo] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [aadhaarLast4, setAadhaarLast4] = useState('');

  // Bank & UPI fields
  const [preferredPayoutMode, setPreferredPayoutMode] = useState<PayoutMethod>('gpay');
  const [upiId, setUpiId] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');

  // Salary & Petrol fields
  const [baseSalary, setBaseSalary] = useState('0');
  const [nextClaimDate, setNextClaimDate] = useState('');
  const [nextClaimStatus, setNextClaimStatus] = useState('');
  const [previewPayslipMonthKey, setPreviewPayslipMonthKey] = useState<string | null>(null);
  const [expandedMonthKey, setExpandedMonthKey] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setActiveTab(initialTab);
    setAddress(profile.personalDetails?.address || '');
    setJoiningDate(profile.personalDetails?.joiningDate || '');
    setDateOfBirth(profile.personalDetails?.dateOfBirth || '');
    setEmergencyContactName(profile.personalDetails?.emergencyContactName || '');
    setEmergencyContactPhone(profile.personalDetails?.emergencyContactPhone || '');
    setVehicleNumber(profile.personalDetails?.vehicleNumber || '');
    setDrivingLicenseNo(profile.personalDetails?.drivingLicenseNo || '');
    setBloodGroup(profile.personalDetails?.bloodGroup || '');
    setAadhaarLast4(profile.personalDetails?.aadhaarLast4 || '');

    setPreferredPayoutMode(profile.bankUpiDetails?.preferredPayoutMode || 'gpay');
    setUpiId(profile.bankUpiDetails?.upiId || '');
    setAccountHolderName(profile.bankUpiDetails?.accountHolderName || profile.executiveName);
    setBankName(profile.bankUpiDetails?.bankName || '');
    setAccountNumber(profile.bankUpiDetails?.accountNumber || '');
    setIfscCode(profile.bankUpiDetails?.ifscCode || '');

    setBaseSalary(String(profile.baseSalary || 0));
    setNextClaimDate(profile.nextPetrolClaimDate || profile.petrolCycle?.effectiveNextDateIso || '');
    setNextClaimStatus(profile.nextPetrolClaimStatus || '');
  }, [profile, initialTab]);

  if (!profile) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const data = await adminPayrollRequest({
        action: 'save_profile',
        executiveId: profile.executiveId,
        baseSalary: Number(baseSalary || 0),
        personalDetails: {
          address,
          joiningDate,
          dateOfBirth,
          emergencyContactName,
          emergencyContactPhone,
          vehicleNumber,
          drivingLicenseNo,
          bloodGroup,
          aadhaarLast4,
        },
        bankUpiDetails: {
          preferredPayoutMode,
          upiId,
          accountHolderName,
          bankName,
          accountNumber,
          ifscCode,
        },
        nextPetrolClaimDate: nextClaimDate,
        nextPetrolClaimStatus: nextClaimStatus,
      });

      if (data.success) {
        onShowToast(data.message);
        await onRefreshPayroll();
        onClose();
      } else {
        onShowToast(data.error || 'Could not save executive profile');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMonthStatus = async (
    monthKey: string,
    currentStatus: SalaryMonthStatus,
    suggestedNet?: number
  ) => {
    const nextStatus: SalaryMonthStatus =
      currentStatus === 'not_processed'
        ? 'approved'
        : currentStatus === 'approved'
        ? 'processed'
        : 'not_processed';
    const data = await adminPayrollRequest({
      action: 'update_salary_month',
      executiveId: profile.executiveId,
      monthKey,
      status: nextStatus,
      baseSalaryAmount: Number(baseSalary || profile.baseSalary || 0),
      netSalaryAmount: nextStatus !== 'not_processed' ? suggestedNet : undefined,
    });
    if (data.success) {
      onShowToast(data.message);
      await onRefreshPayroll();
    } else {
      onShowToast(data.error || 'Could not update salary month');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full border border-zinc-200 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-left">
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-zinc-100 flex items-center justify-between gap-3 bg-[#FAF9F6]">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider bg-[#EAF7EE] text-[#134E26] px-2.5 py-0.5 rounded-full border border-[#C9E7D2]">
              Executive Dossier
            </span>
            <h3 className="text-lg font-black font-heading text-zinc-950 mt-1">
              {profile.executiveName}
            </h3>
            <p className="text-xs font-mono text-zinc-500">+91 {profile.executiveMobile}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white border border-zinc-200 hover:bg-zinc-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="grid grid-cols-4 gap-1.5 px-5 pt-4 pb-2 border-b border-zinc-100 bg-white">
          {[
            { id: 'personal', label: 'Personal', icon: <User className="w-3.5 h-3.5" /> },
            { id: 'bank', label: 'Account UPI', icon: <Landmark className="w-3.5 h-3.5" /> },
            { id: 'salary', label: 'Salary Plan', icon: <Wallet className="w-3.5 h-3.5" /> },
            { id: 'petrol', label: 'Petrol Claims', icon: <Fuel className="w-3.5 h-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as any)}
              className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                activeTab === t.id
                  ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] shadow-xs'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              {t.icon}
              <span className="truncate">{t.label}</span>
            </button>
          ))}
        </div>

        <form onSubmit={handleSaveProfile} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {activeTab === 'personal' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Joining Date
                  </label>
                  <input
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Residential Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Full home address"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Emergency Contact Name
                  </label>
                  <input
                    type="text"
                    value={emergencyContactName}
                    onChange={(e) => setEmergencyContactName(e.target.value)}
                    placeholder="Family contact name"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Emergency Contact Mobile
                  </label>
                  <input
                    type="tel"
                    value={emergencyContactPhone}
                    onChange={(e) => setEmergencyContactPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Vehicle Number
                  </label>
                  <input
                    type="text"
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                    placeholder="TN 38 XX 1234"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold uppercase"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Driving License No
                  </label>
                  <input
                    type="text"
                    value={drivingLicenseNo}
                    onChange={(e) => setDrivingLicenseNo(e.target.value.toUpperCase())}
                    placeholder="TN38 2020..."
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold uppercase"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                      Blood Group
                    </label>
                    <input
                      type="text"
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value.toUpperCase())}
                      placeholder="O+"
                      className="w-full px-2.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                      Aadhaar Last 4
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={aadhaarLast4}
                      onChange={(e) => setAadhaarLast4(e.target.value.replace(/\D/g, ''))}
                      placeholder="1234"
                      className="w-full px-2.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono font-bold"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'bank' && (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Preferred Payout Method
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {(['gpay', 'phonepe', 'upi', 'bank', 'cash'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPreferredPayoutMode(m)}
                      className={`py-2 px-2 rounded-xl text-[11px] font-black border cursor-pointer ${
                        preferredPayoutMode === m
                          ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                          : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                      }`}
                    >
                      {formatPayoutMethodLabel(m)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  UPI ID
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="e.g. executive@okaxis or 9876543210@ybl"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Account Holder Name
                  </label>
                  <input
                    type="text"
                    value={accountHolderName}
                    onChange={(e) => setAccountHolderName(e.target.value)}
                    placeholder="Name on bank passbook"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. State Bank of India"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    Bank Account Number
                  </label>
                  <input
                    type="text"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value.replace(/\s+/g, ''))}
                    placeholder="Enter account number"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                    IFSC Code
                  </label>
                  <input
                    type="text"
                    value={ifscCode}
                    onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                    placeholder="e.g. SBIN0001234"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono font-bold uppercase"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'salary' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#EAF7EE] border border-[#C9E7D2] space-y-2">
                <label className="block text-[11px] font-black uppercase text-[#102A18]">
                  Monthly Base Salary (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={baseSalary}
                  onChange={(e) => setBaseSalary(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#C9E7D2] rounded-xl text-sm font-black text-zinc-950"
                />
                <p className="text-[11px] text-[#134E26] font-medium">
                  Month-end Salary Day automatically aligns to the 30th or 31st based on each calendar month (28th/29th in February).
                </p>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500 block">
                  Month-End Salary Status Schedule
                </span>
                <div className="overflow-x-auto rounded-xl border border-[#EAE6DF] bg-white">
                  <table className="w-full border-collapse text-left table-auto text-xs min-w-[680px]">
                    <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                      <tr>
                        <th className="py-2.5 px-3 w-[30%]">Month &amp; Salary Day</th>
                        <th className="py-2.5 px-3 w-[20%] text-right">Net Pay</th>
                        <th className="py-2.5 px-3 w-[22%]">Settlement</th>
                        <th className="py-2.5 px-3 w-[28%] text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2E9D5]">
                      {profile.salarySchedule.map((row) => {
                        const isProc = row.status === 'processed';
                        const isAppr = row.status === 'approved';
                        const isExpanded = expandedMonthKey === row.monthKey;
                        return (
                          <React.Fragment key={row.monthKey}>
                          <tr
                            onClick={() =>
                              setExpandedMonthKey(isExpanded ? null : row.monthKey)
                            }
                            className={`align-top hover:bg-[#FBF7EE]/65 cursor-pointer ${
                              isExpanded ? 'bg-[#EFF7F1]/50' : ''
                            }`}
                          >
                            <td className="py-2.5 px-3">
                              <div className="font-black text-zinc-950 flex items-center gap-1.5">
                                <span>{row.monthLabel}</span>
                                <span className="text-[9.5px] font-bold text-[#144D2E] underline">
                                  {isExpanded ? 'Hide' : 'Details'}
                                </span>
                              </div>
                              <div className="text-[10px] font-bold text-zinc-500 flex items-center gap-1 whitespace-nowrap tabular-nums">
                                <Calendar className="w-3 h-3 shrink-0" />
                                <span>{row.salaryDayDisplay}</span>
                              </div>
                              {row.breakdown && (
                                <div className="text-[10px] font-bold text-[#134E26] mt-0.5">
                                  {row.breakdown.summaryText}
                                  {row.breakdown.pendingRegularisationDays > 0 && (
                                    <span className="text-amber-800 ml-1">
                                      • {row.breakdown.pendingRegularisationDays} reg. pending
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-black text-zinc-950 whitespace-nowrap tabular-nums">
                              ₹{row.netSalaryAmount.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3 text-[10.5px] text-zinc-600">
                              {isProc ? (
                                <span className="text-emerald-800 font-bold">
                                  {row.processedAt ? formatIsoToDisplayDate(row.processedAt) : 'Processed'} • {formatPayoutMethodLabel(row.payoutMethod)}
                                </span>
                              ) : isAppr ? (
                                <span className="text-amber-800 font-bold">
                                  Approved • Credit in 24h
                                </span>
                              ) : (
                                <span className="text-zinc-400">Pending</span>
                              )}
                              {row.paymentReference && (
                                <div className="font-mono text-[10px] text-zinc-500 truncate">Ref: {row.paymentReference}</div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setPreviewPayslipMonthKey(row.monthKey)}
                                  className="px-2 py-1 rounded-lg text-[10.5px] font-black cursor-pointer border bg-white hover:bg-[#FAF8F2] text-[#0B261A] border-[#D8C79D] inline-flex items-center gap-1 whitespace-nowrap"
                                  title={`View/Download ${row.monthLabel} Payslip`}
                                >
                                  <FileText className="w-3 h-3" />
                                  <span>Payslip</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleMonthStatus(
                                      row.monthKey,
                                      row.status,
                                      row.breakdown?.suggestedPayableSalary ?? row.netSalaryAmount
                                    )
                                  }
                                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black cursor-pointer border whitespace-nowrap ${
                                    isProc
                                      ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                      : isAppr
                                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                                      : 'bg-amber-50 text-amber-900 border-amber-200'
                                  }`}
                                >
                                  {isProc ? 'Processed ✓' : isAppr ? 'Approved (24h)' : 'Pending'}
                                </button>
                              </div>
                            </td>
                          </tr>
                          {isExpanded && row.breakdown && (
                            <tr className="bg-[#FAF8F2]/80">
                              <td colSpan={4} className="p-3">
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                                  <div className="p-2 rounded-lg bg-white border border-[#E4D9C5]">
                                    <span className="text-[9.5px] uppercase font-bold text-zinc-500 block">Attendance</span>
                                    <strong>
                                      {row.breakdown.presentDays}P • {row.breakdown.halfDays}H • {row.breakdown.absentDays}A
                                      {(row.breakdown.holidayDays || 0) > 0 ? ` (+${row.breakdown.holidayDays} Hol)` : ''}
                                    </strong>
                                  </div>
                                  <div className="p-2 rounded-lg bg-white border border-[#E4D9C5]">
                                    <span className="text-[9.5px] uppercase font-bold text-zinc-500 block">Payable Days</span>
                                    <strong>{row.breakdown.checkInWorkedDays}/{row.breakdown.daysInMonth} days</strong>
                                  </div>
                                  <div className="p-2 rounded-lg bg-white border border-[#E4D9C5]">
                                    <span className="text-[9.5px] uppercase font-bold text-zinc-500 block">Daily Rate</span>
                                    <strong>₹{Math.round(row.breakdown.perDayRate)}/day</strong>
                                  </div>
                                  <div className="p-2 rounded-lg bg-white border border-[#E4D9C5]">
                                    <span className="text-[9.5px] uppercase font-bold text-zinc-500 block">Earned / Suggested</span>
                                    <strong className="text-[#144D2E]">
                                      ₹{row.breakdown.suggestedPayableSalary.toLocaleString('en-IN')}
                                    </strong>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'petrol' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#EAF7EE] border border-[#C9E7D2] space-y-2.5">
                <span className="text-[11px] font-black uppercase text-[#102A18] block">
                  Next Claim Status Shared With Executive
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-700 mb-1">
                      Next 15-Day Claim Date
                    </label>
                    <input
                      type="date"
                      value={nextClaimDate}
                      onChange={(e) => setNextClaimDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#C9E7D2] rounded-xl text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-700 mb-1">
                      Status Message
                    </label>
                    <input
                      type="text"
                      value={nextClaimStatus}
                      onChange={(e) => setNextClaimStatus(e.target.value)}
                      placeholder="Shared next claim note..."
                      className="w-full px-3 py-2 bg-white border border-[#C9E7D2] rounded-xl text-xs font-semibold"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500 block">
                  Submitted Petrol Claims ({profile.petrolClaims.length})
                </span>
                {profile.petrolClaims.length === 0 ? (
                  <p className="text-xs text-zinc-500 italic py-4 text-center">
                    No petrol bills claimed by {profile.executiveName} yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-[#EAE6DF] bg-white">
                    <table className="w-full border-collapse text-left table-auto text-xs min-w-[680px]">
                      <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                        <tr>
                          <th className="py-2.5 px-3 w-[24%]">Claim Date</th>
                          <th className="py-2.5 px-3 w-[26%] text-right">Bill / Claimed</th>
                          <th className="py-2.5 px-3 w-[32%]">Payout &amp; Remarks</th>
                          <th className="py-2.5 px-3 w-[18%] text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2E9D5] tabular-nums">
                        {profile.petrolClaims.map((c) => (
                          <tr key={c.id} className="align-top hover:bg-[#FBF7EE]/65">
                            <td className="py-2.5 px-3 font-black text-zinc-950 whitespace-nowrap">
                              {formatIsoToDisplayDate(c.claimDate)}
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="font-bold text-zinc-950">Claim ₹{c.claimAmount}</div>
                              <div className="text-[10px] text-zinc-500">Bill ₹{c.totalBillAmount}</div>
                              {c.approvedAmount !== undefined && (
                                <div className="text-[10px] font-bold text-[#1A5D30]">
                                  Approved ₹{c.approvedAmount}
                                </div>
                              )}
                              {c.status === 'paid' && (
                                <div className="text-[10px] font-black text-[#0B261A]">
                                  Paid ₹{c.paidAmount ?? c.approvedAmount ?? c.claimAmount}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-zinc-600 break-all">
                              <div>
                                {c.payoutMode.toUpperCase()}: {c.payoutMode === 'upi' ? c.upiId : `${c.accountNumber} (${c.ifscCode})`}
                              </div>
                              {c.adminRemarks && <div className="text-[10px] italic text-zinc-500">{c.adminRemarks}</div>}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <span className="inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-zinc-50 border border-zinc-200 text-zinc-800 whitespace-nowrap">
                                {c.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Footer Save Button */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl text-xs font-black bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Executive Profile'}</span>
            </button>
          </div>
        </form>
      </div>

      {previewPayslipMonthKey && (() => {
        const row =
          profile.salarySchedule.find((s) => s.monthKey === previewPayslipMonthKey) ||
          profile.selectedMonthSalary;
        if (!row) return null;
        const payslip = buildExecutiveMonthlyPayslipData({
          executiveId: profile.executiveId,
          executiveName: profile.executiveName,
          executiveMobile: profile.executiveMobile,
          areas: profile.areas,
          personalDetails: profile.personalDetails,
          bankUpiDetails: profile.bankUpiDetails,
          salaryMonth: row,
          petrolClaims: profile.petrolClaims,
        });
        return (
          <ExecutivePayslipModal
            payslip={payslip}
            allowLockedPreview={true}
            onClose={() => setPreviewPayslipMonthKey(null)}
            onShowToast={onShowToast}
          />
        );
      })()}
    </div>
  );
};
