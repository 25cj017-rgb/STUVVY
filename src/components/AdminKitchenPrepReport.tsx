'use client';

import React, { useState, useMemo } from 'react';
import {
  ChefHat,
  Printer,
  Download,
  Sun,
  Coffee,
  Utensils,
  Moon,
  ShieldCheck,
  AlertCircle,
  PauseCircle,
} from 'lucide-react';
import { evaluateOperationalEligibility } from '@/utils/operationalEligibility';
import type { CustomerPauseState } from '@/lib/pauseStorage';
import type { SubscriptionCancellationRecord } from '@/lib/cancellationStorage';
import type { RegistrationStatusOverride } from '@/utils/operationalEligibility';
import { formatStandardDate, formatTitleCase, parseDateFlexible } from '@/utils/subscriptionUtils';
import { isSundayDate, MealSession } from '@/utils/mealScheduleUtils';
import { makeCustomerKey, areCustomerNamesMatching } from '@/utils/customerMatching';

interface AdminKitchenPrepReportProps {
  baseDateIso: string; // usually selectedDate; report defaults to baseDateIso + 1 day (Tomorrow)
  rawSubmissions: any[];
  customerPauseStates: Record<string, CustomerPauseState>;
  cancellationRecords: Record<string, SubscriptionCancellationRecord>;
  registrationOverrides?: Record<string, RegistrationStatusOverride>;
  getAssignedExecName: (name: string, mobile: string) => string | null;
}

