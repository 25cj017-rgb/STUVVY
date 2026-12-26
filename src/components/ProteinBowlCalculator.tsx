'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Salad,
  Scale,
  Ruler,
  Utensils,
  ChefHat,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  calculateDailyProteinPlan,
  type ProteinDietPreference,
  type ProteinGoal,
} from '@/utils/proteinCalculator';

interface ProteinBowlCalculatorProps {
  compact?: boolean;
}

export const ProteinBowlCalculator: React.FC<ProteinBowlCalculatorProps> = ({ compact = false }) => {
  const [weightKg, setWeightKg] = useState<string>('68');
  const [heightCm, setHeightCm] = useState<string>('170');
  const [goal, setGoal] = useState<ProteinGoal>('wellness');
  const [diet, setDiet] = useState<ProteinDietPreference>('all');
  const [showAllHomeFoods, setShowAllHomeFoods] = useState<boolean>(!compact);
  const stripRef = useRef<HTMLDivElement | null>(null);

  const parsedWeight = Number(weightKg) || 68;
  const parsedHeight = Number(heightCm) || 170;

  const plan = useMemo(
    () =>
      calculateDailyProteinPlan({
        weightKg: parsedWeight,
        heightCm: parsedHeight,
        goal,
        diet,
      }),
    [parsedWeight, parsedHeight, goal, diet]
  );

  const stuvvyPct = Math.min(
    100,
    Math.round((plan.stuvvyBowlProteinGrams / Math.max(1, plan.dailyProteinGrams)) * 100)
  );

  const scrollStrip = (dir: 'left' | 'right') => {
    if (!stripRef.current) return;
    stripRef.current.scrollBy({
      left: dir === 'left' ? -280 : 280,
      behavior: 'smooth',
    });
  };

  const displayedFoods = showAllHomeFoods ? plan.recommendedFoods : plan.sampleHomeCombo.items;

  return (
    <div className="rounded-2xl bg-white border border-[#D49B35]/55 p-4 sm:p-5 space-y-4 text-left shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#E4D9C5] pb-3">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#7A1F28]">
            <Salad className="w-3.5 h-3.5 text-[#D49B35]" />
            <span>Personalized Daily Protein &amp; Home Salad Planner</span>
          </div>
          <h4 className="font-heading text-sm sm:text-base font-extrabold text-[#0B261A]">
            Calculate Your Daily Protein &amp; Homemade Salad Mix
          </h4>
        </div>

        <div className="inline-flex rounded-xl bg-[#F2E9D5] p-1 border border-[#E4D9C5] self-start sm:self-auto shrink-0">
          {(
            [
              { id: 'all', label: 'Veg + Egg/Meat' },
              { id: 'veg', label: 'Pure Veg Only' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setDiet(opt.id)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer transition-colors ${
                diet === opt.id
                  ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#8AD0A6] shadow-2xs'
                  : 'text-[#4D6155] hover:text-[#1A3B2A]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Horizontal Inputs Bar: Weight, Height & Goal side-by-side */}
      <div className="grid grid-cols-2 lg:grid-cols-12 gap-3 items-end">
        <div className="lg:col-span-3 space-y-1">
          <label className="text-[10px] font-extrabold uppercase tracking-wider text-[#4A554E] flex items-center gap-1">
            <Scale className="w-3 h-3 text-[#7A1F28]" />
            <span>Weight (kg)</span>
          </label>
          <input
            type="number"
            min={30}
            max={200}
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] focus:border-[#82CAA0] text-sm font-black text-[#0B261A] outline-none tabular-nums"
          />
        </div>

        <div className="lg:col-span-3 space-y-1">
          <label className="text-[10px] font-extrabold uppercase tracking-wider text-[#4A554E] flex items-center gap-1">
            <Ruler className="w-3 h-3 text-[#7A1F28]" />
            <span>Height (cm)</span>
          </label>
          <input
            type="number"
            min={120}
            max={230}
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] focus:border-[#82CAA0] text-sm font-black text-[#0B261A] outline-none tabular-nums"
          />
        </div>

        <div className="col-span-2 lg:col-span-6 space-y-1">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#4A554E] block">
            Daily Activity &amp; Protein Goal
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'wellness', label: 'Daily Health', sub: '1.0g/kg' },
                { id: 'lean_tone', label: 'Active & Fit', sub: '1.25g/kg' },
                { id: 'muscle_gain', label: 'Muscle Build', sub: '1.6g/kg' },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGoal(g.id)}
                className={`px-2 py-1.5 rounded-xl border text-center cursor-pointer transition-all ${
                  goal === g.id
                    ? 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0] shadow-2xs'
                    : 'bg-[#FAF8F2] text-[#1A2B21] border-[#E4DCCB] hover:border-[#D49B35]'
                }`}
              >
                <div className="text-[11px] font-extrabold leading-tight truncate">{g.label}</div>
                <div
                  className={`text-[10px] font-bold ${
                    goal === g.id ? 'text-[#227347]' : 'text-[#8C3B2B]'
                  }`}
                >
                  {g.sub}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Target Result Summary */}
      <div className="rounded-2xl bg-gradient-to-br from-[#EDF7F0] via-[#F7FBF8] to-[#FEF7E4] text-[#1A3B2A] p-4 space-y-2.5 border border-[#BCE0CA] shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider text-[#8C5A0D]">
              Your Estimated Daily Protein Requirement
            </div>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl sm:text-3xl font-black font-heading tabular-nums text-[#144D2E]">
                {plan.dailyProteinGrams}g / day
              </span>
              <span className="text-[11px] text-[#456352] font-semibold">
                ({plan.minRangeGrams}g – {plan.maxRangeGrams}g range)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[10px] font-extrabold">
            <span className="px-2.5 py-1 rounded-full bg-white border border-[#C6E1CF] text-[#1A3B2A]">
              BMI {plan.bmi} ({plan.bmiLabel})
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#FEF0C7] border border-[#E6C26B] text-[#6E470A]">
              Ideal Band: {plan.idealWeightMinKg}–{plan.idealWeightMaxKg} kg
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-white border border-[#C6E1CF] text-[#144D2E]">
              1 Stuvvy Bowl: ~{plan.stuvvyBowlProteinGrams}g ({stuvvyPct}%)
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E6C26B]/60 text-[#6E470A]">
              From Home Salads/Meals: ~{plan.remainingForHomeGrams}g
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#D8EADF] overflow-hidden flex">
            <div
              className="h-full bg-[#48A670] transition-all duration-300"
              style={{ width: `${stuvvyPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Horizontal Homemade Bowl Cards Strip with Bowl Images */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-xs font-extrabold text-[#0B261A] flex items-center gap-1.5">
            <ChefHat className="w-4 h-4 text-[#7A1F28] shrink-0" />
            <span>
              Easy Salads &amp; Bowls You Can Try at Home to Hit {plan.dailyProteinGrams}g/day
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black text-[#0F4F2B] bg-[#ECFDF5] border border-[#BBF7D0] px-2.5 py-0.5 rounded-full">
              Bowl (35g) + Home = {plan.sampleHomeCombo.totalGrams}g/day
            </span>
            <div className="hidden sm:inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollStrip('left')}
                aria-label="Scroll salad bowls left"
                className="w-7 h-7 rounded-full bg-[#FBF7EE] hover:bg-[#DCF2E3] border border-[#E4D9C5] text-[#144D2E] flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollStrip('right')}
                aria-label="Scroll salad bowls right"
                className="w-7 h-7 rounded-full bg-[#FBF7EE] hover:bg-[#DCF2E3] border border-[#E4D9C5] text-[#144D2E] flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* HORIZONTAL SCROLLABLE STRIP OF BOWLS */}
        <div
          ref={stripRef}
          className="flex items-stretch gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth no-scrollbar"
        >
          {displayedFoods.map((food) => {
            const isInSample = plan.sampleHomeCombo.items.some((s) => s.id === food.id);
            return (
              <div
                key={food.id}
                className={`w-[265px] sm:w-[290px] shrink-0 snap-start p-3 rounded-2xl border flex flex-col justify-between gap-2 transition-colors ${
                  isInSample
                    ? 'bg-[#FBF7EE] border-[#D49B35]/65 shadow-2xs'
                    : 'bg-white border-[#E4D9C5]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-14 h-14 rounded-xl overflow-hidden border border-[#E4D9C5] bg-white shrink-0 shadow-2xs">
                    <img
                      src={food.imageUrl}
                      alt={food.name}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="text-xs font-extrabold text-[#0B261A] leading-snug line-clamp-2">
                        {food.name}
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[#DCF2E3] border border-[#96D4AE] text-[#144D2E] font-mono text-[11px] font-black shrink-0">
                        +{food.proteinGrams}g
                      </span>
                    </div>
                    <div className="text-[10px] font-semibold text-[#4A554E] flex items-center gap-1 flex-wrap">
                      <Utensils className="w-3 h-3 text-[#D49B35] shrink-0" />
                      <span className="truncate">{food.serving}</span>
                      <span>•</span>
                      <span className={food.isVeg ? 'text-[#0F4F2B]' : 'text-[#7A1F28]'}>
                        {food.isVeg ? 'Pure Veg' : 'Egg / Non-Veg'}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-[#4A554E] leading-relaxed line-clamp-2 border-t border-[#E4D9C5]/60 pt-1.5">
                  <strong className="text-[#7A1F28]">At Home:</strong> {food.homeRecipeTip}
                </p>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowAllHomeFoods((v) => !v)}
          className="text-[11px] font-extrabold text-[#0B261A] hover:text-[#7A1F28] inline-flex items-center gap-1 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#D49B35]" />
          <span>
            {showAllHomeFoods
              ? `Show Recommended ${plan.sampleHomeCombo.items.length}-Bowl Daily Combo Only`
              : `Scroll or View All ${plan.recommendedFoods.length} Homemade Bowls →`}
          </span>
        </button>
      </div>
    </div>
  );
};
