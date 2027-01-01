'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Flame,
  ArrowRight,
  Calendar,
  Dumbbell,
  Clock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { SUBSCRIPTION_PLANS } from './PricingSection';
import { CheckoutFlow, type StuvvyProOffDay } from './CheckoutFlow';
import { ProteinBowlCalculator } from './ProteinBowlCalculator';
import {
  PROTEIN_BOWL_MONTHLY_PRICE,
  STUVVY_PRO_SINGLE_TRIAL_PRICE,
  STUVVY_PRO_MONTHLY_BOWLS,
  STUVVY_PRO_BOWLS_PER_WEEK,
} from '@/utils/subscriptionUtils';

const OFF_DAYS: Array<{ day: StuvvyProOffDay; label: string }> = [
  { day: 'Sun', label: 'Sun (Default)' },
  { day: 'Mon', label: 'Mon' },
  { day: 'Tue', label: 'Tue' },
  { day: 'Wed', label: 'Wed' },
  { day: 'Thu', label: 'Thu' },
  { day: 'Fri', label: 'Fri' },
  { day: 'Sat', label: 'Sat' },
];

const GYM_POINTERS = [
  {
    icon: Dumbbell,
    title: 'Exclusive for Gyms & Gym Rats',
    detail:
      'Designed specifically for gym members, personal trainers, strength athletes, and serious fitness routines.',
  },
  {
    icon: Flame,
    title: 'High-Protein Ingredients',
    detail:
      'Freshly cooked grilled chicken, whole eggs, seared paneer, herbed soya, and fibre-rich greens every bowl.',
  },
  {
    icon: Calendar,
    title: '6 Bowls / Week • Pick Your Off Day',
    detail:
      'Monthly Pack includes 24 bowls across 4 weeks. Sunday is off by default, or select any weekday rest day.',
  },
  {
    icon: Clock,
    title: 'Try Single Bowl First (₹237)',
    detail:
      'Calculated directly from the 24-bowl monthly pack (₹5,699 / 24 = ₹237) so you can taste a single bowl anytime.',
  },
];

