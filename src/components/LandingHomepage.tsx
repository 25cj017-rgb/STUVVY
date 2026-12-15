'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Utensils, Sparkles, ShieldCheck, MapPin, CheckCircle2,
  ArrowRight, Clock, Menu, X, LogIn, Truck, Heart, Quote,
  Compass, Users, Calendar
} from 'lucide-react';
import { SUBSCRIPTION_PLANS, PLAN_3_PLUS_1, PlanOption } from './PricingSection';
import { STUVVY_CORPORATE } from '../config/corporateConfig';
import { SiteFooter } from './SiteFooter';

interface ReviewItem {
  name: string;
  review: string;
  rating?: number;
  plan?: string;
}

interface LandingHomepageProps {
  onExploreMenu: () => void;
  onViewPlans: () => void;
  onSelectPlan: (plan: PlanOption) => void;
  onOpenCustomerLogin: () => void;
  onOpenAdminLogin: () => void;
  onOpenExecutiveLogin: () => void;
  isVerifiedUser?: boolean;
  userName?: string;
  onOpenAccount?: () => void;
}

const FOOD_CATEGORIES = [
  {
    title: 'Traditional Rice Varieties',
    desc: 'Wholesome native rice & millet meals rooted in South Indian tradition.',
    image: '/dishes/south_thali.jpg',
  },
  {
    title: 'Healthy Breakfast',
    desc: 'Warm, gentle, stone-ground morning staples prepared fresh daily.',
    image: '/dishes/steamed_idli.jpg',
  },
  {
    title: 'Traditional Kolambu',
    desc: 'Slow-simmered sambar, vatha kolambu, mor kolambu & homely gravies.',
    image: '/dishes/ven_pongal.jpg',
  },
  {
    title: 'Poriyal & Vegetable Sides',
    desc: 'Fresh daily seasonal vegetables lightly tempered with traditional spices.',
    image: '/dishes/rava_upma.jpg',
  },
  {
    title: 'Healthy Meals',
    desc: 'Complete balanced thali lunches and comforting evening dinners.',
    image: '/dishes/south_thali.jpg',
  },
  {
    title: 'Steamed Food',
    desc: 'Soft idlis, idiyappam, paniyaram, and nutritious steamed selections.',
    image: '/dishes/masala_dosa.jpg',
  },
  {
    title: 'Fresh Beverages',
    desc: 'Wholesome traditional accompaniments crafted without harsh additives.',
    image: '/dishes/filter_coffee.jpg',
  },
  {
    title: 'Fruit & Snack Sides',
    desc: 'Balanced homely accompaniments to support healthy everyday living.',
    image: '/dishes/medu_vada.jpg',
  },
];

