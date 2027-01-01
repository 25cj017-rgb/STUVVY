'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Dumbbell,
  FileCheck2,
  Gift,
  MapPin,
  Package,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { SUBSCRIPTION_PLANS, PLAN_3_PLUS_1, type PlanOption } from './PricingSection';
import { useAuth } from '@/context/AuthContext';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { STUVVY_3_PLUS_1_CONFIG, calculate3Plus1Pricing } from '@/config/subscriptionConfig';
import {
  getMonthlyBasePriceByMealCount,
  isProteinBowlPlanName,
  PROTEIN_BOWL_MONTHLY_PRICE,
  STUVVY_PRO_SINGLE_TRIAL_PRICE,
} from '@/utils/subscriptionUtils';
import {
  isMonthlyReferralEligiblePlan,
  normalizeStuvvyIdInput,
} from '@/utils/referralEngine';
import type { MealDeliveryLocations } from '@/utils/operationalEligibility';
import {
  StuvvyPaymentGatewayModal,
  StuvvyPaymentSuccessPayload,
  STUVVY_OFFICIAL_UPI_VPA,
} from './StuvvyPaymentGatewayModal';
import { LivePaymentVerificationCard } from './LivePaymentVerificationCard';

const REGISTERABLE_PLANS: PlanOption[] = [...SUBSCRIPTION_PLANS, PLAN_3_PLUS_1];
const DEPOSIT_AMOUNT = 699;

