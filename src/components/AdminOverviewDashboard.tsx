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
  Clock,
  X,
  ChefHat,
  Sun,
  Bell,
  AlertTriangle,
} from 'lucide-react';
import { MOCK_MENU_ITEMS } from '../data/mockData';
import type { DeliveryLogItem } from '../app/api/admin/delivery-logs/route';
import type { SubscriptionCancellationRecord } from '../lib/cancellationStorage';
import type { CustomerPauseState } from '../lib/pauseStorage';
import { evaluateSubscriptionExpiryWindow } from '../utils/expiryUtils';
import {
  getScheduledMealsForDate,
  isMealPausedOnDate,
  isSundayDate,
} from '../utils/mealScheduleUtils';
import {
  calculateServiceEndDate,
  formatDisplayDate,
  formatTitleCase,
  getPlanDurationDays,
  getPlanPauseLimit,
  isProteinBowlPlanName,
  parseDateFlexible,
  resolveMonthlyMealPricing,
  resolveProteinBowlPricing,
} from '../utils/subscriptionUtils';
import {
  derivePaymentStateFromRaw,
  evaluateOperationalEligibility,
  RegistrationStatusOverride,
} from '../utils/operationalEligibility';
import { makeCustomerKey, areCustomerNamesMatching } from '../utils/customerMatching';

type PeriodPreset = '1M' | '3M' | '6M' | 'CUSTOM';
type CollectionGranularity = 'monthly' | 'weekly' | 'daily';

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
    durationDays?: number;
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
    subscriberType?: string;
    previousPlan?: string;
    referralSource?: string;
    rawReferral?: string;
  }>;
  cancellationRecords?: Record<string, SubscriptionCancellationRecord>;
  customerPauseStates?: Record<string, CustomerPauseState>;
  registrationOverrides?: Record<string, RegistrationStatusOverride>;
  getAssignedExecName: (name: string, mobile: string) => string | null;
  onNavigate: (
    screen:
      | 'overview'
      | 'dispatches'
      | 'customer-plans'
      | 'meal-pauses'
      | 'delivery-management'
      | 'attendance'
      | 'pending-registrations'
      | 'notifications'
  ) => void;
  onOpenTomorrowDispatches?: (
    tomorrowIso: string,
    mealFilter?: 'All' | 'Breakfast' | 'Lunch' | 'Dinner'
  ) => void;
  onOpenSubscriberDetails?: (item: any) => void;
  onShowToast?: (msg: string) => void;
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
  if (
    val.includes('friend') ||
    val.includes('word') ||
    val.includes('refer') ||
    val.includes('family') ||
    val.includes('colleague')
  ) {
    return 'Referred by Friends';
  }
  if (val.includes('insta') || val.includes('ig') || val.includes('reel')) return 'Instagram';
  if (val.includes('whatsapp') || val.includes('wa') || val.includes('status')) return 'WhatsApp';
  if (val.includes('google') || val.includes('search')) return 'Google / Search';
  return 'Direct / Other';
}

