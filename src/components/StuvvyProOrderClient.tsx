'use client';

import React, { useState, useEffect } from 'react';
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
  ExternalLink,
  Leaf,
} from 'lucide-react';
import { STUVVY_RICH_BOWLS } from '@/data/richBowlsData';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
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
    title: 'Built for Gyms & Fitness Members',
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
  const [scannedGymName, setScannedGymName] = useState('');
  const [scannedGymLocation, setScannedGymLocation] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const gym = (sp.get('gym') || '').trim();
    const loc = (sp.get('loc') || '').trim();
    if (gym) setScannedGymName(gym);
    if (loc) setScannedGymLocation(loc);
  }, []);

  const proPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === 'protein-bowl') || {
      id: 'protein-bowl',
      name: 'Stuvvy Pro',
      price: PROTEIN_BOWL_MONTHLY_PRICE,
      period: '/ month',
      billingText: 'Gym Exclusive • 24 Bowls (6/wk) • Trial ₹237',
      description:
        'Designed for gyms, athletes and fitness communities: 6 protein bowls/week or Single Trial Bowl.',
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
        <div className="bg-[#FBF7EE] text-[#144D2E] rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3 border border-[#D8C79D]">
          <div className="flex items-center gap-3">
            <div className="bg-white rounded-lg px-2.5 py-1.5 border border-[#E4D9C5] shrink-0">
              <img
                src="/stuvvy-full-logo.png"
                alt="Stuvvy Original Logo"
                className="h-6 w-auto object-contain"
              />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#C2410C]">
                Stuvvy Pro &bull; GYM RECEPTION ORDER
              </div>
              <div className="text-xs font-semibold text-[#3D5245]">
                {packType === 'trial'
                  ? 'Single Trial Bowl (₹237)'
                  : `Monthly Pack (₹5,699 • 24 Bowls • ${offDay} Off)`}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsCheckoutOpen(false)}
            className="text-xs font-bold text-[#144D2E] hover:underline cursor-pointer"
          >
            Back to Stuvvy Pro Details
          </button>
        </div>

        <CheckoutFlow
          plan={checkoutPlanPayload}
          selectedDays={packType === 'trial' ? 1 : 28}
          initialPrice={activePrice}
          initialProPack={packType}
          initialProOffDay={offDay}
          initialReferredByGym={Boolean(scannedGymName)}
          initialGymName={scannedGymName}
          initialGymLocation={scannedGymLocation}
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
                Stuvvy Pro Request Recorded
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
      {/* HERO BANNER — LIGHT IVORY / BOTANICAL GREEN / SUBTLE AMBER         */}
      {/* ================================================================= */}
      <section className="bg-white text-[#144D2E] rounded-3xl overflow-hidden border border-[#E4D9C5] shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="bg-[#FBF7EE] rounded-xl px-3 py-1.5 border border-[#E4D9C5] inline-flex items-center">
                  <img
                    src="/stuvvy-full-logo.png"
                    alt="Stuvvy Logo"
                    className="h-7 w-auto object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF7ED] border border-[#FDBA74] text-[10px] font-black uppercase tracking-[0.2em] text-[#C2410C]">
                  <Dumbbell className="w-3.5 h-3.5" />
                  <span>Exclusive for Gyms &amp; Fitness Members</span>
                </span>
                {scannedGymName && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[10px] font-black uppercase tracking-[0.14em] text-[#144D2E]">
                    <span>Gym Partner: {scannedGymName}{scannedGymLocation ? ` • ${scannedGymLocation}` : ''}</span>
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-black uppercase tracking-[0.24em] text-[#C2410C]">
                  Stuvvy Pro &bull; YOUR WORKOUT. OUR FUEL.
                </div>
                <h1 className="font-heading text-3xl sm:text-5xl font-extrabold tracking-tight text-[#144D2E] leading-[1.06]">
                  Protein Bowls Built for Serious Training.
                </h1>
                <p className="text-xs sm:text-sm text-[#3D5245] leading-relaxed max-w-xl">
                  Fuel every session without cooking stress. Freshly prepared grilled chicken, egg, paneer, and soya protein bowls delivered for Breakfast or Dinner across Coimbatore. Order a Single Trial Bowl or lock your Monthly 24-Bowl Pack.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-4 border-t border-[#E4D9C5]">
              <div className="rounded-xl bg-[#EFF7F1] border border-[#C6E1CF] p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#4D6155]">
                  Monthly Pack
                </div>
                <div className="text-lg sm:text-xl font-black text-[#144D2E] tabular-nums mt-0.5">
                  ₹{PROTEIN_BOWL_MONTHLY_PRICE.toLocaleString('en-IN')}
                </div>
                <div className="text-[10.5px] text-[#C2410C] font-bold">
                  {STUVVY_PRO_MONTHLY_BOWLS} Bowls ({STUVVY_PRO_BOWLS_PER_WEEK}/wk)
                </div>
              </div>
              <div className="rounded-xl bg-[#FFF7ED] border border-[#FDBA74] p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#4D6155]">
                  Single Trial Pack
                </div>
                <div className="text-lg sm:text-xl font-black text-[#C2410C] tabular-nums mt-0.5">
                  ₹{STUVVY_PRO_SINGLE_TRIAL_PRICE}
                </div>
                <div className="text-[10.5px] text-[#144D2E] font-bold">
                  Per Single Bowl
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#4D6155]">
                  Rest Day Rule
                </div>
                <div className="text-sm sm:text-base font-black text-[#144D2E] mt-0.5">
                  Sunday Off
                </div>
                <div className="text-[10.5px] text-[#43594C] font-medium">
                  Or pick your rest day
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-full bg-[#FBF7EE]">
            <img
              src="/images/stuvvy-pro-chicken-bowl.jpg"
              alt="Stuvvy Pro Grilled Chicken Protein Bowl"
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2 bg-white/95 backdrop-blur-md border border-[#E4D9C5] rounded-xl px-3.5 py-2.5 shadow-sm">
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-[#C2410C]">
                  Breakfast OR Dinner Delivery
                </div>
                <div className="text-xs font-bold text-[#144D2E]">
                  Chicken &bull; Eggs &bull; Paneer &bull; Soya Bowls
                </div>
              </div>
              <Sparkles className="w-4 h-4 text-[#EA580C] shrink-0" />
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
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#C2410C]">
              Instant Gym Checkout
            </span>
            <h2 className="font-heading text-2xl font-extrabold text-[#144D2E]">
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
                  ? 'bg-[#EFF7F1] text-[#144D2E] border-[#1F7A47] ring-2 ring-[#82CAA0]/40 shadow-sm'
                  : 'bg-[#FBF7EE] text-[#144D2E] border-[#E4D9C5] hover:border-[#82CAA0]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#144D2E] text-white">
                  Monthly Pack
                </span>
                <span className="text-xs font-bold text-[#4D6155]">6 Bowls / Wk</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black font-heading tabular-nums mt-3 text-[#144D2E]">
                ₹{PROTEIN_BOWL_MONTHLY_PRICE.toLocaleString('en-IN')}
                <span className="text-xs font-semibold opacity-75"> / month</span>
              </div>
              <p className="text-xs mt-1 text-[#3D5245]">
                24 bowls across 4 weeks &bull; 1 rest day per week
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPackType('trial')}
              className={`rounded-2xl p-4 sm:p-5 border text-left transition-all cursor-pointer ${
                packType === 'trial'
                  ? 'bg-[#FFF7ED] text-[#C2410C] border-[#EA580C] ring-2 ring-[#FDBA74]/50 shadow-sm'
                  : 'bg-[#FBF7EE] text-[#144D2E] border-[#E4D9C5] hover:border-[#FDBA74]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EA580C] text-white">
                  Single Trial Pack
                </span>
                <span className="text-xs font-bold text-[#525B55]">1 Bowl</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black font-heading tabular-nums mt-3">
                ₹{STUVVY_PRO_SINGLE_TRIAL_PRICE}
                <span className="text-xs font-semibold opacity-75"> / single bowl</span>
              </div>
              <p className="text-xs mt-1 text-[#525B55]">
                Calculated from ₹5,699 / 24 bowls &bull; Try before monthly
              </p>
            </button>
          </div>

          {/* Weekly Off-Day Chooser when Monthly */}
          {packType === 'monthly' && (
            <div className="p-4 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-black text-[#144D2E] uppercase tracking-wider">
                  Choose Weekly Off Day (No Delivery Day)
                </span>
                <span className="text-[11px] font-bold text-[#C2410C]">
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
                          ? 'bg-[#DCF2E3] text-[#144D2E] border-[#1F7A47]'
                          : 'bg-white text-[#1A1F1C] border-[#DFD4BE] hover:border-[#82CAA0]'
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
                : `Order Stuvvy Pro Monthly (24 Bowls • ${offDay} Off) — ₹${PROTEIN_BOWL_MONTHLY_PRICE.toLocaleString('en-IN')}`}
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
              Why Gym Members Switch to Stuvvy Pro
            </div>
            <div className="space-y-3.5">
              {GYM_POINTERS.map((ptr) => {
                const Icon = ptr.icon;
                return (
                  <div key={ptr.title} className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#EFF7F1] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-black text-[#144D2E]">{ptr.title}</div>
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
              <div className="p-2.5 text-[11px] font-bold text-[#144D2E]">
                Chicken, Eggs, Paneer &amp; Soya
              </div>
            </div>
            <div className="rounded-2xl overflow-hidden border border-[#E4D9C5] bg-white">
              <img
                src="/images/stuvvy-pro-athlete.jpg"
                alt="Gym athlete nutrition fuel"
                className="w-full h-32 object-cover object-top"
              />
              <div className="p-2.5 text-[11px] font-bold text-[#144D2E]">
                Post-Workout Macro Consistency
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* Stuvvy'S RICH BOWLS (11 HEALTH BOWLS ON SWIGGY & Stuvvy Pro)       */}
      {/* ================================================================= */}
      <section className="bg-white border border-[#E4D9C5] rounded-3xl p-5 sm:p-8 space-y-5 shadow-2xs text-left">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#ECE2D0] pb-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF5EB] border border-[#F0B48A] text-[10px] font-black uppercase tracking-wider text-[#9A3412]">
              <span>Healthy Start of 2027 • Stuvvy&apos;s Rich Bowls (11)</span>
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#144D2E] tracking-tight">
              All 11 Health Bowls Included in Stuvvy Pro &amp; Live on Swiggy
            </h2>
            <p className="text-xs sm:text-sm text-[#4D6155] max-w-2xl">
              Try any single bowl today directly on Swiggy (₹249–₹349), or subscribe to the 24-bowl Stuvvy Pro Monthly Pack at just ₹237/bowl.
            </p>
          </div>
          <a
            href={STUVVY_CORPORATE.swiggy.orderUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#FC8019] hover:bg-[#E56D0C] text-white text-xs font-extrabold inline-flex items-center gap-2 shrink-0 self-start md:self-auto shadow-xs"
          >
            <span>Order Single Bowl on Swiggy</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {STUVVY_RICH_BOWLS.map((bowl) => (
            <div
              key={bowl.id}
              className="rounded-2xl border border-[#E4D9C5] bg-[#FFFEFA] hover:border-[#82CAA0] transition-all p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <img
                  src={bowl.image}
                  alt={bowl.name}
                  className="w-20 h-20 rounded-xl object-cover border border-[#E4D9C5] shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <span
                      className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                        bowl.isVeg
                          ? 'bg-[#ECFDF5] text-[#0F4F2B] border-[#BBF7D0]'
                          : 'bg-[#FEF2F2] text-[#C62828] border-[#FECACA]'
                      }`}
                    >
                      <Leaf className="w-2.5 h-2.5" />
                      <span>{bowl.isVeg ? 'Veg' : bowl.category}</span>
                    </span>
                    <span className="font-mono text-xs font-black text-[#144D2E]">
                      ₹{bowl.swiggyPrice}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-[#0B261A] leading-snug">
                    {bowl.name}
                  </h3>
                  <p className="text-[11px] text-[#525B55] line-clamp-2 leading-relaxed">
                    {bowl.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFE7D8] text-[11px]">
                <a
                  href={STUVVY_CORPORATE.swiggy.orderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-extrabold text-[#C2410C] hover:underline inline-flex items-center gap-1"
                >
                  <span>Swiggy ₹{bowl.swiggyPrice}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setPackType('monthly');
                    setIsCheckoutOpen(true);
                  }}
                  className="font-extrabold text-[#144D2E] bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] px-2.5 py-1 rounded-lg cursor-pointer"
                >
                  Stuvvy Pro (₹237/bowl)
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ================================================================= */}
      {/* MACRO & PROTEIN ESTIMATOR + GYM PARTNER LINK                      */}
      {/* ================================================================= */}
      <section className="space-y-4">
        <ProteinBowlCalculator compact />

        <div className="bg-[#EFF7F1] text-[#144D2E] border border-[#96D4AE] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#C2410C]">
              Are You a Gym Owner or Trainer?
            </div>
            <div className="text-sm font-bold text-[#144D2E] mt-0.5">
              Download the Stuvvy Pro Gym Reception QR Standee &amp; Fitness Partnership Proposal
            </div>
          </div>
          <Link
            href="/partner-with-us?tab=stuvvy-pro"
            className="px-4 py-2.5 rounded-xl bg-white text-[#144D2E] border border-[#82CAA0] hover:bg-[#DCF2E3] font-black text-xs inline-flex items-center gap-2 shrink-0"
          >
            <span>Open Partner Programme</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
};
