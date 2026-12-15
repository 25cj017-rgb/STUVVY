'use client';

import React, { useEffect, useState } from 'react';
import {
  Building2,
  Plus,
  FileText,
  Download,
  Users,
  Printer,
  X,
  CheckCircle2,
} from 'lucide-react';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import type { CorporateGroupRecord } from '@/lib/corporatePortalStorage';

export const AdminCorporateManager: React.FC<{ adminCode?: string }> = ({
  adminCode = '8825',
}) => {
  const [groups, setGroups] = useState<CorporateGroupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedInvoiceGroup, setSelectedInvoiceGroup] = useState<CorporateGroupRecord | null>(null);
  const [showAddGroup, setShowAddGroup] = useState(false);

  // Add group form
  const [companyName, setCompanyName] = useState('');
  const [gstin, setGstin] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [pricePerEmployee, setPricePerEmployee] = useState('2299');
  const [seatCount, setSeatCount] = useState('5');
  const [saving, setSaving] = useState(false);

  // Add employee inline
  const [empTargetGroupId, setEmpTargetGroupId] = useState<string | null>(null);
  const [empName, setEmpName] = useState('');
  const [empMobile, setEmpMobile] = useState('');

  const loadGroups = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/corporate?adminCode=${encodeURIComponent(adminCode)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (data?.success && Array.isArray(data.groups)) {
        setGroups(data.groups);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGroups();
  }, []);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/corporate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_group',
          adminCode,
          companyName,
          gstin,
          contactName,
          contactPhone,
          contactEmail,
          pricePerEmployee: Number(pricePerEmployee || 2299),
          seatCount: Number(seatCount || 5),
        }),
      });
      const data = await res.json();
      if (data?.success && data.groups) {
        setGroups(data.groups);
        setShowAddGroup(false);
        setCompanyName('');
        setGstin('');
        setContactName('');
        setContactPhone('');
        setContactEmail('');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empTargetGroupId || !empName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/corporate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_employee',
          adminCode,
          groupId: empTargetGroupId,
          name: empName.trim(),
          mobile: empMobile.trim(),
        }),
      });
      const data = await res.json();
      if (data?.success && data.groups) {
        setGroups(data.groups);
        setEmpTargetGroupId(null);
        setEmpName('');
        setEmpMobile('');
      }
    } finally {
      setSaving(false);
    }
  };

  const exportUsageReportCsv = (group: CorporateGroupRecord) => {
    const lines = [
      ['Company', 'Cycle Start', 'Cycle End', 'Employee Name', 'Mobile', 'Plan', 'Active Days', 'Paused Days', 'Status'].join(','),
      ...group.employees.map((emp) =>
        [
          `"${group.companyName}"`,
          `"${group.billingCycleStartDisplay}"`,
          `"${group.billingCycleEndDisplay}"`,
          `"${emp.name}"`,
          `"+91 ${emp.mobile}"`,
          `"${emp.mealPlan}"`,
          String(emp.activeDaysThisMonth),
          String(emp.pausedDaysThisMonth),
          emp.status.toUpperCase(),
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stuvvy_corporate_usage_${group.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 text-left">
      <div className="bg-white border border-[#E2DDD2] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#155E34]">
            <Building2 className="w-4 h-4" />
            <span>Corporate &amp; Bulk Accounts Manager</span>
          </div>
          <h2 className="text-xl font-extrabold text-[#183B2B]">
            Company Plans, Employee Groups &amp; GST Billing
          </h2>
          <p className="text-xs text-[#525B55]">
            Manage corporate bulk accounts, track employee usage days, export monthly CSV summaries, and print itemized GST tax invoices (PDF).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddGroup((v) => !v)}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#183B2B] hover:bg-[#1F4E39] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Corporate Group</span>
        </button>
      </div>

      {showAddGroup && (
        <form
          onSubmit={handleCreateGroup}
          className="bg-white border border-[#E2DDD2] rounded-2xl p-6 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#183B2B]">Create Company Subscription Group</h3>
            <button type="button" onClick={() => setShowAddGroup(false)} className="text-[#525B55] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input
              type="text"
              required
              placeholder="Company Name *"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border border-[#E2DDD2] bg-[#F7F5F0]"
            />
            <input
              type="text"
              placeholder="Company GSTIN (Optional)"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border border-[#E2DDD2] bg-[#F7F5F0]"
            />
            <input
              type="text"
              required
              placeholder="Contact Person *"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border border-[#E2DDD2] bg-[#F7F5F0]"
            />
            <input
              type="tel"
              placeholder="Contact Phone"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border border-[#E2DDD2] bg-[#F7F5F0]"
            />
            <input
              type="email"
              placeholder="Billing Email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border border-[#E2DDD2] bg-[#F7F5F0]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Rate/Seat (Rs.)"
                value={pricePerEmployee}
                onChange={(e) => setPricePerEmployee(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl border border-[#E2DDD2] bg-[#F7F5F0]"
              />
              <input
                type="number"
                placeholder="Seats"
                value={seatCount}
                onChange={(e) => setSeatCount(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl border border-[#E2DDD2] bg-[#F7F5F0]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-[#155E34] text-white text-xs font-bold cursor-pointer"
          >
            {saving ? 'Saving...' : 'Create Corporate Account'}
          </button>
        </form>
      )}

      {loading ? (
        <div className="bg-white border border-[#E2DDD2] rounded-2xl p-8 text-center text-xs font-bold text-[#525B55]">
          Loading corporate accounts...
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((grp) => {
            const seatTotal = grp.employees.length * grp.pricePerEmployee;
            return (
              <div
                key={grp.id}
                className="bg-white border border-[#E2DDD2] rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#EFECE4] pb-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-extrabold text-[#183B2B]">{grp.companyName}</h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[#155E34] text-[10px] font-extrabold uppercase">
                        {grp.employees.length} Employees
                      </span>
                    </div>
                    <div className="text-xs text-[#525B55]">
                      {grp.planTier} • Rate: <strong>Rs. {grp.pricePerEmployee}/seat</strong> • Cycle:{' '}
                      <strong>
                        {grp.billingCycleStartDisplay} → {grp.billingCycleEndDisplay}
                      </strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEmpTargetGroupId(empTargetGroupId === grp.id ? null : grp.id)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-xs font-bold text-[#183B2B] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Add Employee</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportUsageReportCsv(grp)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-xs font-bold text-[#183B2B] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Usage Report (CSV)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedInvoiceGroup(grp)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#183B2B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#C69A45]" />
                      <span>GST Invoice (PDF)</span>
                    </button>
                  </div>
                </div>

                {empTargetGroupId === grp.id && (
                  <form onSubmit={handleAddEmployee} className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] flex flex-wrap gap-2 items-center">
                    <input
                      type="text"
                      required
                      placeholder="Employee Name"
                      value={empName}
                      onChange={(e) => setEmpName(e.target.value)}
                      className="min-h-[38px] px-3 rounded-lg border border-[#E2DDD2] bg-white text-xs flex-1 min-w-[160px]"
                    />
                    <input
                      type="tel"
                      placeholder="10-digit Mobile"
                      value={empMobile}
                      onChange={(e) => setEmpMobile(e.target.value)}
                      className="min-h-[38px] px-3 rounded-lg border border-[#E2DDD2] bg-white text-xs w-40"
                    />
                    <button
                      type="submit"
                      disabled={saving}
                      className="min-h-[38px] px-4 rounded-lg bg-[#155E34] text-white text-xs font-bold cursor-pointer"
                    >
                      Save Seat
                    </button>
                  </form>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#EFECE4] text-[10px] font-extrabold uppercase text-[#525B55]">
                        <th className="py-2 pr-3">Employee</th>
                        <th className="py-2 pr-3">Phone</th>
                        <th className="py-2 pr-3">Active Service Days</th>
                        <th className="py-2 pr-3">Paused Days</th>
                        <th className="py-2">Billing Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F7F5F0]">
                      {grp.employees.map((emp) => (
                        <tr key={emp.id}>
                          <td className="py-2 pr-3 font-bold text-[#1A1F1C]">{emp.name}</td>
                          <td className="py-2 pr-3 font-mono text-[#525B55]">+91 {emp.mobile}</td>
                          <td className="py-2 pr-3 font-semibold text-[#155E34]">{emp.activeDaysThisMonth} days</td>
                          <td className="py-2 pr-3 font-semibold text-[#C62828]">{emp.pausedDaysThisMonth} days</td>
                          <td className="py-2 font-bold">Rs. {grp.pricePerEmployee}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="text-xs font-extrabold text-right text-[#183B2B]">
                  Cycle Base Total: Rs. {seatTotal.toLocaleString('en-IN')}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Printable GST Tax Invoice Modal (Browser Print -> Save as PDF) */}
      {selectedInvoiceGroup && (() => {
        const subtotal = selectedInvoiceGroup.employees.length * selectedInvoiceGroup.pricePerEmployee;
        const cgst = Math.round(subtotal * 0.025 * 100) / 100;
        const sgst = Math.round(subtotal * 0.025 * 100) / 100;
        const total = subtotal + cgst + sgst;
        return (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white border border-[#E2DDD2] rounded-2xl max-w-2xl w-full p-6 sm:p-8 space-y-5 shadow-2xl">
              <div className="no-print flex items-center justify-between border-b border-[#EFECE4] pb-3">
                <div className="text-sm font-extrabold text-[#183B2B]">
                  Tax Invoice Preview — Save or Print PDF
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#183B2B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print / Save PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedInvoiceGroup(null)}
                    className="w-9 h-9 rounded-xl bg-[#F7F5F0] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-4 text-xs">
                <div className="flex justify-between items-start border-b border-[#EFECE4] pb-4">
                  <div className="space-y-1">
                    <div className="text-xl font-extrabold text-[#183B2B]">STUVVY</div>
                    <div className="text-[#525B55]">{STUVVY_CORPORATE.address.singleLine}</div>
                    <div className="font-semibold">FSSAI Reg: {STUVVY_CORPORATE.fssai.registrationNumber}</div>
                  </div>
                  <div className="text-right space-y-1">
                    <div className="font-extrabold text-sm text-[#183B2B]">STATEMENT / TAX INVOICE</div>
                    <div>Inv #: <strong>STV-INV-{selectedInvoiceGroup.id}</strong></div>
                    <div>Cycle: {selectedInvoiceGroup.billingCycleStartDisplay} – {selectedInvoiceGroup.billingCycleEndDisplay}</div>
                  </div>
                </div>

                <div>
                  <div className="font-bold text-[#525B55] uppercase text-[10px]">Billed To</div>
                  <div className="font-extrabold text-sm text-[#1A1F1C]">{selectedInvoiceGroup.companyName}</div>
                  <div>GSTIN / Ref: {selectedInvoiceGroup.gstin || 'On Request'}</div>
                  <div>Attn: {selectedInvoiceGroup.contactName} ({selectedInvoiceGroup.contactPhone})</div>
                </div>

                <table className="w-full border-collapse border border-[#E2DDD2]">
                  <thead className="bg-[#F7F5F0]">
                    <tr>
                      <th className="p-2.5 border border-[#E2DDD2] text-left">Description</th>
                      <th className="p-2.5 border border-[#E2DDD2] text-right">Seats</th>
                      <th className="p-2.5 border border-[#E2DDD2] text-right">Rate (Rs.)</th>
                      <th className="p-2.5 border border-[#E2DDD2] text-right">Amount (Rs.)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="p-2.5 border border-[#E2DDD2] font-semibold">
                        {selectedInvoiceGroup.planTier} ({selectedInvoiceGroup.billingCycleStartDisplay} to {selectedInvoiceGroup.billingCycleEndDisplay})
                      </td>
                      <td className="p-2.5 border border-[#E2DDD2] text-right">{selectedInvoiceGroup.employees.length}</td>
                      <td className="p-2.5 border border-[#E2DDD2] text-right">{selectedInvoiceGroup.pricePerEmployee.toFixed(2)}</td>
                      <td className="p-2.5 border border-[#E2DDD2] text-right font-bold">{subtotal.toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>

                <div className="flex justify-end">
                  <div className="w-64 space-y-1.5 text-right">
                    <div className="flex justify-between"><span>Taxable Value:</span><span>Rs. {subtotal.toFixed(2)}</span></div>
                    <div className="flex justify-between"><span>CGST (2.5%):</span><span>Rs. {cgst.toFixed(2)}</span></div>
                    <div className="flex justify-between"><span>SGST (2.5%):</span><span>Rs. {sgst.toFixed(2)}</span></div>
                    <div className="flex justify-between pt-1.5 border-t border-[#E2DDD2] text-sm font-extrabold text-[#183B2B]">
                      <span>Total Payable:</span><span>Rs. {total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EFECE4] flex items-center gap-1.5 text-[11px] text-[#155E34] font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Authorized Digital Statement generated from Stuvvy Operations Desk ({STUVVY_CORPORATE.departments.corporate.email})</span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
