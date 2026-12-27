'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Star,
  Gift,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Search,
  History,
  SlidersHorizontal,
} from 'lucide-react';
import type { LoyaltyCalculationResult } from '../lib/loyaltyEngine';
import type { LoyaltyAuditEntry, LoyaltyRewardClaim } from '../lib/loyaltyStorage';

interface AdminLoyaltyRow {
  name: string;
  mobile: string;
  plan: string;
  paymentStatus: string;
  startDate: string;
  loyalty: LoyaltyCalculationResult;
  claims: LoyaltyRewardClaim[];
}

interface AdminLoyaltyManagerProps {
  onShowToast?: (msg: string) => void;
}

export const AdminLoyaltyManager: React.FC<AdminLoyaltyManagerProps> = ({ onShowToast }) => {
  const [directory, setDirectory] = useState<AdminLoyaltyRow[]>([]);
  const [auditLog, setAuditLog] = useState<LoyaltyAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'eligible' | 'claimed' | 'lost' | 'excluded'>('all');

  const [adjustTarget, setAdjustTarget] = useState<AdminLoyaltyRow | null>(null);
  const [adjustDelta, setAdjustDelta] = useState<number>(1);
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustAdminName, setAdjustAdminName] = useState('Stuvvy Admin');
  const [submitting, setSubmitting] = useState(false);

  const fetchDirectory = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/loyalty?adminCode=8825', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success) {
        setDirectory(Array.isArray(data.directory) ? data.directory : []);
        setAuditLog(Array.isArray(data.auditLog) ? data.auditLog : []);
      } else {
        onShowToast?.(data?.error || 'Could not load loyalty directory');
      }
    } catch {
      onShowToast?.('Failed to fetch loyalty directory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDirectory();
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return directory.filter((row) => {
      if (q && !row.name.toLowerCase().includes(q) && !row.mobile.includes(q)) return false;
      if (filterMode === 'eligible') return row.loyalty.isEligibleForFourthMonthReward;
      if (filterMode === 'claimed') return row.claims.length > 0;
      if (filterMode === 'lost') return Boolean(row.loyalty.lostEligibilityReason);
      if (filterMode === 'excluded') return !row.loyalty.currentPlanIsMonthly;
      return true;
    });
  }, [directory, search, filterMode]);

  const handleVerifyOrRedeem = async (
    row: AdminLoyaltyRow,
    claimId: string,
    action: 'verify_claim' | 'redeem_claim'
  ) => {
    try {
      const res = await fetch('/api/loyalty', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          mobile: row.mobile,
          claimId,
          adminCode: '8825',
          adminName: 'Stuvvy Admin',
        }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        onShowToast?.(
          action === 'verify_claim'
            ? `Verified Free Meal Pass ${claimId} for ${row.name}`
            : `Marked ${claimId} as Redeemed for ${row.name}`
        );
        await fetchDirectory();
      } else {
        onShowToast?.(data?.error || 'Action failed');
      }
    } catch {
      onShowToast?.('Network error updating claim');
    }
  };

  const handleSubmitManualAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    if (adjustReason.trim().length < 5) {
      onShowToast?.('Please enter an explicit audit reason (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/loyalty', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'manual_adjust_stars',
          mobile: adjustTarget.mobile,
          customerName: adjustTarget.name,
          delta: adjustDelta,
          reason: adjustReason.trim(),
          adminName: adjustAdminName.trim() || 'Stuvvy Admin',
          adminCode: '8825',
        }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        onShowToast?.(`Audited loyalty adjustment recorded for ${adjustTarget.name}`);
        setAdjustTarget(null);
        setAdjustReason('');
        await fetchDirectory();
      } else {
        onShowToast?.(data?.error || 'Failed to save adjustment');
      }
    } catch {
      onShowToast?.('Network error saving adjustment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* KPI OVERVIEW */}
      <div className="bg-white border border-[#E4D9C5] rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F2E9D5] pb-4">
          <div>
            <h2 className="text-xl font-bold font-heading text-[#0B261A] flex items-center gap-2">
              <Star className="w-5 h-5 text-[#D49B35] fill-[#D49B35]" />
              <span>Loyalty Rewards Ledger</span>
            </h2>
            <p className="text-xs text-[#777B70]">
              Only consecutive paid Monthly plans earn loyalty stars. Historical payment &amp; plan records stay immutable.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchDirectory}
            className="px-3.5 py-2 rounded-xl bg-[#F2E9D5] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-extrabold text-[#0B261A] inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-center"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Ledger</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-[#F2E9D5] border border-[#E4D9C5]">
            <div className="text-[10px] font-black uppercase text-[#777B70]">Monthly Star Holders</div>
            <div className="text-xl font-black font-heading text-[#0B261A] mt-0.5">
              {directory.filter((d) => d.loyalty.totalStarsEarned > 0).length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#F2E9D5] border border-[#D49B35]/40">
            <div className="text-[10px] font-black uppercase text-[#7A1F28]">Reward Eligible (3+ Mo)</div>
            <div className="text-xl font-black font-heading text-[#0B261A] mt-0.5">
              {directory.filter((d) => d.loyalty.isEligibleForFourthMonthReward).length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-[10px] font-black uppercase text-emerald-800">Claims Logged</div>
            <div className="text-xl font-black font-heading text-emerald-950 mt-0.5">
              {directory.reduce((s, d) => s + d.claims.length, 0)}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-red-50/70 border border-red-200">
            <div className="text-[10px] font-black uppercase text-red-700">Streak Interrupted</div>
            <div className="text-xl font-black font-heading text-red-900 mt-0.5">
              {directory.filter((d) => Boolean(d.loyalty.lostEligibilityReason)).length}
            </div>
          </div>
        </div>

        {/* SEARCH + FILTER PILLS */}
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#777B70] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer name or mobile number..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold text-[#252820] focus:outline-none focus:border-[#82CAA0]"
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {([
              { id: 'all', label: 'All' },
              { id: 'eligible', label: 'Reward Eligible' },
              { id: 'claimed', label: 'Claimed Passes' },
              { id: 'lost', label: 'Lost Streak' },
              { id: 'excluded', label: 'Weekly / Daily' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer transition-colors ${
                  filterMode === tab.id
                    ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]'
                    : 'bg-[#F2E9D5] text-[#252820] border border-[#E4D9C5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* CUSTOMER LOYALTY DIRECTORY */}
      <div className="bg-white border border-[#E4D9C5] rounded-2xl p-5 sm:p-6 shadow-sm space-y-3">
        {loading ? (
          <div className="py-10 text-center text-xs font-bold text-[#777B70]">Loading customer loyalty progress...</div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#777B70]">No matching customer loyalty records.</div>
        ) : (
          filtered.map((row) => (
            <div
              key={`${row.name}-${row.mobile}`}
              className="p-4 rounded-2xl border border-[#E4D9C5] bg-[#F2E9D5]/50 space-y-3"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* 1. Customer */}
                <div className="lg:col-span-3 space-y-1 min-w-0">
                  <div className="font-heading text-base font-bold text-[#0B261A] truncate">{row.name}</div>
                  <div className="text-xs font-mono text-[#777B70]">+91 {row.mobile}</div>
                  <span
                    className={`inline-block text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                      row.loyalty.currentPlanIsMonthly
                        ? 'bg-[#F2E9D5] text-[#0B261A] border border-[#D49B35]/40'
                        : 'bg-zinc-200 text-zinc-700'
                    }`}
                  >
                    {row.plan} ({row.paymentStatus})
                  </span>
                </div>

                {/* 2. Stars & Consecutive Progress */}
                <div className="lg:col-span-3 space-y-1 min-w-0">
                  <div className="text-[10px] font-black uppercase text-[#777B70]">Loyalty Progress</div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black">
                      <Star className="w-3.5 h-3.5 fill-[#D49B35] text-[#D49B35]" />
                      <span>{row.loyalty.totalStarsEarned} / 12</span>
                    </span>
                    <span className="text-xs font-bold text-[#252820]">
                      {row.loyalty.consecutiveMonthlyPeriods} consec. mo
                    </span>
                  </div>
                  {row.loyalty.isEligibleForFourthMonthReward ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">
                      <Gift className="w-3 h-3" />
                      <span>4th Month Free Eligible</span>
                    </span>
                  ) : !row.loyalty.currentPlanIsMonthly ? (
                    <span className="inline-block text-[10px] font-bold text-zinc-500">
                      Not Eligible (Weekly/Daily excluded)
                    </span>
                  ) : null}
                  {row.loyalty.lostEligibilityReason && (
                    <div className="text-[11px] font-semibold text-[#7A1F28] flex items-start gap-1">
                      <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                      <span>{row.loyalty.lostEligibilityReason}</span>
                    </div>
                  )}
                </div>

                {/* 3. Monthly History Breakdown */}
                <div className="lg:col-span-4 space-y-1 min-w-0">
                  <div className="text-[10px] font-black uppercase text-[#777B70]">Evaluated Plan History</div>
                  <div className="space-y-1">
                    {row.loyalty.evaluatedPeriods.length === 0 ? (
                      <span className="text-[11px] text-[#777B70] italic">No verified period history</span>
                    ) : (
                      row.loyalty.evaluatedPeriods.map((p, idx) => (
                        <div
                          key={idx}
                          className="text-[11px] px-2.5 py-1 rounded-lg bg-white border border-[#E4D9C5] flex items-center justify-between gap-2"
                        >
                          <span className="font-bold text-[#252820] truncate">
                            {p.planName} ({p.startDateStr}–{p.endDateStr})
                          </span>
                          <span
                            className={`text-[10px] font-black shrink-0 ${
                              p.qualifiesForStar ? 'text-emerald-700' : 'text-[#7A1F28]'
                            }`}
                          >
                            {p.qualifiesForStar ? `+${p.starsAwarded}★` : '0★'}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* 4. Claims & Audited Adjustment */}
                <div className="lg:col-span-2 flex flex-col gap-1.5 items-stretch">
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustTarget(row);
                      setAdjustDelta(1);
                      setAdjustReason('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[11px] font-extrabold text-[#0B261A] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>Audit Adjust</span>
                  </button>
                </div>
              </div>

              {/* CLAIMED / REDEEMED PASSES FOR THIS CUSTOMER */}
              {row.claims.length > 0 && (
                <div className="pt-2 border-t border-[#E4D9C5] space-y-1.5">
                  {row.claims.map((cl) => (
                    <div
                      key={cl.claimId}
                      className="p-2.5 rounded-xl bg-white border border-[#D49B35]/40 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <span className="font-mono font-black text-[#0B261A]">
                          {cl.claimId} • Milestone #{cl.milestoneNumber} • Status: {cl.status.toUpperCase()}
                        </span>
                        <span className="text-[11px] text-[#777B70] block">
                          Valid {cl.validFrom} to {cl.validUntil}
                          {cl.verifiedByAdmin ? ` • Verified by ${cl.verifiedByAdmin}` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!cl.verifiedByAdmin && cl.status === 'claimed' && (
                          <button
                            type="button"
                            onClick={() => handleVerifyOrRedeem(row, cl.claimId, 'verify_claim')}
                            className="px-2.5 py-1 rounded-lg bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                          >
                            <ShieldCheck className="w-3 h-3" />
                            <span>Verify Claim</span>
                          </button>
                        )}
                        {cl.status !== 'redeemed' && (
                          <button
                            type="button"
                            onClick={() => handleVerifyOrRedeem(row, cl.claimId, 'redeem_claim')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Mark Redeemed</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* IMMUTABLE LOYALTY AUDIT TRAIL */}
      <div className="bg-white border border-[#E4D9C5] rounded-2xl p-6 shadow-sm space-y-3">
        <h3 className="text-base font-bold font-heading text-[#0B261A] flex items-center gap-2">
          <History className="w-4 h-4 text-[#D49B35]" />
          <span>Loyalty Audit Ledger</span>
        </h3>
        {auditLog.length === 0 ? (
          <p className="text-xs text-[#777B70]">No loyalty claims, verifications, or manual adjustments logged yet.</p>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-[#E4D9C5] bg-white">
              <table className="w-full border-collapse text-left table-fixed min-w-[760px]">
                <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                  <tr>
                    <th className="py-2.5 px-4 w-[28%]">Subscriber</th>
                    <th className="py-2.5 px-3 w-[25%]">Action &amp; Admin</th>
                    <th className="py-2.5 px-3 w-[19%]">Stars Change</th>
                    <th className="py-2.5 px-4 w-[28%]">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9D5] text-xs">
                  {auditLog.slice(0, 25).map((entry) => (
                    <tr key={entry.id} className="align-top hover:bg-[#FBF7EE]/70 transition-colors">
                      <td className="py-3 px-4 font-bold text-[#0B261A]">
                        <div>{entry.customerName}</div>
                        <div className="text-[#777B70] font-mono text-[10px] whitespace-nowrap tabular-nums">({entry.customerMobile})</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[#7A1F28] uppercase font-bold">
                        {entry.action.replace(/_/g, ' ')}
                        {entry.adminName ? ` • ${entry.adminName}` : ''}
                      </td>
                      <td className="py-3 px-3 text-[#252820] tabular-nums whitespace-nowrap">
                        {entry.previousValue} <span className="text-zinc-400">➔</span> <strong>{entry.newValue}</strong>
                      </td>
                      <td className="py-3 px-4 text-[#777B70] italic break-words">{entry.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden space-y-2">
              {auditLog.slice(0, 25).map((entry) => (
                <div
                  key={`mob-${entry.id}`}
                  className="p-3 rounded-xl bg-[#F2E9D5] border border-[#E4D9C5] space-y-1 text-xs"
                >
                  <div className="font-bold text-[#0B261A]">
                    {entry.customerName} <span className="text-[#777B70] font-mono text-[10px]">({entry.customerMobile})</span>
                  </div>
                  <div className="font-mono text-[11px] text-[#7A1F28] uppercase font-bold">
                    {entry.action.replace(/_/g, ' ')}
                    {entry.adminName ? ` • ${entry.adminName}` : ''}
                  </div>
                  <div className="text-[#252820] tabular-nums">
                    {entry.previousValue} ➔ <strong>{entry.newValue}</strong>
                  </div>
                  <div className="text-[#777B70] italic">{entry.reason}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* AUDITED MANUAL ADJUSTMENT MODAL */}
      {adjustTarget && (
        <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitManualAdjustment}
            className="bg-white border border-[#E4D9C5] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-left"
          >
            <h3 className="text-lg font-heading font-bold text-[#0B261A]">
              Audited Star Adjustment: {adjustTarget.name}
            </h3>
            <p className="text-xs text-[#777B70]">
              Historical subscription and payment records remain untouched. Every manual star adjustment requires admin identity and reason.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-black uppercase text-[#777B70] mb-1">Admin Identity *</label>
                <input
                  type="text"
                  required
                  value={adjustAdminName}
                  onChange={(e) => setAdjustAdminName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-[#777B70] mb-1">Star Delta *</label>
                <input
                  type="number"
                  min={-12}
                  max={12}
                  required
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase text-[#777B70] mb-1">Audit Reason *</label>
              <textarea
                rows={3}
                required
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="Explicit reason for loyalty star adjustment..."
                className="w-full px-3 py-2 rounded-xl bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-medium"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="px-4 py-2 rounded-xl bg-[#F2E9D5] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-extrabold cursor-pointer"
              >
                {submitting ? 'Saving...' : 'Save Audited Adjustment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