function formatCompactRupee(val: number): string {
  if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(1)}k`;
  return `₹${val}`;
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
  customerPauseStates = {},
  registrationOverrides = {},
  getAssignedExecName,
  onNavigate,
  onOpenTomorrowDispatches,
  onOpenSubscriberDetails,
  onShowToast,
}) => {
  const [previewMeal, setPreviewMeal] = useState<'breakfast' | 'lunch' | 'dinner'>('breakfast');
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('3M');
  const [collectionGranularity, setCollectionGranularity] = useState<CollectionGranularity>('monthly');
  const [selectedPlanDrill, setSelectedPlanDrill] = useState<string | null>(null);
  const [selectedTierDrill, setSelectedTierDrill] = useState<'tier1399' | 'tier1899' | 'tier2499' | null>(null);
  const [showTomorrowRoster, setShowTomorrowRoster] = useState<boolean>(false);
  const [expiryFilter, setExpiryFilter] = useState<'all' | 'urgent2d' | 'today'>('all');
  const [sendingExpiryReminders, setSendingExpiryReminders] = useState<boolean>(false);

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
      const fromD = customFrom
        ? new Date(`${customFrom}T00:00:00`)
        : new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
      const toD = customTo
        ? new Date(`${customTo}T23:59:59`)
        : new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0, 23, 59, 59);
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

  const sumMealQty = (items: DeliveryLogItem[]) =>
    items.reduce((acc, l) => acc + Math.max(1, Number(l.mealQuantity) || 1), 0);

  const delivered = sumMealQty(activeLogs.filter((l) => l.status === 'delivered'));
  const outForDelivery = sumMealQty(activeLogs.filter((l) => l.status === 'out_for_delivery'));
  const pending = sumMealQty(activeLogs.filter((l) => l.status === 'pending'));
  const paused = sumMealQty(activeLogs.filter((l) => l.status === 'paused'));
  const notReceived = sumMealQty(activeLogs.filter((l) => l.status === 'not_received'));
  const total = sumMealQty(activeLogs);
  const manualMealCount = sumMealQty(activeLogs.filter((l) => l.isManualEntry));

  const deliveredPct = total > 0 ? Math.round((delivered / total) * 100) : 0;

  // Normalize payment & submission entries for Period Charts & Payment Calendar
  // Captures Google Sheet direct fills, copy-pasted renewals (fixing stale copied timestamps), and Admin-verified registration overrides!
  const normalizedPayments = useMemo(() => {
    const ovEntries = Object.values(registrationOverrides || {}) as Array<any>;
    const rawEntries =
      rawSubmissions.length > 0
        ? rawSubmissions
            .filter(
              (s) =>
                !(
                  (s as any).transferredFromName &&
                  String(s.orderStatus || '').toLowerCase().includes('active (transferred)')
                )
            )
            .map((s) => {
              const cleanMob = (s.mobileNo || '').replace(/\D/g, '').slice(-10);
              const amtNum = parsePaymentNumber(s.paymentAmount);
              const matchedOv = ovEntries.find(
                (ov) =>
                  ov &&
                  ov.customerMobile === cleanMob &&
                  (!ov.customerName || areCustomerNamesMatching(ov.customerName, s.name))
              );

              // Detect stale copy-pasted Timestamp on direct/copied renewal rows:
              // If purchaseDate is >21 days older than startDate on a renewal row, use verifiedAt/startDate instead of old copied Timestamp.
              let resolvedDateRaw = (s.purchaseDate || '').trim();
              const startRaw = (s.startDate || '').trim();
              if (resolvedDateRaw && startRaw) {
                const pDt = parseDateFlexible(resolvedDateRaw);
                const sDt = parseDateFlexible(startRaw);
                const diffDays = (sDt.getTime() - pDt.getTime()) / (24 * 60 * 60 * 1000);
                const subLow = String(s.subscriberType || '').toLowerCase();
                if (
                  diffDays > 21 &&
                  (subLow.includes('renew') || subLow.includes('reactivat') || Boolean(s.previousPlan))
                ) {
                  resolvedDateRaw = matchedOv?.verifiedAt?.slice(0, 10) || matchedOv?.purchaseDate || startRaw;
                }
              }
              if (!resolvedDateRaw) {
                resolvedDateRaw =
                  matchedOv?.verifiedAt?.slice(0, 10) ||
                  matchedOv?.purchaseDate ||
                  startRaw ||
                  selectedDate;
              }

              return {
                name: s.name || 'Customer',
                mobile: cleanMob,
                plan: s.plan || 'Monthly',
                amount: amtNum,
                paymentStatus: s.paymentStatus || (matchedOv?.paymentState === 'payment_verified' ? 'PAID' : 'Paid'),
                orderStatus: (s.orderStatus || 'Active').toLowerCase(),
                dateRaw: resolvedDateRaw,
                startDateRaw: startRaw,
                requestedMeals: s.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
                hasBox: Boolean(s.hasInsulatedLunchBox),
                boxDeposit: s.lunchBoxDeposit,
                referral: inferReferralChannel(s.rawReferral, s.referralSource),
              };
            })
        : plansDirectory.map((p) => ({
            name: p.name,
            mobile: (p.mobile || '').replace(/\D/g, '').slice(-10),
            plan: p.currentPlan.name,
            amount: parsePaymentNumber(p.currentPlan.paymentAmount),
            paymentStatus: 'paid',
            orderStatus: (p.currentPlan.status || 'active').toLowerCase(),
            dateRaw: p.currentPlan.startDate || selectedDate,
            startDateRaw: p.currentPlan.startDate || '',
            requestedMeals: p.currentPlan.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
            hasBox: Boolean(p.currentPlan.hasInsulatedLunchBox),
            boxDeposit: p.currentPlan.lunchBoxDeposit,
            referral: 'Direct / Other',
          }));

    // Include Admin-verified / direct checkout payments stored in registrationOverrides if not yet in Sheet rows
    const mergedSource = [...rawEntries];
    for (const ov of ovEntries) {
      if (!ov || ov.paymentState !== 'payment_verified') continue;
      const ovMob = String(ov.customerMobile || '').replace(/\D/g, '').slice(-10);
      const ovAmt = parsePaymentNumber(ov.paymentAmount);
      if (!ovMob || ovAmt <= 0) continue;

      const ovDateRaw = ov.verifiedAt?.slice(0, 10) || ov.purchaseDate || ov.startDate || selectedDate;
      const ovDateIso = toIsoDate(parseDateFlexible(ovDateRaw));
      const alreadyInRaw = mergedSource.some((r) => {
        if (r.mobile !== ovMob || !areCustomerNamesMatching(r.name, ov.customerName)) return false;
        const rIso = toIsoDate(parseDateFlexible(r.dateRaw));
        const rStartIso = r.startDateRaw ? toIsoDate(parseDateFlexible(r.startDateRaw)) : rIso;
        const ovStartIso = ov.startDate ? toIsoDate(parseDateFlexible(ov.startDate)) : ovDateIso;
        return rIso === ovDateIso || rStartIso === ovStartIso || Math.abs(r.amount - ovAmt) <= 2;
      });
      if (alreadyInRaw) continue;

      mergedSource.push({
        name: ov.customerName || 'Customer',
        mobile: ovMob,
        plan: ov.planName || 'Monthly',
        amount: ovAmt,
        paymentStatus: 'PAID',
        orderStatus: ov.subscriptionState === 'cancelled' ? 'cancelled' : 'active',
        dateRaw: ovDateRaw,
        startDateRaw: ov.startDate || '',
        requestedMeals: ov.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
        hasBox: Boolean(ov.hasInsulatedLunchBox),
        boxDeposit: ov.lunchBoxDeposit,
        referral: 'Direct / Other',
      });
    }

    const sourceList = mergedSource;

    return sourceList.map((entry) => {
      const parsedD = parseDateFlexible(entry.dateRaw);
      const validDate = Number.isNaN(parsedD.getTime()) ? anchorDate : parsedD;
      const iso = toIsoDate(validDate);
      const isProteinBowl = isProteinBowlPlanName(entry.plan);
      const isMonthly = !isProteinBowl && (entry.plan.toLowerCase().includes('month') || entry.plan.toLowerCase().includes('3+1'));
      const mealsCount = Math.max(1, Math.min(3, entry.requestedMeals?.length || 3));
      const payState = derivePaymentStateFromRaw(entry.paymentStatus, entry.amount, entry.orderStatus);
      const confirmedPaidAmount = payState === 'payment_verified' ? entry.amount : 0;

      let subscriptionFee = 0;
      let insulatedBoxFee = 0;

      if (confirmedPaidAmount > 0) {
        if (isProteinBowl) {
          const pricing = resolveProteinBowlPricing({
            paidAmountInput: confirmedPaidAmount,
            hasInsulatedLunchBox: entry.hasBox,
            lunchBoxDeposit: entry.boxDeposit,
          });
          insulatedBoxFee = Math.min(confirmedPaidAmount, Math.max(0, pricing.depositAmount));
          subscriptionFee = Math.max(0, confirmedPaidAmount - insulatedBoxFee);
        } else if (isMonthly) {
          const pricing = resolveMonthlyMealPricing({
            selectedMealsCount: mealsCount,
            paidAmountInput: confirmedPaidAmount,
            hasInsulatedLunchBox: entry.hasBox,
            lunchBoxDeposit: entry.boxDeposit,
          });
          insulatedBoxFee = Math.min(confirmedPaidAmount, Math.max(0, pricing.depositAmount));
          subscriptionFee = Math.max(0, confirmedPaidAmount - insulatedBoxFee);
        } else {
          const rawBox = entry.boxDeposit && entry.boxDeposit > 0 ? Math.round(entry.boxDeposit) : entry.hasBox ? 699 : 0;
          insulatedBoxFee = confirmedPaidAmount >= rawBox ? rawBox : 0;
          subscriptionFee = Math.max(0, confirmedPaidAmount - insulatedBoxFee);
        }
      }

      return {
        ...entry,
        amount: confirmedPaidAmount,
        dateObj: validDate,
        isoDate: iso,
        monthKey: `${validDate.getFullYear()}-${String(validDate.getMonth() + 1).padStart(2, '0')}`,
        subscriptionFee,
        insulatedBoxFee,
        mealCount: mealsCount,
        isMonthly,
      };
    });
  }, [rawSubmissions, plansDirectory, selectedDate, anchorDate, registrationOverrides]);

  // Filter payment records to current Period Preset
  const periodPayments = useMemo(() => {
    return normalizedPayments.filter((p) => {
      const t = p.dateObj.getTime();
      return t >= periodRange.start.getTime() && t <= periodRange.end.getTime();
    });
  }, [normalizedPayments, periodRange]);

  const paidPeriodRecords = useMemo(
    () => periodPayments.filter((p) => p.amount > 0),
    [periodPayments]
  );

  const totalPlanFees = useMemo(
    () => paidPeriodRecords.reduce((acc, p) => acc + p.subscriptionFee, 0),
    [paidPeriodRecords]
  );
  const totalBoxDeposits = useMemo(
    () => paidPeriodRecords.reduce((acc, p) => acc + p.insulatedBoxFee, 0),
    [paidPeriodRecords]
  );
  const totalPeriodRevenue = totalPlanFees + totalBoxDeposits;

  // Recurring (Repeat / Renewed) vs First-Time Subscribers computed from live paid submissions
  const retentionStats = useMemo(() => {
    const orderCountByMobile = new Map<string, number>();
    for (const r of rawSubmissions) {
      const st = String(r.paymentStatus || '').toUpperCase();
      const paid = Number(String(r.paymentAmount || '0').replace(/[^\d.]/g, '')) > 0 || st.includes('PAID');
      if (!paid) continue;
      const mob = String(r.mobileNo || '').replace(/\D/g, '').slice(-10);
      if (!mob) continue;
      orderCountByMobile.set(mob, (orderCountByMobile.get(mob) || 0) + 1);
    }

    const seenInPeriod = new Set<string>();
    let recurringCount = 0;
    let firstTimeCount = 0;
    let recurringRevenue = 0;
    let firstTimeRevenue = 0;

    for (const p of paidPeriodRecords) {
      const mob = String(p.mobile || '').replace(/\D/g, '').slice(-10);
      const isRepeat = mob ? (orderCountByMobile.get(mob) || 0) >= 2 : false;
      if (isRepeat) {
        recurringRevenue += p.amount;
        if (!seenInPeriod.has(mob)) {
          seenInPeriod.add(mob);
          recurringCount++;
        }
      } else {
        firstTimeRevenue += p.amount;
        if (!mob || !seenInPeriod.has(mob)) {
          if (mob) seenInPeriod.add(mob);
          firstTimeCount++;
        }
      }
    }

    const totalUnique = recurringCount + firstTimeCount;
    const recurringPct = totalUnique > 0 ? Math.round((recurringCount / totalUnique) * 100) : 0;
    const avgOrderValue = paidPeriodRecords.length > 0 ? Math.round(totalPeriodRevenue / paidPeriodRecords.length) : 0;

    return {
      recurringCount,
      firstTimeCount,
      totalUnique,
      recurringPct,
      newPct: totalUnique > 0 ? 100 - recurringPct : 0,
      recurringRevenue,
      firstTimeRevenue,
      avgOrderValue,
    };
  }, [rawSubmissions, paidPeriodRecords, totalPeriodRevenue]);

  // 1. Active vs Inactive Subscriber Plan Breakdown + Monthly Meal-Tier Breakdown + Drilldown Records
  const planAnalytics = useMemo(() => {
    const buckets: Record<string, { label: string; active: number; inactive: number }> = {
      Monthly: { label: 'Monthly', active: 0, inactive: 0 },
      'Protein Bowl': { label: 'Stuvvy Pro', active: 0, inactive: 0 },
      Weekly: { label: 'Weekly', active: 0, inactive: 0 },
      Daily: { label: 'Daily', active: 0, inactive: 0 },
      '3+1 Offer': { label: '3+1 Offer', active: 0, inactive: 0 },
    };

    const mealTiers = {
      tier1399: { key: 'tier1399' as const, label: '1 Meal (₹1,399)', count: 0, boxCount: 0 },
      tier1899: { key: 'tier1899' as const, label: '2 Meals (₹1,899)', count: 0, boxCount: 0 },
      tier2499: { key: 'tier2499' as const, label: '3 Meals (₹2,499)', count: 0, boxCount: 0 },
    };

    const enrichedSubscribers = plansDirectory.map((sub) => {
      const planLow = (sub.currentPlan.name || '').toLowerCase();
      const bucketKey = planLow.includes('3+1')
        ? '3+1 Offer'
        : isProteinBowlPlanName(planLow)
        ? 'Protein Bowl'
        : planLow.includes('week')
        ? 'Weekly'
        : planLow.includes('day') || planLow.includes('daily')
        ? 'Daily'
        : 'Monthly';

      const statusLow = (sub.currentPlan.status || '').toLowerCase();
      const cleanMob = (sub.mobile || '').replace(/\D/g, '').slice(-10);
      const cKey = makeCustomerKey(sub.name, cleanMob);
      const cancelRec =
        cancellationRecords[cKey] ||
        cancellationRecords[sub.customerKey] ||
        Object.values(cancellationRecords).find(
          (r) =>
            r.customerMobile === cleanMob &&
            areCustomerNamesMatching(r.customerName, sub.name)
        );
      const isInactive =
        statusLow.includes('cancel') ||
        statusLow.includes('closed') ||
        statusLow.includes('expir') ||
        statusLow.includes('pending') ||
        statusLow.includes('upcoming') ||
        cancelRec?.status === 'cancelled';

      if (isInactive) buckets[bucketKey].inactive += 1;
      else buckets[bucketKey].active += 1;

      const paidNum = parsePaymentNumber(sub.currentPlan.paymentAmount);
      const mealsCnt = Math.max(1, Math.min(3, sub.currentPlan.requestedMeals?.length || 3));
      const isMonthlyTierEligible = bucketKey === 'Monthly' || bucketKey === '3+1 Offer';
      let tierKey: 'tier1399' | 'tier1899' | 'tier2499' | null = null;
      let depositAmt = 0;

      if (isMonthlyTierEligible) {
        const pricing = resolveMonthlyMealPricing({
          selectedMealsCount: mealsCnt,
          paidAmountInput: paidNum,
          hasInsulatedLunchBox: sub.currentPlan.hasInsulatedLunchBox,
          lunchBoxDeposit: sub.currentPlan.lunchBoxDeposit,
        });
        depositAmt = paidNum >= pricing.depositAmount ? pricing.depositAmount : 0;
        if (mealsCnt === 1) {
          tierKey = 'tier1399';
          mealTiers.tier1399.count += 1;
          if (depositAmt > 0) mealTiers.tier1399.boxCount += 1;
        } else if (mealsCnt === 2) {
          tierKey = 'tier1899';
          mealTiers.tier1899.count += 1;
          if (depositAmt > 0) mealTiers.tier1899.boxCount += 1;
        } else {
          tierKey = 'tier2499';
          mealTiers.tier2499.count += 1;
          if (depositAmt > 0) mealTiers.tier2499.boxCount += 1;
        }
      }

      return {
        ...sub,
        bucketKey,
        isInactive,
        tierKey,
        paidNum,
        depositAmt,
        mealsList: sub.currentPlan.requestedMeals || ['Breakfast', 'Lunch', 'Dinner'],
      };
    });

    const bucketList = Object.values(buckets);
    const maxBucketTotal = Math.max(1, ...bucketList.map((b) => b.active + b.inactive));
    const totalSubscribers = Math.max(1, plansDirectory.length);
    const activeTotal = bucketList.reduce((acc, b) => acc + b.active, 0);
    const activePct = Math.round((activeTotal / totalSubscribers) * 100);

    return { bucketList, maxBucketTotal, mealTiers, enrichedSubscribers, activePct };
  }, [plansDirectory, cancellationRecords]);

  // Filtered drill-down rows for selected plan or meal tier
  const drilldownRows = useMemo(() => {
    if (selectedTierDrill) {
      return planAnalytics.enrichedSubscribers.filter((s) => s.tierKey === selectedTierDrill);
    }
    if (selectedPlanDrill) {
      return planAnalytics.enrichedSubscribers.filter((s) => s.bucketKey === selectedPlanDrill);
    }
    return [];
  }, [planAnalytics.enrichedSubscribers, selectedPlanDrill, selectedTierDrill]);

  // 2. Payment Received Chart Series (supports Monthly | Weekly | Daily grouping!)
  const paymentSeries = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        label: string;
        subRevenue: number;
        boxDeposit: number;
        total: number;
        count: number;
        yearNum?: number;
        monthIdx?: number;
      }
    >();

    if (collectionGranularity === 'monthly') {
      const cursor = new Date(periodRange.start.getFullYear(), periodRange.start.getMonth(), 1);
      const limitMonth = new Date(periodRange.end.getFullYear(), periodRange.end.getMonth(), 1);
      let safety = 0;
      while (cursor.getTime() <= limitMonth.getTime() && safety < 12) {
        const mKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
        const label = cursor.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        map.set(mKey, {
          key: mKey,
          label,
          subRevenue: 0,
          boxDeposit: 0,
          total: 0,
          count: 0,
          yearNum: cursor.getFullYear(),
          monthIdx: cursor.getMonth(),
        });
        cursor.setMonth(cursor.getMonth() + 1);
        safety++;
      }

      for (const p of paidPeriodRecords) {
        if (!map.has(p.monthKey)) {
          const label = p.dateObj.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
          map.set(p.monthKey, {
            key: p.monthKey,
            label,
            subRevenue: 0,
            boxDeposit: 0,
            total: 0,
            count: 0,
            yearNum: p.dateObj.getFullYear(),
            monthIdx: p.dateObj.getMonth(),
          });
        }
        const entry = map.get(p.monthKey)!;
        entry.subRevenue += p.subscriptionFee;
        entry.boxDeposit += p.insulatedBoxFee;
        entry.total += p.amount;
        entry.count += 1;
      }
    } else if (collectionGranularity === 'weekly') {
      const sorted = [...paidPeriodRecords].sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());
      for (const p of sorted) {
        const day = p.dateObj.getDate();
        const wkNum = Math.ceil(day / 7);
        const wKey = `${p.monthKey}-W${wkNum}`;
        const label = `W${wkNum} ${p.dateObj.toLocaleDateString('en-IN', { month: 'short' })}`;
        if (!map.has(wKey)) {
          map.set(wKey, {
            key: wKey,
            label,
            subRevenue: 0,
            boxDeposit: 0,
            total: 0,
            count: 0,
            yearNum: p.dateObj.getFullYear(),
            monthIdx: p.dateObj.getMonth(),
          });
        }
        const entry = map.get(wKey)!;
        entry.subRevenue += p.subscriptionFee;
        entry.boxDeposit += p.insulatedBoxFee;
        entry.total += p.amount;
        entry.count += 1;
      }
    } else {
      const sorted = [...paidPeriodRecords].sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());
      for (const p of sorted) {
        const label = p.dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        if (!map.has(p.isoDate)) {
          map.set(p.isoDate, {
            key: p.isoDate,
            label,
            subRevenue: 0,
            boxDeposit: 0,
            total: 0,
            count: 0,
            yearNum: p.dateObj.getFullYear(),
            monthIdx: p.dateObj.getMonth(),
          });
        }
        const entry = map.get(p.isoDate)!;
        entry.subRevenue += p.subscriptionFee;
        entry.boxDeposit += p.insulatedBoxFee;
        entry.total += p.amount;
        entry.count += 1;
      }
    }

    const list = Array.from(map.values()).slice(-12);
    const rawMax = Math.max(1000, ...list.map((m) => m.total));
    // Round up nicely for clean Y-axis scale
    const maxVal = Math.ceil(rawMax / 5000) * 5000;
    return { list, maxVal };
  }, [paidPeriodRecords, periodRange, collectionGranularity]);

  // 3. Payment Calendar Data for calendarMonth
  const paymentCalendarData = useMemo(() => {
    const year = calendarMonth.year;
    const month = calendarMonth.month;
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startWeekday = (firstDay.getDay() + 6) % 7; // Mon=0 .. Sun=6

    const byDate = new Map<string, Array<(typeof normalizedPayments)[number]>>();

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

    const allMonthPayments = Array.from(byDate.values()).flat();
    const monthTotal = allMonthPayments.reduce((acc, p) => acc + p.amount, 0);
    const boxDepositCount = allMonthPayments.filter((p) => p.insulatedBoxFee > 0).length;
    const sortedDatesWithPayments = Array.from(byDate.keys()).sort();
    const latestActiveDate =
      sortedDatesWithPayments.length > 0 ? sortedDatesWithPayments[sortedDatesWithPayments.length - 1] : null;

    const monthTitle = firstDay.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    return {
      cells,
      byDate,
      monthTotal,
      monthTitle,
      payingCount: allMonthPayments.length,
      boxDepositCount,
      avgReceipt: allMonthPayments.length > 0 ? Math.round(monthTotal / allMonthPayments.length) : 0,
      latestActiveDate,
    };
  }, [calendarMonth, normalizedPayments]);

  const todayIso = useMemo(() => toIsoDate(anchorDate), [anchorDate]);
  const isAnchorMonth =
    calendarMonth.year === anchorDate.getFullYear() &&
    calendarMonth.month === anchorDate.getMonth();
  const effectiveSelectedDay =
    selectedPaymentDay ?? (isAnchorMonth ? todayIso : null);
  const selectedDayDetails = effectiveSelectedDay
    ? paymentCalendarData.byDate.get(effectiveSelectedDay) || []
    : [];

  // 4. Referral Channels ("HOW DID YOU HEAR ABOUT Stuvvy") SVG Donut + Revenue Attribution
  const referralStats = useMemo(() => {
    const counts = new Map<string, { count: number; revenue: number }>();
    const sourceRows = periodPayments.length > 0 ? periodPayments : normalizedPayments;
    for (const row of sourceRows) {
      const channel = row.referral || 'Direct / Other';
      const cur = counts.get(channel) || { count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += row.amount > 0 ? row.amount : 0;
      counts.set(channel, cur);
    }

    const palette: Record<string, string> = {
      'Referred by Friends': '#0B261A',
      Instagram: '#D49B35',
      WhatsApp: '#1E8E3E',
      'Google / Search': '#2B6CB0',
      'Direct / Other': '#7A1F28',
    };

    const list = Array.from(counts.entries())
      .map(([channel, stats]) => ({
        channel,
        count: stats.count,
        revenue: stats.revenue,
        color: palette[channel] || '#777B70',
      }))
      .sort((a, b) => b.count - a.count);

    const totalRef = Math.max(1, list.reduce((acc, i) => acc + i.count, 0));
    const friendsCount = counts.get('Referred by Friends')?.count || 0;
    const friendsPct = Math.round((friendsCount / totalRef) * 100);

    // Compute SVG donut arc segments (r=44, circ=2*pi*44) without mutating outer render vars
    const r = 44;
    const circ = 2 * Math.PI * r;
    const segments = list.reduce<Array<(typeof list)[number] & { segLen: number; offset: number }>>(
      (acc, item) => {
        const prevOffset =
          acc.length === 0 ? 0 : acc[acc.length - 1].offset + acc[acc.length - 1].segLen;
        const segLen = (item.count / totalRef) * circ;
        acc.push({ ...item, segLen, offset: prevOffset });
        return acc;
      },
      []
    );

    return { list, totalRef, friendsCount, friendsPct, segments, circ, r };
  }, [periodPayments, normalizedPayments]);

  // 5. Expiring Soon Watchlist (Paid, Active, Started subscriptions ending today through next 7 days, honoring extended pause end dates)
  const upcomingRenewals = useMemo(() => {
    const targetIso = toIsoDate(anchorDate);
    return plansDirectory
      .map((sub) => {
        const cleanMob = (sub.mobile || '').replace(/\D/g, '').slice(-10);
        const sLow = (sub.currentPlan.status || '').toLowerCase();
        const isPayVerified =
          derivePaymentStateFromRaw(
            (sub.currentPlan as any).paymentStatus,
            sub.currentPlan.paymentAmount,
            sub.currentPlan.status
          ) === 'payment_verified';
        if (!isPayVerified || (sub as any).isCancelled) return null;
        if (
          sLow.includes('cancel') ||
          sLow.includes('closed') ||
          sLow.includes('expir') ||
          sLow.includes('pending') ||
          sLow.includes('upcoming')
        ) {
          return null;
        }
        const pauseState = customerPauseStates[cleanMob];
        const startObj = parseDateFlexible(sub.currentPlan.startDate);
        const startIso = toIsoDate(startObj);
        const duration = sub.currentPlan.durationDays || getPlanDurationDays(sub.currentPlan.name);
        const baseEndObj = new Date(
          startObj.getFullYear(),
          startObj.getMonth(),
          startObj.getDate() + Math.max(0, duration - 1)
        );
        const startDateDisplay = formatDisplayDate(startObj);
        const baseEndDisplay = formatDisplayDate(baseEndObj);

        const rawPausedDates = Array.from(
          new Set<string>([
            ...(pauseState?.activePausedDates || []),
            ...Object.keys(pauseState?.pausedMealsByDate || {}).filter(
              (d) => (pauseState?.pausedMealsByDate?.[d] || []).length > 0
            ),
          ])
        )
          .filter((d) => !startIso || d >= startIso)
          .sort();

        const pausedDateLabels = rawPausedDates.map((iso) => {
          const dt = parseDateFlexible(iso);
          const shortDate = dt.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
          });
          const detail = pauseState?.pausedDatesDetails?.find((p) => p.date === iso);
          const meals = pauseState?.pausedMealsByDate?.[iso] || detail?.meals;
          if (meals && meals.length > 0 && detail?.isFullDay === false && meals.length < 3) {
            return `${shortDate} (${meals.map((m) => m[0]).join('+')})`;
          }
          return shortDate;
        });

        const rawPausedDaysCount = pauseState?.fullPausedDays ?? pauseState?.totalPausedDays ?? 0;
        const pausedDaysCount = Math.min(rawPausedDaysCount, getPlanPauseLimit(sub.currentPlan.name));
        const computedExtended = calculateServiceEndDate(startObj, duration, pausedDaysCount);
        const effectiveEnd =
          pausedDaysCount > 0 ? formatDisplayDate(computedExtended) : sub.currentPlan.endDate;

        const expiry = evaluateSubscriptionExpiryWindow({
          endDateInput: effectiveEnd,
          targetDateIso: targetIso,
          status: sub.currentPlan.status,
        });
        if (expiry.urgency === 'expired' || expiry.urgency === 'normal') return null;

        const isExtendedByPauses =
          pausedDaysCount > 0 && expiry.displayEnd !== baseEndDisplay;

        return {
          ...sub,
          cleanMob,
          startDateDisplay,
          baseEndDisplay,
          effectiveEnd,
          pausedDaysCount,
          pausedDateLabels,
          isExtendedByPauses,
          execName: getAssignedExecName(sub.name, sub.mobile),
          expiry,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .sort((a, b) => a.expiry.daysRemaining - b.expiry.daysRemaining);
  }, [plansDirectory, anchorDate, customerPauseStates, getAssignedExecName]);

  const filteredExpiringList = useMemo(() => {
    if (expiryFilter === 'today') return upcomingRenewals.filter((u) => u.expiry.daysRemaining === 0);
    if (expiryFilter === 'urgent2d') return upcomingRenewals.filter((u) => u.expiry.daysRemaining <= 2);
    return upcomingRenewals;
  }, [upcomingRenewals, expiryFilter]);

  const handleSendExpiryRemindersNow = async () => {
    try {
      setSendingExpiryReminders(true);
      const res = await fetch('/api/notifications/expiry-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-pin': '8825' },
        body: JSON.stringify({ date: toIsoDate(anchorDate) }),
      });
      const data = await res.json();
      if (data.success) {
        onShowToast?.(data.message || `Sent ${data.customerNotificationsSent} reminder(s).`);
      } else {
        onShowToast?.(data.error || 'Could not dispatch reminders.');
      }
    } catch {
      onShowToast?.('Network error while sending expiry reminders.');
    } finally {
      setSendingExpiryReminders(false);
    }
  };

  // Per-meal stats for live bar/curve chart (respects bulk & manual meal quantities)
  const mealStats = useMemo(() => {
    const sessions: Array<'Breakfast' | 'Lunch' | 'Dinner'> = ['Breakfast', 'Lunch', 'Dinner'];
    return sessions.map((session) => {
      const items = activeLogs.filter((l) => l.mealSession === session);
      return {
        session,
        total: sumMealQty(items),
        delivered: sumMealQty(items.filter((l) => l.status === 'delivered')),
        out: sumMealQty(items.filter((l) => l.status === 'out_for_delivery')),
        pending: sumMealQty(items.filter((l) => l.status === 'pending')),
        paused: sumMealQty(items.filter((l) => l.status === 'paused')),
      };
    });
  }, [activeLogs]);

  // SVG Donut math for Delivery Status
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

  // Next-Day Kitchen Prep Forecast (Tomorrow = selectedDate + 1 day, strictly paid, started & active only)
  const tomorrowPrep = useMemo(() => {
    const tmrw = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() + 1, 0, 0, 0, 0);
    const tmrwIso = toIsoDate(tmrw);
    const isSunday = isSundayDate(tmrwIso);

    let breakfastDeliver = 0;
    let breakfastPaused = 0;
    let lunchDeliver = 0;
    let lunchPaused = 0;
    let dinnerDeliver = 0;
    let dinnerPaused = 0;
    const activeCustomersSet = new Set<string>();
    const excludedPendingSet = new Set<string>();
    const excludedFutureStartSet = new Set<string>();
    const eligibleRosterMap = new Map<
      string,
      {
        key: string;
        name: string;
        mobile: string;
        plan: string;
        startDisplay: string;
        activeMeals: string[];
        pausedMeals: string[];
        execName: string | null;
      }
    >();

    const sourceList =
      rawSubmissions && rawSubmissions.length > 0
        ? rawSubmissions
        : plansDirectory.map((p) => ({
            name: p.name,
            mobileNo: p.mobile,
            plan: p.currentPlan.name,
            startDate: p.currentPlan.startDate,
            paymentAmount: p.currentPlan.paymentAmount,
            paymentStatus: (p.currentPlan as any).paymentStatus,
            orderStatus: p.currentPlan.status,
            requestedMeals: p.currentPlan.requestedMeals,
            durationDays: p.currentPlan.durationDays,
          }));

    const seenCustSession = new Set<string>();
    for (const sub of sourceList) {
      const cleanMob = (sub.mobileNo || '').replace(/\D/g, '').slice(-10);
      if (!cleanMob) continue;
      const key = makeCustomerKey(sub.name || '', cleanMob);
      const cancelRec =
        cancellationRecords[cleanMob] ||
        cancellationRecords[key] ||
        Object.values(cancellationRecords).find(
          (r) => r.customerMobile === cleanMob && areCustomerNamesMatching(r.customerName, sub.name)
        );
      const regOv =
        registrationOverrides[key] ||
        Object.values(registrationOverrides).find(
          (r) => r.customerMobile === cleanMob && areCustomerNamesMatching(r.customerName, sub.name)
        ) ||
        null;
      const pState = customerPauseStates[cleanMob];

      const elig = evaluateOperationalEligibility({
        row: sub,
        targetDateIso: tmrwIso,
        pauseState: pState,
        isCancelledRecord: Boolean(cancelRec && cancelRec.status === 'cancelled'),
        override: regOv,
      });

      if (!elig.isOperationallyEligible) {
        if (!elig.isPaymentVerified || !elig.isSubscriptionActivated) {
          excludedPendingSet.add(key);
        } else if (elig.isFutureStart && !elig.isCancelled && !elig.isExpired) {
          excludedFutureStartSet.add(key);
        }
        continue;
      }

      if (!eligibleRosterMap.has(key)) {
        eligibleRosterMap.set(key, {
          key,
          name: formatTitleCase(sub.name || 'Subscriber'),
          mobile: cleanMob,
          plan: regOv?.planName || sub.plan || 'Monthly Plan',
          startDisplay: elig.startDisplay,
          activeMeals: [],
          pausedMeals: [],
          execName: getAssignedExecName(sub.name || '', cleanMob),
        });
      }
      const rosterEntry = eligibleRosterMap.get(key)!;

      for (const session of elig.scheduledMealsOnDate) {
        const uniq = `${key}__${session}`;
        if (seenCustSession.has(uniq)) continue;
        seenCustSession.add(uniq);

        const pausedFlag = elig.pausedMealsOnDate.includes(session);
        if (pausedFlag) {
          rosterEntry.pausedMeals.push(session);
        } else {
          rosterEntry.activeMeals.push(session);
        }

        if (session === 'Breakfast') {
          if (pausedFlag) breakfastPaused += 1;
          else {
            breakfastDeliver += 1;
            activeCustomersSet.add(key);
          }
        } else if (session === 'Lunch') {
          if (pausedFlag) lunchPaused += 1;
          else {
            lunchDeliver += 1;
            activeCustomersSet.add(key);
          }
        } else if (session === 'Dinner') {
          if (pausedFlag) dinnerPaused += 1;
          else {
            dinnerDeliver += 1;
            activeCustomersSet.add(key);
          }
        }
      }
    }

    const totalMeals = breakfastDeliver + lunchDeliver + dinnerDeliver;
    const totalPaused = breakfastPaused + lunchPaused + dinnerPaused;
    const eligibleRoster = Array.from(eligibleRosterMap.values()).filter((r) => r.activeMeals.length > 0);
    return {
      iso: tmrwIso,
      displayDate: formatDisplayDate(tmrw),
      weekday: tmrw.toLocaleDateString('en-IN', { weekday: 'short' }),
      isSunday,
      breakfastDeliver,
      breakfastPaused,
      lunchDeliver,
      lunchPaused,
      dinnerDeliver,
      dinnerPaused,
      totalMeals,
      totalPaused,
      activeSubscribersCount: activeCustomersSet.size,
      excludedPendingCount: excludedPendingSet.size,
      excludedFutureStartCount: excludedFutureStartSet.size,
      eligibleRoster,
    };
  }, [anchorDate, rawSubmissions, plansDirectory, cancellationRecords, customerPauseStates, registrationOverrides, getAssignedExecName]);

  return (
    <div className="max-w-6xl mx-auto space-y-5 text-left">
      {/* 0. ANALYTICS PERIOD BAR (Universal SaaS Control Strip) */}
      <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
            <CalendarDays className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900 flex items-center gap-2 flex-wrap">
              <span>{formatDisplayDate(periodRange.start)} – {formatDisplayDate(periodRange.end)}</span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[11px] font-semibold tabular-nums">
                {paidPeriodRecords.length} Paid Orders
              </span>
              <span className="font-bold text-slate-900 tabular-nums">
                ₹{totalPeriodRevenue.toLocaleString('en-IN')} collected
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-2 w-full lg:w-auto">
          <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200/80">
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
                className={`px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer text-center whitespace-nowrap ${
                  periodPreset === opt.id
                    ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {periodPreset === 'CUSTOM' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                aria-label="Custom range start date"
                className="flex-1 sm:flex-none min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-900"
              />
              <span className="text-xs text-slate-500 font-medium">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                aria-label="Custom range end date"
                className="flex-1 sm:flex-none min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-900"
              />
            </div>
          )}
        </div>
      </div>

      {/* 1. FIVE UNIFORM SAAS METRIC CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate('customer-plans')}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 shadow-2xs transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Subscribers</span>
            <span className="text-[10.5px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
              {planAnalytics.activePct}% active
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {activePlansCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('dispatches')}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 shadow-2xs transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Today&apos;s Meals</span>
            <span className="text-[10.5px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md tabular-nums">
              {mealStats.map((m) => m.total).join(' / ')}
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {total}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('dispatches')}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 shadow-2xs transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Pending Deliveries</span>
            <span className="text-[10.5px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md tabular-nums">
              {deliveredPct}% done
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {pending + outForDelivery}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('customer-plans')}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 shadow-2xs transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Paused Meal Days</span>
            <span className="text-[10.5px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md tabular-nums">
              {upcomingRenewals.length} renewing
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {totalPausedDays}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 shadow-2xs transition-colors text-left cursor-pointer col-span-2 sm:col-span-1"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Executives On Duty</span>
            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              Live
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {executivesOnDuty.presentToday}/{executivesOnDuty.totalExecutives}
          </div>
        </button>
      </div>

      {/* 1B. TOMORROW KITCHEN PREP PLAN */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-2xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
              <ChefHat className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Tomorrow&apos;s Kitchen Prep Forecast
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700">
                  {tomorrowPrep.weekday}, {tomorrowPrep.displayDate}
                </span>
                {tomorrowPrep.isSunday && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
                    <Sun className="w-3 h-3" /> Sunday • Lunch Only
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Active paid orders for {tomorrowPrep.displayDate} ({tomorrowPrep.totalMeals} boxes • {tomorrowPrep.activeSubscribersCount} subscribers
                {tomorrowPrep.totalPaused > 0 ? ` • ${tomorrowPrep.totalPaused} paused` : ''})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => setShowTomorrowRoster((v) => !v)}
              className="h-9 px-3 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>{showTomorrowRoster ? 'Hide Breakdown' : `Eligible Roster (${tomorrowPrep.eligibleRoster.length})`}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (onOpenTomorrowDispatches) {
                  onOpenTomorrowDispatches(tomorrowPrep.iso, 'All');
                } else {
                  onNavigate('dispatches');
                }
              }}
              className="h-9 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <span>Show Tomorrow&apos;s Lists</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {([
            {
              session: 'Breakfast' as const,
              deliver: tomorrowPrep.breakfastDeliver,
              paused: tomorrowPrep.breakfastPaused,
              disabled: tomorrowPrep.isSunday,
              tone: 'bg-slate-50 border-slate-200 hover:border-slate-300',
            },
            {
              session: 'Lunch' as const,
              deliver: tomorrowPrep.lunchDeliver,
              paused: tomorrowPrep.lunchPaused,
              disabled: false,
              tone: 'bg-emerald-50/60 border-emerald-200 hover:border-emerald-300',
            },
            {
              session: 'Dinner' as const,
              deliver: tomorrowPrep.dinnerDeliver,
              paused: tomorrowPrep.dinnerPaused,
              disabled: tomorrowPrep.isSunday,
              tone: 'bg-slate-50 border-slate-200 hover:border-slate-300',
            },
          ]).map((slot) => (
            <button
              key={slot.session}
              type="button"
              disabled={slot.disabled}
              onClick={() => {
                if (onOpenTomorrowDispatches) {
                  onOpenTomorrowDispatches(tomorrowPrep.iso, slot.session);
                } else {
                  onNavigate('dispatches');
                }
              }}
              className={`p-3.5 rounded-lg border text-left transition-all flex items-center justify-between gap-3 ${
                slot.disabled
                  ? 'bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed'
                  : `${slot.tone} cursor-pointer group`
              }`}
            >
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {slot.session}
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl font-bold text-slate-900 tabular-nums">
                    {slot.disabled ? '-' : slot.deliver}
                  </span>
                  <span className="text-xs text-slate-500">
                    {slot.disabled
                      ? 'Not served Sunday'
                      : slot.paused > 0
                      ? `boxes (${slot.paused} paused)`
                      : 'boxes to deliver'}
                  </span>
                </div>
              </div>
              {!slot.disabled && (
                <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform shrink-0">
                  <span>Show</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              )}
            </button>
          ))}
        </div>

        {showTomorrowRoster && (
          <div className="pt-2 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-semibold text-slate-800">
                Paid &amp; Started Subscribers for {tomorrowPrep.weekday}, {tomorrowPrep.displayDate} ({tomorrowPrep.eligibleRoster.length})
              </div>
              <span className="text-[11px] text-slate-500">
                Unpaid, pending, cancelled, paused &amp; future-start customers excluded
              </span>
            </div>
            {tomorrowPrep.eligibleRoster.length === 0 ? (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-500 text-center">
                No paid &amp; started deliveries scheduled for {tomorrowPrep.displayDate}.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left border-collapse table-auto text-xs min-w-[680px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                      <th className="py-2 px-3">Subscriber</th>
                      <th className="py-2 px-3">Plan &amp; Started</th>
                      <th className="py-2 px-3">Tomorrow&apos;s Meals</th>
                      <th className="py-2 px-3">Executive</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tomorrowPrep.eligibleRoster.map((item) => (
                      <tr key={item.key} className="align-top hover:bg-[#FBF7EE]/70">
                        <td className="py-2 px-2.5 font-bold text-[#181A18] max-w-[180px]">
                          <div className="truncate">{item.name}</div>
                          <div className="text-[10px] text-[#6B726C] font-mono font-semibold whitespace-nowrap tabular-nums">+91 {item.mobile}</div>
                        </td>
                        <td className="py-2 px-2.5">
                          <span className="font-bold text-[#0B261A] whitespace-nowrap">{item.plan}</span>
                          <div className="text-[10px] text-[#6B726C] whitespace-nowrap tabular-nums">Started {item.startDisplay}</div>
                        </td>
                        <td className="py-2 px-2.5">
                          <div className="flex flex-wrap gap-1">
                            {item.activeMeals.map((m) => (
                              <span
                                key={m}
                                className="px-2 py-0.5 rounded-full bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] text-[10px] font-black whitespace-nowrap"
                              >
                                {m}
                              </span>
                            ))}
                            {item.pausedMeals.map((m) => (
                              <span
                                key={`p-${m}`}
                                className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[10px] font-bold line-through whitespace-nowrap"
                              >
                                {m}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-2 px-2.5 text-[11px] font-semibold text-[#525B55] whitespace-nowrap">
                          {item.execName || 'Unassigned'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 1C. PLANS COMING TO AN END (CLICKABLE SUBSCRIBER NAMES + DAILY & 2-DAY REMINDERS) */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Plans Coming to an End ({upcomingRenewals.length})
                </h3>
                {upcomingRenewals.filter((u) => u.expiry.daysRemaining <= 2).length > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-red-50 border border-red-200 text-[11px] font-semibold text-red-700">
                    {upcomingRenewals.filter((u) => u.expiry.daysRemaining <= 2).length} Due ≤2 Days
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Click any subscriber to view plan details • Expiry reminders sent automatically.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs font-medium">
              {([
                { id: 'all', label: `All ≤7d (${upcomingRenewals.length})` },
                {
                  id: 'urgent2d',
                  label: `≤2 Days (${upcomingRenewals.filter((u) => u.expiry.daysRemaining <= 2).length})`,
                },
                {
                  id: 'today',
                  label: `Ends Today (${upcomingRenewals.filter((u) => u.expiry.daysRemaining === 0).length})`,
                },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setExpiryFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                    expiryFilter === tab.id
                      ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]'
                      : 'text-[#525B55] hover:text-[#181A18]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={sendingExpiryReminders || upcomingRenewals.length === 0}
              onClick={handleSendExpiryRemindersNow}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#EA7317] hover:bg-[#D56510] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{sendingExpiryReminders ? 'Sending...' : 'Notify Expiring (≤2d)'}</span>
            </button>
          </div>
        </div>

        {filteredExpiringList.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-xs font-semibold text-[#6B726C] text-center">
            No active paid subscriptions expiring in this window.
          </div>
        ) : (
          <>
            {/* Mobile Clean Summary Cards */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {filteredExpiringList.map((entry) => {
                const badgeTone =
                  entry.expiry.urgency === 'today'
                    ? 'bg-red-100 text-red-800 border-red-300'
                    : entry.expiry.urgency === '1day' || entry.expiry.urgency === '2days'
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-[#FBF7EE] text-[#525B55] border-[#E4D9C5]';
                return (
                  <div
                    key={entry.customerKey}
                    onClick={() =>
                      onOpenSubscriberDetails
                        ? onOpenSubscriberDetails(entry)
                        : onNavigate('customer-plans')
                    }
                    className="rounded-xl border border-[#EAE6DF] bg-[#FBF7EE]/70 p-3.5 space-y-2.5 text-xs cursor-pointer hover:border-[#82CAA0]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-black text-[#0B261A] text-sm">
                          {formatTitleCase(entry.name)}
                        </div>
                        <div className="text-[11px] font-mono text-[#6B726C]">+91 {entry.cleanMob}</div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black whitespace-nowrap ${badgeTone}`}>
                        {entry.expiry.badgeLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E6E0D4] text-[11px]">
                      <div>
                        <span className="text-[9px] font-black uppercase text-[#6B726C] block">Plan &amp; Paid</span>
                        <span className="font-bold text-[#181A18]">{entry.currentPlan.name}</span>
                        {entry.currentPlan.paymentAmount && (
                          <span className="block text-[10px] text-emerald-700 font-bold">
                            Paid ₹{entry.currentPlan.paymentAmount}
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="text-[9px] font-black uppercase text-[#6B726C] block">Start Date</span>
                        <span className="font-bold text-[#181A18]">{entry.startDateDisplay}</span>
                      </div>
                      <div>
                        <span className="text-[9px] font-black uppercase text-[#6B726C] block">Base End Date</span>
                        <span className="font-semibold text-[#525B55]">{entry.baseEndDisplay}</span>
                      </div>
                      <div>
                        <span className="text-[9px] font-black uppercase text-[#6B726C] block">
                          {entry.isExtendedByPauses ? 'Extended End Date' : 'Final End Date'}
                        </span>
                        <span className="font-black text-[#0B261A]">{entry.expiry.displayEnd}</span>
                        {entry.pausedDaysCount > 0 && (
                          <span className="ml-1 text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                            +{entry.pausedDaysCount}d
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#E6E0D4]">
                      <div className="flex items-center gap-1 flex-wrap text-[10px]">
                        <span className="font-black text-[#6B726C] uppercase">Paused:</span>
                        {entry.pausedDateLabels.length === 0 ? (
                          <span className="text-[#777B70] font-medium">No pauses</span>
                        ) : (
                          entry.pausedDateLabels.map((lbl) => (
                            <span
                              key={lbl}
                              className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-bold"
                            >
                              {lbl}
                            </span>
                          ))
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0B261A] shrink-0">
                        <span>Details</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto rounded-xl border border-[#EAE6DF]">
              <table className="w-full text-left border-collapse table-auto text-xs min-w-[680px]">
                <thead>
                  <tr className="bg-[#FBF7EE] border-b border-[#EAE6DF] text-[10px] font-black uppercase tracking-wider text-[#6B726C]">
                    <th className="py-2 px-2">Subscriber</th>
                    <th className="py-2 px-2 whitespace-nowrap">Plan &amp; Paid</th>
                    <th className="py-2 px-2 whitespace-nowrap">Start Date</th>
                    <th className="py-2 px-2 whitespace-nowrap">Base End</th>
                    <th className="py-2 px-2">Paused Dates</th>
                    <th className="py-2 px-2 whitespace-nowrap">Final End</th>
                    <th className="py-2 px-2 whitespace-nowrap">Time Left</th>
                    <th className="py-2 px-2 text-right whitespace-nowrap">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2EFE9]">
                  {filteredExpiringList.map((entry) => {
                    const badgeTone =
                      entry.expiry.urgency === 'today'
                        ? 'bg-red-100 text-red-800 border-red-300'
                        : entry.expiry.urgency === '1day' || entry.expiry.urgency === '2days'
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-[#FBF7EE] text-[#525B55] border-[#E4D9C5]';
                    return (
                      <tr
                        key={entry.customerKey}
                        onClick={() =>
                          onOpenSubscriberDetails
                            ? onOpenSubscriberDetails(entry)
                            : onNavigate('customer-plans')
                        }
                        className="align-top hover:bg-[#FBF7EE] cursor-pointer transition-colors group"
                      >
                        <td className="py-2 px-2 max-w-[165px]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onOpenSubscriberDetails) onOpenSubscriberDetails(entry);
                              else onNavigate('customer-plans');
                            }}
                            className="text-left font-black text-[#0B261A] group-hover:underline cursor-pointer block truncate max-w-full"
                          >
                            {formatTitleCase(entry.name)}
                          </button>
                          <div className="text-[10px] font-mono text-[#6B726C] whitespace-nowrap tabular-nums">+91 {entry.cleanMob}</div>
                        </td>
                        <td className="py-2 px-2 tabular-nums whitespace-nowrap">
                          <span className="font-bold text-[#181A18]">{entry.currentPlan.name}</span>
                          {entry.currentPlan.paymentAmount && (
                            <div className="text-[10px] text-emerald-700 font-bold whitespace-nowrap">
                              Paid ₹{entry.currentPlan.paymentAmount}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap font-semibold text-[#181A18] tabular-nums">
                          {entry.startDateDisplay}
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap font-semibold text-[#525B55] tabular-nums">
                          {entry.baseEndDisplay}
                        </td>
                        <td className="py-2 px-2">
                          {entry.pausedDateLabels.length === 0 ? (
                            <span className="text-[11px] font-medium text-[#777B70] whitespace-nowrap">No pauses</span>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1 max-w-[170px]">
                              {entry.pausedDateLabels.slice(0, 4).map((lbl) => (
                                <span
                                  key={lbl}
                                  className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 whitespace-nowrap"
                                >
                                  {lbl}
                                </span>
                              ))}
                              {entry.pausedDateLabels.length > 4 && (
                                <span className="text-[10px] font-black text-amber-800 whitespace-nowrap">
                                  +{entry.pausedDateLabels.length - 4} more
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap">
                          <div className="flex items-center gap-1">
                            <span className="font-black text-[#0B261A]">{entry.expiry.displayEnd}</span>
                            {entry.pausedDaysCount > 0 && (
                              <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                                +{entry.pausedDaysCount}d ext
                              </span>
                            )}
                          </div>
                          {entry.isExtendedByPauses && (
                            <div className="text-[9px] font-semibold text-emerald-700">
                              Moved from {entry.baseEndDisplay}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap">
                          <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-black whitespace-nowrap ${badgeTone}`}>
                            {entry.expiry.badgeLabel}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0B261A] group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
                            <span>Plan Details</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* 2. SUBSCRIBER PLAN BREAKDOWN & ACQUISITION CHANNELS (Unified Hairline Split Card) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 bg-white rounded-2xl border border-[#E4DCCB] divide-y lg:divide-y-0 lg:divide-x divide-[#E4DCCB] overflow-hidden">
        {/* Left: Plan Active vs Inactive + Clickable Meal-Tier Breakdown */}
        <div className="lg:col-span-7 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-base font-black font-heading text-[#181A18] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0B261A]" />
                <span>Active vs Inactive Subscribers by Plan</span>
              </h3>
              <p className="text-xs text-[#6B726C]">
                Click any plan bar or Monthly meal tier below to inspect its exact subscriber roster
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 text-[#0B261A]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1E8E3E]" /> Active
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#6B726C]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D6D1C7]" /> Closed / Cancelled
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            {planAnalytics.bucketList.map((b) => {
              const sum = b.active + b.inactive;
              const activeW = Math.round((b.active / planAnalytics.maxBucketTotal) * 100);
              const inactiveW = Math.round((b.inactive / planAnalytics.maxBucketTotal) * 100);
              const isDrillActive = selectedPlanDrill === b.label;
              return (
                <button
                  key={b.label}
                  type="button"
                  onClick={() => {
                    setSelectedTierDrill(null);
                    setSelectedPlanDrill(isDrillActive ? null : b.label);
                  }}
                  className={`w-full text-left p-2 rounded-xl border transition-all cursor-pointer ${
                    isDrillActive
                      ? 'bg-[#EAF7EE]/60 border-[#82CAA0]'
                      : 'bg-transparent border-transparent hover:bg-[#FBF7EE]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-bold text-[#181A18]">{b.label}</span>
                    <span className="font-mono text-[11px] font-bold text-[#525B55]">
                      <span className="text-[#134E26] font-black">{b.active} active</span> • {b.inactive} inactive ({sum})
                    </span>
                  </div>
                  <div className="w-full h-3 bg-[#F3F0EA] rounded-full overflow-hidden flex">
                    <div
                      className="h-full bg-[#1E8E3E] transition-all duration-500"
                      style={{ width: `${activeW}%` }}
                    />
                    <div
                      className="h-full bg-[#D6D1C7] transition-all duration-500"
                      style={{ width: `${inactiveW}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Clickable Monthly Meal-Combination Pricing Breakdown */}
          <div className="pt-3 border-t border-[#F2E9D5]">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#6B726C] mb-2.5 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-[#D49B35]" />
              <span>Monthly Meal-Tier Pricing Split (Click to Filter Subscribers)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { ...planAnalytics.mealTiers.tier1399, sub: 'B or L or D only' },
                { ...planAnalytics.mealTiers.tier1899, sub: 'Any 2 meals mix' },
                { ...planAnalytics.mealTiers.tier2499, sub: 'All 3 meals/day' },
              ].map((tier) => {
                const isSelected = selectedTierDrill === tier.key;
                return (
                  <button
                    key={tier.key}
                    type="button"
                    onClick={() => {
                      setSelectedPlanDrill(null);
                      setSelectedTierDrill(isSelected ? null : tier.key);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0] shadow-sm'
                        : 'bg-[#FBF7EE] border-[#E4D9C5] hover:border-[#D49B35]'
                    }`}
                  >
                    <div className="text-xs font-black text-[#0B261A]">
                      {tier.label}
                    </div>
                    <div className={`text-[10px] font-semibold mt-0.5 ${isSelected ? 'text-[#25543A]' : 'text-[#6B726C]'}`}>
                      {tier.sub}
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className={`text-lg font-black font-heading tabular-nums ${isSelected ? 'text-[#0B261A]' : 'text-[#181A18]'}`}>
                        {tier.count}
                      </span>
                      <span className={`text-[10px] font-bold ${isSelected ? 'text-[#144D2E]' : 'text-[#7A1F28]'}`}>
                        {tier.boxCount} w/ Box
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Inline Drill-Down Roster Drawer */}
          {(selectedPlanDrill || selectedTierDrill) && (
            <div className="p-3.5 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-2">
              <div className="flex items-center justify-between text-xs font-black text-[#0B261A]">
                <span>
                  {selectedTierDrill
                    ? `${planAnalytics.mealTiers[selectedTierDrill].label} Subscribers (${drilldownRows.length})`
                    : `${selectedPlanDrill} Plan Subscribers (${drilldownRows.length})`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlanDrill(null);
                    setSelectedTierDrill(null);
                  }}
                  className="w-6 h-6 rounded-lg bg-white border border-[#E4D9C5] flex items-center justify-center text-[#525B55] hover:text-[#181A18] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {drilldownRows.length === 0 ? (
                  <p className="text-[11px] text-[#6B726C]">No subscribers match this filter.</p>
                ) : (
                  drilldownRows.map((sub) => (
                    <div
                      key={sub.customerKey}
                      onClick={() => onNavigate('customer-plans')}
                      className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-[#EAE6DF] hover:border-[#82CAA0] cursor-pointer text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#181A18] truncate">
                          {formatTitleCase(sub.name)} • +91 {sub.mobile}
                        </div>
                        <div className="text-[10px] text-[#6B726C]">
                          {sub.mealsList.join(' + ')} • Ends {formatDisplayDate(parseDateFlexible(sub.currentPlan.endDate))}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-black text-[#134E26]">
                          {sub.paidNum > 0 ? `₹${sub.paidNum.toLocaleString('en-IN')}` : 'Pending'}
                        </div>
                        {sub.depositAmt > 0 && (
                          <div className="text-[9px] font-bold text-[#7A1F28]">Incl. Box ₹{sub.depositAmt}</div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Referral Channels SVG Donut + Revenue Attribution */}
        <div className="lg:col-span-5 p-5 space-y-3 bg-[#FFFEFA]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-black font-heading text-[#181A18] flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#D49B35]" />
                <span>Acquisition Channels</span>
              </h3>
              <p className="text-xs text-[#6B726C]">
                Acquisition &amp; revenue attribution from customer onboarding
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#EAF7EE] border border-[#C9E7D2] text-[10px] font-black text-[#0B261A] shrink-0">
              {referralStats.friendsPct}% Friends
            </span>
          </div>

          <div className="flex items-center gap-5 flex-col sm:flex-row">
            {/* Multi-Segment SVG Donut */}
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
                <circle
                  cx="56"
                  cy="56"
                  r={referralStats.r}
                  fill="none"
                  stroke="#F3F0EA"
                  strokeWidth="14"
                />
                {referralStats.segments.map((seg) => (
                  <circle
                    key={seg.channel}
                    cx="56"
                    cy="56"
                    r={referralStats.r}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="14"
                    strokeDasharray={`${seg.segLen} ${referralStats.circ}`}
                    strokeDashoffset={-seg.offset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-black font-heading text-[#0B261A] leading-none">
                  {referralStats.totalRef}
                </span>
                <span className="text-[9px] font-bold text-[#6B726C] mt-0.5 uppercase tracking-wider">
                  Records
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              {referralStats.list.map((item) => {
                const pct = Math.round((item.count / referralStats.totalRef) * 100);
                return (
                  <div key={item.channel} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-bold text-[#181A18] flex items-center gap-2 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate">{item.channel}</span>
                      </span>
                      <span className="font-mono text-[11px] font-black text-[#0B261A] shrink-0">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 h-2 bg-[#F3F0EA] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(4, pct)}%`, backgroundColor: item.color }}
                        />
                      </div>
                      <span className="text-[10px] font-mono font-bold text-[#6B726C] shrink-0">
                        ₹{item.revenue.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#FBF7EE] border border-[#EAE6DF] text-[11px] text-[#525B55] flex items-center justify-between">
            <span>Word-of-mouth friend referrals in window:</span>
            <span className="font-black text-[#0B261A]">{referralStats.friendsCount} subscribers</span>
          </div>

          {/* Recurring vs First-Time Subscribers Analysis (fills column height with live retention data) */}
          <div className="pt-3.5 border-t border-[#EAE6DF] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-[#181A18]">
                  Recurring vs First-Time Subscribers
                </h4>
                <p className="text-[10.5px] text-[#6B726C]">
                  Repeat renewals &amp; retention in selected window
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#EAF7EE] border border-[#C9E7D2] text-[10px] font-bold text-[#144D2E] shrink-0 tabular-nums">
                {retentionStats.recurringPct}% Repeat
              </span>
            </div>

            {/* Dual-Segment Retention Bar */}
            <div className="h-2.5 w-full rounded-full bg-[#F3F0EA] overflow-hidden flex">
              <div
                className="h-full bg-[#144D2E] transition-all duration-500"
                style={{ width: `${retentionStats.recurringPct}%` }}
                title={`Recurring: ${retentionStats.recurringCount} (${retentionStats.recurringPct}%)`}
              />
              <div
                className="h-full bg-[#D49B35] transition-all duration-500"
                style={{ width: `${retentionStats.newPct}%` }}
                title={`First-Time: ${retentionStats.firstTimeCount} (${retentionStats.newPct}%)`}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-left">
              <div className="p-2.5 rounded-xl bg-[#F4FAF6] border border-[#D4E6DA]">
                <div className="text-[10px] font-bold text-[#355E47] flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#144D2E] shrink-0" />
                  <span>Recurring</span>
                </div>
                <div className="text-sm font-black text-[#0B261A] mt-0.5 tabular-nums">
                  {retentionStats.recurringCount}
                </div>
                <div className="text-[10px] font-mono text-[#525B55] tabular-nums">
                  ₹{retentionStats.recurringRevenue.toLocaleString('en-IN')}
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#FEF9EC] border border-[#EED9A4]">
                <div className="text-[10px] font-bold text-[#7A5410] flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#D49B35] shrink-0" />
                  <span>First-Time</span>
                </div>
                <div className="text-sm font-black text-[#0B261A] mt-0.5 tabular-nums">
                  {retentionStats.firstTimeCount}
                </div>
                <div className="text-[10px] font-mono text-[#525B55] tabular-nums">
                  ₹{retentionStats.firstTimeRevenue.toLocaleString('en-IN')}
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#FAF8F2] border border-[#E4DCCB]">
                <div className="text-[10px] font-bold text-[#525B55]">Avg Order</div>
                <div className="text-sm font-black text-[#0B261A] mt-0.5 tabular-nums">
                  ₹{retentionStats.avgOrderValue.toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] text-[#6B726C] tabular-nums">
                  {retentionStats.totalUnique} unique
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. REVENUE COLLECTION BAR CHART + INTERACTIVE PAYMENT CALENDAR (Unified Hairline Split Card) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 bg-white rounded-2xl border border-[#E4DCCB] divide-y lg:divide-y-0 lg:divide-x divide-[#E4DCCB] overflow-hidden">
        {/* Left: Collections Bar Chart with Y-axis Gridlines & Granularity Switch */}
        <div className="p-5 space-y-3 flex flex-col">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-base font-black font-heading text-[#181A18] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#0B261A]" />
                <span>Payment Received Analytics</span>
              </h3>
              <p className="text-xs text-[#6B726C]">
                Click any month bar to focus the Payment Calendar below
              </p>
            </div>
            <div className="flex items-center gap-1 bg-[#FBF7EE] p-1 rounded-xl border border-[#E4D9C5]">
              {([
                { id: 'monthly', label: 'Monthly' },
                { id: 'weekly', label: 'Weekly' },
                { id: 'daily', label: 'Daily' },
              ] as const).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setCollectionGranularity(g.id)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    collectionGranularity === g.id
                      ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]'
                      : 'text-[#525B55] hover:text-[#181A18]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          {/* Chart Canvas with Y-axis scale lines */}
          <div className="relative pt-4">
            {/* Y-Axis gridlines aligned with bar track (bottom-[42px]) */}
            <div className="absolute inset-x-0 top-4 bottom-[42px] flex flex-col justify-between pointer-events-none">
              {[paymentSeries.maxVal, Math.round(paymentSeries.maxVal / 2), 0].map((tick) => (
                <div key={tick} className="flex items-center gap-2 w-full">
                  <span className="text-[9px] font-mono font-bold text-[#777B70] w-10 text-right shrink-0">
                    {formatCompactRupee(tick)}
                  </span>
                  <div className="flex-1 border-t border-dashed border-[#E4D9C5]" />
                </div>
              ))}
            </div>

            <div className="pl-12 flex items-end gap-2 sm:gap-3 border-b border-[#E4D9C5] pb-2 overflow-x-auto relative z-10">
              {paymentSeries.list.length === 0 ? (
                <div className="w-full h-full flex items-center justify-center text-xs text-[#6B726C]">
                  No payment receipts recorded in this period.
                </div>
              ) : (
                paymentSeries.list.map((m) => {
                  const subH = Math.round((m.subRevenue / paymentSeries.maxVal) * 124);
                  const boxH = Math.round((m.boxDeposit / paymentSeries.maxVal) * 124);
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => {
                        if (typeof m.yearNum === 'number' && typeof m.monthIdx === 'number') {
                          setSelectedPaymentDay(null);
                          setCalendarMonth({ year: m.yearNum, month: m.monthIdx });
                        }
                      }}
                      className="flex-1 min-w-[44px] flex flex-col items-center justify-end gap-1 group cursor-pointer"
                      title={`${m.label}: ₹${m.subRevenue.toLocaleString('en-IN')} Plan Fees + ₹${m.boxDeposit.toLocaleString('en-IN')} Box Deposits (${m.count} paid)`}
                    >
                      <div className="text-[10px] font-mono font-black text-[#0B261A] whitespace-nowrap">
                        {m.total > 0 ? formatCompactRupee(m.total) : '₹0'}
                      </div>
                      <div
                        className="w-full max-w-[40px] flex flex-col justify-end rounded-t-lg overflow-hidden bg-[#F2E9D5]/60 border border-[#E4D9C5]/60 group-hover:border-[#82CAA0] transition-colors"
                        style={{ height: '126px' }}
                      >
                        {boxH > 0 && (
                          <div
                            className="w-full bg-[#D49B35] transition-all duration-500"
                            style={{ height: `${Math.max(4, boxH)}px` }}
                          />
                        )}
                        {subH > 0 && (
                          <div
                            className="w-full bg-[#48A670] transition-all duration-500"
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
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 mt-auto text-center">
            <div className="p-2.5 rounded-xl bg-[#FBF7EE] border border-[#EAE6DF]">
              <div className="text-[10px] font-bold text-[#6B726C] flex items-center justify-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[#48A670]" /> Plan Fees
              </div>
              <div className="text-sm font-black font-heading text-[#0B261A] mt-0.5">
                ₹{totalPlanFees.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FBF7EE] border border-[#EAE6DF]">
              <div className="text-[10px] font-bold text-[#6B726C] flex items-center justify-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[#D49B35]" /> Box Deposits
              </div>
              <div className="text-sm font-black font-heading text-[#7A1F28] mt-0.5">
                ₹{totalBoxDeposits.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#EAF7EE] border border-[#C9E7D2]">
              <div className="text-[10px] font-bold text-[#1A5D30]">Total Collected</div>
              <div className="text-sm font-black font-heading text-[#102A18] mt-0.5">
                ₹{totalPeriodRevenue.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Interactive Financial Ledger Payment Calendar */}
        <div className="p-5 space-y-3 bg-[#FFFEFA]">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-base font-black font-heading text-[#181A18] flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-[#0B261A]" />
                <span>Payment Received Calendar</span>
              </h3>
              <p className="text-xs text-[#6B726C]">
                {paymentCalendarData.monthTitle}:{' '}
                <span className="font-black text-[#0B261A]">
                  ₹{paymentCalendarData.monthTotal.toLocaleString('en-IN')}
                </span>{' '}
                ({paymentCalendarData.payingCount} receipts • avg ₹{paymentCalendarData.avgReceipt.toLocaleString('en-IN')})
              </p>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setCalendarMonth({ year: anchorDate.getFullYear(), month: anchorDate.getMonth() });
                  setSelectedPaymentDay(toIsoDate(anchorDate));
                }}
                className="px-2.5 py-1 rounded-lg bg-[#EAF7EE] hover:bg-[#D5EEDF] text-[#134E26] border border-[#C9E7D2] text-[10px] font-black cursor-pointer"
              >
                Today ({formatDisplayDate(anchorDate).slice(0, 6)})
              </button>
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
                className="w-8 h-8 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] flex items-center justify-center hover:bg-[#EFECE6] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-black text-[#0B261A] min-w-[96px] text-center">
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
                className="w-8 h-8 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] flex items-center justify-center hover:bg-[#EFECE6] cursor-pointer"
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
              const isSelected = effectiveSelectedDay === cell.iso;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedPaymentDay(cell.iso)}
                  className={`h-11 rounded-xl border text-center flex flex-col items-center justify-center transition-all cursor-pointer relative ${
                    isSelected
                      ? 'bg-[#DCF2E3] border-[#144D2E] ring-1 ring-[#144D2E] text-[#0B261A] shadow-sm'
                      : isToday
                      ? 'bg-[#FEF4D6] border-[#D49B35] text-[#0B261A]'
                      : hasPayments
                      ? 'bg-[#EAF7EE] border-[#C9E7D2] hover:border-[#82CAA0] text-[#102A18]'
                      : 'bg-[#FBF7EE]/70 border-[#EAE6DF]/70 text-[#777B70]'
                  }`}
                >
                  <span className="text-[11px] font-black leading-none">{cell.day}</span>
                  {hasPayments && (
                    <span
                      className={`text-[9px] font-mono font-bold mt-0.5 leading-none ${
                        isSelected ? 'text-[#0F4F2B]' : 'text-[#134E26]'
                      }`}
                    >
                      {formatCompactRupee(cell.dayTotal)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {effectiveSelectedDay && (
            <div className="p-3 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-2 max-h-64 overflow-y-auto">
              <div className="flex items-center justify-between text-xs font-black text-[#0B261A]">
                <span>Receipts • {formatDisplayDate(parseDateFlexible(effectiveSelectedDay))}</span>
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
                          {p.plan} ({p.mealCount} meals){p.insulatedBoxFee > 0 ? ` • Plan ₹${p.subscriptionFee} + Box ₹${p.insulatedBoxFee}` : ''}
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

      {/* 4. DAILY MEAL DISPATCH & DELIVERY STATUS (Unified Hairline Split Card) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 bg-white rounded-2xl border border-[#E4DCCB] divide-y lg:divide-y-0 lg:divide-x divide-[#E4DCCB] overflow-hidden">
        {/* Left: Meal Session Breakdown */}
        <div className="lg:col-span-7 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-black font-heading text-[#181A18]">
                Daily Meal Dispatch
              </h3>
              <span className="text-[11px] font-mono font-bold text-[#6B726C]">
                {formattedHeaderDate}
              </span>
              {manualMealCount > 0 && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black">
                  +{manualMealCount} Manual/Bulk
                </span>
              )}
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

          <div className="space-y-3">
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
        <div className="lg:col-span-5 p-5 space-y-3 bg-[#FFFEFA]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black font-heading text-[#181A18]">
              Delivery Status
            </h3>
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

      {/* 4B. RENEWING WITHIN 7 DAYS (Full-Width Compact Grid — Zero Vertical Hole) */}
      {upcomingRenewals.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#EAE6DF] p-4 sm:p-5 shadow-[0_2px_10px_rgba(19,78,38,0.03)] space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#B45309] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Renewing Within 7 Days ({upcomingRenewals.length})</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('customer-plans')}
              className="text-xs font-bold text-[#134E26] hover:text-[#EA7317] flex items-center gap-1 cursor-pointer"
            >
              <span>View All Plans</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
            {upcomingRenewals.slice(0, 12).map((r) => (
              <button
                key={r.customerKey}
                type="button"
                onClick={() =>
                  onOpenSubscriberDetails
                    ? onOpenSubscriberDetails(r)
                    : onNavigate('customer-plans')
                }
                className="flex items-center justify-between gap-2 text-left text-[11px] font-bold bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] px-3 py-2 rounded-xl hover:border-[#B45309] hover:bg-[#FEF3C7] cursor-pointer transition-colors"
              >
                <span className="truncate">{formatTitleCase(r.name)}</span>
                <span className="shrink-0 text-[10px] font-black px-1.5 py-0.5 rounded bg-white/80 text-[#B45309] border border-[#FCD34D]">
                  {r.expiry.badgeLabel}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 5. TODAY'S MEAL PREVIEW & ACTIVE SUBSCRIPTIONS (Unified Hairline Split Card) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 bg-white rounded-2xl border border-[#E4DCCB] divide-y lg:divide-y-0 lg:divide-x divide-[#E4DCCB] overflow-hidden">
        {/* Left: Breakfast | Lunch | Dinner Menu Strip */}
        <div className="p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              {(['breakfast', 'lunch', 'dinner'] as const).map((meal) => (
                <button
                  key={meal}
                  type="button"
                  onClick={() => setPreviewMeal(meal)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black capitalize transition-all cursor-pointer ${
                    previewMeal === meal
                      ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]'
                      : 'bg-[#FBF7EE] text-[#6B726C] hover:text-[#181A18] border border-[#EAE6DF]'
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
                className="rounded-xl border border-[#EAE6DF] bg-[#FBF7EE]/70 overflow-hidden"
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
        <div className="p-5 space-y-3 bg-[#FFFEFA]">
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

          {/* Mobile Card View for Active Subscriptions */}
          <div className="space-y-2 sm:hidden">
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
                <button
                  key={sub.customerKey}
                  type="button"
                  onClick={() =>
                    onOpenSubscriberDetails
                      ? onOpenSubscriberDetails(sub)
                      : onNavigate('customer-plans')
                  }
                  className="w-full text-left p-3 rounded-xl border border-[#EAE6DF] bg-[#FBF7EE]/70 space-y-1.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#181A18] truncate">
                      {formatTitleCase(sub.name)}
                    </span>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${statusTone}`}>
                      {statusStr}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#525B55]">
                    <span>{sub.currentPlan.name} • {startFormatted}</span>
                    <span className="font-bold text-[#0B261A] truncate">
                      {execName ? formatTitleCase(execName) : 'Unassigned'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:block overflow-x-auto rounded-xl border border-[#EAE6DF]">
            <table className="w-full text-xs text-left table-auto border-collapse min-w-[680px]">
              <thead className="bg-[#FBF7EE]">
                <tr className="border-b border-[#EAE6DF] text-[10px] uppercase tracking-wider text-[#6B726C]">
                  <th className="py-2 px-2.5 font-black">Customer</th>
                  <th className="py-2 px-2 font-black whitespace-nowrap">Plan</th>
                  <th className="py-2 px-2 font-black whitespace-nowrap">Start</th>
                  <th className="py-2 px-2 font-black whitespace-nowrap">Executive</th>
                  <th className="py-2 px-2.5 font-black text-right whitespace-nowrap">Status</th>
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
                      onClick={() =>
                        onOpenSubscriberDetails
                          ? onOpenSubscriberDetails(sub)
                          : onNavigate('customer-plans')
                      }
                      className="hover:bg-[#FBF7EE] cursor-pointer transition-colors"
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