function addOneDayIso(baseIso: string): string {
  const d = parseDateFlexible(baseIso);
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const AdminKitchenPrepReport: React.FC<AdminKitchenPrepReportProps> = ({
  baseDateIso,
  rawSubmissions,
  customerPauseStates,
  cancellationRecords,
  registrationOverrides = {},
  getAssignedExecName,
}) => {
  const [prepDateIso, setPrepDateIso] = useState<string>(() => addOneDayIso(baseDateIso));
  const [mealFilter, setMealFilter] = useState<'ALL' | MealSession>('ALL');

  const isSunday = useMemo(() => isSundayDate(prepDateIso), [prepDateIso]);

  const report = useMemo(() => {
    const mealRows: Array<{
      customerKey: string;
      customerName: string;
      mobile: string;
      locality: string;
      planName: string;
      mealSession: MealSession;
      quantity: number;
      allMealsLabel: string;
      specialInstructions: string;
      executiveName: string;
    }> = [];

    const seenCustomerMeal = new Set<string>();
    const eligibleSubscribersSet = new Set<string>();
    const excludedPendingSet = new Set<string>();
    const excludedFutureSet = new Set<string>();
    const excludedPausedSet = new Set<string>();

    // Deduplicate latest row per customer mobile+plan while keeping exact eligibility checks
    for (const sub of rawSubmissions || []) {
      const cleanMob = String(sub.mobileNo || '').replace(/\D/g, '').slice(-10);
      if (!cleanMob) continue;
      const key = makeCustomerKey(sub.name, cleanMob);
      const cancelRec =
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

      const elig = evaluateOperationalEligibility({
        row: sub,
        targetDateIso: prepDateIso,
        pauseState: customerPauseStates[cleanMob],
        isCancelledRecord: Boolean(cancelRec && cancelRec.status === 'cancelled'),
        override: regOv,
      });

      if (!elig.isOperationallyEligible) {
        if (!elig.isPaymentVerified || !elig.isSubscriptionActivated) {
          excludedPendingSet.add(key);
        } else if (elig.isFutureStart) {
          excludedFutureSet.add(key);
        }
        continue;
      }

      if (elig.pausedMealsOnDate.length > 0 && elig.activeMealsOnDate.length === 0) {
        excludedPausedSet.add(key);
      }

      const execName = getAssignedExecName(sub.name, cleanMob) || 'Unassigned';
      const instructionsParts: string[] = [];
      if (sub.review && !sub.review.toLowerCase().includes('already')) {
        instructionsParts.push(String(sub.review).trim());
      }
      if (sub.hasInsulatedLunchBox) {
        instructionsParts.push('Insulated Tiffin Box');
      }
      const instructions = instructionsParts.join(' • ') || 'Standard Home-Style Prep';

      for (const session of elig.activeMealsOnDate) {
        const uniq = `${key}__${session}`;
        if (seenCustomerMeal.has(uniq)) continue;
        seenCustomerMeal.add(uniq);
        eligibleSubscribersSet.add(key);

        mealRows.push({
          customerKey: key,
          customerName: sub.name,
          mobile: cleanMob,
          locality: sub.locality || 'Coimbatore',
          planName: sub.plan || 'Monthly Plan',
          mealSession: session,
          quantity: 1,
          allMealsLabel: (sub.requestedMeals || ['Breakfast', 'Lunch', 'Dinner']).join(' + '),
          specialInstructions: instructions,
          executiveName: execName,
        });
      }
    }

    const breakfastRows = mealRows.filter((r) => r.mealSession === 'Breakfast');
    const lunchRows = mealRows.filter((r) => r.mealSession === 'Lunch');
    const dinnerRows = mealRows.filter((r) => r.mealSession === 'Dinner');

    return {
      mealRows,
      breakfastQty: breakfastRows.length,
      lunchQty: lunchRows.length,
      dinnerQty: dinnerRows.length,
      totalQty: mealRows.length,
      eligibleSubscribersCount: eligibleSubscribersSet.size,
      excludedPendingCount: excludedPendingSet.size,
      excludedFutureCount: excludedFutureSet.size,
      excludedPausedCount: excludedPausedSet.size,
    };
  }, [rawSubmissions, prepDateIso, customerPauseStates, cancellationRecords, registrationOverrides, getAssignedExecName]);

  const visibleRows = useMemo(() => {
    if (mealFilter === 'ALL') return report.mealRows;
    return report.mealRows.filter((r) => r.mealSession === mealFilter);
  }, [report.mealRows, mealFilter]);

  const handleExportCsv = () => {
    const headers = [
      'Prep Date',
      'Meal Category',
      'Customer Name',
      'Mobile',
      'Area',
      'Meal Plan',
      'Meal Selection',
      'Quantity',
      'Special Instructions',
      'Assigned Executive',
    ];
    const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = visibleRows.map((r) =>
      [
        esc(formatStandardDate(prepDateIso)),
        esc(r.mealSession),
        esc(formatTitleCase(r.customerName)),
        esc(r.mobile),
        esc(r.locality),
        esc(r.planName),
        esc(r.allMealsLabel),
        esc(r.quantity),
        esc(r.specialInstructions),
        esc(r.executiveName),
      ].join(',')
    );
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Stuvvy_Kitchen_Prep_${prepDateIso}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 text-left">
      <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider bg-[#EAF7EE] text-[#134E26] px-2.5 py-0.5 rounded-full border border-[#C9E7D2]">
              Payment-Verified Preparation Schedule
            </span>
            <h2 className="text-xl font-black font-heading text-zinc-950 mt-1.5 flex items-center gap-2">
              <ChefHat className="w-5 h-5 text-[#134E26]" />
              <span>Kitchen Preparation Report</span>
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Preparation quantities for <strong>{formatStandardDate(prepDateIso)}</strong>
              {isSunday ? ' (Sunday: Lunch Only)' : ''}. Includes only payment-verified, activated, unpaused subscribers.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap print:hidden">
            <input
              type="date"
              aria-label="Preparation date"
              value={prepDateIso}
              onChange={(e) => setPrepDateIso(e.target.value)}
              className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-black"
            />
            <button
              type="button"
              onClick={() => setPrepDateIso(addOneDayIso(baseDateIso))}
              className="px-3 py-2 rounded-xl bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] text-xs font-black cursor-pointer"
            >
              Tomorrow
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-black flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Sheet</span>
            </button>
          </div>
        </div>

        {/* Eligibility Transparency Strip */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{report.eligibleSubscribersCount} Verified Active Subscribers</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>{report.excludedPendingCount} Unpaid / Pending Excluded</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200">
            <PauseCircle className="w-3.5 h-3.5" />
            <span>{report.excludedPausedCount} Full-Day Paused • {report.excludedFutureCount} Future-Start Excluded</span>
          </span>
        </div>

        {isSunday && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950 flex items-center gap-2">
            <Sun className="w-4 h-4 text-amber-700 shrink-0" />
            <span>Sunday Rule Active: Breakfast and Dinner quantities are 0. Only Lunch boxes are prepared on Sundays.</span>
          </div>
        )}

        {/* 4 Quantity Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-zinc-50 border border-[#EAE6DF]">
            <span className="text-[10px] font-black uppercase text-zinc-500 flex items-center gap-1">
              <Coffee className="w-3.5 h-3.5 text-[#134E26]" />
              <span>Breakfast Qty</span>
            </span>
            <span className="text-2xl font-black font-heading text-zinc-950 mt-1 block">
              {report.breakfastQty}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-zinc-50 border border-[#EAE6DF]">
            <span className="text-[10px] font-black uppercase text-zinc-500 flex items-center gap-1">
              <Utensils className="w-3.5 h-3.5 text-[#134E26]" />
              <span>Lunch Qty</span>
            </span>
            <span className="text-2xl font-black font-heading text-zinc-950 mt-1 block">
              {report.lunchQty}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-zinc-50 border border-[#EAE6DF]">
            <span className="text-[10px] font-black uppercase text-zinc-500 flex items-center gap-1">
              <Moon className="w-3.5 h-3.5 text-[#134E26]" />
              <span>Dinner Qty</span>
            </span>
            <span className="text-2xl font-black font-heading text-zinc-950 mt-1 block">
              {report.dinnerQty}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-[#EAF7EE] border border-[#C9E7D2]">
            <span className="text-[10px] font-black uppercase text-[#1A5D30] block">
              Total Preparation Qty
            </span>
            <span className="text-2xl font-black font-heading text-[#102A18] mt-1 block">
              {report.totalQty} Boxes
            </span>
          </div>
        </div>

        {/* Meal Category Filter Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap print:hidden">
          {(['ALL', 'Breakfast', 'Lunch', 'Dinner'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMealFilter(m)}
              className={`px-3.5 py-2 rounded-xl text-xs font-black border cursor-pointer ${
                mealFilter === m
                  ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                  : 'bg-zinc-50 text-zinc-700 border-zinc-200'
              }`}
            >
              {m === 'ALL'
                ? `All Meals (${report.totalQty})`
                : m === 'Breakfast'
                ? `Breakfast (${report.breakfastQty})`
                : m === 'Lunch'
                ? `Lunch (${report.lunchQty})`
                : `Dinner (${report.dinnerQty})`}
            </button>
          ))}
        </div>

        {/* Desktop Table */}
        {visibleRows.length === 0 ? (
          <div className="py-10 text-center text-xs font-bold text-zinc-500">
            No confirmed meals to prepare for {formatStandardDate(prepDateIso)} under this filter.
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto border border-[#EAE6DF] rounded-2xl">
              <table className="w-full text-xs text-left border-collapse table-fixed min-w-[880px]">
                <thead className="bg-[#FAF9F6] text-[10px] font-black uppercase tracking-wider text-zinc-600 border-b border-[#EAE6DF]">
                  <tr>
                    <th className="py-3 px-4 w-[11%]">Meal</th>
                    <th className="py-3 px-4 w-[23%]">Customer</th>
                    <th className="py-3 px-4 w-[22%]">Selection &amp; Plan</th>
                    <th className="py-3 px-3 w-[7%] text-center">Qty</th>
                    <th className="py-3 px-4 w-[22%]">Special Instructions</th>
                    <th className="py-3 px-4 w-[15%]">Rider</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {visibleRows.map((r, i) => (
                    <tr key={`${r.customerKey}-${r.mealSession}-${i}`} className="align-top hover:bg-zinc-50/70">
                      <td className="py-3 px-4 font-black text-[#134E26] whitespace-nowrap">{r.mealSession}</td>
                      <td className="py-3 px-4">
                        <div className="font-black text-zinc-950 truncate">{formatTitleCase(r.customerName)}</div>
                        <div className="text-[11px] font-mono text-zinc-500 tabular-nums">+91 {r.mobile} • {r.locality}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-zinc-900">{r.allMealsLabel}</div>
                        <div className="text-[11px] text-zinc-500">{r.planName}</div>
                      </td>
                      <td className="py-3 px-3 font-black text-zinc-950 text-center tabular-nums whitespace-nowrap">{r.quantity}</td>
                      <td className="py-3 px-4 text-zinc-700 break-words">{r.specialInstructions}</td>
                      <td className="py-3 px-4 font-bold text-zinc-800">{r.executiveName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-2.5">
              {visibleRows.map((r, i) => (
                <div
                  key={`m-${r.customerKey}-${r.mealSession}-${i}`}
                  className="p-3.5 rounded-2xl border border-[#EAE6DF] bg-zinc-50/60 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-zinc-950">{formatTitleCase(r.customerName)}</span>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E]">
                      {r.mealSession} • Qty {r.quantity}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-600">
                    +91 {r.mobile} • {r.locality} • {r.planName}
                  </div>
                  <div className="text-[11px] font-semibold text-zinc-700">
                    {r.specialInstructions} • Rider: {r.executiveName}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
