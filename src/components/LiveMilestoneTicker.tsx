'use client';

import React, { useEffect, useState } from 'react';
import {
  Flame,
  Users,
  Repeat,
  CalendarDays,
  CalendarRange,
  Sun,
  MapPin,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import {
  computeDaysSinceKitchenLaunch,
  type StuvvyPublicMilestones,
} from '@/utils/publicStats';

interface LiveMilestoneTickerProps {
  /** Show rich 4-card traction grid alongside the slow left-to-right running strip (ideal for Partner & Franchise page) */
  showSummaryGrid?: boolean;
  className?: string;
}

export const LiveMilestoneTicker: React.FC<LiveMilestoneTickerProps> = ({
  showSummaryGrid = false,
  className = '',
}) => {
  const [stats, setStats] = useState<StuvvyPublicMilestones | null>(null);
  const [fallbackDays, setFallbackDays] = useState<number | null>(null);

  useEffect(() => {
    setFallbackDays(computeDaysSinceKitchenLaunch());
    let active = true;
    try {
      const cached = sessionStorage.getItem('stuvvy_public_milestones_v3');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed.totalMealsDelivered === 'number') {
          setStats(parsed);
        }
      }
    } catch {}

    fetch('/api/public-stats', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success || !data?.stats) return;
        setStats(data.stats);
        try {
          sessionStorage.setItem('stuvvy_public_milestones_v3', JSON.stringify(data.stats));
        } catch {}
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const daysCooking = stats?.daysCookingSinceLaunch ?? fallbackDays;

  const pillItems = stats
    ? [
        {
          icon: Flame,
          label: `${daysCooking ?? 46} Days Cooking Fresh`,
          sub: `Since ${stats.kitchenStartDisplay}`,
          tone: 'bg-[#FEF7E4] border-[#E6C26B]/70 text-[#6E470A]',
        },
        {
          icon: Utensils,
          label: `${stats.totalMealsDelivered.toLocaleString('en-IN')}+ Meals Delivered`,
          sub: 'Fresh Daily Handovers',
          tone: 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E]',
        },
        {
          icon: Users,
          label: `${stats.totalSubscriptionsBooked} Total Subscriptions`,
          sub: 'Verified Active & Past Plans',
          tone: 'bg-[#ECFDF5] border-[#96D4AE] text-[#144D2E]',
        },
        {
          icon: Users,
          label: `${stats.totalSubscribers} Unique Customers`,
          sub: `${stats.singleCycleCustomersCount} First-Cycle + ${stats.repeatCustomersCount} Repeat`,
          tone: 'bg-[#ECFDF5] border-[#96D4AE] text-[#144D2E]',
        },
        {
          icon: TrendingUp,
          label: `${stats.subscriptionsLast30Days} Plans in Last 30 Days`,
          sub: 'Active Kitchen Growth',
          tone: 'bg-[#FBF7EE] border-[#E4D9C5] text-[#1A3B2A]',
        },
        {
          icon: Repeat,
          label: `${stats.repeatCustomersCount} Repeated Customers`,
          sub: `+${stats.repeatBookingsCount} Repeat Orders (${stats.repeatRatePercent}%)`,
          tone: 'bg-[#FFF5EE] border-[#F0B48A] text-[#8C4112]',
        },
        {
          icon: CalendarRange,
          label: `${stats.monthlyPlansCount} Monthly Plans`,
          sub: 'Regular Home Patrons',
          tone: 'bg-[#FBF7EE] border-[#E4D9C5] text-[#1A3B2A]',
        },
        {
          icon: CalendarDays,
          label: `${stats.weeklyPlansCount} Weekly Plans`,
          sub: 'Flexible 7-Day Plans',
          tone: 'bg-[#FBF7EE] border-[#E4D9C5] text-[#1A3B2A]',
        },
        {
          icon: Sun,
          label: `${stats.dailyPlansCount} Daily Plans`,
          sub: 'Fresh Trial & Everyday Orders',
          tone: 'bg-[#FBF7EE] border-[#E4D9C5] text-[#1A3B2A]',
        },
        ...(stats.proteinBowlCount > 0
          ? [
              {
                icon: Flame,
                label: `${stats.proteinBowlCount} STUVVY PRO Plans`,
                sub: 'Gym & Athlete Protein Bowls',
                tone: 'bg-[#ECFDF5] border-[#96D4AE] text-[#144D2E]',
              },
            ]
          : []),
        {
          icon: MapPin,
          label: `${stats.activeServiceAreasCount} Coimbatore Zones Active`,
          sub: 'Expanding With Partners',
          tone: 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E]',
        },
      ]
    : [
        {
          icon: Flame,
          label: daysCooking ? `${daysCooking} Days Cooking Fresh` : 'Cooking Fresh Daily Since Launch',
          sub: 'Since 12 Nov 2026',
          tone: 'bg-[#FEF7E4] border-[#E6C26B]/70 text-[#6E470A]',
        },
        {
          icon: MapPin,
          label: 'Coimbatore Home Kitchen Live',
          sub: 'Breakfast, Lunch & Dinner',
          tone: 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E]',
        },
        {
          icon: CalendarRange,
          label: 'Daily, Weekly & Monthly Subscriptions',
          sub: 'Loading Live Subscriber Counts...',
          tone: 'bg-[#FBF7EE] border-[#E4D9C5] text-[#1A3B2A]',
        },
      ];

  const renderTrack = (keyPrefix: string) => (
    <div className="flex items-center gap-3 pr-3 shrink-0" aria-hidden={keyPrefix === 'dup'}>
      {pillItems.map((item, idx) => {
        const Icon = item.icon;
        return (
          <div
            key={`${keyPrefix}-${idx}`}
            className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-full border shadow-2xs whitespace-nowrap ${item.tone}`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span className="text-xs font-extrabold">{item.label}</span>
            <span className="text-[11px] font-semibold opacity-75">• {item.sub}</span>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className={`w-full space-y-4 ${className}`}>
      {/* SLOW LEFT-TO-RIGHT RUNNING SLIDE */}
      <div
        aria-label="Live Stuvvy subscriber and kitchen milestones"
        className="w-full overflow-hidden bg-white/95 border-y border-[#E4D9C5] py-2.5 relative select-none"
      >
        <div className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-16 bg-gradient-to-r from-[#FAF8F2] to-transparent z-10" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-16 bg-gradient-to-l from-[#FAF8F2] to-transparent z-10" />

        <div className="animate-marquee-ltr">
          {renderTrack('main')}
          {renderTrack('dup')}
        </div>
      </div>

      {/* OPTIONAL RICH PARTNER / FRANCHISE TRACTION SNAPSHOT */}
      {showSummaryGrid && stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-left">
          <div className="bg-white border border-[#E4D9C5] rounded-2xl p-4 shadow-2xs">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#8C5B12]">
              Kitchen Journey
            </div>
            <div className="text-2xl font-black text-[#0B261A] mt-1 tabular-nums">
              {stats.daysCookingSinceLaunch} Days
            </div>
            <div className="text-[11px] text-[#525B55] font-semibold mt-0.5">
              Cooking fresh daily since {stats.kitchenStartDisplay}
            </div>
          </div>

          <div className="bg-[#ECFDF5] border border-[#82CAA0] rounded-2xl p-4 shadow-2xs">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#144D2E]">
              Meals Delivered
            </div>
            <div className="text-2xl font-black text-[#144D2E] mt-1 tabular-nums">
              {stats.totalMealsDelivered.toLocaleString('en-IN')}+
            </div>
            <div className="text-[11px] text-[#1E4D31] font-semibold mt-0.5">
              Freshly prepared &amp; delivered
            </div>
          </div>

          <div className="bg-[#DCF2E3] border border-[#82CAA0] rounded-2xl p-4 shadow-2xs">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#144D2E]">
              Total Subscriptions
            </div>
            <div className="text-2xl font-black text-[#144D2E] mt-1 tabular-nums">
              {stats.totalSubscriptionsBooked} Plans
            </div>
            <div className="text-[11px] text-[#1E4D31] font-semibold mt-0.5">
              {stats.subscriptionsLast30Days} orders started in last 30 days
            </div>
          </div>

          <div className="bg-[#ECFDF5] border border-[#96D4AE] rounded-2xl p-4 shadow-2xs">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#144D2E]">
              Unique Customers
            </div>
            <div className="text-2xl font-black text-[#0B261A] mt-1 tabular-nums">
              {stats.totalSubscribers} Patrons
            </div>
            <div className="text-[11px] text-[#314E3D] font-semibold mt-0.5">
              {stats.singleCycleCustomersCount} first-cycle + {stats.repeatCustomersCount} repeat patrons
            </div>
          </div>

          <div className="bg-[#FFF8F2] border border-[#F0C8A8] rounded-2xl p-4 shadow-2xs">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#8C4112]">
              Repeated Customers
            </div>
            <div className="text-2xl font-black text-[#8C4112] mt-1 tabular-nums">
              {stats.repeatCustomersCount} Repeat ({stats.repeatRatePercent}%)
            </div>
            <div className="text-[11px] text-[#6E470A] font-semibold mt-0.5">
              +{stats.repeatBookingsCount} repeat renewals &amp; upgrades
            </div>
          </div>

          <div className="col-span-2 md:col-span-1 bg-white border border-[#E4D9C5] rounded-2xl p-4 shadow-2xs">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#8C5B12]">
              Plan Breakdown
            </div>
            <div className="text-base sm:text-lg font-black text-[#144D2E] mt-1 tabular-nums">
              {stats.monthlyPlansCount}M • {stats.weeklyPlansCount}W • {stats.dailyPlansCount}D
            </div>
            <div className="text-[11px] text-[#525B55] font-semibold mt-0.5">
              {stats.monthlyPlansCount} Monthly, {stats.weeklyPlansCount} Weekly, {stats.dailyPlansCount} Daily
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