export const StuvvyProOrderClient: React.FC = () => {
  const { user } = useAuth();
  const [packType, setPackType] = useState<'monthly' | 'trial'>('monthly');
  const [offDay, setOffDay] = useState<StuvvyProOffDay>('Sun');
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [completedBanner, setCompletedBanner] = useState(false);

  const proPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === 'protein-bowl') || {
      id: 'protein-bowl',
      name: 'STUVVY PRO',
      price: PROTEIN_BOWL_MONTHLY_PRICE,
      period: '/ month',
      billingText: 'Gym Exclusive • 24 Bowls (6/wk) • Trial ₹237',
      description:
        'Built exclusively for gyms & gym rats — Weekly 6 protein bowls or Single Trial Bowl.',
      defaultDays: 28,
      ratePerDay: 237.46,
      features: [],
    };

  const activePrice =
    packType === 'trial' ? STUVVY_PRO_SINGLE_TRIAL_PRICE : PROTEIN_BOWL_MONTHLY_PRICE;

  const checkoutPlanPayload =
    packType === 'trial'
      ? {
          ...proPlan,
          defaultDays: 1,
          price: STUVVY_PRO_SINGLE_TRIAL_PRICE,
          period: '/ single trial bowl',
        }
      : {
          ...proPlan,
          defaultDays: 28,
          price: PROTEIN_BOWL_MONTHLY_PRICE,
          period: '/ month (24 bowls)',
        };

  if (isCheckoutOpen) {
    return (
      <div className="space-y-6">
        <div className="bg-[#0B0B0C] text-white rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3 border border-white/10">
          <div className="flex items-center gap-3">
            <div className="bg-white rounded-lg px-2.5 py-1.5 shrink-0">
              <img
                src="/stuvvy-full-logo.png"
                alt="STUVVY Original Logo"
                className="h-6 w-auto object-contain"
              />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#FB923C]">
                STUVVY PRO • GYM RECEPTION ORDER
              </div>
              <div className="text-xs font-semibold text-zinc-300">
                {packType === 'trial'
                  ? 'Single Trial Bowl (₹237)'
                  : `Monthly Pack (₹5,699 • 24 Bowls • ${offDay} Off)`}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsCheckoutOpen(false)}
            className="text-xs font-bold text-white/85 hover:text-white underline cursor-pointer"
          >
            Back to STUVVY PRO Details
          </button>
        </div>

        <CheckoutFlow
          plan={checkoutPlanPayload}
          selectedDays={packType === 'trial' ? 1 : 28}
          initialPrice={activePrice}
          initialProPack={packType}
          initialProOffDay={offDay}
          user={(user as any) || undefined}
          checkoutMode="subscription"
          onBack={() => setIsCheckoutOpen(false)}
          onCompleteCheckout={() => {
            setIsCheckoutOpen(false);
            setCompletedBanner(true);
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8 text-left">
      {completedBanner && (
        <div className="bg-[#ECFDF5] border border-[#82CAA0] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#144D2E] shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-black text-[#0B261A]">
                STUVVY PRO Request Recorded
              </div>
              <p className="text-xs text-[#3C5647] mt-0.5">
                Our kitchen verification team will confirm your payment and send your official receipt.
              </p>
            </div>
          </div>
          <Link
            href="/#dashboard"
            className="px-4 py-2 rounded-xl bg-[#144D2E] text-white text-xs font-bold shrink-0 text-center"
          >
            Open My Account
          </Link>
        </div>
      )}

      {/* ================================================================= */}
      {/* HERO BANNER — BLACK / WHITE / SUBTLE ORANGE + ORIGINAL LOGO        */}
      {/* ================================================================= */}
      <section className="bg-[#0B0B0C] text-white rounded-3xl overflow-hidden border border-[#27272A] shadow-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="bg-white rounded-xl px-3 py-1.5 inline-flex items-center">
                  <img
                    src="/stuvvy-full-logo.png"
                    alt="STUVVY Logo"
                    className="h-7 w-auto object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EA580C]/15 border border-[#EA580C]/50 text-[10px] font-black uppercase tracking-[0.2em] text-[#FB923C]">
                  <Dumbbell className="w-3.5 h-3.5" />
                  <span>Exclusive for Gyms &amp; Gym Rats</span>
                </span>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-black uppercase tracking-[0.24em] text-[#FB923C]">
                  STUVVY PRO • YOUR WORKOUT. OUR FUEL.
                </div>
                <h1 className="font-heading text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.06]">
                  Protein Bowls Built for Serious Training.
                </h1>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed max-w-xl">
                  Fuel every session without cooking stress. Freshly prepared grilled chicken, egg, paneer, and soya protein bowls delivered for Breakfast or Dinner across Coimbatore — order a Single Trial Bowl or lock your Monthly 24-Bowl Pack.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-4 border-t border-white/10">
              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Monthly Pack
                </div>
                <div className="text-lg sm:text-xl font-black text-white tabular-nums mt-0.5">
                  ₹{PROTEIN_BOWL_MONTHLY_PRICE.toLocaleString('en-IN')}
                </div>
                <div className="text-[10.5px] text-[#FB923C] font-semibold">
                  {STUVVY_PRO_MONTHLY_BOWLS} Bowls ({STUVVY_PRO_BOWLS_PER_WEEK}/wk)
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Single Trial Pack
                </div>
                <div className="text-lg sm:text-xl font-black text-white tabular-nums mt-0.5">
                  ₹{STUVVY_PRO_SINGLE_TRIAL_PRICE}
                </div>
                <div className="text-[10.5px] text-[#FB923C] font-semibold">
                  Per Single Bowl
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-xl bg-white/[0.04] border border-white/10 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Rest Day Rule
                </div>
                <div className="text-sm sm:text-base font-black text-white mt-0.5">
                  Sunday Off
                </div>
                <div className="text-[10.5px] text-zinc-300 font-medium">
                  Or pick your rest day
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-full bg-zinc-900">
            <img
              src="/images/stuvvy-pro-chicken-bowl.jpg"
              alt="STUVVY PRO Grilled Chicken Protein Bowl"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0C] via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#0B0B0C]/65 lg:via-transparent" />
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2 bg-black/70 backdrop-blur-md border border-white/15 rounded-xl px-3.5 py-2.5">
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-[#FB923C]">
                  Breakfast OR Dinner Delivery
                </div>
                <div className="text-xs font-bold text-white">
                  Chicken • Eggs • Paneer • Soya Bowls
                </div>
              </div>
              <Sparkles className="w-4 h-4 text-[#FB923C] shrink-0" />
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* PACK SELECTOR & DIRECT CHECKOUT LAUNCHER                          */}
      {/* ================================================================= */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E4D9C5] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#EA580C]">
              Instant Gym Checkout
            </span>
            <h2 className="font-heading text-2xl font-extrabold text-[#0B0B0C]">
              Select Single Trial or Monthly Package
            </h2>
            <p className="text-xs text-[#525B55]">
              Monthly packs deliver 6 protein bowls every week (24 bowls/month). Choose Single Trial to try one bowl first at ₹237.
            </p>
          </div>

          {/* Pack Switcher */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => setPackType('monthly')}
              className={`rounded-2xl p-4 sm:p-5 border text-left transition-all cursor-pointer ${
                packType === 'monthly'
                  ? 'bg-[#0B0B0C] text-white border-[#EA580C] ring-2 ring-[#EA580C]/25 shadow-md'
                  : 'bg-[#FBF7EE] text-[#0B0B0C] border-[#E4D9C5] hover:border-[#EA580C]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EA580C] text-white">
                  Monthly Pack
                </span>
                <span className="text-xs font-bold opacity-80">6 Bowls / Wk</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black font-heading tabular-nums mt-3">
                ₹{PROTEIN_BOWL_MONTHLY_PRICE.toLocaleString('en-IN')}
                <span className="text-xs font-semibold opacity-75"> / month</span>
              </div>
              <p className={`text-xs mt-1 ${packType === 'monthly' ? 'text-zinc-300' : 'text-[#525B55]'}`}>
                24 bowls across 4 weeks • 1 rest day per week
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPackType('trial')}
              className={`rounded-2xl p-4 sm:p-5 border text-left transition-all cursor-pointer ${
                packType === 'trial'
                  ? 'bg-[#0B0B0C] text-white border-[#EA580C] ring-2 ring-[#EA580C]/25 shadow-md'
                  : 'bg-[#FBF7EE] text-[#0B0B0C] border-[#E4D9C5] hover:border-[#EA580C]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-zinc-200 text-[#0B0B0C]">
                  Single Trial Pack
                </span>
                <span className="text-xs font-bold opacity-80">1 Bowl</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black font-heading tabular-nums mt-3">
                ₹{STUVVY_PRO_SINGLE_TRIAL_PRICE}
                <span className="text-xs font-semibold opacity-75"> / single bowl</span>
              </div>
              <p className={`text-xs mt-1 ${packType === 'trial' ? 'text-zinc-300' : 'text-[#525B55]'}`}>
                Calculated from ₹5,699 / 24 bowls • Try before monthly
              </p>
            </button>
          </div>

          {/* Weekly Off-Day Chooser when Monthly */}
          {packType === 'monthly' && (
            <div className="p-4 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-black text-[#0B0B0C] uppercase tracking-wider">
                  Choose Weekly Off Day (No Delivery Day)
                </span>
                <span className="text-[11px] font-bold text-[#EA580C]">
                  Active: {offDay} Off (6 Bowls/Wk)
                </span>
              </div>
              <p className="text-[11px] text-[#525B55]">
                Sunday is off by default for rest days. Prefer Monday or Wednesday rest day instead? Pick your weekday below.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {OFF_DAYS.map((opt) => {
                  const selected = offDay === opt.day;
                  return (
                    <button
                      key={opt.day}
                      type="button"
                      onClick={() => setOffDay(opt.day)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#0B0B0C] text-white border-[#0B0B0C]'
                          : 'bg-white text-[#1A1F1C] border-[#DFD4BE] hover:border-[#EA580C]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Primary Launch Button */}
          <button
            type="button"
            onClick={() => {
              setIsCheckoutOpen(true);
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className="w-full py-3.5 px-6 rounded-2xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-black text-sm flex items-center justify-between gap-3 cursor-pointer shadow-md transition-colors"
          >
            <span>
              {packType === 'trial'
                ? `Order Single Trial Bowl — ₹${STUVVY_PRO_SINGLE_TRIAL_PRICE}`
                : `Order STUVVY PRO Monthly (24 Bowls • ${offDay} Off) — ₹${PROTEIN_BOWL_MONTHLY_PRICE.toLocaleString('en-IN')}`}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          <div className="flex items-center gap-2 text-[11px] text-[#525B55]">
            <ShieldCheck className="w-4 h-4 text-[#144D2E] shrink-0" />
            <span>
              Next step lets you pick Breakfast or Dinner bowl, delivery address &amp; start date.
            </span>
          </div>
        </div>

        {/* Right Column: Gym Exclusive Pointers + Real Spread Photo */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#E4D9C5] rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#EA580C]">
              Why Gym Members Switch to STUVVY PRO
            </div>
            <div className="space-y-3.5">
              {GYM_POINTERS.map((ptr) => {
                const Icon = ptr.icon;
                return (
                  <div key={ptr.title} className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#0B0B0C] text-[#FB923C] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-black text-[#0B0B0C]">{ptr.title}</div>
                      <p className="text-[11.5px] text-[#525B55] leading-relaxed mt-0.5">
                        {ptr.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl overflow-hidden border border-[#E4D9C5] bg-white">
              <img
                src="/images/stuvvy-pro-protein-spread.jpg"
                alt="Chicken, egg, paneer and soya bowls"
                className="w-full h-32 object-cover"
              />
              <div className="p-2.5 text-[11px] font-bold text-[#0B0B0C]">
                Chicken, Eggs, Paneer &amp; Soya
              </div>
            </div>
            <div className="rounded-2xl overflow-hidden border border-[#E4D9C5] bg-white">
              <img
                src="/images/stuvvy-pro-athlete.jpg"
                alt="Gym athlete nutrition fuel"
                className="w-full h-32 object-cover object-top"
              />
              <div className="p-2.5 text-[11px] font-bold text-[#0B0B0C]">
                Post-Workout Macro Consistency
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* MACRO & PROTEIN ESTIMATOR + GYM PARTNER LINK                      */}
      {/* ================================================================= */}
      <section className="space-y-4">
        <ProteinBowlCalculator compact />

        <div className="bg-[#0B0B0C] text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#FB923C]">
              Are You a Gym Owner or Trainer?
            </div>
            <div className="text-sm font-bold text-white mt-0.5">
              Download the STUVVY PRO Gym Reception QR Standee &amp; Fitness Partnership Proposal
            </div>
          </div>
          <Link
            href="/partner-with-us?tab=stuvvy-pro"
            className="px-4 py-2.5 rounded-xl bg-white text-[#0B0B0C] hover:bg-zinc-200 font-black text-xs inline-flex items-center gap-2 shrink-0"
          >
            <span>Open Partner Programme</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
};
