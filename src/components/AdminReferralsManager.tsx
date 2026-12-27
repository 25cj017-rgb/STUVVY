'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Gift,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import type { ReferralRecord, ReferralStatus } from '../lib/referralStorage';
import { isPaymentVerifiedForReferral } from '../utils/referralEngine';

interface ReferralStats {
  total: number;
  tracking: number;
  pendingApproval: number;
  approved: number;
  redeemed: number;
  totalDiscountAwarded: number;
}

interface AdminReferralsManagerProps {
  onShowToast?: (message: string) => void;
}

const ADMIN_PIN = '8825';

function formatDisplayDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const STATUS_BADGE: Record<ReferralStatus, { label: string; cls: string }> = {
  tracking_30_days: {
    label: 'Tracking 30d',
    cls: 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]',
  },
  pending_admin_approval: {
    label: 'Needs Approval',
    cls: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
  },
  approved_available: {
    label: 'Approved (₹200 Ready)',
    cls: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
  },
  redeemed: {
    label: 'Redeemed (₹200)',
    cls: 'bg-[#E6F2EB] text-[#0B261A] border-[#BBDAC9]',
  },
  rejected: {
    label: 'Rejected',
    cls: 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]',
  },
  cancelled: {
    label: 'Cancelled',
    cls: 'bg-[#F3F4F6] text-[#4B5563] border-[#E5E7EB]',
  },
};

