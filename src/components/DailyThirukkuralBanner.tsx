'use client';

import React, { useEffect, useState } from 'react';
import { Sun, BookOpen, X, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { getDailyThirukkural } from '@/data/dailyTamilWisdom';
import { SwiggyLogo } from './SwiggyLogo';

// Always opens on every fresh website visit/reload; stays dismissed only during current in-tab navigation
let dismissedOnCurrentPageLoad = false;

export const DailyThirukkuralBanner: React.FC = () => {
  const [dailyData, setDailyData] = useState<ReturnType<typeof getDailyThirukkural> | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const resolved = getDailyThirukkural();
    setDailyData(resolved);

    // On an actual Festival/Holiday day, the separate Festival Celebration Popper opens first without colliding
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
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/55 backdrop-blur-xs pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] px-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="11:11 Manifest Wish & Daily Tamil Thirukkural"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="relative w-full max-w-4xl max-h-[calc(100dvh-24px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-y-auto my-auto bento-bezel !p-1.5 shadow-2xl animate-in zoom-in-95 duration-150 text-left">
        <div className="bento-core overflow-hidden bg-[#FFFEFA] grid grid-cols-1 md:grid-cols-12 relative">
          {/* Close X Mark Top-Right */}
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close welcome greeting"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/95 hover:bg-[#DCF2E3] text-[#0B261A] border border-[#D8CCB4] shadow-xs flex items-center justify-center transition-colors cursor-pointer z-30"
          >
            <X className="w-4 h-4 stroke-[2.2]" />
          </button>

          {/* LEFT SPLIT: FULL-BLEED THIRUVALLUVAR ATMOSPHERE + 11:11 MANIFEST WISH */}
          <div className="md:col-span-5 relative overflow-hidden bg-[#0B261A] min-h-[260px] md:min-h-[440px] flex flex-col justify-between p-5 sm:p-6">
            <img
              src="/images/thiruvalluvar-heritage.jpg"
              alt="Thiruvalluvar & Tamil Cultural Heritage"
              className="absolute inset-0 w-full h-full object-cover object-right"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#07180F]/95 via-[#0B261A]/60 to-[#0B261A]/25"
            />

            {/* Top Frosted Stuvvy 11:11 Badge */}
            <div className="relative z-10 flex items-center justify-between gap-2 pr-10 md:pr-0">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[10px] font-bold uppercase tracking-[0.18em] text-[#F7D774]">
                <Sparkles className="w-3 h-3" />
                <span>11:11 • Stuvvy Wishes You</span>
              </span>
            </div>

            {/* Bottom 11:11 Wish from Stuvvy & Kural Metadata */}
            <div className="relative z-10 space-y-2.5 pt-20 md:pt-28">
              <p className="font-heading italic text-sm sm:text-[15px] text-white leading-relaxed">
                “{manifestWish.wishEn}”
              </p>
              <p className="text-[11.5px] font-medium text-[#F7D774]/95 leading-snug">
                {manifestWish.wishTa}
              </p>
              <div className="text-[10.5px] font-bold text-[#F7D774] tracking-wide">
                With warmth, Team Stuvvy.in
              </div>
              <div className="pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-white/85">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="w-3 h-3 text-[#F7D774]" />
                  <span>இன்றைய திருக்குறள் • #{entry.number}</span>
                </span>
                <span>{formattedDate}</span>
              </div>
            </div>
          </div>

          {/* RIGHT SPLIT: ROYAL CREST + DAILY THIRUKKURAL + SWIGGY CARD + CTA */}
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6 bg-[#FFFEFA]">
            <div className="space-y-4">
              <div className="space-y-2 pr-9">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <img
                    src="/stuvvy-flame-icon.png"
                    alt="Stuvvy"
                    className="w-6 h-6 rounded-full object-contain border border-[#DFD4BE] bg-white p-0.5 shrink-0"
                  />
                  <div className="flex items-center gap-1.5 font-heading font-semibold text-base sm:text-lg tracking-[0.26em] text-[#0B261A]">
                    <span>S</span>
                    <span className="text-[#9E6B15]">T</span>
                    <span>U</span>
                    <span className="text-[#9E6B15]">V</span>
                    <span>V</span>
                    <span className="text-[#9E6B15]">Y</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FEF4D6] border border-[#E5C166] text-[#6E470A]">
                    11:11 Warm Wishes to You
                  </span>
                </div>
                <div className="h-[1px] w-14 bg-[#D49B35]/60" />
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#7A1F28]">
                  {entry.athikaram}
                </div>
                <div className="flex items-start gap-1.5 text-xs font-semibold text-[#144D2E] leading-snug">
                  <Sun className="w-3.5 h-3.5 text-[#D49B35] shrink-0 mt-0.5" />
                  <span>{entry.welcomeNote}</span>
                </div>
              </div>

              <blockquote className="pl-3.5 border-l-2 border-[#D49B35] font-heading font-semibold text-[#0B261A] leading-relaxed tracking-tight text-sm sm:text-base pt-0.5">
                <div>“{entry.line1}</div>
                <div className="pl-2">{entry.line2}”</div>
              </blockquote>

              <div className="text-xs sm:text-[13px] text-[#45544B] leading-relaxed font-medium">
                <strong className="text-[#7A1F28] font-extrabold block mb-1">
                  திருக்குறள் விளக்கம்:
                </strong>
                {entry.tamilMeaning}
              </div>
            </div>

            {/* Bottom Framed Partner Strip & Button-in-Button CTA */}
            <div className="pt-4 border-t border-[#ECE4D3] space-y-4">
              <div className="p-3 rounded-2xl bg-[#FAF8F2] border border-[#DFD4BE] flex items-center gap-3">
                <SwiggyLogo compact />
                <div className="min-w-0 flex-1 text-[11px] leading-snug text-[#252820]">
                  <div className="flex flex-wrap items-center gap-1.5 font-extrabold text-[#0B261A]">
                    <span>Partnered with Swiggy</span>
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#0F4F2B] border border-[#BBF7D0]">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      Official Partner
                    </span>
                  </div>
                  <div className="text-[#525B55] font-medium mt-0.5">
                    Live orders open on the Swiggy app from <strong className="text-[#C2410C]">01 Jan 2027</strong>.
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="group w-full min-h-[48px] pl-6 pr-2 py-1.5 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-bold flex items-center justify-between gap-2 shadow-sm transition-all cursor-pointer"
              >
                <span>வணக்கம் • Continue to Stuvvy</span>
                <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center transition-transform group-hover:translate-x-0.5">
                  <ArrowRight className="w-4 h-4 text-[#F7D774]" />
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
