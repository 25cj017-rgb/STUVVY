'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  ShieldCheck,
  Copy,
  Check,
  RotateCcw,
  Star,
  Phone,
  Ban,
  Sparkles,
} from 'lucide-react';
import type { LoyaltyCalculationResult } from '../lib/loyaltyEngine';
import type { LoyaltyRewardClaim } from '../lib/loyaltyStorage';

interface StuvvyCardProps {
  fullName: string;
  mobileNumber: string;
  planName: string;
  startDateStr: string;
  endDateStr: string;
  status: 'Active' | 'Upcoming' | 'Expired' | 'Cancelled';
  subscriberId?: string;
  loyalty?: LoyaltyCalculationResult | null;
  claims?: LoyaltyRewardClaim[];
}

export const StuvvyCard: React.FC<StuvvyCardProps> = ({
  fullName,
  mobileNumber,
  planName,
  startDateStr,
  endDateStr,
  status,
  subscriberId,
  loyalty,
  claims = [],
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [copied, setCopied] = useState(false);

  const digits = mobileNumber ? mobileNumber.replace(/\D/g, '').slice(-10) : '';
  const last4 = digits.slice(-4) || '0000';
  const displayId = subscriberId || `STV-2026-${last4}`;
  const kitchenPassId = `KTP-${last4}`;

  const totalStars = 12;
  const earnedStars = loyalty ? loyalty.totalStarsEarned : 0;
  const consecutiveMonthly = loyalty ? loyalty.consecutiveMonthlyPeriods : 0;
  const isMonthly = loyalty ? loyalty.currentPlanIsMonthly : (planName || '').toLowerCase().includes('month');
  const latestClaim = claims[0] || null;
  const isEligiblePass = Boolean(loyalty?.isEligibleForFourthMonthReward);

  const handleCopyId = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(displayId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleFlip = () => {
    setIsFlipped((prev) => !prev);
  };

  const passStatusText = latestClaim
    ? latestClaim.status === 'redeemed'
      ? `Redeemed (${latestClaim.claimId})`
      : latestClaim.status === 'expired'
      ? `Expired (${latestClaim.claimId})`
      : latestClaim.verifiedByAdmin
      ? `Claimed & Verified (${latestClaim.claimId})`
      : `Claimed (${latestClaim.claimId})`
    : isEligiblePass
    ? 'Eligible (Claim Available)'
    : isMonthly
    ? `${Math.min(consecutiveMonthly, 3)}/3 Months Completed`
    : 'Monthly Plans Only';

  return (
    <div id="stuvvy-card-section" className="w-full flex flex-col items-center justify-center py-2 select-none">
      {/* 3D PERSPECTIVE CONTAINER (IDENTICAL FIXED HEIGHT ON BOTH SIDES) */}
      <div
        className="w-full max-w-[440px] h-[288px] sm:h-[292px] relative cursor-pointer"
        style={{ perspective: '1400px' }}
        onClick={handleFlip}
        role="button"
        tabIndex={0}
        aria-label={isFlipped ? 'Flip subscriber card to front' : 'Flip subscriber card to back'}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleFlip();
          }
        }}
      >
        <div
          className="w-full h-full relative transition-transform duration-700 ease-out"
          style={{
            transformStyle: 'preserve-3d',
            WebkitTransformStyle: 'preserve-3d',
            transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
          }}
        >
          {/* =============================================================== */}
          {/* FRONT SIDE (ISOLATED TRANSFORM LAYER, NO OVERFLOW ON SELF)      */}
          {/* =============================================================== */}
          <div
            aria-hidden={isFlipped}
            className="absolute inset-0 w-full h-full"
            style={{
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: 'rotateY(0deg) translateZ(1px)',
              pointerEvents: isFlipped ? 'none' : 'auto',
            }}
          >
            <div className="w-full h-full rounded-[22px] overflow-hidden bg-gradient-to-br from-[#EDF7F0] via-[#FAF8F2] to-[#FEF6DF] text-[#1A3B2A] border border-[#CBE2D3] shadow-lg p-4 sm:p-5 flex flex-col justify-between">
              {/* TOP BRAND ROW */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white p-0.5 shrink-0 border border-[#C6E1CF] overflow-hidden">
                    <img
                      src="/STUVVY-LOGO.jpeg"
                      alt="Stuvvy"
                      className="w-full h-full object-cover rounded-lg"
                    />
                  </div>
                  <div className="min-w-0 text-left">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-heading text-base sm:text-lg font-bold tracking-tight text-[#144D2E] leading-none">
                        STUVVY
                      </span>
                      <span className="text-[8px] sm:text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#FEF0C7] text-[#6E470A] border border-[#E6C26B] whitespace-nowrap shrink-0">
                        Kitchen Pass
                      </span>
                    </div>
                    <p className="text-[9px] sm:text-[10px] text-[#456352] mt-0.5 leading-tight sm:whitespace-nowrap">
                      Sit back and relax, let Stuvvy serve you.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span
                    className={`text-[9px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                      status === 'Cancelled'
                        ? 'bg-red-100 text-red-700 border border-red-200'
                        : status === 'Active'
                        ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]'
                        : 'bg-white text-[#4D6155] border border-[#D8E5DD]'
                    }`}
                  >
                    {status === 'Cancelled' ? (
                      <Ban className="w-2.5 h-2.5" />
                    ) : (
                      <CheckCircle2 className="w-2.5 h-2.5" />
                    )}
                    <span>{status.toUpperCase()}</span>
                  </span>
                  <span className="text-[9px] text-[#8C5B12] font-bold inline-flex items-center gap-1">
                    <ShieldCheck className="w-2.5 h-2.5" />
                    <span>Member Verified</span>
                  </span>
                </div>
              </div>

              {/* MIDDLE PLAN & PASS ROW */}
              <div className="grid grid-cols-2 gap-3 bg-white/90 border border-[#D2E4D8] rounded-2xl p-3 text-left">
                <div className="min-w-0">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-[#5A6D61]">
                    Subscription Plan
                  </div>
                  <div className="text-sm font-black text-[#144D2E] truncate mt-0.5">
                    {planName}
                  </div>
                </div>
                <div className="min-w-0 text-right">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-[#5A6D61]">
                    Kitchen Pass ID
                  </div>
                  <div className="text-sm font-mono font-black text-[#8C5B12] mt-0.5">
                    {kitchenPassId}
                  </div>
                </div>
              </div>

              {/* BOTTOM MEMBER, VALIDITY & MEMBERSHIP ID */}
              <div className="space-y-2 border-t border-[#D2E4D8] pt-2.5">
                <div className="flex items-end justify-between gap-3">
                  <div className="min-w-0 text-left">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-[#5A6D61]">
                      Customer Name
                    </div>
                    <div className="text-sm sm:text-base font-black text-[#144D2E] truncate">
                      {fullName}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-[#5A6D61]">
                      Validity Dates
                    </div>
                    <div className="text-[11px] font-mono font-bold text-[#1A3B2A]">
                      {startDateStr} – {endDateStr}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono text-[#456352]">
                  <span>MEMBERSHIP ID</span>
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="inline-flex items-center gap-1 font-bold text-[#8C5B12] hover:text-[#144D2E] transition-colors cursor-pointer"
                  >
                    <span>{displayId}</span>
                    {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* =============================================================== */}
          {/* BACK SIDE (ROTATED 180DEG, ISOLATED OPAGUE CONTAINER)           */}
          {/* =============================================================== */}
          <div
            aria-hidden={!isFlipped}
            className="absolute inset-0 w-full h-full"
            style={{
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: 'rotateY(180deg) translateZ(1px)',
              pointerEvents: isFlipped ? 'auto' : 'none',
            }}
          >
            <div className="w-full h-full rounded-[22px] overflow-hidden bg-[#F2E9D5] text-[#252820] border-2 border-[#D49B35]/70 shadow-xl p-4 sm:p-5 flex flex-col justify-between text-left">
              {/* BACK HEADER */}
              <div className="flex items-center justify-between gap-2 border-b border-[#F2E9D5] pb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#D49B35] shrink-0" />
                  <h3 className="font-heading text-sm sm:text-base font-bold text-[#0B261A] truncate">
                    12-Star Loyalty Tracker
                  </h3>
                </div>
                <span className="text-[10px] font-extrabold bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0">
                  {earnedStars} / 12 Stars
                </span>
              </div>

              {/* 12 SEPARATE STAR POSITIONS */}
              <div className="grid grid-cols-6 gap-1.5 py-1">
                {Array.from({ length: totalStars }, (_, idx) => {
                  const starNum = idx + 1;
                  const isFilled = starNum <= earnedStars;
                  const isMilestone = starNum === 4 || starNum === 8 || starNum === 12;

                  return (
                    <div
                      key={starNum}
                      className={`flex flex-col items-center justify-center rounded-xl py-1 px-0.5 border text-center ${
                        isFilled
                          ? 'bg-[#F2E9D5] border-[#82CAA0] text-[#0B261A]'
                          : isMilestone
                          ? 'bg-white border-dashed border-[#D49B35] text-[#7A1F28]'
                          : 'bg-white/80 border-[#F2E9D5] text-[#777B70]'
                      }`}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          isFilled
                            ? 'fill-[#0B261A] text-[#0B261A]'
                            : isMilestone
                            ? 'text-[#D49B35]'
                            : 'text-[#777B70]/50'
                        }`}
                      />
                      <span className="text-[7px] font-black leading-tight mt-0.5 font-mono whitespace-nowrap">
                        {isMilestone ? `${starNum} FREE` : `#${starNum}`}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* LOYALTY STATUS & FREE MEAL PASS ROW */}
              <div className="grid grid-cols-2 gap-2 bg-white border border-[#F2E9D5] rounded-xl p-2 text-[10px]">
                <div className="min-w-0">
                  <div className="text-[8px] font-bold uppercase tracking-wider text-[#777B70]">
                    Monthly Streak
                  </div>
                  <div className="font-extrabold text-[#0B261A] truncate">
                    {isMonthly ? `${consecutiveMonthly} Consecutive Mo` : 'Monthly Plans Only'}
                  </div>
                </div>
                <div className="min-w-0 text-right">
                  <div className="text-[8px] font-bold uppercase tracking-wider text-[#777B70]">
                    Free Meal Pass
                  </div>
                  <div className="font-extrabold text-[#7A1F28] truncate">
                    {passStatusText}
                  </div>
                </div>
              </div>

              {/* TERMS & HOTLINE FOOTER */}
              <div className="flex items-center justify-between gap-2 text-[8.5px] text-[#777B70] border-t border-[#F2E9D5] pt-1.5">
                <span className="truncate font-semibold">
                  T&amp;C: 3 consecutive paid Monthly plans unlock 4th Month Free.
                </span>
                <span className="font-bold text-[#0B261A] inline-flex items-center gap-0.5 shrink-0">
                  <Phone className="w-2.5 h-2.5" />
                  <span>9344795832</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FLIP CONTROLS BELOW CARD */}
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={handleFlip}
          className="bg-white hover:bg-[#F2E9D5] text-[#0B261A] border border-[#D49B35] px-4 py-1.5 rounded-full text-xs font-extrabold shadow-xs transition-all inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#0B261A]" />
          <span>{isFlipped ? 'Flip to Front' : 'Flip to Back (12 Stars)'}</span>
        </button>
      </div>
    </div>
  );
};
