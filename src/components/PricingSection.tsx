'use client';

import React, { useState } from 'react';
import { Check, Sparkles, Plus, Minus, Lightbulb, Zap, ArrowRight, ShieldCheck, Eye, Star, AlertCircle, X } from 'lucide-react';

import { UserProfile } from '../types';
import { STUVVY_3_PLUS_1_CONFIG, calculate3Plus1Pricing } from '../config/subscriptionConfig';
import { calculateSubscriptionSchedule, parseDateFlexible } from '../utils/subscriptionUtils';

export interface PlanOption {
  id: string;
  name: string;
  price: number;
  period: string;
  billingText: string;
  savingsBadge?: string;
  isPopular?: boolean;
  description: string;
  features: string[];
  defaultDays: number;
  ratePerDay: number;
}

export const PLAN_3_PLUS_1: PlanOption = {
  id: '3plus1',
  name: 'Stuvvy 3+1 Meal Pass',
  price: 7999,
  period: '/ 4 months',
  billingText: '3 Months Paid • 4th Month 100% FREE',
  savingsBadge: 'BEST VALUE • 4TH MONTH FREE',
  isPopular: true,
  description: 'Pay for 3 months upfront and unlock your 4th month 100% FREE — 120 active service days of homestyle meals.',
  defaultDays: 120,
  ratePerDay: 66.65,
  features: [
    '3 Months Paid + Full 4th Month 100% FREE',
    '120 active service days of fresh home cooking',
    '1 Meal ₹4,197 • Any 2 Meals ₹5,697 • All 3 Meals ₹7,999',
    'Priority morning & evening Coimbatore doorstep delivery',
    'Flexible pause & validity carryover before 6 AM IST',
    'Dedicated Kitchen Care support desk'
  ]
};

export const SUBSCRIPTION_PLANS: PlanOption[] = [
  {
    id: 'daily',
    name: 'Daily Plan',
    price: 149,
    period: '/ day',
    billingText: 'Single-day trial • Zero commitment',
    description: 'Try fresh home-style South Indian cooking for a single day with zero long-term commitment.',
    defaultDays: 1,
    ratePerDay: 149,
    features: [
      'Breakfast, Lunch & Dinner home-style delivery',
      '100% fresh daily South Indian preparation',
      'Live GPS executive delivery tracking',
      'Upgrade seamlessly to Weekly or Monthly anytime'
    ]
  },
  {
    id: 'weekly',
    name: 'Weekly Plan',
    price: 689,
    period: '/ week',
    billingText: 'Billed weekly • Save 34% vs Daily',
    savingsBadge: 'POPULAR • SAVE 34%',
    isPopular: true,
    description: 'Seven active days of hassle-free homestyle Breakfast, Lunch & Dinner delivered to your door.',
    defaultDays: 7,
    ratePerDay: 98.43,
    features: [
      '7 active service days (Mon–Sat & Sunday Lunch)',
      'Rotating heritage rice, kolambu & millet tiffins',
      'Priority morning & evening Coimbatore slots',
      'Optional insulated steel tiffin box (₹699 refundable deposit)',
      'Live GPS arrival tracking & meal alerts'
    ]
  },
  {
    id: 'monthly',
    name: 'Monthly Plan',
    price: 2499,
    period: '/ month',
    billingText: 'Billed monthly • Save 44% vs Daily',
    savingsBadge: 'MOST CHOSEN • SAVE 44%',
    description: 'Complete monthly convenience with up to 5 flexible meal pauses and maximum savings.',
    defaultDays: 30,
    ratePerDay: 83.30,
    features: [
      '30 active service days (full-day pauses extend end date)',
      'Choose 1 Meal ₹1,399 • Any 2 Meals ₹1,899 • All 3 ₹2,499',
      'Up to 5 flexible pause days per monthly cycle',
      'Optional insulated box delivery (₹699 refundable deposit)',
      'Earn 12-Star Loyalty toward a 4th Month FREE',
      'Priority Kitchen Desk support'
    ]
  },
  {
    id: 'protein-bowl',
    name: 'Protein Bowl Plan',
    price: 3499,
    period: '/ month',
    billingText: '1 High-Protein Bowl/Day • Breakfast or Dinner',
    savingsBadge: 'HIGH PROTEIN • 1 MEAL/DAY',
    description: 'High-protein balanced meal bowl crafted fresh Monday to Saturday for Breakfast OR Dinner.',
    defaultDays: 30,
    ratePerDay: 116.63,
    features: [
      '30 active service days (1 Protein Bowl per day)',
      'Choose Breakfast OR Dinner in checkout',
      'High-protein home-style portions crafted Mon–Sat',
      'Up to 5 pause days per monthly cycle (+ auto extension)',
      'Optional insulated box delivery (₹699 refundable deposit)',
      'Eligible for 12-Star Monthly Loyalty rewards'
    ]
  },
  PLAN_3_PLUS_1
];

