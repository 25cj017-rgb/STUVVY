'use client';

import React, { useEffect, useState } from 'react';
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
  const [proPackType, setProPackType] = useState<'monthly' | 'trial'>('monthly');

  useEffect(() => {
    if (!initialPlanId) return;
    const found = safePlans.findIndex((p) => p.id === initialPlanId);
    if (found >= 0) setActivePlanIdx(found);
  }, [initialPlanId, safePlans.length]);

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
    if (plan.id === 'protein-bowl') {
      return proPackType === 'trial' ? '237' : '5,699';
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
    if (plan.id === 'protein-bowl') {
      return proPackType === 'trial'
        ? '/ single trial bowl'
        : '/ month (24 bowls • 6/wk)';
    }
    return plan.period;
  };

  const formatDuration = (days: number, planId?: string) => {
    if (planId === 'protein-bowl') {
      return proPackType === 'trial' ? '1 Trial Bowl' : '24 Bowls / Mo';
    }
    return days === 1 ? '1 Day' : `${days} Days`;
  };
  const isHeroDark = currentPlan.id === '3plus1';

  const getPlanDishVideo = (planId: string) => {
    switch (planId) {
      case 'daily':
        return '/videos/heritage-rice-meals.mp4';
      case 'weekly':
        return '/videos/kolambu-poriyal-kitchen.mp4';
      case 'monthly':
        return '/videos/morning-tiffin-steamed.mp4';
      case 'protein-bowl':
        return '/videos/stuvvy-protein-salads.mp4';
      case '3plus1':
        return '/videos/fresh-fruits-beverages.mp4';
      default:
        return '/videos/heritage-rice-meals.mp4';
    }
  };

  const getPlanDishImage = (planId: string) => {
    switch (planId) {
      case 'daily':
        return '/dishes/south_thali.jpg';
      case 'weekly':
        return '/dishes/masala_dosa.jpg';
      case 'monthly':
        return '/dishes/steamed_idli.jpg';
      case 'protein-bowl':
        return '/images/stuvvy-pro-chicken-bowl.jpg';
      case '3plus1':
        return '/dishes/ven_pongal.jpg';
      default:
        return '/dishes/south_thali.jpg';
    }
  };

  return (
    <div className="space-y-5 text-left">
      {/* Glassmorphic Floating Plan Selector Bar & Arrow Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="luxe-glass-pill rounded-full p-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar border border-[#DFD4BE]">
          {safePlans.map((plan, idx) => {
            const isActive = idx === boundedIdx;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => setActivePlanIdx(idx)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-300 ease-luxe cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-[#144D2E] text-white shadow-xs'
                    : 'text-[#3C4B42] hover:text-[#0B261A] hover:bg-white/80'
                }`}
              >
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
            className="w-9 h-9 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Equal-Height Meal Plan Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Active Spotlight Plan */}
        <div
          key={currentPlan.id}
          className="lg:col-span-8 flex flex-col h-full"
        >
          <div
            className={`h-full rounded-2xl border border-[#DCE0D8] bg-white p-5 sm:p-7 flex flex-col gap-5 shadow-[0_1px_3px_rgba(17,24,20,0.04)] ${
              isHeroDark ? 'bg-gradient-to-br from-[#FFFFFF] via-[#FFFFFF] to-[#F3F8F5]' : ''
            }`}
          >
            <div className="space-y-5">
              {/* Top Dish Strip + Badge Header */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center pb-5 border-b border-[#ECE4D3]">
                <div className="sm:col-span-4 relative rounded-2xl overflow-hidden aspect-[16/10] sm:aspect-[4/3] bg-[#144D2E]">
                  <video
                    key={currentPlan.id}
                    src={getPlanDishVideo(currentPlan.id)}
                    poster={getPlanDishImage(currentPlan.id)}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#081C11]/70 via-transparent to-transparent" />
                  <span className="absolute bottom-2 left-2.5 px-2.5 py-0.5 rounded-full bg-black/45 backdrop-blur-md border border-white/20 text-[9.5px] font-bold uppercase text-[#F7D774]">
                    {formatDuration(currentPlan.defaultDays, currentPlan.id)}
                  </span>
                </div>

                <div className="sm:col-span-8 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {currentPlan.savingsBadge && (
                        <span
                          className={`text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full ${
                            isHeroDark
                              ? 'bg-[#FEF0C7] text-[#6E470A] border border-[#E6C26B]'
                              : 'bg-[#EFF7F1] text-[#144D2E] border border-[#C6E1CF]'
                          }`}
                        >
                          {currentPlan.savingsBadge}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6D61]">
                      {currentPlan.billingText}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div className="space-y-1">
                      <h3 className="font-heading text-2xl sm:text-3xl leading-tight text-[#0B261A]">
                        {currentPlan.name}
                      </h3>
                      <p className="text-xs sm:text-sm leading-relaxed text-[#4D6155]">
                        {currentPlan.description}
                      </p>
                    </div>

                    <div className="shrink-0 sm:text-right">
                      <div className="text-3xl sm:text-4xl font-black font-heading tabular-nums text-[#144D2E]">
                        ₹{formatPlanPrice(currentPlan)}
                      </div>
                      <span className={`text-xs font-semibold ${isHeroDark ? 'text-[#8C5B12]' : 'text-[#5A6D61]'}`}>
                        {formatPlanPeriod(currentPlan)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {(currentPlan.id === 'monthly' || currentPlan.id === '3plus1') && (
                <div className="space-y-2.5">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#8C3B2B]">
                    Select Meal Tier
                  </span>
                  <div className="flex flex-wrap gap-2.5">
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
                          className={`px-4 py-2 rounded-full text-left transition-all cursor-pointer border inline-flex items-baseline gap-2 ${
                            activeTier
                              ? isHeroDark
                                ? 'bg-[#FEF0C7] text-[#6E470A] border-[#DFB53E] shadow-2xs'
                                : 'bg-[#144D2E] text-white border-[#144D2E] shadow-2xs'
                              : 'bg-[#FAF8F2] text-[#1A3B2A] border-[#DFD4BE] hover:border-[#D49B35]'
                          }`}
                        >
                          <span className="text-[11px] font-bold opacity-85">{opt.label}</span>
                          <span className="text-sm font-black tabular-nums">{opt.price}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {currentPlan.id === 'protein-bowl' && (
                <div className="space-y-2.5">
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-[#EA580C] bg-[#FFF5EC] px-4 py-1.5 rounded-full border border-[#FDBA74]">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Exclusive for Gyms &amp; Athletes • 6 Bowls / Week • Sunday Off (or Custom Day)</span>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {[
                      {
                        pack: 'monthly' as const,
                        label: 'Monthly Pack (24 Bowls • 6/wk)',
                        price: '₹5,699',
                      },
                      {
                        pack: 'trial' as const,
                        label: 'Single Trial Bowl',
                        price: '₹237',
                      },
                    ].map((opt) => {
                      const activePack = proPackType === opt.pack;
                      return (
                        <button
                          key={opt.pack}
                          type="button"
                          onClick={() => setProPackType(opt.pack)}
                          className={`px-4 py-2 rounded-full text-left transition-all cursor-pointer border inline-flex items-baseline gap-2 ${
                            activePack
                              ? 'bg-[#DCF2E3] text-[#144D2E] border-[#1F7A47] shadow-2xs'
                              : 'bg-[#FAF8F2] text-[#1A3B2A] border-[#DFD4BE] hover:border-[#82CAA0]'
                          }`}
                        >
                          <span className="text-[11px] font-bold opacity-85">{opt.label}</span>
                          <span className="text-sm font-black tabular-nums">{opt.price}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentPlan.features.slice(0, 4).map((feat, fIdx) => (
                  <div key={fIdx} className="flex items-start gap-2 text-xs leading-snug text-[#43594C]">
                    <span className="w-5 h-5 rounded-full bg-[#EFF7F1] border border-[#C6E1CF] flex items-center justify-center shrink-0 mt-0.5">
                      <CheckCircle2 className="w-3 h-3 text-[#227347]" />
                    </span>
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 mt-auto border-t border-[#E5E7E3]">
              <button
                type="button"
                onClick={() =>
                  onSelectPlan(
                    currentPlan.id === 'protein-bowl' && proPackType === 'trial'
                      ? { ...currentPlan, defaultDays: 1, price: 237, period: '/ trial bowl' }
                      : currentPlan
                  )
                }
                className={`group w-full sm:w-auto flex-1 py-2 pl-6 pr-2 rounded-full text-sm font-bold cursor-pointer transition-all inline-flex items-center justify-between gap-3 min-h-[48px] ${
                  isHeroDark
                    ? 'bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] text-[#1A3B2A]'
                    : 'bg-[#144D2E] hover:bg-[#0F3B22] text-white'
                }`}
              >
                <span>Choose {currentPlan.name}</span>
                <span className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform group-hover:translate-x-0.5 ${isHeroDark ? 'bg-[#1A3B2A]/10' : 'bg-white/15'}`}>
                  <ArrowRight className="w-4 h-4" />
                </span>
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
                  className="w-full sm:w-auto py-3 px-5 rounded-full text-xs font-bold cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5 border border-[#C6E1CF] bg-white text-[#144D2E] hover:bg-[#EFF7F1]"
                >
                  <Eye className="w-3.5 h-3.5 text-[#227347]" />
                  <span>View Menu</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setActivePlanIdx(nextIdx)}
                className="w-full sm:w-auto py-3 px-5 rounded-full text-xs font-bold cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5 border border-[#DFD4BE] bg-[#F5EFE2] text-[#1A3B2A] hover:border-[#82CAA0]"
              >
                <span>Next: {nextPlan.name}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Adjacent Up Next Bento Tile */}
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
          className="lg:col-span-4 cursor-pointer group flex flex-col h-full"
        >
          <div className="h-full rounded-2xl border border-[#DCE0D8] hover:border-[#144D2E]/50 p-5 sm:p-6 flex flex-col gap-4 bg-white shadow-[0_1px_3px_rgba(17,24,20,0.04)] transition-colors">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-[#8C3B2B]">
                  Up Next • 0{nextIdx + 1}
                </span>
                <span className="w-8 h-8 rounded-full bg-white text-[#144D2E] border border-[#C6E1CF] flex items-center justify-center transition-transform group-hover:translate-x-0.5">
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>

              <div className="relative rounded-2xl overflow-hidden aspect-[16/9] bg-[#144D2E]">
                <img
                  src={getPlanDishImage(nextPlan.id)}
                  alt={nextPlan.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-luxe"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#081C11]/75 via-transparent to-transparent" />
                <span className="absolute bottom-2 left-2.5 px-2.5 py-0.5 rounded-full bg-black/45 backdrop-blur-md border border-white/20 text-[9.5px] font-bold uppercase text-white">
                  {nextPlan.id === 'protein-bowl' ? '24 Bowls / Mo' : formatDuration(nextPlan.defaultDays)}
                </span>
              </div>

              <div className="space-y-1">
                <h4 className="font-heading text-xl text-[#0B261A] group-hover:text-[#144D2E] transition-colors">
                  {nextPlan.name}
                </h4>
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
                      : nextPlan.id === 'protein-bowl'
                      ? '/ mo (or ₹237 trial)'
                      : nextPlan.period}
                  </span>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#4D6155]">{nextPlan.description}</p>
            </div>

            <div className="space-y-3 pt-4 mt-auto border-t border-[#E5E7E3]">
              <div className="flex items-center justify-between text-xs font-bold text-[#144D2E]">
                <span>Preview plan</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </div>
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
    </div>
  );
};
