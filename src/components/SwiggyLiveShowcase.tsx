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
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 text-left"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="bento-bezel">
        <div className="bento-core p-4 sm:p-5 space-y-3.5 bg-gradient-to-br from-[#FFFEFA] via-[#FFF9F2] to-[#F5EFE2]">
          {/* Compact Single-Row Top Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pb-3 border-b border-[#ECE2D0]">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <SwiggyLogo compact />
              <h2 className="font-heading text-lg sm:text-xl font-bold text-[#0B261A] leading-tight">
                Stuvvy&apos;s Rich Bowls (11)
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[10px] font-extrabold uppercase tracking-wider text-[#144D2E]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#1F7A47] animate-pulse" />
                <span>Live Today • Outlet #{STUVVY_CORPORATE.swiggy.outletId}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={STUVVY_CORPORATE.swiggy.orderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-full bg-[#FC8019] hover:bg-[#E56D0C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs transition-colors whitespace-nowrap"
              >
                <span>Order Menu in Swiggy</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <Link
                href="/pro"
                className="px-3.5 py-1.5 rounded-full bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Dumbbell className="w-3 h-3 text-[#F7D774]" />
                <span>Stuvvy Pro ₹237/bowl</span>
              </Link>
              <Link
                href="/delivery-areas"
                className="px-3 py-1.5 rounded-full bg-white hover:bg-[#FAF8F2] border border-[#DFD4BE] text-[#0B261A] text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <MapPin className="w-3 h-3 text-[#144D2E]" />
                <span>Outlets</span>
              </Link>
            </div>
          </div>

          {/* Filter Pills + Slide Controls Inline */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'All', label: 'All 11 Bowls' },
                  { id: 'Pure Veg', label: 'Veg (₹249)' },
                  { id: 'High-Protein Egg', label: 'Egg & Protein (₹349)' },
                  { id: 'Chicken & Egg', label: 'Chicken Bowls (₹349)' },
                ] as Array<{ id: RichBowlFilter; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    filter === tab.id
                      ? 'bg-[#144D2E] text-white shadow-2xs'
                      : 'bg-white text-[#3C4B42] border border-[#E4DCCB] hover:border-[#82CAA0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono text-[11px] font-bold text-[#525B55] tabular-nums mr-1">
                {safeIndex + 1}/{visibleSlides.length}
              </span>
              <button
                type="button"
                onClick={() => setIsAutoPlaying((p) => !p)}
                aria-label={isAutoPlaying ? 'Pause slideshow' : 'Play slideshow'}
                className="w-7 h-7 rounded-full bg-white border border-[#E4D9C5] hover:border-[#82CAA0] text-[#0B261A] flex items-center justify-center cursor-pointer"
              >
                {isAutoPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous dish"
                className="w-7 h-7 rounded-full bg-white border border-[#E4D9C5] hover:border-[#82CAA0] text-[#0B261A] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next dish"
                className="w-7 h-7 rounded-full bg-white border border-[#E4D9C5] hover:border-[#82CAA0] text-[#0B261A] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Compact Horizontal Active Bowl Card */}
          <div className="bg-white border border-[#E4D9C5] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-2xs">
            <div className="lg:col-span-4 relative h-44 sm:h-48 lg:h-[205px] bg-[#F5EFE2]">
              <img
                src={current.image}
                alt={current.name}
                className="w-full h-full object-cover transition-all duration-300"
              />
              <div className="absolute top-2.5 left-2.5">
                <span
                  className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase inline-flex items-center gap-1 ${
                    current.isVeg
                      ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#0F4F2B]'
                      : 'bg-[#FEF2F2] border-[#FECACA] text-[#C62828]'
                  }`}
                >
                  <Leaf className="w-2.5 h-2.5" />
                  <span>{current.isVeg ? 'Veg' : current.category}</span>
                </span>
              </div>
              <div className="absolute bottom-2.5 left-2.5">
                <span className="px-2.5 py-0.5 rounded-full bg-[#144D2E] text-white font-mono text-xs font-black shadow-xs">
                  ₹{current.swiggyPrice} Swiggy
                </span>
              </div>
            </div>

            <div className="lg:col-span-8 p-4 sm:p-5 flex flex-col justify-between gap-2.5">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#C2410C]">
                      {current.highlightTag}
                    </div>
                    <h3 className="font-heading text-lg sm:text-xl font-bold text-[#0B261A] leading-snug">
                      {current.name}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-heading text-xl sm:text-2xl font-black text-[#144D2E] tabular-nums leading-none">
                      ₹{current.swiggyPrice}
                    </div>
                    <div className="text-[10px] font-semibold text-[#6B726C]">Single Bowl</div>
                  </div>
                </div>

                <p className="text-xs text-[#4D6155] leading-relaxed line-clamp-2">
                  {current.description}
                </p>
              </div>

              <div className="pt-2.5 border-t border-[#F0E8D7] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={STUVVY_CORPORATE.swiggy.orderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-full bg-[#FC8019] hover:bg-[#E56D0C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs transition-colors"
                  >
                    <span>Order on Swiggy (₹{current.swiggyPrice})</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[10.5px] font-bold text-[#144D2E]">
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>Stuvvy Pro: ₹{current.stuvvyProPerBowlPrice}/bowl (Save ₹{proSavings})</span>
                  </span>
                </div>

                <Link
                  href="/pro"
                  className="text-[11px] font-extrabold text-[#144D2E] hover:text-[#C2410C] underline underline-offset-4 whitespace-nowrap"
                >
                  Open Stuvvy Pro Monthly →
                </Link>
              </div>
            </div>
          </div>

          {/* Slim Compact Thumbnail Strip of All 11 Bowls */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {visibleSlides.map((bowl, idx) => {
              const selected = idx === safeIndex;
              return (
                <button
                  key={bowl.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                    selected
                      ? 'bg-[#DCF2E3] border-[#82CAA0] shadow-2xs'
                      : 'bg-white border-[#E4D9C5] hover:border-[#D49B35]'
                  }`}
                >
                  <img
                    src={bowl.image}
                    alt={bowl.name}
                    className="w-9 h-9 rounded-lg object-cover shrink-0 border border-[#E4D9C5]"
                  />
                  <div className="min-w-0 pr-1">
                    <div className="text-[11px] font-bold text-[#0B261A] whitespace-nowrap">{bowl.name}</div>
                    <div className="font-mono text-[10.5px] font-black text-[#144D2E] tabular-nums">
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
