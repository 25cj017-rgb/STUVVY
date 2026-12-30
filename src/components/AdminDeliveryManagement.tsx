'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Truck,
  UserPlus,
  Key,
  Copy,
  Check,
  Edit3,
  Power,
  RefreshCw,
  Users,
  MapPin,
  Phone,
  Eye,
  EyeOff,
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  X,
  ShieldCheck,
  Search,
  UserCheck,
  Sparkles,
  MoreVertical,
  Trash2,
  Wallet,
  Fuel,
  Landmark,
} from 'lucide-react';
import {
  AdminExecutivePayrollSection,
  AdminExecPayrollProfileView,
} from './AdminExecutivePayrollSection';
import { AdminExecutiveProfileModal } from './AdminExecutiveProfileModal';
import type { PetrolClaimRecord } from '@/lib/executivePayrollStorage';
import { getCurrentIstMonthKey } from '@/utils/executivePayrollUtils';

export interface AdminExecutiveSummary {
  id: string;
  name: string;
  mobile: string;
  areas: string[];
  active: boolean;
  accessCode: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  assignedCustomersCount: number;
  assignedCustomers: Array<{
    customerKey: string;
    name: string;
    mobile: string;
    area: string;
    plan: string;
    isActive: boolean;
  }>;
  dailyPerformance: {
    date: string;
    totalDeliveries: number;
    delivered: number;
    pending: number;
    notDelivered: number;
    paused: number;
  };
  attendance: any | null;
}

export interface AdminCustomerDirectorySummary {
  customerKey: string;
  name: string;
  aliases?: string[];
  mobile: string;
  address: string;
  area: string;
  plan: string;
  requestedMeals: string[];
  isActive: boolean;
  isPausedToday: boolean;
  assignedExecutiveId: string | null;
  assignedExecutiveName: string | null;
}

export interface AssignExecutiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: {
    customerKey: string;
    name: string;
    mobile: string;
    area: string;
    address?: string;
    assignedExecutiveId?: string | null;
    assignedExecutiveName?: string | null;
  } | null;
  executives: AdminExecutiveSummary[];
  defaultDate: string;
  defaultMealSession?: 'Breakfast' | 'Lunch' | 'Dinner' | 'ALL';
  onAssignSuccess: (msg: string) => void;
}

