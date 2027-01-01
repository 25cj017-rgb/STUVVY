'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  calculatePlanModificationQuote,
  parseDateFlexible,
} from '@/utils/subscriptionUtils';
import type { MealDeliveryLocations, MealLocationSlot } from '@/utils/operationalEligibility';

export interface EditableSubscriptionDraft {
  name: string;
  mobile: string;
  email?: string;
  dob?: string;
  locality?: string;
  address?: string;
  secondaryAddress?: string;
  sameLocationForAllMeals?: boolean;
  mealDeliveryLocations?: MealDeliveryLocations;
  planName: string;
  requestedMeals: string[];
  startDate?: string;
  paymentAmount?: string;
  paymentState?: string;
  subscriptionState?: string;
  paymentMethod?: string;
  paymentReference?: string;
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
  adminRemarks?: string;
  referredByGym?: boolean;
  gymName?: string;
  gymLocation?: string;
  restDay?: string;
}

interface AdminEditSubscriptionModalProps {
  isOpen: boolean;
  draft: EditableSubscriptionDraft | null;
  onClose: () => void;
  onSaved: (message: string) => Promise<void> | void;
  onShowToast: (msg: string) => void;
}

const PLAN_OPTIONS = [
  'Monthly Plan',
  'Weekly Plan',
  'Daily Plan',
  'Stuvvy 3+1 Meal Pass',
  'STUVVY PRO',
  'STUVVY PRO Trial Bowl',
];

