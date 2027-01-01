'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Phone,
  MessageSquare,
  RefreshCw,
  Clock,
  Search,
  Receipt,
  Trash2,
  Dumbbell,
  FileSpreadsheet,
  Copy,
  Share2,
  Pencil,
} from 'lucide-react';
import { formatStandardDate, getMonthlyBasePriceByMealCount, parseDateFlexible } from '@/utils/subscriptionUtils';
import { splitReceiptPlanAndBoxDeposit } from '@/utils/paymentReceiptUtils';
import { buildShareableRegistrationUrl } from '@/config/subscriptionConfig';
import type { GatewayPaymentEventRecord, MealDeliveryLocations } from '@/utils/operationalEligibility';
import type { PaidLedgerEntry } from '@/lib/registrationStatusStorage';
import {
  AdminPaymentReceiptModal,
  PaymentReceiptCustomerOption,
  PaymentReceiptDraft,
} from './AdminPaymentReceiptModal';
import {
  AdminEditSubscriptionModal,
  EditableSubscriptionDraft,
} from './AdminEditSubscriptionModal';

export interface PendingRegistrationRow {
  customerKey: string;
  name: string;
  mobile: string;
  email?: string;
  address?: string;
  locality?: string;
  plan: string;
  requestedMeals: string[];
  registrationDate: string;
  startDate: string;
  paymentAmount: string;
  rawPaymentStatus: string;
  rawOrderStatus: string;
  paymentState: string;
  subscriptionState: string;
  registrationSubmitted: boolean;
  paymentMethod?: string;
  upiVpa?: string;
  paymentReference?: string;
  receiptNote?: string;
  adminRemarks?: string;
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
  dob?: string;
  secondaryAddress?: string;
  sameLocationForAllMeals?: boolean;
  mealDeliveryLocations?: MealDeliveryLocations;
  referredByGym?: boolean;
  gymName?: string;
  gymLocation?: string;
  restDay?: string;
  gymCommissionStatus?: 'pending' | 'paid';
  gymCommissionAmount?: number;
  gymCommissionPaidAt?: string;
  gymCommissionRef?: string;
  isTestAccount?: boolean;
  updatedAt?: string;
}

