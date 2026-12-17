'use client';

import React, { useState, useMemo } from 'react';
import {
  Users,
  Utensils,
  Truck,
  PauseCircle,
  UserCheck,
  ArrowRight,
  Sparkles,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  Share2,
  BarChart3,
  Layers,
  Package,
} from 'lucide-react';
import { MOCK_MENU_ITEMS } from '../data/mockData';
import type { DeliveryLogItem } from '../app/api/admin/delivery-logs/route';
import type { SubscriptionCancellationRecord } from '../lib/cancellationStorage';
import {
  formatDisplayDate,
  formatTitleCase,
  parseDateFlexible,
  resolveMonthlyMealPricing,
} from '../utils/subscriptionUtils';

type PeriodPreset = '1M' | '3M' | '6M' | 'CUSTOM';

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
      requestedMeals?: string[];
      hasInsulatedLunchBox?: boolean;
      lunchBoxDeposit?: number;
    };
  }>;
  rawSubmissions?: Array<{
    name?: string;
    mobileNo?: string;
    plan?: string;
    paymentAmount?: string;
    paymentStatus?: string;
    orderStatus?: string;
    startDate?: string;
    purchaseDate?: string;
    requestedMeals?: string[];
    hasInsulatedLunchBox?: boolean;
    lunchBoxDeposit?: number;
    referralSource?: string;
    rawReferral?: string;
  }>;
  cancellationRecords?: Record<string, SubscriptionCancellationRecord>;
  getAssignedExecName: (name: string, mobile: string) => string | null;
  onNavigate: (
    screen: 'overview' | 'dispatches' | 'customer-plans' | 'meal-pauses' | 'delivery-management' | 'attendance'
  ) => void;
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parsePaymentNumber(raw?: string): number {
  if (!raw) return 0;
  const cleaned = String(raw).replace(/[^0-9.]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
}

function inferReferralChannel(raw?: string, normalized?: string): string {
  if (normalized && normalized.trim()) return normalized;
  const val = String(raw || '').toLowerCase();
  if (!val) return 'Direct / Other';
  if (val.includes('friend') || val.includes('word') || val.includes('refer') || val.includes('family') || val.includes('colleague')) {
    return 'Referred by Friends';
  }
  if (val.includes('insta') || val.includes('ig') || val.includes('reel')) return 'Instagram';
  if (val.includes('whatsapp') || val.includes('wa') || val.includes('status')) return 'WhatsApp';
  if (val.includes('google') || val.includes('search')) return 'Google / Search';
  return 'Direct / Other';
}

export const AdminOverviewDashboard: React.FC<AdminOverviewDashboardProps> = ({
  selectedDate,
  activePlansCount,
  activeLogs,
  totalPausedDays,
  executivesOnDuty,
  plansDirectory,
  rawSubmissions = [],
  cancellationRecords = {},
  getAssignedExecName,
  onNavigate,
}) => {
  const [previewMeal, setPreviewMeal] = useState<'breakfast' | 'lunch' | 'dinner'>('breakfast');
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('3M');

  const anchorDate = useMemo(() => {
    const parsed = parseDateFlexible(selectedDate);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }, [selectedDate]);

  const [customFrom, setCustomFrom] = useState<string>(() => {
    const d = new Date(anchorDate.getFullYear(), anchorDate.getMonth() - 2, 1);
    return toIsoDate(d);
  });
  const [customTo, setCustomTo] = useState<string>(() => {
    const d = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0);
    return toIsoDate(d);
  });

  // Compute start & end Date bounds for the selected period preset
  const periodRange = useMemo(() => {
    if (periodPreset === 'CUSTOM') {
      const fromD = customFrom ? new Date(`${customFrom}T00:00:00`) : new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
      const toD = customTo ? new Date(`${customTo}T23:59:59`) : new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0, 23, 59, 59);
      return fromD.getTime() <= toD.getTime() ? { start: fromD, end: toD } : { start: toD, end: fromD };
    }
    const monthsBack = periodPreset === '1M' ? 0 : periodPreset === '3M' ? 2 : 5;
    const start = new Date(anchorDate.getFullYear(), anchorDate.getMonth() - monthsBack, 1, 0, 0, 0, 0);
    const end = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0, 23, 59, 59, 999);
    return { start, end };
  }, [periodPreset, customFrom, customTo, anchorDate]);

  // Payment Calendar month state
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>(() => ({
    year: anchorDate.getFullYear(),
    month: anchorDate.getMonth(),
  }));
  const [selectedPaymentDay, setSelectedPaymentDay] = useState<string | null>(null);

  const delivered = activeLogs.filter((l) => l.status === 'delivered').length;
  const outForDelivery = activeLogs.filter((l) => l.status === 'out_for_delivery').length;
  const pending = activeLogs.filter((l) => l.status === 'pending').length;
  const paused = activeLogs.filter((l) => l.status === 'paused').length;
  const notReceived = activeLogs.filter((l) => l.status === 'not_received').length;
  const total = activeLogs.length;

  const deliveredPct = total > 0 ? Math.round((delivered / total) * 100) : 0;

  // Normalize payment & submission entries for Period Charts & Payment Calendar
  const normalizedPayments = useMemo(() => {
    const sourceList =
      rawSubmissions.length > 0
        ? rawSubmissions.map((s) => ({
            name: s.name || 'Customer',
            mobile: (s.mobileNo || '').replace(/\D/g, '').slice(-10),
            plan: s.plan || 'Monthly',
            amount: parsePaymentNumber(s.paymentAmount),
            paymentStatus: (s.paymentStatus || 'Paid').toLowerCase(),
            orderStatus: (s.orderStatus || 'Active').toLowerCase(),
            dateRaw: s.purchaseDate || s.startDate || selectedDate,
            requestedMeals: s.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
            hasBox: Boolean(s.hasInsulatedLunchBox),
            boxDeposit: s.lunchBoxDeposit,
            referral: inferReferralChannel(s.rawReferral, s.referralSource),
          }))
        : plansDirectory.map((p) => ({
            name: p.name,
            mobile: (p.mobile || '').replace(/\D/g, '').slice(-10),
            plan: p.currentPlan.name,
            amount: parsePaymentNumber(p.currentPlan.paymentAmount),
            paymentStatus: 'paid',
            orderStatus: (p.currentPlan.status || 'active').toLowerCase(),
            dateRaw: p.currentPlan.startDate || selectedDate,
            requestedMeals: p.currentPlan.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
            hasBox: Boolean(p.currentPlan.hasInsulatedLunchBox),
            boxDeposit: p.currentPlan.lunchBoxDeposit,
            referral: 'Direct / Other',
          }));

    return sourceList.map((entry) => {
      const parsedD = parseDateFlexible(entry.dateRaw);
      const validDate = Number.isNaN(parsedD.getTime()) ? anchorDate : parsedD;
      const iso = toIsoDate(validDate);
      const isMonthly = entry.plan.toLowerCase().includes('month') || entry.plan.toLowerCase().includes('3+1');
      const mealsCount = Math.max(1, Math.min(3, entry.requestedMeals?.length || 3));
      const pricing = isMonthly
        ? resolveMonthlyMealPricing({
            selectedMealsCount: mealsCount,
            paidAmountInput: entry.amount,
            hasInsulatedLunchBox: entry.hasBox,
            lunchBoxDeposit: entry.boxDeposit,
          })
        : {
            baseMonthlyPrice: entry.amount,
            subscriptionFee: Math.max(0, entry.amount - (entry.boxDeposit || 0)),
            depositAmount: entry.boxDeposit || (entry.hasBox ? 699 : 0),
          };
      return {
        ...entry,
        dateObj: validDate,
        isoDate: iso,
        monthKey: `${validDate.getFullYear()}-${String(validDate.getMonth() + 1).padStart(2, '0')}`,
        subscriptionFee: pricing.subscriptionFee,
        insulatedBoxFee: pricing.depositAmount,
        mealCount: mealsCount,
        isMonthly,
      };
    });
  }, [rawSubmissions, plansDirectory, selectedDate, anchorDate]);

  // Filter payment records to current Period Preset
  const periodPayments = useMemo(() => {
    return normalizedPayments.filter((p) => {
      const t = p.dateObj.getTime();
      return t >= periodRange.start.getTime() && t <= periodRange.end.getTime();
    });
  }, [normalizedPayments, periodRange]);

  const totalPeriodRevenue = useMemo(
    () => periodPayments.reduce((acc, p) => acc + (p.amount > 0 ? p.amount : 0), 0),
    [periodPayments]
  );

  // 1. Active vs Inactive Subscriber Plan Breakdown + Monthly Meal-Tier Breakdown (₹1,399 / ₹1,899 / ₹2,499)
  const planAnalytics = useMemo(() => {
    const buckets: Record<string, { label: string; active: number; inactive: number }> = {
      Monthly: { label: 'Monthly', active: 0, inactive: 0 },
      Weekly: { label: 'Weekly', active: 0, inactive: 0 },
      Daily: { label: 'Daily', active: 0, inactive: 0 },
      '3+1 Offer': { label: '3+1 Offer', active: 0, inactive: 0 },
    };

    const mealTiers = {
      tier1399: { label: '1 Meal (₹1,399)', count: 0, boxCount: 0 },
      tier1899: { label: '2 Meals (₹1,899)', count: 0, boxCount: 0 },
      tier2499: { label: '3 Meals (₹2,499)', count: 0, boxCount: 0 },
    };

    for (const sub of plansDirectory) {
      const planLow = (sub.currentPlan.name || '').toLowerCase();
      const bucketKey = planLow.includes('3+1')
        ? '3+1 Offer'
        : planLow.includes('week')
        ? 'Weekly'
        : planLow.includes('day') || planLow.includes('daily')
        ? 'Daily'
        : 'Monthly';

      const statusLow = (sub.currentPlan.status || '').toLowerCase();
      const cleanMob = (sub.mobile || '').replace(/\D/g, '').slice(-10);
      const cancelRec = cancellationRecords[cleanMob];
      const isInactive =
        statusLow.includes('cancel') ||
        statusLow.includes('closed') ||
        statusLow.includes('expir') ||
        cancelRec?.status === 'cancelled';

      if (isInactive) buckets[bucketKey].inactive += 1;
      else buckets[bucketKey].active += 1;

      if (bucketKey === 'Monthly' || bucketKey === '3+1 Offer') {
        const paidNum = parsePaymentNumber(sub.currentPlan.paymentAmount);
        const mealsCnt = Math.max(1, Math.min(3, sub.currentPlan.requestedMeals?.length || 3));
        const pricing = resolveMonthlyMealPricing({
          selectedMealsCount: mealsCnt,
          paidAmountInput: paidNum,
          hasInsulatedLunchBox: sub.currentPlan.hasInsulatedLunchBox,
          lunchBoxDeposit: sub.currentPlan.lunchBoxDeposit,
        });
        if (mealsCnt === 1) {
          mealTiers.tier1399.count += 1;
          if (pricing.depositAmount > 0) mealTiers.tier1399.boxCount += 1;
        } else if (mealsCnt === 2) {
          mealTiers.tier1899.count += 1;
          if (pricing.depositAmount > 0) mealTiers.tier1899.boxCount += 1;
        } else {
          mealTiers.tier2499.count += 1;
          if (pricing.depositAmount > 0) mealTiers.tier2499.boxCount += 1;
        }
      }
    }

    const bucketList = Object.values(buckets);
    const maxBucketTotal = Math.max(1, ...bucketList.map((b) => b.active + b.inactive));
    return { bucketList, maxBucketTotal, mealTiers };
  }, [plansDirectory, cancellationRecords]);

  // 2. Month-wise Payment Received Chart Data
  const monthlyPaymentSeries = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; subRevenue: number; boxDeposit: number; total: number; count: number }
    >();

    // Pre-populate months within range (up to 12 months so bars never crowd)
    const cursor = new Date(periodRange.start.getFullYear(), periodRange.start.getMonth(), 1);
    const limitMonth = new Date(periodRange.end.getFullYear(), periodRange.end.getMonth(), 1);
    let safety = 0;
    while (cursor.getTime() <= limitMonth.getTime() && safety < 12) {
      const mKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
      const label = cursor.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      map.set(mKey, { key: mKey, label, subRevenue: 0, boxDeposit: 0, total: 0, count: 0 });
      cursor.setMonth(cursor.getMonth() + 1);
      safety++;
    }

    for (const p of periodPayments) {
      if (p.amount <= 0) continue;
      if (!map.has(p.monthKey)) {
        const label = p.dateObj.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        map.set(p.monthKey, { key: p.monthKey, label, subRevenue: 0, boxDeposit: 0, total: 0, count: 0 });
      }
      const entry = map.get(p.monthKey)!;
      entry.subRevenue += p.subscriptionFee;
      entry.boxDeposit += p.insulatedBoxFee;
      entry.total += p.amount;
      entry.count += 1;
    }

    const list = Array.from(map.values());
    const maxVal = Math.max(1000, ...list.map((m) => m.total));
    return { list, maxVal };
  }, [periodPayments, periodRange]);

  // 3. Payment Calendar Data for calendarMonth
  const paymentCalendarData = useMemo(() => {
    const year = calendarMonth.year;
    const month = calendarMonth.month;
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startWeekday = (firstDay.getDay() + 6) % 7; // Mon=0 .. Sun=6

    const byDate = new Map<
      string,
      Array<(typeof normalizedPayments)[number]>
    >();

    for (const p of normalizedPayments) {
      if (p.amount <= 0) continue;
      if (p.dateObj.getFullYear() === year && p.dateObj.getMonth() === month) {
        const arr = byDate.get(p.isoDate) || [];
        arr.push(p);
        byDate.set(p.isoDate, arr);
      }
    }

    const cells: Array<{
      day: number | null;
      iso: string;
      payments: Array<(typeof normalizedPayments)[number]>;
      dayTotal: number;
    }> = [];

    for (let i = 0; i < startWeekday; i++) {
      cells.push({ day: null, iso: `empty-start-${i}`, payments: [], dayTotal: 0 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const list = byDate.get(iso) || [];
      const dayTotal = list.reduce((sum, x) => sum + x.amount, 0);
      cells.push({ day: d, iso, payments: list, dayTotal });
    }

    const monthTotal = Array.from(byDate.values())
      .flat()
      .reduce((acc, p) => acc + p.amount, 0);

    const monthTitle = firstDay.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    return { cells, byDate, monthTotal, monthTitle };
  }, [calendarMonth, normalizedPayments]);

  // 4. Referral Channels ("HOW DID YOU HEAR ABOUT STUVVY") Chart
  const referralStats = useMemo(() => {
    const counts = new Map<string, number>();
    const sourceRows = periodPayments.length > 0 ? periodPayments : normalizedPayments;
    for (const row of sourceRows) {
      const channel = row.referral || 'Direct / Other';
      counts.set(channel, (counts.get(channel) || 0) + 1);
    }

    const palette: Record<string, string> = {
      'Referred by Friends': '#183B2B',
      Instagram: '#C69A45',
      WhatsApp: '#1E8E3E',
      'Google / Search': '#2B6CB0',
      'Direct / Other': '#873F2B',
    };

    const list = Array.from(counts.entries())
      .map(([channel, count]) => ({
        channel,
        count,
        color: palette[channel] || '#777B70',
      }))
      .sort((a, b) => b.count - a.count);

    const totalRef = Math.max(1, list.reduce((acc, i) => acc + i.count, 0));
    const friendsCount = counts.get('Referred by Friends') || 0;
    const friendsPct = Math.round((friendsCount / totalRef) * 100);
    return { list, totalRef, friendsCount, friendsPct };
  }, [periodPayments, normalizedPayments]);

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
    const matched = MOCK_MENU_ITEMS.filter((item) => item.mealTimes.includes(previewMeal));
    return (matched.length > 0 ? matched : MOCK_MENU_ITEMS).slice(0, 3);
  }, [previewMeal]);

  const recentSubscribers = useMemo(() => plansDirectory.slice(0, 5), [plansDirectory]);
  const formattedHeaderDate = formatDisplayDate(parseDateFlexible(selectedDate));

  const selectedDayDetails = selectedPaymentDay ? paymentCalendarData.byDate.get(selectedPaymentDay) || [] : [];

  return (
    <div className="space-y-5 text-left">
      {/* 0. PERIOD RANGE CONTROL BAR (1M | 3M | 6M | CUSTOM) */}
      <div className="bg-white rounded-2xl border border-[#EAE6DF] px-4 sm:px-5 py-3.5 shadow-[0_2px_10px_rgba(19,78,38,0.03)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="w-8 h-8 rounded-xl bg-[#EAF7EE] text-[#183B2B] flex items-center justify-center shrink-0">
            <CalendarDays className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-black text-[#183B2B] uppercase tracking-wider">
              Analytics &amp; Collection Period
            </div>
            <div className="text-[11px] font-medium text-[#6B726C]">
              {formatDisplayDate(periodRange.start)} – {formatDisplayDate(periodRange.end)} •{' '}
              <span className="font-bold text-[#183B2B]">₹{totalPeriodRevenue.toLocaleString('en-IN')}</span> recorded
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {([
            { id: '1M', label: '1 Month' },
            { id: '3M', label: '3 Months' },
            { id: '6M', label: '6 Months' },
            { id: 'CUSTOM', label: 'Custom' },
          ] as Array<{ id: PeriodPreset; label: string }>).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriodPreset(opt.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                periodPreset === opt.id
                  ? 'bg-[#183B2B] text-white shadow-xs'
                  : 'bg-[#FAF8F4] text-[#525B55] border border-[#E2DDD2] hover:bg-[#EFECE6]'
              }`}
            >
              {opt.label}
            </button>
          ))}

          {periodPreset === 'CUSTOM' && (
            <div className="flex items-center gap-1.5 flex-wrap pl-1">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                aria-label="Custom range start date"
                className="min-h-[36px] px-2.5 py-1 rounded-xl border border-[#E2DDD2] bg-[#FAF8F4] text-xs font-semibold text-[#181A18]"
              />
              <span className="text-xs text-[#6B726C] font-bold">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                aria-label="Custom range end date"
                className="min-h-[36px] px-2.5 py-1 rounded-xl border border-[#E2DDD2] bg-[#FAF8F4] text-xs font-semibold text-[#181A18]"
              />
            </div>
          )}
        </div>
      </div>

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

      {/* 2. SUBSCRIBER PLAN BREAKDOWN (MONTHLY / WEEKLY / DAILY / 3+1 + MEAL TIERS) & REFERRAL CHANNELS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Plan Active vs Inactive + Meal-Tier Breakdown */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-[0_2px_10px_rgba(19,78,38,0.03)] space-y-5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-base font-black font-heading text-[#181A18] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#183B2B]" />
                <span>Active vs Inactive Subscribers by Plan</span>
              </h3>
              <p className="text-xs text-[#6B726C]">
                Monthly, Weekly, Daily &amp; 3+1 plan status plus Monthly meal-tier pricing breakdown
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 text-[#183B2B]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1E8E3E]" /> Active
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#6B726C]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D6D1C7]" /> Closed / Cancelled
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {planAnalytics.bucketList.map((b) => {
              const sum = b.active + b.inactive;
              const activeW = Math.round((b.active / planAnalytics.maxBucketTotal) * 100);
              const inactiveW = Math.round((b.inactive / planAnalytics.maxBucketTotal) * 100);
              return (
                <div key={b.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#181A18]">{b.label}</span>
                    <span className="font-mono text-[11px] font-bold text-[#525B55]">
                      <span className="text-[#134E26] font-black">{b.active} active</span> • {b.inactive} inactive ({sum})
                    </span>
                  </div>
                  <div className="w-full h-3 bg-[#F3F0EA] rounded-full overflow-hidden flex">
                    <div
                      className="h-full bg-[#1E8E3E] transition-all duration-500"
                      style={{ width: `${activeW}%` }}
                      title={`${b.active} Active`}
                    />
                    <div
                      className="h-full bg-[#D6D1C7] transition-all duration-500"
                      style={{ width: `${inactiveW}%` }}
                      title={`${b.inactive} Inactive`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Monthly Meal-Combination Pricing Breakdown */}
          <div className="pt-3 border-t border-[#EFECE4]">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#6B726C] mb-2.5 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-[#C69A45]" />
              <span>Monthly Meal-Tier Pricing Split (Base Fee + Optional Insulated Box Deposit)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { key: 't1', ...planAnalytics.mealTiers.tier1399, sub: 'B or L or D only' },
                { key: 't2', ...planAnalytics.mealTiers.tier1899, sub: 'Any 2 meals mix' },
                { key: 't3', ...planAnalytics.mealTiers.tier2499, sub: 'All 3 meals/day' },
              ].map((tier) => (
                <div key={tier.key} className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E2DDD2]">
                  <div className="text-xs font-black text-[#183B2B]">{tier.label}</div>
                  <div className="text-[10px] text-[#6B726C] font-semibold mt-0.5">{tier.sub}</div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-lg font-black font-heading text-[#181A18] tabular-nums">{tier.count}</span>
                    <span className="text-[10px] font-bold text-[#873F2B]">{tier.boxCount} w/ Box</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Referral Channels Chart ("HOW DID YOU HEAR ABOUT STUVVY") */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-[0_2px_10px_rgba(19,78,38,0.03)] flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-black font-heading text-[#181A18] flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#C69A45]" />
                <span>Subscriber Referrals &amp; Channels</span>
              </h3>
              <p className="text-xs text-[#6B726C]">
                From “How did you hear about Stuvvy” ({referralStats.totalRef} records)
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#EAF7EE] border border-[#C9E7D2] text-[10px] font-black text-[#183B2B] shrink-0">
              {referralStats.friendsPct}% Friends
            </span>
          </div>

          <div className="space-y-3">
            {referralStats.list.map((item) => {
              const pct = Math.round((item.count / referralStats.totalRef) * 100);
              return (
                <div key={item.channel} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#181A18] flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.channel}</span>
                    </span>
                    <span className="font-mono text-[11px] font-black text-[#183B2B]">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-[#F3F0EA] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(4, pct)}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3 rounded-xl bg-[#FAF8F4] border border-[#EAE6DF] text-[11px] text-[#525B55] flex items-center justify-between">
            <span>Word-of-mouth friend referrals:</span>
            <span className="font-black text-[#183B2B]">{referralStats.friendsCount} subscribers</span>
          </div>
        </div>
      </div>

      {/* 3. MONTH-WISE PAYMENT RECEIVED CHART + INTERACTIVE PAYMENT CALENDAR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Month-wise Payment Received Bar Chart */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-[0_2px_10px_rgba(19,78,38,0.03)] flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-base font-black font-heading text-[#181A18] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#183B2B]" />
                <span>Month-Wise Payment Received</span>
              </h3>
              <p className="text-xs text-[#6B726C]">
                Meal subscription revenue separated from refundable insulated box deposits
              </p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-bold">
              <span className="inline-flex items-center gap-1 text-[#183B2B]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#183B2B]" /> Plan Fee
              </span>
              <span className="inline-flex items-center gap-1 text-[#873F2B]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#C69A45]" /> Box Deposit
              </span>
            </div>
          </div>

          <div className="pt-2">
            <div className="flex items-end gap-2.5 sm:gap-4 h-48 border-b border-[#E2DDD2] pb-2 px-1 overflow-x-auto">
              {monthlyPaymentSeries.list.map((m) => {
                const subH = Math.round((m.subRevenue / monthlyPaymentSeries.maxVal) * 140);
                const boxH = Math.round((m.boxDeposit / monthlyPaymentSeries.maxVal) * 140);
                return (
                  <div
                    key={m.key}
                    className="flex-1 min-w-[48px] flex flex-col items-center justify-end gap-1 group"
                  >
                    <div className="text-[10px] font-mono font-black text-[#183B2B] whitespace-nowrap">
                      {m.total > 0 ? `₹${(m.total / 1000).toFixed(1)}k` : '₹0'}
                    </div>
                    <div
                      className="w-full max-w-[44px] flex flex-col justify-end rounded-t-lg overflow-hidden bg-[#F7F3E9] border border-[#E2DDD2]/60"
                      style={{ height: '142px' }}
                      title={`${m.label}: ₹${m.subRevenue.toLocaleString('en-IN')} plans + ₹${m.boxDeposit.toLocaleString('en-IN')} deposits (${m.count} payments)`}
                    >
                      {boxH > 0 && (
                        <div
                          className="w-full bg-[#C69A45] transition-all duration-500"
                          style={{ height: `${Math.max(4, boxH)}px` }}
                        />
                      )}
                      {subH > 0 && (
                        <div
                          className="w-full bg-[#183B2B] transition-all duration-500"
                          style={{ height: `${Math.max(4, subH)}px` }}
                        />
                      )}
                    </div>
                    <div className="text-[10px] font-bold text-[#525B55] whitespace-nowrap">
                      {m.label}
                    </div>
                    <div className="text-[9px] text-[#777B70] font-semibold">
                      {m.count} paid
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-center">
            <div className="p-2.5 rounded-xl bg-[#FAF8F4] border border-[#EAE6DF]">
              <div className="text-[10px] font-bold text-[#6B726C]">Plan Fees</div>
              <div className="text-sm font-black font-heading text-[#183B2B]">
                ₹{periodPayments.reduce((a, b) => a + b.subscriptionFee, 0).toLocaleString('en-IN')}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FAF8F4] border border-[#EAE6DF]">
              <div className="text-[10px] font-bold text-[#6B726C]">Box Deposits</div>
              <div className="text-sm font-black font-heading text-[#873F2B]">
                ₹{periodPayments.reduce((a, b) => a + b.insulatedBoxFee, 0).toLocaleString('en-IN')}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#EAF7EE] border border-[#C9E7D2]">
              <div className="text-[10px] font-bold text-[#1A5D30]">Total Collected</div>
              <div className="text-sm font-black font-heading text-[#102A18]">
                ₹{totalPeriodRevenue.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Interactive Monthly Payment Calendar */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-[0_2px_10px_rgba(19,78,38,0.03)] space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-base font-black font-heading text-[#181A18] flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-[#183B2B]" />
                <span>Payment Received Calendar</span>
              </h3>
              <p className="text-xs text-[#6B726C]">
                {paymentCalendarData.monthTitle}:{' '}
                <span className="font-black text-[#183B2B]">
                  ₹{paymentCalendarData.monthTotal.toLocaleString('en-IN')}
                </span>{' '}
                • Click any highlighted day
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous payment calendar month"
                onClick={() => {
                  setSelectedPaymentDay(null);
                  setCalendarMonth((prev) => {
                    const d = new Date(prev.year, prev.month - 1, 1);
                    return { year: d.getFullYear(), month: d.getMonth() };
                  });
                }}
                className="w-8 h-8 rounded-xl bg-[#FAF8F4] border border-[#E2DDD2] flex items-center justify-center hover:bg-[#EFECE6] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-black text-[#183B2B] min-w-[96px] text-center">
                {paymentCalendarData.monthTitle}
              </span>
              <button
                type="button"
                aria-label="Next payment calendar month"
                onClick={() => {
                  setSelectedPaymentDay(null);
                  setCalendarMonth((prev) => {
                    const d = new Date(prev.year, prev.month + 1, 1);
                    return { year: d.getFullYear(), month: d.getMonth() };
                  });
                }}
                className="w-8 h-8 rounded-xl bg-[#FAF8F4] border border-[#E2DDD2] flex items-center justify-center hover:bg-[#EFECE6] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-black text-[#6B726C] uppercase tracking-wider">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => (
              <div key={w} className="py-1">{w}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {paymentCalendarData.cells.map((cell) => {
              if (!cell.day) {
                return <div key={cell.iso} className="h-11 rounded-lg" />;
              }
              const hasPayments = cell.payments.length > 0;
              const isSelected = selectedPaymentDay === cell.iso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedPaymentDay(isSelected ? null : cell.iso)}
                  className={`h-11 rounded-xl border text-center flex flex-col items-center justify-center transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#183B2B] text-white border-[#183B2B] shadow-sm'
                      : hasPayments
                      ? 'bg-[#EAF7EE] border-[#C9E7D2] hover:border-[#183B2B] text-[#102A18]'
                      : 'bg-[#FAF8F4]/70 border-[#EAE6DF]/70 text-[#777B70]'
                  }`}
                >
                  <span className="text-[11px] font-black leading-none">{cell.day}</span>
                  {hasPayments && (
                    <span
                      className={`text-[9px] font-mono font-bold mt-0.5 leading-none ${
                        isSelected ? 'text-[#FDE68A]' : 'text-[#134E26]'
                      }`}
                    >
                      ₹{cell.dayTotal >= 1000 ? `${(cell.dayTotal / 1000).toFixed(1)}k` : cell.dayTotal}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {selectedPaymentDay && (
            <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#E2DDD2] space-y-2 max-h-40 overflow-y-auto">
              <div className="flex items-center justify-between text-xs font-black text-[#183B2B]">
                <span>Receipts on {formatDisplayDate(parseDateFlexible(selectedPaymentDay))}</span>
                <span>{selectedDayDetails.length} payment(s)</span>
              </div>
              {selectedDayDetails.length === 0 ? (
                <p className="text-[11px] text-[#6B726C]">No payment submissions recorded on this date.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedDayDetails.map((p, idx) => (
                    <div
                      key={`${p.mobile}-${idx}`}
                      className="flex items-center justify-between text-[11px] bg-white px-2.5 py-1.5 rounded-lg border border-[#EAE6DF]"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-bold text-[#181A18] truncate block">
                          {formatTitleCase(p.name)}
                        </span>
                        <span className="text-[10px] text-[#6B726C]">
                          {p.plan} ({p.mealCount} meals){p.insulatedBoxFee > 0 ? ` + Box ₹${p.insulatedBoxFee}` : ''}
                        </span>
                      </div>
                      <span className="font-mono font-black text-[#134E26] shrink-0">
                        ₹{p.amount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 4. ANALYTICS ROW: MEAL DEMAND BREAKDOWN + DELIVERY STATUS DONUT */}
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

      {/* 5. BOTTOM ROW: TODAY'S MEAL PREVIEW + RECENT SUBSCRIPTIONS */}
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
            <table className="w-full text-xs text-left table-fixed border-collapse">
              <thead className="bg-[#FAF8F4]">
                <tr className="border-b border-[#EAE6DF] text-[10px] uppercase tracking-wider text-[#6B726C]">
                  <th className="py-2.5 pl-3 pr-2 font-black w-[22%]">Customer</th>
                  <th className="py-2.5 px-2 font-black w-[18%]">Plan</th>
                  <th className="py-2.5 px-2 font-black w-[19%]">Start</th>
                  <th className="py-2.5 px-2 font-black w-[24%]">Executive</th>
                  <th className="py-2.5 pl-2 pr-3 font-black w-[17%] text-right">Status</th>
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
