'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Phone,
  MessageSquare,
  RefreshCw,
  FileCheck2,
  Clock,
  Search,
  Receipt,
} from 'lucide-react';
import { formatStandardDate, parseDateFlexible } from '@/utils/subscriptionUtils';
import { splitReceiptPlanAndBoxDeposit } from '@/utils/paymentReceiptUtils';
import type { GatewayPaymentEventRecord } from '@/utils/operationalEligibility';
import {
  AdminPaymentReceiptModal,
  PaymentReceiptCustomerOption,
  PaymentReceiptDraft,
} from './AdminPaymentReceiptModal';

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
  payment_verified: { label: 'Payment Verified', cls: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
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
  const [counts, setCounts] = useState({ pendingTotal: 0, rejectedTotal: 0, verifiedActiveCount: 0, gatewayEventsCount: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'pending' | 'gateway' | 'rejected' | 'all'>('pending');
  const [actioningKey, setActioningKey] = useState<string | null>(null);

  // Payment Verification Modal state
  const [verifyItem, setVerifyItem] = useState<PendingRegistrationRow | null>(null);
  const [payAmountInput, setPayAmountInput] = useState('');
  const [payRefInput, setPayRefInput] = useState('');
  const [startDateInput, setStartDateInput] = useState('');
  const [activateOnVerify, setActivateOnVerify] = useState(true);

  // Payment Receipt Modal state
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [receiptDraft, setReceiptDraft] = useState<PaymentReceiptDraft | null>(null);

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
        setCounts(json.counts || { pendingTotal: 0, rejectedTotal: 0, verifiedActiveCount: 0, gatewayEventsCount: 0 });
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
              setCounts(
                json.counts || {
                  pendingTotal: 0,
                  rejectedTotal: 0,
                  verifiedActiveCount: 0,
                  gatewayEventsCount: 0,
                }
              );
            }
          })
          .catch(() => {});
      }
    }, 8000);
    return () => window.clearInterval(poll);
  }, [loadPending, selectedDate]);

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
        onShowToast(json.message);
        await Promise.all([loadPending(), onRefreshOperationalData()]);
      } else {
        onShowToast(json.error || 'Action failed');
      }
    } finally {
      setActioningKey(null);
    }
  };

  const filtered = items.filter((item) => {
    if (statusFilter === 'pending' && item.subscriptionState === 'rejected') return false;
    if (statusFilter === 'rejected' && item.subscriptionState !== 'rejected') return false;
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      return (
        item.name.toLowerCase().includes(q) ||
        item.mobile.includes(q) ||
        item.plan.toLowerCase().includes(q)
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
              Unpaid, payment-pending, failed, and unverified registrations are kept here and strictly excluded from Kitchen Prep, Active Counts, and Delivery Dispatches until verified &amp; activated.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap self-start md:self-center">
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
                { id: 'pending', label: 'Pending' },
                { id: 'gateway', label: `Gateway Tracker (${gatewayEvents.length})` },
                { id: 'rejected', label: 'Rejected' },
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

        {statusFilter === 'gateway' ? (
          gatewayEvents.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Clock className="w-8 h-8 text-zinc-300 mx-auto" />
              <p className="text-sm font-black text-zinc-800">No Live Gateway Payment Sessions Yet</p>
              <p className="text-xs text-zinc-500">
                When a customer opens the Stuvvy Payment Page, scans the UPI QR, or marks a payment as Paid, it appears here live.
              </p>
            </div>
          ) : (
            <>
              <div className="hidden lg:block overflow-x-auto rounded-2xl border border-[#EAE6DF] bg-white">
                <table className="w-full border-collapse text-left table-fixed min-w-[960px]">
                  <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                    <tr>
                      <th className="py-3 px-4 w-[18%]">Order &amp; Timestamp</th>
                      <th className="py-3 px-3 w-[22%]">Subscriber</th>
                      <th className="py-3 px-3 w-[17%]">Plan &amp; Amount</th>
                      <th className="py-3 px-3 w-[24%]">Method, UPI VPA &amp; UTR</th>
                      <th className="py-3 px-4 w-[19%] text-right">Gateway Stage</th>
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
              <table className="w-full border-collapse text-left table-fixed min-w-[1080px]">
                <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                  <tr>
                    <th className="py-3 px-4 w-[23%]">Applicant</th>
                    <th className="py-3 px-3 w-[20%]">Plan &amp; Schedule</th>
                    <th className="py-3 px-3 w-[10%] text-right">Amount</th>
                    <th className="py-3 px-3 w-[21%]">Verification Status</th>
                    <th className="py-3 px-4 w-[26%] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9D5] text-xs">
                  {filtered.map((item) => {
                    const payPill = PAYMENT_BADGE[item.paymentState] || PAYMENT_BADGE.payment_pending;
                    const subPill = SUB_BADGE[item.subscriptionState] || SUB_BADGE.inactive;
                    const amt = Number(String(item.paymentAmount || '0').replace(/[^0-9.]/g, '') || 0);
                    return (
                      <tr key={`${item.customerKey}-${item.plan}`} className="align-top hover:bg-[#FBF7EE]/65 transition-colors">
                        <td className="py-3.5 px-4 space-y-1">
                          <div className="text-sm font-black font-heading text-zinc-950">{item.name}</div>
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
                        </td>

                        <td className="py-3.5 px-3 space-y-1 tabular-nums">
                          <div className="font-black text-[#0B261A]">{item.plan}</div>
                          <div className="text-[11px] text-zinc-700">{item.requestedMeals.join(', ')}</div>
                          <div className="text-[11px] text-zinc-500 whitespace-nowrap">
                            Reg: <strong className="text-zinc-800">{formatStandardDate(item.registrationDate)}</strong>
                          </div>
                          <div className="text-[11px] text-zinc-500 whitespace-nowrap">
                            Start: <strong className="text-zinc-800">{formatStandardDate(item.startDate)}</strong>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-right font-black text-sm text-zinc-950 whitespace-nowrap tabular-nums">
                          ₹{amt.toLocaleString('en-IN')}
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="flex flex-col items-start gap-1.5">
                            <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border whitespace-nowrap ${payPill.cls}`}>
                              {payPill.label}
                            </span>
                            <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border whitespace-nowrap ${subPill.cls}`}>
                              {subPill.label}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {item.paymentState !== 'payment_verified' ? (
                              <>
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
                                <button
                                  type="button"
                                  disabled={actioningKey === item.mobile}
                                  onClick={() => {
                                    setVerifyItem(item);
                                    setPayAmountInput(item.paymentAmount || '2499');
                                    setPayRefInput(item.paymentReference || '');
                                    setStartDateInput(toIsoInputDate(item.startDate, selectedDate));
                                    setActivateOnVerify(true);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                >
                                  <FileCheck2 className="w-3 h-3" />
                                  <span>Verify</span>
                                </button>
                              </>
                            ) : (
                              item.subscriptionState !== 'active' && (
                                <button
                                  type="button"
                                  disabled={actioningKey === item.mobile}
                                  onClick={() =>
                                    callRegistrationAction({
                                      action: 'activate_subscription',
                                      customerName: item.name,
                                      customerMobile: item.mobile,
                                      planName: item.plan,
                                      startDate: item.startDate,
                                      paymentAmount: item.paymentAmount,
                                      paymentState: 'payment_verified',
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Activate</span>
                                </button>
                              )
                            )}
                            {item.subscriptionState !== 'rejected' && (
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
                                      adminRemarks: 'Payment pending bank confirmation — reviewed by Admin',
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
                                      adminRemarks: 'Payment not received yet — marked Payment Failed by Admin',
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
                              <span>Receipt</span>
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
                          <>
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
                              <span>Quick Approve &amp; Notify</span>
                            </button>
                            <button
                              type="button"
                              disabled={actioningKey === item.mobile}
                              onClick={() => {
                                setVerifyItem(item);
                                setPayAmountInput(item.paymentAmount || '2499');
                                setPayRefInput(item.paymentReference || '');
                                setStartDateInput(toIsoInputDate(item.startDate, selectedDate));
                                setActivateOnVerify(true);
                              }}
                              className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <FileCheck2 className="w-3.5 h-3.5" />
                              <span>Verify &amp; Edit Receipt</span>
                            </button>
                          </>
                        ) : (
                          item.subscriptionState !== 'active' && (
                            <button
                              type="button"
                              disabled={actioningKey === item.mobile}
                              onClick={() =>
                                callRegistrationAction({
                                  action: 'activate_subscription',
                                  customerName: item.name,
                                  customerMobile: item.mobile,
                                  planName: item.plan,
                                  startDate: item.startDate,
                                  paymentAmount: item.paymentAmount,
                                  paymentState: 'payment_verified',
                                })
                              }
                              className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Activate Subscription</span>
                            </button>
                          )
                        )}
                        {item.subscriptionState !== 'rejected' && (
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
                                  adminRemarks: 'Payment pending bank confirmation — reviewed by Admin',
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
                                  adminRemarks: 'Payment not received yet — marked Payment Failed by Admin',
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
                          <span>Receipt</span>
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

      {/* Verify Payment Modal */}
      {verifyItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] max-w-md w-full p-6 border border-zinc-200 shadow-2xl space-y-4">
            <h3 className="text-base font-black font-heading text-zinc-950">
              Verify Payment: {verifyItem.name}
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Verified Paid Amount (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  value={payAmountInput}
                  onChange={(e) => setPayAmountInput(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl font-black"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  UTR / PhonePe / GPay Reference
                </label>
                <input
                  type="text"
                  value={payRefInput}
                  onChange={(e) => setPayRefInput(e.target.value)}
                  placeholder="Enter payment reference"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Subscription Start Date
                </label>
                <input
                  type="date"
                  value={startDateInput}
                  onChange={(e) => setStartDateInput(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl font-bold"
                />
              </div>
              <label className="flex items-center gap-2 font-bold text-zinc-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activateOnVerify}
                  onChange={(e) => setActivateOnVerify(e.target.checked)}
                  className="w-4 h-4 accent-[#134E26]"
                />
                <span>Also Activate Subscription immediately (starts Kitchen Prep on start date)</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVerifyItem(null)}
                className="px-4 py-2 rounded-xl bg-zinc-100 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = verifyItem;
                  setVerifyItem(null);
                  await callRegistrationAction({
                    action: 'verify_payment',
                    customerName: target.name,
                    customerMobile: target.mobile,
                    planName: target.plan,
                    requestedMeals: target.requestedMeals,
                    paymentAmount: payAmountInput,
                    paymentReference: payRefInput,
                    startDate: startDateInput,
                    activateNow: activateOnVerify,
                  });
                  const totalAmt = Number(String(payAmountInput || '0').replace(/[^0-9.]/g, '') || 0);
                  const split = splitReceiptPlanAndBoxDeposit({
                    planName: target.plan,
                    requestedMeals: target.requestedMeals,
                    totalPaid: totalAmt,
                    hasInsulatedLunchBox: target.hasInsulatedLunchBox,
                    lunchBoxDeposit: target.lunchBoxDeposit,
                  });
                  setReceiptDraft({
                    customerName: target.name,
                    customerMobile: target.mobile,
                    customerEmail: target.email,
                    customerAddress: target.address,
                    planName: target.plan,
                    requestedMeals: target.requestedMeals,
                    startDate: startDateInput,
                    planAmount: split.planAmount,
                    lunchBoxDeposit: split.lunchBoxDeposit,
                    paymentReference: payRefInput || target.paymentReference,
                  });
                  setReceiptModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black cursor-pointer"
              >
                Confirm &amp; Issue Receipt
              </button>
            </div>
          </div>
        </div>
      )}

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
    </div>
  );
};
