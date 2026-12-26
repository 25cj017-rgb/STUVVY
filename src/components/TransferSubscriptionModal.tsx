'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  ArrowLeftRight,
  User,
  Phone,
  MapPin,
  Utensils,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { formatDisplayDate, parseDateFlexible, formatTitleCase } from '@/utils/subscriptionUtils';
import type { SubscriptionTransferRecord } from '@/utils/transferUtils';

export interface TransferSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'admin' | 'customer';
  customer: {
    name: string;
    mobile: string;
    planName: string;
    startDate: string;
    endDate: string;
    address: string;
    locality?: string;
    requestedMeals?: string[];
    assignedExecName?: string | null;
  } | null;
  onSuccess: (record: SubscriptionTransferRecord, message: string) => void;
}

const PLAN_OPTIONS = ['Monthly', 'Weekly', 'Daily', 'Stuvvy 3+1 Meal Pass'];
const MEAL_OPTIONS = ['Breakfast', 'Lunch', 'Dinner'] as const;

function normalizePlanChoice(planName?: string): string {
  const lower = (planName || '').toLowerCase();
  if (lower.includes('3+1')) return 'Stuvvy 3+1 Meal Pass';
  if (lower.includes('week')) return 'Weekly';
  if (lower.includes('day') || lower.includes('daily')) return 'Daily';
  return 'Monthly';
}

