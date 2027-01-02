'use client';

import React, { useEffect, useState } from 'react';
import { X, ArrowRight, Sparkles } from 'lucide-react';
import { getDailyThirukkural } from '@/data/dailyTamilWisdom';

// Always opens on every fresh website visit/reload; stays dismissed only during current in-tab navigation
let dismissedOnCurrentPageLoad = false;

export const DailyThirukkuralBanner: React.FC = () => {
  const [dailyData, setDailyData] = useState<ReturnType<typeof getDailyThirukkural> | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const resolved = getDailyThirukkural();
    setDailyData(resolved);

    // On a Festival/Holiday day, the Festival modal opens first without colliding
    const params = new URLSearchParams(window.location.search);
    if (resolved.festival || params.get('festivalPreview')) return;

    if (!dismissedOnCurrentPageLoad) {
      const timer = setTimeout(() => setIsOpen(true), 200);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleClose = () => {
    dismissedOnCurrentPageLoad = true;
    setIsOpen(false);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (!isOpen || !dailyData) return null;
  const { entry, manifestWish, formattedDate } = dailyData;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto animate-in fade-in duration-200 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="11:11 Wish and Daily Thirukkural"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="relative w-full max-w-4xl rounded-2xl overflow-hidden bg-white border border-[#E5E7E3] shadow-2xl grid grid-cols-1 md:grid-cols-12 text-left">
        {/* Close button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close welcome greeting"
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white hover:bg-[#F5F5F2] text-[#0F291E] border border-[#E5E7E3] flex items-center justify-center transition-colors cursor-pointer z-30"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left: Clean unobstructed portrait with single bottom 11:11 wish */}
        <div className="md:col-span-5 relative overflow-hidden bg-[#0F291E] min-h-[260px] md:min-h-[380px] flex flex-col justify-end">
          <img
            src="/images/thiruvalluvar-heritage.jpg"
            alt="Thiruvalluvar"
            className="absolute inset-0 w-full h-full object-cover object-right"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#091811]/95 via-[#091811]/65 to-transparent"
          />
          <div className="relative z-10 p-5 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#FDE68A]">
              <Sparkles className="w-3 h-3" />
              <span>11:11 Wish from Stuvvy</span>
            </div>
            <p className="text-xs text-white/95 leading-relaxed">
              “{manifestWish.wishEn}”
            </p>
          </div>
        </div>

        {/* Right: Quiet, spacious Thirukkural reading pane */}
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6 bg-white">
          <div className="space-y-5">
            {/* Brand + Date header */}
            <div className="flex items-center justify-between gap-3 pr-10 border-b border-[#EFEFE9] pb-3.5">
              <div className="flex items-center gap-2">
                <img
                  src="/stuvvy-flame-icon.png"
                  alt="Stuvvy"
                  className="w-6 h-6 rounded-full object-contain border border-[#E5E7E3] p-0.5 bg-white"
                />
                <span className="font-heading text-base font-semibold text-[#0F291E]">
                  Stuvvy
                </span>
              </div>
              <span className="text-[11px] font-medium text-[#64746B] tabular-nums">
                {formattedDate}
              </span>
            </div>

            {/* Kural category & label */}
            <div className="space-y-1">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#14532D]">
                இன்றைய திருக்குறள் {entry.number} • {entry.athikaram}
              </div>
            </div>

            {/* Tamil couplet — strictly 2 lines (4 words + 3 words) */}
            <blockquote className="pl-4 border-l-2 border-[#0F291E] font-heading text-[12px] sm:text-[14px] md:text-[13.5px] lg:text-[15px] font-medium text-[#0F291E] leading-relaxed overflow-x-auto">
              <div className="whitespace-nowrap">{entry.line1}</div>
              <div className="whitespace-nowrap">{entry.line2}</div>
            </blockquote>

            {/* Concise meaning */}
            <p className="text-xs sm:text-sm text-[#4B5B52] leading-relaxed">
              {entry.tamilMeaning}
            </p>
          </div>

          {/* Single clean action */}
          <button
            type="button"
            onClick={handleClose}
            className="w-full py-3 px-5 rounded-lg bg-[#0F291E] hover:bg-[#194030] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>Continue to Stuvvy</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
