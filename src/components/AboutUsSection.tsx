'use client';

import React from 'react';
import Link from 'next/link';
import {
  MapPin, ShieldCheck, Utensils, Calendar, Compass,
  ArrowRight, Heart, Users, Phone, CheckCircle2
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
      {/* HERO / BRAND IDENTITY CARD */}
      <section className="bg-white border border-[#EAE6DF] rounded-3xl p-6 sm:p-10 shadow-sm relative overflow-hidden">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 bg-[#EAF7EE] border border-[#C9E7D2] text-[#134E26] px-3.5 py-1.5 rounded-full text-[11px] font-black uppercase tracking-wider">
            <Calendar className="w-3.5 h-3.5" />
            <span>Established {STUVVY_CORPORATE.foundedDate} • {STUVVY_CORPORATE.headquarters}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black font-heading text-zinc-950 tracking-tight leading-tight">
            {STUVVY_CORPORATE.brandName}
          </h1>

          <p className="text-lg sm:text-xl font-bold text-[#134E26] font-heading">
            {STUVVY_CORPORATE.tagline}
          </p>

          <p className="text-sm sm:text-base text-zinc-600 leading-relaxed font-medium">
            Stuvvy is a Coimbatore-based home-style food and meal subscription service dedicated to delivering freshly prepared, traditional South Indian meals to working professionals, students, and families.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            {onNavigateTeam ? (
              <button
                type="button"
                onClick={onNavigateTeam}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#134E26] hover:bg-[#0E3A1C] text-white text-xs font-black transition-all cursor-pointer shadow-xs"
              >
                <Users className="w-4 h-4" />
                <span>Meet Our Founding Team</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <Link
                href="/our-team"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#134E26] hover:bg-[#0E3A1C] text-white text-xs font-black transition-all shadow-xs"
              >
                <Users className="w-4 h-4" />
                <span>Meet Our Founding Team</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}

            {onNavigateContact ? (
              <button
                type="button"
                onClick={onNavigateContact}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FAF8F4] hover:bg-[#F3EFE6] text-zinc-900 border border-[#EAE6DF] text-xs font-black transition-all cursor-pointer"
              >
                <Phone className="w-4 h-4 text-[#134E26]" />
                <span>Contact Us</span>
              </button>
            ) : (
              <Link
                href="/contact-us"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FAF8F4] hover:bg-[#F3EFE6] text-zinc-900 border border-[#EAE6DF] text-xs font-black transition-all"
              >
                <Phone className="w-4 h-4 text-[#134E26]" />
                <span>Contact Us</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* OUR BEGINNING & OUR FOOD CULTURE */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-7 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#FFF4E6] text-[#EA7317] border border-[#FADCB9] flex items-center justify-center shrink-0">
              <Heart className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">How It Started</span>
              <h2 className="text-xl font-black font-heading text-zinc-950">Our Beginning</h2>
            </div>
          </div>

          <div className="space-y-3 text-sm text-zinc-700 leading-relaxed">
            <p>
              Stuvvy was born from an idea shared by two family friends who believed that healthy food should be accessible to everyone.
            </p>
            <p>
              What started as a simple conversation about serving healthy, traditional, home-style food gradually became a business vision.
            </p>
            <p>
              We wanted to create something different from conventional hotels and restaurants. Our focus has always been simple: bringing the taste, comfort and warmth of traditional home cooking to people living busy modern lifestyles.
            </p>
            <p className="font-bold text-[#134E26]">
              Stuvvy officially launched on {STUVVY_CORPORATE.foundedDate} in Coimbatore, Tamil Nadu.
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-7 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] flex items-center justify-center shrink-0">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">Authentic Home Kitchens</span>
              <h2 className="text-xl font-black font-heading text-zinc-950">Our Food Culture</h2>
            </div>
          </div>

          <div className="space-y-3 text-sm text-zinc-700 leading-relaxed">
            <p>
              Stuvvy focuses on bringing back the traditional flavours of home kitchens.
            </p>
            <p>
              We want customers to experience the familiarity of home-cooked meals rather than the typical hotel or restaurant-style taste.
            </p>
            <p>
              Our menu includes traditional rice varieties, kolambu, poriyal, healthy breakfast options, steamed foods, wholesome meals, juices and fruit combinations.
            </p>
          </div>
        </div>
      </section>

      {/* OUR PHILOSOPHY */}
      <section className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-2xs space-y-5">
        <div className="space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#EA7317] block">
            Healthy Everyday Eating
          </span>
          <h2 className="text-2xl font-black font-heading text-zinc-950">
            Our Philosophy
          </h2>
          <p className="text-sm text-zinc-600 font-medium">
            We believe healthy food should not compromise on taste. Our objective is to make healthy eating an everyday habit rather than an occasional choice.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            'Traditional home-style cooking',
            'Healthy everyday meals',
            'Traditional South Indian food culture',
            'Native rice and millet varieties',
            'Freshly prepared meal combinations',
            'Balanced breakfast, lunch and dinner options',
            'Convenient daily and monthly meal subscriptions',
          ].map((item) => (
            <div
              key={item}
              className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#EAE6DF] flex items-start gap-2.5 text-xs font-bold text-zinc-800"
            >
              <CheckCircle2 className="w-4 h-4 text-[#134E26] shrink-0 mt-0.5" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </section>

      {/* OUR PRESENCE & EXPANSION VISION */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-7 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">Current Operations</span>
              <h2 className="text-xl font-black font-heading text-zinc-950">Our Presence in Coimbatore</h2>
            </div>
          </div>

          <p className="text-sm text-zinc-600 leading-relaxed">
            Stuvvy is based in Coimbatore, Tamil Nadu. Our current delivery service covers 6+ locations across Coimbatore, including:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {STUVVY_CORPORATE.serviceAreas.map((area) => (
              <div
                key={area}
                className="px-3.5 py-2.5 rounded-xl bg-[#EAF7EE]/70 border border-[#C9E7D2] text-xs font-extrabold text-[#102A18] flex items-center gap-2"
              >
                <span className="w-2 h-2 rounded-full bg-[#134E26] shrink-0" />
                <span>{area}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-7 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 block">Future Roadmap (Planned)</span>
              <h2 className="text-xl font-black font-heading text-zinc-950">Our Expansion Vision</h2>
            </div>
          </div>

          <p className="text-sm text-zinc-600 leading-relaxed">
            Our journey starts in Coimbatore. As part of our upcoming growth roadmap (not yet operational branches), we plan to expand into:
          </p>

          <ul className="space-y-2">
            {STUVVY_CORPORATE.expansionPlans.map((plan) => (
              <li
                key={plan}
                className="px-3.5 py-2 rounded-xl bg-[#FAF8F4] border border-[#EAE6DF] text-xs font-bold text-zinc-800 flex items-center gap-2.5"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#EA7317] shrink-0" />
                <span>{plan}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* DEDICATED FOOD SAFETY REGISTRATION */}
      <section className="bg-[#134E26] text-white rounded-3xl p-6 sm:p-8 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-[#F8C25C]" />
            </div>
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#F8C25C] block">
                Official Food Safety Compliance
              </span>
              <h2 className="text-xl sm:text-2xl font-black font-heading">
                Food Safety Registration
              </h2>
              <p className="text-xs sm:text-sm text-[#D5E8DA] max-w-2xl leading-relaxed">
                Stuvvy operates with official FSSAI Food Safety Registration in Coimbatore, Tamil Nadu. Meals are freshly cooked and hygienically packed for everyday consumption.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-3 shrink-0">
            <div className="bg-white/10 border border-white/20 rounded-2xl px-4 py-3">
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
