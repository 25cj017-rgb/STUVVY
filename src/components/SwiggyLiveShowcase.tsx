'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  ExternalLink,
  Leaf,
  MapPin,
  Pause,
  Play,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { STUVVY_RICH_BOWLS, type RichBowlCategory } from '@/data/richBowlsData';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { SwiggyLogo } from './SwiggyLogo';

type RichBowlFilter = 'All' | RichBowlCategory;

export const SwiggyLiveShowcase: React.FC = () => {
  const [filter, setFilter] = useState<RichBowlFilter>('All');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);

  const visibleSlides = useMemo(() => {
    if (filter === 'All') return STUVVY_RICH_BOWLS;
    return STUVVY_RICH_BOWLS.filter((item) => item.category === filter);
  }, [filter]);

  useEffect(() => {
    setActiveIndex(0);
  }, [filter]);

  useEffect(() => {
    if (!isAutoPlaying || isHovered || visibleSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % visibleSlides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isAutoPlaying, isHovered, visibleSlides.length]);

  const safeIndex = activeIndex % Math.max(1, visibleSlides.length);
  const current = visibleSlides[safeIndex] || STUVVY_RICH_BOWLS[0];
  const proSavings = Math.max(0, current.swiggyPrice - current.stuvvyProPerBowlPrice);

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + visibleSlides.length) % visibleSlides.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % visibleSlides.length);
  };

  return (
    <section
      id="swiggy-live"
      aria-label="Stuvvy's Rich Bowls live on Swiggy"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 text-left"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="bento-bezel">
        <div className="bento-core p-5 sm:p-8 space-y-6 bg-gradient-to-br from-[#FFFEFA] via-[#FFF9F2] to-[#F5EFE2]">
          {/* Header Row */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#ECE2D0]">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[10px] font-extrabold uppercase tracking-wider text-[#144D2E]">
                  <span className="w-2 h-2 rounded-full bg-[#1F7A47] animate-pulse" />
                  <span>Healthy Start of 2027 • Live Now on Swiggy</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF5EB] border border-[#F0B48A] text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>Our Outlet #{STUVVY_CORPORATE.swiggy.outletId} • Coimbatore</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <SwiggyLogo />
                <div>
                  <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-[#0B261A] leading-tight">
                    Stuvvy&apos;s Rich Bowls (11 Health Bowls)
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4D6155]">
                    Order single protein &amp; salad bowls live on Swiggy today, or link any bowl into a STUVVY PRO Monthly Plan at ₹237/bowl.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <a
                href={STUVVY_CORPORATE.swiggy.orderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] px-5 py-2.5 rounded-full bg-[#FC8019] hover:bg-[#E56D0C] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Utensils className="w-4 h-4 shrink-0" />
                <span>Menu Order Now in Swiggy</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
              <Link
                href="/pro"
                className="min-h-[46px] px-4 py-2.5 rounded-full bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Dumbbell className="w-3.5 h-3.5 text-[#F7D774]" />
                <span>Link with STUVVY PRO</span>
              </Link>
              <Link
                href="/delivery-areas"
                className="min-h-[46px] px-4 py-2.5 rounded-full bg-white hover:bg-[#FAF8F2] border border-[#DFD4BE] text-[#0B261A] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-[#144D2E]" />
                <span>Our Outlets</span>
              </Link>
            </div>
          </div>

          {/* Filter Tabs & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  { id: 'All', label: `All 11 Rich Bowls` },
                  { id: 'Pure Veg', label: 'Pure Veg (₹249)' },
                  { id: 'High-Protein Egg', label: 'Egg & Protein (₹349)' },
                  { id: 'Chicken & Egg', label: 'Chicken Bowls (₹349)' },
                ] as Array<{ id: RichBowlFilter; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    filter === tab.id
                      ? 'bg-[#144D2E] text-white shadow-2xs'
                      : 'bg-white text-[#3C4B42] border border-[#E4DCCB] hover:border-[#82CAA0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono text-xs font-bold text-[#525B55] tabular-nums mr-1">
                {safeIndex + 1} / {visibleSlides.length}
              </span>
              <button
                type="button"
                onClick={() => setIsAutoPlaying((p) => !p)}
                aria-label={isAutoPlaying ? 'Pause slideshow' : 'Play slideshow'}
                className="w-9 h-9 rounded-full bg-white border border-[#E4D9C5] hover:border-[#82CAA0] text-[#0B261A] flex items-center justify-center cursor-pointer"
              >
                {isAutoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous dish"
                className="w-9 h-9 rounded-full bg-white border border-[#E4D9C5] hover:border-[#82CAA0] text-[#0B261A] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next dish"
                className="w-9 h-9 rounded-full bg-white border border-[#E4D9C5] hover:border-[#82CAA0] text-[#0B261A] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Active Rich Bowl One-by-One Slide Card */}
          <div className="bg-white border border-[#E4D9C5] rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-xs">
            <div className="lg:col-span-5 relative min-h-[220px] sm:min-h-[270px] bg-[#F5EFE2]">
              <img
                src={current.image}
                alt={current.name}
                className="w-full h-full object-cover transition-all duration-500"
              />
              <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-[#E4D9C5] text-[10px] font-extrabold uppercase tracking-wider text-[#0B261A]">
                  Stuvvy&apos;s Rich Bowls
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full border text-[10px] font-extrabold uppercase inline-flex items-center gap-1 ${
                    current.isVeg
                      ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#0F4F2B]'
                      : 'bg-[#FEF2F2] border-[#FECACA] text-[#C62828]'
                  }`}
                >
                  <Leaf className="w-3 h-3" />
                  <span>{current.isVeg ? 'Pure Veg' : current.category}</span>
                </span>
              </div>
              <div className="absolute bottom-3 left-3 flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-[#144D2E] text-white font-mono text-sm font-black shadow-md">
                  ₹{current.swiggyPrice} on Swiggy
                </span>
              </div>
            </div>

            <div className="lg:col-span-7 p-5 sm:p-7 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#C2410C]">
                      {current.highlightTag}
                    </div>
                    <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#0B261A] leading-snug">
                      {current.name}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B726C]">
                      Swiggy Single Bowl
                    </div>
                    <div className="font-heading text-2xl sm:text-3xl font-black text-[#144D2E] tabular-nums">
                      ₹{current.swiggyPrice}
                    </div>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-[#4D6155] leading-relaxed">
                  {current.description}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-bold text-[#3C4B42]">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[#144D2E]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>STUVVY PRO Pack: ₹{current.stuvvyProPerBowlPrice}/bowl (Save ₹{proSavings})</span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF5EB] border border-[#F0B48A] text-[#9A3412]">
                    <span>Outlet #{STUVVY_CORPORATE.swiggy.outletId}</span>
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-[#F0E8D7] flex flex-wrap items-center justify-between gap-3">
                <a
                  href={STUVVY_CORPORATE.swiggy.orderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[46px] px-6 py-2.5 rounded-full bg-[#FC8019] hover:bg-[#E56D0C] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <span>Order {current.name} on Swiggy (₹{current.swiggyPrice})</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>

                <Link
                  href="/pro"
                  className="text-xs font-extrabold text-[#144D2E] hover:text-[#C2410C] underline underline-offset-4"
                >
                  Or get STUVVY PRO 24-Bowl Monthly (₹5,699 • ₹237/bowl) →
                </Link>
              </div>
            </div>
          </div>

          {/* Clickable Quick Thumbnail Strip of All 11 Stuvvy's Rich Bowls */}
          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {visibleSlides.map((bowl, idx) => {
              const selected = idx === safeIndex;
              return (
                <button
                  key={bowl.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`w-[215px] shrink-0 p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    selected
                      ? 'bg-[#DCF2E3] border-[#82CAA0] shadow-2xs'
                      : 'bg-white border-[#E4D9C5] hover:border-[#D49B35]'
                  }`}
                >
                  <img
                    src={bowl.image}
                    alt={bowl.name}
                    className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#E4D9C5]"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#C2410C] truncate">
                      {bowl.category}
                    </div>
                    <div className="text-xs font-bold text-[#0B261A] truncate">{bowl.name}</div>
                    <div className="font-mono text-xs font-black text-[#144D2E] tabular-nums">
                      ₹{bowl.swiggyPrice}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
