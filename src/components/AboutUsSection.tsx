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
      {/* 1. LIGHT BOTANICAL & WARM IVORY HERO WITH AUTHENTIC FOOD BENTO */}
      <section className="bg-gradient-to-br from-[#EDF7F0] via-[#FAF8F2] to-[#FEF7E4] text-[#1A3B2A] rounded-3xl p-6 sm:p-10 lg:p-12 shadow-sm border border-[#CBE2D3] relative overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 bg-white border border-[#C6E1CF] text-[#8C5B12] px-3.5 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider shadow-2xs">
              <Calendar className="w-3.5 h-3.5" />
              <span>Est. {STUVVY_CORPORATE.foundedDate} • {STUVVY_CORPORATE.headquarters}</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl sm:text-5xl font-extrabold font-heading tracking-tight text-[#144D2E] leading-tight">
                About {STUVVY_CORPORATE.brandName}
              </h1>
              <p className="text-lg sm:text-xl font-bold text-[#8C5B12] italic font-heading">
                “Sit back and relax, let Stuvvy serve you.”
              </p>
            </div>

            <p className="text-sm sm:text-base text-[#3C5647] leading-relaxed max-w-2xl">
              Stuvvy (registered Cloud Kitchen name <strong className="text-[#144D2E]">{STUVVY_CORPORATE.cloudKitchenName}</strong>, {STUVVY_CORPORATE.websiteUrl}) is a Coimbatore-based healthy home-style meal subscription service dedicated to delivering freshly prepared, traditional South Indian breakfast, lunch, and dinner to busy professionals, students, and families.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              {onNavigateTeam ? (
                <button
                  type="button"
                  onClick={onNavigateTeam}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] text-[#1A3B2A] text-xs sm:text-sm font-extrabold transition-all cursor-pointer shadow-xs"
                >
                  <Users className="w-4 h-4" />
                  <span>Meet Our Founding Team</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <Link
                  href="/our-team"
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] text-[#1A3B2A] text-xs sm:text-sm font-extrabold transition-all shadow-xs"
                >
                  <Users className="w-4 h-4" />
                  <span>Meet Our Founding Team</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}

              <Link
                href="/menu"
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] text-[#144D2E] border border-[#82CAA0] text-xs sm:text-sm font-bold transition-all"
              >
                <Utensils className="w-4 h-4 text-[#227347]" />
                <span>Explore Daily Menu</span>
              </Link>

              {onNavigateContact ? (
                <button
                  type="button"
                  onClick={onNavigateContact}
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#EFF7F1] text-[#1A3B2A] border border-[#C6E1CF] text-xs font-bold transition-all cursor-pointer"
                >
                  <Phone className="w-4 h-4 text-[#227347]" />
                  <span>Contact Us</span>
                </button>
              ) : (
                <Link
                  href="/contact-us"
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#EFF7F1] text-[#1A3B2A] border border-[#C6E1CF] text-xs font-bold transition-all"
                >
                  <Phone className="w-4 h-4 text-[#227347]" />
                  <span>Contact Us</span>
                </Link>
              )}
            </div>
          </div>

          {/* RIGHT PHOTO COLLAGE */}
          <div className="lg:col-span-5 grid grid-cols-12 gap-3">
            <div className="col-span-7 rounded-2xl overflow-hidden border border-[#C6E1CF] shadow-md aspect-[4/4.4] bg-white">
              <img
                src="/dishes/south_thali.jpg"
                alt="Traditional South Indian home-style meal thali"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="col-span-5 grid grid-rows-2 gap-3">
              <div className="rounded-2xl overflow-hidden border border-[#C6E1CF] shadow-sm bg-white">
                <img
                  src="/dishes/steamed_idli.jpg"
                  alt="Freshly steamed South Indian idlis"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="rounded-2xl overflow-hidden border border-[#C6E1CF] shadow-sm bg-white">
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
          { label: 'Cloud Kitchen Name', value: STUVVY_CORPORATE.cloudKitchenName, sub: STUVVY_CORPORATE.websiteUrl, icon: Calendar },
          { label: 'Active Coverage', value: '8 Locations', sub: 'Coimbatore Delivery Zones', icon: MapPin },
          { label: 'Daily Schedule', value: 'Mon – Sat (3 Meals)', sub: 'Sunday: Lunch Only', icon: Clock },
          { label: 'Food Safety Reg.', value: 'FSSAI Registered', sub: STUVVY_CORPORATE.fssai.registrationNumber, icon: ShieldCheck },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="bg-white border border-[#E4D9C5] rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#525B55]">
                  {stat.label}
                </span>
                <Icon className="w-4 h-4 text-[#D49B35] shrink-0" />
              </div>
              <div>
                <div className="text-base sm:text-lg font-extrabold text-[#0B261A] leading-snug">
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
        <div className="bg-white border border-[#E4D9C5] rounded-2xl p-6 sm:p-7 shadow-2xs flex flex-col space-y-4 h-full">
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-4 border-b border-[#F2E9D5]">
              <div className="w-11 h-11 rounded-2xl bg-[#FFF4E6] text-[#7A1F28] border border-[#FADCB9] flex items-center justify-center shrink-0">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#7A1F28] block">
                  How It Started
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold font-heading text-[#0B261A]">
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
                We wanted to create something different from conventional hotels and restaurants by bringing the taste, comfort, and warmth of traditional home cooking into busy modern routines.
              </p>
            </div>
          </div>

          <div className="p-4 mt-auto rounded-xl bg-[#F2E9D5] border border-[#D49B35]/40 text-xs font-extrabold text-[#0B261A] flex items-center justify-between gap-2">
            <span>Officially launched on {STUVVY_CORPORATE.foundedDate} in Coimbatore.</span>
            <Sparkles className="w-4 h-4 text-[#D49B35] shrink-0" />
          </div>
        </div>

        <div className="bg-white border border-[#E4D9C5] rounded-2xl p-6 sm:p-7 shadow-2xs flex flex-col space-y-4 h-full">
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-4 border-b border-[#F2E9D5]">
              <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] text-[#0F4F2B] border border-[#BBF7D0] flex items-center justify-center shrink-0">
                <Utensils className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#0F4F2B] block">
                  Authentic Home Kitchens
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold font-heading text-[#0B261A]">
                  Our Food Culture
                </h2>
              </div>
            </div>

            <div className="space-y-3 text-sm text-[#252820] leading-relaxed">
              <p>
                Stuvvy focuses on bringing back the traditional flavours of home kitchens with gentle seasoning suited for daily nourishment rather than heavy restaurant indulgence.
              </p>
              <p>
                Our rotating menu celebrates native South Indian rice varieties, slow-simmered kolambu, fresh vegetable poriyal, steamed millet breakfasts, wholesome meals, juices, and fruit combinations.
              </p>
              <p>
                Every batch is cooked fresh each morning with cold-pressed oils, no palm oil, and balanced portions you can rely on every day.
              </p>
            </div>
          </div>

          <Link
            href="/menu"
            className="p-4 mt-auto rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-extrabold flex items-center justify-between gap-2 transition-colors"
          >
            <span>Explore This Week&apos;s Fresh Kitchen Menu</span>
            <ArrowRight className="w-4 h-4 text-[#227347]" />
          </Link>
        </div>
      </section>

      {/* 4. OUR PHILOSOPHY */}
      <section className="bg-white border border-[#E4D9C5] rounded-3xl p-6 sm:p-8 shadow-2xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#F2E9D5] pb-4">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-widest text-[#7A1F28] block">
              Healthy Everyday Eating
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-heading text-[#0B261A]">
              Our Philosophy
            </h2>
            <p className="text-sm text-[#525B55] font-medium max-w-2xl">
              We believe healthy food should never compromise on taste. Our objective is to make wholesome home eating an effortless everyday habit.
            </p>
          </div>
          <Link
            href="/plans"
            className="px-4 py-2.5 rounded-xl bg-[#F2E9D5] hover:bg-[#e5dcc6] text-[#0B261A] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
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
              className="p-4 rounded-2xl bg-[#F2E9D5] border border-[#E4D9C5] space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-black text-[#6E470A] bg-[#FEF0C7] border border-[#E6C26B] px-2 py-0.5 rounded-md">
                  0{idx + 1}
                </span>
                <CheckCircle2 className="w-4 h-4 text-[#0F4F2B]" />
              </div>
              <div className="text-xs font-extrabold text-[#0B261A] leading-snug">{item}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. OUR PRESENCE */}
      <section className="bg-white border border-[#E4D9C5] rounded-3xl p-6 sm:p-8 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] text-[#0F4F2B] border border-[#BBF7D0] flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#525B55] block">
                Current Operations
              </span>
              <h2 className="text-xl font-extrabold font-heading text-[#0B261A]">
                Our Presence in Coimbatore
              </h2>
            </div>
          </div>

          <Link
            href="/delivery-areas"
            className="text-xs font-extrabold text-[#0F4F2B] hover:underline inline-flex items-center gap-1 shrink-0"
          >
            <span>View Full Zone Schedule &amp; Timings</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <p className="text-sm text-[#525B55] leading-relaxed">
          Our active Coimbatore kitchen dispatch serves {STUVVY_CORPORATE.serviceAreas.length} neighborhoods with dedicated breakfast, lunch, and dinner routes:
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {STUVVY_CORPORATE.serviceAreas.map((area) => (
            <Link
              key={area}
              href="/delivery-areas"
              className="px-3.5 py-2.5 rounded-xl bg-[#FAF8F2] hover:bg-[#DCF2E3] hover:text-[#144D2E] border border-[#E4DCCB] hover:border-[#82CAA0] text-xs font-extrabold text-[#1A3B2A] flex items-center justify-between gap-2 transition-colors group"
            >
              <span className="truncate">{area}</span>
              <ArrowRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 shrink-0" />
            </Link>
          ))}
        </div>
      </section>

      {/* 6. DEDICATED FOOD SAFETY REGISTRATION (LIGHT BOTANICAL) */}
      <section className="bg-gradient-to-br from-[#EDF7F0] via-[#FAF8F2] to-[#FEF7E4] text-[#1A3B2A] rounded-3xl p-6 sm:p-8 shadow-sm border border-[#CBE2D3]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#DCF2E3] border border-[#82CAA0] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-[#227347]" />
            </div>
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#8C5B12] block">
                Official Food Safety Compliance
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold font-heading text-[#144D2E]">
                Cloud Kitchen &amp; Food Safety Registration
              </h2>
              <p className="text-xs sm:text-sm text-[#3F5C4B] max-w-2xl leading-relaxed">
                <strong>{STUVVY_CORPORATE.cloudKitchenName}</strong> (Cloud Kitchen operating at {STUVVY_CORPORATE.websiteUrl}) holds official FSSAI Food Safety Registration in Coimbatore, Tamil Nadu ({STUVVY_CORPORATE.address.singleLine}). Every meal is freshly cooked and hygienically packed daily.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-3 shrink-0">
            <div className="bg-white border border-[#C6E1CF] rounded-2xl px-4 py-3">
              <div className="text-[10px] uppercase tracking-wider font-bold text-[#4D6155]">
                Registered Cloud Kitchen Name
              </div>
              <div className="text-base sm:text-lg font-mono font-black text-[#8C5B12] tracking-wider mt-0.5">
                {STUVVY_CORPORATE.cloudKitchenName}
              </div>
            </div>
            <div className="bg-white border border-[#D49B35]/50 rounded-2xl px-4 py-3 shadow-2xs">
              <div className="text-[10px] uppercase tracking-wider font-bold text-[#4D6155]">
                FSSAI Registration Number
              </div>
              <div className="text-lg sm:text-xl font-mono font-black text-[#144D2E] tracking-wider mt-0.5">
                {STUVVY_CORPORATE.fssai.registrationNumber}
              </div>
            </div>
            <div className="bg-white border border-[#C6E1CF] rounded-2xl px-4 py-2.5 flex items-center justify-between gap-4 shadow-2xs">
              <span className="text-[10px] uppercase tracking-wider font-bold text-[#4D6155]">
                Registration Year
              </span>
              <span className="text-sm font-black text-[#8C5B12]">
                {STUVVY_CORPORATE.fssai.registrationYear}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