interface PricingSectionProps {
  selectedPlan: PlanOption | null;
  onSelectPlan: (plan: PlanOption, customDays?: number, calculatedPrice?: number) => void;
  onViewMenu?: (planId: 'daily' | 'weekly' | 'monthly') => void;
  isCompactView?: boolean;
  user?: UserProfile;
}

export const PricingSection: React.FC<PricingSectionProps> = ({ 
  selectedPlan, 
  onSelectPlan,
  onViewMenu,
  isCompactView = false,
  user
}) => {
  // Check if current logged in user has a specific assigned plan from customers.csv
  const userPlanNormalized = (user?.plan || '').trim().toLowerCase();
  const assignedPlan = userPlanNormalized 
    ? (userPlanNormalized.includes('protein') || userPlanNormalized.includes('bowl')
        ? SUBSCRIPTION_PLANS.find((p) => p.id === 'protein-bowl') || null
        : SUBSCRIPTION_PLANS.find(p => p.id === userPlanNormalized || userPlanNormalized.includes(p.id) || p.name.toLowerCase().includes(userPlanNormalized)) || null)
    : null;

  // Upgrade modal & unlocked plans state
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [showAllPlansUnlocked, setShowAllPlansUnlocked] = useState(false);

  // Compute subscription schedule and expiration status
  const schedule = user?.startDate ? calculateSubscriptionSchedule(user.startDate, user.purchaseDate, user.plan) : null;
  const isPlanExpired = schedule
    ? schedule.status === 'Expired' || Boolean(user?.orderStatus && (
        user.orderStatus.toLowerCase().includes('closed') ||
        user.orderStatus.toLowerCase().includes('expired') ||
        user.orderStatus.toLowerCase().includes('completed')
      ))
    : Boolean(user?.orderStatus && (
        user.orderStatus.toLowerCase().includes('closed') ||
        user.orderStatus.toLowerCase().includes('expired') ||
        user.orderStatus.toLowerCase().includes('completed')
      ));

  // Pricing calculation for Stuvvy 3+1 Meal Pass (Unified: Pay ₹7,999 for 3 months, get 4th month FREE)
  const pricing3Plus1 = calculate3Plus1Pricing(user);

  // The 3 standard plans for the bottom grid
  const standardPlans = SUBSCRIPTION_PLANS.filter(p => p.id !== '3plus1');
  const plansToDisplay = (assignedPlan && assignedPlan.id !== '3plus1' && !showAllPlansUnlocked)
    ? [assignedPlan]
    : standardPlans;

  const userPaidAmount = user?.paymentAmount
    ? parseInt(user.paymentAmount.replace(/\D/g, ''), 10) || undefined
    : undefined;

  // State for days selector per plan
  const [daysState, setDaysState] = useState<Record<string, number>>({
    daily: 1,
    weekly: 7,
    monthly: 30,
    'protein-bowl': 30,
  });

  // State to track dismiss or active suggestion popup (hidden if user already has an assigned plan)
  const [showWeeklySuggestion, setShowWeeklySuggestion] = useState(true);

  const handleIncrementDays = (planId: string) => {
    setDaysState(prev => ({
      ...prev,
      [planId]: (prev[planId] || 1) + 1
    }));
  };

  const handleDecrementDays = (planId: string) => {
    setDaysState(prev => ({
      ...prev,
      [planId]: Math.max(1, (prev[planId] || 1) - 1)
    }));
  };

  const getCalculatedPrice = (plan: PlanOption) => {
    const days = daysState[plan.id] || plan.defaultDays;
    return Math.round(days * plan.ratePerDay);
  };

  const handleApplyWeeklyPlan = () => {
    const weeklyPlan = SUBSCRIPTION_PLANS.find(p => p.id === 'weekly') || SUBSCRIPTION_PLANS[1];
    setDaysState(prev => ({ ...prev, weekly: 7 }));
    onSelectPlan(weeklyPlan, 7, 689);
  };

  return (
    <section id="pricing" className={`${isCompactView ? 'p-1' : 'py-12 sm:py-16 max-w-6xl mx-auto px-4 sm:px-6'}`}>
      
      {/* Section Header */}
      {!isCompactView && (
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-600 bg-zinc-100 px-3 py-1 rounded-full border border-zinc-200">
            {assignedPlan && !showAllPlansUnlocked ? (isPlanExpired ? 'Plan Expired' : 'Your Registered Plan') : 'Flexible Subscription Options'}
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-zinc-950 font-heading mt-3 tracking-tight">
            {assignedPlan && !showAllPlansUnlocked
              ? (isPlanExpired ? `Subscription Ended: ${assignedPlan.name}` : `Your Assigned Plan: ${assignedPlan.name}`)
              : 'Select Your Meal Subscription'}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500 font-medium mt-2 leading-relaxed">
            {assignedPlan && !showAllPlansUnlocked ? (
              <span>
                Registered under <strong>{user?.fullName}</strong>
                {user?.startDate ? ` • Deliveries began ${user.startDate}` : ''}
                {schedule?.endDateStr ? ` • Ended ${schedule.endDateStr}` : ''}.
              </span>
            ) : (
              'Adjust days to automatically calculate your price. Pause or change plans anytime.'
            )}
          </p>
        </div>
      )}

      {/* ========================================================================= */}
      {/* OBJECTIVE 2: STUVVY 3+1 MEAL PASS - CENTER TOP HORIZONTAL CARD (WHITE BG & BLACK LETTERS) */}
      {/* ========================================================================= */}
      <div className="w-full mb-10 text-left">
        <div className="bg-white text-zinc-950 rounded-2xl sm:rounded-2xl border border-[#EAE6DF] p-5 sm:p-7 md:p-8 lg:p-9 shadow-xl relative overflow-hidden transition-all">
          <div className="relative z-10 flex flex-col lg:flex-row items-stretch justify-between gap-6 lg:gap-8">
            
            {/* LEFT / CONTENT COLUMN */}
            <div className="space-y-4 flex-1 min-w-0">
              {/* TOP BRAND LOGO & BADGES */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <img
                  src="/stuvvy-logo-horizontal.png"
                  alt="Stuvvy"
                  className="h-8 sm:h-9 w-auto object-contain"
                />
                <span className="text-[10px] sm:text-xs font-mono font-black uppercase tracking-widest bg-[#134E26] text-white px-3 py-1 rounded-full shadow-xs">
                  ★ NEW LAUNCH
                </span>
                <span className="text-[10px] sm:text-xs font-mono font-bold uppercase tracking-wider bg-zinc-100 text-zinc-700 px-3 py-1 rounded-full border border-zinc-200">
                  SUBSCRIBE 3 MONTHS • GET 4TH MONTH FREE
                </span>
              </div>

              {/* HEADLINE & PROMOTIONAL COPY (STUVVY OSTRICH DISPLAY FONT) */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono font-bold text-zinc-500 uppercase tracking-widest">
                  {STUVVY_3_PLUS_1_CONFIG.headline}
                </div>
                <h3 className="font-heading text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-zinc-950 leading-none">
                  {STUVVY_3_PLUS_1_CONFIG.name}
                </h3>
                <p className="font-heading text-sm sm:text-base font-extrabold text-zinc-800 leading-snug">
                  {STUVVY_3_PLUS_1_CONFIG.tagline}
                </p>
                <p className="text-xs text-zinc-600 font-medium leading-relaxed max-w-xl">
                  {STUVVY_3_PLUS_1_CONFIG.subheadline} Total 120 days of authentic stone-ground homely meals with zero hassle.
                </p>
              </div>

              {/* BULLET HIGHLIGHTS (BLACK LETTERS WITH CRISP CHECK ICONS) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 text-xs font-bold text-zinc-800">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-zinc-100 border border-zinc-300 flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3] text-zinc-950" />
                  </div>
                  <span>90 Days Paid + 30 Days Free (120 Days)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-zinc-100 border border-zinc-300 flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3] text-zinc-950" />
                  </div>
                  <span>Full Access (South, North, Healthy)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-zinc-100 border border-zinc-300 flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3] text-zinc-950" />
                  </div>
                  <span>Priority Delivery Slot Lock</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-zinc-100 border border-zinc-300 flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3] text-zinc-950" />
                  </div>
                  <span>Pause & Shift Dates Anytime</span>
                </div>
              </div>
            </div>

            {/* RIGHT / PRICING BREAKDOWN & CTA COLUMN */}
            <div className="lg:w-[380px] shrink-0 bg-zinc-50 border border-zinc-200 rounded-2xl p-4 sm:p-6 flex flex-col justify-between space-y-4">
              
              <div className="space-y-2 text-left">
                <div className="flex items-center justify-between text-xs text-zinc-600 font-semibold">
                  <span>Three-Month Package (90 Days)</span>
                  <span className="font-mono text-zinc-950 font-bold">₹{pricing3Plus1.packagePrice.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-zinc-700">
                  <span>Fourth Month (30 Days)</span>
                  <span className="font-mono text-emerald-700 font-bold uppercase">100% FREE (₹0)</span>
                </div>

                <div className="pt-2 border-t border-zinc-200 flex items-baseline justify-between">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-zinc-500 font-bold block">
                      Total Payable Amount
                    </span>
                    <span className="font-heading text-3xl sm:text-4xl font-black text-zinc-950 tracking-tight leading-none">
                      ₹{pricing3Plus1.finalPayable.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono font-bold uppercase bg-[#134E26] text-white px-2 py-0.5 rounded shadow-2xs">
                    4 MONTHS TOTAL
                  </span>
                </div>

                <p className="text-[11px] text-zinc-600 font-medium leading-tight pt-1 font-mono">
                  Effective rate: ₹{STUVVY_3_PLUS_1_CONFIG.effectiveRatePerDay.toFixed(2)} / day for 120 days of fresh homely meals.
                </p>
              </div>

              {/* CTA BUTTON (HIGH-CONTRAST BLACK BUTTON WITH WHITE LETTERS) */}
              <button
                type="button"
                onClick={() => onSelectPlan(PLAN_3_PLUS_1, 120, pricing3Plus1.finalPayable)}
                className="w-full py-4 px-5 rounded-2xl bg-[#EA7317] hover:bg-[#D56510] text-white font-black text-xs sm:text-sm tracking-wider uppercase transition-all shadow-xl flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] hover:scale-[1.01]"
              >
                <span>{STUVVY_3_PLUS_1_CONFIG.ctaText}</span>
                <ArrowRight className="w-4 h-4 stroke-[3]" />
              </button>
            </div>

          </div>
        </div>
      </div>

      {/* WEEKLY SUBSCRIPTION POPUP / SUGGESTION BANNER (Only shown when not restricted to single assigned plan) */}
      {!assignedPlan && showWeeklySuggestion && (
        <div className="mb-8 bg-[#134E26] text-white p-5 sm:p-6 rounded-2xl shadow-xl border border-zinc-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top duration-300">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center shrink-0 text-amber-300 shadow-xs border border-white/10">
              <Lightbulb className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-amber-500/20 text-amber-300 font-extrabold text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-md border border-amber-500/30">
                  💡 Smart Recommendation
                </span>
                <span className="text-xs text-zinc-400 font-medium">Weekly Subscription Suggestion</span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-zinc-100 mt-1.5 leading-snug">
                Switch to <strong className="text-white underline underline-offset-2">Weekly Subscription (7 Days @ ₹689)</strong> to save 34% per day compared to daily orders!
              </p>
              <p className="text-[11px] text-zinc-400 font-medium mt-0.5">
                Enjoy hassle-free Mon-Sun menu selection + priority delivery slots.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              onClick={handleApplyWeeklyPlan}
              className="bg-white hover:bg-zinc-100 text-zinc-950 font-black text-xs px-5 py-3 rounded-2xl shadow-md transition-all flex items-center gap-2 hover:scale-[1.02] cursor-pointer"
            >
              <span>Activate Weekly Plan (₹689)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Pricing Cards Grid (Renders ONLY assigned plan if user has one, or all standard plans if not) */}
      <div className={`grid grid-cols-1 ${plansToDisplay.length === 1 ? 'max-w-lg mx-auto' : isCompactView ? 'gap-4' : plansToDisplay.length >= 4 ? 'md:grid-cols-2 lg:grid-cols-4 gap-5' : 'md:grid-cols-3 gap-6'} items-stretch`}>
        {plansToDisplay.map((plan) => {
          const isSelected = selectedPlan?.id === plan.id;
          const currentDays = daysState[plan.id] || plan.defaultDays;
          const isAssigned = assignedPlan?.id === plan.id;
          const calculatedPrice = isAssigned && userPaidAmount ? userPaidAmount : getCalculatedPrice(plan);
          const isSpotlight = Boolean((plan.id === 'monthly' || plan.isPopular) && !isAssigned);

          return (
            <div
              key={plan.id}
              className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between transition-all relative ${
                isSpotlight
                  ? 'bg-[#134E26] text-white border-2 border-[#134E26] shadow-lg'
                  : plan.isPopular
                    ? 'bg-white border-2 border-[#134E26] shadow-md'
                    : 'bg-white border border-[#EAE6DF] shadow-xs hover:border-[#C9E7D2]'
              }`}
            >
              {/* Savings / Popular / Assigned Badge */}
              {isAssigned ? (
                isPlanExpired ? (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#134E26] text-white text-[10px] font-black uppercase tracking-widest px-4 py-1 rounded-full shadow-md whitespace-nowrap border border-[#0E3A1C] flex items-center gap-1.5">
                    <AlertCircle className="w-3 h-3 text-red-400" />
                    <span>Plan Expired • Ended {schedule?.endDateStr || 'Recently'}</span>
                  </div>
                ) : (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-emerald-600 text-white text-[10px] font-black uppercase tracking-widest px-4 py-1 rounded-full shadow-md whitespace-nowrap border border-emerald-500 flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-emerald-200" />
                    <span>Your Active Plan • Paid ₹{userPaidAmount || calculatedPrice}</span>
                  </div>
                )
              ) : plan.savingsBadge ? (
                <div className={`absolute -top-3.5 left-1/2 -translate-x-1/2 text-white text-[10px] font-black uppercase tracking-widest px-3.5 py-1 rounded-full shadow-md whitespace-nowrap ${
                  isSpotlight ? 'bg-[#EA7317] border border-[#D56510]' : 'bg-[#134E26] border border-[#0E3A1C]'
                }`}>
                  {plan.savingsBadge}
                </div>
              ) : null}

              <div>
                {/* Plan Header */}
                <div className="flex items-center justify-between gap-2">
                  <h3 className={`text-lg font-extrabold font-heading ${isSpotlight ? 'text-white' : 'text-[#181A18]'}`}>
                    {plan.name}
                  </h3>
                  {plan.id === 'weekly' && (
                    <span className="text-[10px] font-bold text-[#134E26] bg-[#EAF7EE] px-2.5 py-0.5 rounded-full border border-[#C9E7D2]">
                      Recommended
                    </span>
                  )}
                </div>

                <p className={`text-xs font-medium mt-1 leading-relaxed ${isSpotlight ? 'text-[#D5F2DD]' : 'text-[#6B726C]'}`}>
                  {plan.description}
                </p>

                {/* DAY INCREASING & DECREASING CONTROL BUTTONS (STATIC WHEN EXPIRED) */}
                {isAssigned && isPlanExpired ? (
                  <div className="mt-5 p-3.5 bg-zinc-100/90 border border-zinc-200 rounded-2xl flex items-center justify-between text-xs font-bold text-zinc-700">
                    <span className="text-[11px] text-zinc-500 font-bold">Subscription Duration:</span>
                    <span className="text-xs font-black text-zinc-900 bg-white px-3 py-1 rounded-xl border border-zinc-200 shadow-2xs">
                      {currentDays} {currentDays === 1 ? 'Day' : 'Days'} (Completed)
                    </span>
                  </div>
                ) : (
                  <div className={`mt-5 p-3.5 rounded-2xl space-y-2 border ${
                    isSpotlight ? 'bg-[#0E3A1C] border-[#1F6B36]' : 'bg-[#FBF7EE] border-[#EAE6DF]'
                  }`}>
                    <div className={`flex items-center justify-between text-xs font-extrabold ${isSpotlight ? 'text-white' : 'text-zinc-900'}`}>
                      <span className={`text-[11px] font-bold ${isSpotlight ? 'text-[#D5F2DD]' : 'text-zinc-600'}`}>Subscription Days:</span>
                      <div className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border shadow-2xs ${
                        isSpotlight ? 'bg-[#134E26] border-[#25733D]' : 'bg-white border-[#EAE6DF]'
                      }`}>
                        <button
                          type="button"
                          onClick={() => handleDecrementDays(plan.id)}
                          className={`w-6 h-6 rounded-lg flex items-center justify-center font-black transition-colors cursor-pointer ${
                            isSpotlight
                              ? 'bg-[#1C6333] hover:bg-[#EA7317] text-white'
                              : 'bg-[#FBF7EE] hover:bg-[#134E26] hover:text-white text-[#181A18]'
                          }`}
                          title="Decrease Day"
                        >
                          <Minus className="w-3.5 h-3.5 stroke-[3]" />
                        </button>

                        <span className={`text-xs font-black min-w-[50px] text-center ${isSpotlight ? 'text-white' : 'text-zinc-900'}`}>
                          {currentDays} {currentDays === 1 ? 'Day' : 'Days'}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleIncrementDays(plan.id)}
                          className={`w-6 h-6 rounded-lg flex items-center justify-center font-black transition-colors cursor-pointer ${
                            isSpotlight
                              ? 'bg-[#1C6333] hover:bg-[#EA7317] text-white'
                              : 'bg-[#FBF7EE] hover:bg-[#134E26] hover:text-white text-[#181A18]'
                          }`}
                          title="Increase Day"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[3]" />
                        </button>
                      </div>
                    </div>

                    <p className={`text-[10px] font-medium text-right ${isSpotlight ? 'text-[#A7D8B5]' : 'text-zinc-400'}`}>
                      Rate: ₹{plan.ratePerDay.toFixed(2)}/day
                    </p>
                  </div>
                )}

                {/* DYNAMIC PRICE DISPLAY */}
                <div className="my-5">
                  <div className="flex items-baseline gap-1.5">
                    <span className={`text-3xl sm:text-4xl font-black font-heading tracking-tight ${isSpotlight ? 'text-white' : 'text-[#181A18]'}`}>
                      ₹{calculatedPrice.toLocaleString('en-IN')}
                    </span>
                    <span className={`text-xs font-bold ${isSpotlight ? 'text-[#D5F2DD]' : 'text-zinc-500'}`}>
                      {isAssigned && userPaidAmount ? 'Paid in full' : `for ${currentDays} ${currentDays === 1 ? 'day' : 'days'}`}
                    </span>
                  </div>
                  <p className={`text-[11px] font-medium mt-1 ${isSpotlight ? 'text-[#A7D8B5]' : 'text-zinc-400'}`}>
                    {isAssigned && userPaidAmount ? `Registered & Paid for ${plan.name}` : plan.billingText}
                  </p>
                </div>

                {/* CALLOUT BANNER (EXPIRED NOTICE OR ACTIVE PLAN OR PROMO) */}
                {isAssigned && isPlanExpired ? (
                  <div className="mb-5 p-2.5 bg-zinc-100 border border-zinc-200 rounded-xl text-[11px] text-zinc-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-zinc-700 shrink-0" />
                    <span className="font-bold text-[10px]">
                      Your {plan.name} has ended. Upgrade or renew to continue delicious meals without interruption!
                    </span>
                  </div>
                ) : isAssigned && userPaidAmount ? (
                  <div className="mb-5 p-2.5 bg-emerald-50 border border-emerald-200/80 rounded-xl text-[11px] text-emerald-900 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span className="font-bold text-[10px]">
                      Your subscription is active and verified by kitchen dispatch.
                    </span>
                  </div>
                ) : plan.id !== 'weekly' ? (
                  <div className={`mb-5 p-2.5 rounded-xl text-[11px] flex items-center justify-between gap-2 border ${
                    isSpotlight ? 'bg-[#0E3A1C] border-[#1F6B36] text-[#D5F2DD]' : 'bg-[#FBF7EE] border-[#EAE6DF] text-zinc-700'
                  }`}>
                    <span className="font-medium text-[10px]">
                      💡 Tip: Weekly plan (7 days) saves 34%!
                    </span>
                    <button
                      onClick={handleApplyWeeklyPlan}
                      className={`text-[10px] font-black hover:underline shrink-0 cursor-pointer ${isSpotlight ? 'text-[#EA7317]' : 'text-[#134E26]'}`}
                    >
                      Switch Weekly
                    </button>
                  </div>
                ) : (
                  <div className="mb-5 p-2.5 bg-[#EAF7EE] border border-[#C9E7D2] rounded-xl text-[11px] text-[#134E26] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#134E26] shrink-0" />
                    <span className="font-bold text-[10px]">
                      Best Choice! Saves ₹350+ every 7 days.
                    </span>
                  </div>
                )}

                <hr className={`my-4 ${isSpotlight ? 'border-[#1F6B36]' : 'border-[#EAE6DF]'}`} />

                {/* Feature Bullet List */}
                <ul className="space-y-2.5 mb-6">
                  {plan.features.map((feature, i) => (
                    <li key={i} className={`flex items-start gap-2 text-xs font-medium ${isSpotlight ? 'text-[#EBF7EE]' : 'text-zinc-700'}`}>
                      <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
                        isSpotlight ? 'bg-[#1D6D36] text-white border-[#2E854A]' : 'bg-[#EAF7EE] text-[#134E26] border-[#C9E7D2]'
                      }`}>
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* VIEW MENU & SELECT PLAN BUTTONS */}
              <div className="space-y-2 mt-2">
                <button
                  type="button"
                  onClick={() => onViewMenu && onViewMenu(plan.id as 'daily' | 'weekly' | 'monthly')}
                  className={`w-full py-3 px-4 rounded-xl font-extrabold text-xs tracking-wide transition-all border flex items-center justify-center gap-2 cursor-pointer ${
                    isSpotlight
                      ? 'bg-[#0E3A1C] hover:bg-[#196331] text-white border-[#25733D]'
                      : 'bg-[#FBF7EE] hover:bg-[#F2E9D5] text-[#181A18] border-[#EAE6DF]'
                  }`}
                >
                  <Eye className={`w-4 h-4 ${isSpotlight ? 'text-[#D5F2DD]' : 'text-[#134E26]'}`} />
                  <span>View Menu ({plan.name})</span>
                </button>

                {isAssigned && isPlanExpired ? (
                  <button
                    type="button"
                    onClick={() => setIsUpgradeModalOpen(true)}
                    className="w-full py-3.5 px-4 rounded-xl font-black text-xs tracking-wide transition-all shadow-md bg-[#134E26] hover:bg-[#0E3A1C] text-white flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Upgrade Plan →</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectPlan(plan, currentDays, calculatedPrice)}
                    className={`w-full py-3.5 px-4 rounded-xl font-extrabold text-xs tracking-wide transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer ${
                      isSpotlight
                        ? 'bg-[#EA7317] hover:bg-[#D56510] text-white shadow-md'
                        : 'bg-[#134E26] hover:bg-[#0E3A1C] text-white'
                    }`}
                  >
                    <span>{isAssigned && userPaidAmount ? `Active Plan (₹${userPaidAmount})` : `Select ${plan.name} (₹${calculatedPrice})`}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* UPGRADE PLAN OPTIONS MODAL */}
      {isUpgradeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white text-zinc-950 w-full max-w-xl rounded-2xl border border-zinc-200 p-6 sm:p-8 shadow-2xl relative space-y-6 max-h-[90vh] overflow-y-auto">
            {/* CLOSE BUTTON */}
            <button
              type="button"
              onClick={() => setIsUpgradeModalOpen(false)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-700 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>

            {/* HEADER */}
            <div className="space-y-1.5 text-left pr-8">
              <span className="text-[10px] font-mono font-black uppercase tracking-widest bg-[#134E26] text-white px-3 py-1 rounded-full">
                UPGRADE YOUR PLAN
              </span>
              <h3 className="text-2xl sm:text-3xl font-black font-heading tracking-tight text-zinc-950 mt-2">
                Choose Your Next Meal Journey
              </h3>
              <p className="text-xs text-zinc-500 font-medium">
                Your previous plan has ended. Select one of the two options below to continue delicious homely meals:
              </p>
            </div>

            {/* TWO OPTIONS */}
            <div className="space-y-4 text-left">
              {/* OPTION 1: 3+1 MEAL PASS */}
              <div className="border-2 border-zinc-950 rounded-2xl p-5 sm:p-6 bg-zinc-50/50 space-y-3.5 relative overflow-hidden">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider bg-[#134E26] text-white px-2.5 py-0.5 rounded-md">
                    ★ OPTION 1 • RECOMMENDED
                  </span>
                  <span className="text-xs font-mono font-black text-zinc-900 bg-white border border-zinc-200 px-2 py-0.5 rounded-md">
                    4TH MONTH FREE
                  </span>
                </div>

                <div>
                  <h4 className="font-heading text-xl sm:text-2xl font-black tracking-tight text-zinc-950">
                    Stuvvy 3+1 Meal Pass
                  </h4>
                  <p className="text-xs text-zinc-600 font-medium mt-0.5">
                    Subscribe for 3 Months (₹7,999) upfront and enjoy your entire <strong>4th Month completely FREE</strong>!
                  </p>
                </div>

                <div className="bg-white p-3 rounded-2xl border border-zinc-200 flex items-baseline justify-between text-xs">
                  <div>
                    <div className="font-heading font-black text-2xl text-zinc-950 tracking-tight">₹7,999</div>
                    <div className="text-[10px] text-zinc-500 font-mono">for 4 Full Months (120 Days)</div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                      ₹66.65 / day effective
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsUpgradeModalOpen(false);
                    onSelectPlan(PLAN_3_PLUS_1, 120, 7999);
                  }}
                  className="w-full py-3.5 px-4 rounded-2xl font-black text-xs tracking-wide bg-[#134E26] hover:bg-[#0E3A1C] text-white flex items-center justify-center gap-2 cursor-pointer shadow-md transition-all"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>CLAIM 4TH MONTH FREE (₹7,999) →</span>
                </button>
              </div>

              {/* OPTION 2: OTHER PLANS */}
              <div className="border border-zinc-200 rounded-2xl p-5 sm:p-6 bg-white space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-zinc-100 text-zinc-700 px-2.5 py-0.5 rounded-md border border-zinc-200">
                    OPTION 2 • FLEXIBLE PLANS
                  </span>
                </div>

                <div>
                  <h4 className="text-base font-black font-heading text-zinc-950">
                    Choose Other Subscription Plans
                  </h4>
                  <p className="text-xs text-zinc-500 font-medium mt-0.5">
                    Prefer regular renewal? Pick from Daily (₹149/day), Weekly (₹689/week), or Monthly (₹2,499/month) plans.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2 rounded-xl bg-zinc-50 border border-zinc-200">
                    <div className="font-bold text-zinc-800">Daily</div>
                    <div className="text-[10px] text-zinc-500">₹149/day</div>
                  </div>
                  <div className="p-2 rounded-xl bg-zinc-50 border border-zinc-200">
                    <div className="font-bold text-zinc-800">Weekly</div>
                    <div className="text-[10px] text-zinc-500">₹689/week</div>
                  </div>
                  <div className="p-2 rounded-xl bg-zinc-50 border border-zinc-200">
                    <div className="font-bold text-zinc-800">Monthly</div>
                    <div className="text-[10px] text-zinc-500">₹2,499/mo</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsUpgradeModalOpen(false);
                    setShowAllPlansUnlocked(true);
                    setTimeout(() => {
                      const el = document.getElementById('pricing');
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }, 100);
                  }}
                  className="w-full py-3.5 px-4 rounded-2xl font-black text-xs tracking-wide bg-zinc-100 hover:bg-zinc-200 text-zinc-900 border border-zinc-200 flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <span>Select Other Plans →</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Trust Guarantee Note */}
      {!isCompactView && (
        <div className="mt-10 text-center text-xs text-zinc-400 font-medium flex items-center justify-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>No hidden fees • Instant pause or cancellation anytime • 100% Satisfaction Guarantee</span>
        </div>
      )}
    </section>
  );
};

