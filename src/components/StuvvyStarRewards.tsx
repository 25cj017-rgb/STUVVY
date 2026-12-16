'use client';

import React, { useState } from 'react';
import {
  Star,
  Gift,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  Clock,
  Sparkles,
} from 'lucide-react';
import type { LoyaltyCalculationResult } from '../lib/loyaltyEngine';
import type { LoyaltyRewardClaim } from '../lib/loyaltyStorage';
import { formatDisplayDate, parseDateFlexible } from '../utils/subscriptionUtils';

interface StuvvyStarRewardsProps {
  mobileNumber: string;
  loyalty: LoyaltyCalculationResult | null;
  claims: LoyaltyRewardClaim[];
  onClaimSuccess?: (updatedClaims: LoyaltyRewardClaim[]) => void;
}

export const StuvvyStarRewards: React.FC<StuvvyStarRewardsProps> = ({
  mobileNumber,
  loyalty,
  claims = [],
  onClaimSuccess,
}) => {
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [claimSuccessMsg, setClaimSuccessMsg] = useState('');

  const earnedStars = loyalty ? loyalty.totalStarsEarned : 0;
  const consecutiveMonthly = loyalty ? loyalty.consecutiveMonthlyPeriods : 0;
  const isMonthly = loyalty ? loyalty.currentPlanIsMonthly : false;
  const isEligible = Boolean(loyalty?.isEligibleForFourthMonthReward);
  const milestoneUnlocked = loyalty?.activeMilestoneUnlocked || null;

  const existingMilestoneClaim = milestoneUnlocked
    ? claims.find((c) => c.milestoneNumber === milestoneUnlocked && c.status !== 'expired')
    : null;

  const handleClaimReward = async () => {
    setClaimError('');
    setClaimSuccessMsg('');
    setClaiming(true);
    try {
      const res = await fetch('/api/loyalty', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'claim_reward',
          mobile: mobileNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setClaimError(data?.error || 'Could not claim Free Meal Pass right now.');
        return;
      }
      setClaimSuccessMsg(
        `Free Meal Pass ${data.claim.claimId} claimed! Valid from ${data.claim.validFrom} to ${data.claim.validUntil}.`
      );
      if (onClaimSuccess && Array.isArray(data.claims)) {
        onClaimSuccess(data.claims);
      }
    } catch {
      setClaimError('Network error while claiming Free Meal Pass.');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto select-none space-y-4 text-left">
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EFE8D8] shadow-xs space-y-4">
        {/* HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8D8] pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#C69A45]" />
            <h4 className="text-base font-heading font-bold text-[#183B2B]">
              12-Star Monthly Loyalty Tracker
            </h4>
          </div>
          <span className="text-[11px] font-extrabold px-3 py-1 rounded-full bg-[#183B2B] text-white">
            {earnedStars} of 12 Stars Earned
          </span>
        </div>

        {/* 12 SEPARATE STARS */}
        <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 sm:gap-2">
          {Array.from({ length: 12 }, (_, idx) => {
            const starNum = idx + 1;
            const isFilled = starNum <= earnedStars;
            const isMilestone = starNum === 4 || starNum === 8 || starNum === 12;
            return (
              <div
                key={starNum}
                className={`relative flex flex-col items-center justify-center p-1.5 rounded-xl border ${
                  isFilled
                    ? 'bg-[#EFE8D8] border-[#183B2B] text-[#183B2B]'
                    : isMilestone
                    ? 'bg-[#F7F3E9] border-dashed border-[#C69A45] text-[#873F2B]'
                    : 'bg-[#F7F3E9]/60 border-[#EFE8D8] text-[#777B70]'
                }`}
                title={`Star ${starNum}${isMilestone ? ' — Free Month Reward Milestone' : ''}`}
              >
                {isMilestone && (
                  <span
                    className={`text-[6.5px] font-black uppercase px-1 rounded mb-0.5 whitespace-nowrap ${
                      isFilled ? 'bg-[#183B2B] text-[#C69A45]' : 'bg-[#C69A45]/20 text-[#873F2B]'
                    }`}
                  >
                    {starNum === 4 ? '4 FREE' : starNum === 8 ? '8 FREE' : '12 FREE'}
                  </span>
                )}
                <Star
                  className={`w-4 h-4 ${
                    isFilled ? 'fill-[#183B2B] text-[#183B2B]' : 'text-[#777B70]/50'
                  }`}
                />
                <span className="text-[8.5px] font-bold mt-0.5 font-mono">#{starNum}</span>
              </div>
            );
          })}
        </div>

        {/* ELIGIBILITY PROGRESS & STRICT RULE NOTICE */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#F7F3E9] border border-[#EFE8D8] space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#777B70]">
              Consecutive Monthly Progress
            </div>
            <div className="font-extrabold text-[#183B2B]">
              {isMonthly
                ? `${consecutiveMonthly} consecutive paid Monthly cycle(s)`
                : `Current Plan: ${loyalty?.currentPlanName || 'Weekly / Daily'}`}
            </div>
            <div className="text-[11px] text-[#777B70]">
              {!isMonthly
                ? 'Weekly & Daily plans do not earn monthly loyalty stars.'
                : loyalty?.starsNeededForNextReward
                ? `Complete ${loyalty.starsNeededForNextReward} more consecutive paid Monthly cycle(s) for Free Meal Pass.`
                : '3 consecutive paid Monthly subscriptions completed — 4th Month Free Meal Pass eligible!'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F7F3E9] border border-[#EFE8D8] space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#777B70]">
              Free Meal Pass Status
            </div>
            <div className="font-extrabold text-[#873F2B]">
              {existingMilestoneClaim
                ? existingMilestoneClaim.status === 'redeemed'
                  ? `Redeemed (${existingMilestoneClaim.claimId})`
                  : existingMilestoneClaim.verifiedByAdmin
                  ? `Claimed & Admin Verified (${existingMilestoneClaim.claimId})`
                  : `Claimed — Awaiting Admin Verification`
                : isEligible
                ? `Unlocked! Eligible to Claim Milestone #${milestoneUnlocked}`
                : 'Not Yet Eligible'}
            </div>
            {loyalty?.lostEligibilityReason && (
              <div className="text-[11px] text-[#873F2B] font-semibold">
                {loyalty.lostEligibilityReason}
              </div>
            )}
          </div>
        </div>

        {/* CLAIM FEEDBACK MESSAGES */}
        {claimError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{claimError}</span>
          </div>
        )}
        {claimSuccessMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{claimSuccessMsg}</span>
          </div>
        )}

        {/* CLAIM REWARD ACTION (ONLY FOR ELIGIBLE MONTHLY CUSTOMERS WITHOUT DUPLICATE CLAIM) */}
        {isEligible && !existingMilestoneClaim && (
          <div className="p-4 rounded-2xl bg-[#183B2B] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-black text-[#C69A45] uppercase tracking-wider">
                <Gift className="w-4 h-4" />
                <span>Reward Unlocked — Milestone #{milestoneUnlocked}</span>
              </div>
              <p className="text-xs text-[#EFE8D8]">
                You completed 3 consecutive paid Monthly cycles. Claim your 4th-month Free Meal Pass now.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClaimReward}
              disabled={claiming}
              className="px-4 py-2.5 rounded-xl bg-[#C69A45] hover:bg-[#b58a38] text-[#183B2B] font-black text-xs cursor-pointer shrink-0 whitespace-nowrap"
            >
              {claiming ? 'Claiming...' : 'Claim Free Meal Pass'}
            </button>
          </div>
        )}

        {/* CLAIMS & REDEMPTION HISTORY */}
        {claims.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-[#EFE8D8]">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#777B70]">
              Claimed &amp; Redeemed Free Meal Passes
            </div>
            <div className="space-y-2">
              {claims.map((cl) => (
                <div
                  key={cl.claimId}
                  className="p-3 rounded-xl bg-[#F7F3E9] border border-[#EFE8D8] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-mono font-black text-[#183B2B]">
                      {cl.claimId} • Milestone #{cl.milestoneNumber}
                    </div>
                    <div className="text-[11px] text-[#777B70] inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>
                        Claimed {formatDisplayDate(parseDateFlexible(cl.claimedAt))} • Valid{' '}
                        {formatDisplayDate(parseDateFlexible(cl.validFrom))} to{' '}
                        {formatDisplayDate(parseDateFlexible(cl.validUntil))}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                        cl.status === 'redeemed'
                          ? 'bg-emerald-100 text-emerald-900'
                          : cl.status === 'expired'
                          ? 'bg-zinc-200 text-zinc-700'
                          : 'bg-[#C69A45]/25 text-[#183B2B]'
                      }`}
                    >
                      {cl.status}
                    </span>
                    {cl.verifiedByAdmin && (
                      <span className="text-[10px] font-bold text-[#183B2B] inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded-full border border-[#EFE8D8]">
                        <ShieldCheck className="w-3 h-3 text-[#183B2B]" />
                        <span>Verified</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
