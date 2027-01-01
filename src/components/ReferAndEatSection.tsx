'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Gift,
  Copy,
  Check,
  MessageSquare,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  Users,
  ShieldCheck,
  ArrowRight,
  Link2,
} from 'lucide-react';
import { getCustomerStuvvyId } from '../utils/referralEngine';
import type { ReferralRecord } from '../lib/referralStorage';

interface ReferAndEatSectionProps {
  customerMobile?: string;
  customerName?: string;
  isGuestUser?: boolean;
  onOpenLogin?: () => void;
  onNavigateToPlans?: () => void;
}

export const ReferAndEatSection: React.FC<ReferAndEatSectionProps> = ({
  customerMobile,
  customerName,
  isGuestUser = false,
  onOpenLogin,
  onNavigateToPlans,
}) => {
  const myStuvvyId = getCustomerStuvvyId(customerMobile);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [approvedCredits, setApprovedCredits] = useState(0);
  const [availableDiscount, setAvailableDiscount] = useState(0);
  const [totalSaved, setTotalSaved] = useState(0);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const referralShareUrl = `https://www.stuvvy.in/plans?ref=${encodeURIComponent(myStuvvyId)}`;

  const loadReferrals = useCallback(async () => {
    const clean = (customerMobile || '').replace(/\D/g, '').slice(-10);
    if (!clean || isGuestUser) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/referrals?mobile=${encodeURIComponent(clean)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (data?.success) {
        setReferrals(Array.isArray(data.referrals) ? data.referrals : []);
        setApprovedCredits(Number(data.approvedCreditsCount || 0));
        setAvailableDiscount(Number(data.availableDiscountAmount || 0));
        setTotalSaved(Number(data.totalSaved || 0));
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, [customerMobile, isGuestUser]);

  useEffect(() => {
    loadReferrals();
  }, [loadReferrals]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(myStuvvyId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(referralShareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {}
  };

  const whatsappInviteUrl = `https://wa.me/?text=${encodeURIComponent(
    `Hey! I enjoy healthy, homestyle South Indian meals from Stuvvy every day. Use my Stuvvy Referral ID *${myStuvvyId}* or subscribe directly via my link: ${referralShareUrl} — once you complete 30 active meal days on a Monthly Plan, I earn a ₹200 discount after Admin verification.`
  )}`;

  const renderStatusPill = (status: ReferralRecord['status']) => {
    switch (status) {
      case 'approved_available':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3 h-3" />
            <span>Approved • ₹200 Ready</span>
          </span>
        );
      case 'pending_admin_approval':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300">
            <Clock className="w-3 h-3" />
            <span>30 Days Done • Pending Admin Approval</span>
          </span>
        );
      case 'redeemed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#ECFDF5] text-[#0F4F2B] border border-[#BBF7D0]">
            <Gift className="w-3 h-3" />
            <span>Redeemed ₹200</span>
          </span>
        );
      case 'rejected':
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-red-50 text-red-700 border border-red-200">
            <XCircle className="w-3 h-3" />
            <span>{status === 'cancelled' ? 'Friend Cancelled' : 'Not Eligible'}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#FBF7EE] text-[#0B261A] border border-[#E4D9C5]">
            <Clock className="w-3 h-3 text-[#D49B35]" />
            <span>Tracking 30 Days</span>
          </span>
        );
    }
  };

  if (isGuestUser) {
    return (
      <div className="bg-white border border-[#E4D9C5] rounded-2xl p-6 sm:p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] text-[#0F4F2B] mx-auto flex items-center justify-center">
          <Gift className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-black font-heading text-[#0B261A]">
          Sign In to Unlock Your Refer &amp; Eat Stuvvy ID
        </h3>
        <p className="text-xs text-[#525B55] max-w-md mx-auto">
          Sign in with your mobile OTP to view your unique Stuvvy Referral ID, share it with friends subscribing to Monthly Plans, and track ₹200 rewards.
        </p>
        {onOpenLogin && (
          <button
            type="button"
            onClick={onOpenLogin}
            className="px-5 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-black cursor-pointer"
          >
            Sign In with OTP
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5 text-left">
      {/* HERO REFERRAL CODE CARD (100% LIGHT) */}
      <div className="bg-gradient-to-br from-[#EDF7F0] via-[#FAF8F2] to-[#FEF7E4] text-[#1A3B2A] rounded-3xl p-6 sm:p-8 border border-[#CBE2D3] shadow-sm space-y-5 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF0C7] border border-[#E6C26B] text-[#6E470A] text-[10px] font-black uppercase tracking-wider">
              <Gift className="w-3.5 h-3.5" />
              <span>Refer &amp; Eat • Monthly Plan Reward</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-black font-heading text-[#144D2E]">
              Refer a Friend &amp; Earn ₹200 Off Your Next Monthly Order
            </h2>
            <p className="text-xs text-[#3F5C4B] leading-relaxed">
              Share your unique Stuvvy ID ({myStuvvyId}) with friends. When your friend joins a{' '}
              <strong>Monthly Plan</strong> using your Stuvvy ID and completes{' '}
              <strong>30 active service days</strong>, Admin approves your <strong>₹200 discount</strong>!
            </p>
          </div>

          <div className="bg-white border border-[#C6E1CF] rounded-2xl p-4 sm:min-w-[240px] space-y-2.5 shrink-0 shadow-2xs">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#8C5B12]">
              Your Unique Referral ID
            </div>
            <div className="font-mono text-xl sm:text-2xl font-black text-[#144D2E] tracking-wider">
              {myStuvvyId}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="flex-1 px-3 py-2 rounded-xl bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] text-[#1A3B2A] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy ID'}</span>
              </button>
              <a
                href={whatsappInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 px-3 py-2 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            </div>
            <button
              type="button"
              onClick={handleCopyLink}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F2] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#0B261A] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#144D2E]" /> : <Link2 className="w-3.5 h-3.5 text-[#144D2E]" />}
              <span>{copiedLink ? 'Referral Link Copied!' : 'Copy Referral Link'}</span>
            </button>
          </div>
        </div>

        {/* 3 KPI PILLS */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#D2E4D8]">
          <div className="rounded-2xl bg-white px-4 py-3 border border-[#D4E6DA]">
            <div className="text-[10px] font-bold uppercase text-[#5A6D61]">Approved Discount Ready</div>
            <div className="text-lg font-black text-[#8C5B12] mt-0.5">
              ₹{availableDiscount.toLocaleString('en-IN')}{' '}
              <span className="text-xs font-semibold text-[#4D6155]">
                ({approvedCredits} credit{approvedCredits === 1 ? '' : 's'})
              </span>
            </div>
          </div>
          <div className="rounded-2xl bg-white px-4 py-3 border border-[#D4E6DA]">
            <div className="text-[10px] font-bold uppercase text-[#5A6D61]">Friends Referred</div>
            <div className="text-lg font-black text-[#144D2E] mt-0.5">{referrals.length}</div>
          </div>
          <div className="rounded-2xl bg-white px-4 py-3 border border-[#D4E6DA]">
            <div className="text-[10px] font-bold uppercase text-[#5A6D61]">Total Discount Earned</div>
            <div className="text-lg font-black text-[#1F7A47] mt-0.5">₹{totalSaved.toLocaleString('en-IN')}</div>
          </div>
        </div>

        {approvedCredits > 0 && onNavigateToPlans && (
          <div className="p-3.5 rounded-2xl bg-white text-[#1A3B2A] border border-[#96D4AE] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-xs font-extrabold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#227347] shrink-0" />
              <span>
                You have an Admin-approved ₹200 discount! Apply it on your next Monthly Plan checkout.
              </span>
            </div>
            <button
              type="button"
              onClick={onNavigateToPlans}
              className="px-4 py-2 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-center"
            >
              <span>Redeem on Monthly Plan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* HOW REFER & EAT WORKS (RULES SUMMARY) */}
      <div className="bg-white border border-[#E4D9C5] rounded-2xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#0B261A]">
          <ShieldCheck className="w-4 h-4 text-[#0F4F2B]" />
          <span>Refer &amp; Eat Rules (Monthly Plan Exclusivity)</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-1">
            <div className="font-black text-[#0B261A]">Friend Uses Your Stuvvy ID</div>
            <p className="text-[#525B55] leading-relaxed">
              Your friend enters <strong>{myStuvvyId}</strong> while checking out a <strong>Monthly Plan</strong> (Daily &amp; Weekly plans are excluded).
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-1">
            <div className="font-black text-[#0B261A]">Completes 30 Service Days</div>
            <p className="text-[#525B55] leading-relaxed">
              Your friend completes <strong>30 delivered meal days</strong> without cancelling (paused days extend until 30 active days finish).
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-1">
            <div className="font-black text-[#0B261A]">Admin Approval → ₹200 Off</div>
            <p className="text-[#525B55] leading-relaxed">
              Once Admin verifies and approves the milestone, <strong>₹200 discount</strong> unlocks automatically for your next Monthly order.
            </p>
          </div>
        </div>
      </div>

      {/* TRACK REFERRED FRIENDS */}
      <div className="bg-white border border-[#E4D9C5] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#0B261A]" />
            <h3 className="text-base font-black font-heading text-[#0B261A]">
              Your Referral Tracker ({referrals.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={loadReferrals}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold text-[#0B261A] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {referrals.length === 0 ? (
          <div className="py-8 text-center space-y-2 border border-dashed border-[#E4D9C5] rounded-2xl bg-[#FBF7EE]/60">
            <Gift className="w-7 h-7 text-[#D49B35] mx-auto" />
            <div className="text-sm font-black text-[#0B261A]">No friends linked yet</div>
            <p className="text-xs text-[#525B55] max-w-md mx-auto">
              Share your Stuvvy ID <strong>{myStuvvyId}</strong> with a friend on WhatsApp. As soon as they subscribe to a Monthly Plan, their 30-day progress appears right here!
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Aligned Referral Tracking Table */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-[#E4D9C5] bg-white">
              <table className="w-full border-collapse text-left table-auto min-w-[680px]">
                <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                  <tr>
                    <th className="py-3 px-4 w-[28%]">Referred Friend</th>
                    <th className="py-3 px-3 w-[24%]">Plan &amp; Payment</th>
                    <th className="py-3 px-3 w-[28%]">30-Day Progress</th>
                    <th className="py-3 px-4 w-[20%] text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9D5] text-xs">
                  {referrals.map((ref) => {
                    const pct = Math.min(
                      100,
                      Math.round((ref.completedServiceDays / (ref.requiredServiceDays || 30)) * 100)
                    );
                    return (
                      <tr key={ref.id} className="align-top hover:bg-[#FBF7EE]/65 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="text-sm font-black text-[#0B261A]">{ref.friendName}</div>
                          <div className="text-[11px] font-mono text-[#525B55] tabular-nums whitespace-nowrap">
                            +91 {ref.friendMobile}
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-bold text-[#0B261A]">{ref.friendPlanName}</div>
                          <div className="text-[11px] text-[#525B55]">
                            Payment: <strong>{ref.paymentStatus}</strong>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 space-y-1.5 tabular-nums">
                          <div className="flex items-center justify-between text-[11px] font-bold text-[#0B261A]">
                            <span>Service Days</span>
                            <span>
                              {Math.min(ref.completedServiceDays, ref.requiredServiceDays)} / {ref.requiredServiceDays} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[#F2E9D5] overflow-hidden">
                            <div
                              style={{ width: `${pct}%` }}
                              className={`h-full rounded-full transition-all ${
                                ref.status === 'approved_available' || ref.status === 'redeemed'
                                  ? 'bg-emerald-600'
                                  : ref.status === 'cancelled' || ref.status === 'rejected'
                                  ? 'bg-red-400'
                                  : 'bg-[#D49B35]'
                              }`}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right">{renderStatusPill(ref.status)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {referrals.map((ref) => {
                const pct = Math.min(
                  100,
                  Math.round((ref.completedServiceDays / (ref.requiredServiceDays || 30)) * 100)
                );
                return (
                  <div
                    key={`mob-${ref.id}`}
                    className="p-4 rounded-2xl border border-[#E4D9C5] bg-[#FBF7EE] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-black text-[#0B261A]">
                          {ref.friendName}{' '}
                          <span className="text-xs font-semibold text-[#525B55] whitespace-nowrap">
                            (+91 {ref.friendMobile})
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-[#525B55]">
                          Plan: <strong>{ref.friendPlanName}</strong> • Payment: <strong>{ref.paymentStatus}</strong>
                        </div>
                      </div>
                      {renderStatusPill(ref.status)}
                    </div>
                    <div className="space-y-1 tabular-nums">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#0B261A]">
                        <span>Active Service Days Progress</span>
                        <span>
                          {Math.min(ref.completedServiceDays, ref.requiredServiceDays)} / {ref.requiredServiceDays} days ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white border border-[#E4D9C5] overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full transition-all ${
                            ref.status === 'approved_available' || ref.status === 'redeemed'
                              ? 'bg-emerald-600'
                              : ref.status === 'cancelled' || ref.status === 'rejected'
                              ? 'bg-red-400'
                              : 'bg-[#D49B35]'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