function toIsoDate(raw?: string): string {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const d = parseDateFlexible(raw);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const AdminEditSubscriptionModal: React.FC<AdminEditSubscriptionModalProps> = ({
  isOpen,
  draft,
  onClose,
  onSaved,
  onShowToast,
}) => {
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [locality, setLocality] = useState('');
  const [address, setAddress] = useState('');
  const [secondaryAddress, setSecondaryAddress] = useState('');
  const [sameLocationForAllMeals, setSameLocationForAllMeals] = useState(true);
  const [mealDeliveryLocations, setMealDeliveryLocations] = useState<MealDeliveryLocations>({
    Breakfast: 'Primary',
    Lunch: 'Secondary',
    Dinner: 'Primary',
  });

  const [planName, setPlanName] = useState('Monthly Plan');
  const [requestedMeals, setRequestedMeals] = useState<Array<'Breakfast' | 'Lunch' | 'Dinner'>>([
    'Breakfast',
    'Lunch',
    'Dinner',
  ]);
  const [startDate, setStartDate] = useState('');
  const [includeBox, setIncludeBox] = useState(false);
  const [boxDeposit, setBoxDeposit] = useState(699);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentState, setPaymentState] = useState('payment_verified');
  const [subscriptionState, setSubscriptionState] = useState('active');
  const [paymentMethod, setPaymentMethod] = useState('UPI QR');
  const [paymentReference, setPaymentReference] = useState('');
  const [adminRemarks, setAdminRemarks] = useState('');
  const [notifyCustomer, setNotifyCustomer] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen || !draft) return;
    setErrorMsg('');
    setName(draft.name || '');
    setMobile((draft.mobile || '').replace(/\D/g, '').slice(-10));
    setEmail(draft.email || '');
    setDob(draft.dob || '');
    setLocality(draft.locality || '');
    setAddress(draft.address || '');
    const sec = draft.secondaryAddress || '';
    setSecondaryAddress(sec);
    const hasSplit = draft.sameLocationForAllMeals === false || Boolean(sec.trim());
    setSameLocationForAllMeals(!hasSplit);
    setMealDeliveryLocations(
      draft.mealDeliveryLocations || {
        Breakfast: 'Primary',
        Lunch: sec.trim() ? 'Secondary' : 'Primary',
        Dinner: 'Primary',
      }
    );

    const matchedPlan =
      PLAN_OPTIONS.find((p) => p.toLowerCase() === String(draft.planName || '').trim().toLowerCase()) ||
      draft.planName ||
      'Monthly Plan';
    setPlanName(matchedPlan);

    const mealsNorm: Array<'Breakfast' | 'Lunch' | 'Dinner'> = [];
    for (const m of draft.requestedMeals || ['Breakfast', 'Lunch', 'Dinner']) {
      if (/break/i.test(m) && !mealsNorm.includes('Breakfast')) mealsNorm.push('Breakfast');
      if (/lunch/i.test(m) && !mealsNorm.includes('Lunch')) mealsNorm.push('Lunch');
      if (/din/i.test(m) && !mealsNorm.includes('Dinner')) mealsNorm.push('Dinner');
    }
    setRequestedMeals(mealsNorm.length > 0 ? mealsNorm : ['Breakfast', 'Lunch', 'Dinner']);
    setStartDate(toIsoDate(draft.startDate));
    setIncludeBox(Boolean(draft.hasInsulatedLunchBox || (draft.lunchBoxDeposit && draft.lunchBoxDeposit > 0)));
    setBoxDeposit(Number(draft.lunchBoxDeposit || 699) || 699);
    setPaymentAmount(String(draft.paymentAmount || '').replace(/[^\d]/g, '') || '');
    setPaymentState(draft.paymentState || 'payment_verified');
    setSubscriptionState(draft.subscriptionState || 'active');
    setPaymentMethod(draft.paymentMethod || 'UPI QR');
    setPaymentReference(draft.paymentReference || '');
    setAdminRemarks(draft.adminRemarks || '');
    setNotifyCustomer(true);
  }, [isOpen, draft]);

  const quote = useMemo(() => {
    if (!draft) return null;
    return calculatePlanModificationQuote({
      currentPlanName: draft.planName,
      currentMealsCount: draft.requestedMeals?.length || 3,
      currentPaidAmount: draft.paymentAmount || 0,
      newPlanName: planName,
      newMealsCount: requestedMeals.length,
      includeBoxDeposit: includeBox,
      boxDeposit,
    });
  }, [draft, planName, requestedMeals.length, includeBox, boxDeposit]);

  if (!isOpen || !draft || !quote) return null;

  const toggleMeal = (meal: 'Breakfast' | 'Lunch' | 'Dinner') => {
    setRequestedMeals((prev) => {
      if (prev.includes(meal)) {
        if (prev.length === 1) return prev;
        return prev.filter((m) => m !== meal);
      }
      return [...prev, meal];
    });
  };

  const applyQuickMeals = (count: 1 | 2 | 3) => {
    if (count === 1) setRequestedMeals(['Lunch']);
    else if (count === 2) setRequestedMeals(['Lunch', 'Dinner']);
    else setRequestedMeals(['Breakfast', 'Lunch', 'Dinner']);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanMob = mobile.replace(/\D/g, '').slice(-10);
    if (!name.trim() || cleanMob.length < 10) {
      setErrorMsg('Please enter a valid full name and 10-digit mobile number.');
      return;
    }
    if (!sameLocationForAllMeals && !secondaryAddress.trim()) {
      setErrorMsg('Please enter Address 2 (Office / Second Location) or switch back to Same Location.');
      return;
    }

    const planChanged =
      String(draft.planName || '').trim().toLowerCase() !== planName.trim().toLowerCase() ||
      (draft.requestedMeals || []).join(',') !== requestedMeals.join(',');

    setSaving(true);
    try {
      const res = await fetch('/api/registrations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': '8825',
        },
        body: JSON.stringify({
          action: 'admin_edit_subscription',
          originalCustomerName: draft.name,
          originalCustomerMobile: draft.mobile,
          customerName: name.trim(),
          customerMobile: cleanMob,
          email: email.trim(),
          dob: dob.trim(),
          locality: locality.trim(),
          address: address.trim(),
          secondaryAddress: sameLocationForAllMeals ? '' : secondaryAddress.trim(),
          sameLocationForAllMeals,
          mealDeliveryLocations: sameLocationForAllMeals ? undefined : mealDeliveryLocations,
          planName,
          requestedMeals,
          startDate,
          paymentAmount: paymentAmount.trim() || String(quote.newTotalAmount),
          hasInsulatedLunchBox: includeBox,
          lunchBoxDeposit: includeBox ? boxDeposit : 0,
          paymentState,
          subscriptionState,
          paymentMethod,
          paymentReference: paymentReference.trim(),
          previousPlan: planChanged ? draft.planName : undefined,
          subscriberType: planChanged ? quote.modificationKind : undefined,
          adminRemarks: adminRemarks.trim(),
          notifyCustomer,
          modificationSummary: planChanged
            ? `${draft.planName} (${(draft.requestedMeals || []).length}m) -> ${planName} (${requestedMeals.length}m) • ₹${paymentAmount || quote.newTotalAmount}`
            : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || 'Could not save changes.');
        return;
      }
      onShowToast(json.message || 'Subscriber plan & details updated!');
      await onSaved(json.message || 'Updated successfully');
      onClose();
    } catch {
      setErrorMsg('Network error while saving changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSave}
        className="bg-white rounded-3xl max-w-2xl w-full border border-[#E4D9C5] shadow-2xl overflow-hidden text-left my-auto max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#FBF7EE] border-b border-[#E4D9C5] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#144D2E] text-white flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-[#144D2E]">
                Admin Direct Editor &amp; Post-Payment Plan Changer
              </div>
              <h3 className="text-lg font-black font-heading text-[#0B261A]">
                Edit {draft.name} (+91 {draft.mobile})
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-[#E4D9C5] text-[#525B55] hover:text-[#0B261A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 font-bold">
              {errorMsg}
            </div>
          )}

          {/* Section 1: Plan & Meals Immediate Modification */}
          <div className="p-4 rounded-2xl bg-[#EFF7F1] border border-[#C6E1CF] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#144D2E]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Plan &amp; Meal Adjustments</span>
              </div>
              <div className="flex items-center gap-1">
                {([1, 2, 3] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => applyQuickMeals(cnt)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black border cursor-pointer ${
                      requestedMeals.length === cnt
                        ? 'bg-[#144D2E] text-white border-[#144D2E]'
                        : 'bg-white text-[#144D2E] border-[#BBDAC5]'
                    }`}
                  >
                    {cnt} Meal{cnt > 1 ? 's' : ''}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-black uppercase text-[#456352] mb-1">
                  Subscription Plan
                </label>
                <select
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#C6E1CF] bg-white font-bold text-[#0B261A] outline-none"
                >
                  {PLAN_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                  {!PLAN_OPTIONS.includes(planName) && <option value={planName}>{planName}</option>}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-[#456352] mb-1">
                  Selected Meals ({requestedMeals.length})
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(['Breakfast', 'Lunch', 'Dinner'] as const).map((m) => {
                    const active = requestedMeals.includes(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleMeal(m)}
                        className={`px-3 py-2 rounded-xl font-bold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#144D2E] text-white border-[#144D2E]'
                            : 'bg-white text-[#144D2E] border-[#C6E1CF]'
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Live Pricing Delta Banner */}
            <div className="p-3 rounded-xl bg-white border border-[#C6E1CF] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-black uppercase text-[#456352]">
                  {quote.modificationKind} • Standard Plan Rate ₹{quote.newPlanBaseAmount.toLocaleString('en-IN')}
                  {includeBox ? ` + ₹${boxDeposit} Box` : ''}
                </div>
                <div className="text-xs font-black text-[#0B261A] mt-0.5">{quote.summaryLabel}</div>
              </div>
              <button
                type="button"
                onClick={() => setPaymentAmount(String(quote.newTotalAmount))}
                className="px-3 py-1.5 rounded-lg bg-[#144D2E] hover:bg-[#0B261A] text-white text-[11px] font-black cursor-pointer shrink-0"
              >
                Use Standard ₹{quote.newTotalAmount.toLocaleString('en-IN')}
              </button>
            </div>
          </div>

          {/* Section 2: Payment & Activation State */}
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                Total Paid Amount (₹)
              </label>
              <input
                type="number"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                placeholder={String(quote.newTotalAmount)}
                className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-[#FAF8F2] font-black text-[#0B261A] outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                Payment Status
              </label>
              <select
                value={paymentState}
                onChange={(e) => setPaymentState(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-[#FAF8F2] font-bold text-[#0B261A] outline-none"
              >
                <option value="payment_verified">PAID (Verified)</option>
                <option value="payment_verification_pending">Verification Pending</option>
                <option value="payment_pending">Payment Pending</option>
                <option value="payment_failed">Payment Failed</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                Subscription Status
              </label>
              <select
                value={subscriptionState}
                onChange={(e) => setSubscriptionState(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-[#FAF8F2] font-bold text-[#0B261A] outline-none"
              >
                <option value="active">Active (On Going)</option>
                <option value="inactive">Inactive / Awaiting</option>
                <option value="cancelled">Cancelled</option>
                <option value="expired">Closed / Expired</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-[#FAF8F2] font-bold text-[#0B261A] outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                Payment Reference / UTR
              </label>
              <input
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="UTR / UPI Ref"
                className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-[#FAF8F2] font-mono font-bold text-[#0B261A] outline-none"
              />
            </div>

            <div className="flex flex-col justify-end">
              <label className="flex items-center gap-2 p-2 rounded-xl border border-[#E4D9C5] bg-[#FAF8F2] font-bold text-[#0B261A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeBox}
                  onChange={(e) => setIncludeBox(e.target.checked)}
                  className="w-4 h-4 accent-[#144D2E]"
                />
                <span>Insulated Box (₹{boxDeposit})</span>
              </label>
            </div>
          </div>

          {/* Section 3: Subscriber Contact Details */}
          <div className="space-y-3 pt-1 border-t border-[#F0EAE0]">
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#525B55]">
              <User className="w-3.5 h-3.5 text-[#144D2E]" />
              <span>Customer Contact Details</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-white font-bold text-[#0B261A] outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                  Mobile Number (10 digits) *
                </label>
                <input
                  type="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-white font-mono font-bold text-[#0B261A] outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="customer@email.com"
                  className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-white font-medium text-[#0B261A] outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                    Area / Locality
                  </label>
                  <input
                    type="text"
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder="RS Puram / Peelamedu"
                    className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-white font-medium text-[#0B261A] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="text"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    placeholder="DD-MM-YYYY"
                    className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-white font-medium text-[#0B261A] outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Delivery Locations (Same or Split Address 1 / Address 2) */}
          <div className="space-y-3 pt-1 border-t border-[#F0EAE0]">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#525B55]">
                <MapPin className="w-3.5 h-3.5 text-[#144D2E]" />
                <span>Delivery Address (Home &amp; Office Split)</span>
              </div>
              {requestedMeals.length > 1 && (
                <div className="inline-flex rounded-xl border border-[#E4D9C5] bg-[#FAF8F2] p-0.5">
                  <button
                    type="button"
                    onClick={() => setSameLocationForAllMeals(true)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                      sameLocationForAllMeals
                        ? 'bg-[#144D2E] text-white'
                        : 'text-[#525B55]'
                    }`}
                  >
                    Same Address
                  </button>
                  <button
                    type="button"
                    onClick={() => setSameLocationForAllMeals(false)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                      !sameLocationForAllMeals
                        ? 'bg-[#144D2E] text-white'
                        : 'text-[#525B55]'
                    }`}
                  >
                    Split Address 2
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                Address 1 (Primary / Home)
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-white font-medium text-[#0B261A] outline-none resize-none"
              />
            </div>

            {!sameLocationForAllMeals && requestedMeals.length > 1 && (
              <div className="p-3.5 rounded-2xl bg-[#FAF8F2] border border-[#E4D9C5] space-y-2.5">
                <div>
                  <label className="block text-[10px] font-black uppercase text-[#144D2E] mb-1">
                    Address 2 (Office / Second Location) *
                  </label>
                  <textarea
                    rows={2}
                    value={secondaryAddress}
                    onChange={(e) => setSecondaryAddress(e.target.value)}
                    placeholder="Enter office / second delivery address"
                    className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-white font-medium text-[#0B261A] outline-none resize-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="text-[10px] font-black uppercase text-[#525B55]">
                    Assign Address Per Meal
                  </div>
                  <div className="grid sm:grid-cols-3 gap-2">
                    {requestedMeals.map((meal) => {
                      const slot: MealLocationSlot = mealDeliveryLocations[meal] || 'Primary';
                      return (
                        <div
                          key={meal}
                          className="p-2 rounded-xl bg-white border border-[#E4D9C5] flex flex-col gap-1.5"
                        >
                          <span className="font-black text-[#0B261A]">{meal}</span>
                          <div className="grid grid-cols-2 gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setMealDeliveryLocations((prev) => ({ ...prev, [meal]: 'Primary' }))
                              }
                              className={`py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                                slot === 'Primary'
                                  ? 'bg-[#144D2E] text-white'
                                  : 'bg-[#FAF8F2] text-[#525B55]'
                              }`}
                            >
                              Address 1
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setMealDeliveryLocations((prev) => ({ ...prev, [meal]: 'Secondary' }))
                              }
                              className={`py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                                slot === 'Secondary'
                                  ? 'bg-[#144D2E] text-white'
                                  : 'bg-[#FAF8F2] text-[#525B55]'
                              }`}
                            >
                              Address 2
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Section 5: Admin Remarks & Customer Notification */}
          <div className="space-y-2.5 pt-1 border-t border-[#F0EAE0]">
            <div>
              <label className="block text-[10px] font-black uppercase text-[#525B55] mb-1">
                Admin Remarks / Adjustment Note
              </label>
              <input
                type="text"
                value={adminRemarks}
                onChange={(e) => setAdminRemarks(e.target.value)}
                placeholder="e.g. Adjusted meals or upgraded plan upon customer request"
                className="w-full px-3 py-2 rounded-xl border border-[#E4D9C5] bg-white font-medium text-[#0B261A] outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-[#0B261A] cursor-pointer">
              <input
                type="checkbox"
                checked={notifyCustomer}
                onChange={(e) => setNotifyCustomer(e.target.checked)}
                className="w-4 h-4 accent-[#144D2E]"
              />
              <span>Notify customer in-app &amp; sync update to Google Sheet Webhook (when Paid &amp; Active)</span>
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#FBF7EE] border-t border-[#E4D9C5] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-white border border-[#E4D9C5] text-xs font-bold text-[#525B55] hover:text-[#0B261A] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {saving ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Saving Changes...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Save Changes &amp; Update Plan</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
