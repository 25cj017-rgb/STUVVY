'use client';

import React from 'react';
import Link from 'next/link';
import {
  MapPin,
  ShieldCheck,
  Utensils,
  Calendar,
  Compass,
  ArrowRight,
  Heart,
  Users,
  Phone,
  CheckCircle2,
  Sparkles,
  Clock,
} from 'lucide-react';
import { STUVVY_CORPORATE } from '../config/corporateConfig';

interface AboutUsSectionProps {
  onNavigateTeam?: () => void;
  onNavigateContact?: () => void;
}

export const AboutUsSection: React.FC<AboutUsSectionProps> = ({
  onNavigateTeam,
  onNavigateContact,
}) => {
  return (
    <div className="space-y-8 text-left">
      {/* 1. LUXURY DEEP-FOREST HERO WITH AUTHENTIC FOOD BENTO */}
      <section className="bg-[#183B2B] text-white rounded-3xl p-6 sm:p-10 lg:p-12 shadow-lg border border-[#C69A45]/40 relative overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 bg-white/10 border border-[#C69A45]/50 text-[#F8C25C] px-3.5 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider">
              <Calendar className="w-3.5 h-3.5" />
              <span>Est. {STUVVY_CORPORATE.foundedDate} • {STUVVY_CORPORATE.headquarters}</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl sm:text-5xl font-extrabold font-heading tracking-tight text-white leading-tight">
                About {STUVVY_CORPORATE.brandName}
              </h1>
              <p className="text-lg sm:text-xl font-bold text-[#F8C25C] italic font-heading">
                “Sit back and relax, let Stuvvy serve you.”
              </p>
            </div>

            <p className="text-sm sm:text-base text-[#EFE8D8]/90 leading-relaxed max-w-2xl">
              Stuvvy is a Coimbatore-based healthy home-style meal subscription service dedicated to delivering freshly prepared, traditional South Indian breakfast, lunch, and dinner to busy professionals, students, and families.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              {onNavigateTeam ? (
                <button
                  type="button"
                  onClick={onNavigateTeam}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C69A45] hover:bg-[#d8ab54] text-[#183B2B] text-xs sm:text-sm font-extrabold transition-all cursor-pointer shadow-sm"
                >
                  <Users className="w-4 h-4" />
                  <span>Meet Our Founding Team</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <Link
                  href="/our-team"
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C69A45] hover:bg-[#d8ab54] text-[#183B2B] text-xs sm:text-sm font-extrabold transition-all shadow-sm"
                >
                  <Users className="w-4 h-4" />
                  <span>Meet Our Founding Team</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}

              <Link
                href="/menu"
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/25 text-xs sm:text-sm font-bold transition-all"
              >
                <Utensils className="w-4 h-4 text-[#F8C25C]" />
                <span>Explore 3-Day Menu</span>
              </Link>

              {onNavigateContact ? (
                <button
                  type="button"
                  onClick={onNavigateContact}
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition-all cursor-pointer"
                >
                  <Phone className="w-4 h-4 text-[#F8C25C]" />
                  <span>Contact Us</span>
                </button>
              ) : (
                <Link
                  href="/contact-us"
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition-all"
                >
                  <Phone className="w-4 h-4 text-[#F8C25C]" />
                  <span>Contact Us</span>
                </Link>
              )}
            </div>
          </div>

          {/* RIGHT PHOTO COLLAGE */}
          <div className="lg:col-span-5 grid grid-cols-12 gap-3">
            <div className="col-span-7 rounded-2xl overflow-hidden border border-[#C69A45]/40 shadow-lg aspect-[4/4.4] bg-[#214F3A]">
              <img
                src="/dishes/south_thali.jpg"
                alt="Traditional South Indian home-style meal thali"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="col-span-5 grid grid-rows-2 gap-3">
              <div className="rounded-2xl overflow-hidden border border-[#C69A45]/40 shadow-md bg-[#214F3A]">
                <img
                  src="/dishes/steamed_idli.jpg"
                  alt="Freshly steamed South Indian idlis"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="rounded-2xl overflow-hidden border border-[#C69A45]/40 shadow-md bg-[#214F3A]">
                <img
                  src="/dishes/ven_pongal.jpg"
                  alt="Warm homestyle pongal"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. BRAND HIGHLIGHTS BAR */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Official Launch', value: '25 Oct 2026', sub: 'Coimbatore, Tamil Nadu', icon: Calendar },
          { label: 'Active Coverage', value: '6+ Locations', sub: 'Coimbatore Delivery Zones', icon: MapPin },
          { label: 'Daily Schedule', value: 'Mon – Sat (3 Meals)', sub: 'Sunday: Lunch Only', icon: Clock },
          { label: 'Food Safety Reg.', value: 'FSSAI Registered', sub: STUVVY_CORPORATE.fssai.registrationNumber, icon: ShieldCheck },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="bg-white border border-[#E2DDD2] rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#525B55]">
                  {stat.label}
                </span>
                <Icon className="w-4 h-4 text-[#C69A45] shrink-0" />
              </div>
              <div>
                <div className="text-base sm:text-lg font-extrabold text-[#183B2B] leading-snug">
                  {stat.value}
                </div>
                <div className="text-[11px] font-medium text-[#525B55] mt-0.5 truncate">
                  {stat.sub}
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* 3. OUR BEGINNING & OUR FOOD CULTURE */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white border border-[#E2DDD2] rounded-3xl p-6 sm:p-8 shadow-2xs flex flex-col justify-between space-y-5 h-full">
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-4 border-b border-[#EFECE4]">
              <div className="w-11 h-11 rounded-2xl bg-[#FFF4E6] text-[#873F2B] border border-[#FADCB9] flex items-center justify-center shrink-0">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#873F2B] block">
                  How It Started
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold font-heading text-[#183B2B]">
                  Our Beginning
                </h2>
              </div>
            </div>

            <div className="space-y-3 text-sm text-[#252820] leading-relaxed">
              <p>
                Stuvvy was born from an idea shared by two family friends who believed that healthy food should be accessible to everyone.
              </p>
              <p>
                What started as a simple conversation about serving healthy, traditional, home-style food gradually became a business vision.
              </p>
              <p>
                We wanted to create something different from conventional hotels and restaurants — bringing the taste, comfort, and warmth of traditional home cooking into busy modern routines.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F7F3E9] border border-[#C69A45]/40 text-xs font-extrabold text-[#183B2B] flex items-center justify-between gap-2">
            <span>Officially launched on {STUVVY_CORPORATE.foundedDate} in Coimbatore.</span>
            <Sparkles className="w-4 h-4 text-[#C69A45] shrink-0" />
          </div>
        </div>

        <div className="bg-white border border-[#E2DDD2] rounded-3xl p-6 sm:p-8 shadow-2xs flex flex-col justify-between space-y-5 h-full">
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-4 border-b border-[#EFECE4]">
              <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] text-[#155E34] border border-[#BBF7D0] flex items-center justify-center shrink-0">
                <Utensils className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#155E34] block">
                  Authentic Home Kitchens
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold font-heading text-[#183B2B]">
                  Our Food Culture
                </h2>
              </div>
            </div>

            <div className="space-y-3 text-sm text-[#252820] leading-relaxed">
              <p>
                Stuvvy focuses on bringing back the traditional flavours of home kitchens — gentle seasoning suited for daily nourishment rather than heavy restaurant indulgence.
              </p>
              <p>
                Our rotating menu celebrates native South Indian rice varieties, slow-simmered kolambu, fresh vegetable poriyal, steamed millet breakfasts, wholesome meals, juices, and fruit combinations.
              </p>
            </div>
          </div>

          <Link
            href="/menu"
            className="p-4 rounded-2xl bg-[#183B2B] hover:bg-[#1F4E39] text-white text-xs font-extrabold flex items-center justify-between gap-2 transition-colors"
          >
            <span>Explore This Week&apos;s Fresh Kitchen Menu</span>
            <ArrowRight className="w-4 h-4 text-[#C69A45]" />
          </Link>
        </div>
      </section>

      {/* 4. OUR PHILOSOPHY */}
      <section className="bg-white border border-[#E2DDD2] rounded-3xl p-6 sm:p-8 shadow-2xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#EFECE4] pb-4">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-widest text-[#873F2B] block">
              Healthy Everyday Eating
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-heading text-[#183B2B]">
              Our Philosophy
            </h2>
            <p className="text-sm text-[#525B55] font-medium max-w-2xl">
              We believe healthy food should never compromise on taste. Our objective is to make wholesome home eating an effortless everyday habit.
            </p>
          </div>
          <Link
            href="/plans"
            className="px-4 py-2.5 rounded-xl bg-[#EFE8D8] hover:bg-[#e5dcc6] text-[#183B2B] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
          >
            <span>View Subscription Plans</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            'Traditional home-style cooking',
            'Healthy everyday meals',
            'Traditional South Indian food culture',
            'Native rice and millet varieties',
            'Freshly prepared meal combinations',
            'Balanced breakfast, lunch and dinner',
            'Flexible meal-wise pause calendar',
            'Convenient Coimbatore doorstep delivery',
          ].map((item, idx) => (
            <div
              key={item}
              className="p-4 rounded-2xl bg-[#F7F3E9] border border-[#E2DDD2] space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-black text-[#C69A45] bg-[#183B2B] px-2 py-0.5 rounded-md">
                  0{idx + 1}
                </span>
                <CheckCircle2 className="w-4 h-4 text-[#155E34]" />
              </div>
              <div className="text-xs font-extrabold text-[#183B2B] leading-snug">{item}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. OUR PRESENCE & EXPANSION VISION */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white border border-[#E2DDD2] rounded-3xl p-6 sm:p-8 shadow-2xs flex flex-col justify-between space-y-5 h-full">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] text-[#155E34] border border-[#BBF7D0] flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#525B55] block">
                  Current Operations
                </span>
                <h2 className="text-xl font-extrabold font-heading text-[#183B2B]">
                  Our Presence in Coimbatore
                </h2>
              </div>
            </div>

            <p className="text-sm text-[#525B55] leading-relaxed">
              Our active Coimbatore kitchen dispatch serves 6+ neighborhoods with dedicated breakfast, lunch, and dinner routes:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {STUVVY_CORPORATE.serviceAreas.map((area) => (
                <Link
                  key={area}
                  href="/delivery-areas"
                  className="px-3.5 py-2.5 rounded-xl bg-[#F7F3E9] hover:bg-[#183B2B] hover:text-white border border-[#E2DDD2] text-xs font-extrabold text-[#183B2B] flex items-center justify-between gap-2 transition-colors group"
                >
                  <span className="truncate">{area}</span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 shrink-0" />
                </Link>
              ))}
            </div>
          </div>

          <Link
            href="/delivery-areas"
            className="text-xs font-extrabold text-[#155E34] hover:underline inline-flex items-center gap-1"
          >
            <span>View Full Zone Schedule &amp; Timings</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="bg-white border border-[#E2DDD2] rounded-3xl p-6 sm:p-8 shadow-2xs flex flex-col justify-between space-y-5 h-full">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#B45309] block">
                  Future Roadmap (Planned)
                </span>
                <h2 className="text-xl font-extrabold font-heading text-[#183B2B]">
                  Our Expansion Vision
                </h2>
              </div>
            </div>

            <p className="text-sm text-[#525B55] leading-relaxed">
              Our journey begins in Coimbatore. As part of our upcoming growth roadmap (planned future expansion, not yet operational branches), we aim to bring home kitchens to:
            </p>

            <ul className="space-y-2">
              {[
                'Additional delivery neighborhoods across Coimbatore',
                'Expansion into Erode district',
                'Chennai as our next major regional focus',
                'Serving busy working professionals, students, and families',
              ].map((plan) => (
                <li
                  key={plan}
                  className="px-3.5 py-2.5 rounded-xl bg-[#F7F3E9] border border-[#E2DDD2] text-xs font-bold text-[#1A1F1C] flex items-center gap-2.5"
                >
                  <span className="w-2 h-2 rounded-full bg-[#C69A45] shrink-0" />
                  <span>{plan}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href="/contact-us"
            className="text-xs font-extrabold text-[#183B2B] hover:underline inline-flex items-center gap-1"
          >
            <span>Suggest a Neighborhood or Reach Our Team</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* 6. DEDICATED FOOD SAFETY REGISTRATION */}
      <section className="bg-[#183B2B] text-white rounded-3xl p-6 sm:p-8 shadow-md border border-[#C69A45]/40">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-[#C69A45]/40 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-[#F8C25C]" />
            </div>
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#F8C25C] block">
                Official Food Safety Compliance
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold font-heading">
                Food Safety Registration
              </h2>
              <p className="text-xs sm:text-sm text-[#D5E8DA] max-w-2xl leading-relaxed">
                Stuvvy operates with official FSSAI Food Safety Registration in Coimbatore, Tamil Nadu. Every meal is freshly cooked and hygienically packed daily.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-3 shrink-0">
            <div className="bg-white/10 border border-[#C69A45]/40 rounded-2xl px-4 py-3">
              <div className="text-[10px] uppercase tracking-wider font-bold text-[#BBE0C6]">
                FSSAI Registration Number
              </div>
              <div className="text-lg sm:text-xl font-mono font-black text-white tracking-wider mt-0.5">
                {STUVVY_CORPORATE.fssai.registrationNumber}
              </div>
            </div>
            <div className="bg-white/10 border border-white/20 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-4">
              <span className="text-[10px] uppercase tracking-wider font-bold text-[#BBE0C6]">
                Registration Year
              </span>
              <span className="text-sm font-black text-[#F8C25C]">
                {STUVVY_CORPORATE.fssai.registrationYear}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