export const LandingHomepage: React.FC<LandingHomepageProps> = ({
  onExploreMenu,
  onViewPlans,
  onSelectPlan,
  onOpenCustomerLogin,
  onOpenAdminLogin,
  onOpenExecutiveLogin,
  isVerifiedUser = false,
  userName,
  onOpenAccount,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);

  useEffect(() => {
    fetch('/api/testimonials', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.testimonials)) {
          setReviews(data.testimonials.slice(0, 6));
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3E9] text-[#252820]">
      {/* ================================================================= */}
      {/* STICKY PREMIUM NAVIGATION HEADER                                  */}
      {/* ================================================================= */}
      <header className="sticky top-0 z-40 bg-[#F7F3E9]/95 backdrop-blur-md border-b border-[#E3DAC8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Logo */}
          <a href="#hero" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl overflow-hidden border border-[#C69A45]/60 bg-white shrink-0">
              <img src="/STUVVY-LOGO.jpeg" alt="Stuvvy Logo" className="w-full h-full object-cover" />
            </div>
            <div className="text-left">
              <div className="font-heading text-xl font-bold text-[#183B2B] leading-none">
                STUVVY
              </div>
              <div className="text-[10px] font-semibold text-[#777B70] mt-0.5 hidden sm:block">
                Sit back and relax, let Stuvvy serve you.
              </div>
            </div>
          </a>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-1 text-xs font-bold text-[#252820]">
            <a href="#hero" className="px-3 py-2 rounded-xl hover:bg-[#EFE8D8] hover:text-[#183B2B] transition-colors">
              Home
            </a>
            <button
              type="button"
              onClick={onExploreMenu}
              className="px-3 py-2 rounded-xl hover:bg-[#EFE8D8] hover:text-[#183B2B] transition-colors cursor-pointer"
            >
              Our Menu
            </button>
            <a href="#meal-plans" className="px-3 py-2 rounded-xl hover:bg-[#EFE8D8] hover:text-[#183B2B] transition-colors">
              Meal Plans
            </a>
            <a href="#how-it-works" className="px-3 py-2 rounded-xl hover:bg-[#EFE8D8] hover:text-[#183B2B] transition-colors">
              How It Works
            </a>
            <Link href="/about-us" className="px-3 py-2 rounded-xl hover:bg-[#EFE8D8] hover:text-[#183B2B] transition-colors">
              About Us
            </Link>
            <Link href="/contact-us" className="px-3 py-2 rounded-xl hover:bg-[#EFE8D8] hover:text-[#183B2B] transition-colors">
              Contact Us
            </Link>
          </nav>

          {/* Right Action */}
          <div className="flex items-center gap-2 shrink-0">
            {isVerifiedUser ? (
              <button
                type="button"
                onClick={onOpenAccount}
                className="px-4 py-2 rounded-xl bg-[#183B2B] hover:bg-[#214F3A] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Users className="w-3.5 h-3.5 text-[#C69A45]" />
                <span>{userName ? userName.split(' ')[0] : 'My Account'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenCustomerLogin}
                className="px-4 py-2 rounded-xl bg-[#183B2B] hover:bg-[#214F3A] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 text-[#C69A45]" />
                <span>Login / My Account</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((p) => !p)}
              className="lg:hidden w-9 h-9 rounded-xl border border-[#E3DAC8] bg-white text-[#183B2B] flex items-center justify-center cursor-pointer"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E3DAC8] bg-white px-4 py-3 space-y-1.5 text-left">
            <a href="#hero" onClick={() => setMobileMenuOpen(false)} className="block px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-[#F7F3E9]">Home</a>
            <button type="button" onClick={() => { setMobileMenuOpen(false); onExploreMenu(); }} className="block w-full text-left px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-[#F7F3E9]">Our Menu</button>
            <a href="#meal-plans" onClick={() => setMobileMenuOpen(false)} className="block px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-[#F7F3E9]">Meal Plans</a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="block px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-[#F7F3E9]">How It Works</a>
            <Link href="/about-us" onClick={() => setMobileMenuOpen(false)} className="block px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-[#F7F3E9]">About Us</Link>
            <Link href="/our-team" onClick={() => setMobileMenuOpen(false)} className="block px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-[#F7F3E9]">Our Team</Link>
            <Link href="/contact-us" onClick={() => setMobileMenuOpen(false)} className="block px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-[#F7F3E9]">Contact Us</Link>
            <div className="pt-2 border-t border-[#EFE8D8] grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setMobileMenuOpen(false); onOpenAdminLogin(); }} className="py-2 rounded-xl bg-[#EFE8D8] text-[#183B2B] text-[11px] font-extrabold">Admin Portal</button>
              <button type="button" onClick={() => { setMobileMenuOpen(false); onOpenExecutiveLogin(); }} className="py-2 rounded-xl bg-[#EFE8D8] text-[#183B2B] text-[11px] font-extrabold">Delivery Exec</button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* ================================================================= */}
        {/* SECTION 1 – HERO                                                  */}
        {/* ================================================================= */}
        <section id="hero" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center text-left">
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-2 bg-[#EFE8D8] border border-[#C69A45]/40 text-[#183B2B] px-3.5 py-1.5 rounded-full text-[11px] font-extrabold tracking-wide">
                <MapPin className="w-3.5 h-3.5 text-[#873F2B]" />
                <span>Coimbatore, Tamil Nadu • Est. {STUVVY_CORPORATE.foundedDate}</span>
              </div>

              <h1 className="heading-hero font-heading text-[#183B2B] font-normal">
                Healthy Eating. The Taste of Home.
              </h1>

              <p className="text-sm sm:text-base text-[#777B70] leading-relaxed max-w-xl font-medium">
                Discover thoughtfully prepared everyday meals inspired by traditional home cooking. Healthy food, familiar flavours and convenient meal subscriptions from Stuvvy.
              </p>

              <p className="text-xs sm:text-sm font-bold text-[#873F2B] italic font-heading">
                “Sit back and relax, let Stuvvy serve you.”
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onExploreMenu}
                  className="px-6 py-3 rounded-xl bg-[#183B2B] hover:bg-[#214F3A] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-sm transition-all"
                >
                  <Utensils className="w-4 h-4 text-[#C69A45]" />
                  <span>Explore Our Menu</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onViewPlans}
                  className="px-6 py-3 rounded-xl bg-white hover:bg-[#EFE8D8] text-[#183B2B] border border-[#C69A45] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all"
                >
                  <Sparkles className="w-4 h-4 text-[#C69A45]" />
                  <span>View Meal Plans</span>
                </button>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-4 text-[11px] font-bold text-[#777B70]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#183B2B]" />
                  <span>FSSAI Reg: {STUVVY_CORPORATE.fssai.registrationNumber}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#183B2B]" />
                  <span>Breakfast, Lunch &amp; Dinner (Sun: Lunch Only)</span>
                </span>
              </div>
            </div>

            {/* Hero Visual Bento */}
            <div className="lg:col-span-6 grid grid-cols-12 gap-3 sm:gap-4">
              <div className="col-span-7 rounded-3xl overflow-hidden border border-[#E3DAC8] bg-white shadow-md aspect-[4/4.3]">
                <img
                  src="/dishes/south_thali.jpg"
                  alt="Authentic South Indian home-style meal thali"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="col-span-5 grid grid-rows-2 gap-3 sm:gap-4">
                <div className="rounded-2xl overflow-hidden border border-[#E3DAC8] bg-white shadow-sm">
                  <img
                    src="/dishes/steamed_idli.jpg"
                    alt="Steamed home-style South Indian idli breakfast"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="rounded-2xl overflow-hidden border border-[#E3DAC8] bg-white shadow-sm">
                  <img
                    src="/dishes/ven_pongal.jpg"
                    alt="Freshly prepared traditional pongal"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 2 – OUR PHILOSOPHY                                        */}
        {/* ================================================================= */}
        <section className="bg-[#EFE8D8]/70 border-y border-[#E3DAC8] py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center text-left">
            <div className="lg:col-span-6 space-y-4">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B]">
                Our Philosophy
              </span>
              <h2 className="heading-section font-heading text-[#183B2B]">
                More Than Food. A Feeling of Home.
              </h2>
              <p className="text-sm sm:text-base text-[#252820]/85 leading-relaxed">
                Conventional hotel and restaurant food is crafted for occasional indulgence. Stuvvy was created for everyday nourishment — delivering the comfort, balanced nutrition, and authentic familiarity of home-cooked South Indian meals.
              </p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white border border-[#E3DAC8] rounded-2xl p-5 space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#183B2B] bg-[#EFE8D8] px-2.5 py-0.5 rounded-full inline-block">
                  Stuvvy Home Kitchen
                </span>
                <p className="text-xs text-[#252820] leading-relaxed font-medium">
                  Traditional rice varieties, balanced kolambu and poriyal, native millets, steamed breakfast staples, and gentle homestyle seasoning suited for daily eating.
                </p>
              </div>
              <div className="bg-white/70 border border-[#E3DAC8] rounded-2xl p-5 space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#777B70] bg-[#F7F3E9] px-2.5 py-0.5 rounded-full inline-block">
                  Not Restaurant Food
                </span>
                <p className="text-xs text-[#777B70] leading-relaxed font-medium">
                  Built for professionals, students, and families seeking a reliable everyday habit of healthy living instead of heavy commercial restaurant meals.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 3 – EXPLORE OUR FOOD                                      */}
        {/* ================================================================= */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8 text-left">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B]">
                Explore Our Food
              </span>
              <h2 className="heading-section font-heading text-[#183B2B]">
                Wholesome Categories Crafted for Everyday Living
              </h2>
            </div>
            <button
              type="button"
              onClick={onExploreMenu}
              className="text-xs font-extrabold text-[#183B2B] hover:text-[#873F2B] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <span>View Weekly Menu Schedule</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FOOD_CATEGORIES.map((cat) => (
              <div
                key={cat.title}
                onClick={onExploreMenu}
                className="bg-white border border-[#E3DAC8] rounded-2xl overflow-hidden shadow-2xs hover:shadow-md transition-all cursor-pointer group flex flex-col"
              >
                <div className="h-36 w-full overflow-hidden bg-[#EFE8D8]">
                  <img
                    src={cat.image}
                    alt={cat.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-4 space-y-1 flex-1">
                  <h3 className="font-heading text-base font-bold text-[#183B2B]">{cat.title}</h3>
                  <p className="text-xs text-[#777B70] leading-relaxed">{cat.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 4 – HOW STUVVY WORKS                                      */}
        {/* ================================================================= */}
        <section id="how-it-works" className="bg-white border-y border-[#E3DAC8] py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 text-left">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B]">
                How Stuvvy Works
              </span>
              <h2 className="heading-section font-heading text-[#183B2B]">
                Three Simple Steps to Home-Style Meals
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  step: '01',
                  title: 'Explore the menu.',
                  desc: 'Browse our rotating Monday–Saturday Breakfast, Lunch & Dinner schedule and Sunday Lunch specials.',
                  icon: Utensils,
                },
                {
                  step: '02',
                  title: 'Choose your meal subscription.',
                  desc: 'Select Daily, Weekly, or Monthly subscription plans with flexible meal-wise pause controls.',
                  icon: Calendar,
                },
                {
                  step: '03',
                  title: 'Enjoy convenient meal deliveries.',
                  desc: 'Our local Coimbatore delivery team brings freshly cooked meals right to your home or workplace.',
                  icon: Truck,
                },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div
                    key={s.step}
                    className="bg-[#F7F3E9] border border-[#E3DAC8] rounded-2xl p-6 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-black text-[#C69A45] bg-[#183B2B] px-2.5 py-1 rounded-lg">
                        STEP {s.step}
                      </span>
                      <Icon className="w-5 h-5 text-[#183B2B]" />
                    </div>
                    <h3 className="font-heading text-xl text-[#183B2B]">{s.title}</h3>
                    <p className="text-xs sm:text-sm text-[#777B70] leading-relaxed">{s.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 5 – MEAL PLANS (DYNAMIC BACKEND CONFIG, ZERO HARDCODING)   */}
        {/* ================================================================= */}
        <section id="meal-plans" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8 text-left">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B]">
                Subscription Plans
              </span>
              <h2 className="heading-section font-heading text-[#183B2B]">
                Flexible Daily, Weekly &amp; Monthly Meal Plans
              </h2>
              <p className="text-xs sm:text-sm text-[#777B70] max-w-2xl">
                Monday to Saturday covers Breakfast, Lunch &amp; Dinner schedules. Sundays feature Lunch Only service. Consecutive paid Monthly subscriptions earn 12-Star loyalty progress toward a 4th-month Free Meal Pass.
              </p>
            </div>
            <button
              type="button"
              onClick={onViewPlans}
              className="px-4 py-2.5 rounded-xl bg-[#EFE8D8] hover:bg-[#e5dcc6] text-[#183B2B] text-xs font-extrabold cursor-pointer shrink-0"
            >
              Compare Full Plans
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...SUBSCRIPTION_PLANS, PLAN_3_PLUS_1].map((plan) => (
              <div
                key={plan.id}
                className={`rounded-2xl p-5 border flex flex-col justify-between space-y-4 ${
                  plan.id === '3plus1'
                    ? 'bg-[#183B2B] text-white border-[#C69A45]'
                    : 'bg-white border-[#E3DAC8] text-[#252820]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                        plan.id === '3plus1'
                          ? 'bg-[#C69A45] text-[#183B2B]'
                          : 'bg-[#EFE8D8] text-[#183B2B]'
                      }`}
                    >
                      {plan.defaultDays} Days
                    </span>
                  </div>
                  <h3 className={`font-heading text-xl ${plan.id === '3plus1' ? 'text-white' : 'text-[#183B2B]'}`}>
                    {plan.name}
                  </h3>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-black font-heading">₹{plan.price.toLocaleString('en-IN')}</span>
                    <span className={`text-xs ${plan.id === '3plus1' ? 'text-[#EFE8D8]/80' : 'text-[#777B70]'}`}>
                      {plan.period}
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed ${plan.id === '3plus1' ? 'text-[#EFE8D8]/90' : 'text-[#777B70]'}`}>
                    {plan.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPlan(plan)}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                    plan.id === '3plus1'
                      ? 'bg-[#C69A45] hover:bg-[#b58a38] text-[#183B2B]'
                      : 'bg-[#183B2B] hover:bg-[#214F3A] text-white'
                  }`}
                >
                  Choose {plan.name}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 6 – WHY STUVVY & SECTION 7 – OUR PRESENCE                 */}
        {/* ================================================================= */}
        <section className="bg-[#EFE8D8]/60 border-y border-[#E3DAC8] py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 text-left">
            {/* Why Stuvvy */}
            <div className="lg:col-span-6 space-y-5">
              <div className="space-y-1">
                <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B]">
                  Why Stuvvy
                </span>
                <h2 className="heading-section font-heading text-[#183B2B]">
                  Designed for Daily Health, Comfort &amp; Reliability
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  'Traditional food inspiration',
                  'Home-style meal experience',
                  'Healthy everyday options',
                  'Flexible subscription management',
                  'Convenient local delivery',
                  'Customer-focused support',
                ].map((reason) => (
                  <div
                    key={reason}
                    className="bg-white border border-[#E3DAC8] rounded-xl p-3.5 flex items-center gap-2.5 text-xs font-extrabold text-[#252820]"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#183B2B] shrink-0" />
                    <span>{reason}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Our Presence */}
            <div className="lg:col-span-6 bg-white border border-[#E3DAC8] rounded-2xl p-6 space-y-5">
              <div className="space-y-1">
                <span className="text-[11px] font-black uppercase tracking-widest text-[#183B2B]">
                  Our Presence
                </span>
                <h2 className="text-2xl font-heading text-[#183B2B]">
                  Serving Coimbatore • Future Expansion Ahead
                </h2>
              </div>

              <div className="space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-[#777B70]">
                  Active Delivery Zones (Coimbatore, Tamil Nadu)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {STUVVY_CORPORATE.serviceAreas.map((area) => (
                    <div
                      key={area}
                      className="px-3 py-2 rounded-xl bg-[#F7F3E9] border border-[#E3DAC8] text-xs font-bold text-[#183B2B]"
                    >
                      {area}
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#EFE8D8]/70 border border-[#C69A45]/40 space-y-1.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-[#873F2B] flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" />
                  <span>Upcoming Expansion Roadmap (Not Yet Operational)</span>
                </div>
                <p className="text-xs text-[#252820] font-semibold">
                  Planned future service expansion: Additional Coimbatore locations, Erode district, Chennai focus, and Corporate / IT park subscriptions.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 8 – OUR STORY & SECTION 9 – CUSTOMER TRUST                */}
        {/* ================================================================= */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10 text-left">
          <div className="bg-white border border-[#E3DAC8] rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B] inline-flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5" />
                <span>Our Story</span>
              </span>
              <h2 className="heading-section font-heading text-[#183B2B]">
                Two Friends, One Shared Belief in Healthy Home Food
              </h2>
              <p className="text-xs sm:text-sm text-[#777B70] leading-relaxed">
                Launched on {STUVVY_CORPORATE.foundedDate} in Coimbatore, Stuvvy brings traditional home-kitchen nourishment to everyday routines under FSSAI Registration No. {STUVVY_CORPORATE.fssai.registrationNumber}.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                href="/about-us"
                className="px-5 py-2.5 rounded-xl bg-[#183B2B] hover:bg-[#214F3A] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <span>Read About Us</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/our-team"
                className="px-5 py-2.5 rounded-xl bg-[#F7F3E9] hover:bg-[#EFE8D8] border border-[#E3DAC8] text-[#183B2B] text-xs font-extrabold"
              >
                Meet Our Founders
              </Link>
            </div>
          </div>

          {/* Genuine Subscriber Feedback from /api/testimonials (Only shown when real records exist) */}
          {reviews.length > 0 && (
            <div className="space-y-5">
              <div className="space-y-1">
                <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B]">
                  Customer Trust
                </span>
                <h2 className="heading-section font-heading text-[#183B2B]">
                  Words from Verified Stuvvy Subscribers
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {reviews.slice(0, 3).map((r, i) => (
                  <div key={i} className="bg-white border border-[#E3DAC8] rounded-2xl p-5 space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <Quote className="w-5 h-5 text-[#C69A45]" />
                      <p className="text-xs text-[#252820] leading-relaxed line-clamp-5">
                        “{r.review}”
                      </p>
                    </div>
                    <div className="pt-2 border-t border-[#EFE8D8] flex items-center justify-between text-xs font-extrabold text-[#183B2B]">
                      <span>{r.name}</span>
                      {r.plan && <span className="text-[10px] text-[#777B70] uppercase">{r.plan}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ================================================================= */}
        {/* SECTION 10 – FINAL CTA + ROLE ACCESS STRIP                        */}
        {/* ================================================================= */}
        <section className="bg-[#EFE8D8] border-t border-[#E3DAC8] py-12 sm:py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6">
            <h2 className="heading-hero font-heading text-[#183B2B]">
              Bring the Taste of Home to Your Everyday.
            </h2>
            <p className="text-sm text-[#777B70] font-medium">
              Sit back and relax, let Stuvvy serve you.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onExploreMenu}
                className="px-6 py-3 rounded-xl bg-[#183B2B] hover:bg-[#214F3A] text-white text-xs sm:text-sm font-extrabold cursor-pointer shadow-sm"
              >
                Explore Menu
              </button>
              <button
                type="button"
                onClick={onOpenCustomerLogin}
                className="px-6 py-3 rounded-xl bg-[#C69A45] hover:bg-[#b58a38] text-[#183B2B] text-xs sm:text-sm font-extrabold cursor-pointer shadow-sm"
              >
                Get Started
              </button>
            </div>

            <div className="pt-4 border-t border-[#E3DAC8] flex flex-wrap items-center justify-center gap-3 text-[11px] font-bold text-[#777B70]">
              <button type="button" onClick={onOpenCustomerLogin} className="hover:text-[#183B2B] underline cursor-pointer">
                Customer Login
              </button>
              <span>•</span>
              <button type="button" onClick={onOpenAdminLogin} className="hover:text-[#183B2B] underline cursor-pointer">
                Admin Login
              </button>
              <span>•</span>
              <button type="button" onClick={onOpenExecutiveLogin} className="hover:text-[#183B2B] underline cursor-pointer">
                Delivery Executive Login
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* GLOBAL CONSISTENT FOOTER */}
      <SiteFooter />
    </div>
  );
};