const GATEWAY_STAGE_BADGE: Record<string, { label: string; cls: string }> = {
  gateway_opened: { label: 'Gateway Opened', cls: 'bg-zinc-100 text-zinc-700 border-zinc-200' },
  upi_qr_started: { label: 'UPI QR 60s Active', cls: 'bg-sky-50 text-sky-900 border-sky-200' },
  upi_timer_expired: { label: '60s Timer Expired', cls: 'bg-amber-50 text-amber-900 border-amber-200' },
  payment_submitted: { label: 'Paid • Verification Pending', cls: 'bg-blue-50 text-blue-900 border-blue-200' },
  payment_verified: { label: 'Verified & Settled', cls: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
  payment_failed: { label: 'Payment Failed', cls: 'bg-red-50 text-red-800 border-red-200' },
};

interface AdminPendingRegistrationsProps {
  selectedDate: string;
  customerOptions?: PaymentReceiptCustomerOption[];
  onRefreshOperationalData: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

const PAYMENT_BADGE: Record<string, { label: string; cls: string }> = {
  payment_pending: { label: 'Payment Pending', cls: 'bg-amber-50 text-amber-900 border-amber-200' },
  payment_verification_pending: {
    label: 'Verification Pending',
    cls: 'bg-blue-50 text-blue-900 border-blue-200',
  },
  payment_received: { label: 'Payment Received (Unverified)', cls: 'bg-purple-50 text-purple-900 border-purple-200' },
  payment_verified: { label: '✓ Approved', cls: 'bg-emerald-100 text-emerald-950 border-emerald-300' },
  payment_failed: { label: 'Payment Failed', cls: 'bg-red-50 text-red-800 border-red-200' },
};

const SUB_BADGE: Record<string, { label: string; cls: string }> = {
  inactive: { label: 'Subscription Inactive', cls: 'bg-zinc-100 text-zinc-700 border-zinc-200' },
  active: { label: 'Subscription Active', cls: 'bg-emerald-100 text-emerald-900 border-emerald-200' },
  rejected: { label: 'Rejected', cls: 'bg-red-50 text-red-800 border-red-200' },
};

function toIsoInputDate(raw: string | undefined, fallbackIso: string): string {
  const d = parseDateFlexible(raw || fallbackIso);
  if (Number.isNaN(d.getTime())) return fallbackIso;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const AdminPendingRegistrations: React.FC<AdminPendingRegistrationsProps> = ({
  selectedDate,
  customerOptions = [],
  onRefreshOperationalData,
  onShowToast,
}) => {
  const [items, setItems] = useState<PendingRegistrationRow[]>([]);
  const [gatewayEvents, setGatewayEvents] = useState<GatewayPaymentEventRecord[]>([]);
  const [paidLedger, setPaidLedger] = useState<PaidLedgerEntry[]>([]);
  const [webhookConfigured, setWebhookConfigured] = useState(false);
  const [appsScriptTemplate, setAppsScriptTemplate] = useState('');
  const [counts, setCounts] = useState({ pendingTotal: 0, approvedTotal: 0, rejectedTotal: 0, verifiedActiveCount: 0, gatewayEventsCount: 0, paidLedgerCount: 0, paidLedgerRevenue: 0, gymReferralsCount: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'paid-ledger' | 'share-link' | 'sheet-sync' | 'gym-referrals' | 'gateway' | 'rejected' | 'all'>('pending');
  const [commissionInputs, setCommissionInputs] = useState<Record<string, { amount: string; ref: string }>>({});
  const [recentlyApprovedKeys, setRecentlyApprovedKeys] = useState<string[]>([]);
  const [actioningKey, setActioningKey] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Shareable Customer Registration Link Generator
  const [sharePlanId, setSharePlanId] = useState<'monthly' | 'weekly' | 'daily' | '3plus1' | 'protein-bowl'>('monthly');
  const [shareMeals, setShareMeals] = useState<Array<'Breakfast' | 'Lunch' | 'Dinner'>>(['Lunch', 'Dinner']);
  const [shareLocked, setShareLocked] = useState(true);

  // Payment Receipt Modal state
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [receiptDraft, setReceiptDraft] = useState<PaymentReceiptDraft | null>(null);
  const [editSubDraft, setEditSubDraft] = useState<EditableSubscriptionDraft | null>(null);

  const loadPending = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/registrations?date=${encodeURIComponent(selectedDate)}`, {
        headers: { 'x-admin-pin': '8825' },
        cache: 'no-store',
      });
      const json = await res.json();
      if (json.success) {
        setItems(json.pendingItems || []);
        setGatewayEvents(Array.isArray(json.gatewayEvents) ? json.gatewayEvents : []);
        setPaidLedger(Array.isArray(json.paidLedger) ? json.paidLedger : []);
        setWebhookConfigured(Boolean(json.webhookConfigured));
        if (json.appsScriptTemplate) setAppsScriptTemplate(String(json.appsScriptTemplate));
        setCounts(json.counts || { pendingTotal: 0, approvedTotal: 0, rejectedTotal: 0, verifiedActiveCount: 0, gatewayEventsCount: 0, paidLedgerCount: 0, paidLedgerRevenue: 0, gymReferralsCount: 0 });
      }
    } catch {
      onShowToast('Could not load pending registrations.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, onShowToast]);

  useEffect(() => {
    loadPending();
    const poll = window.setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetch(`/api/registrations?date=${encodeURIComponent(selectedDate)}`, {
          headers: { 'x-admin-pin': '8825' },
          cache: 'no-store',
        })
          .then((r) => r.json())
          .then((json) => {
            if (json?.success) {
              setItems(json.pendingItems || []);
              setGatewayEvents(Array.isArray(json.gatewayEvents) ? json.gatewayEvents : []);
              setPaidLedger(Array.isArray(json.paidLedger) ? json.paidLedger : []);
              setWebhookConfigured(Boolean(json.webhookConfigured));
              if (json.appsScriptTemplate) setAppsScriptTemplate(String(json.appsScriptTemplate));
              setCounts(
                json.counts || {
                  pendingTotal: 0,
                  approvedTotal: 0,
                  rejectedTotal: 0,
                  verifiedActiveCount: 0,
                  gatewayEventsCount: 0,
                  paidLedgerCount: 0,
                  paidLedgerRevenue: 0,
                  gymReferralsCount: 0,
                }
              );
            }
          })
          .catch(() => {});
      }
    }, 8000);
    return () => window.clearInterval(poll);
  }, [loadPending, selectedDate]);

  const handleDownloadPaidCsv = async (scope: 'paid' | 'all') => {
    if (exportingCsv) return;
    setExportingCsv(true);
    try {
      const res = await fetch(`/api/registrations/export?scope=${scope}`, {
        headers: { 'x-admin-pin': '8825' },
        cache: 'no-store',
      });
      if (!res.ok) {
        onShowToast('Could not export CSV right now.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = scope === 'paid' ? 'stuvvy-paid-payments.csv' : 'stuvvy-all-registrations.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onShowToast(
        scope === 'paid'
          ? 'Exported Paid-Only Payments CSV (Google Sheet format).'
          : 'Exported All Website Registrations CSV.'
      );
    } catch {
      onShowToast('Download failed. Please retry.');
    } finally {
      setExportingCsv(false);
    }
  };

  const callRegistrationAction = async (payload: Record<string, any>) => {
    setActioningKey(payload.customerMobile || 'busy');
    try {
      const res = await fetch('/api/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-pin': '8825' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        if (payload.action === 'verify_payment' && payload.customerMobile) {
          setRecentlyApprovedKeys((prev) =>
            prev.includes(payload.customerMobile) ? prev : [...prev, payload.customerMobile]
          );
        }
        onShowToast(json.message);
        await Promise.all([loadPending(), onRefreshOperationalData()]);
      } else {
        onShowToast(json.error || 'Action failed');
      }
    } finally {
      setActioningKey(null);
    }
  };

  const handleDeleteRow = async (item: PendingRegistrationRow) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Delete ${item.name} (+91 ${item.mobile}) permanently from Pending, Approved & Subscriber lists?`)
    ) {
      return;
    }
    await callRegistrationAction({
      action: 'delete_registration',
      customerName: item.name,
      customerMobile: item.mobile,
      planName: item.plan,
    });
  };

  const filtered = items.filter((item) => {
    const isRejected = item.subscriptionState === 'rejected';
    const isApproved = item.paymentState === 'payment_verified' && !isRejected;
    const isSessionApproved = isApproved && recentlyApprovedKeys.includes(item.mobile);
    const isGymRef = Boolean(item.referredByGym && item.gymName);

    if (statusFilter === 'pending') {
      if (isRejected) return false;
      if (isApproved && !isSessionApproved) return false;
    }
    if (statusFilter === 'approved' && !isApproved) return false;
    if (statusFilter === 'gym-referrals' && !isGymRef) return false;
    if (statusFilter === 'rejected' && !isRejected) return false;
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      return (
        item.name.toLowerCase().includes(q) ||
        item.mobile.includes(q) ||
        item.plan.toLowerCase().includes(q) ||
        (item.gymName || '').toLowerCase().includes(q) ||
        (item.gymLocation || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5 text-left">
      <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider bg-amber-50 text-amber-900 px-2.5 py-0.5 rounded-full border border-amber-200">
              Payment Verification Gate
            </span>
            <h2 className="text-xl font-black font-heading text-zinc-950 mt-1.5 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#EA7317]" />
              <span>Pending Registrations &amp; Payments</span>
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Registrations await payment approval before entering daily kitchen dispatches. Select Edit / Plan on any row to update details or adjust meals and plans anytime.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap self-start md:self-center">
            <button
              type="button"
              disabled={exportingCsv}
              onClick={() => handleDownloadPaidCsv('paid')}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF8F2] border border-[#D8C79D] text-[#0B261A] text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#144D2E]" />
              <span>Export Paid CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setReceiptDraft({ startDate: selectedDate });
                setReceiptModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Send Payment Receipt</span>
            </button>
            <button
              type="button"
              onClick={loadPending}
              className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Queue</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
            <span className="text-[10px] font-black uppercase text-amber-800 block">
              Pending Verification
            </span>
            <span className="text-2xl font-black font-heading text-amber-950 mt-0.5 block">
              {counts.pendingTotal}
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#EAF7EE] border border-[#C9E7D2]">
            <span className="text-[10px] font-black uppercase text-[#1A5D30] block">
              Verified Active Today
            </span>
            <span className="text-2xl font-black font-heading text-[#102A18] mt-0.5 block">
              {counts.verifiedActiveCount}
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200">
            <span className="text-[10px] font-black uppercase text-red-800 block">
              Rejected
            </span>
            <span className="text-2xl font-black font-heading text-red-950 mt-0.5 block">
              {counts.rejectedTotal}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pending registrations by name, mobile, plan..."
              className="w-full pl-9 pr-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:border-[#82CAA0]"
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'pending', label: `Pending (${counts.pendingTotal})` },
                { id: 'approved', label: `Approved (${counts.approvedTotal ?? 0})` },
                { id: 'paid-ledger', label: `Paid Payments Sheet (${paidLedger.length})` },
                { id: 'share-link', label: 'Share Customer Link' },
                { id: 'sheet-sync', label: webhookConfigured ? 'Sheet Sync: Live ✓' : 'Sheet Sync Setup' },
                { id: 'gym-referrals', label: `Gym Referrals (${counts.gymReferralsCount ?? items.filter((i) => i.referredByGym && i.gymName).length})` },
                { id: 'gateway', label: `Gateway Tracker (${gatewayEvents.length})` },
                { id: 'rejected', label: `Rejected (${counts.rejectedTotal})` },
                { id: 'all', label: 'All' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-2 rounded-xl text-[11px] font-black uppercase border cursor-pointer whitespace-nowrap ${
                  statusFilter === f.id
                    ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]'
                    : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {statusFilter === 'share-link' ? (() => {
          const shareUrl = buildShareableRegistrationUrl({
            origin: 'https://stuvvy.in',
            planId: sharePlanId,
            meals: sharePlanId === 'protein-bowl'
              ? [shareMeals.find((m) => m === 'Breakfast' || m === 'Dinner') || 'Breakfast']
              : shareMeals,
            locked: shareLocked,
          });
          const previewPrice =
            sharePlanId === 'monthly'
              ? getMonthlyBasePriceByMealCount(shareMeals.length)
              : sharePlanId === 'weekly'
              ? 689
              : sharePlanId === 'daily'
              ? 149
              : sharePlanId === 'protein-bowl'
              ? 5699
              : shareMeals.length <= 1
              ? 4197
              : shareMeals.length === 2
              ? 5697
              : 7999;
          const waShareUrl = `https://wa.me/?text=${encodeURIComponent(
            `Hi! Please complete your Stuvvy meal registration & payment directly using this pre-selected link (₹${previewPrice.toLocaleString('en-IN')}):\n${shareUrl}`
          )}`;
          return (
            <div className="space-y-4 p-5 rounded-2xl bg-[#FAF8F2] border border-[#E4D9C5]">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black uppercase">
                  <Share2 className="w-3 h-3" />
                  <span>Share Direct Customer Link</span>
                </span>
                <h3 className="text-base font-black font-heading text-[#0B261A] mt-1">
                  Pre-Configured Registration &amp; Checkout Link
                </h3>
                <p className="text-xs text-[#4D6155] mt-0.5">
                  Generate a direct link tailored to a customer&apos;s exact plan and meal selection for quick, guided registration and payment.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white p-4 rounded-xl border border-[#E4D9C5]">
                <div>
                  <label className="block text-xs font-bold text-[#144D2E] mb-1.5">Plan</label>
                  <select
                    value={sharePlanId}
                    onChange={(e) => setSharePlanId(e.target.value as any)}
                    className="w-full px-3 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none"
                  >
                    <option value="monthly">Monthly Plan (1 Meal ₹1,399 / 2 Meals ₹1,899 / 3 Meals ₹2,499)</option>
                    <option value="weekly">Weekly Plan (₹689)</option>
                    <option value="daily">Daily Plan (₹149)</option>
                    <option value="3plus1">Stuvvy 3+1 Meal Pass (From ₹4,197)</option>
                    <option value="protein-bowl">Stuvvy Pro Monthly (₹5,699)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#144D2E] mb-1.5">
                    Select Meals ({shareMeals.length} selected • ₹{previewPrice.toLocaleString('en-IN')})
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(['Breakfast', 'Lunch', 'Dinner'] as const).map((meal) => {
                      const active = shareMeals.includes(meal);
                      return (
                        <button
                          key={meal}
                          type="button"
                          onClick={() =>
                            setShareMeals((prev) =>
                              prev.includes(meal)
                                ? prev.length > 1
                                  ? prev.filter((m) => m !== meal)
                                  : prev
                                : [...prev, meal]
                            )
                          }
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                            active
                              ? 'bg-[#144D2E] text-white border-[#144D2E]'
                              : 'bg-[#FAF8F2] text-[#144D2E] border-[#E4D9C5]'
                          }`}
                        >
                          {meal}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="md:col-span-2 flex items-center gap-2 text-xs font-bold text-[#0B261A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareLocked}
                    onChange={(e) => setShareLocked(e.target.checked)}
                    className="w-4 h-4 accent-[#144D2E]"
                  />
                  <span>Lock selected plan &amp; meals on the registration link</span>
                </label>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-[#E4D9C5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <code className="text-[11px] font-mono text-[#144D2E] break-all flex-1">{shareUrl}</code>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== 'undefined' && navigator.clipboard) {
                        navigator.clipboard.writeText(shareUrl);
                        onShowToast('Copied shareable customer link!');
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </button>
                  <a
                    href={waShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Share on WhatsApp</span>
                  </a>
                </div>
              </div>
            </div>
          );
        })() : statusFilter === 'paid-ledger' ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#EFF7F1] border border-[#C6E1CF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-[#144D2E]">
                  Verified Paid Payments Ledger (Same Format as Google Sheet)
                </div>
                <div className="text-sm font-black text-[#0B261A] mt-0.5">
                  {paidLedger.length} Verified Payments • Total Captured: ₹{(counts.paidLedgerRevenue || paidLedger.reduce((s, e) => s + e.paymentAmountNum, 0)).toLocaleString('en-IN')}
                </div>
                <p className="text-[11px] text-[#456352]">
                  Captures only confirmed PAID &amp; Admin-verified website registrations (excludes unpaid pending signups).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadPaidCsv('paid')}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF8F2] border border-[#82CAA0] text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Download Paid CSV / Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => callRegistrationAction({ action: 'sync_all_paid', customerMobile: '9999999999', customerName: 'ADMIN', planName: 'Sync' })}
                  className="px-3.5 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Push All Paid to Google Sheet</span>
                </button>
              </div>
            </div>

            {paidLedger.length === 0 ? (
              <div className="py-10 text-center text-xs font-bold text-zinc-500">
                No verified PAID website payments captured yet.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[#EAE6DF] bg-white">
                <table className="w-full border-collapse text-left table-auto text-xs min-w-[680px]">
                  <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                    <tr>
                      <th className="py-2.5 px-3 whitespace-nowrap">Verified Date</th>
                      <th className="py-2.5 px-3">Subscriber &amp; DOB</th>
                      <th className="py-2.5 px-3">Plan &amp; Start</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Paid Amount</th>
                      <th className="py-2.5 px-3">Mode / UTR</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Sheet Sync</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E9D5]">
                    {paidLedger
                      .filter((pl) => {
                        if (!search.trim()) return true;
                        const q = search.toLowerCase().trim();
                        return (
                          pl.customerName.toLowerCase().includes(q) ||
                          pl.customerMobile.includes(q) ||
                          pl.planName.toLowerCase().includes(q) ||
                          (pl.paymentReference || '').toLowerCase().includes(q)
                        );
                      })
                      .map((pl) => (
                        <tr key={pl.id} className="hover:bg-[#FBF7EE]/60">
                          <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] text-zinc-700">
                            {formatStandardDate(parseDateFlexible(pl.verifiedAt || pl.purchaseDate))}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-black text-[#0B261A]">{pl.customerName}</div>
                            <div className="text-[11px] font-mono text-zinc-600">
                              +91 {pl.customerMobile}
                              {pl.dob ? ` • DOB: ${pl.dob}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-[#144D2E]">{pl.planName}</div>
                            <div className="text-[11px] text-zinc-500">
                              {pl.requestedMeals.join(', ')} • Start: {pl.startDate ? formatStandardDate(parseDateFlexible(pl.startDate)) : 'Pending'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap tabular-nums">
                            <div className="font-black text-sm text-[#144D2E]">
                              ₹{pl.paymentAmountNum.toLocaleString('en-IN')}
                            </div>
                            {pl.lunchBoxDeposit > 0 && (
                              <div className="text-[10px] font-bold text-amber-800">
                                Incl. ₹{pl.lunchBoxDeposit} Box
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-zinc-800">{pl.paymentMethod}</div>
                            {pl.paymentReference && (
                              <div className="font-mono text-[11px] text-zinc-600">{pl.paymentReference}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <span
                              className={`inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                                pl.sheetSyncStatus === 'synced'
                                  ? 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E]'
                                  : pl.sheetSyncStatus === 'failed'
                                  ? 'bg-red-50 border-red-200 text-red-700'
                                  : 'bg-amber-50 border-amber-200 text-amber-900'
                              }`}
                            >
                              {pl.sheetSyncStatus === 'synced'
                                ? 'Sheet Synced ✓'
                                : pl.sheetSyncStatus === 'failed'
                                ? 'Retry Sync'
                                : webhookConfigured
                                ? 'Ready'
                                : 'CSV Export Only'}
                            </span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : statusFilter === 'sheet-sync' ? (
          <div className="space-y-4 p-5 rounded-2xl bg-[#FAF8F2] border border-[#E4D9C5]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${webhookConfigured ? 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E]' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                  {webhookConfigured ? 'Google Sheet Webhook Connected ✓' : 'Optional Live Google Sheet Sync Ready'}
                </span>
                <h3 className="text-base font-black font-heading text-[#0B261A] mt-1">
                  Auto-Push Website Form &amp; Paid Transactions Directly to Your Google Sheet
                </h3>
                <p className="text-xs text-[#4D6155] mt-0.5">
                  All website registrations &amp; payments already save automatically in Stuvvy Cloud DB (Upstash + GitHub Gist). Connect this 30-line Google Apps Script once so paid rows also write straight into your Google Sheet.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (appsScriptTemplate && typeof navigator !== 'undefined' && navigator.clipboard) {
                    navigator.clipboard.writeText(appsScriptTemplate);
                    onShowToast('Copied Google Apps Script to clipboard!');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Apps Script</span>
              </button>
            </div>
            <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#0B261A] font-medium bg-white p-4 rounded-xl border border-[#E4D9C5]">
              <li>Open your Stuvvy Google Sheet → <strong>Extensions → Apps Script</strong>.</li>
              <li>Paste the script below, click <strong>Deploy → New deployment → Web app</strong> (Execute as: Me, Who has access: Anyone).</li>
              <li>Copy the Web App URL and add it as <code className="bg-[#FAF8F2] px-1.5 py-0.5 rounded font-mono text-[11px]">GOOGLE_SHEET_WEBHOOK_URL</code> in Vercel Environment Variables.</li>
            </ol>
            <pre className="p-4 rounded-xl bg-white border border-[#E4D9C5] text-[11px] font-mono text-[#1A3B2A] overflow-x-auto leading-relaxed">
              {appsScriptTemplate || '// Loading Apps Script template...'}
            </pre>
          </div>
        ) : statusFilter === 'gateway' ? (
          gatewayEvents.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Clock className="w-8 h-8 text-zinc-300 mx-auto" />
              <p className="text-sm font-black text-zinc-800">No Live Gateway Payment Sessions Yet</p>
              <p className="text-xs text-zinc-500">
                Customer UPI QR &amp; payment checkouts appear here live.
              </p>
            </div>
          ) : (
            <>
              <div className="hidden lg:block overflow-x-auto rounded-2xl border border-[#EAE6DF] bg-white">
                <table className="w-full border-collapse text-left table-auto min-w-[680px]">
                  <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                    <tr>
                      <th className="py-2 px-2.5 whitespace-nowrap">Order &amp; Timestamp</th>
                      <th className="py-2 px-2">Subscriber</th>
                      <th className="py-2 px-2 whitespace-nowrap">Plan &amp; Amount</th>
                      <th className="py-2 px-2">Method, UPI VPA &amp; UTR</th>
                      <th className="py-2 px-2.5 text-right whitespace-nowrap">Gateway Stage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E9D5] text-xs">
                    {gatewayEvents
                      .filter((ge) => {
                        if (!search.trim()) return true;
                        const q = search.toLowerCase().trim();
                        return (
                          ge.customerName.toLowerCase().includes(q) ||
                          ge.customerMobile.includes(q) ||
                          ge.orderId.toLowerCase().includes(q) ||
                          (ge.utrReference || '').toLowerCase().includes(q)
                        );
                      })
                      .map((ge) => {
                        const badge = GATEWAY_STAGE_BADGE[ge.stage] || GATEWAY_STAGE_BADGE.gateway_opened;
                        return (
                          <tr key={ge.id} className="align-top hover:bg-[#FBF7EE]/65 transition-colors">
                            <td className="py-3 px-4 tabular-nums">
                              <div className="font-mono font-black text-[#144D2E]">{ge.orderId}</div>
                              <div className="text-[10.5px] text-zinc-500 whitespace-nowrap mt-0.5">
                                {new Date(ge.createdAt).toLocaleString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-black text-zinc-950">{ge.customerName}</div>
                              <div className="font-mono text-[11px] text-zinc-600 tabular-nums whitespace-nowrap">
                                +91 {ge.customerMobile}
                              </div>
                            </td>
                            <td className="py-3 px-3 tabular-nums">
                              <div className="font-bold text-[#0B261A]">{ge.planName}</div>
                              <div className="font-black text-sm text-[#144D2E]">
                                ₹{Number(String(ge.amount || '0').replace(/[^0-9.]/g, '') || 0).toLocaleString('en-IN')}
                              </div>
                            </td>
                            <td className="py-3 px-3 space-y-0.5">
                              <div className="font-bold text-zinc-900">
                                {ge.paymentMethod} • <span className="font-mono text-[11px] text-[#144D2E]">{ge.upiVpa || 'dustinty1126@okhdfcbank'}</span>
                              </div>
                              {ge.utrReference && (
                                <div className="font-mono text-[11px] font-bold text-zinc-700">Ref/UTR: {ge.utrReference}</div>
                              )}
                              {ge.note && <div className="text-[10.5px] text-zinc-500 italic">{ge.note}</div>}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <span className={`inline-block text-[10px] font-black uppercase px-2.5 py-1 rounded-full border whitespace-nowrap ${badge.cls}`}>
                                {badge.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>

              <div className="lg:hidden space-y-2.5">
                {gatewayEvents.map((ge) => {
                  const badge = GATEWAY_STAGE_BADGE[ge.stage] || GATEWAY_STAGE_BADGE.gateway_opened;
                  return (
                    <div key={`mob-${ge.id}`} className="p-3.5 rounded-2xl border border-[#EAE6DF] bg-white space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-mono font-black text-[#144D2E]">{ge.orderId}</span>
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      <div className="font-black text-zinc-950">
                        {ge.customerName} (+91 {ge.customerMobile})
                      </div>
                      <div className="text-zinc-700 tabular-nums">
                        <strong>{ge.planName}</strong> • ₹{Number(String(ge.amount || '0').replace(/[^0-9.]/g, '') || 0).toLocaleString('en-IN')} • {ge.paymentMethod}
                      </div>
                      {ge.utrReference && (
                        <div className="font-mono text-[11px] text-zinc-600">Ref/UTR: {ge.utrReference}</div>
                      )}
                      {ge.note && <div className="text-[11px] text-zinc-500 italic">{ge.note}</div>}
                    </div>
                  );
                })}
              </div>
            </>
          )
        ) : loading ? (
          <div className="py-10 text-center text-xs font-bold text-zinc-500">
            Checking Google Sheet &amp; web checkout payment statuses...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
            <p className="text-sm font-black text-zinc-800">No Pending Registrations</p>
            <p className="text-xs text-zinc-500">All customer registrations in this filter have been verified or settled.</p>
          </div>
        ) : (
          <>
            {/* Desktop Aligned Registrations Table */}
            <div className="hidden lg:block overflow-x-auto rounded-2xl border border-[#EAE6DF] bg-white">
              <table className="w-full border-collapse text-left table-auto min-w-[680px]">
                <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                  <tr>
                    <th className="py-2 px-2.5">Applicant</th>
                    <th className="py-2 px-2 whitespace-nowrap">Plan &amp; Schedule</th>
                    <th className="py-2 px-2 whitespace-nowrap">Amount</th>
                    <th className="py-2 px-2 whitespace-nowrap">Status</th>
                    <th className="py-2 px-2.5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9D5] text-xs">
                  {filtered.map((item) => {
                    const payPill = PAYMENT_BADGE[item.paymentState] || PAYMENT_BADGE.payment_pending;
                    const subPill = SUB_BADGE[item.subscriptionState] || SUB_BADGE.inactive;
                    const amt = Number(String(item.paymentAmount || '0').replace(/[^0-9.]/g, '') || 0);
                    return (
                      <tr key={`${item.customerKey}-${item.plan}`} className="align-top hover:bg-[#FBF7EE]/65 transition-colors">
                        <td className="py-3 px-3 space-y-1 max-w-[280px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <div className="text-sm font-black font-heading text-zinc-950">{item.name}</div>
                            {item.isTestAccount && (
                              <span className="text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-300">
                                Test Only • Excluded from Leads &amp; Subscribers
                              </span>
                            )}
                          </div>
                          <div className="font-mono font-bold text-zinc-700 whitespace-nowrap tabular-nums">
                            +91 {item.mobile}
                          </div>
                          {item.email && <div className="text-[11px] text-zinc-600 truncate">{item.email}</div>}
                          {item.address && <p className="text-[11px] text-zinc-500 line-clamp-2">{item.address}</p>}
                          {item.paymentMethod && (
                            <div className="text-[10px] font-bold text-[#144D2E] bg-[#EDF7F0] px-2 py-0.5 rounded inline-block">
                              {item.paymentMethod}{item.upiVpa ? ` • ${item.upiVpa}` : ''}
                            </div>
                          )}
                          {(item.paymentReference || item.receiptNote) && (
                            <p className="text-[10.5px] font-semibold text-[#134E26] break-all">
                              Ref/UTR: {item.paymentReference || ''} {item.receiptNote || ''}
                            </p>
                          )}
                          {item.adminRemarks && (
                            <p className="text-[10px] italic text-amber-800">{item.adminRemarks}</p>
                          )}
                          {item.referredByGym && item.gymName && (
                            <div className="mt-1.5 p-2 rounded-xl bg-orange-50 border border-orange-200 space-y-1.5">
                              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-[#EA580C]">
                                  <Dumbbell className="w-3 h-3" />
                                  <span>Gym Referral</span>
                                </span>
                                <span
                                  className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full border ${
                                    item.gymCommissionStatus === 'paid'
                                      ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                      : 'bg-white text-orange-800 border-orange-300'
                                  }`}
                                >
                                  {item.gymCommissionStatus === 'paid'
                                    ? `Paid${item.gymCommissionAmount ? ` ₹${item.gymCommissionAmount}` : ''}`
                                    : 'Commission Pending'}
                                </span>
                              </div>
                              <div className="text-[11px] font-extrabold text-zinc-900">
                                {item.gymName}
                                {item.gymLocation ? ` • ${item.gymLocation}` : ''}
                              </div>
                              {item.restDay && (
                                <div className="text-[10px] font-bold text-zinc-600">
                                  Weekly Off Day: {item.restDay}
                                </div>
                              )}
                              {item.gymCommissionStatus !== 'paid' && (
                                <div className="flex items-center gap-1 pt-0.5">
                                  <input
                                    type="number"
                                    placeholder="₹ Comm."
                                    value={commissionInputs[item.customerKey]?.amount || ''}
                                    onChange={(e) =>
                                      setCommissionInputs((prev) => ({
                                        ...prev,
                                        [item.customerKey]: {
                                          amount: e.target.value,
                                          ref: prev[item.customerKey]?.ref || '',
                                        },
                                      }))
                                    }
                                    className="w-20 px-2 py-1 rounded-md border border-orange-300 bg-white text-[10.5px] font-bold text-zinc-900 outline-none"
                                  />
                                  <button
                                    type="button"
                                    disabled={actioningKey === item.mobile}
                                    onClick={() => {
                                      const val = commissionInputs[item.customerKey];
                                      callRegistrationAction({
                                        action: 'update_gym_commission',
                                        customerName: item.name,
                                        customerMobile: item.mobile,
                                        planName: item.plan,
                                        gymCommissionStatus: 'paid',
                                        gymCommissionAmount: val?.amount ? Number(val.amount) : undefined,
                                        gymCommissionRef: val?.ref || 'Admin Settled',
                                      });
                                    }}
                                    className="px-2 py-1 rounded-md bg-[#144D2E] hover:bg-[#0F3B22] text-white text-[10px] font-black cursor-pointer"
                                  >
                                    Mark Paid
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-2.5 space-y-1 tabular-nums">
                          <div className="font-black text-[#0B261A]">{item.plan}</div>
                          <div className="text-[11px] text-zinc-700">{item.requestedMeals.join(', ')}</div>
                          <div className="text-[11px] text-zinc-500 whitespace-nowrap">
                            Reg: <strong className="text-zinc-800">{formatStandardDate(item.registrationDate)}</strong>
                          </div>
                          <div className="text-[11px] text-zinc-500 whitespace-nowrap">
                            Start: <strong className="text-zinc-800">{formatStandardDate(item.startDate)}</strong>
                          </div>
                        </td>

                        <td className="py-3 px-2 font-black text-sm text-zinc-950 whitespace-nowrap tabular-nums">
                          ₹{amt.toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-2 overflow-hidden">
                          <div className="flex flex-col items-start gap-1">
                            <span className={`max-w-full truncate text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${payPill.cls}`}>
                              {payPill.label}
                            </span>
                            <span className={`max-w-full truncate text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${subPill.cls}`}>
                              {subPill.label}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-3 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {item.paymentState !== 'payment_verified' ? (
                              <button
                                type="button"
                                disabled={actioningKey === item.mobile}
                                onClick={() =>
                                  callRegistrationAction({
                                    action: 'verify_payment',
                                    customerName: item.name,
                                    customerMobile: item.mobile,
                                    planName: item.plan,
                                    requestedMeals: item.requestedMeals,
                                    paymentAmount: item.paymentAmount || '2499',
                                    paymentReference: item.paymentReference || '',
                                    startDate: toIsoInputDate(item.startDate, selectedDate),
                                    activateNow: true,
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-[#144D2E] hover:bg-[#0B261A] text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-2xs"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Approve</span>
                              </button>
                            ) : (
                              <span className="px-2.5 py-1.5 rounded-lg bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[11px] font-black inline-flex items-center gap-1 whitespace-nowrap">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Approved</span>
                              </span>
                            )}
                            {item.subscriptionState !== 'rejected' && item.paymentState !== 'payment_verified' && (
                              <>
                                <button
                                  type="button"
                                  disabled={actioningKey === item.mobile}
                                  onClick={() =>
                                    callRegistrationAction({
                                      action: 'mark_payment_pending',
                                      customerName: item.name,
                                      customerMobile: item.mobile,
                                      planName: item.plan,
                                      adminRemarks: 'Payment pending bank confirmation (reviewed by Admin)',
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                >
                                  Pending
                                </button>
                                <button
                                  type="button"
                                  disabled={actioningKey === item.mobile}
                                  onClick={() =>
                                    callRegistrationAction({
                                      action: 'mark_payment_failed',
                                      customerName: item.name,
                                      customerMobile: item.mobile,
                                      planName: item.plan,
                                      adminRemarks: 'Payment not received yet (marked Payment Failed by Admin)',
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                >
                                  Failed
                                </button>
                                <button
                                  type="button"
                                  disabled={actioningKey === item.mobile}
                                  onClick={() =>
                                    callRegistrationAction({
                                      action: 'reject_registration',
                                      customerName: item.name,
                                      customerMobile: item.mobile,
                                      planName: item.plan,
                                      paymentState: item.paymentState,
                                      adminRemarks: 'Subscription & payment rejected by Admin',
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <XCircle className="w-3 h-3" />
                                  <span>Reject</span>
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setEditSubDraft({
                                  name: item.name,
                                  mobile: item.mobile,
                                  email: item.email,
                                  dob: item.dob,
                                  locality: item.locality,
                                  address: item.address,
                                  secondaryAddress: item.secondaryAddress,
                                  sameLocationForAllMeals: item.sameLocationForAllMeals,
                                  mealDeliveryLocations: item.mealDeliveryLocations,
                                  planName: item.plan,
                                  requestedMeals: item.requestedMeals,
                                  startDate: item.startDate,
                                  paymentAmount: item.paymentAmount,
                                  paymentState: item.paymentState,
                                  subscriptionState: item.subscriptionState,
                                  paymentMethod: item.paymentMethod,
                                  paymentReference: item.paymentReference,
                                  hasInsulatedLunchBox: item.hasInsulatedLunchBox,
                                  lunchBoxDeposit: item.lunchBoxDeposit,
                                  adminRemarks: item.adminRemarks,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[#EFF7F1] hover:bg-[#DCF2E3] text-[#144D2E] border border-[#C6E1CF] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              title="Edit details or change Plan / Meals immediately"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit / Plan</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const split = splitReceiptPlanAndBoxDeposit({
                                  planName: item.plan,
                                  requestedMeals: item.requestedMeals,
                                  totalPaid: amt,
                                  hasInsulatedLunchBox: item.hasInsulatedLunchBox,
                                  lunchBoxDeposit: item.lunchBoxDeposit,
                                });
                                setReceiptDraft({
                                  customerName: item.name,
                                  customerMobile: item.mobile,
                                  customerEmail: item.email,
                                  customerAddress: item.address,
                                  planName: item.plan,
                                  requestedMeals: item.requestedMeals,
                                  startDate: item.startDate,
                                  planAmount: split.planAmount,
                                  lunchBoxDeposit: split.lunchBoxDeposit,
                                  paymentReference: item.paymentReference || item.receiptNote,
                                });
                                setReceiptModalOpen(true);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F2] hover:bg-[#F2E9D5] text-[#0B261A] border border-[#D8C79D] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Receipt className="w-3 h-3 text-[#144D2E]" />
                              <span>{item.paymentState === 'payment_verified' ? 'Generate Receipt' : 'Receipt'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={actioningKey === item.mobile}
                              onClick={() => handleDeleteRow(item)}
                              className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              title="Delete subscriber from Admin & Customer portal"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                            <a
                              href={`tel:+91${item.mobile}`}
                              className="px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Phone className="w-3 h-3 text-[#134E26]" />
                              <span>Call</span>
                            </a>
                            <a
                              href={`https://wa.me/91${item.mobile}?text=${encodeURIComponent(
                                `Hi ${item.name}, this is Stuvvy Kitchen Desk regarding your ${item.plan} registration payment verification. Let us know if you need payment assistance.`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-lg bg-[#EAF7EE] hover:bg-[#DCF1E3] text-[#134E26] border border-[#C9E7D2] text-[11px] font-black inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>WA</span>
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="lg:hidden space-y-3">
              {filtered.map((item) => {
                const payPill = PAYMENT_BADGE[item.paymentState] || PAYMENT_BADGE.payment_pending;
                const subPill = SUB_BADGE[item.subscriptionState] || SUB_BADGE.inactive;
                return (
                  <div
                    key={`mob-${item.customerKey}-${item.plan}`}
                    className="p-4 sm:p-5 rounded-2xl border border-[#EAE6DF] bg-white space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-black font-heading text-zinc-950">
                            {item.name}
                          </span>
                          <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${payPill.cls}`}>
                            {payPill.label}
                          </span>
                          <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${subPill.cls}`}>
                            {subPill.label}
                          </span>
                        </div>
                        <div className="text-xs text-zinc-600 flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
                          <span className="font-mono font-bold text-zinc-800">+91 {item.mobile}</span>
                          <span>Plan: <strong>{item.plan}</strong></span>
                          <span>Meals: <strong>{item.requestedMeals.join(', ')}</strong></span>
                          <span>Reg: <strong>{formatStandardDate(item.registrationDate)}</strong></span>
                          <span>Start: <strong>{formatStandardDate(item.startDate)}</strong></span>
                        </div>
                        {item.email && <div className="text-[11px] text-zinc-600">{item.email}</div>}
                        {item.address && <p className="text-[11px] text-zinc-500">{item.address}</p>}
                        {item.paymentMethod && (
                          <div className="text-[10.5px] font-bold text-[#144D2E]">
                            Method: {item.paymentMethod}{item.upiVpa ? ` (${item.upiVpa})` : ''}
                          </div>
                        )}
                        {(item.paymentReference || item.receiptNote) && (
                          <p className="text-[11px] font-semibold text-[#134E26]">
                            Receipt / Ref: {item.paymentReference || ''} {item.receiptNote || ''}
                          </p>
                        )}
                        {item.adminRemarks && (
                          <p className="text-[10.5px] italic text-amber-800">{item.adminRemarks}</p>
                        )}
                        {item.referredByGym && item.gymName && (
                          <div className="mt-1.5 p-2.5 rounded-xl bg-orange-50 border border-orange-200 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-[#EA580C]">
                                <Dumbbell className="w-3 h-3" />
                                <span>Gym Referral Commission</span>
                              </span>
                              <span
                                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                                  item.gymCommissionStatus === 'paid'
                                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                    : 'bg-white text-orange-800 border-orange-300'
                                }`}
                              >
                                {item.gymCommissionStatus === 'paid'
                                  ? `Commission Paid${item.gymCommissionAmount ? ` ₹${item.gymCommissionAmount}` : ''}`
                                  : 'Commission Pending'}
                              </span>
                            </div>
                            <div className="text-xs font-extrabold text-zinc-900">
                              {item.gymName}
                              {item.gymLocation ? ` • ${item.gymLocation}` : ''}
                            </div>
                            {item.restDay && (
                              <div className="text-[10.5px] font-bold text-zinc-600">
                                Weekly Off Day: {item.restDay}
                              </div>
                            )}
                            {item.gymCommissionStatus !== 'paid' && (
                              <div className="flex items-center gap-1.5 pt-1">
                                <input
                                  type="number"
                                  placeholder="₹ Comm. Amount"
                                  value={commissionInputs[item.customerKey]?.amount || ''}
                                  onChange={(e) =>
                                    setCommissionInputs((prev) => ({
                                      ...prev,
                                      [item.customerKey]: {
                                        amount: e.target.value,
                                        ref: prev[item.customerKey]?.ref || '',
                                      },
                                    }))
                                  }
                                  className="w-28 px-2.5 py-1.5 rounded-lg border border-orange-300 bg-white text-xs font-bold text-zinc-900 outline-none"
                                />
                                <button
                                  type="button"
                                  disabled={actioningKey === item.mobile}
                                  onClick={() => {
                                    const val = commissionInputs[item.customerKey];
                                    callRegistrationAction({
                                      action: 'update_gym_commission',
                                      customerName: item.name,
                                      customerMobile: item.mobile,
                                      planName: item.plan,
                                      gymCommissionStatus: 'paid',
                                      gymCommissionAmount: val?.amount ? Number(val.amount) : undefined,
                                      gymCommissionRef: val?.ref || 'Admin Settled',
                                    });
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-black cursor-pointer"
                                >
                                  Mark Commission Paid
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="text-left sm:text-right shrink-0 tabular-nums">
                        <span className="text-[10px] font-black uppercase text-zinc-400 block">Expected Amount</span>
                        <span className="text-lg font-black text-zinc-950">
                          ₹{Number(String(item.paymentAmount || '0').replace(/[^0-9.]/g, '') || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-zinc-100">
                      <div className="flex items-center gap-2 flex-wrap">
                        {item.paymentState !== 'payment_verified' ? (
                          <button
                            type="button"
                            disabled={actioningKey === item.mobile}
                            onClick={() =>
                              callRegistrationAction({
                                action: 'verify_payment',
                                customerName: item.name,
                                customerMobile: item.mobile,
                                planName: item.plan,
                                requestedMeals: item.requestedMeals,
                                paymentAmount: item.paymentAmount || '2499',
                                paymentReference: item.paymentReference || '',
                                startDate: toIsoInputDate(item.startDate, selectedDate),
                                activateNow: true,
                              })
                            }
                            className="px-3.5 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-2xs"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                        ) : (
                          <span className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approved</span>
                          </span>
                        )}
                        {item.subscriptionState !== 'rejected' && item.paymentState !== 'payment_verified' && (
                          <>
                            <button
                              type="button"
                              disabled={actioningKey === item.mobile}
                              onClick={() =>
                                callRegistrationAction({
                                  action: 'mark_payment_pending',
                                  customerName: item.name,
                                  customerMobile: item.mobile,
                                  planName: item.plan,
                                  adminRemarks: 'Payment pending bank confirmation (reviewed by Admin)',
                                })
                              }
                              className="px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 text-xs font-bold cursor-pointer"
                            >
                              Mark Pending
                            </button>
                            <button
                              type="button"
                              disabled={actioningKey === item.mobile}
                              onClick={() =>
                                callRegistrationAction({
                                  action: 'mark_payment_failed',
                                  customerName: item.name,
                                  customerMobile: item.mobile,
                                  planName: item.plan,
                                  adminRemarks: 'Payment not received yet (marked Payment Failed by Admin)',
                                })
                              }
                              className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold cursor-pointer"
                            >
                              Mark Failed
                            </button>
                            <button
                              type="button"
                              disabled={actioningKey === item.mobile}
                              onClick={() =>
                                callRegistrationAction({
                                  action: 'reject_registration',
                                  customerName: item.name,
                                  customerMobile: item.mobile,
                                  planName: item.plan,
                                  paymentState: item.paymentState,
                                })
                              }
                              className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            setEditSubDraft({
                              name: item.name,
                              mobile: item.mobile,
                              email: item.email,
                              dob: item.dob,
                              locality: item.locality,
                              address: item.address,
                              secondaryAddress: item.secondaryAddress,
                              sameLocationForAllMeals: item.sameLocationForAllMeals,
                              mealDeliveryLocations: item.mealDeliveryLocations,
                              planName: item.plan,
                              requestedMeals: item.requestedMeals,
                              startDate: item.startDate,
                              paymentAmount: item.paymentAmount,
                              paymentState: item.paymentState,
                              subscriptionState: item.subscriptionState,
                              paymentMethod: item.paymentMethod,
                              paymentReference: item.paymentReference,
                              hasInsulatedLunchBox: item.hasInsulatedLunchBox,
                              lunchBoxDeposit: item.lunchBoxDeposit,
                              adminRemarks: item.adminRemarks,
                            })
                          }
                          className="px-3 py-2 rounded-xl bg-[#EFF7F1] hover:bg-[#DCF2E3] text-[#144D2E] border border-[#C6E1CF] text-xs font-black flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit / Plan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const totalAmt = Number(String(item.paymentAmount || '0').replace(/[^0-9.]/g, '') || 0);
                            const split = splitReceiptPlanAndBoxDeposit({
                              planName: item.plan,
                              requestedMeals: item.requestedMeals,
                              totalPaid: totalAmt,
                              hasInsulatedLunchBox: item.hasInsulatedLunchBox,
                              lunchBoxDeposit: item.lunchBoxDeposit,
                            });
                            setReceiptDraft({
                              customerName: item.name,
                              customerMobile: item.mobile,
                              customerEmail: item.email,
                              customerAddress: item.address,
                              planName: item.plan,
                              requestedMeals: item.requestedMeals,
                              startDate: item.startDate,
                              planAmount: split.planAmount,
                              lunchBoxDeposit: split.lunchBoxDeposit,
                              paymentReference: item.paymentReference || item.receiptNote,
                            });
                            setReceiptModalOpen(true);
                          }}
                          className="px-3 py-2 rounded-xl bg-[#FAF8F2] hover:bg-[#F2E9D5] text-[#0B261A] border border-[#D8C79D] text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5 text-[#144D2E]" />
                          <span>{item.paymentState === 'payment_verified' ? 'Generate Receipt' : 'Receipt'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={actioningKey === item.mobile}
                          onClick={() => handleDeleteRow(item)}
                          className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                        <a
                          href={`tel:+91${item.mobile}`}
                          className="px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold flex items-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#134E26]" />
                          <span>Call</span>
                        </a>
                        <a
                          href={`https://wa.me/91${item.mobile}?text=${encodeURIComponent(
                            `Hi ${item.name}, this is Stuvvy Kitchen Desk regarding your ${item.plan} registration payment verification. Let us know if you need payment assistance.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2 rounded-xl bg-[#EAF7EE] hover:bg-[#DCF1E3] text-[#134E26] border border-[#C9E7D2] text-xs font-black flex items-center gap-1"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <AdminPaymentReceiptModal
        isOpen={receiptModalOpen}
        initialDraft={receiptDraft}
        customerOptions={[
          ...items.map((it) => {
            const cleanMob = (it.mobile || '').replace(/\D/g, '').slice(-10);
            return {
              key: `pend-${it.customerKey || cleanMob}`,
              name: it.name,
              mobile: cleanMob,
              stuvvyId: `STV-2026-${cleanMob.slice(-4) || '0000'}`,
              email: it.email,
              address: it.address,
              planName: it.plan,
              requestedMeals: it.requestedMeals,
              startDate: it.startDate,
              paymentAmount: it.paymentAmount,
              hasInsulatedLunchBox: it.hasInsulatedLunchBox,
              lunchBoxDeposit: it.lunchBoxDeposit,
              paymentReference: it.paymentReference || it.receiptNote,
            };
          }),
          ...customerOptions.filter(
            (co) => !items.some((it) => it.mobile === co.mobile && it.name.toUpperCase() === co.name.toUpperCase())
          ),
        ]}
        onClose={() => {
          setReceiptModalOpen(false);
          setReceiptDraft(null);
        }}
        onShowToast={onShowToast}
      />

      <AdminEditSubscriptionModal
        isOpen={Boolean(editSubDraft)}
        draft={editSubDraft}
        onClose={() => setEditSubDraft(null)}
        onSaved={async () => {
          await Promise.all([loadPending(), onRefreshOperationalData()]);
        }}
        onShowToast={onShowToast}
      />
    </div>
  );
};