function toInputIsoDate(dateStr?: string): string {
  if (!dateStr) return new Date().toISOString().slice(0, 10);
  const d = parseDateFlexible(dateStr);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const TransferSubscriptionModal: React.FC<TransferSubscriptionModalProps> = ({
  isOpen,
  onClose,
  mode = 'admin',
  customer,
  onSuccess,
}) => {
  const [toName, setToName] = useState('');
  const [toMobile, setToMobile] = useState('');
  const [toPlan, setToPlan] = useState('Monthly');
  const [toMeals, setToMeals] = useState<string[]>(['Breakfast', 'Lunch', 'Dinner']);
  const [toAddress, setToAddress] = useState('');
  const [toLocality, setToLocality] = useState('');
  const [startMode, setStartMode] = useState<'remaining' | 'fresh'>('remaining');
  const [customStartDate, setCustomStartDate] = useState('');
  const [preservePauses, setPreservePauses] = useState(true);
  const [keepAssignedExec, setKeepAssignedExec] = useState(true);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen || !customer) return;
    setToName('');
    setToMobile('');
    setToPlan(normalizePlanChoice(customer.planName));
    setToMeals(
      customer.requestedMeals && customer.requestedMeals.length > 0
        ? [...customer.requestedMeals]
        : ['Breakfast', 'Lunch', 'Dinner']
    );
    setToAddress(customer.address || '');
    setToLocality(customer.locality || '');
    setStartMode('remaining');
    setCustomStartDate(toInputIsoDate(customer.startDate));
    setPreservePauses(true);
    setKeepAssignedExec(true);
    setReason('');
    setErrorMsg('');
  }, [isOpen, customer]);

  if (!isOpen || !customer) return null;

  const toggleMeal = (meal: string) => {
    setToMeals((prev) => {
      if (prev.includes(meal)) {
        if (prev.length === 1) return prev; // keep at least 1 meal
        return prev.filter((m) => m !== meal);
      }
      return [...prev, meal];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMob = toMobile.replace(/\D/g, '').slice(-10);
    if (!toName.trim()) {
      setErrorMsg('Please enter the recipient full name.');
      return;
    }
    if (cleanMob.length !== 10) {
      setErrorMsg('Please enter a valid 10-digit recipient mobile number.');
      return;
    }
    if (!toAddress.trim()) {
      setErrorMsg('Please enter the delivery address.');
      return;
    }
    if (toMeals.length === 0) {
      setErrorMsg('Please select at least one meal.');
      return;
    }

    const effectiveStartDate =
      startMode === 'remaining'
        ? toInputIsoDate(customer.startDate)
        : customStartDate || new Date().toISOString().slice(0, 10);

    try {
      setSubmitting(true);
      setErrorMsg('');
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (mode === 'admin') {
        headers['x-admin-pin'] = '8825';
      }
      const res = await fetch('/api/subscription-transfers', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          performedBy: mode,
          fromName: customer.name,
          fromMobile: customer.mobile,
          fromPlan: customer.planName,
          fromRequestedMeals: customer.requestedMeals,
          fromAddress: customer.address,
          fromLocality: customer.locality,
          fromStartDate: toInputIsoDate(customer.startDate),
          fromEndDate: toInputIsoDate(customer.endDate),
          toName: toName.trim(),
          toMobile: cleanMob,
          toPlan,
          toRequestedMeals: toMeals,
          toAddress: toAddress.trim(),
          toLocality: toLocality.trim(),
          toStartDate: effectiveStartDate,
          preserveRemainingDays: startMode === 'remaining',
          preservePauses: startMode === 'remaining' ? preservePauses : false,
          keepAssignedExec,
          reason: reason.trim() || 'Subscription transferred at customer request',
          transferredBy: mode === 'admin' ? 'Stuvvy Admin' : `Customer (${customer.name})`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.record) {
        onSuccess(data.record, data.message || 'Subscription transferred!');
      } else {
        setErrorMsg(data.error || 'Could not complete subscription transfer.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while transferring subscription.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/40 backdrop-blur-sm flex items-center justify-center pt-[max(8px,env(safe-area-inset-top))] pb-[max(8px,env(safe-area-inset-bottom))] px-2.5 sm:p-4">
      <div className="bg-white rounded-2xl border border-[#E4D9C5] shadow-2xl w-full max-w-xl overflow-hidden text-left flex flex-col max-h-[calc(100dvh-16px-env(safe-area-inset-top)-env(safe-area-inset-bottom))]">
        {/* Header (Light Pastel) */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 bg-gradient-to-r from-[#EDF7F0] to-[#FEF7E4] text-[#1A3B2A] border-b border-[#CBE2D3] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FEF0C7] border border-[#E6C26B] text-[#6E470A] mb-1">
              <ArrowLeftRight className="w-3 h-3" />
              <span>Subscription Transfer</span>
            </div>
            <h3 className="text-lg sm:text-xl font-black font-heading text-[#144D2E] leading-snug">
              {mode === 'customer'
                ? 'Transfer Your Subscription'
                : `Transfer ${formatTitleCase(customer.name)}'s Plan`}
            </h3>
            <p className="text-[11px] text-[#456352] mt-0.5">
              {mode === 'customer'
                ? 'Pass your active subscription, remaining days, or meal details to someone else instead of cancelling.'
                : 'Move this active subscription to another person instead of cancelling.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white hover:bg-[#DCF2E3] border border-[#C6E1CF] text-[#1A3B2A] flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close transfer modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 min-h-0">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Current Subscriber Card */}
          <div className="p-3.5 rounded-2xl bg-[#F2E9D5] border border-[#E4D9C5] text-xs space-y-1.5">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#525B55]">
              Transferring From
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-black text-[#0B261A] text-sm">{formatTitleCase(customer.name)}</span>
                <span className="ml-2 font-mono text-[11px] text-[#525B55]">+91 {customer.mobile}</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#E4D9C5] text-[#0B261A] font-extrabold text-[11px]">
                {customer.planName}
              </span>
            </div>
            <div className="text-[11px] text-[#525B55] flex flex-wrap gap-x-3 gap-y-0.5">
              <span>
                Validity: <strong>{formatDisplayDate(parseDateFlexible(customer.startDate))}</strong> →{' '}
                <strong>{formatDisplayDate(parseDateFlexible(customer.endDate))}</strong>
              </span>
              {customer.assignedExecName && (
                <span>Exec: <strong>{customer.assignedExecName}</strong></span>
              )}
            </div>
          </div>

          {/* Recipient Name & Mobile */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-[#525B55] mb-1">
                New Recipient Name *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#525B55] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={toName}
                  onChange={(e) => setToName(e.target.value)}
                  placeholder="Recipient full name"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-xs font-bold text-[#181A18] outline-none focus:border-[#82CAA0]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-[#525B55] mb-1">
                Recipient Mobile Number *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#525B55] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  value={toMobile}
                  onChange={(e) => setToMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit mobile"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-xs font-mono font-bold text-[#181A18] outline-none focus:border-[#82CAA0]"
                />
              </div>
            </div>
          </div>

          {/* Plan Type & Meal Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-[#525B55] mb-1">
                Plan Type (Weekly / Monthly / Daily)
              </label>
              <div className="relative">
                <Sparkles className="w-4 h-4 text-[#D49B35] absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={toPlan}
                  onChange={(e) => setToPlan(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-xs font-bold text-[#181A18] outline-none focus:border-[#82CAA0]"
                >
                  {PLAN_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-[#525B55] mb-1">
                Area / Locality
              </label>
              <input
                type="text"
                value={toLocality}
                onChange={(e) => setToLocality(e.target.value)}
                placeholder="e.g. Saravanampatti"
                className="w-full px-3 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-xs font-bold text-[#181A18] outline-none focus:border-[#82CAA0]"
              />
            </div>
          </div>

          {/* Meals Included Checkboxes */}
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-[#525B55] mb-1.5 flex items-center gap-1.5">
              <Utensils className="w-3.5 h-3.5 text-[#0B261A]" />
              <span>Meal Details (Select Meals to Deliver)</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {MEAL_OPTIONS.map((meal) => {
                const selected = toMeals.includes(meal);
                return (
                  <button
                    key={meal}
                    type="button"
                    onClick={() => toggleMeal(meal)}
                    className={`py-2 px-3 rounded-xl border text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      selected
                        ? 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0]'
                        : 'bg-[#FAF8F2] text-[#4D6155] border-[#E4DCCB]'
                    }`}
                  >
                    <CheckCircle2 className={`w-3.5 h-3.5 ${selected ? 'text-[#227347]' : 'text-zinc-300'}`} />
                    <span>{meal}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Delivery Address */}
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-[#525B55] mb-1 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#0B261A]" />
              <span>Delivery Address *</span>
            </label>
            <textarea
              rows={2}
              required
              value={toAddress}
              onChange={(e) => setToAddress(e.target.value)}
              placeholder="Recipient complete delivery address..."
              className="w-full px-3 py-2 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-xs font-semibold text-[#181A18] outline-none focus:border-[#82CAA0]"
            />
          </div>

          {/* Validity Mode & Schedule Options */}
          <div className="p-3.5 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-3 text-xs">
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#0B261A]">
              <Calendar className="w-3.5 h-3.5" />
              <span>Validity &amp; Continuity Options</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStartMode('remaining')}
                className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                  startMode === 'remaining'
                    ? 'bg-[#ECFDF5] border-[#82CAA0] text-[#0B261A]'
                    : 'bg-white border-[#E4D9C5] text-[#525B55]'
                }`}
              >
                <div className="font-black text-xs">Continue Remaining Days</div>
                <div className="text-[10px] opacity-85 mt-0.5">
                  Keeps original start ({formatDisplayDate(parseDateFlexible(customer.startDate))})
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStartMode('fresh');
                  setCustomStartDate(new Date().toISOString().slice(0, 10));
                }}
                className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                  startMode === 'fresh'
                    ? 'bg-[#ECFDF5] border-[#82CAA0] text-[#0B261A]'
                    : 'bg-white border-[#E4D9C5] text-[#525B55]'
                }`}
              >
                <div className="font-black text-xs">Set Custom Start Date</div>
                <div className="text-[10px] opacity-85 mt-0.5">
                  Start cycle from selected date
                </div>
              </button>
            </div>

            {startMode === 'fresh' && (
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#525B55] mb-1">
                  New Plan Start Date
                </label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white border border-[#E4D9C5] text-xs font-bold text-[#181A18]"
                />
              </div>
            )}

            <div className="space-y-1.5 pt-1">
              {startMode === 'remaining' && (
                <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-[#1A1F1C]">
                  <input
                    type="checkbox"
                    checked={preservePauses}
                    onChange={(e) => setPreservePauses(e.target.checked)}
                    className="w-4 h-4 accent-[#0B261A]"
                  />
                  <span>Carry over paused dates &amp; extension days</span>
                </label>
              )}
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-[#1A1F1C]">
                <input
                  type="checkbox"
                  checked={keepAssignedExec}
                  onChange={(e) => setKeepAssignedExec(e.target.checked)}
                  className="w-4 h-4 accent-[#0B261A]"
                />
                <span>Keep assigned delivery executive ({customer.assignedExecName || 'if assigned'})</span>
              </label>
            </div>
          </div>

          {/* Transfer Note */}
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-[#525B55] mb-1">
              Transfer Note (Optional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Transferred remaining meals to friend/colleague"
              className="w-full px-3 py-2 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-xs font-semibold text-[#181A18] outline-none focus:border-[#82CAA0]"
            />
          </div>

          {/* Footer Buttons inside Form */}
          <div className="pt-2 border-t border-[#F2E9D5] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-bold text-[#181A18] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] disabled:opacity-50 text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#227347]" />
              <span>{submitting ? 'Transferring...' : 'Confirm Transfer'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
