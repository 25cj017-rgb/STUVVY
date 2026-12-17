'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Lock,
  Utensils,
  RefreshCw,
  CheckCircle2,
  PauseCircle,
  CalendarPlus,
  Flame,
  Leaf,
  Sparkles,
  ArrowRight,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type { AuthorizedMenuResponse } from '@/lib/menuService';

export const MenuPreviewClient: React.FC = () => {
  const { user, openLogin } = useAuth();
  const [menuData, setMenuData] = useState<AuthorizedMenuResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pullOffset, setPullOffset] = useState(0);
  const [mealFilter, setMealFilter] = useState<'all' | 'breakfast' | 'lunch' | 'dinner' | 'veg'>('all');
  const touchStartY = useRef<number | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);

  const loadMenu = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch('/api/menu', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success) {
        setMenuData(data);
      }
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadMenu(false);
  }, [loadMenu, user?.mobileNumber, user?.isVerified]);

  const handleLockedTap = () => {
    if (!user?.isVerified) {
      openLogin({ type: 'subscribe', planId: 'monthly' });
    } else {
      window.location.href = '/plans';
    }
  };

  return (
    <div
      className={`space-y-6 ${!menuData?.isUnlocked ? 'pb-36 md:pb-10' : 'pb-20 sm:pb-8'}`}
      onTouchStart={(e) => {
        if (window.scrollY <= 5) {
          touchStartY.current = e.touches[0]?.clientY ?? null;
        }
      }}
      onTouchMove={(e) => {
        if (touchStartY.current === null || window.scrollY > 5) return;
        const delta = (e.touches[0]?.clientY ?? 0) - touchStartY.current;
        if (delta > 0 && delta < 90) setPullOffset(delta);
      }}
      onTouchEnd={() => {
        if (pullOffset > 55) {
          loadMenu(true);
        }
        setPullOffset(0);
        touchStartY.current = null;
      }}
    >
      {/* Pull-to-refresh subtle feedback */}
      {(pullOffset > 15 || refreshing) && (
        <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#155E34] py-2">
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Refreshing live menu...' : 'Release to refresh menu'}</span>
        </div>
      )}

      {/* Top Banner */}
      <section className="bg-white border border-[#E2DDD2] rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2 text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[#155E34] text-xs font-bold">
            <Utensils className="w-3.5 h-3.5" />
            <span>
              {menuData?.isUnlocked
                ? `Unlocked Full Schedule (${menuData.days.length} Days)`
                : '3-Day Live Public Menu Preview'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-[#183B2B] tracking-tight">
            Weekly Homely Menu Calendar
          </h1>
          <p className="text-sm text-[#525B55] max-w-2xl">
            Fresh traditional South Indian Breakfast, Lunch &amp; Dinner (Sundays: Lunch Only).{' '}
            {menuData?.isUnlocked
              ? `Active plan (${menuData.activePlanName || 'Monthly'}) valid till ${menuData.activeTillDisplay || 'cycle end'}.`
              : 'Visitors can browse today and the next 2 days freely. Subscribe or sign in to unlock the full month menu.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => loadMenu(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F7F5F0] hover:bg-[#EFECE4] border border-[#E2DDD2] text-xs font-bold text-[#183B2B] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {!menuData?.isUnlocked && (
            <button
              type="button"
              onClick={handleLockedTap}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#183B2B] hover:bg-[#1F4E39] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Sparkles className="w-4 h-4 text-[#C69A45]" />
              <span>Unlock Full Menu</span>
            </button>
          )}
        </div>
      </section>

      {/* Expired Plan Renew Notice */}
      {menuData?.accessTier === 'expired' && (
        <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm font-semibold">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>
              Your previous subscription has ended or is paused/cancelled. Showing the 3-day preview — renew your plan to unlock the full menu again.
            </span>
          </div>
          <Link
            href="/plans"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#B45309] text-white text-xs font-bold inline-flex items-center justify-center shrink-0"
          >
            Renew Plan
          </Link>
        </div>
      )}

      {/* Skeleton Loader */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-[#E2DDD2] rounded-2xl p-5 space-y-4 animate-pulse"
            >
              <div className="h-5 w-32 bg-[#EFECE4] rounded-lg" />
              <div className="h-24 bg-[#F7F5F0] rounded-xl" />
              <div className="h-24 bg-[#F7F5F0] rounded-xl" />
              <div className="h-24 bg-[#F7F5F0] rounded-xl" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Interactive Meal Filter & Day Strip Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'all', label: 'All Meals' },
                  { id: 'breakfast', label: 'Breakfast' },
                  { id: 'lunch', label: 'Lunch' },
                  { id: 'dinner', label: 'Dinner' },
                  { id: 'veg', label: 'Pure Veg Only' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMealFilter(tab.id)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all ${
                    mealFilter === tab.id
                      ? 'bg-[#183B2B] text-white shadow-2xs'
                      : 'bg-white border border-[#E2DDD2] text-[#1A1F1C] hover:border-[#183B2B]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-2 shrink-0">
              <span className="text-xs font-semibold text-[#525B55] mr-1">
                Scroll days
              </span>
              <button
                type="button"
                aria-label="Previous days"
                onClick={() => railRef.current?.scrollBy({ left: -396, behavior: 'smooth' })}
                className="w-9 h-9 rounded-xl bg-white border border-[#E2DDD2] hover:border-[#183B2B] text-[#183B2B] flex items-center justify-center cursor-pointer shadow-2xs"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next days"
                onClick={() => railRef.current?.scrollBy({ left: 396, behavior: 'smooth' })}
                className="w-9 h-9 rounded-xl bg-white border border-[#E2DDD2] hover:border-[#183B2B] text-[#183B2B] flex items-center justify-center cursor-pointer shadow-2xs"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Unlocked + Locked Day Cards: Vertical stack on mobile, Horizontal scrollable strip on desktop */}
          <div
            ref={railRef}
            className="flex flex-col gap-4 md:flex-row md:gap-5 md:overflow-x-auto md:pb-3 md:snap-x md:snap-mandatory"
          >
            {(menuData?.days || []).map((day) => (
              <article
                key={day.dateIso}
                className={`w-full md:w-[360px] lg:w-[376px] md:shrink-0 md:snap-start bg-white border rounded-2xl p-5 flex flex-col gap-4 shadow-2xs ${
                  day.isFullDayPaused
                    ? 'border-[#FECACA] bg-[#FEF2F2]/40'
                    : day.isExtendedDay
                    ? 'border-[#BFDBFE] bg-[#EFF6FF]/35'
                    : 'border-[#E2DDD2]'
                }`}
              >
                {/* Day Header */}
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#EFECE4]">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-extrabold text-[#183B2B]">
                        {day.displayDate}
                      </span>
                      {day.isToday && (
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#155E34] text-white">
                          Today
                        </span>
                      )}
                      {day.isExtendedDay && (
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] inline-flex items-center gap-1">
                          <CalendarPlus className="w-3 h-3" />
                          <span>Extended Day</span>
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-[#525B55] mt-0.5">
                      {day.dayLabel} {day.isSunday ? '• Lunch Only' : '• 3 Meals'}
                    </div>
                  </div>

                  {day.isFullDayPaused && (
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#C62828] inline-flex items-center gap-1 shrink-0">
                      <PauseCircle className="w-3.5 h-3.5" />
                      <span>Paused</span>
                    </span>
                  )}
                </div>

                {/* Meal Cards */}
                <div className="space-y-3 flex-1">
                  {day.meals
                    .filter((meal) => {
                      if (mealFilter === 'veg') return meal.isVeg;
                      if (mealFilter === 'breakfast') return meal.mealTime.toLowerCase().includes('breakfast');
                      if (mealFilter === 'lunch') return meal.mealTime.toLowerCase().includes('lunch');
                      if (mealFilter === 'dinner') return meal.mealTime.toLowerCase().includes('dinner');
                      return true;
                    })
                    .map((meal) => (
                    <div
                      key={meal.id}
                      className={`p-3 rounded-xl border flex gap-3 items-start ${
                        meal.isPaused
                          ? 'bg-[#FEF2F2] border-[#FECACA] opacity-85'
                          : 'bg-[#F7F5F0] border-[#E2DDD2]'
                      }`}
                    >
                      <img
                        src={meal.image}
                        alt={meal.name}
                        loading="eager"
                        decoding="sync"
                        className="w-16 h-16 rounded-xl object-cover border border-[#E2DDD2] shrink-0 bg-[#EFECE4]"
                      />
                      <div className="min-w-0 flex-1 space-y-1 text-left">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#183B2B]">
                            {meal.mealTime}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded border inline-flex items-center gap-0.5 ${
                                meal.isVeg
                                  ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#155E34]'
                                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#C62828]'
                              }`}
                            >
                              <Leaf className="w-2.5 h-2.5" />
                              <span>{meal.isVeg ? 'Veg' : 'Non-Veg'}</span>
                            </span>
                            {meal.calories > 0 && (
                              <span className="text-[10px] font-semibold text-[#525B55] inline-flex items-center gap-0.5">
                                <Flame className="w-2.5 h-2.5 text-[#873F2B]" />
                                <span>{meal.calories} kcal</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <h2 className="text-xs font-extrabold text-[#1A1F1C] leading-snug">
                          {meal.name}
                        </h2>
                        <p className="text-[11px] text-[#525B55] line-clamp-2 leading-relaxed">
                          {meal.description}
                        </p>

                        {meal.isPaused && (
                          <div className="text-[10px] font-bold text-[#C62828] inline-flex items-center gap-1 pt-0.5">
                            <PauseCircle className="w-3 h-3" />
                            <span>Paused for this date</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            ))}

            {/* Locked Day 4+ Cards (no dish content exists in API payload or DOM) */}
            {(menuData?.lockedDays || []).slice(0, 6).map((locked) => (
              <div
                key={locked.dateIso}
                onClick={handleLockedTap}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleLockedTap();
                  }
                }}
                className="w-full md:w-[340px] md:shrink-0 md:snap-start bg-white border border-dashed border-[#C69A45]/60 rounded-2xl p-5 flex flex-col justify-between gap-4 cursor-pointer hover:border-[#183B2B] transition-all group"
              >
                <div className="flex items-center justify-between pb-3 border-b border-[#EFECE4]">
                  <div>
                    <div className="text-base font-extrabold text-[#183B2B]">
                      {locked.displayDate}
                    </div>
                    <div className="text-xs font-semibold text-[#525B55]">
                      {locked.dayLabel} {locked.isSunday ? '• Lunch Only' : '• 3 Meals'}
                    </div>
                  </div>
                  <span className="w-9 h-9 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-[#183B2B] flex items-center justify-center shrink-0 group-hover:bg-[#183B2B] group-hover:text-white transition-colors">
                    <Lock className="w-4 h-4" />
                  </span>
                </div>

                {/* Blurred Structural Shimmer Placeholder (zero dish text leaked) */}
                <div className="space-y-2.5 select-none pointer-events-none filter blur-[3px] opacity-55">
                  <div className="h-14 rounded-xl bg-[#EFECE4]" />
                  <div className="h-14 rounded-xl bg-[#F7F5F0]" />
                  <div className="h-14 rounded-xl bg-[#EFECE4]" />
                </div>

                <div className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-center space-y-1">
                  <div className="text-xs font-extrabold text-[#183B2B]">
                    Subscribe to unlock the full menu
                  </div>
                  <div className="text-[11px] text-[#525B55]">
                    Tap to choose Weekly or Monthly Plan
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Compact Non-Overlapping Sticky Unlock Bar for Non-Subscribers */}
          {!menuData?.isUnlocked && (
            <div className="fixed bottom-[70px] left-3 right-3 md:sticky md:bottom-4 md:left-auto md:right-auto z-30 bg-[#183B2B] text-white border border-[#C69A45]/50 rounded-2xl px-3.5 py-2.5 sm:px-5 sm:py-3.5 shadow-xl flex items-center justify-between gap-2.5">
              <div className="min-w-0 text-left">
                <div className="text-xs sm:text-sm font-extrabold leading-snug">
                  <span className="sm:hidden">Full menu from Rs. 2,499/mo</span>
                  <span className="hidden sm:inline">Unlock full menu from Rs. 2,499/month</span>
                </div>
                <div className="hidden sm:block text-xs text-[#EFECE4]/85">
                  Pause up to 5 days per cycle with automatic service-day validity extension.
                </div>
              </div>
              <button
                type="button"
                onClick={handleLockedTap}
                className="min-h-[42px] sm:min-h-[46px] px-3.5 sm:px-5 py-2 rounded-xl bg-[#C69A45] hover:bg-[#d8ab54] text-[#183B2B] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Unlock<span className="hidden sm:inline"> Full Menu</span></span>
                <ArrowRight className="w-3.5 h-3.5 hidden sm:inline" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
