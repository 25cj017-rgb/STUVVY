'use client';

import React, { useEffect, useState } from 'react';
import { Sun, BookOpen, X, ArrowRight, CheckCircle2 } from 'lucide-react';
import { getDailyThirukkural } from '@/data/dailyTamilWisdom';
import { SwiggyLogo } from './SwiggyLogo';

const WELCOME_MODAL_SEEN_KEY = 'stuvvy_daily_kural_dismissed';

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

    try {
      const seenDate = sessionStorage.getItem(WELCOME_MODAL_SEEN_KEY);
      if (seenDate !== resolved.istIsoDate) {
        const timer = setTimeout(() => setIsOpen(true), 250);
        return () => clearTimeout(timer);
      }
    } catch {
      setIsOpen(true);
    }
  }, []);

  const handleClose = () => {
    setIsOpen(false);
    try {
      if (dailyData?.istIsoDate) {
        sessionStorage.setItem(WELCOME_MODAL_SEEN_KEY, dailyData.istIsoDate);
      }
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

  if (!isOpen || !dailyData) return null;
  const { entry, formattedDate } = dailyData;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/55 backdrop-blur-xs pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] px-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Tamil Thirukkural & Welcome Greeting"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="relative w-full max-w-xl sm:max-w-2xl max-h-[calc(100dvh-24px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-y-auto my-auto bento-bezel !p-1.5 shadow-2xl animate-in zoom-in-95 duration-150 text-left">
        <div className="bento-core overflow-hidden bg-[#FBF7EE]">
        {/* Top Thiruvalluvar Heritage Header Image with X Close Button */}
        <div className="relative h-32 sm:h-40 w-full overflow-hidden bg-[#F2E9D5] border-b border-[#D49B35]/45">
          <img
            src="/images/thiruvalluvar-heritage.jpg"
            alt="Thiruvalluvar & Tamil Cultural Heritage"
            className="w-full h-full object-cover object-right"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#FBF7EE]/96 via-[#FBF7EE]/60 to-transparent"
          />

          {/* Close X Mark Top-Right */}
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close welcome greeting"
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 hover:bg-[#DCF2E3] text-[#144D2E] border border-[#D49B35]/60 shadow-md flex items-center justify-center transition-colors cursor-pointer z-10"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>

          {/* Warm Tamil Greeting Overlay Left */}
          <div className="absolute inset-y-0 left-0 p-4 sm:p-5 flex flex-col justify-center max-w-[66%] space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FEF0C7] border border-[#E6C26B] text-[#6E470A] text-[10px] font-black tracking-wide self-start">
              <BookOpen className="w-3 h-3 text-[#8C5B12]" />
              <span>இன்றைய திருக்குறள் • #{entry.number}</span>
            </span>
            <div className="text-[11px] font-extrabold text-[#7A1F28]">
              {entry.athikaram} • {formattedDate}
            </div>
            <div className="flex items-start gap-1.5 text-xs font-bold text-[#0B261A] leading-snug">
              <Sun className="w-3.5 h-3.5 text-[#D49B35] shrink-0 mt-0.5" />
              <span>{entry.welcomeNote}</span>
            </div>
          </div>
        </div>

        {/* Kanjeevaram Zari Silk Border Accent */}
        <div className="bg-si-kanjeevaram-border w-full" aria-hidden="true" />

        {/* Modal Body: Open Hairline Flow (Zero Stacked Inner Boxes) */}
        <div className="p-5 sm:p-7 space-y-5">
          <div className="divide-y divide-[#E4D9C5]">
            <blockquote className="pb-4 font-heading font-semibold text-[#0B261A] leading-relaxed tracking-tight text-[clamp(0.75rem,2.7vw,1.1rem)] overflow-x-auto no-scrollbar">
              <div className="whitespace-nowrap">“{entry.line1}</div>
              <div className="pl-2 whitespace-nowrap">{entry.line2}”</div>
            </blockquote>

            <div className="py-4 text-xs sm:text-[13px] text-[#252820] leading-relaxed font-medium">
              <strong className="text-[#7A1F28] font-extrabold block mb-1">
                திருக்குறள் விளக்கம்:
              </strong>
              {entry.tamilMeaning}
            </div>

            {/* Compact Swiggy Official Partner Notice */}
            <div className="pt-4 flex items-center gap-3">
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
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <span>வணக்கம் • Continue to Stuvvy</span>
            <ArrowRight className="w-4 h-4 text-[#F7D774]" />
          </button>
        </div>
        </div>
      </div>
    </div>
  );
};
