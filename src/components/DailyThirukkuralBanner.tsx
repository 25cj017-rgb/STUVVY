'use client';

import React, { useMemo, useState } from 'react';
import { Sparkles, ChevronLeft, ChevronRight, Sun, BookOpen } from 'lucide-react';
import {
  DAILY_THIRUKKURAL_LIST,
  getDailyThirukkural,
} from '@/data/dailyTamilWisdom';

export const DailyThirukkuralBanner: React.FC = () => {
  const { entry: todayEntry, festival, formattedDate } = useMemo(
    () => getDailyThirukkural(),
    []
  );

  const defaultIndex = useMemo(() => {
    const idx = DAILY_THIRUKKURAL_LIST.findIndex((item) => item.number === todayEntry.number);
    return idx >= 0 ? idx : 0;
  }, [todayEntry.number]);

  const [offset, setOffset] = useState(0);
  const currentIdx =
    (defaultIndex + offset + DAILY_THIRUKKURAL_LIST.length * 10) %
    DAILY_THIRUKKURAL_LIST.length;
  const activeEntry = DAILY_THIRUKKURAL_LIST[currentIdx];

  return (
    <section
      aria-label="Daily Tamil Thirukkural & Festival Greetings"
      className="relative z-10 max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-5"
    >
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-[#C69A45]/60 bg-[#FAF6EB] shadow-sm">
        {/* Thiruvalluvar & Tamil Traditional Heritage Backdrop Image */}
        <img
          src="/images/thiruvalluvar-heritage.jpg"
          alt="Thiruvalluvar and Tamil Cultural Heritage"
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-y-0 right-0 w-full lg:w-[75%] h-full object-cover object-right opacity-25 sm:opacity-35 lg:opacity-85"
        />
        {/* Soft Left-to-Right Ivory Wash so Tamil calligraphy stays crisp over parchment while Thiruvalluvar shines on the right */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#FAF6EB] via-[#FAF6EB]/95 lg:via-[#FAF6EB]/75 to-[#FAF6EB]/40 lg:to-transparent"
        />

        <div className="relative z-10 px-4 py-3.5 sm:px-6 sm:py-4.5 space-y-2.5 text-left">
          {/* Top Compact Row: Badge, Welcome Quote & Date/Cycle Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#183B2B] text-[#F8C25C] text-[10px] sm:text-[11px] font-extrabold tracking-wide shrink-0 shadow-2xs">
                <BookOpen className="w-3 h-3 text-[#C69A45]" />
                <span>திருக்குறள் #{activeEntry.number} • {activeEntry.athikaram}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-[#873F2B] truncate bg-[#FAF6EB]/85 px-2 py-0.5 rounded-full">
                <Sun className="w-3.5 h-3.5 text-[#C69A45] shrink-0" />
                <span className="truncate">{activeEntry.welcomeNote}</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-bold text-[#525B55] bg-white/95 border border-[#E2DDD2] px-2.5 py-1 rounded-full shadow-2xs">
                {formattedDate}
              </span>
              <button
                type="button"
                aria-label="Previous Thirukkural"
                onClick={() => setOffset((v) => v - 1)}
                className="w-7 h-7 rounded-full bg-white/95 hover:bg-[#183B2B] text-[#183B2B] hover:text-white border border-[#E2DDD2] flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                title="Previous Kural"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Next Thirukkural"
                onClick={() => setOffset((v) => v + 1)}
                className="w-7 h-7 rounded-full bg-white/95 hover:bg-[#183B2B] text-[#183B2B] hover:text-white border border-[#E2DDD2] flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                title="Next Kural"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Main Thirukkural Couplet + Tamil Meaning + Festival Wish kept cleanly in Left Open Parchment Area */}
          <div className="lg:max-w-[66%] space-y-2.5">
            <div className="space-y-1.5">
              <blockquote className="text-sm sm:text-base font-extrabold text-[#183B2B] leading-snug tracking-normal">
                <div>“{activeEntry.line1}</div>
                <div className="pl-2.5">{activeEntry.line2}”</div>
              </blockquote>
              <p className="text-[11px] sm:text-xs text-[#252820] leading-relaxed font-medium">
                <strong className="text-[#873F2B] font-extrabold">விளக்கம்:</strong>{' '}
                {activeEntry.tamilMeaning}
              </p>
            </div>

            {/* Automatic Indian & Worldwide Festival / Holiday Greeting Strip */}
            {festival && (
              <div className="rounded-xl bg-[#183B2B]/95 text-white border border-[#C69A45]/70 px-3.5 py-2 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#183B2B] bg-[#C69A45] px-2 py-0.5 rounded-full shrink-0">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>{festival.badge}</span>
                  </span>
                  <span className="text-xs font-extrabold text-white truncate">
                    {festival.titleTa}
                  </span>
                </div>
                <span className="text-[11px] text-[#EFE8D8]/90 font-medium sm:text-right shrink-0">
                  {festival.titleEn}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