export const AdminReferralsManager: React.FC<AdminReferralsManagerProps> = ({ onShowToast }) => {
  const [records, setRecords] = useState<ReferralRecord[]>([]);
  const [stats, setStats] = useState<ReferralStats>({
    total: 0,
    tracking: 0,
    pendingApproval: 0,
    approved: 0,
    redeemed: 0,
    totalDiscountAwarded: 0,
  });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ReferralStatus>('all');
  const [rejectModalRecord, setRejectModalRecord] = useState<ReferralRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const fetchReferrals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/referrals?adminCode=${ADMIN_PIN}`, {
        cache: 'no-store',
        headers: { 'x-admin-pin': ADMIN_PIN },
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setRecords(Array.isArray(data.records) ? data.records : []);
        if (data.stats) setStats(data.stats);
      } else {
        onShowToast?.(data?.error || 'Could not load Refer & Eat ledger');
      }
    } catch {
      onShowToast?.('Network error loading Refer & Eat records');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchReferrals();
  }, [fetchReferrals]);

  const handleDecision = async (
    record: ReferralRecord,
    decision: 'approve' | 'reject',
    reason?: string
  ) => {
    setBusyId(record.id);
    try {
      const res = await fetch('/api/referrals', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': ADMIN_PIN,
        },
        body: JSON.stringify({
          referralId: record.id,
          decision,
          reason: reason?.trim() || undefined,
          adminName: 'Stuvvy Admin',
        }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        onShowToast?.(data.message || `Referral ${decision === 'approve' ? 'approved' : 'rejected'}.`);
        setRejectModalRecord(null);
        setRejectReason('');
        await fetchReferrals();
      } else {
        onShowToast?.(data?.error || 'Action failed');
      }
    } catch {
      onShowToast?.('Failed to submit approval decision');
    } finally {
      setBusyId(null);
    }
  };

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      if (!q) return true;
      return (
        rec.referrerName.toLowerCase().includes(q) ||
        rec.referrerMobile.includes(q) ||
        rec.referrerStuvvyId.toLowerCase().includes(q) ||
        rec.friendName.toLowerCase().includes(q) ||
        rec.friendMobile.includes(q) ||
        rec.friendPlanName.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl border border-[#EAE4D7] shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FEF0C7] border border-[#E6C26B] text-[#6E470A] flex items-center justify-center shrink-0 shadow-2xs">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black text-[#0B261A]">
                  Refer &amp; Eat: ₹200 Monthly Approval Desk
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#FFF7E6] text-[#8B6215] border border-[#F5E0A8]">
                  Monthly Plans Only
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#5C5E58] mt-1">
                Friends must complete 30 active delivered service days on a verified paid Monthly plan before you approve the ₹200 credit.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchReferrals}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#EAE4D7] text-[#0B261A] text-xs font-black transition-all cursor-pointer shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Ledger</span>
          </button>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-5">
          <div className="rounded-2xl bg-[#FBF7EE] border border-[#EAE4D7] p-3.5">
            <div className="text-[11px] font-bold text-[#777B70] uppercase tracking-wider">Total Referrals</div>
            <div className="text-2xl font-black text-[#0B261A] mt-1">{stats.total}</div>
          </div>
          <div className="rounded-2xl bg-[#EEF2FF]/60 border border-[#C7D2FE] p-3.5">
            <div className="text-[11px] font-bold text-[#3730A3] uppercase tracking-wider">Tracking (&lt;30d)</div>
            <div className="text-2xl font-black text-[#3730A3] mt-1">{stats.tracking}</div>
          </div>
          <div className="rounded-2xl bg-[#FEF3C7]/70 border border-[#FCD34D] p-3.5">
            <div className="text-[11px] font-bold text-[#92400E] uppercase tracking-wider">Pending Approval</div>
            <div className="text-2xl font-black text-[#92400E] mt-1">{stats.pendingApproval}</div>
          </div>
          <div className="rounded-2xl bg-[#ECFDF5]/80 border border-[#A7F3D0] p-3.5">
            <div className="text-[11px] font-bold text-[#065F46] uppercase tracking-wider">Approved Ready</div>
            <div className="text-2xl font-black text-[#065F46] mt-1">{stats.approved}</div>
          </div>
          <div className="rounded-2xl bg-[#FEF7E4] text-[#6E470A] border border-[#E6C26B] p-3.5 col-span-2 sm:col-span-1">
            <div className="text-[11px] font-bold text-[#8C5B12] uppercase tracking-wider">Redeemed</div>
            <div className="text-2xl font-black mt-1">
              {stats.redeemed}{' '}
              <span className="text-xs font-bold text-[#4D6155]">(₹{stats.totalDiscountAwarded})</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-3xl border border-[#EAE4D7] shadow-sm p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#777B70] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Stuvvy ID, referrer name, mobile or friend..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#EAE4D7] text-sm font-medium text-[#0B261A] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#0B261A]/20"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'pending_admin_approval', label: 'Needs Approval' },
              { id: 'tracking_30_days', label: 'Tracking' },
              { id: 'approved_available', label: 'Approved' },
              { id: 'redeemed', label: 'Redeemed' },
              { id: 'rejected', label: 'Rejected' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]'
                  : 'bg-[#FAF8F2] text-[#4D6155] hover:bg-[#EFF7F1]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Records List */}
      <div className="bg-white rounded-3xl border border-[#EAE4D7] shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm font-bold text-[#777B70]">
            Evaluating live 30-day service milestones...
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="w-8 h-8 text-[#D49B35] mx-auto" />
            <div className="text-base font-black text-[#0B261A]">No Refer &amp; Eat records match this view</div>
            <p className="text-xs text-[#777B70] max-w-md mx-auto">
              When a customer checks out on a Monthly plan using a friend&apos;s Stuvvy ID (e.g. STV-2026-1234), it appears here automatically.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Aligned Referrals Table */}
            <div className="hidden lg:block overflow-x-auto bg-white">
              <table className="w-full border-collapse text-left table-fixed min-w-[940px]">
                <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                  <tr>
                    <th className="py-3 px-4 w-[20%]">Referrer</th>
                    <th className="py-3 px-3 w-[23%]">Referred Friend</th>
                    <th className="py-3 px-3 w-[22%]">30-Day Service Progress</th>
                    <th className="py-3 px-3 w-[18%]">Status &amp; Audit</th>
                    <th className="py-3 px-4 w-[17%] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE1] text-xs">
                  {filteredRecords.map((rec) => {
                    const badge = STATUS_BADGE[rec.status] || STATUS_BADGE.tracking_30_days;
                    const pct = Math.min(
                      100,
                      Math.round((rec.completedServiceDays / Math.max(1, rec.requiredServiceDays)) * 100)
                    );
                    const isBusy = busyId === rec.id;
                    const paidOk = isPaymentVerifiedForReferral(rec.paymentStatus);

                    return (
                      <tr key={rec.id} className="align-top hover:bg-[#FBF7EE]/70 transition-colors">
                        <td className="py-3.5 px-4 space-y-1">
                          <span className="inline-block text-[10px] font-black text-[#0B261A] font-mono bg-[#FFF7E6] px-2 py-0.5 rounded-md border border-[#F5E0A8]">
                            {rec.referrerStuvvyId}
                          </span>
                          <div className="text-sm font-black text-[#0B261A]">{rec.referrerName}</div>
                          <div className="text-[11px] font-mono text-[#5C5E58] tabular-nums whitespace-nowrap">
                            +91 {rec.referrerMobile}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 space-y-1">
                          <span className="inline-block text-[10px] font-bold text-[#0B261A] bg-[#E6F2EB] px-2 py-0.5 rounded-md">
                            {rec.friendPlanName}
                          </span>
                          <div className="text-sm font-black text-[#0B261A]">{rec.friendName}</div>
                          <div className="text-[11px] text-[#5C5E58] tabular-nums">
                            <span className="font-mono whitespace-nowrap">+91 {rec.friendMobile}</span>
                            {' • '}
                            <span className={paidOk ? 'text-[#065F46] font-bold' : 'text-[#B45309] font-bold'}>
                              {paidOk ? 'Payment Verified' : rec.paymentStatus || 'Payment Pending'}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 space-y-1.5 tabular-nums">
                          <div className="flex items-center justify-between text-xs font-black text-[#0B261A]">
                            <span>Service Days</span>
                            <span>
                              {rec.completedServiceDays} / {rec.requiredServiceDays}
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-[#F2E9D5] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                rec.completedServiceDays >= rec.requiredServiceDays
                                  ? 'bg-[#059669]'
                                  : 'bg-[#D49B35]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="text-[11px] text-[#777B70] flex items-center justify-between whitespace-nowrap">
                            <span>Start: {formatDisplayDate(rec.startDate)}</span>
                            <span className="font-bold text-[#0B261A]">₹{rec.discountAmount} reward</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 space-y-1.5">
                          <span className={`inline-block px-2.5 py-1 rounded-full text-[10.5px] font-black border whitespace-nowrap ${badge.cls}`}>
                            {badge.label}
                          </span>
                          {rec.approvedAt && (
                            <div className="text-[11px] text-[#065F46] font-semibold flex items-center gap-1">
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                Approved {formatDisplayDate(rec.approvedAt)} ({rec.approvedByAdmin || 'Admin'})
                              </span>
                            </div>
                          )}
                          {rec.redeemedAt && (
                            <div className="text-[11px] text-[#0B261A] font-semibold flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5 text-[#D49B35] shrink-0" />
                              <span>Redeemed {formatDisplayDate(rec.redeemedAt)}</span>
                            </div>
                          )}
                          {rec.rejectionReason && (
                            <div className="text-[11px] text-[#991B1B] font-semibold flex items-center gap-1">
                              <Ban className="w-3.5 h-3.5 shrink-0" />
                              <span>{rec.rejectionReason}</span>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex flex-col items-end gap-1.5">
                            {(rec.status === 'pending_admin_approval' || rec.status === 'tracking_30_days') && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDecision(rec, 'approve')}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-black transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#144D2E]" />
                                <span>Approve ₹200</span>
                              </button>
                            )}
                            {rec.status !== 'redeemed' && rec.status !== 'rejected' && rec.status !== 'cancelled' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setRejectModalRecord(rec);
                                  setRejectReason('');
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] text-xs font-black transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="lg:hidden divide-y divide-[#F0ECE1]">
              {filteredRecords.map((rec) => {
                const badge = STATUS_BADGE[rec.status] || STATUS_BADGE.tracking_30_days;
                const pct = Math.min(
                  100,
                  Math.round((rec.completedServiceDays / Math.max(1, rec.requiredServiceDays)) * 100)
                );
                const isBusy = busyId === rec.id;
                const paidOk = isPaymentVerifiedForReferral(rec.paymentStatus);

                return (
                  <div key={`mob-${rec.id}`} className="p-4 sm:p-5 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-black uppercase tracking-wider text-[#8B6215] bg-[#FFF7E6] px-2 py-0.5 rounded-md border border-[#F5E0A8]">
                            Referrer
                          </span>
                          <span className="text-xs font-black text-[#0B261A] font-mono">
                            {rec.referrerStuvvyId}
                          </span>
                        </div>
                        <div className="text-sm font-black text-[#0B261A]">{rec.referrerName}</div>
                        <div className="text-xs text-[#5C5E58]">+91 {rec.referrerMobile}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-black uppercase tracking-wider text-[#0B261A] bg-[#E6F2EB] px-2 py-0.5 rounded-md">
                            Referred Friend
                          </span>
                          <span className="text-[11px] font-bold text-[#5C5E58]">{rec.friendPlanName}</span>
                        </div>
                        <div className="text-sm font-black text-[#0B261A]">{rec.friendName}</div>
                        <div className="text-xs text-[#5C5E58]">
                          +91 {rec.friendMobile} •{' '}
                          <span className={paidOk ? 'text-[#065F46] font-bold' : 'text-[#B45309] font-bold'}>
                            {paidOk ? 'Payment Verified' : rec.paymentStatus || 'Payment Pending'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5 tabular-nums">
                      <div className="flex items-center justify-between text-xs font-black text-[#0B261A]">
                        <span>Service Days Completed</span>
                        <span>
                          {rec.completedServiceDays} / {rec.requiredServiceDays} days
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[#F2E9D5] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            rec.completedServiceDays >= rec.requiredServiceDays
                              ? 'bg-[#059669]'
                              : 'bg-[#D49B35]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="text-[11px] text-[#777B70] flex items-center justify-between">
                        <span>Start: {formatDisplayDate(rec.startDate)}</span>
                        <span>₹{rec.discountAmount} reward</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-[#F0ECE1]">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-black border ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {(rec.status === 'pending_admin_approval' || rec.status === 'tracking_30_days') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDecision(rec, 'approve')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-black cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve ₹200</span>
                          </button>
                        )}
                        {rec.status !== 'redeemed' && rec.status !== 'rejected' && rec.status !== 'cancelled' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setRejectModalRecord(rec);
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] text-xs font-black cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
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

      {/* Reject Confirmation Modal */}
      {rejectModalRecord && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#EAE4D7] shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Clock className="w-5 h-5 text-[#991B1B]" />
              <h3 className="text-lg font-black text-[#0B261A]">Reject Referral Credit</h3>
            </div>
            <p className="text-xs text-[#5C5E58]">
              Rejecting referral between <strong>{rejectModalRecord.referrerName}</strong> ({rejectModalRecord.referrerStuvvyId}) and{' '}
              <strong>{rejectModalRecord.friendName}</strong> will block the ₹200 discount.
            </p>
            <div>
              <label className="block text-xs font-bold text-[#0B261A] mb-1">Reason for rejection</label>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Duplicate household / Cancelled before 30 days"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D7] bg-[#FBF7EE] text-sm text-[#0B261A]"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectModalRecord(null)}
                className="px-4 py-2 rounded-xl bg-[#FBF7EE] text-[#5C5E58] text-xs font-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === rejectModalRecord.id}
                onClick={() => handleDecision(rejectModalRecord, 'reject', rejectReason)}
                className="px-4 py-2 rounded-xl bg-[#991B1B] text-white text-xs font-black cursor-pointer disabled:opacity-50"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
