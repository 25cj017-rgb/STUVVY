'use client';

import React, { useState, useMemo } from 'react';
import {
  Users,
  CheckCircle2,
  Utensils,
  Truck,
  PauseCircle,
  UserCheck,
  ArrowRight,
  Clock,
  Sparkles,
} from 'lucide-react';
import { MOCK_MENU_ITEMS } from '../data/mockData';
import type { DeliveryLogItem } from '../app/api/admin/delivery-logs/route';
import { formatDisplayDate, formatTitleCase, parseDateFlexible } from '../utils/subscriptionUtils';

interface AdminOverviewDashboardProps {
  selectedDate: string;
  activePlansCount: number;
  activeLogs: DeliveryLogItem[];
  totalPausedDays: number;
  executivesOnDuty: { presentToday: number; totalExecutives: number };
  plansDirectory: Array<{
    customerKey: string;
    name: string;
    mobile: string;
    currentPlan: {
      name: string;
      startDate: string;
      endDate: string;
      paymentAmount?: string;
      status: string;
    };
  }>;
  getAssignedExecName: (name: string, mobile: string) => string | null;
  onNavigate: (screen: 'overview' | 'dispatches' | 'customer-plans' | 'meal-pauses' | 'delivery-management' | 'attendance') => void;
}

export const AdminOverviewDashboard: React.FC<AdminOverviewDashboardProps> = ({
  selectedDate,
  activePlansCount,
  activeLogs,
  totalPausedDays,
  executivesOnDuty,
  plansDirectory,
  getAssignedExecName,
  onNavigate,
}) => {
  const [previewMeal, setPreviewMeal] = useState<'breakfast' | 'lunch' | 'dinner'>('breakfast');

  const delivered = activeLogs.filter((l) => l.status === 'delivered').length;
  const outForDelivery = activeLogs.filter((l) => l.status === 'out_for_delivery').length;
  const pending = activeLogs.filter((l) => l.status === 'pending').length;
  const paused = activeLogs.filter((l) => l.status === 'paused').length;
  const notReceived = activeLogs.filter((l) => l.status === 'not_received').length;
  const total = activeLogs.length;

  const deliveredPct = total > 0 ? Math.round((delivered / total) * 100) : 0;

  // Per-meal stats for live bar/curve chart
  const mealStats = useMemo(() => {
    const sessions: Array<'Breakfast' | 'Lunch' | 'Dinner'> = ['Breakfast', 'Lunch', 'Dinner'];
    return sessions.map((session) => {
      const items = activeLogs.filter((l) => l.mealSession === session);
      return {
        session,
        total: items.length,
        delivered: items.filter((l) => l.status === 'delivered').length,
        out: items.filter((l) => l.status === 'out_for_delivery').length,
        pending: items.filter((l) => l.status === 'pending').length,
        paused: items.filter((l) => l.status === 'paused').length,
      };
    });
  }, [activeLogs]);

  // SVG Donut math
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const deliveredArc = total > 0 ? (delivered / total) * circumference : 0;
  const outArc = total > 0 ? (outForDelivery / total) * circumference : 0;

  // Sample 3 menu items matching previewMeal
  const previewDishes = useMemo(() => {
    const matched = MOCK_MENU_ITEMS.filter((item) =>
      item.mealTimes.includes(previewMeal)
    );
    return (matched.length > 0 ? matched : MOCK_MENU_ITEMS).slice(0, 3);
  }, [previewMeal]);

  const recentSubscribers = useMemo(() => plansDirectory.slice(0, 5), [plansDirectory]);
  const formattedHeaderDate = formatDisplayDate(parseDateFlexible(selectedDate));

  return (
    <div className="space-y-5 text-left">
      {/* 1. FIVE PASTEL KPI SUMMARY TILES */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate('customer-plans')}
          className="p-4 rounded-2xl bg-[#EAF7EE] border border-[#D4EBD9] hover:border-[#1E8E3E]/40 transition-all text-left cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-white/90 text-[#1E8E3E] flex items-center justify-center shadow-2xs">
            <Users className="w-4 h-4" />
          </div>
          <div className="text-[11px] font-bold text-[#46634E] mt-3">Active Subscribers</div>
          <div className="text-2xl font-black font-heading text-[#134E26] mt-0.5 tabular-nums">
            {activePlansCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('dispatches')}
          className="p-4 rounded-2xl bg-[#FFF4E6] border border-[#FADCB9] hover:border-[#EA7317]/40 transition-all text-left cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-white/90 text-[#EA7317] flex items-center justify-center shadow-2xs">
            <Utensils className="w-4 h-4" />
          </div>
          <div className="text-[11px] font-bold text-[#7A5434] mt-3">Today&apos;s Meals</div>
          <div className="text-2xl font-black font-heading text-[#181A18] mt-0.5 tabular-nums">
            {total}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('dispatches')}
          className="p-4 rounded-2xl bg-[#EEF5FF] border border-[#D4E4FA] hover:border-blue-400 transition-all text-left cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-white/90 text-blue-700 flex items-center justify-center shadow-2xs">
            <Truck className="w-4 h-4" />
          </div>
          <div className="text-[11px] font-bold text-[#3D5578] mt-3">Pending Deliveries</div>
          <div className="text-2xl font-black font-heading text-[#181A18] mt-0.5 tabular-nums">
            {pending + outForDelivery}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('customer-plans')}
          className="p-4 rounded-2xl bg-[#F2EEFF] border border-[#E0D6FA] hover:border-purple-400 transition-all text-left cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-white/90 text-purple-700 flex items-center justify-center shadow-2xs">
            <PauseCircle className="w-4 h-4" />
          </div>
          <div className="text-[11px] font-bold text-[#5A497A] mt-3">Paused Meal Days</div>
          <div className="text-2xl font-black font-heading text-[#181A18] mt-0.5 tabular-nums">
            {totalPausedDays}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="p-4 rounded-2xl bg-[#EAF7EE] border border-[#D4EBD9] hover:border-[#1E8E3E]/40 transition-all text-left cursor-pointer col-span-2 sm:col-span-1"
        >
          <div className="w-9 h-9 rounded-xl bg-white/90 text-[#134E26] flex items-center justify-center shadow-2xs">
            <UserCheck className="w-4 h-4" />
          </div>
          <div className="text-[11px] font-bold text-[#46634E] mt-3">Executives On Duty</div>
          <div className="text-2xl font-black font-heading text-[#134E26] mt-0.5 tabular-nums">
            {executivesOnDuty.presentToday}/{executivesOnDuty.totalExecutives}
          </div>
        </button>
      </div>

      {/* 2. ANALYTICS ROW: MEAL DEMAND BREAKDOWN + DELIVERY STATUS DONUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Meal Session Breakdown */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-[0_2px_10px_rgba(19,78,38,0.03)] flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-base font-black font-heading text-[#181A18]">
                Daily Meal Dispatch Breakdown
              </h3>
              <p className="text-xs text-[#6B726C]">
                Live meal dispatch volume across Breakfast, Lunch, and Dinner ({formattedHeaderDate})
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dispatches')}
              className="text-xs font-bold text-[#134E26] hover:text-[#EA7317] flex items-center gap-1 cursor-pointer"
            >
              <span>Open Dispatches</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-4 pt-1">
            {mealStats.map((ms) => {
              const delPct = ms.total > 0 ? Math.round((ms.delivered / ms.total) * 100) : 0;
              const outPct = ms.total > 0 ? Math.round((ms.out / ms.total) * 100) : 0;
              return (
                <div key={ms.session} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-black text-[#181A18]">{ms.session}</span>
                    <div className="flex items-center gap-3 text-[11px] font-bold">
                      <span className="text-[#1E8E3E]">{ms.delivered} Delivered</span>
                      <span className="text-[#EA7317]">{ms.out} On the Way</span>
                      <span className="text-[#6B726C]">{ms.pending} Pending</span>
                      <span className="font-mono font-black text-[#181A18]">
                        ({ms.total} Total)
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-3 bg-[#F3F0EA] rounded-full overflow-hidden flex">
                    <div
                      className="h-full bg-[#1E8E3E] transition-all duration-500"
                      style={{ width: `${delPct}%` }}
                    />
                    <div
                      className="h-full bg-[#EA7317] transition-all duration-500"
                      style={{ width: `${outPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Delivery Status Donut */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-[0_2px_10px_rgba(19,78,38,0.03)] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black font-heading text-[#181A18]">
              Delivery Status Overview
            </h3>
            <span className="text-[11px] font-mono font-bold text-[#6B726C]">{formattedHeaderDate}</span>
          </div>

          <div className="flex items-center justify-around gap-4 py-1 flex-wrap sm:flex-nowrap">
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke="#EFECE6"
                  strokeWidth="14"
                />
                {outArc > 0 && (
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke="#EA7317"
                    strokeWidth="14"
                    strokeDasharray={`${outArc} ${circumference}`}
                    strokeDashoffset={-deliveredArc}
                    strokeLinecap="round"
                  />
                )}
                {deliveredArc > 0 && (
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke="#1E8E3E"
                    strokeWidth="14"
                    strokeDasharray={`${deliveredArc} ${circumference}`}
                    strokeLinecap="round"
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-black font-heading text-[#134E26] leading-none">
                  {deliveredPct}%
                </span>
                <span className="text-[10px] font-bold text-[#6B726C] mt-0.5">Delivered</span>
              </div>
            </div>

            <div className="space-y-2 text-xs flex-1 min-w-[140px]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#181A18] font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1E8E3E]" />
                  Delivered
                </span>
                <span className="font-mono font-black text-[#181A18]">{delivered}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#181A18] font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#EA7317]" />
                  On the Way
                </span>
                <span className="font-mono font-black text-[#181A18]">{outForDelivery}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#181A18] font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D6D1C7]" />
                  Pending
                </span>
                <span className="font-mono font-black text-[#181A18]">{pending}</span>
              </div>
              {(paused > 0 || notReceived > 0) && (
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-[#6B726C] font-semibold">
                    <span className="w-2.5 h-2.5 rounded-full bg-zinc-400" />
                    Paused / Issue
                  </span>
                  <span className="font-mono font-black text-[#6B726C]">
                    {paused + notReceived}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. BOTTOM ROW: TODAY'S MEAL PREVIEW + RECENT SUBSCRIPTIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Breakfast | Lunch | Dinner Menu Strip */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#EAE6DF] p-5 shadow-[0_2px_10px_rgba(19,78,38,0.03)] space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              {(['breakfast', 'lunch', 'dinner'] as const).map((meal) => (
                <button
                  key={meal}
                  type="button"
                  onClick={() => setPreviewMeal(meal)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black capitalize transition-all cursor-pointer ${
                    previewMeal === meal
                      ? 'bg-[#134E26] text-white'
                      : 'bg-[#FAF8F4] text-[#6B726C] hover:text-[#181A18] border border-[#EAE6DF]'
                  }`}
                >
                  {meal}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dispatches')}
              className="text-xs font-bold text-[#134E26] hover:text-[#EA7317] flex items-center gap-1 cursor-pointer"
            >
              <span>View Queue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {previewDishes.map((dish) => (
              <div
                key={dish.id}
                className="rounded-xl border border-[#EAE6DF] bg-[#FAF8F4]/70 overflow-hidden"
              >
                <div className="aspect-[4/3] bg-zinc-100 overflow-hidden">
                  <img
                    src={dish.image}
                    alt={dish.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-2.5 text-center">
                  <div className="text-xs font-black text-[#181A18] truncate">{dish.name}</div>
                  <div className="text-[10px] text-[#6B726C] font-semibold mt-0.5 capitalize">
                    {dish.categoryName}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Recent Subscriptions & Quick Executive Assignment */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#EAE6DF] p-5 shadow-[0_2px_10px_rgba(19,78,38,0.03)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#EA7317]" />
              <h3 className="text-base font-black font-heading text-[#181A18]">
                Active Subscriptions
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('customer-plans')}
              className="text-xs font-bold text-[#134E26] hover:text-[#EA7317] flex items-center gap-1 cursor-pointer"
            >
              <span>View All ({plansDirectory.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#EAE6DF]">
            <table className="w-full text-xs text-left table-fixed min-w-[560px] border-collapse">
              <thead className="bg-[#FAF8F4]">
                <tr className="border-b border-[#EAE6DF] text-[10px] uppercase tracking-wider text-[#6B726C]">
                  <th className="py-2.5 pl-3 pr-2 font-black w-[26%]">Customer</th>
                  <th className="py-2.5 px-2 font-black w-[17%]">Plan</th>
                  <th className="py-2.5 px-2 font-black w-[19%]">Start</th>
                  <th className="py-2.5 px-2 font-black w-[23%]">Executive</th>
                  <th className="py-2.5 pl-2 pr-3 font-black w-[15%] text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F0EA]">
                {recentSubscribers.map((sub) => {
                  const execName = getAssignedExecName(sub.name, sub.mobile);
                  const statusStr = String(sub.currentPlan.status || 'Active');
                  const statusLower = statusStr.toLowerCase();
                  const statusTone = statusLower.includes('cancel')
                    ? 'bg-[#FEF2F2] text-[#C62828] border border-[#FECACA]'
                    : statusLower.includes('closed') || statusLower.includes('expir')
                    ? 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                    : statusLower.includes('pause')
                    ? 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]'
                    : 'bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2]';
                  const startFormatted = formatDisplayDate(parseDateFlexible(sub.currentPlan.startDate));
                  return (
                    <tr
                      key={sub.customerKey}
                      onClick={() => onNavigate('customer-plans')}
                      className="hover:bg-[#FAF8F4] cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 pl-3 pr-2 font-bold text-[#181A18] truncate">
                        {formatTitleCase(sub.name)}
                      </td>
                      <td className="py-2.5 px-2 font-semibold text-[#525B55] truncate">
                        {sub.currentPlan.name}
                      </td>
                      <td className="py-2.5 px-2 text-[11px] font-semibold text-[#525B55] whitespace-nowrap">
                        {startFormatted}
                      </td>
                      <td className="py-2.5 px-2">
                        {execName ? (
                          <span className="inline-block max-w-full truncate text-[10px] font-bold bg-[#EEF5FF] text-blue-900 px-2 py-0.5 rounded-full whitespace-nowrap">
                            {formatTitleCase(execName)}
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-amber-700 whitespace-nowrap">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pl-2 pr-3 text-right">
                        <span className={`inline-block text-[10px] font-black px-2 py-0.5 rounded-full whitespace-nowrap ${statusTone}`}>
                          {statusStr}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
