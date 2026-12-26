'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Sun, BookOpen, X, ArrowRight, CheckCircle2 } from 'lucide-react';
import { getDailyThirukkural } from '@/data/dailyTamilWisdom';
import { SwiggyLogo } from './SwiggyLogo';

const WELCOME_MODAL_SEEN_KEY = 'stuvvy_daily_kural_dismissed';

export const DailyThirukkuralBanner: React.FC = () => {
  const { entry, festival, istIsoDate, formattedDate } = useMemo(
    () => getDailyThirukkural(),
    []
  );

  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // On an actual Festival/Holiday day, the separate Festival Celebration Popper opens first without colliding
    const params = new URLSearchParams(window.location.search);
    if (festival || params.get('festivalPreview')) return;

    try {
      const seenDate = sessionStorage.getItem(WELCOME_MODAL_SEEN_KEY);
      if (seenDate !== istIsoDate) {
        const timer = setTimeout(() => setIsOpen(true), 250);
        return () => clearTimeout(timer);
      }
    } catch {
      setIsOpen(true);
    }
  }, [istIsoDate, festival]);

  const handleClose = () => {
    setIsOpen(false);
    try {
      sessionStorage.setItem(WELCOME_MODAL_SEEN_KEY, istIsoDate);
    } catch {}
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in duration-200 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Tamil Thirukkural & Welcome Greeting"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="relative w-full max-w-xl sm:max-w-2xl rounded-3xl overflow-hidden border-2 border-[#C69A45]/75 bg-[#FAF6EB] shadow-2xl animate-in zoom-in-95 duration-150 text-left">
        {/* Top Thiruvalluvar Heritage Header Image with X Close Button */}
        <div className="relative h-32 sm:h-40 w-full overflow-hidden bg-[#EFE8D8] border-b border-[#C69A45]/45">
          <img
            src="/images/thiruvalluvar-heritage.jpg"
            alt="Thiruvalluvar & Tamil Cultural Heritage"
            className="w-full h-full object-cover object-right"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#FAF6EB]/96 via-[#FAF6EB]/60 to-transparent"
          />

          {/* Close X Mark Top-Right */}
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close welcome greeting"
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 hover:bg-[#183B2B] text-[#183B2B] hover:text-white border border-[#C69A45]/60 shadow-md flex items-center justify-center transition-colors cursor-pointer z-10"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>

          {/* Warm Tamil Greeting Overlay Left */}
          <div className="absolute inset-y-0 left-0 p-4 sm:p-5 flex flex-col justify-center max-w-[66%] space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#183B2B] text-[#F8C25C] text-[10px] font-black tracking-wide self-start">
              <BookOpen className="w-3 h-3 text-[#C69A45]" />
              <span>இன்றைய திருக்குறள் • #{entry.number}</span>
            </span>
            <div className="text-[11px] font-extrabold text-[#873F2B]">
              {entry.athikaram} • {formattedDate}
            </div>
            <div className="flex items-start gap-1.5 text-xs font-bold text-[#183B2B] leading-snug">
              <Sun className="w-3.5 h-3.5 text-[#C69A45] shrink-0 mt-0.5" />
              <span>{entry.welcomeNote}</span>
            </div>
          </div>
        </div>

        {/* Kanjeevaram Zari Silk Border Accent */}
        <div className="bg-si-kanjeevaram-border w-full" aria-hidden="true" />

        {/* Modal Body: Strict 2-Line Tamil Thirukkural + Tamil Meaning Only */}
        <div className="p-4 sm:p-6 space-y-4">
          <div className="space-y-3">
            <blockquote className="px-3 py-3 rounded-2xl bg-white/90 border border-[#C69A45]/35 font-extrabold text-[#183B2B] leading-relaxed tracking-tight text-[clamp(0.7rem,2.7vw,1.06rem)] overflow-x-auto no-scrollbar">
              <div className="whitespace-nowrap">“{entry.line1}</div>
              <div className="pl-2 whitespace-nowrap">{entry.line2}”</div>
            </blockquote>

            <div className="p-3.5 rounded-2xl bg-white border border-[#E2DDD2] text-xs sm:text-[13px] text-[#252820] leading-relaxed font-medium">
              <strong className="text-[#873F2B] font-extrabold block mb-0.5">
                திருக்குறள் விளக்கம்:
              </strong>
              {entry.tamilMeaning}
            </div>

            {/* Compact Swiggy Official Partner Notice */}
            <div className="px-3.5 py-2.5 rounded-2xl bg-[#FFF6EE] border border-[#FC8019]/35 flex items-center gap-3">
              <SwiggyLogo compact />
              <div className="min-w-0 flex-1 text-[11px] leading-snug text-[#252820]">
                <div className="flex flex-wrap items-center gap-1.5 font-extrabold text-[#183B2B]">
                  <span>Official Partner: Swiggy Onboarded</span>
                  <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#155E34] border border-[#BBF7D0]">
                    <CheckCircle2 className="w-2.5 h-2.5" />
                    Verified
                  </span>
                </div>
                <div className="text-[#525B55] font-medium mt-0.5">
                  Menu updating in progress — Public ordering opens <strong className="text-[#C2410C]">01 Jan 2027</strong>.
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#183B2B] hover:bg-[#1F4E39] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <span>வணக்கம் • Continue to Stuvvy</span>
            <ArrowRight className="w-4 h-4 text-[#C69A45]" />
          </button>
        </div>
      </div>
    </div>
  );
};