export const AssignExecutiveModal: React.FC<AssignExecutiveModalProps> = ({
  isOpen,
  onClose,
  customer,
  executives,
  defaultDate,
  defaultMealSession = 'ALL',
  onAssignSuccess,
}) => {
  const [selectedExecId, setSelectedExecId] = useState<string>(customer?.assignedExecutiveId || '');
  const [assignmentScope, setAssignmentScope] = useState<'permanent' | 'override'>('permanent');
  const [overrideDate, setOverrideDate] = useState<string>(defaultDate);
  const [overrideMeal, setOverrideMeal] = useState<'Breakfast' | 'Lunch' | 'Dinner' | 'ALL'>(defaultMealSession);
  const [overrideReason, setOverrideReason] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !customer) return null;

  const activeExecutives = executives.filter((e) => e.active);

  const handleConfirm = async () => {
    if (!selectedExecId) {
      setErrorMsg('Please select an active delivery executive.');
      return;
    }

    try {
      setSaving(true);
      setErrorMsg('');

      const payload =
        assignmentScope === 'permanent'
          ? {
              action: 'assign_customer',
              customerKey: customer.customerKey,
              customerName: customer.name,
              customerMobile: customer.mobile,
              area: customer.area,
              executiveId: selectedExecId,
            }
          : {
              action: 'set_override',
              date: overrideDate,
              mealSession: overrideMeal,
              customerKey: customer.customerKey,
              customerName: customer.name,
              customerMobile: customer.mobile,
              executiveId: selectedExecId,
              reason: overrideReason,
            };

      const res = await fetch('/api/admin/executives', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': '8825',
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        onAssignSuccess(data.message || 'Assignment saved.');
        onClose();
      } else {
        setErrorMsg(data.error || 'Could not save assignment.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error while assigning executive.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-[28px] max-w-2xl w-full p-6 sm:p-7 border border-zinc-200 shadow-2xl space-y-5 text-left max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider bg-[#EAF7EE] text-[#134E26] px-2.5 py-0.5 rounded-full border border-[#C9E7D2]">
              Assign Delivery Executive
            </span>
            <h3 className="text-xl font-black font-heading text-zinc-950 mt-1">
              {customer.name}
            </h3>
            <p className="text-xs text-zinc-500 font-medium mt-0.5 flex items-center gap-2 flex-wrap">
              <span className="font-mono">+91 {customer.mobile}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 text-[#134E26] font-bold">
                <MapPin className="w-3 h-3" />
                Area: {customer.area || 'Coimbatore'}
              </span>
              {customer.assignedExecutiveName && (
                <>
                  <span>•</span>
                  <span className="text-emerald-800 font-bold">
                    Currently: {customer.assignedExecutiveName}
                  </span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Assignment Scope Toggle */}
        <div className="grid grid-cols-2 gap-1.5 bg-zinc-100 p-1 rounded-2xl border border-zinc-200">
          <button
            type="button"
            onClick={() => setAssignmentScope('permanent')}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
              assignmentScope === 'permanent'
                ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Permanent Customer Assignment
          </button>
          <button
            type="button"
            onClick={() => setAssignmentScope('override')}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
              assignmentScope === 'override'
                ? 'bg-amber-600 text-white shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Single Date / Meal Override
          </button>
        </div>

        {assignmentScope === 'override' && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div>
              <label className="block text-[10px] font-black uppercase text-amber-900 mb-1">
                Override Date
              </label>
              <input
                type="date"
                value={overrideDate}
                onChange={(e) => setOverrideDate(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-amber-200 rounded-xl font-bold text-zinc-900"
              />
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase text-amber-900 mb-1">
                Meal Session
              </label>
              <select
                value={overrideMeal}
                onChange={(e) => setOverrideMeal(e.target.value as any)}
                className="w-full px-2.5 py-2 bg-white border border-amber-200 rounded-xl font-bold text-zinc-900"
              >
                <option value="ALL">All Meals That Day</option>
                <option value="Breakfast">Breakfast Only</option>
                <option value="Lunch">Lunch Only</option>
                <option value="Dinner">Dinner Only</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase text-amber-900 mb-1">
                Reason (Optional)
              </label>
              <input
                type="text"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="e.g. Exec on leave"
                className="w-full px-2.5 py-2 bg-white border border-amber-200 rounded-xl font-medium text-zinc-900"
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-bold">
            {errorMsg}
          </div>
        )}

        {/* Active Executives List with Workload */}
        <div className="space-y-2">
          <div className="text-[11px] font-black uppercase tracking-wider text-zinc-500">
            Select Active Delivery Executive ({activeExecutives.length} Available)
          </div>

          {activeExecutives.length === 0 ? (
            <div className="p-6 text-center rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 space-y-1">
              <p className="text-xs font-black text-zinc-800">No Active Delivery Executives Yet</p>
              <p className="text-[11px] text-zinc-500">
                Add a delivery executive inside the <strong>Delivery Management</strong> tab first.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {activeExecutives.map((exec) => {
                const isSelected = selectedExecId === exec.id;
                return (
                  <button
                    key={exec.id}
                    type="button"
                    onClick={() => setSelectedExecId(exec.id)}
                    className={`w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#EAF7EE] border-2 border-[#82CAA0] shadow-xs'
                        : 'bg-white border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-sm text-zinc-950 font-heading">
                          {exec.name}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-500 font-bold">
                          +91 {exec.mobile}
                        </span>
                        {isSelected && (
                          <span className="text-[9px] font-black uppercase bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] px-2 py-0.5 rounded-full">
                            Selected
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-600 flex items-center gap-2 flex-wrap">
                        <span>
                          Areas: <strong>{exec.areas.length > 0 ? exec.areas.join(', ') : 'All Zones'}</strong>
                        </span>
                        {exec.assignedCustomers.length > 0 && (
                          <span className="text-zinc-400">
                            ({exec.assignedCustomers.slice(0, 3).map((c) => c.name).join(', ')}
                            {exec.assignedCustomers.length > 3 ? ` +${exec.assignedCustomers.length - 3} more` : ''})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-black bg-emerald-50 text-emerald-900 border border-emerald-200 px-2.5 py-1 rounded-xl">
                        {exec.assignedCustomersCount} Customers
                      </span>
                      <span className="text-[11px] font-black bg-zinc-100 text-zinc-800 border border-zinc-200 px-2.5 py-1 rounded-xl">
                        {exec.dailyPerformance.totalDeliveries} Meals Today
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-xs cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || !selectedExecId}
            onClick={handleConfirm}
            className="px-5 py-2.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-xs shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <CheckCircle2 className="w-4 h-4 text-[#D5F2DD]" />
            <span>
              {saving
                ? 'Saving...'
                : assignmentScope === 'permanent'
                ? 'Confirm Customer Assignment'
                : 'Confirm Date Override'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface AdminDeliveryManagementProps {
  executives: AdminExecutiveSummary[];
  customers: AdminCustomerDirectorySummary[];
  overrides: any[];
  selectedDate: string;
  onRefreshData: () => Promise<void>;
  onShowToast: (msg: string) => void;
  onOpenAssignModal: (customer: AdminCustomerDirectorySummary) => void;
}

export const AdminDeliveryManagement: React.FC<AdminDeliveryManagementProps> = ({
  executives,
  customers,
  overrides,
  selectedDate,
  onRefreshData,
  onShowToast,
  onOpenAssignModal,
}) => {
  // Add Executive Form
  const [newName, setNewName] = useState('');
  const [newMobile, setNewMobile] = useState('');
  const [newAreas, setNewAreas] = useState('');
  const [creating, setCreating] = useState(false);

  // Code reveal & copy tracking
  const [revealedCodes, setRevealedCodes] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Edit Executive Modal
  const [editingExec, setEditingExec] = useState<AdminExecutiveSummary | null>(null);
  const [editName, setEditName] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editAreas, setEditAreas] = useState('');

  // View Assigned Customers Modal
  const [viewingExecCustomers, setViewingExecCustomers] = useState<AdminExecutiveSummary | null>(null);

  // Reassign Modal (e.g., after deactivating)
  const [reassignFromExec, setReassignFromExec] = useState<AdminExecutiveSummary | null>(null);
  const [reassignToExecId, setReassignToExecId] = useState('');

  // 3-dot Kebab & Delete Executive confirmation
  const [openExecKebabId, setOpenExecKebabId] = useState<string | null>(null);
  const [confirmDeleteExec, setConfirmDeleteExec] = useState<AdminExecutiveSummary | null>(null);
  const [deletingExec, setDeletingExec] = useState(false);

  // Bulk Assign by Area state
  const [bulkAreaQuery, setBulkAreaQuery] = useState('');
  const [bulkAreaExecId, setBulkAreaExecId] = useState('');

  // Customer directory search inside Delivery Management
  const [custSearch, setCustSearch] = useState('');
  const [filterAssignment, setFilterAssignment] = useState<'all' | 'assigned' | 'unassigned'>('all');

  // Executive Payroll, Personal, Account/UPI & Petrol Claims state
  const [execSectionTab, setExecSectionTab] = useState<'directory' | 'payroll' | 'petrol'>('directory');
  const [payrollMonthKey, setPayrollMonthKey] = useState<string>(() => getCurrentIstMonthKey());
  const [payrollProfiles, setPayrollProfiles] = useState<AdminExecPayrollProfileView[]>([]);
  const [allPetrolClaims, setAllPetrolClaims] = useState<PetrolClaimRecord[]>([]);
  const [pendingPetrolClaimsTotal, setPendingPetrolClaimsTotal] = useState(0);
  const [dossierModalProfile, setDossierModalProfile] = useState<AdminExecPayrollProfileView | null>(null);
  const [dossierInitialTab, setDossierInitialTab] = useState<'personal' | 'bank' | 'salary' | 'petrol'>('personal');

  const fetchPayrollData = useCallback(async (monthKeyOverride?: string) => {
    const mk = monthKeyOverride || payrollMonthKey;
    try {
      const res = await fetch(`/api/admin/executive-payroll?monthKey=${encodeURIComponent(mk)}`, {
        headers: { 'x-admin-pin': '8825' },
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setPayrollProfiles(json.profiles || []);
          setAllPetrolClaims(json.petrolClaims || []);
          setPendingPetrolClaimsTotal(json.pendingClaimsTotal || 0);
          setDossierModalProfile((prev) =>
            prev
              ? (json.profiles || []).find((p: AdminExecPayrollProfileView) => p.executiveId === prev.executiveId) || prev
              : null
          );
        }
      }
    } catch {
      // Non-fatal background sync
    }
  }, [payrollMonthKey]);

  useEffect(() => {
    fetchPayrollData();
  }, [fetchPayrollData, executives.length]);

  const handleRefreshAll = async () => {
    await Promise.all([onRefreshData(), fetchPayrollData()]);
  };

  const adminCall = async (payload: any) => {
    const res = await fetch('/api/admin/executives', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-pin': '8825',
      },
      body: JSON.stringify(payload),
    });
    return res.json();
  };

  const handleCreateExecutive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || newMobile.replace(/\D/g, '').length < 10) {
      onShowToast('Enter Executive Name and 10-digit Mobile Number.');
      return;
    }

    try {
      setCreating(true);
      const data = await adminCall({
        action: 'create_executive',
        name: newName,
        mobile: newMobile,
        areas: newAreas,
      });
      if (data.success) {
        onShowToast(data.message);
        setNewName('');
        setNewMobile('');
        setNewAreas('');
        if (data.executive?.id) {
          setRevealedCodes((p) => ({ ...p, [data.executive.id]: true }));
        }
        await onRefreshData();
      } else {
        onShowToast(data.error || 'Failed to add executive');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleCopyCode = async (execId: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(execId);
      onShowToast(`Copied Access Code: ${code}`);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onShowToast(`Access Code: ${code}`);
    }
  };

  const handleToggleActive = async (exec: AdminExecutiveSummary) => {
    const data = await adminCall({
      action: 'toggle_active',
      executiveId: exec.id,
      active: !exec.active,
    });
    if (data.success) {
      onShowToast(data.message);
      await onRefreshData();
      if (exec.active && exec.assignedCustomersCount > 0) {
        // Prompt admin to reassign customers when deactivating an executive with assigned customers
        setReassignFromExec(exec);
      }
    } else {
      onShowToast(data.error || 'Failed to update status');
    }
  };

  const handleResetCode = async (exec: AdminExecutiveSummary) => {
    const data = await adminCall({
      action: 'reset_code',
      executiveId: exec.id,
    });
    if (data.success) {
      onShowToast(data.message);
      setRevealedCodes((p) => ({ ...p, [exec.id]: true }));
      await onRefreshData();
    } else {
      onShowToast(data.error || 'Failed to reset code');
    }
  };

  const handleConfirmDeleteExec = async () => {
    if (!confirmDeleteExec) return;
    try {
      setDeletingExec(true);
      const res = await fetch('/api/admin/executives', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': '8825',
        },
        body: JSON.stringify({ executiveId: confirmDeleteExec.id }),
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message || `Deleted executive ${confirmDeleteExec.name}`);
        setConfirmDeleteExec(null);
        await onRefreshData();
      } else {
        onShowToast(data.error || 'Failed to delete executive');
      }
    } catch (err: any) {
      onShowToast(err?.message || 'Error deleting executive');
    } finally {
      setDeletingExec(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExec) return;
    const data = await adminCall({
      action: 'update_executive',
      executiveId: editingExec.id,
      name: editName,
      mobile: editMobile,
      areas: editAreas,
    });
    if (data.success) {
      onShowToast(data.message);
      setEditingExec(null);
      await onRefreshData();
    } else {
      onShowToast(data.error || 'Update failed');
    }
  };

  const handleBulkAssignArea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkAreaQuery.trim() || !bulkAreaExecId) {
      onShowToast('Enter an Area/Locality and select an active Executive.');
      return;
    }
    const data = await adminCall({
      action: 'assign_by_area',
      areaQuery: bulkAreaQuery,
      executiveId: bulkAreaExecId,
    });
    if (data.success) {
      onShowToast(data.message);
      setBulkAreaQuery('');
      await onRefreshData();
    } else {
      onShowToast(data.error || 'Failed area assignment');
    }
  };

  const handleConfirmReassign = async () => {
    if (!reassignFromExec || !reassignToExecId) return;
    const data = await adminCall({
      action: 'reassign_customers',
      fromExecutiveId: reassignFromExec.id,
      toExecutiveId: reassignToExecId,
    });
    if (data.success) {
      onShowToast(data.message);
      setReassignFromExec(null);
      setReassignToExecId('');
      await onRefreshData();
    } else {
      onShowToast(data.error || 'Failed to reassign customers');
    }
  };

  const uniqueAreas = useMemo(() => {
    const set = new Set<string>();
    customers.forEach((c) => {
      if (c.area) set.add(c.area);
    });
    return Array.from(set).sort();
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (filterAssignment === 'assigned' && !c.assignedExecutiveId) return false;
      if (filterAssignment === 'unassigned' && c.assignedExecutiveId) return false;
      if (custSearch.trim()) {
        const q = custSearch.toLowerCase().trim();
        return (
          c.name.toLowerCase().includes(q) ||
          c.mobile.includes(q) ||
          c.area.toLowerCase().includes(q) ||
          c.address.toLowerCase().includes(q) ||
          (c.assignedExecutiveName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [customers, filterAssignment, custSearch]);

  const activeExecs = executives.filter((e) => e.active);
  const unassignedCount = customers.filter((c) => c.isActive && !c.assignedExecutiveId).length;

  return (
    <div className="space-y-6 text-left">
      {/* 1. SECTION HEADER & SUMMARY */}
      <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider bg-[#EAF7EE] text-[#134E26] px-3 py-1 rounded-full border border-[#C9E7D2]">
              Fleet Operations Control
            </span>
            <h2 className="text-xl sm:text-2xl font-black font-heading text-zinc-950 mt-2 flex items-center gap-2">
              <Truck className="w-6 h-6 text-[#134E26]" />
              <span>Delivery Fleet Management</span>
            </h2>
            <p className="text-xs text-zinc-500 font-medium mt-0.5">
              Create executive login codes, track daily delivery workload &amp; attendance, and assign customers by delivery area.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefreshAll}
            className="bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 font-bold text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer self-start md:self-center"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#134E26]" />
            <span>Refresh Delivery Management</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-zinc-50 border border-[#EAE6DF]">
            <span className="text-[10px] font-black uppercase text-zinc-500 block">
              Total Executives
            </span>
            <span className="text-2xl font-black font-heading text-zinc-950 mt-1 block">
              {executives.length}
            </span>
            <span className="text-[10px] text-emerald-700 font-bold">
              {activeExecs.length} Active Accounts
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-[#EAF7EE] border border-[#C9E7D2]">
            <span className="text-[10px] font-black uppercase text-[#1A5D30] block">
              Assigned Customers
            </span>
            <span className="text-2xl font-black font-heading text-[#102A18] mt-1 block">
              {customers.filter((c) => !!c.assignedExecutiveId).length}
            </span>
            <span className="text-[10px] text-[#134E26] font-bold">Mapped to routes</span>
          </div>
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80">
            <span className="text-[10px] font-black uppercase text-amber-800 block">
              Unassigned Active
            </span>
            <span className="text-2xl font-black font-heading text-amber-950 mt-1 block">
              {unassignedCount}
            </span>
            <span className="text-[10px] text-amber-700 font-bold">Need executive mapping</span>
          </div>
          <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/80">
            <span className="text-[10px] font-black uppercase text-blue-800 block">
              Petrol Pending
            </span>
            <span className="text-2xl font-black font-heading text-blue-950 mt-1 block">
              {pendingPetrolClaimsTotal}
            </span>
            <span className="text-[10px] text-blue-700 font-bold">Awaiting verification</span>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-100">
          <button
            type="button"
            onClick={() => setExecSectionTab('directory')}
            className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              execSectionTab === 'directory'
                ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] shadow-sm'
                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>Fleet Directory</span>
          </button>
          <button
            type="button"
            onClick={() => setExecSectionTab('payroll')}
            className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              execSectionTab === 'payroll'
                ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] shadow-sm'
                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            <Wallet className="w-4 h-4 shrink-0" />
            <span>Executive Payroll</span>
          </button>
          <button
            type="button"
            onClick={() => setExecSectionTab('petrol')}
            className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              execSectionTab === 'petrol'
                ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] shadow-sm'
                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            <Fuel className="w-4 h-4 shrink-0" />
            <span>Petrol Claims</span>
            {pendingPetrolClaimsTotal > 0 && (
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono ${
                  execSectionTab === 'petrol' ? 'bg-amber-400 text-zinc-950' : 'bg-red-600 text-white'
                }`}
              >
                {pendingPetrolClaimsTotal}
              </span>
            )}
          </button>
        </div>
      </div>

      {execSectionTab === 'payroll' || execSectionTab === 'petrol' ? (
        <AdminExecutivePayrollSection
          mode={execSectionTab}
          profiles={payrollProfiles}
          petrolClaims={allPetrolClaims}
          selectedMonthKey={payrollMonthKey}
          onChangeMonthKey={(mk) => {
            setPayrollMonthKey(mk);
            fetchPayrollData(mk);
          }}
          onRefreshPayroll={() => fetchPayrollData()}
          onShowToast={onShowToast}
          onOpenProfileModal={(profile, initialTab) => {
            setDossierInitialTab(initialTab || 'personal');
            setDossierModalProfile(profile);
          }}
        />
      ) : (
      <>

      {/* 2. A. ADD NEW DELIVERY EXECUTIVE + PERMANENT ACCESS CODE GENERATOR */}
      <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-4">
        <div className="border-b border-zinc-100 pb-3">
          <h3 className="text-base font-black font-heading text-zinc-950 flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-emerald-700" />
            <span>Add New Delivery Executive (Generates Permanent Access Code)</span>
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Each executive receives an individual account and unique permanent access code valid until deactivated or reset.
          </p>
        </div>

        <form onSubmit={handleCreateExecutive} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-black uppercase text-zinc-500 mb-1">
              Executive Name *
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Karthik R"
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold text-zinc-950 outline-none focus:border-[#82CAA0] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-black uppercase text-zinc-500 mb-1">
              Mobile Number *
            </label>
            <input
              type="tel"
              required
              value={newMobile}
              onChange={(e) => setNewMobile(e.target.value)}
              placeholder="10-digit mobile"
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold text-zinc-950 outline-none focus:border-[#82CAA0] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-black uppercase text-zinc-500 mb-1">
              Delivery Areas / Zones
            </label>
            <input
              type="text"
              value={newAreas}
              onChange={(e) => setNewAreas(e.target.value)}
              placeholder="e.g. Saravanampatti, Kalapatti"
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold text-zinc-950 outline-none focus:border-[#82CAA0] focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-xs px-4 py-2.5 rounded-xl shadow-md flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 h-[38px]"
          >
            <Key className="w-4 h-4 text-[#D5F2DD]" />
            <span>{creating ? 'Generating...' : 'Add & Generate Code'}</span>
          </button>
        </form>
      </div>

      {/* 3. DELIVERY EXECUTIVES DIRECTORY (WITH ACCESS CODES, WORKLOAD, ATTENDANCE & PERFORMANCE) */}
      <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-4">
        <div className="border-b border-zinc-100 pb-3 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-base font-black font-heading text-zinc-950 flex items-center gap-2">
              <Users className="w-5 h-5 text-[#134E26]" />
              <span>Delivery Executives Directory ({executives.length})</span>
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              View/copy permanent access codes, monitor {selectedDate} delivery performance, track attendance, and manage status.
            </p>
          </div>
        </div>

        {executives.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Truck className="w-8 h-8 text-zinc-300 mx-auto" />
            <p className="text-sm font-black text-zinc-800">No Delivery Executives Added Yet</p>
            <p className="text-xs text-zinc-500">Use the form above to add your first delivery executive.</p>
          </div>
        ) : (
          <>
            {/* DESKTOP ALIGNED EXECUTIVES TABLE */}
            <div className="hidden xl:block overflow-x-auto rounded-2xl border border-[#EAE6DF] bg-white pb-16">
              <table className="w-full border-collapse text-left table-auto">
                <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                  <tr>
                    <th className="py-2 px-2.5">Executive &amp; Areas</th>
                    <th className="py-2 px-2 whitespace-nowrap">Access Code</th>
                    <th className="py-2 px-2 whitespace-nowrap">Customers</th>
                    <th className="py-2 px-2 whitespace-nowrap">Deliveries</th>
                    <th className="py-2 px-2 whitespace-nowrap">Attendance</th>
                    <th className="py-2 px-2.5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9D5] text-xs">
                  {executives.map((exec, execIdx) => {
                    const isRevealed = !!revealedCodes[exec.id];
                    const attLabel = exec.attendance
                      ? exec.attendance.status === 'present'
                        ? exec.attendance.checkOutTime
                          ? `Checked Out (${exec.attendance.checkOutTime})`
                          : `Present (${exec.attendance.checkInTime || ''})`
                        : exec.attendance.status === 'half_day'
                        ? 'Half Day'
                        : 'Absent'
                      : 'Not Marked';
                    const prof = payrollProfiles.find((p) => p.executiveId === exec.id);
                    const openMenuUpwards = executives.length >= 2 && execIdx >= executives.length - 1;

                    return (
                      <tr
                        key={exec.id}
                        className={`align-top transition-colors ${
                          exec.active ? 'bg-white hover:bg-[#FBF7EE]/60' : 'bg-zinc-100/70 opacity-85'
                        }`}
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black font-heading text-zinc-950">{exec.name}</span>
                            <span
                              className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full border whitespace-nowrap ${
                                exec.active
                                  ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                  : 'bg-red-100 text-red-900 border-red-200'
                              }`}
                            >
                              {exec.active ? 'Active' : 'Deactivated'}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono font-bold text-zinc-600 mt-1 whitespace-nowrap tabular-nums">
                            +91 {exec.mobile}
                          </div>
                          <div className="text-[11px] text-zinc-500 mt-0.5 flex items-start gap-1">
                            <MapPin className="w-3 h-3 text-[#134E26] shrink-0 mt-0.5" />
                            <span>{exec.areas.length > 0 ? exec.areas.join(', ') : 'No areas tagged yet'}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="flex flex-col items-start gap-1.5">
                            <code className="px-2.5 py-1 bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] rounded-lg font-mono text-[11px] font-black tracking-wider whitespace-nowrap">
                              {isRevealed ? exec.accessCode : 'STV-••••••'}
                            </code>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setRevealedCodes((p) => ({ ...p, [exec.id]: !isRevealed }))}
                                className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer"
                                title={isRevealed ? 'Hide access code' : 'View access code'}
                              >
                                {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyCode(exec.id, exec.accessCode)}
                                className="px-2 py-1 rounded-lg bg-[#EAF7EE] hover:bg-[#DCF1E3] text-[#134E26] border border-[#C9E7D2] text-[10.5px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                {copiedId === exec.id ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                                <span>{copiedId === exec.id ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 tabular-nums">
                          <button
                            type="button"
                            onClick={() => setViewingExecCustomers(exec)}
                            className="font-black text-[#134E26] underline cursor-pointer whitespace-nowrap"
                          >
                            {exec.assignedCustomersCount} Assigned
                          </button>
                        </td>

                        <td className="py-3.5 px-3 tabular-nums">
                          <div className="font-black text-zinc-900 whitespace-nowrap">
                            {exec.dailyPerformance.delivered}/{exec.dailyPerformance.totalDeliveries} Done
                          </div>
                          {exec.dailyPerformance.pending > 0 && (
                            <div className="text-[10px] text-amber-700 font-bold whitespace-nowrap">
                              {exec.dailyPerformance.pending} Pending
                            </div>
                          )}
                          <div className="text-[10px] text-zinc-400 whitespace-nowrap">{selectedDate}</div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div
                            className={`font-black text-[11px] ${
                              exec.attendance?.status === 'present'
                                ? 'text-emerald-800'
                                : exec.attendance?.status === 'half_day'
                                ? 'text-amber-800'
                                : exec.attendance?.status === 'absent'
                                ? 'text-red-700'
                                : 'text-zinc-500'
                            }`}
                          >
                            {attLabel}
                          </div>
                          {prof && (
                            <span
                              className={`inline-block mt-1 text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full border whitespace-nowrap ${
                                prof.selectedMonthSalary?.status === 'processed'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {prof.selectedMonthSalary?.monthLabel}:{' '}
                              {prof.selectedMonthSalary?.status === 'processed' ? 'Processed' : 'Pending'}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right relative">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingExec(exec);
                                setEditName(exec.name);
                                setEditMobile(exec.mobile);
                                setEditAreas(exec.areas.join(', '));
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (prof) {
                                  setDossierInitialTab('personal');
                                  setDossierModalProfile(prof);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-zinc-50 text-zinc-900 border border-zinc-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Landmark className="w-3 h-3 text-[#134E26]" />
                              <span>{prof?.baseSalary ? `₹${prof.baseSalary.toLocaleString('en-IN')}` : 'Profile'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(exec)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer border whitespace-nowrap ${
                                exec.active
                                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              <Power className="w-3 h-3" />
                              <span>{exec.active ? 'Deactivate' : 'Activate'}</span>
                            </button>
                            <div className="relative">
                              <button
                                type="button"
                                aria-label={`More actions for ${exec.name}`}
                                onClick={() => setOpenExecKebabId(openExecKebabId === exec.id ? null : exec.id)}
                                className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 cursor-pointer"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>
                              {openExecKebabId === exec.id && (
                                <div
                                  className={`absolute right-0 z-30 w-48 bg-white border border-zinc-200 rounded-xl shadow-xl py-1.5 text-left text-xs font-semibold ${
                                    openMenuUpwards ? 'bottom-full mb-1.5' : 'mt-1.5'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenExecKebabId(null);
                                      setViewingExecCustomers(exec);
                                    }}
                                    className="w-full px-3.5 py-2 hover:bg-[#EAF7EE] text-[#144D2E] flex items-center gap-2 cursor-pointer"
                                  >
                                    <Users className="w-3.5 h-3.5" />
                                    <span>Assigned ({exec.assignedCustomersCount})</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenExecKebabId(null);
                                      handleResetCode(exec);
                                    }}
                                    className="w-full px-3.5 py-2 hover:bg-amber-50 text-amber-900 flex items-center gap-2 cursor-pointer"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    <span>Reset Access Code</span>
                                  </button>
                                  {exec.assignedCustomersCount > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenExecKebabId(null);
                                        setReassignFromExec(exec);
                                      }}
                                      className="w-full px-3.5 py-2 hover:bg-blue-50 text-blue-900 flex items-center gap-2 cursor-pointer"
                                    >
                                      <ArrowRightLeft className="w-3.5 h-3.5" />
                                      <span>Reassign Customers</span>
                                    </button>
                                  )}
                                  <div className="border-t border-zinc-100 my-1" />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenExecKebabId(null);
                                      setConfirmDeleteExec(exec);
                                    }}
                                    className="w-full px-3.5 py-2 hover:bg-red-50 text-red-700 font-bold flex items-center gap-2 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete Executive</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* MOBILE / TABLET EXECUTIVES CARDS */}
            <div className="xl:hidden space-y-3">
              {executives.map((exec) => {
              const isRevealed = !!revealedCodes[exec.id];
              const attLabel = exec.attendance
                ? exec.attendance.status === 'present'
                  ? exec.attendance.checkOutTime
                    ? `Checked Out (${exec.attendance.checkOutTime})`
                    : `Present (${exec.attendance.checkInTime || ''})`
                  : exec.attendance.status === 'half_day'
                  ? 'Half Day'
                  : 'Absent'
                : 'Not Marked';

              return (
                <div
                  key={exec.id}
                  className={`p-4 sm:p-5 rounded-2xl border transition-all space-y-3 ${
                    exec.active
                      ? 'bg-white border-[#EAE6DF] hover:bg-zinc-50/50'
                      : 'bg-zinc-100/70 border-zinc-300 opacity-85'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Executive Info */}
                    <div className="space-y-1 min-w-[210px]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-black font-heading text-zinc-950">
                          {exec.name}
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                            exec.active
                              ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                              : 'bg-red-100 text-red-900 border-red-200'
                          }`}
                        >
                          {exec.active ? 'Active' : 'Deactivated'}
                        </span>
                      </div>
                      <div className="text-xs font-mono font-bold text-zinc-600 flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-[#134E26]" />
                          +91 {exec.mobile}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-600 flex items-center gap-1 flex-wrap">
                        <MapPin className="w-3 h-3 text-[#134E26] shrink-0" />
                        <span>{exec.areas.length > 0 ? exec.areas.join(', ') : 'No areas tagged yet'}</span>
                      </div>
                    </div>

                    {/* Permanent Access Code */}
                    <div className="space-y-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
                        Permanent Access Code
                      </span>
                      <div className="flex items-center gap-1.5">
                        <code className="px-2.5 py-1 bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] rounded-lg font-mono text-xs font-black tracking-wider whitespace-nowrap shrink-0">
                          {isRevealed ? exec.accessCode : 'STV-••••••'}
                        </code>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedCodes((p) => ({ ...p, [exec.id]: !isRevealed }))
                          }
                          className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer"
                          title={isRevealed ? 'Hide access code' : 'View access code'}
                        >
                          {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(exec.id, exec.accessCode)}
                          className="px-2.5 py-1 rounded-lg bg-[#EAF7EE] hover:bg-[#DCF1E3] text-[#134E26] border border-[#C9E7D2] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === exec.id ? (
                            <Check className="w-3 h-3 text-emerald-700" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedId === exec.id ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Daily Delivery Performance & Attendance */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      <div className="px-3 py-2 rounded-xl bg-zinc-50 border border-[#EAE6DF]">
                        <span className="text-[9.5px] font-black uppercase text-zinc-400 block">
                          Customers
                        </span>
                        <button
                          type="button"
                          onClick={() => setViewingExecCustomers(exec)}
                          className="font-black text-[#134E26] underline cursor-pointer"
                        >
                          {exec.assignedCustomersCount} Assigned
                        </button>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-zinc-50 border border-[#EAE6DF]">
                        <span className="text-[9.5px] font-black uppercase text-zinc-400 block whitespace-nowrap">
                          Deliveries ({selectedDate})
                        </span>
                        <span className="font-black text-zinc-900">
                          {exec.dailyPerformance.delivered}/{exec.dailyPerformance.totalDeliveries} Done
                        </span>
                        {exec.dailyPerformance.pending > 0 && (
                          <span className="text-[10px] text-amber-700 font-bold block">
                            {exec.dailyPerformance.pending} Pending
                          </span>
                        )}
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-zinc-50 border border-[#EAE6DF] col-span-2 sm:col-span-1">
                        <span className="text-[9.5px] font-black uppercase text-zinc-400 block">
                          Attendance
                        </span>
                        <span
                          className={`font-black text-[11px] ${
                            exec.attendance?.status === 'present'
                              ? 'text-emerald-800'
                              : exec.attendance?.status === 'half_day'
                              ? 'text-amber-800'
                              : exec.attendance?.status === 'absent'
                              ? 'text-red-700'
                              : 'text-zinc-500'
                          }`}
                        >
                          {attLabel}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons + 3-Dots Kebab Menu */}
                  <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-zinc-100">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setViewingExecCustomers(exec)}
                        className="px-3 py-1.5 rounded-xl bg-[#EAF7EE] hover:bg-[#DCF1E3] text-[#102A18] border border-[#C9E7D2] text-xs font-black flex items-center gap-1 cursor-pointer"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>View Assigned Customers ({exec.assignedCustomersCount})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingExec(exec);
                          setEditName(exec.name);
                          setEditMobile(exec.mobile);
                          setEditAreas(exec.areas.join(', '));
                        }}
                        className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {(() => {
                        const prof = payrollProfiles.find((p) => p.executiveId === exec.id);
                        return (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                if (prof) {
                                  setDossierInitialTab('personal');
                                  setDossierModalProfile(prof);
                                }
                              }}
                              className="px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-50 text-zinc-900 border border-zinc-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Landmark className="w-3.5 h-3.5 text-[#134E26]" />
                              <span>
                                {prof?.baseSalary
                                  ? `Salary ₹${prof.baseSalary.toLocaleString('en-IN')} • UPI Profile`
                                  : 'Salary & Account Profile'}
                              </span>
                            </button>
                            {prof && (
                              <span
                                className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border ${
                                  prof.selectedMonthSalary?.status === 'processed'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {prof.selectedMonthSalary?.monthLabel}:{' '}
                                {prof.selectedMonthSalary?.status === 'processed' ? 'Processed' : 'Not Processed'}
                              </span>
                            )}
                          </>
                        );
                      })()}

                      <button
                        type="button"
                        onClick={() => handleToggleActive(exec)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer border ${
                          exec.active
                            ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200'
                            : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>{exec.active ? 'Deactivate' : 'Activate'}</span>
                      </button>
                    </div>

                    {/* 3-Dots Kebab Dropdown (Reset Code, Reassign, Delete Executive) */}
                    <div className="relative">
                      <button
                        type="button"
                        aria-label={`More actions for ${exec.name}`}
                        onClick={() => setOpenExecKebabId(openExecKebabId === exec.id ? null : exec.id)}
                        className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {openExecKebabId === exec.id && (
                        <div className="absolute right-0 bottom-10 z-30 w-52 bg-white border border-zinc-200 rounded-xl shadow-xl py-1.5 text-left text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenExecKebabId(null);
                              handleResetCode(exec);
                            }}
                            className="w-full px-3.5 py-2 hover:bg-amber-50 text-amber-900 flex items-center gap-2 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Reset Access Code</span>
                          </button>
                          {exec.assignedCustomersCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenExecKebabId(null);
                                setReassignFromExec(exec);
                              }}
                              className="w-full px-3.5 py-2 hover:bg-blue-50 text-blue-900 flex items-center gap-2 cursor-pointer"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              <span>Reassign Customers</span>
                            </button>
                          )}
                          <div className="border-t border-zinc-100 my-1" />
                          <button
                            type="button"
                            onClick={() => {
                              setOpenExecKebabId(null);
                              setConfirmDeleteExec(exec);
                            }}
                            className="w-full px-3.5 py-2 hover:bg-red-50 text-red-700 font-bold flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Executive</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            </div>
          </>
        )}
      </div>

      {/* 4. B. ASSIGN BY AREA / LOCATION & CUSTOMER ASSIGNMENT MATRIX */}
      <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="border-b border-zinc-100 pb-3">
          <h3 className="text-base font-black font-heading text-zinc-950 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#134E26]" />
            <span>Customer Route Assignment</span>
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Bulk-assign customers by delivery area/locality or click any customer below to assign or override a specific date/meal.
          </p>
        </div>

        {/* Bulk Area Assignment Bar */}
        <form
          onSubmit={handleBulkAssignArea}
          className="p-4 rounded-2xl bg-[#EAF7EE] border border-[#C9E7D2] grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-[10px] font-black uppercase text-[#102A18] mb-1">
              Delivery Area / Location Keyword
            </label>
            <input
              type="text"
              list="stuvvy-area-suggestions"
              value={bulkAreaQuery}
              onChange={(e) => setBulkAreaQuery(e.target.value)}
              placeholder="e.g. Saravanampatti, Kuniyamuthur..."
              className="w-full px-3.5 py-2.5 bg-white border border-[#C9E7D2] rounded-xl text-xs font-bold text-zinc-950 outline-none focus:border-[#82CAA0]"
            />
            <datalist id="stuvvy-area-suggestions">
              {uniqueAreas.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase text-[#102A18] mb-1">
              Assign To Active Executive
            </label>
            <select
              value={bulkAreaExecId}
              onChange={(e) => setBulkAreaExecId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-[#C9E7D2] rounded-xl text-xs font-bold text-zinc-950 outline-none focus:border-[#82CAA0] cursor-pointer"
            >
              <option value="">Select Executive...</option>
              {activeExecs.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} (+91 {e.mobile}) • {e.assignedCustomersCount} cust
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-xs px-4 py-2.5 rounded-xl shadow-xs cursor-pointer h-[38px]"
          >
            Assign All Customers in Area
          </button>
        </form>

        {/* Customer Assignment Search & Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={custSearch}
              onChange={(e) => setCustSearch(e.target.value)}
              placeholder="Search customers by name, area, address, or assigned executive..."
              className="w-full pl-9 pr-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:border-[#82CAA0] focus:bg-white"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(['all', 'unassigned', 'assigned'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilterAssignment(f)}
                className={`px-3 py-2 rounded-xl text-[11px] font-black uppercase cursor-pointer border ${
                  filterAssignment === f
                    ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                    : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Customer Assignment List — Desktop Aligned Table */}
        <div className="hidden md:block overflow-x-auto max-h-[460px] rounded-2xl border border-[#EAE6DF] bg-white">
          <table className="w-full border-collapse text-left table-auto">
            <thead className="sticky top-0 z-10 bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
              <tr>
                <th className="py-2 px-2.5">Customer &amp; Mobile</th>
                <th className="py-2 px-2">Area &amp; Delivery Address</th>
                <th className="py-2 px-2 whitespace-nowrap">Plan &amp; Status</th>
                <th className="py-2 px-2 whitespace-nowrap">Assigned Executive</th>
                <th className="py-2 px-2.5 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2E9D5] text-xs">
              {filteredCustomers.map((cust) => (
                <tr key={cust.customerKey} className="align-top hover:bg-[#FBF7EE]/65 transition-colors">
                  <td className="py-3 px-4 max-w-[210px]">
                    <button
                      type="button"
                      onClick={() => onOpenAssignModal(cust)}
                      className="font-black text-sm text-zinc-950 font-heading hover:text-[#134E26] underline decoration-dotted cursor-pointer text-left block truncate max-w-full"
                    >
                      {cust.name}
                    </button>
                    <div className="font-mono text-[11px] text-zinc-500 mt-0.5 whitespace-nowrap tabular-nums">
                      +91 {cust.mobile}
                    </div>
                  </td>

                  <td className="py-3 px-3 max-w-[260px]">
                    <span className="inline-block max-w-full truncate text-[10px] font-bold bg-zinc-100 text-zinc-700 px-2 py-0.5 rounded-full">
                      {cust.area}
                    </span>
                    <p className="text-[11px] text-zinc-600 mt-1 line-clamp-2">{cust.address}</p>
                  </td>

                  <td className="py-3 px-3 overflow-hidden">
                    <span
                      title={`${cust.plan} ${cust.isActive ? '• Active' : '• Inactive'}`}
                      className={`inline-block max-w-full truncate text-[9.5px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                        cust.isActive
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                      }`}
                    >
                      {cust.plan} {cust.isActive ? '• Active' : '• Inactive'}
                    </span>
                  </td>

                  <td className="py-3 px-3 overflow-hidden">
                    {cust.assignedExecutiveName ? (
                      <span
                        title={cust.assignedExecutiveName}
                        className="inline-flex max-w-full items-center gap-1 text-[11px] font-black bg-emerald-100 text-emerald-950 border border-emerald-200 px-2.5 py-1 rounded-xl"
                      >
                        <Truck className="w-3 h-3 text-emerald-700 shrink-0" />
                        <span className="truncate">{cust.assignedExecutiveName}</span>
                      </span>
                    ) : (
                      <span className="inline-block max-w-full truncate text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-xl">
                        Unassigned
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenAssignModal(cust)}
                      className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-[11px] px-3 py-1.5 rounded-xl cursor-pointer whitespace-nowrap"
                    >
                      {cust.assignedExecutiveName ? 'Change / Override' : 'Assign Executive'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Customer Assignment List — Mobile Cards */}
        <div className="md:hidden space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
          {filteredCustomers.map((cust) => (
            <div
              key={`mob-${cust.customerKey}`}
              className="p-3.5 rounded-2xl border border-[#EAE6DF] bg-white space-y-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenAssignModal(cust)}
                    className="font-black text-sm text-zinc-950 font-heading hover:text-[#134E26] underline decoration-dotted cursor-pointer text-left block truncate max-w-full"
                  >
                    {cust.name}
                  </button>
                  <div className="font-mono text-[11px] text-zinc-500 tabular-nums">+91 {cust.mobile}</div>
                </div>
                <span
                  className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full shrink-0 ${
                    cust.isActive
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-zinc-100 text-zinc-500'
                  }`}
                >
                  {cust.plan} {cust.isActive ? '• Active' : '• Inactive'}
                </span>
              </div>
              <div className="text-[11px] text-zinc-600">
                <span className="font-bold text-zinc-800">{cust.area}</span> • {cust.address}
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                {cust.assignedExecutiveName ? (
                  <span className="text-[11px] font-black bg-emerald-100 text-emerald-950 border border-emerald-200 px-2.5 py-1 rounded-xl inline-flex items-center gap-1">
                    <Truck className="w-3 h-3 text-emerald-700" />
                    <span>{cust.assignedExecutiveName}</span>
                  </span>
                ) : (
                  <span className="text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-xl">
                    Unassigned
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onOpenAssignModal(cust)}
                  className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-black text-[11px] px-3 py-1.5 rounded-xl cursor-pointer whitespace-nowrap"
                >
                  {cust.assignedExecutiveName ? 'Change / Override' : 'Assign Executive'}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Active Date/Meal Overrides List */}
        {overrides.length > 0 && (
          <div className="pt-3 border-t border-zinc-100 space-y-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500 block">
              Active Date / Delivery Overrides ({overrides.length})
            </span>
            <div className="hidden md:block overflow-x-auto rounded-xl border border-amber-200 bg-amber-50/40">
              <table className="w-full border-collapse text-left table-auto text-xs">
                <thead className="bg-amber-100/70 border-b border-amber-200 text-[10px] font-black uppercase tracking-wider text-amber-950">
                  <tr>
                    <th className="py-2 px-3 w-[25%]">Customer</th>
                    <th className="py-2 px-3 w-[23%]">Date &amp; Session</th>
                    <th className="py-2 px-3 w-[34%]">Override Executive &amp; Reason</th>
                    <th className="py-2 px-3 w-[18%] text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-200/70">
                  {overrides.map((ov: any) => (
                    <tr key={ov.id} className="align-top">
                      <td className="py-2 px-3 font-black text-zinc-950">{ov.customerName}</td>
                      <td className="py-2 px-3 whitespace-nowrap text-zinc-700 font-semibold tabular-nums">
                        {ov.date} • {ov.mealSession}
                      </td>
                      <td className="py-2 px-3">
                        <strong className="text-[#144D2E]">{ov.executiveName}</strong>
                        {ov.reason && <span className="text-zinc-500 italic ml-1.5">({ov.reason})</span>}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await adminCall({ action: 'clear_override', overrideId: ov.id });
                            if (res.success) {
                              onShowToast(res.message);
                              await onRefreshData();
                            }
                          }}
                          className="text-[11px] font-bold text-red-700 hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Remove Override
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="md:hidden space-y-1.5">
              {overrides.map((ov: any) => (
                <div
                  key={`mob-${ov.id}`}
                  className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-2 text-xs flex-wrap"
                >
                  <div>
                    <strong className="text-zinc-950">{ov.customerName}</strong>
                    <span className="text-zinc-600 ml-2">
                      ({ov.date} • {ov.mealSession}) ➔ <strong>{ov.executiveName}</strong>
                    </span>
                    {ov.reason && <span className="text-zinc-500 italic ml-1.5">({ov.reason})</span>}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await adminCall({ action: 'clear_override', overrideId: ov.id });
                      if (res.success) {
                        onShowToast(res.message);
                        await onRefreshData();
                      }
                    }}
                    className="text-[11px] font-bold text-red-700 hover:underline cursor-pointer"
                  >
                    Remove Override
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      </>
      )}

      {/* Executive Personal, Bank/UPI, Salary & Petrol Dossier Modal */}
      <AdminExecutiveProfileModal
        profile={dossierModalProfile}
        initialTab={dossierInitialTab}
        onClose={() => setDossierModalProfile(null)}
        onRefreshPayroll={() => fetchPayrollData()}
        onShowToast={onShowToast}
      />

      {/* EDIT EXECUTIVE MODAL */}
      {editingExec && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] max-w-md w-full p-6 border border-zinc-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="text-base font-black font-heading text-zinc-950">
                Edit Executive Details
              </h3>
              <button
                type="button"
                onClick={() => setEditingExec(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">Mobile</label>
                <input
                  type="tel"
                  required
                  value={editMobile}
                  onChange={(e) => setEditMobile(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Areas (comma-separated)
                </label>
                <input
                  type="text"
                  value={editAreas}
                  onChange={(e) => setEditAreas(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingExec(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-black bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW ASSIGNED CUSTOMERS MODAL */}
      {viewingExecCustomers && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] max-w-lg w-full p-6 border border-zinc-200 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-base font-black font-heading text-zinc-950">
                  Customers Assigned to {viewingExecCustomers.name}
                </h3>
                <p className="text-xs text-zinc-500">
                  {viewingExecCustomers.assignedCustomers.length} customer(s) mapped
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingExecCustomers(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {viewingExecCustomers.assignedCustomers.length === 0 ? (
              <p className="text-xs text-zinc-500 italic py-6 text-center">
                No customers assigned to this executive yet.
              </p>
            ) : (
              <div className="space-y-2">
                {viewingExecCustomers.assignedCustomers.map((ac) => (
                  <div
                    key={ac.customerKey}
                    className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-black text-zinc-950">{ac.name}</div>
                      <div className="text-[11px] text-zinc-500">
                        +91 {ac.mobile} • {ac.area} • {ac.plan}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await adminCall({
                          action: 'unassign_customer',
                          customerKey: ac.customerKey,
                          customerName: ac.name,
                          customerMobile: ac.mobile,
                        });
                        if (res.success) {
                          onShowToast(res.message);
                          setViewingExecCustomers(null);
                          await onRefreshData();
                        }
                      }}
                      className="text-[11px] font-bold text-red-700 hover:underline cursor-pointer"
                    >
                      Unassign
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* REASSIGN CUSTOMERS MODAL */}
      {reassignFromExec && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] max-w-md w-full p-6 border border-zinc-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="text-base font-black font-heading text-zinc-950">
                Reassign Customers from {reassignFromExec.name}
              </h3>
              <button
                type="button"
                onClick={() => setReassignFromExec(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-600">
              Move all <strong>{reassignFromExec.assignedCustomersCount}</strong> assigned customer(s) from{' '}
              <strong>{reassignFromExec.name}</strong> to another active executive:
            </p>
            <select
              value={reassignToExecId}
              onChange={(e) => setReassignToExecId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold text-zinc-950"
            >
              <option value="">Select Active Executive...</option>
              {activeExecs
                .filter((e) => e.id !== reassignFromExec.id)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} (+91 {e.mobile}) • {e.assignedCustomersCount} cust
                  </option>
                ))}
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReassignFromExec(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!reassignToExecId}
                onClick={handleConfirmReassign}
                className="px-4 py-2 rounded-xl text-xs font-black bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] cursor-pointer disabled:opacity-40"
              >
                Confirm Reassignment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Delivery Executive Modal (triggered via 3-dots menu) */}
      {confirmDeleteExec && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-red-200 space-y-4">
            <h3 className="font-heading text-lg font-black text-zinc-950 flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-red-600" />
              <span>Delete Executive {confirmDeleteExec.name}?</span>
            </h3>
            <p className="text-xs text-zinc-600 leading-relaxed">
              This will permanently remove <span className="font-bold text-zinc-900">{confirmDeleteExec.name}</span> (+91 {confirmDeleteExec.mobile}), revoke their access code, and unassign their {confirmDeleteExec.assignedCustomersCount} assigned customer(s).
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingExec}
                onClick={() => setConfirmDeleteExec(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingExec}
                onClick={handleConfirmDeleteExec}
                className="px-4 py-2 rounded-xl text-xs font-black bg-red-600 hover:bg-red-700 text-white cursor-pointer disabled:opacity-40"
              >
                {deletingExec ? 'Deleting...' : 'Delete Executive'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
