'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flame,
  Leaf,
  MapPin,
  Pause,
  Play,
  Utensils,
} from 'lucide-react';
import { MOCK_MENU_ITEMS } from '@/data/mockData';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { resolveDishImage } from '@/utils/dishMediaResolver';
import { SwiggyLogo } from './SwiggyLogo';

export interface SwiggySlideDish {
  id: string;
  title: string;
  category: 'Breakfast' | 'Lunch' | 'Dinner' | 'STUVVY PRO';
  price: number;
  portionSize: string;
  description: string;
  image: string;
  isVeg: boolean;
  calories: number;
  protein: string;
}

const SLIDE_PICK_IDS = [
  'nov9-bf',
  'nov10-ln',
  'nov16-ln',
  'nov11-ln',
  'nov13-bf',
  'nov9-dn',
  'nov14-dn',
  'nov13-dn',
  'nov15-ln',
];

function buildSwiggyCatalogSlides(): SwiggySlideDish[] {
  const picked: SwiggySlideDish[] = [];

  for (const id of SLIDE_PICK_IDS) {
    const item = MOCK_MENU_ITEMS.find((m) => m.id === id);
    if (!item) continue;
    const mealTime = item.mealTimes[0] || 'lunch';
    const category: SwiggySlideDish['category'] =
      mealTime === 'breakfast' ? 'Breakfast' : mealTime === 'dinner' ? 'Dinner' : 'Lunch';
    const shortTitle = item.name.split('+').slice(0, 2).map((s) => s.trim()).join(' + ');
    picked.push({
      id: item.id,
      title: shortTitle,
      category,
      price: item.standardPrice,
      portionSize: item.portionSize,
      description: item.description,
      image: resolveDishImage(item.name, mealTime === 'breakfast' ? 'breakfast' : 'meals'),
      isVeg: item.isVeg,
      calories: item.nutritionalInfo?.calories || 420,
      protein: item.nutritionalInfo?.protein || '14g',
    });
  }

  picked.push({
    id: 'stuvvy-pro-chicken-bowl',
    title: 'STUVVY PRO Grilled Chicken & Egg Rice Bowl',
    category: 'STUVVY PRO',
    price: 237,
    portionSize: '450g High-Protein Gym Meal Bowl',
    description:
      'Herb-grilled chicken breast, soft-boiled eggs, native rice, sautéed greens & balanced spices crafted for workout recovery.',
    image: '/dishes/stuvvy_pro_chicken_bowl.jpg',
    isVeg: false,
    calories: 560,
    protein: '42g',
  });

  return picked;
}

const SWIGGY_CATALOG_SLIDES = buildSwiggyCatalogSlides();

type SlideFilter = 'All' | 'Breakfast' | 'Lunch' | 'Dinner' | 'STUVVY PRO';

export const SwiggyLiveShowcase: React.FC = () => {
  const [filter, setFilter] = useState<SlideFilter>('All');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);

  const visibleSlides = useMemo(() => {
    if (filter === 'All') return SWIGGY_CATALOG_SLIDES;
    return SWIGGY_CATALOG_SLIDES.filter((item) => item.category === filter);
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
  const current = visibleSlides[safeIndex] || SWIGGY_CATALOG_SLIDES[0];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + visibleSlides.length) % visibleSlides.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % visibleSlides.length);
  };

  return (
    <section
      id="swiggy-live"
      aria-label="Order Stuvvy live on Swiggy"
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
                  <span>Live Today on Swiggy</span>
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
                    Order Our Live Menu Today on Swiggy
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4D6155]">
                    Browse dishes one by one with single-order pricing and order hot from our Coimbatore outlet.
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
              {(['All', 'Breakfast', 'Lunch', 'Dinner', 'STUVVY PRO'] as SlideFilter[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    filter === tab
                      ? 'bg-[#144D2E] text-white shadow-2xs'
                      : 'bg-white text-[#3C4B42] border border-[#E4DCCB] hover:border-[#82CAA0]'
                  }`}
                >
                  {tab === 'All' ? 'All Menu Items' : tab}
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

          {/* Active Dish One-by-One Slide Card */}
          <div className="bg-white border border-[#E4D9C5] rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-xs">
            <div className="lg:col-span-5 relative min-h-[220px] sm:min-h-[270px] bg-[#F5EFE2]">
              <img
                src={current.image}
                alt={current.title}
                className="w-full h-full object-cover transition-all duration-500"
              />
              <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-[#E4D9C5] text-[10px] font-extrabold uppercase tracking-wider text-[#0B261A]">
                  {current.category}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full border text-[10px] font-extrabold uppercase inline-flex items-center gap-1 ${
                    current.isVeg
                      ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#0F4F2B]'
                      : 'bg-[#FEF2F2] border-[#FECACA] text-[#C62828]'
                  }`}
                >
                  <Leaf className="w-3 h-3" />
                  <span>{current.isVeg ? 'Pure Veg' : 'Non-Veg'}</span>
                </span>
              </div>
              <div className="absolute bottom-3 left-3">
                <span className="px-3 py-1 rounded-full bg-[#144D2E] text-white font-mono text-sm font-black shadow-md">
                  ₹{current.price} on Swiggy
                </span>
              </div>
            </div>

            <div className="lg:col-span-7 p-5 sm:p-7 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#C2410C]">
                      {current.portionSize}
                    </div>
                    <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#0B261A] leading-snug">
                      {current.title}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B726C]">
                      Single Order
                    </div>
                    <div className="font-heading text-2xl sm:text-3xl font-black text-[#144D2E] tabular-nums">
                      ₹{current.price}
                    </div>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-[#4D6155] leading-relaxed">
                  {current.description}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-bold text-[#3C4B42]">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF8F2] border border-[#E4DCCB]">
                    <Flame className="w-3.5 h-3.5 text-[#C2410C]" />
                    <span>{current.calories} kcal</span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF8F2] border border-[#E4DCCB]">
                    <span>{current.protein} Protein</span>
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
                  <span>Order {current.title.split('+')[0].trim()} on Swiggy (₹{current.price})</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>

                <Link
                  href="/plans"
                  className="text-xs font-extrabold text-[#144D2E] hover:text-[#7A1F28] underline underline-offset-4"
                >
                  Or save up to 34% via Monthly Subscription →
                </Link>
              </div>
            </div>
          </div>

          {/* Clickable Quick Thumbnail Strip of All Menu Items */}
          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {visibleSlides.map((dish, idx) => {
              const selected = idx === safeIndex;
              return (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`w-[210px] shrink-0 p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    selected
                      ? 'bg-[#DCF2E3] border-[#82CAA0] shadow-2xs'
                      : 'bg-white border-[#E4D9C5] hover:border-[#D49B35]'
                  }`}
                >
                  <img
                    src={dish.image}
                    alt={dish.title}
                    className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#E4D9C5]"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#C2410C] truncate">
                      {dish.category}
                    </div>
                    <div className="text-xs font-bold text-[#0B261A] truncate">{dish.title}</div>
                    <div className="font-mono text-xs font-black text-[#144D2E] tabular-nums">
                      ₹{dish.price}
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
