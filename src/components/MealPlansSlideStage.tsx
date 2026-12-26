'use client';

import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, Sparkles } from 'lucide-react';
import type { PlanOption } from './PricingSection';

interface MealPlansSlideStageProps {
  plans: PlanOption[];
  onSelectPlan: (plan: PlanOption) => void;
  onViewMenu?: (planType: 'daily' | 'weekly' | 'monthly') => void;
  initialPlanId?: string;
}

export const MealPlansSlideStage: React.FC<MealPlansSlideStageProps> = ({
  plans,
  onSelectPlan,
  onViewMenu,
  initialPlanId,
}) => {
  const safePlans = plans.length > 0 ? plans : [];
  const defaultIdx = initialPlanId
    ? Math.max(0, safePlans.findIndex((p) => p.id === initialPlanId))
    : 0;

  const [activePlanIdx, setActivePlanIdx] = useState<number>(defaultIdx);
  const [slideMealTier, setSlideMealTier] = useState<1 | 2 | 3>(1);

  if (safePlans.length === 0) return null;

  const totalSlides = safePlans.length;
  const boundedIdx = activePlanIdx % totalSlides;
  const currentPlan = safePlans[boundedIdx] || safePlans[0];
  const prevIdx = (boundedIdx - 1 + totalSlides) % totalSlides;
  const nextIdx = (boundedIdx + 1) % totalSlides;
  const nextPlan = safePlans[nextIdx];

  const formatPlanPrice = (plan: PlanOption) => {
    if (plan.id === 'monthly') {
      return slideMealTier === 1 ? '1,399' : slideMealTier === 2 ? '1,899' : '2,499';
    }
    if (plan.id === '3plus1') {
      return slideMealTier === 1 ? '4,197' : slideMealTier === 2 ? '5,697' : '7,999';
    }
    return plan.price.toLocaleString('en-IN');
  };

  const formatPlanPeriod = (plan: PlanOption) => {
    if (plan.id === 'monthly') {
      return slideMealTier === 1
        ? '/ month (1 meal)'
        : slideMealTier === 2
        ? '/ month (any 2 meals)'
        : '/ month (all 3 meals)';
    }
    if (plan.id === '3plus1') {
      return slideMealTier === 1
        ? '/ 4 mos (1 meal)'
        : slideMealTier === 2
        ? '/ 4 mos (any 2 meals)'
        : '/ 4 mos (all 3 meals)';
    }
    return plan.period;
  };

  const formatDuration = (days: number) => (days === 1 ? '1 Day' : `${days} Days`);
  const isHeroDark = currentPlan.id === '3plus1';

  return (
    <div className="space-y-5 text-left">
      {/* Clean Wrap Stepper & Arrow Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {safePlans.map((plan, idx) => {
            const isActive = idx === boundedIdx;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => setActivePlanIdx(idx)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0] shadow-2xs'
                    : 'bg-white text-[#4D6155] border-[#E4DCCB] hover:border-[#D49B35] hover:text-[#1A3B2A]'
                }`}
              >
                <span
                  className={`text-[10px] font-black tabular-nums ${
                    isActive ? 'text-[#227347]' : 'text-[#8C3B2B]'
                  }`}
                >
                  0{idx + 1}
                </span>
                <span>{plan.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <span className="text-[11px] font-black tracking-widest text-[#777B70] tabular-nums mr-1">
            0{boundedIdx + 1} / 0{totalSlides}
          </span>
          <button
            type="button"
            aria-label="Previous plan slide"
            onClick={() => setActivePlanIdx(prevIdx)}
            className="w-9 h-9 rounded-full bg-white border border-[#E4D9C5] hover:border-[#82CAA0] text-[#0B261A] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next plan slide"
            onClick={() => setActivePlanIdx(nextIdx)}
            className="w-9 h-9 rounded-full bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Next-to-Next Slide Stage (100% Light Colors) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Active Spotlight Slide */}
        <div
          key={currentPlan.id}
          className={`lg:col-span-8 rounded-3xl p-6 sm:p-8 border transition-all flex flex-col justify-between gap-6 ${
            isHeroDark
              ? 'bg-gradient-to-br from-[#FFF9E6] via-[#FAF7EE] to-[#EDF7F0] text-[#1A3B2A] border-[#D49B35]/65 shadow-sm'
              : 'bg-white text-[#1A2B21] border-[#E4DCCB] shadow-sm'
          }`}
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full ${
                    isHeroDark
                      ? 'bg-[#FEF0C7] text-[#6E470A] border border-[#E6C26B]'
                      : 'bg-[#EFF7F1] text-[#144D2E] border border-[#C6E1CF]'
                  }`}
                >
                  {formatDuration(currentPlan.defaultDays)}
                </span>
                {currentPlan.savingsBadge && (
                  <span
                    className={`text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full ${
                      isHeroDark
                        ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#8AD0A6]'
                        : 'bg-[#FFF5EC] text-[#8C3B2B] border border-[#D49B35]/35'
                    }`}
                  >
                    {currentPlan.savingsBadge}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A6D61]">
                {currentPlan.billingText}
              </span>
            </div>

            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b pb-5 border-[#E4DCCB]">
              <div className="space-y-1.5">
                <h3 className="font-heading text-2xl sm:text-3xl leading-tight text-[#144D2E]">
                  {currentPlan.name}
                </h3>
                <p className="text-sm leading-relaxed max-w-xl text-[#4D6155]">
                  {currentPlan.description}
                </p>
              </div>

              <div className="shrink-0 md:text-right">
                <div className="flex items-baseline md:justify-end gap-1.5">
                  <span className="text-3xl sm:text-4xl font-black font-heading tabular-nums text-[#144D2E]">
                    ₹{formatPlanPrice(currentPlan)}
                  </span>
                </div>
                <span className={`text-xs font-semibold ${isHeroDark ? 'text-[#8C5B12]' : 'text-[#5A6D61]'}`}>
                  {formatPlanPeriod(currentPlan)}
                </span>
              </div>
            </div>

            {(currentPlan.id === 'monthly' || currentPlan.id === '3plus1') && (
              <div className="space-y-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#8C3B2B]">
                  Preview Meal Tier Price
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      tier: 1 as const,
                      label: '1 Meal / Day',
                      price: currentPlan.id === 'monthly' ? '₹1,399' : '₹4,197',
                    },
                    {
                      tier: 2 as const,
                      label: 'Any 2 Meals',
                      price: currentPlan.id === 'monthly' ? '₹1,899' : '₹5,697',
                    },
                    {
                      tier: 3 as const,
                      label: 'All 3 Meals',
                      price: currentPlan.id === 'monthly' ? '₹2,499' : '₹7,999',
                    },
                  ].map((opt) => {
                    const activeTier = slideMealTier === opt.tier;
                    return (
                      <button
                        key={opt.tier}
                        type="button"
                        onClick={() => setSlideMealTier(opt.tier)}
                        className={`px-3 py-2 rounded-xl text-left transition-all cursor-pointer border ${
                          activeTier
                            ? isHeroDark
                              ? 'bg-[#FEF0C7] text-[#6E470A] border-[#DFB53E] shadow-2xs'
                              : 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0] shadow-2xs'
                            : 'bg-[#FAF8F2] text-[#1A3B2A] border-[#E4DCCB] hover:border-[#D49B35]'
                        }`}
                      >
                        <div className="text-[10px] font-bold uppercase opacity-80">{opt.label}</div>
                        <div className="text-sm font-black tabular-nums">{opt.price}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {currentPlan.id === 'protein-bowl' && (
              <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#7A1F28] bg-[#FFF5EC] px-3.5 py-2 rounded-xl border border-[#D49B35]/45 self-start">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>1 Protein-Rich Meal/Day • Breakfast OR Dinner</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {currentPlan.features.slice(0, 4).map((feat, fIdx) => (
                <div key={fIdx} className="flex items-start gap-2 text-xs leading-snug text-[#43594C]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#227347]" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => onSelectPlan(currentPlan)}
              className={`w-full sm:w-auto flex-1 py-3.5 px-6 rounded-xl text-sm font-extrabold cursor-pointer transition-colors inline-flex items-center justify-center gap-2 ${
                isHeroDark
                  ? 'bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] text-[#1A3B2A]'
                  : 'bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E]'
              }`}
            >
              <span>Choose {currentPlan.name}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {onViewMenu && (
              <button
                type="button"
                onClick={() =>
                  onViewMenu(
                    currentPlan.id === 'daily' || currentPlan.id === 'weekly'
                      ? currentPlan.id
                      : 'monthly'
                  )
                }
                className="w-full sm:w-auto py-3.5 px-4 rounded-xl text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5 border border-[#C6E1CF] bg-white text-[#144D2E] hover:bg-[#EFF7F1]"
              >
                <Eye className="w-3.5 h-3.5 text-[#227347]" />
                <span>View Menu</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActivePlanIdx(nextIdx)}
              className="w-full sm:w-auto py-3.5 px-5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5 border border-[#E4DCCB] bg-[#FAF8F2] text-[#1A3B2A] hover:border-[#82CAA0]"
            >
              <span>Next: {nextPlan.name}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Next-to-Next Adjacent Peek Slide */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setActivePlanIdx(nextIdx)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setActivePlanIdx(nextIdx);
            }
          }}
          className={`lg:col-span-4 rounded-3xl p-6 border cursor-pointer transition-all flex flex-col justify-between gap-5 group ${
            nextPlan.id === '3plus1'
              ? 'bg-gradient-to-br from-[#FFF9E6] to-[#EDF7F0] text-[#1A3B2A] border-[#D49B35]/65 hover:border-[#D49B35]'
              : 'bg-[#F5F2E8] hover:bg-white text-[#1A2B21] border-[#E4DCCB] hover:border-[#82CAA0]'
          }`}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[10px] font-black uppercase tracking-widest ${
                  nextPlan.id === '3plus1' ? 'text-[#8C5B12]' : 'text-[#8C3B2B]'
                }`}
              >
                Up Next • 0{nextIdx + 1}
              </span>
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform group-hover:translate-x-0.5 ${
                  nextPlan.id === '3plus1'
                    ? 'bg-[#FEF0C7] text-[#6E470A] border border-[#E6C26B]'
                    : 'bg-white text-[#144D2E] border border-[#C6E1CF]'
                }`}
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>

            <div className="space-y-1.5">
              <span className="inline-block text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-white text-[#144D2E] border border-[#D8E8DD]">
                {formatDuration(nextPlan.defaultDays)}
              </span>
              <h4 className="font-heading text-xl pt-1 text-[#144D2E]">{nextPlan.name}</h4>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-black font-heading tabular-nums text-[#144D2E]">
                  ₹
                  {nextPlan.id === 'monthly'
                    ? '1,399'
                    : nextPlan.id === '3plus1'
                    ? '4,197'
                    : nextPlan.price.toLocaleString('en-IN')}
                </span>
                <span className="text-xs text-[#5A6D61]">
                  {nextPlan.id === 'monthly'
                    ? '/ mo onwards'
                    : nextPlan.id === '3plus1'
                    ? '/ 4 mos onwards'
                    : nextPlan.period}
                </span>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[#4D6155]">{nextPlan.description}</p>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#DFD7C5]">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className={nextPlan.id === '3plus1' ? 'text-[#8C5B12]' : 'text-[#144D2E]'}>
                Slide to view plan
              </span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
            </div>
            {/* Visual Progress Dots */}
            <div className="flex items-center gap-1.5">
              {safePlans.map((p, dotIdx) => (
                <span
                  key={p.id}
                  className={`h-1.5 rounded-full transition-all ${
                    dotIdx === boundedIdx ? 'w-6 bg-[#48A670]' : 'w-1.5 bg-[#48A670]/25'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