export const DirectRegistrationFormClient: React.FC = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const paramPlan = (searchParams.get('plan') || '').trim().toLowerCase();
  const paramMealsRaw = (searchParams.get('meals') || '').trim();
  const paramMonths = parseInt(searchParams.get('months') || '1', 10);
  const isLockedLink = searchParams.get('locked') === '1' && Boolean(paramPlan);
  const paramName = (searchParams.get('name') || '').trim();
  const paramMobile = (searchParams.get('mobile') || '').replace(/\D/g, '').slice(-10);

  const parsedParamMeals = useMemo<Array<'Breakfast' | 'Lunch' | 'Dinner'>>(() => {
    if (!paramMealsRaw) return ['Breakfast', 'Lunch', 'Dinner'];
    const list: Array<'Breakfast' | 'Lunch' | 'Dinner'> = [];
    for (const part of paramMealsRaw.split(',')) {
      const low = part.trim().toLowerCase();
      if (low === 'breakfast') list.push('Breakfast');
      else if (low === 'lunch') list.push('Lunch');
      else if (low === 'dinner') list.push('Dinner');
    }
    return list.length > 0 ? Array.from(new Set(list)) : ['Breakfast', 'Lunch', 'Dinner'];
  }, [paramMealsRaw]);

  const todayIstStr = useMemo(() => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    return `${y}-${m}-${d}`;
  }, []);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [stepError, setStepError] = useState('');

  // Step 1 state: Plan, Meals, Dates (honors shareable URL params like ?plan=monthly&meals=Lunch,Dinner&locked=1)
  const [selectedPlan, setSelectedPlan] = useState<PlanOption>(() => {
    if (paramPlan) {
      const mappedId = paramPlan === 'pro' ? 'protein-bowl' : paramPlan;
      const found = REGISTERABLE_PLANS.find((p) => p.id === mappedId || p.name.toLowerCase().includes(mappedId));
      if (found) return found;
    }
    return SUBSCRIPTION_PLANS.find((p) => p.id === 'monthly') || SUBSCRIPTION_PLANS[0];
  });
  const [proPackType, setProPackType] = useState<'monthly' | 'trial'>('monthly');
  const [proOffDay, setProOffDay] = useState<'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'>('Sun');
  const [selectedMeals, setSelectedMeals] = useState<Array<'Breakfast' | 'Lunch' | 'Dinner'>>(
    parsedParamMeals
  );
  const [monthsCount, setMonthsCount] = useState<number>(
    Number.isFinite(paramMonths) && paramMonths >= 1 ? Math.min(6, paramMonths) : 1
  );
  const [startDate, setStartDate] = useState<string>(todayIstStr);

  // Step 2 state: Personal & Contact (mirrors Google Form)
  const [fullName, setFullName] = useState(paramName || user?.fullName || '');
  const [mobileNumber, setMobileNumber] = useState(paramMobile || user?.mobileNumber || '');

  useEffect(() => {
    if (!paramPlan) return;
    const mappedId = paramPlan === 'pro' ? 'protein-bowl' : paramPlan;
    const found = REGISTERABLE_PLANS.find((p) => p.id === mappedId || p.name.toLowerCase().includes(mappedId));
    if (found) setSelectedPlan(found);
    if (paramMealsRaw) setSelectedMeals(parsedParamMeals);
    if (Number.isFinite(paramMonths) && paramMonths >= 1) setMonthsCount(Math.min(6, paramMonths));
    if (paramName) setFullName(paramName.toUpperCase());
    if (paramMobile) setMobileNumber(paramMobile);
  }, [paramPlan, paramMealsRaw, paramMonths, paramName, paramMobile, parsedParamMeals]);
  const [email, setEmail] = useState(
    user?.email && user.email.includes('@') && !user.email.endsWith('@stuvvy.in') ? user.email : ''
  );
  const [dob, setDob] = useState(user?.dob || '');
  const [subscriberType, setSubscriberType] = useState<
    'New Subscriber' | 'Renewal / Re-activation' | 'Plan Upgrade'
  >('New Subscriber');
  const [previousPlan, setPreviousPlan] = useState('');
  const [howHeard, setHowHeard] = useState('Direct Website');

  // Step 3 state: Delivery Address, Box & Referrals
  const [locality, setLocality] = useState(user?.locality || '');
  const [address, setAddress] = useState(
    user?.selectedAddress || user?.address || (user?.addresses && user.addresses[0]) || ''
  );
  const [sameLocationForAllMeals, setSameLocationForAllMeals] = useState<boolean>(true);
  const [secondaryAddress, setSecondaryAddress] = useState('');
  const [mealDeliveryLocations, setMealDeliveryLocations] = useState<MealDeliveryLocations>({
    Breakfast: 'Primary',
    Lunch: 'Secondary',
    Dinner: 'Primary',
  });
  const [includeBoxDeposit, setIncludeBoxDeposit] = useState<boolean>(false);
  const [showSkipBoxModal, setShowSkipBoxModal] = useState<boolean>(false);
  const [hasConfirmedSkipBox, setHasConfirmedSkipBox] = useState<boolean>(false);
  const [referredByGym, setReferredByGym] = useState<'no' | 'yes'>('no');
  const [gymName, setGymName] = useState('');
  const [gymLocation, setGymLocation] = useState('');
  const [referralCodeInput, setReferralCodeInput] = useState('');

  // Step 4 state: Saved registration + Gateway + Live Verification
  const [orderId] = useState<string>(() => 'STV-' + Math.floor(100000 + Math.random() * 900000));
  const [savingReg, setSavingReg] = useState(false);
  const [regSaved, setRegSaved] = useState(false);
  const [showGatewayModal, setShowGatewayModal] = useState(false);
  const [paidSummary, setPaidSummary] = useState<StuvvyPaymentSuccessPayload | null>(null);

  const isPro = isProteinBowlPlanName(selectedPlan.id) || isProteinBowlPlanName(selectedPlan.name);
  const isMonthlyStandard =
    !isPro &&
    selectedPlan.id !== '3plus1' &&
    (selectedPlan.id === 'monthly' || selectedPlan.name.toLowerCase().includes('monthly'));
  const is3Plus1 = selectedPlan.id === '3plus1';
  const isBoxEligible = isMonthlyStandard || is3Plus1 || selectedPlan.id === 'weekly' || (isPro && proPackType === 'monthly');

  const pricing3Plus1 = calculate3Plus1Pricing(null, selectedMeals.length);
  const effectiveMeals: Array<'Breakfast' | 'Lunch' | 'Dinner'> = isPro
    ? [selectedMeals.find((m) => m === 'Breakfast' || m === 'Dinner') || 'Breakfast']
    : selectedMeals;

  const basePlanAmount = is3Plus1
    ? pricing3Plus1.finalPayable
    : isPro
      ? proPackType === 'trial'
        ? STUVVY_PRO_SINGLE_TRIAL_PRICE
        : PROTEIN_BOWL_MONTHLY_PRICE * monthsCount
      : isMonthlyStandard
        ? getMonthlyBasePriceByMealCount(effectiveMeals.length) * monthsCount
        : selectedPlan.price;

  const boxDepositAmount = isBoxEligible && includeBoxDeposit ? DEPOSIT_AMOUNT : 0;
  const totalPayable = basePlanAmount + boxDepositAmount;

  const resolvedPlanName = isPro
    ? proPackType === 'trial'
      ? 'Stuvvy Pro Trial Bowl'
      : 'Stuvvy Pro'
    : selectedPlan.name;

  const toggleMeal = (meal: 'Breakfast' | 'Lunch' | 'Dinner') => {
    if (isPro) {
      if (meal === 'Lunch') return;
      setSelectedMeals([meal]);
      return;
    }
    setSelectedMeals((prev) => {
      if (prev.includes(meal)) {
        if (prev.length === 1) return prev;
        return prev.filter((m) => m !== meal);
      }
      return [...prev, meal];
    });
  };

  const validateStep = (targetStep: 1 | 2 | 3): boolean => {
    setStepError('');
    if (targetStep === 1) {
      if (!startDate) {
        setStepError('Please select a preferred start date.');
        return false;
      }
      return true;
    }
    if (targetStep === 2) {
      const cleanMob = mobileNumber.replace(/\D/g, '').slice(-10);
      if (fullName.trim().length < 2) {
        setStepError('Please enter your Full Name.');
        return false;
      }
      if (!/^[6-9]\d{9}$/.test(cleanMob)) {
        setStepError('Please enter a valid 10-digit Indian Mobile Number.');
        return false;
      }
      if (email.trim() && !email.includes('@')) {
        setStepError('Please enter a valid Email Address.');
        return false;
      }
      return true;
    }
    if (targetStep === 3) {
      if (!locality.trim()) {
        setStepError('Please select your Coimbatore Area / Locality.');
        return false;
      }
      if (address.trim().length < 8) {
        setStepError('Please enter your complete Primary Delivery Address.');
        return false;
      }
      if (effectiveMeals.length >= 2 && !sameLocationForAllMeals && secondaryAddress.trim().length < 8) {
        setStepError('Since your meals go to two locations, please enter Address 2 (e.g. Office / Secondary Address).');
        return false;
      }
      if (isPro && referredByGym === 'yes' && (gymName.trim().length < 2 || gymLocation.trim().length < 2)) {
        setStepError('Please enter both Gym Name and Gym Location, or switch gym referral to No.');
        return false;
      }
      return true;
    }
    return true;
  };

  const goNext = async () => {
    if (step === 1 && validateStep(1)) setStep(2);
    else if (step === 2 && validateStep(2)) setStep(3);
    else if (step === 3 && validateStep(3)) {
      if (isBoxEligible && !includeBoxDeposit && !hasConfirmedSkipBox) {
        setShowSkipBoxModal(true);
        return;
      }
      await saveRegistration('submit_registration', 'payment_pending');
    }
  };

  const saveRegistration = async (
    actionType: 'submit_registration' | 'report_payment_status',
    paymentState: 'payment_pending' | 'payment_verification_pending' | 'payment_failed',
    paymentMeta?: { paymentMethod?: string; upiVpa?: string; paymentReference?: string; receiptNote?: string }
  ): Promise<boolean> => {
    setSavingReg(true);
    setStepError('');
    try {
      const cleanMob = mobileNumber.replace(/\D/g, '').slice(-10);
      const res = await fetch('/api/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: actionType,
          orderId,
          customerName: fullName.trim().toUpperCase(),
          customerMobile: cleanMob,
          dob: dob.trim(),
          email: email.trim(),
          address: address.trim(),
          secondaryAddress: !sameLocationForAllMeals ? secondaryAddress.trim() : secondaryAddress.trim(),
          sameLocationForAllMeals: effectiveMeals.length >= 2 ? sameLocationForAllMeals : true,
          mealDeliveryLocations:
            effectiveMeals.length >= 2 && !sameLocationForAllMeals ? mealDeliveryLocations : undefined,
          locality,
          subscriberType,
          previousPlan: subscriberType === 'New Subscriber' ? '' : previousPlan.trim(),
          howHeard,
          planName: resolvedPlanName,
          requestedMeals: effectiveMeals,
          startDate,
          paymentAmount: String(totalPayable),
          hasInsulatedLunchBox: Boolean(boxDepositAmount > 0),
          lunchBoxDeposit: boxDepositAmount,
          restDay: isPro && proPackType === 'monthly' ? proOffDay : undefined,
          referredByGym: isPro ? referredByGym === 'yes' : undefined,
          gymName: isPro && referredByGym === 'yes' ? gymName.trim() : undefined,
          gymLocation: isPro && referredByGym === 'yes' ? gymLocation.trim() : undefined,
          referralCode:
            isMonthlyReferralEligiblePlan(resolvedPlanName) && referralCodeInput.trim()
              ? normalizeStuvvyIdInput(referralCodeInput)
              : undefined,
          paymentState,
          paymentMethod: paymentMeta?.paymentMethod || 'UPI QR',
          upiVpa: paymentMeta?.upiVpa || STUVVY_OFFICIAL_UPI_VPA,
          paymentReference: paymentMeta?.paymentReference || orderId,
          receiptNote: paymentMeta?.receiptNote,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setStepError(json?.error || 'Could not save registration details.');
        return false;
      }
      setRegSaved(true);
      if (actionType === 'submit_registration') {
        setStep(4);
      }
      return true;
    } catch {
      setStepError('Network error saving registration. Please retry.');
      return false;
    } finally {
      setSavingReg(false);
    }
  };

  if (paidSummary) {
    return (
      <div className="max-w-4xl mx-auto py-4">
        <LivePaymentVerificationCard
          customerName={fullName.trim().toUpperCase()}
          customerMobile={mobileNumber.replace(/\D/g, '').slice(-10)}
          planName={resolvedPlanName}
          mealsSummary={`${effectiveMeals.join(', ')}${isPro && proPackType === 'monthly' ? ` • ${proOffDay} Off` : ''}`}
          startDate={startDate}
          orderId={paidSummary.orderId}
          amount={paidSummary.amount}
          upiVpa={paidSummary.upiVpa}
          utrReference={paidSummary.utrReference}
          initialPaymentState="payment_verification_pending"
          initialSubscriptionState="inactive"
          onApprovedProceed={() => router.push('/#dashboard')}
          onContinueImmediately={() => router.push('/plans')}
          onBrowsePlans={() => router.push('/plans')}
          onRetryPayment={() => setShowGatewayModal(true)}
          onCancelledSubscription={() => {
            setPaidSummary(null);
            setStep(1);
          }}
        />
      </div>
    );
  }

  const STEPS = [
    { num: 1, title: 'Plan & Schedule', icon: Calendar },
    { num: 2, title: 'Personal & DOB', icon: User },
    { num: 3, title: 'Address & Add-ons', icon: MapPin },
    { num: 4, title: 'Confirm & Pay', icon: ShieldCheck },
  ] as const;

  return (
    <div className="max-w-4xl mx-auto space-y-6 text-left">
      {/* Header matching Partner editorial theme */}
      <header className="space-y-2 border-b border-[#E4D9C5] pb-5">
        <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C2410C]">
          Direct Stuvvy Registration
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold font-heading text-[#144D2E] tracking-tight">
          Meal Subscription Registration Form
        </h1>
        <p className="text-xs sm:text-sm text-[#4D6155]">
          Complete your details step by step. Your subscription stays pending until payment is verified, and paid transactions sync straight to our Google Sheet ledger.
        </p>
      </header>

      {/* 4-Step Progress Bar (Identical light cream + forest emerald design) */}
      <div className="bg-white border border-[#E4D9C5] rounded-2xl p-2 sm:p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
        {STEPS.map((s) => {
          const Icon = s.icon;
          const active = step === s.num;
          const completed = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num < step) setStep(s.num);
              }}
              className={`px-3 py-2.5 rounded-xl text-left flex items-center gap-2.5 transition-all border ${
                active
                  ? 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E] font-extrabold'
                  : completed
                  ? 'bg-[#FAF8F2] border-[#E4D9C5] text-[#144D2E] font-bold cursor-pointer'
                  : 'bg-[#FAF8F2]/60 border-[#ECE2D0] text-[#6B726C] font-semibold'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                  active || completed ? 'bg-[#144D2E] text-white' : 'bg-[#E4D9C5] text-[#4D6155]'
                }`}
              >
                {s.num}
              </span>
              <div className="min-w-0">
                <div className="text-[9px] uppercase tracking-wider opacity-75">
                  Step {s.num} of 4
                </div>
                <div className="text-xs truncate flex items-center gap-1">
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{s.title}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Step Card */}
      <div className="bg-white border border-[#E4D9C5] rounded-2xl p-6 sm:p-8 space-y-6">
        {stepError && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-bold">
            {stepError}
          </div>
        )}

        {/* STEP 1: PLAN & SCHEDULE */}
        {step === 1 && (
          <div className="space-y-6">
            {isLockedLink ? (
              <div className="p-4 sm:p-5 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-[#144D2E]">
                  Pre-Selected Plan &amp; Meals for You
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-[#144D2E]">
                      {resolvedPlanName} • {effectiveMeals.length} Meal{effectiveMeals.length > 1 ? 's' : ''} ({effectiveMeals.join(', ')})
                    </h2>
                    <p className="text-xs text-[#4D6155] mt-0.5">
                      Pick your start date below and click Next to complete your registration details &amp; payment.
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xl font-black text-[#144D2E]">
                      ₹{basePlanAmount.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] font-bold text-[#525B55]">
                      {monthsCount > 1 ? `${monthsCount} Months` : selectedPlan.period}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="border-b border-[#E4D9C5] pb-2.5">
                  <h2 className="text-base font-extrabold text-[#144D2E]">Select Subscription Plan</h2>
                  <p className="text-xs text-[#525B55]">
                    Choose Daily, Weekly, Monthly, 3+1 Pass, or Stuvvy Pro protein bowls.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {REGISTERABLE_PLANS.map((plan) => {
                    const selected = selectedPlan.id === plan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => setSelectedPlan(plan)}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                          selected
                            ? 'bg-[#DCF2E3]/60 border-2 border-[#144D2E]'
                            : 'bg-[#FAF8F2] border-[#E4D9C5] hover:border-[#82CAA0]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold text-[#144D2E]">{plan.name}</span>
                          {selected && <CheckCircle2 className="w-4 h-4 text-[#144D2E] shrink-0" />}
                        </div>
                        <div className="font-mono text-base font-black text-[#0B261A]">
                          ₹{plan.price.toLocaleString('en-IN')}{' '}
                          <span className="text-[11px] font-normal text-[#525B55]">{plan.period}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {!isLockedLink && isPro && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E4D9C5]">
                <div>
                  <label className="block text-xs font-bold text-[#144D2E] mb-1.5">Stuvvy Pro Pack</label>
                  <select
                    value={proPackType}
                    onChange={(e) => setProPackType(e.target.value === 'trial' ? 'trial' : 'monthly')}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none"
                  >
                    <option value="monthly">Monthly Pack (₹5,699 • 24 Bowls • 6/Wk)</option>
                    <option value="trial">Single Trial Bowl (₹237)</option>
                  </select>
                </div>
                {proPackType === 'monthly' && (
                  <div>
                    <label className="block text-xs font-bold text-[#144D2E] mb-1.5">Weekly Off Day</label>
                    <select
                      value={proOffDay}
                      onChange={(e) => setProOffDay(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none"
                    >
                      {(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const).map((d) => (
                        <option key={d} value={d}>
                          {d === 'Sun' ? 'Sunday (Default Off)' : `${d} Off`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            <div className={`grid grid-cols-1 ${isLockedLink ? '' : 'sm:grid-cols-2'} gap-4 pt-2 border-t border-[#E4D9C5]`}>
              {!isLockedLink && (
                <div>
                  <label className="block text-xs font-bold text-[#144D2E] mb-1.5">
                    Which Meals Do You Need?
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(['Breakfast', 'Lunch', 'Dinner'] as const).map((meal) => {
                      const disabled = isPro && meal === 'Lunch';
                      const active = effectiveMeals.includes(meal);
                      return (
                        <button
                          key={meal}
                          type="button"
                          disabled={disabled}
                          onClick={() => toggleMeal(meal)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                            disabled
                              ? 'opacity-40 cursor-not-allowed bg-[#FAF8F2] border-[#E4D9C5] text-[#6B726C]'
                              : active
                              ? 'bg-[#144D2E] text-white border-[#144D2E] cursor-pointer'
                              : 'bg-[#FAF8F2] text-[#144D2E] border-[#E4D9C5] cursor-pointer'
                          }`}
                        >
                          {meal}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#144D2E] mb-1.5">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    min={todayIstStr}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none"
                  />
                </div>
                {(isMonthlyStandard || (isPro && proPackType === 'monthly')) && (
                  <div>
                    <label className="block text-xs font-bold text-[#144D2E] mb-1.5">Duration</label>
                    <select
                      value={monthsCount}
                      onChange={(e) => setMonthsCount(Number(e.target.value) || 1)}
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none"
                    >
                      <option value={1}>1 Month</option>
                      <option value={2}>2 Months</option>
                      <option value={3}>3 Months</option>
                    </select>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: PERSONAL & DOB (EXACT CONTACT DETAILS LAYOUT FROM REFERENCE) */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="border-b border-[#E4D9C5] pb-2.5">
              <h2 className="text-base font-extrabold text-[#144D2E]">Contact &amp; Subscriber Details</h2>
              <p className="text-xs text-[#525B55]">
                Enter your contact information for official receipts and account verification.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0B261A] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value.toUpperCase())}
                  placeholder="e.g. Karthik Sundaram"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none focus:border-[#144D2E]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B261A] mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none focus:border-[#144D2E]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B261A] mb-1">
                  Email Address (For Receipt)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none focus:border-[#144D2E]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B261A] mb-1">
                  Date of Birth (YYYY/MM/DD)
                </label>
                <input
                  type="text"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  placeholder="e.g. 1998/05/14"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none focus:border-[#144D2E]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B261A] mb-1">Registration Type</label>
                <select
                  value={subscriberType}
                  onChange={(e) => setSubscriberType(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none focus:border-[#144D2E]"
                >
                  <option value="New Subscriber">New Subscriber</option>
                  <option value="Renewal / Re-activation">Renewal / Re-activation</option>
                  <option value="Plan Upgrade">Plan Upgrade</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B261A] mb-1">
                  How Did You Hear About Stuvvy?
                </label>
                <select
                  value={howHeard}
                  onChange={(e) => setHowHeard(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none focus:border-[#144D2E]"
                >
                  <option value="Direct Website">Direct Website</option>
                  <option value="Referred by Friend">Referred by Friend / Family</option>
                  <option value="Swiggy">Swiggy</option>
                  <option value="Gym Partner">Gym Partner</option>
                  <option value="Instagram">Instagram</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Google Search">Google Search</option>
                </select>
              </div>

              {subscriberType !== 'New Subscriber' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#0B261A] mb-1">
                    Previously Registered Plan
                  </label>
                  <input
                    type="text"
                    value={previousPlan}
                    onChange={(e) => setPreviousPlan(e.target.value)}
                    placeholder="e.g. Monthly / Weekly Plan"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none focus:border-[#144D2E]"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 3: DELIVERY ADDRESS, PACKAGING & REFERRALS */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="border-b border-[#E4D9C5] pb-2.5">
              <h2 className="text-base font-extrabold text-[#144D2E]">
                Location &amp; Delivery Coverage
              </h2>
              <p className="text-xs text-[#525B55]">
                Tell us your Coimbatore delivery address, packaging preference, and optional referrals.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0B261A] mb-1">
                  Coimbatore Area / Locality *
                </label>
                  <select
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none focus:border-[#144D2E]"
                  >
                    <option value="">Select Area / Locality...</option>
                    {STUVVY_CORPORATE.serviceAreas.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                    <option value="Other Coimbatore Area">Other Coimbatore Area</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B261A] mb-1">
                    Primary Address Label
                  </label>
                  <div className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#144D2E]">
                    {locality
                      ? `Delivery Zone: ${locality}`
                      : 'Primary Location (Select Area)'}
                  </div>
                </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#0B261A] mb-1">
                  Primary Delivery Address (Address 1) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Door no., street, apartment, or landmark"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none focus:border-[#144D2E]"
                />
              </div>

              {effectiveMeals.length >= 2 && (
                <div className="sm:col-span-2 p-4 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-[#144D2E]">
                        Deliver all meals to the same address?
                      </div>
                      <p className="text-[11px] text-[#525B55]">
                        Select Different Addresses if your meals are delivered across two locations (for example, workplace and home).
                      </p>
                    </div>
                    <div className="inline-flex rounded-xl bg-white border border-[#E4D9C5] p-1 shrink-0 self-start sm:self-center">
                      <button
                        type="button"
                        onClick={() => setSameLocationForAllMeals(true)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                          sameLocationForAllMeals
                            ? 'bg-[#144D2E] text-white'
                            : 'text-[#4D6155] hover:text-[#144D2E]'
                        }`}
                      >
                        Same Address
                      </button>
                      <button
                        type="button"
                        onClick={() => setSameLocationForAllMeals(false)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                          !sameLocationForAllMeals
                            ? 'bg-[#144D2E] text-white'
                            : 'text-[#4D6155] hover:text-[#144D2E]'
                        }`}
                      >
                        Different Addresses
                      </button>
                    </div>
                  </div>

                  {!sameLocationForAllMeals && (
                    <div className="space-y-3 pt-2 border-t border-[#E4D9C5]">
                      <div>
                        <label className="block text-xs font-bold text-[#0B261A] mb-1">
                          Secondary Delivery Address (Address 2) *
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={secondaryAddress}
                          onChange={(e) => setSecondaryAddress(e.target.value)}
                          placeholder="Office, campus, hostel, or alternate delivery address"
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none focus:border-[#144D2E]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-[#144D2E]">
                          Choose delivery location for each meal:
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {effectiveMeals.map((m) => {
                            const slot = mealDeliveryLocations[m] === 'Secondary' ? 'Secondary' : 'Primary';
                            return (
                              <div key={m} className="p-2.5 rounded-xl bg-white border border-[#E4D9C5] space-y-1.5">
                                <div className="text-xs font-extrabold text-[#0B261A]">{m}</div>
                                <div className="grid grid-cols-2 gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMealDeliveryLocations((prev) => ({ ...prev, [m]: 'Primary' }))
                                    }
                                    className={`py-1 px-2 rounded-lg text-[10.5px] font-bold cursor-pointer border ${
                                      slot === 'Primary'
                                        ? 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E]'
                                        : 'bg-[#FAF8F2] border-[#E4D9C5] text-[#525B55]'
                                    }`}
                                  >
                                    Address 1
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMealDeliveryLocations((prev) => ({ ...prev, [m]: 'Secondary' }))
                                    }
                                    className={`py-1 px-2 rounded-lg text-[10.5px] font-bold cursor-pointer border ${
                                      slot === 'Secondary'
                                        ? 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E]'
                                        : 'bg-[#FAF8F2] border-[#E4D9C5] text-[#525B55]'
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
              )}
            </div>

            {isBoxEligible && (
              <div id="reg-insulated-box-section" className="space-y-2">
                <label className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] cursor-pointer">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={includeBoxDeposit}
                      onChange={(e) => {
                        setIncludeBoxDeposit(e.target.checked);
                        if (e.target.checked) setHasConfirmedSkipBox(false);
                      }}
                      className="w-4 h-4 accent-[#144D2E]"
                    />
                    <div>
                      <div className="text-xs font-extrabold text-[#144D2E] flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5" />
                        <span>Insulated Steel Box (+₹699 Refundable Deposit)</span>
                      </div>
                      <div className="text-[11px] text-[#525B55]">
                        Spill-proof, piping-hot, plastic-free stainless steel tiffin box; 100% deposit refunded on return.
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-black text-[#144D2E]">
                    {includeBoxDeposit ? '+₹699' : 'Optional'}
                  </span>
                </label>

                {!includeBoxDeposit && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <strong>Standard Packaging Selected:</strong> Meals are packed in food-grade disposable containers without thermal heat retention or steel spill-lock seals. Select the +₹699 refundable Insured/Insulated Steel Box above for spill-proof, piping hot delivery.
                    </div>
                  </div>
                )}
              </div>
            )}

            {isMonthlyReferralEligiblePlan(resolvedPlanName) && (
              <div className="p-4 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] space-y-2">
                <label className="text-xs font-bold text-[#144D2E] flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5" />
                  <span>Friend&apos;s Referral Stuvvy ID (Optional)</span>
                </label>
                <input
                  type="text"
                  value={referralCodeInput}
                  onChange={(e) => setReferralCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. STV-2026-4821"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E4D9C5] rounded-xl text-xs font-mono font-bold text-[#0B261A] outline-none"
                />
              </div>
            )}

            {isPro && (
              <div className="p-4 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] space-y-3">
                <label className="text-xs font-bold text-[#144D2E] flex items-center gap-1.5">
                  <Dumbbell className="w-3.5 h-3.5 text-[#C2410C]" />
                  <span>Are you referred by any gym?</span>
                </label>
                <select
                  value={referredByGym}
                  onChange={(e) => setReferredByGym(e.target.value === 'yes' ? 'yes' : 'no')}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A] outline-none"
                >
                  <option value="no">No: Individual Order</option>
                  <option value="yes">Yes: Referred by a Gym</option>
                </select>
                {referredByGym === 'yes' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={gymName}
                      onChange={(e) => setGymName(e.target.value)}
                      placeholder="Gym Name"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A]"
                    />
                    <input
                      type="text"
                      value={gymLocation}
                      onChange={(e) => setGymLocation(e.target.value)}
                      placeholder="Gym Area / Location"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#E4D9C5] rounded-xl text-xs font-bold text-[#0B261A]"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* STEP 4: SUMMARY SAVED & PAYMENT */}
        {step === 4 && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-[#DCF2E3]/70 border border-[#82CAA0] flex items-center gap-3">
              <FileCheck2 className="w-5 h-5 text-[#144D2E] shrink-0" />
              <div className="text-xs text-[#144D2E]">
                <strong>Registration Saved to Stuvvy Cloud &amp; Sheet Ledger!</strong>{' '}
                Your plan activates once payment is completed and approved by Admin.
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAF8F2] border border-[#E4D9C5] rounded-2xl p-4 sm:p-5 text-xs">
              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase text-[#525B55]">Subscriber</div>
                <div className="font-black text-[#0B261A] text-sm">{fullName}</div>
                <div className="text-[#4D6155]">+91 {mobileNumber} {email ? `• ${email}` : ''}</div>
                {dob && <div className="text-[#4D6155]">DOB: {dob}</div>}
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase text-[#525B55]">Plan &amp; Meals</div>
                <div className="font-black text-[#144D2E] text-sm">{resolvedPlanName}</div>
                <div className="text-[#4D6155]">{effectiveMeals.join(', ')} • Starts {startDate}</div>
                <div className="font-bold text-[#0B261A]">
                  Total Payable: ₹{totalPayable.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGatewayModal(true)}
              className="w-full min-h-[50px] px-6 py-3.5 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              <ShieldCheck className="w-4 h-4 text-[#8EE6B4]" />
              <span>Pay ₹{totalPayable.toLocaleString('en-IN')} Now (UPI QR / Card / Verification)</span>
            </button>
          </div>
        )}

        {/* Next / Previous Navigation Row (Same clean pattern) */}
        <div className="pt-5 border-t border-[#E4D9C5] flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setStepError('');
                setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : 1));
              }}
              className="px-5 py-2.5 rounded-xl bg-[#FAF8F2] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#144D2E] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
          ) : (
            <div />
          )}

          {step < 4 && (
            <button
              type="button"
              disabled={savingReg}
              onClick={goNext}
              className="px-6 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <span>
                {step === 3
                  ? savingReg
                    ? 'Saving Registration...'
                    : 'Save & Continue to Pay'
                  : 'Next'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <StuvvyPaymentGatewayModal
        isOpen={showGatewayModal}
        orderId={orderId}
        customerName={fullName || 'Subscriber'}
        customerMobile={mobileNumber.replace(/\D/g, '').slice(-10)}
        customerEmail={email}
        customerAddress={address}
        planName={resolvedPlanName}
        mealsSummary={effectiveMeals.join(', ')}
        startDate={startDate}
        amount={totalPayable}
        requestedMeals={effectiveMeals}
        hasInsulatedLunchBox={Boolean(boxDepositAmount > 0)}
        lunchBoxDeposit={boxDepositAmount}
        breakdownRows={[
          { label: `${resolvedPlanName} Charge`, value: `₹${basePlanAmount.toLocaleString('en-IN')}` },
          ...(boxDepositAmount > 0
            ? [{ label: 'Insulated Box Deposit', value: `+₹${boxDepositAmount}` }]
            : []),
        ]}
        onClose={() => setShowGatewayModal(false)}
        onPaymentSubmitted={async (res) => {
          const ok = await saveRegistration('report_payment_status', 'payment_verification_pending', {
            paymentMethod: res.paymentMethod,
            upiVpa: res.upiVpa,
            paymentReference: res.utrReference,
            receiptNote: res.note,
          });
          if (!ok) {
            throw new Error('Could not submit payment confirmation.');
          }
          setShowGatewayModal(false);
          setPaidSummary(res);
        }}
      />

      {showSkipBoxModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-[#E4D9C5] shadow-2xl space-y-4 text-left relative">
            <button
              type="button"
              onClick={() => setShowSkipBoxModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#FAF8F2] border border-[#E4D9C5] text-[#525B55] flex items-center justify-center cursor-pointer"
              aria-label="Close packaging warning"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-50 text-amber-800 border border-amber-200">
                Box Packaging Warning
              </span>
              <h3 className="text-lg font-black font-heading text-[#0B261A]">
                Add Insulated Steel Box?
              </h3>
              <ul className="space-y-2 bg-[#FBF7EE] border border-[#E4D9C5] rounded-2xl p-3.5 text-xs text-[#0B261A]">
                <li className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#144D2E] shrink-0" />
                  <span>Spill-proof, hot &amp; plastic-free delivery</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#144D2E] shrink-0" />
                  <span>₹{DEPOSIT_AMOUNT} refundable deposit on box return</span>
                </li>
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIncludeBoxDeposit(true);
                  setHasConfirmedSkipBox(false);
                  setShowSkipBoxModal(false);
                }}
                className="flex-1 bg-[#144D2E] hover:bg-[#0B261A] text-white font-black text-xs py-3 px-4 rounded-xl cursor-pointer text-center"
              >
                Add Insulated Box (+₹{DEPOSIT_AMOUNT})
              </button>
              <button
                type="button"
                onClick={async () => {
                  setHasConfirmedSkipBox(true);
                  setShowSkipBoxModal(false);
                  await saveRegistration('submit_registration', 'payment_pending');
                }}
                className="flex-1 bg-[#FAF8F2] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#0B261A] font-bold text-xs py-3 px-4 rounded-xl cursor-pointer text-center"
              >
                Proceed Without Box
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
