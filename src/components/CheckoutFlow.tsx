'use client';

import React, { useState, useEffect } from 'react';
import { PlanOption, SUBSCRIPTION_PLANS } from './PricingSection';
import { ProteinBowlCalculator } from './ProteinBowlCalculator';
import { SubscriptionCalendar, CalendarDay, generateUpcomingDays } from './SubscriptionCalendar';
import { UserProfile, CartItem } from '../types';
import {
  STUVVY_3_PLUS_1_CONFIG,
  THREE_PLUS_ONE_MEAL_TIERS,
  calculate3Plus1Pricing,
} from '../config/subscriptionConfig';
import type { MealDeliveryLocations } from '../utils/operationalEligibility';
import {
  getMonthlyBasePriceByMealCount,
  MONTHLY_MEAL_TIERS,
  PROTEIN_BOWL_MONTHLY_PRICE,
  STUVVY_PRO_SINGLE_TRIAL_PRICE,
  STUVVY_PRO_MONTHLY_BOWLS,
  STUVVY_PRO_BOWLS_PER_WEEK,
  isProteinBowlPlanName,
} from '../utils/subscriptionUtils';
import {
  calculateReferralDiscountPayable,
  isMonthlyReferralEligiblePlan,
  normalizeStuvvyIdInput,
} from '../utils/referralEngine';
import { STUVVY_CORPORATE } from '../config/corporateConfig';
import {
  ArrowLeft, CheckCircle2, ShieldCheck, Lock, Phone, MessageSquare,
  Check, Plus, Minus, Lightbulb, Sparkles, ArrowRight, Calendar as CalendarIcon,
  ShoppingBag, Clock, X, AlertCircle, MapPin, Package, ExternalLink, FileText, Gift
} from 'lucide-react';
import {
  StuvvyPaymentGatewayModal,
  StuvvyPaymentSuccessPayload,
  STUVVY_OFFICIAL_UPI_VPA,
} from './StuvvyPaymentGatewayModal';
import { LivePaymentVerificationCard } from './LivePaymentVerificationCard';

export const INSULATED_LUNCH_BOX_DEPOSIT = 699;
export const STUVVY_REGISTRATION_GOOGLE_FORM_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSfHy9iLzSlXZCHeFTuu1hs1u0rHc70dKRmMG9_OeqFAolwsPA/viewform?usp=header';

export type StuvvyProOffDay = 'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
const PRO_WEEKDAY_OFF_OPTIONS: Array<{ day: StuvvyProOffDay; label: string }> = [
  { day: 'Sun', label: 'Sun (Default)' },
  { day: 'Mon', label: 'Mon' },
  { day: 'Tue', label: 'Tue' },
  { day: 'Wed', label: 'Wed' },
  { day: 'Thu', label: 'Thu' },
  { day: 'Fri', label: 'Fri' },
  { day: 'Sat', label: 'Sat' },
];

const buildStuvvyProCalendar = (
  pack: 'monthly' | 'trial',
  monthsCount: number,
  startDate: string,
  offDay: StuvvyProOffDay
): CalendarDay[] => {
  if (pack === 'trial') {
    return generateUpcomingDays(1, startDate);
  }
  const rangeDays = Math.max(28, monthsCount * 28);
  return generateUpcomingDays(rangeDays, startDate).map((d) => ({
    ...d,
    isDelivery: d.dayName !== offDay,
  }));
};

interface CheckoutFlowProps {
  plan: PlanOption;
  selectedDays?: number;
  initialPrice?: number;
  initialProPack?: 'monthly' | 'trial';
  initialProOffDay?: StuvvyProOffDay;
  initialReferredByGym?: boolean;
  initialGymName?: string;
  initialGymLocation?: string;
  user?: UserProfile;
  cart?: CartItem[];
  checkoutMode?: 'subscription' | 'cart';
  onBack: () => void;
  onCompleteCheckout: (
    savedCalendar?: CalendarDay[],
    orderMeta?: {
      insulatedLunchBox?: boolean;
      depositAmount?: number;
      totalPaid?: number;
      selectedMeals?: string[];
      subscriptionMonths?: number;
      paymentVerified?: boolean;
    }
  ) => void;
  onSwitchPlan?: (plan: PlanOption, days: number, price: number) => void;
}

export const CheckoutFlow: React.FC<CheckoutFlowProps> = ({
  plan,
  selectedDays = plan.defaultDays || 7,
  initialPrice,
  initialProPack,
  initialProOffDay = 'Sun',
  initialReferredByGym = false,
  initialGymName = '',
  initialGymLocation = '',
  user,
  cart = [],
  checkoutMode = 'subscription',
  onBack,
  onCompleteCheckout,
  onSwitchPlan
}) => {
  const todayIstStr = React.useMemo(() => {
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

  const [checkoutStartDate, setCheckoutStartDate] = useState<string>(() => {
    if (user?.startDate && /^\d{4}-\d{2}-\d{2}$/.test(user.startDate) && user.startDate >= todayIstStr) {
      return user.startDate;
    }
    return todayIstStr;
  });

  const initialIsPro = isProteinBowlPlanName(plan.id) || isProteinBowlPlanName(plan.name);
  const resolvedInitPack: 'monthly' | 'trial' =
    initialProPack ?? (initialIsPro && selectedDays === 1 ? 'trial' : 'monthly');

  const [proteinPackType, setProteinPackType] = useState<'monthly' | 'trial'>(resolvedInitPack);
  const [proteinOffDay, setProteinOffDay] = useState<StuvvyProOffDay>(initialProOffDay);

  const [currentMode, setCurrentMode] = useState<'subscription' | 'cart'>(checkoutMode);
  const [currentPlan, setCurrentPlan] = useState<PlanOption>(plan);
  const [totalRangeDays, setTotalRangeDays] = useState<number>(() =>
    initialIsPro ? (resolvedInitPack === 'trial' ? 1 : 28) : selectedDays
  );
  const [calendarDays, setCalendarDays] = useState<CalendarDay[]>(() =>
    initialIsPro
      ? buildStuvvyProCalendar(resolvedInitPack, 1, checkoutStartDate, initialProOffDay)
      : generateUpcomingDays(selectedDays, checkoutStartDate)
  );
  const [activeFoodDays, setActiveFoodDays] = useState<number>(() => {
    const init = initialIsPro
      ? buildStuvvyProCalendar(resolvedInitPack, 1, checkoutStartDate, initialProOffDay)
      : generateUpcomingDays(selectedDays, checkoutStartDate);
    return init.filter((d) => d.isDelivery).length;
  });
  const [formError, setFormError] = useState<string>('');
  const [modalError, setModalError] = useState<string>('');

  // Synchronize when parent navigation changes modes or plans
  React.useEffect(() => {
    setCurrentMode(checkoutMode);
    setCheckoutStep(1);
  }, [checkoutMode]);

  React.useEffect(() => {
    setCurrentPlan(plan);
    const planIsPro = isProteinBowlPlanName(plan.id) || isProteinBowlPlanName(plan.name);
    if (planIsPro) {
      setProteinPackType(initialProPack ?? (selectedDays === 1 || plan.defaultDays === 1 ? 'trial' : 'monthly'));
    }
    setCheckoutStep(1);
    setShowCalendarCustomize(false);
    setGoogleFormOpened(false);
    setRegistrationSubmittedConfirmed(false);
  }, [plan, initialProPack, selectedDays]);

  React.useEffect(() => {
    setProteinOffDay(initialProOffDay);
  }, [initialProOffDay]);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [mobileNumber, setMobileNumber] = useState(user?.mobileNumber || '');
  const [email, setEmail] = useState(() =>
    user?.email && user.email.includes('@') && !user.email.endsWith('@stuvvy.in')
      ? user.email
      : ''
  );
  const [dob, setDob] = useState(user?.dob || '');
  const [locality, setLocality] = useState(user?.locality || 'Saravanampatti');
  const [address, setAddress] = useState(user?.selectedAddress || user?.address || (user?.addresses && user.addresses[0]) || '');
  const [secondaryAddress, setSecondaryAddress] = useState(
    user?.addresses && user.addresses.length > 1 ? user.addresses[1] : ''
  );
  const [sameLocationForAllMeals, setSameLocationForAllMeals] = useState<boolean>(true);
  const [mealDeliveryLocations, setMealDeliveryLocations] = useState<MealDeliveryLocations>({
    Breakfast: 'Primary',
    Lunch: 'Secondary',
    Dinner: 'Primary',
  });
  const [subscriberType, setSubscriberType] = useState<'New Subscriber' | 'Renewal / Re-activation' | 'Plan Upgrade'>('New Subscriber');
  const [previousPlan, setPreviousPlan] = useState(user?.previousPlan || '');
  const [howHeard, setHowHeard] = useState('Direct Website');
  const [savingRegistration, setSavingRegistration] = useState(false);
  const [deliverySlot, setDeliverySlot] = useState('Morning Breakfast (7:30 - 8:30 AM)');
  const [referredByGymChoice, setReferredByGymChoice] = useState<'no' | 'yes'>(() =>
    initialReferredByGym || Boolean(initialGymName.trim()) ? 'yes' : 'no'
  );
  const [gymName, setGymName] = useState<string>(initialGymName);
  const [gymLocation, setGymLocation] = useState<string>(initialGymLocation);

  useEffect(() => {
    if (initialGymName.trim()) {
      setReferredByGymChoice('yes');
      setGymName(initialGymName);
      if (initialGymLocation.trim()) setGymLocation(initialGymLocation);
    }
  }, [initialGymName, initialGymLocation]);

  // Sync address, fullName, and mobile when user updates from customers.csv
  useEffect(() => {
    if (user?.selectedAddress) setAddress(user.selectedAddress);
    else if (user?.address) setAddress(user.address);
    else if (user?.addresses && user.addresses.length > 0) setAddress(user.addresses[0]);
    if (user?.fullName) setFullName(user.fullName);
    if (user?.mobileNumber) setMobileNumber(user.mobileNumber);
    if (user?.email && user.email.includes('@') && !user.email.endsWith('@stuvvy.in')) setEmail(user.email);
    if (user?.dob) setDob(user.dob);
    if (user?.locality) setLocality(user.locality);
  }, [user?.address, user?.selectedAddress, user?.addresses, user?.fullName, user?.mobileNumber, user?.email, user?.dob, user?.locality]);

  const [showAdminPaymentNotify, setShowAdminPaymentNotify] = useState<boolean>(false);
  const [orderId] = useState<string>(() => 'STV-' + Math.floor(100000 + Math.random() * 900000));

  const [checkoutStep, setCheckoutStep] = useState<1 | 2 | 3>(1);
  const [showCalendarCustomize, setShowCalendarCustomize] = useState<boolean>(false);
  const [googleFormOpened, setGoogleFormOpened] = useState<boolean>(false);
  const [registrationSubmittedConfirmed, setRegistrationSubmittedConfirmed] = useState<boolean>(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [paidSummary, setPaidSummary] = useState<StuvvyPaymentSuccessPayload | null>(null);
  const [paymentStatusState, setPaymentStatusState] = useState<'ready' | 'pending' | 'failed' | 'paid'>('ready');
  const [paymentStatusMsg, setPaymentStatusMsg] = useState('');

  // Monthly Plan meal-combination & period selector (1M / 3M / 6M / Custom)
  const [selectedMeals, setSelectedMeals] = useState<Array<'Breakfast' | 'Lunch' | 'Dinner'>>([
    'Breakfast',
    'Lunch',
    'Dinner',
  ]);
  const [subscriptionPeriod, setSubscriptionPeriod] = useState<'1M' | '3M' | '6M' | 'CUSTOM'>('1M');
  const [customMonthsCount, setCustomMonthsCount] = useState<number>(1);

  const isProteinBowl =
    isProteinBowlPlanName(currentPlan.id) || isProteinBowlPlanName(currentPlan.name);

  const isMonthlyStandard =
    !isProteinBowl &&
    ((currentPlan.id || '').toLowerCase() === 'monthly' ||
      ((currentPlan.name || '').toLowerCase().includes('monthly') && currentPlan.id !== '3plus1'));

  const monthlyTierRate = isProteinBowl
    ? PROTEIN_BOWL_MONTHLY_PRICE
    : getMonthlyBasePriceByMealCount(selectedMeals.length);
  const monthsMultiplier =
    subscriptionPeriod === '1M'
      ? 1
      : subscriptionPeriod === '3M'
        ? 3
        : subscriptionPeriod === '6M'
          ? 6
          : customMonthsCount;

  React.useEffect(() => {
    if (isProteinBowl) {
      setSelectedMeals((prev) => {
        const firstValid = prev.find((m) => m === 'Breakfast' || m === 'Dinner');
        const next: Array<'Breakfast' | 'Lunch' | 'Dinner'> = [firstValid || 'Breakfast'];
        if (prev.length === 1 && prev[0] === next[0]) return prev;
        return next;
      });
    }
  }, [isProteinBowl]);

  React.useEffect(() => {
    if (isProteinBowl) {
      const m = proteinPackType === 'trial' ? 1 : monthsMultiplier;
      const proDays = buildStuvvyProCalendar(proteinPackType, m, checkoutStartDate, proteinOffDay);
      setTotalRangeDays(proDays.length);
      setCalendarDays(proDays);
      setActiveFoodDays(proDays.filter((d) => d.isDelivery).length);
    } else {
      setTotalRangeDays(selectedDays);
      const newGen = generateUpcomingDays(selectedDays, checkoutStartDate);
      setCalendarDays(newGen);
      setActiveFoodDays(newGen.filter((d) => d.isDelivery).length);
    }
  }, [isProteinBowl, proteinPackType, proteinOffDay, monthsMultiplier, selectedDays, checkoutStartDate]);

  // Cart Subtotal calculation
  const cartSubtotal = cart.reduce((acc, item) => {
    const price = item.pricingOption === 'subsidized' ? item.item.subsidizedPrice : item.item.standardPrice;
    return acc + price * item.quantity;
  }, 0);

  // 3+1 Meal Pass pricing & eligibility (dynamically scales by selected Breakfast / Lunch / Dinner count)
  const is3Plus1 = currentPlan.id === '3plus1';
  const pricing3Plus1 = calculate3Plus1Pricing(user, selectedMeals.length);

  // Subscription calculation
  const proExpectedBowls = STUVVY_PRO_MONTHLY_BOWLS * monthsMultiplier;
  const ratePerDay = is3Plus1
    ? pricing3Plus1.finalPayable / 120
    : isProteinBowl
      ? proteinPackType === 'trial'
        ? STUVVY_PRO_SINGLE_TRIAL_PRICE
        : PROTEIN_BOWL_MONTHLY_PRICE / STUVVY_PRO_MONTHLY_BOWLS
      : isMonthlyStandard
        ? monthlyTierRate / 30
        : currentPlan.ratePerDay || currentPlan.price / (currentPlan.defaultDays || 1);

  const subscriptionPrice = is3Plus1
    ? pricing3Plus1.finalPayable
    : isProteinBowl
      ? proteinPackType === 'trial'
        ? activeFoodDays === 1
          ? STUVVY_PRO_SINGLE_TRIAL_PRICE
          : Math.round(activeFoodDays * STUVVY_PRO_SINGLE_TRIAL_PRICE)
        : activeFoodDays === proExpectedBowls
          ? PROTEIN_BOWL_MONTHLY_PRICE * monthsMultiplier
          : Math.round(activeFoodDays * (PROTEIN_BOWL_MONTHLY_PRICE / STUVVY_PRO_MONTHLY_BOWLS))
      : isMonthlyStandard
        ? totalRangeDays > 0 && activeFoodDays === totalRangeDays
          ? monthlyTierRate * monthsMultiplier
          : Math.round(activeFoodDays * ratePerDay)
        : Math.round(activeFoodDays * ratePerDay);

  const finalAmount = currentMode === 'cart' ? cartSubtotal : subscriptionPrice;

  // Optional Insulated Lunch Box Deposit (₹699) - Applicable to Weekly, Monthly, STUVVY PRO Monthly & 3+1 Plans
  const isEligibleForDeposit =
    currentMode === 'subscription' &&
    ((isProteinBowl && proteinPackType !== 'trial') ||
      (currentPlan.id || '').toLowerCase().includes('month') ||
      (currentPlan.id || '').toLowerCase().includes('week') ||
      (currentPlan.id || '').toLowerCase().includes('3plus1') ||
      (currentPlan.name || '').toLowerCase().includes('monthly') ||
      (currentPlan.name || '').toLowerCase().includes('weekly') ||
      (currentPlan.name || '').toLowerCase().includes('meal pass'));

  const [includeLunchBoxDeposit, setIncludeLunchBoxDeposit] = useState<boolean>(false);
  const [showSkipDepositModal, setShowSkipDepositModal] = useState<boolean>(false);
  const [hasConfirmedSkipDeposit, setHasConfirmedSkipDeposit] = useState<boolean>(false);
  const [skipDepositIntent, setSkipDepositIntent] = useState<'next-step' | 'register' | 'pay'>('next-step');

  // Refer & Eat (Monthly Plan Only): Friend's Stuvvy ID & Admin-Approved ₹200 Discount
  const [hasReferralChoice, setHasReferralChoice] = useState<'no' | 'yes'>('no');
  const [referralCodeInput, setReferralCodeInput] = useState<string>('');
  const [verifiedReferrer, setVerifiedReferrer] = useState<{
    stuvvyId: string;
    referrerName: string;
    referrerMobile: string;
  } | null>(null);
  const [referralVerifyError, setReferralVerifyError] = useState<string>('');
  const [verifyingReferral, setVerifyingReferral] = useState<boolean>(false);
  const [approvedReferralCreditsCount, setApprovedReferralCreditsCount] = useState<number>(0);
  const [applyReferralDiscount, setApplyReferralDiscount] = useState<boolean>(false);
  const referralDiscountTouchedRef = React.useRef<boolean>(false);

  const isMonthlyReferralPlan =
    currentMode === 'subscription' &&
    isMonthlyReferralEligiblePlan(
      isProteinBowl && proteinPackType === 'trial' ? 'STUVVY PRO Trial Bowl' : currentPlan.name
    );

  useEffect(() => {
    if (!isMonthlyReferralPlan) {
      setApplyReferralDiscount(false);
    } else if (approvedReferralCreditsCount > 0 && !referralDiscountTouchedRef.current) {
      setApplyReferralDiscount(true);
    }
  }, [isMonthlyReferralPlan, approvedReferralCreditsCount]);

  useEffect(() => {
    const rawMobile = (mobileNumber || user?.mobileNumber || '').replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(rawMobile)) {
      setApprovedReferralCreditsCount(0);
      return;
    }
    fetch(`/api/referrals?mobile=${encodeURIComponent(rawMobile)}&t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (data?.success) {
          const count = Number(data.approvedCreditsCount || 0);
          setApprovedReferralCreditsCount(count);
          if (count > 0 && isMonthlyReferralPlan && !referralDiscountTouchedRef.current) {
            setApplyReferralDiscount(true);
          }
        }
      })
      .catch(() => { });
  }, [mobileNumber, user?.mobileNumber, isMonthlyReferralPlan]);

  const depositAmount = (isEligibleForDeposit && includeLunchBoxDeposit) ? INSULATED_LUNCH_BOX_DEPOSIT : 0;
  const subtotalBeforeDiscount = finalAmount + depositAmount;
  const referralCalc = calculateReferralDiscountPayable({
    baseTotal: subtotalBeforeDiscount,
    planName: currentMode === 'cart' ? 'Custom Meal Cart' : currentPlan.name,
    approvedCreditsCount: approvedReferralCreditsCount,
    applyCredit: applyReferralDiscount,
  });
  const referralDiscountApplied = referralCalc.discountAmount;
  const finalPayableTotal = referralCalc.finalPayable;

  const handleIncrementDays = () => {
    const newCount = totalRangeDays + 1;
    setTotalRangeDays(newCount);
    const newGen = generateUpcomingDays(newCount, checkoutStartDate);
    setCalendarDays(newGen);
    setActiveFoodDays(newGen.filter(d => d.isDelivery).length);
  };

  const handleDecrementDays = () => {
    const newCount = Math.max(1, totalRangeDays - 1);
    setTotalRangeDays(newCount);
    const newGen = generateUpcomingDays(newCount, checkoutStartDate);
    setCalendarDays(newGen);
    setActiveFoodDays(newGen.filter(d => d.isDelivery).length);
  };

  const handleApplyWeeklyPlan = () => {
    const weekly = SUBSCRIPTION_PLANS.find(p => p.id === 'weekly') || SUBSCRIPTION_PLANS[1];
    setCurrentPlan(weekly);
    setTotalRangeDays(7);
    const newGen = generateUpcomingDays(7, checkoutStartDate);
    setCalendarDays(newGen);
    setActiveFoodDays(7);
    if (onSwitchPlan) {
      onSwitchPlan(weekly, 7, 689);
    }
  };

  const handleCalendarDaysChange = (updatedDays: CalendarDay[], activeCount: number) => {
    setCalendarDays(updatedDays);
    setActiveFoodDays(activeCount);
  };

  const handleToggleMonthlyMeal = (meal: 'Breakfast' | 'Lunch' | 'Dinner') => {
    setSelectedMeals((prev) => {
      if (prev.includes(meal)) {
        if (prev.length === 1) return prev; // at least 1 meal required
        return prev.filter((m) => m !== meal);
      }
      return [...prev, meal];
    });
  };

  const handleApplySubscriptionPeriod = (preset: '1M' | '3M' | '6M' | 'CUSTOM', explicitDays?: number) => {
    setSubscriptionPeriod(preset);
    if (isProteinBowl) {
      const m =
        preset === '1M' ? 1 : preset === '3M' ? 3 : preset === '6M' ? 6 : Math.max(1, Math.round((explicitDays || customMonthsCount * 28) / 28));
      const newGen = buildStuvvyProCalendar('monthly', m, checkoutStartDate, proteinOffDay);
      setTotalRangeDays(newGen.length);
      setCalendarDays(newGen);
      setActiveFoodDays(newGen.filter((d) => d.isDelivery).length);
      return;
    }
    const days =
      explicitDays ??
      (preset === '1M' ? 30 : preset === '3M' ? 90 : preset === '6M' ? 180 : Math.max(1, customMonthsCount * 30));
    setTotalRangeDays(days);
    const newGen = generateUpcomingDays(days, checkoutStartDate);
    setCalendarDays(newGen);
    setActiveFoodDays(newGen.filter((d) => d.isDelivery).length);
  };

  const validateCheckoutDetails = (): boolean => {
    const cleanName = fullName.trim();
    const cleanMob = mobileNumber.replace(/\D/g, '').slice(-10);
    const cleanAddr = address.trim();

    if (currentMode === 'cart' && cart.length === 0) {
      setFormError('Your meal tray is empty. Please add at least one meal item before checkout.');
      return false;
    }
    if (finalPayableTotal <= 0) {
      setFormError('Order total must be greater than ₹0.');
      return false;
    }
    if (cleanName.length < 2) {
      setFormError('Please enter your Full Name.');
      document.getElementById('checkout-details-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    if (!/^[6-9]\d{9}$/.test(cleanMob)) {
      setFormError('Please enter a valid 10-digit Indian Mobile Number.');
      document.getElementById('checkout-details-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    if (cleanAddr.length < 8) {
      setFormError('Please enter your complete Delivery Address (house/flat, street, area).');
      document.getElementById('checkout-details-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    if (selectedMeals.length >= 2 && !sameLocationForAllMeals && secondaryAddress.trim().length < 8) {
      setFormError('Since selected meals go to two different locations, please enter Address 2 (Secondary / Office Address).');
      document.getElementById('checkout-details-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    if (isProteinBowl && referredByGymChoice === 'yes') {
      if (gymName.trim().length < 2) {
        setFormError('Please enter the Gym Name that referred you, or select "No" for individual orders.');
        document.getElementById('gym-referral-dropdown-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return false;
      }
      if (gymLocation.trim().length < 2) {
        setFormError('Please enter the Gym Location / Area for commission tracking.');
        document.getElementById('gym-referral-dropdown-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return false;
      }
    }
    setFormError('');
    return true;
  };

  const submitRegistrationToBackend = async (
    actionType: 'submit_registration' | 'report_payment_status',
    paymentState: 'payment_pending' | 'payment_verification_pending' | 'payment_failed',
    receiptNote?: string,
    paymentMeta?: {
      paymentMethod?: string;
      upiVpa?: string;
      paymentReference?: string;
    }
  ): Promise<{ ok: boolean; error?: string }> => {
    const cleanMob = mobileNumber.replace(/\D/g, '').slice(-10);
    try {
      const res = await fetch('/api/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: actionType,
          orderId,
          customerName: fullName.trim(),
          customerMobile: cleanMob,
          dob: dob.trim(),
          address: address.trim(),
          secondaryAddress: secondaryAddress.trim(),
          sameLocationForAllMeals: selectedMeals.length >= 2 ? sameLocationForAllMeals : true,
          mealDeliveryLocations:
            selectedMeals.length >= 2 && !sameLocationForAllMeals ? mealDeliveryLocations : undefined,
          locality: locality || user?.locality || 'Coimbatore',
          email: email.trim(),
          subscriberType,
          previousPlan: subscriberType === 'New Subscriber' ? '' : previousPlan.trim(),
          howHeard,
          planName:
            currentMode === 'cart'
              ? 'Custom Meal Order'
              : isProteinBowl
                ? proteinPackType === 'trial'
                  ? 'STUVVY PRO Trial Bowl'
                  : 'STUVVY PRO'
                : currentPlan.name,
          restDay: isProteinBowl && proteinPackType === 'monthly' ? proteinOffDay : undefined,
          referredByGym: isProteinBowl ? referredByGymChoice === 'yes' : undefined,
          gymName: isProteinBowl && referredByGymChoice === 'yes' ? gymName.trim() : undefined,
          gymLocation: isProteinBowl && referredByGymChoice === 'yes' ? gymLocation.trim() : undefined,
          requestedMeals: isProteinBowl || isMonthlyStandard || is3Plus1 ? selectedMeals : ['Breakfast', 'Lunch', 'Dinner'],
          startDate: checkoutStartDate,
          paymentAmount: String(finalPayableTotal),
          hasInsulatedLunchBox: Boolean(isEligibleForDeposit && includeLunchBoxDeposit),
          lunchBoxDeposit: depositAmount,
          referralCode: isMonthlyReferralPlan && verifiedReferrer ? verifiedReferrer.stuvvyId : undefined,
          applyReferralDiscount: Boolean(isMonthlyReferralPlan && referralDiscountApplied > 0),
          paymentState,
          paymentMethod: paymentMeta?.paymentMethod || 'UPI QR',
          upiVpa: paymentMeta?.upiVpa || STUVVY_OFFICIAL_UPI_VPA,
          paymentReference: paymentMeta?.paymentReference || orderId,
          ...(receiptNote ? { receiptNote } : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        return { ok: false, error: data?.error || 'Could not save registration details.' };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error communicating with server. Please retry.' };
    }
  };

  const handleVerifyReferrerCode = async () => {
    setReferralVerifyError('');
    const cleanInput = normalizeStuvvyIdInput(referralCodeInput);
    if (!cleanInput) {
      setVerifiedReferrer(null);
      return;
    }
    if (!isMonthlyReferralPlan) {
      setReferralVerifyError('Refer & Eat codes are strictly applicable to Monthly Plans only.');
      return;
    }
    setVerifyingReferral(true);
    try {
      const res = await fetch('/api/referrals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'validate_code',
          referralCode: cleanInput,
          selfMobile: mobileNumber,
          planName: currentPlan.name,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setVerifiedReferrer(null);
        setReferralVerifyError(data?.error || 'Invalid Referrer Stuvvy ID.');
        return;
      }
      setReferralCodeInput(data.stuvvyId);
      setVerifiedReferrer({
        stuvvyId: data.stuvvyId,
        referrerName: data.referrerName,
        referrerMobile: data.referrerMobile,
      });
    } catch {
      setReferralVerifyError('Network error verifying Stuvvy ID.');
    } finally {
      setVerifyingReferral(false);
    }
  };

  const buildAdminWhatsAppNotifyUrl = () => {
    const mealSummary = is3Plus1
      ? `${selectedMeals.join(', ')} (3+1 Meal Pass • 120 Days)`
      : isProteinBowl || isMonthlyStandard
        ? `${selectedMeals.join(', ')} (${monthsMultiplier} Month${monthsMultiplier > 1 ? 's' : ''})`
        : `${activeFoodDays} Days`;
    const msg = [
      `Hi Stuvvy Administrator, New Subscription Registration!`,
      `Ref ID: ${orderId}`,
      `Subscriber: ${fullName || 'Guest'} (+91 ${mobileNumber || ''})`,
      `Plan: ${currentMode === 'cart' ? 'Custom Meal Order' : currentPlan.name} (${mealSummary})`,
      `Start Date: ${checkoutStartDate}`,
      `Packaging: ${isEligibleForDeposit && includeLunchBoxDeposit ? 'Insulated Lunch Box (₹699 Deposit)' : 'Regular Packaging'}`,
      ...(isProteinBowl && referredByGymChoice === 'yes' && gymName.trim()
        ? [`Gym Referral: ${gymName.trim()}${gymLocation.trim() ? ` (${gymLocation.trim()})` : ''}`]
        : []),
      ...(verifiedReferrer ? [`Referred By: ${verifiedReferrer.referrerName} (${verifiedReferrer.stuvvyId})`] : []),
      ...(referralDiscountApplied > 0 ? [`Refer & Eat Discount Applied: -₹${referralDiscountApplied}`] : []),
      `Total Payable: ₹${finalPayableTotal}`,
      `Address: ${address}`,
      googleFormOpened
        ? `Status: I have completed the Stuvvy Registration Google Form. Please verify and activate my meals.`
        : `Status: Ready to register & settle payment.`,
    ].join('\n');
    return `https://wa.me/919344795832?text=${encodeURIComponent(msg)}`;
  };

  const proceedToSlide3WithBoxCheck = () => {
    if (!validateCheckoutDetails()) {
      setCheckoutStep(2);
      return;
    }
    if (isEligibleForDeposit && !includeLunchBoxDeposit && !hasConfirmedSkipDeposit) {
      setSkipDepositIntent('next-step');
      setShowSkipDepositModal(true);
      return;
    }
    setCheckoutStep(3);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenGoogleRegistrationForm = async () => {
    if (!validateCheckoutDetails()) {
      setCheckoutStep(2);
      return;
    }
    if (isEligibleForDeposit && !includeLunchBoxDeposit && !hasConfirmedSkipDeposit) {
      setSkipDepositIntent('register');
      setShowSkipDepositModal(true);
      return;
    }
    setSavingRegistration(true);
    setModalError('');
    const saved = await submitRegistrationToBackend(
      'submit_registration',
      'payment_pending',
      'Direct Website Registration Form submitted by customer; payment pending'
    );
    setSavingRegistration(false);
    if (!saved.ok) {
      setModalError(saved.error || 'Could not save registration details. Please check your entries.');
      return;
    }
    setGoogleFormOpened(true);
    setRegistrationSubmittedConfirmed(true);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateCheckoutDetails()) {
      setCheckoutStep(2);
      return;
    }
    setModalError('');

    // Intercept: If customer is opting for Weekly/Monthly plan without selecting the deposit, show confirmation popup
    if (isEligibleForDeposit && !includeLunchBoxDeposit && !hasConfirmedSkipDeposit) {
      setSkipDepositIntent('pay');
      setShowSkipDepositModal(true);
      return;
    }

    setShowAdminPaymentNotify(true);
    // Record registration & pending payment in backend + trigger Admin Notification (never counts as active kitchen subscription yet)
    const saved = await submitRegistrationToBackend('submit_registration', 'payment_pending');
    if (!saved.ok) {
      setModalError(saved.error || 'Could not log registration on server. You can still message Admin directly.');
    }
  };

  const handleGatewayPaymentSubmitted = async (res: StuvvyPaymentSuccessPayload) => {
    if (!validateCheckoutDetails()) return;
    setIsProcessing(true);
    setModalError('');

    const saved = await submitRegistrationToBackend(
      'report_payment_status',
      'payment_verification_pending',
      res.note,
      {
        paymentMethod: res.paymentMethod,
        upiVpa: res.upiVpa,
        paymentReference: res.utrReference,
      }
    );

    if (!saved.ok) {
      setIsProcessing(false);
      setPaymentStatusState('pending');
      setModalError(saved.error || 'Could not submit payment confirmation. Please retry.');
      throw new Error(saved.error || 'Could not submit payment confirmation. Please retry.');
    }

    setPaymentStatusState('paid');
    setPaymentStatusMsg('');
    setPaidSummary(res);
    setIsProcessing(false);
    setIsSuccess(true);
    setShowAdminPaymentNotify(false);

    try {
      const existingRaw = localStorage.getItem('stuvvy_user');
      const prevUser = existingRaw ? JSON.parse(existingRaw) : user || {};
      localStorage.setItem(
        'stuvvy_user',
        JSON.stringify({
          ...prevUser,
          fullName: fullName.trim() || prevUser?.fullName,
          mobileNumber: mobileNumber.replace(/\D/g, '').slice(-10) || prevUser?.mobileNumber,
          currentPlan: 'No Active Plan',
          plan: undefined,
          pendingPlan: is3Plus1 ? 'Stuvvy 3+1 Meal Pass' : currentPlan.name,
          paymentAmount: String(finalPayableTotal),
          paymentStatus: 'VERIFICATION PENDING',
          subscriptionStatus: 'Verification Pending',
          startDate: checkoutStartDate,
        })
      );
    } catch { }
  };

  if (isSuccess && paidSummary) {
    const planDisplayName = currentMode === 'cart' ? 'Custom Meal Order' : currentPlan.name;
    const mealSummary = is3Plus1
      ? `${selectedMeals.join(', ')} (3+1 Pass • 120 Days)`
      : isProteinBowl || isMonthlyStandard
        ? `${selectedMeals.join(', ')} (${monthsMultiplier} Month${monthsMultiplier > 1 ? 's' : ''})`
        : `${activeFoodDays} Delivery Days`;

    return (
      <div className="pt-4 pb-10 w-full max-w-4xl mx-auto space-y-5">
        <LivePaymentVerificationCard
          customerName={fullName || user?.fullName || 'Subscriber'}
          customerMobile={mobileNumber.replace(/\D/g, '').slice(-10)}
          planName={planDisplayName}
          mealsSummary={mealSummary}
          startDate={checkoutStartDate}
          orderId={paidSummary.orderId}
          amount={paidSummary.amount}
          upiVpa={paidSummary.upiVpa}
          utrReference={paidSummary.utrReference}
          initialPaymentState="payment_verification_pending"
          initialSubscriptionState="inactive"
          onApprovedProceed={() => {
            try {
              const existingRaw = localStorage.getItem('stuvvy_user');
              const prevUser = existingRaw ? JSON.parse(existingRaw) : user || {};
              localStorage.setItem(
                'stuvvy_user',
                JSON.stringify({
                  ...prevUser,
                  currentPlan: is3Plus1 ? 'Stuvvy 3+1 Meal Pass' : currentPlan.name,
                  plan: is3Plus1 ? 'Stuvvy 3+1 Meal Pass' : currentPlan.name,
                  paymentStatus: 'PAID',
                  subscriptionStatus: 'Active',
                })
              );
            } catch { }
            onCompleteCheckout(
              currentMode === 'subscription' ? calendarDays : undefined,
              {
                insulatedLunchBox: isEligibleForDeposit && includeLunchBoxDeposit,
                depositAmount: depositAmount,
                totalPaid: finalPayableTotal,
                selectedMeals: isProteinBowl || isMonthlyStandard ? selectedMeals : undefined,
                subscriptionMonths: isProteinBowl || isMonthlyStandard ? monthsMultiplier : undefined,
                paymentVerified: true,
              }
            );
          }}
          onContinueImmediately={onBack}
          onBrowsePlans={onBack}
          onRetryPayment={() => {
            setIsSuccess(false);
            setShowAdminPaymentNotify(true);
          }}
          onCancelledSubscription={() => {
            setIsSuccess(false);
            setPaidSummary(null);
            onBack();
          }}
        />

        {/* Keep Gateway Modal mounted in case user clicks Retry inside checkout */}
        <StuvvyPaymentGatewayModal
          isOpen={showAdminPaymentNotify}
          orderId={orderId}
          customerName={fullName || 'Stuvvy Subscriber'}
          customerMobile={mobileNumber.replace(/\D/g, '').slice(-10)}
          customerEmail={email}
          customerAddress={address}
          planName={planDisplayName}
          mealsSummary={mealSummary}
          startDate={checkoutStartDate}
          amount={finalPayableTotal}
          requestedMeals={isProteinBowl || isMonthlyStandard || is3Plus1 ? selectedMeals : ['Breakfast', 'Lunch', 'Dinner']}
          hasInsulatedLunchBox={Boolean(isEligibleForDeposit && includeLunchBoxDeposit)}
          lunchBoxDeposit={depositAmount}
          onClose={() => setShowAdminPaymentNotify(false)}
          onPaymentSubmitted={handleGatewayPaymentSubmitted}
        />
      </div>
    );
  }

  return (
    <div className="py-2 sm:py-4 w-full max-w-full space-y-5">

      {/* Top Header Row + Interactive 3-Slide Stepper */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-700 hover:text-zinc-950 bg-white/95 px-3.5 py-2 rounded-full transition-all border border-[#E4D9C5] shadow-2xs cursor-pointer self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Plans</span>
          </button>

          {/* Mode Selector Toggle if cart has items */}
          {cart.length > 0 && (
            <div className="flex items-center bg-zinc-100 p-1 rounded-2xl border border-zinc-200 text-xs font-extrabold self-start sm:self-auto">
              <button
                onClick={() => setCurrentMode('cart')}
                className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${currentMode === 'cart'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
                  }`}
              >
                <ShoppingBag className="w-3.5 h-3.5 text-orange-500" />
                <span>Meal Cart (₹{cartSubtotal})</span>
              </button>
              <button
                onClick={() => setCurrentMode('subscription')}
                className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${currentMode === 'subscription'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
                  }`}
              >
                <CalendarIcon className="w-3.5 h-3.5 text-orange-500" />
                <span>Subscription Plan ({currentPlan.name})</span>
              </button>
            </div>
          )}
        </div>

        {/* Interactive 3-Step Progress Stepper (Click any step or use Next / Back) */}
        <div className="bg-white border border-[#E4D9C5] rounded-2xl p-2 sm:p-2.5 shadow-2xs grid grid-cols-3 gap-1.5 sm:gap-2.5">
          {[
            { num: 1 as const, label: currentMode === 'cart' ? 'Meals & Slot' : 'Plan & Meals', short: 'Plan' },
            { num: 2 as const, label: 'Box & Delivery', short: 'Delivery' },
            { num: 3 as const, label: 'Review & Pay', short: 'Pay' },
          ].map((s) => {
            const isCurrent = checkoutStep === s.num;
            const isCompleted = checkoutStep > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num === 3) {
                    proceedToSlide3WithBoxCheck();
                    return;
                  }
                  setCheckoutStep(s.num);
                }}
                className={`min-h-[42px] px-2.5 sm:px-4 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${isCurrent
                  ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] shadow-sm'
                  : isCompleted
                    ? 'bg-[#ECFDF5] text-[#0F4F2B] border border-[#BBF7D0]'
                    : 'bg-[#FBF7EE] text-[#525B55] hover:bg-[#F2E9D5]'
                  }`}
              >
                <span className="hidden sm:inline truncate">{s.label}</span>
                <span className="sm:hidden truncate">{s.short}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">

        {/* LEFT COLUMN: SLIDE WIZARD CARDS (ONE STEP AT A TIME, ZERO SQUEEZE) */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-5 min-w-0">

          {/* ===================================================================== */}
          {/* SLIDE 1: MEAL SELECTION, PERIOD & START DATE                          */}
          {/* ===================================================================== */}
          {checkoutStep === 1 && (
            <div className="space-y-4">
              {currentMode === 'cart' ? (
                <div className="bg-white border border-[#E4D9C5] rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base sm:text-lg font-black font-heading text-[#0B261A]">
                        Review Selected Meals
                      </h2>
                    </div>
                    <span className="text-xs font-extrabold text-[#0F4F2B] bg-[#ECFDF5] px-2.5 py-1 rounded-full border border-[#BBF7D0]">
                      {cart.reduce((a, b) => a + b.quantity, 0)} Items
                    </span>
                  </div>

                  <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                    {cart.length === 0 ? (
                      <div className="py-6 text-center space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 mx-auto flex items-center justify-center">
                          <ShoppingBag className="w-6 h-6" />
                        </div>
                        <div className="space-y-1">
                          <div className="text-sm font-black text-zinc-900">Your meal tray is empty</div>
                          <p className="text-xs text-zinc-500">Pick any delicious fresh meal from the menu to checkout.</p>
                        </div>
                        <button
                          type="button"
                          onClick={onBack}
                          className="inline-flex items-center gap-1.5 bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-extrabold text-xs py-2 px-4 rounded-xl shadow-xs transition-all cursor-pointer"
                        >
                          <span>Browse Menu</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      cart.map((cartItem) => (
                        <div
                          key={cartItem.item.id}
                          className="flex items-center justify-between p-3 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5]"
                        >
                          <div className="flex items-center gap-3">
                            <img
                              src={cartItem.item.image}
                              alt={cartItem.item.name}
                              className="w-12 h-12 rounded-xl object-cover border border-zinc-200"
                            />
                            <div>
                              <div className="text-xs font-black text-zinc-950 font-heading">
                                {cartItem.item.name}
                              </div>
                              <div className="text-[11px] text-zinc-500 font-medium">
                                Qty: {cartItem.quantity} × ₹{cartItem.item.standardPrice}
                              </div>
                            </div>
                          </div>

                          <div className="text-xs font-black text-zinc-950">
                            ₹{cartItem.quantity * cartItem.item.standardPrice}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Delivery slot */}
                  <div className="pt-3 border-t border-zinc-100 space-y-2">
                    <label className="text-xs font-bold text-zinc-700 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Delivery Time Slot</span>
                    </label>
                    <select
                      value={deliverySlot}
                      onChange={(e) => setDeliverySlot(e.target.value)}
                      className="w-full bg-white border border-zinc-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#82CAA0]"
                    >
                      <option>Morning Breakfast (7:30 - 8:30 AM)</option>
                      <option>Afternoon Lunch (12:30 - 1:30 PM)</option>
                      <option>Evening Dinner (7:30 - 8:30 PM)</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-[#E4D9C5] rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap border-b border-zinc-100 pb-3">
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base sm:text-lg font-black font-heading text-[#0B261A]">
                        Customize {currentPlan.name}
                      </h2>
                    </div>

                    <div className="text-xs font-extrabold text-[#0F4F2B] bg-[#ECFDF5] border border-[#BBF7D0] px-3 py-1 rounded-full">
                      {activeFoodDays} Service Days
                    </div>
                  </div>

                  {isProteinBowl && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-[#FBF7EE] text-[#144D2E] border border-[#D8C79D] space-y-4">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#C2410C]">
                            EXCLUSIVE FOR GYMS &amp; FITNESS MEMBERS
                          </div>
                          <div className="text-sm font-black text-[#144D2E] mt-0.5">
                            STUVVY PRO &bull; Your Workout. Our Fuel.
                          </div>
                          <p className="text-[11px] text-[#3D5245] mt-1">
                            High-protein Chicken, Eggs, Paneer &amp; Soya bowls &bull; {STUVVY_PRO_BOWLS_PER_WEEK} bowls/week (Sunday off by default, or pick your rest day)
                          </p>
                        </div>
                        <span className="text-[11px] font-black text-[#144D2E] bg-[#DCF2E3] border border-[#82CAA0] px-3 py-1 rounded-full shrink-0 tabular-nums">
                          {proteinPackType === 'trial'
                            ? `₹${STUVVY_PRO_SINGLE_TRIAL_PRICE} Trial Bowl`
                            : `₹${PROTEIN_BOWL_MONTHLY_PRICE.toLocaleString('en-IN')} / mo`}
                        </span>
                      </div>

                      {/* Pack Type: Monthly Pack vs Single Trial Pack */}
                      <div className="space-y-2 pt-3 border-t border-[#E4D9C5]">
                        <span className="text-[10.5px] font-black text-[#144D2E] uppercase tracking-wider block">
                          Choose Pack Option
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => setProteinPackType('monthly')}
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${proteinPackType === 'monthly'
                              ? 'bg-[#DCF2E3] text-[#144D2E] border-[#1F7A47] ring-1 ring-[#82CAA0] shadow-2xs'
                              : 'bg-white text-[#3D5245] border-[#E4D9C5] hover:border-[#82CAA0]'
                              }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-black">Monthly Pack</span>
                              <span className="text-xs font-black tabular-nums">₹{PROTEIN_BOWL_MONTHLY_PRICE.toLocaleString('en-IN')}</span>
                            </div>
                            <div className="text-[10.5px] opacity-90 mt-0.5">
                              {STUVVY_PRO_MONTHLY_BOWLS} Bowls ({STUVVY_PRO_BOWLS_PER_WEEK} bowls/wk &times; 4 wks)
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => setProteinPackType('trial')}
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${proteinPackType === 'trial'
                              ? 'bg-[#FFF7ED] text-[#C2410C] border-[#EA580C] ring-1 ring-[#FDBA74] shadow-2xs'
                              : 'bg-white text-[#3D5245] border-[#E4D9C5] hover:border-[#FDBA74]'
                              }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-black">Single Trial Bowl</span>
                              <span className="text-xs font-black tabular-nums">₹{STUVVY_PRO_SINGLE_TRIAL_PRICE}</span>
                            </div>
                            <div className="text-[10.5px] opacity-90 mt-0.5">
                              1 Trial Bowl (₹5,699 / 24 bowls)
                            </div>
                          </button>
                        </div>
                      </div>

                      {/* Meal Session Toggle */}
                      <div className="space-y-2 pt-3 border-t border-[#E4D9C5]">
                        <span className="text-[10.5px] font-black text-[#144D2E] uppercase tracking-wider block">
                          Select Meal Session (1 Protein Bowl / Day)
                        </span>
                        <div className="grid grid-cols-2 gap-2.5">
                          {(['Breakfast', 'Dinner'] as const).map((meal) => {
                            const checked = selectedMeals[0] === meal;
                            return (
                              <button
                                key={meal}
                                type="button"
                                onClick={() => setSelectedMeals([meal])}
                                className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${checked
                                  ? 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0] shadow-2xs'
                                  : 'bg-white text-[#4D6155] border-[#E4DCCB] hover:border-[#82CAA0]'
                                  }`}
                              >
                                <span>{checked ? '✓' : '+'}</span>
                                <span>{meal} Bowl</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Weekly Off-Day Selector + Period for Monthly Pack */}
                      {proteinPackType === 'monthly' && (
                        <>
                          <div className="pt-3 border-t border-[#E4D9C5] space-y-2">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[10.5px] font-black text-[#144D2E] uppercase tracking-wider">
                                Weekly Rest / Off Day (6 Bowls / Week)
                              </span>
                              <span className="text-[10.5px] font-bold text-[#C2410C]">
                                Selected Off Day: {proteinOffDay}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {PRO_WEEKDAY_OFF_OPTIONS.map((opt) => {
                                const isActive = proteinOffDay === opt.day;
                                return (
                                  <button
                                    key={opt.day}
                                    type="button"
                                    onClick={() => setProteinOffDay(opt.day)}
                                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${isActive
                                      ? 'bg-[#FFF7ED] text-[#C2410C] border-[#EA580C]'
                                      : 'bg-white text-[#3D5245] border-[#E4D9C5] hover:border-[#82CAA0]'
                                      }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="pt-3 border-t border-[#E4D9C5] space-y-2">
                            <span className="text-[10.5px] font-black text-[#144D2E] uppercase tracking-wider block">
                              Subscription Period
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              {([
                                { id: '1M', label: '1 Month (24 Bowls)' },
                                { id: '3M', label: '3 Months (72 Bowls)' },
                                { id: '6M', label: '6 Months (144 Bowls)' },
                                { id: 'CUSTOM', label: 'Custom' },
                              ] as const).map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handleApplySubscriptionPeriod(opt.id)}
                                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${subscriptionPeriod === opt.id
                                    ? 'bg-[#FEF0C7] border-[#E6C26B] text-[#6E470A]'
                                    : 'bg-white text-[#3D5245] border-[#E4D9C5] hover:bg-[#EFECE6]'
                                    }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                              {subscriptionPeriod === 'CUSTOM' && (
                                <div className="flex items-center gap-1.5">
                                  <label className="text-[11px] font-bold text-[#3D5245]">Months:</label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={12}
                                    value={customMonthsCount}
                                    onChange={(e) => {
                                      const m = Math.max(1, Math.min(12, parseInt(e.target.value || '1', 10)));
                                      setCustomMonthsCount(m);
                                      handleApplySubscriptionPeriod('CUSTOM', m * 28);
                                    }}
                                    className="w-16 min-h-[36px] px-2.5 py-1 rounded-xl border border-[#E4D9C5] bg-white text-xs font-black text-[#144D2E]"
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {isMonthlyStandard && (
                    <div className="p-4 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-3.5">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs font-black text-[#0B261A] uppercase tracking-wider">
                            Choose Your Meal Sessions
                          </span>
                          <span className="text-[11px] font-black text-[#134E26] bg-[#EAF7EE] border border-[#C9E7D2] px-2.5 py-0.5 rounded-full">
                            {selectedMeals.length === 1
                              ? `1 Meal • ₹${MONTHLY_MEAL_TIERS.oneMeal.toLocaleString('en-IN')}/mo`
                              : selectedMeals.length === 2
                                ? `2 Meals • ₹${MONTHLY_MEAL_TIERS.twoMeals.toLocaleString('en-IN')}/mo`
                                : `All 3 Meals • ₹${MONTHLY_MEAL_TIERS.threeMeals.toLocaleString('en-IN')}/mo`}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          {(['Breakfast', 'Lunch', 'Dinner'] as const).map((meal) => {
                            const checked = selectedMeals.includes(meal);
                            return (
                              <button
                                key={meal}
                                type="button"
                                onClick={() => handleToggleMonthlyMeal(meal)}
                                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${checked
                                  ? 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0] shadow-2xs'
                                  : 'bg-white text-[#4D6155] border-[#E4DCCB] hover:border-[#82CAA0]'
                                  }`}
                              >
                                <span>{checked ? '✓' : '+'}</span>
                                <span>{meal}</span>
                              </button>
                            );
                          })}
                        </div>
                        <p className="text-[11px] text-[#6B726C]">
                          1 Meal ₹1,399 • 2 Meals ₹1,899 • 3 Meals ₹2,499/mo
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#E4D9C5] space-y-2">
                        <span className="text-xs font-black text-[#0B261A] uppercase tracking-wider block">
                          Subscription Period
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {([
                            { id: '1M', label: '1 Month' },
                            { id: '3M', label: '3 Months' },
                            { id: '6M', label: '6 Months' },
                            { id: 'CUSTOM', label: 'Custom' },
                          ] as const).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleApplySubscriptionPeriod(opt.id)}
                              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${subscriptionPeriod === opt.id
                                ? 'bg-[#FEF0C7] border border-[#E6C26B] text-[#6E470A] shadow-2xs'
                                : 'bg-white text-[#525B55] border border-[#E4D9C5] hover:bg-[#EFECE6]'
                                }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                          {subscriptionPeriod === 'CUSTOM' && (
                            <div className="flex items-center gap-1.5">
                              <label className="text-[11px] font-bold text-[#525B55]">Months:</label>
                              <input
                                type="number"
                                min={1}
                                max={12}
                                value={customMonthsCount}
                                onChange={(e) => {
                                  const m = Math.max(1, Math.min(12, parseInt(e.target.value || '1', 10)));
                                  setCustomMonthsCount(m);
                                  handleApplySubscriptionPeriod('CUSTOM', m * 30);
                                }}
                                className="w-16 min-h-[38px] px-2 rounded-xl border border-[#E4D9C5] bg-white text-xs font-black text-center"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {is3Plus1 && (
                    <div className="p-4 rounded-2xl bg-[#FBF7EE] border border-[#D49B35]/60 space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-black text-[#0B261A] uppercase tracking-wider">
                          3+1 Pass • Choose Your Meal Sessions
                        </span>
                        <span className="text-[11px] font-black text-[#134E26] bg-[#EAF7EE] border border-[#C9E7D2] px-2.5 py-0.5 rounded-full">
                          {selectedMeals.length === 1
                            ? `1 Meal • ₹${THREE_PLUS_ONE_MEAL_TIERS.oneMeal.toLocaleString('en-IN')} / 4 mos`
                            : selectedMeals.length === 2
                              ? `2 Meals • ₹${THREE_PLUS_ONE_MEAL_TIERS.twoMeals.toLocaleString('en-IN')} / 4 mos`
                              : `All 3 Meals • ₹${THREE_PLUS_ONE_MEAL_TIERS.threeMeals.toLocaleString('en-IN')} / 4 mos`}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {(['Breakfast', 'Lunch', 'Dinner'] as const).map((meal) => {
                          const checked = selectedMeals.includes(meal);
                          return (
                            <button
                              key={meal}
                              type="button"
                              onClick={() => handleToggleMonthlyMeal(meal)}
                              className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${checked
                                ? 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0] shadow-2xs'
                                : 'bg-white text-[#525B55] border-[#E4D9C5] hover:border-[#82CAA0]'
                                }`}
                            >
                              <span>{checked ? '✓' : '+'}</span>
                              <span>{meal}</span>
                            </button>
                          );
                        })}
                      </div>

                      <p className="text-[11px] text-[#525B55]">
                        1M ₹{THREE_PLUS_ONE_MEAL_TIERS.oneMeal.toLocaleString('en-IN')} • 2M ₹{THREE_PLUS_ONE_MEAL_TIERS.twoMeals.toLocaleString('en-IN')} • 3M ₹{THREE_PLUS_ONE_MEAL_TIERS.threeMeals.toLocaleString('en-IN')} (4th Mo Free)
                      </p>
                    </div>
                  )}

                  {/* Start Date Picker */}
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FBF7EE] border border-[#E4D9C5] rounded-xl px-4 py-3">
                    <span className="text-xs font-bold text-[#0B261A]">Start Date</span>
                    <input
                      type="date"
                      min={todayIstStr}
                      value={checkoutStartDate}
                      onChange={(e) => setCheckoutStartDate(e.target.value || todayIstStr)}
                      className="px-3 py-2 rounded-lg border border-[#D4CEBF] bg-white text-xs font-black text-[#0B261A] outline-none focus:border-[#82CAA0]"
                    />
                  </div>

                  {/* Compact Collapsible Calendar Customize Drawer (Keeps Step 1 short & clean) */}
                  <div className="border border-[#E4D9C5] rounded-2xl overflow-hidden bg-[#FBF7EE]">
                    <button
                      type="button"
                      onClick={() => setShowCalendarCustomize((v) => !v)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-extrabold text-[#0B261A] hover:bg-[#F2E9D5] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <CalendarIcon className="w-4 h-4 text-[#D49B35]" />
                        <span>Preview or Adjust Individual Delivery Dates ({activeFoodDays} days)</span>
                      </span>
                      <span className="text-[11px] font-bold text-[#0F4F2B] underline">
                        {showCalendarCustomize ? 'Hide Calendar' : 'Customize Dates'}
                      </span>
                    </button>

                    {showCalendarCustomize && (
                      <div className="p-3 sm:p-4 bg-white border-t border-[#E4D9C5]">
                        <SubscriptionCalendar
                          totalRangeDays={totalRangeDays}
                          ratePerDay={ratePerDay}
                          isPaid={false}
                          startDate={checkoutStartDate}
                          onDaysChange={handleCalendarDaysChange}
                          onPeriodChange={handleApplySubscriptionPeriod}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Approved Refer & Eat Profile Credit Quick Notice on Step 1 */}
              {currentMode === 'subscription' && isMonthlyReferralPlan && approvedReferralCreditsCount > 0 && (
                <label className="flex items-start gap-3 p-4 rounded-2xl bg-[#ECFDF5] border border-[#BBF7D0] cursor-pointer select-none shadow-xs">
                  <input
                    type="checkbox"
                    checked={applyReferralDiscount}
                    onChange={(e) => {
                      referralDiscountTouchedRef.current = true;
                      setApplyReferralDiscount(e.target.checked);
                    }}
                    className="w-4 h-4 mt-0.5 accent-[#0F4F2B] cursor-pointer shrink-0"
                  />
                  <div className="text-xs space-y-0.5">
                    <div className="font-black text-[#0F4F2B] flex items-center gap-1.5 flex-wrap">
                      <Gift className="w-4 h-4 shrink-0" />
                      <span>
                        ₹{approvedReferralCreditsCount * 200} Refer &amp; Eat Credit in Your Profile (Deduct ₹200 / -₹200)
                      </span>
                    </div>
                    <p className="text-[11px] text-[#525B55] font-medium">
                      Applied automatically on your next Monthly Plan payment.
                    </p>
                  </div>
                </label>
              )}

              {/* Bottom-right Continue CTA lives inside Order & Billing Summary to avoid duplicate buttons */}
            </div>
          )}

          {/* ===================================================================== */}
          {/* SLIDE 2: OPTIONAL INSULATED BOX + SUBSCRIBER & DELIVERY ADDRESS       */}
          {/* ===================================================================== */}
          {checkoutStep === 2 && (
            <div className="space-y-4">
              {isEligibleForDeposit && (
                <label
                  id="lunchbox-deposit-section"
                  htmlFor="lunchbox-deposit-checkbox"
                  className={`flex items-center justify-between gap-3 rounded-2xl px-4 sm:px-5 py-4 border shadow-xs cursor-pointer select-none transition-all ${includeLunchBoxDeposit
                    ? 'border-orange-500 ring-2 ring-orange-500/15 bg-orange-50/20'
                    : 'bg-white border-[#E4D9C5] hover:border-[#C6E1CF]'
                    }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      id="lunchbox-deposit-checkbox"
                      checked={includeLunchBoxDeposit}
                      onChange={(e) => {
                        setIncludeLunchBoxDeposit(e.target.checked);
                        if (e.target.checked) setHasConfirmedSkipDeposit(false);
                      }}
                      className="w-4 h-4 rounded-md border-zinc-300 text-orange-600 focus:ring-orange-500 cursor-pointer accent-orange-600 shrink-0"
                    />
                    <span className="text-xs sm:text-sm font-bold text-[#0B261A] truncate">
                      Insulated Steel Tiffin Box (Refundable)
                    </span>
                  </div>
                  <span className={`text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded-full border shrink-0 whitespace-nowrap ${includeLunchBoxDeposit
                    ? 'bg-orange-500 text-white border-orange-500'
                    : 'bg-[#FAF6EC] text-[#6E470A] border-[#D8C79D]'
                    }`}>
                    {includeLunchBoxDeposit ? '+₹699 Added' : '+₹699 Optional'}
                  </span>
                </label>
              )}

              {/* REFER & EAT (MONTHLY PLAN EXCLUSIVELY) */}
              {currentMode === 'subscription' && (
                isMonthlyReferralPlan ? (
                  <div className="bg-white border border-[#E4D9C5] rounded-2xl p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap border-b border-zinc-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-xl bg-[#ECFDF5] text-[#0F4F2B] flex items-center justify-center shrink-0">
                          <Gift className="w-4 h-4" />
                        </span>
                        <div>
                          <h3 className="text-xs sm:text-sm font-black font-heading text-[#0B261A]">
                            Friend&apos;s Referral Stuvvy ID
                          </h3>
                          <p className="text-[10px] text-[#525B55] font-medium">
                            Monthly Plan • ₹200 bonus after 30 days
                          </p>
                        </div>
                      </div>
                      <div className="inline-flex rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] p-0.5 text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() => {
                            setHasReferralChoice('no');
                            setReferralCodeInput('');
                            setVerifiedReferrer(null);
                            setReferralVerifyError('');
                          }}
                          className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${hasReferralChoice === 'no' && !verifiedReferrer
                            ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]'
                            : 'text-[#4D6155] hover:text-[#1A3B2A]'
                            }`}
                        >
                          No
                        </button>
                        <button
                          type="button"
                          onClick={() => setHasReferralChoice('yes')}
                          className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${hasReferralChoice === 'yes' || !!verifiedReferrer
                            ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]'
                            : 'text-[#4D6155] hover:text-[#1A3B2A]'
                            }`}
                        >
                          Yes, Paste ID
                        </button>
                      </div>
                    </div>

                    {(hasReferralChoice === 'yes' || !!verifiedReferrer || !!referralCodeInput.trim()) && (
                      <div className="space-y-2.5">
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={referralCodeInput}
                            onChange={(e) => {
                              setHasReferralChoice('yes');
                              setReferralCodeInput(e.target.value.toUpperCase());
                              if (verifiedReferrer) setVerifiedReferrer(null);
                              setReferralVerifyError('');
                            }}
                            placeholder="Paste Friend's Stuvvy ID (e.g. STV-2026-4821)"
                            className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#D4CEBF] bg-[#FBF7EE] font-mono text-xs font-black text-[#0B261A] outline-none focus:border-[#82CAA0]"
                          />
                          <button
                            type="button"
                            disabled={verifyingReferral || !referralCodeInput.trim()}
                            onClick={handleVerifyReferrerCode}
                            className="px-4 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#8AD0A6] disabled:opacity-50 text-[#144D2E] text-xs font-black cursor-pointer shrink-0 transition-colors"
                          >
                            {verifyingReferral ? 'Verifying...' : 'Verify Stuvvy ID'}
                          </button>
                        </div>

                        {referralVerifyError && (
                          <div className="text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-xl">
                            {referralVerifyError}
                          </div>
                        )}

                        {verifiedReferrer && (
                          <div className="text-[11px] font-bold text-[#0F4F2B] bg-[#ECFDF5] border border-[#BBF7D0] px-3 py-2 rounded-xl flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>
                              Referrer Linked: <strong>{verifiedReferrer.referrerName}</strong> ({verifiedReferrer.stuvvyId})
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {approvedReferralCreditsCount > 0 && (
                      <label className="flex items-start gap-3 p-3 rounded-xl bg-[#ECFDF5]/80 border border-[#BBF7D0] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={applyReferralDiscount}
                          onChange={(e) => {
                            referralDiscountTouchedRef.current = true;
                            setApplyReferralDiscount(e.target.checked);
                          }}
                          className="w-4 h-4 mt-0.5 accent-[#0F4F2B] cursor-pointer shrink-0"
                        />
                        <div className="text-xs">
                          <div className="font-black text-[#0F4F2B]">
                            Deduct Approved ₹200 Profile Credit (-₹200)
                          </div>
                          <div className="text-[11px] text-[#525B55] font-medium">
                            Available Credit Balance: ₹{approvedReferralCreditsCount * 200} ({approvedReferralCreditsCount} approved). Automatically reduces your upgrade or next Monthly payment.
                          </div>
                        </div>
                      </label>
                    )}
                  </div>
                ) : (
                  <div className="bg-[#FBF7EE] border border-[#E4D9C5] rounded-2xl px-4 py-2.5 text-[11px] font-semibold text-[#525B55] flex items-center gap-2">
                    <Gift className="w-4 h-4 text-[#D49B35] shrink-0" />
                    <span>
                      Referral IDs apply to Monthly Plans only.
                    </span>
                  </div>
                )
              )}

              {/* SUBSCRIBER DELIVERY DETAILS FORM */}
              <div id="checkout-details-section" className="bg-white border border-[#E4D9C5] rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-3 border-b border-zinc-100 pb-3">
                  <h2 className="text-base sm:text-lg font-black font-heading text-[#0B261A]">
                    Subscriber &amp; Delivery Address
                  </h2>
                </div>

                {formError && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value.toUpperCase())}
                      placeholder="Your Full Name"
                      className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#82CAA0]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Mobile Number</label>
                    <input
                      type="tel"
                      required
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      placeholder="10-digit WhatsApp / Mobile"
                      className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#82CAA0]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Email Address (For Receipt)</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#82CAA0]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Date of Birth (YYYY/MM/DD)</label>
                    <input
                      type="text"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      placeholder="e.g. 1998/05/14"
                      className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#82CAA0]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Coimbatore Service Area</label>
                    <select
                      value={locality}
                      onChange={(e) => setLocality(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#82CAA0] cursor-pointer"
                    >
                      {STUVVY_CORPORATE.serviceAreas.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                      <option value="Other Coimbatore Area">Other Coimbatore Area</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Registration Type</label>
                    <select
                      value={subscriberType}
                      onChange={(e) => setSubscriberType(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#82CAA0] cursor-pointer"
                    >
                      <option value="New Subscriber">New Subscriber</option>
                      <option value="Renewal / Re-activation">Renewal / Re-activation</option>
                      <option value="Plan Upgrade">Plan Upgrade</option>
                    </select>
                  </div>

                  {subscriberType !== 'New Subscriber' && (
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1">Previous Plan Name</label>
                      <input
                        type="text"
                        value={previousPlan}
                        onChange={(e) => setPreviousPlan(e.target.value)}
                        placeholder="e.g. Weekly / Monthly Plan"
                        className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#82CAA0]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">How Did You Hear About Stuvvy?</label>
                    <select
                      value={howHeard}
                      onChange={(e) => setHowHeard(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#82CAA0] cursor-pointer"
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

                  {user?.addresses && user.addresses.length > 1 ? (
                    <div className="sm:col-span-2 space-y-2.5 pt-1">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-black text-zinc-950 flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-orange-600" />
                          <span>Which delivery address should we deliver to?</span>
                        </label>
                        <span className="text-[10px] font-black uppercase bg-orange-100 text-orange-800 px-2.5 py-0.5 rounded-full border border-orange-200">
                          Select Location
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {user.addresses.map((locAddr, idx) => {
                          const isSelected = address.trim() === locAddr.trim();
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setAddress(locAddr)}
                              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${isSelected
                                ? 'bg-orange-50/70 border-2 border-orange-500 shadow-xs'
                                : 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                                }`}
                            >
                              <div className="flex items-center justify-between w-full">
                                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${isSelected ? 'bg-orange-500 text-white' : 'bg-zinc-200 text-zinc-700'
                                  }`}>
                                  Location {idx + 1}
                                </span>
                                {isSelected && <Check className="w-3.5 h-3.5 text-orange-600 stroke-[3]" />}
                              </div>
                              <p className="text-xs font-bold leading-snug text-zinc-900">{locAddr}</p>
                            </button>
                          );
                        })}
                      </div>

                      <textarea
                        rows={2}
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#82CAA0]"
                      />
                    </div>
                  ) : (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-zinc-700 mb-1">Address 1 — Primary Delivery Address</label>
                      <textarea
                        rows={2}
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Flat / House No., Street, Landmark, Coimbatore Area"
                        className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#82CAA0]"
                      />
                    </div>
                  )}

                  {selectedMeals.length >= 2 && (
                    <div className="sm:col-span-2 p-4 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-[#144D2E]">
                            Should all {selectedMeals.length} selected meals be delivered to the same location?
                          </div>
                          <p className="text-[11px] text-[#525B55]">
                            Choose No if Lunch delivers to Office and Dinner/Breakfast to Home (or opposite).
                          </p>
                        </div>
                        <div className="inline-flex rounded-xl bg-white border border-[#E4D9C5] p-1 shrink-0 self-start sm:self-center">
                          <button
                            type="button"
                            onClick={() => setSameLocationForAllMeals(true)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                              sameLocationForAllMeals
                                ? 'bg-[#144D2E] text-white'
                                : 'text-[#4D6155] hover:text-[#144D2E]'
                            }`}
                          >
                            Yes (Same)
                          </button>
                          <button
                            type="button"
                            onClick={() => setSameLocationForAllMeals(false)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                              !sameLocationForAllMeals
                                ? 'bg-[#144D2E] text-white'
                                : 'text-[#4D6155] hover:text-[#144D2E]'
                            }`}
                          >
                            No (Add Address 2)
                          </button>
                        </div>
                      </div>

                      {!sameLocationForAllMeals && (
                        <div className="space-y-3 pt-2 border-t border-[#E4D9C5]">
                          <div>
                            <label className="block text-xs font-bold text-zinc-700 mb-1">
                              Address 2 — Secondary Delivery Address * (e.g. Office / Alternate Location)
                            </label>
                            <textarea
                              rows={2}
                              required
                              value={secondaryAddress}
                              onChange={(e) => setSecondaryAddress(e.target.value)}
                              placeholder="Enter second address (e.g. Office / Hostel / Alternate Location)"
                              className="w-full px-3.5 py-2.5 bg-white border border-[#E4D9C5] rounded-xl text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#144D2E]"
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {selectedMeals.map((m) => {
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
                                      className={`py-1 px-2 rounded-lg text-[10px] font-bold cursor-pointer border ${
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
                                      className={`py-1 px-2 rounded-lg text-[10px] font-bold cursor-pointer border ${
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
                      )}
                    </div>
                  )}

                  {isProteinBowl && (
                    <div
                      id="gym-referral-dropdown-section"
                      className="sm:col-span-2 p-4 rounded-2xl bg-[#FFF5EC] border border-[#FDBA74] space-y-3"
                    >
                      <div className="space-y-1.5">
                        <label
                          htmlFor="gym-referral-select"
                          className="block text-xs font-black text-[#144D2E]"
                        >
                          Are you referred by any gym?
                        </label>
                        <select
                          id="gym-referral-select"
                          value={referredByGymChoice}
                          onChange={(e) => {
                            const val = e.target.value === 'yes' ? 'yes' : 'no';
                            setReferredByGymChoice(val);
                            if (val === 'no') {
                              setGymName('');
                              setGymLocation('');
                            }
                            setFormError('');
                          }}
                          className="w-full px-3.5 py-2.5 bg-white border border-[#FDBA74] rounded-xl text-xs font-bold text-[#144D2E] focus:outline-none focus:border-[#EA580C] cursor-pointer"
                        >
                          <option value="no">No: Individual Order (Not Referred by a Gym)</option>
                          <option value="yes">Yes: Referred by a Gym</option>
                        </select>
                      </div>

                      {referredByGymChoice === 'yes' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div>
                            <label className="block text-[11px] font-bold text-zinc-800 mb-1">
                              Gym Name
                            </label>
                            <input
                              type="text"
                              value={gymName}
                              onChange={(e) => {
                                setGymName(e.target.value);
                                setFormError('');
                              }}
                              placeholder="e.g. Iron Core Fitness / Slam Fitness"
                              className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#EA580C]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-zinc-800 mb-1">
                              Gym Location / Area
                            </label>
                            <input
                              type="text"
                              value={gymLocation}
                              onChange={(e) => {
                                setGymLocation(e.target.value);
                                setFormError('');
                              }}
                              placeholder="e.g. RS Puram, Peelamedu, Coimbatore"
                              className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#EA580C]"
                            />
                          </div>
                          <p className="sm:col-span-2 text-[11px] font-semibold text-[#9A3412]">
                            These gym details go directly to Stuvvy Admin so we can provide partner commissions.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Step 2 Back Action (Next CTA lives once in Order & Billing Summary) */}
              <div className="flex items-center justify-start gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutStep(1);
                    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="min-h-[48px] px-5 py-3 rounded-2xl bg-white hover:bg-[#FBF7EE] border border-[#E4D9C5] text-[#0B261A] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* SLIDE 3: FINAL REVIEW & PAYMENT SETTLEMENT                            */}
          {/* ===================================================================== */}
          {checkoutStep === 3 && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E4D9C5] rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <h2 className="text-base sm:text-lg font-black font-heading text-[#0B261A]">
                    Confirm &amp; Pay
                  </h2>
                  <button
                    type="button"
                    onClick={() => setCheckoutStep(2)}
                    className="text-xs font-bold text-[#0F4F2B] hover:underline cursor-pointer"
                  >
                    Edit Details
                  </button>
                </div>

                {/* Compact Snapshot of Chosen Order */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5] text-xs">
                  <div>
                    <div className="text-[10px] font-black uppercase text-[#525B55]">Subscriber</div>
                    <div className="font-extrabold text-[#0B261A]">{fullName}</div>
                    <div className="text-[11px] text-[#525B55]">+91 {mobileNumber}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-black uppercase text-[#525B55]">Delivery Location</div>
                    <div className="font-bold text-[#1A1F1C] line-clamp-2">{address}</div>
                  </div>
                </div>

                {/* BEFORE REGISTERING: REFERRAL ID PROMPT & APPROVED CREDIT DEDUCTION (MONTHLY ONLY) */}
                {currentMode === 'subscription' && (
                  isMonthlyReferralPlan ? (
                    <div className="p-4 rounded-2xl bg-[#FBF7EE] border border-[#D4CEBF] space-y-3">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="flex items-start gap-2.5">
                          <span className="w-8 h-8 rounded-xl bg-[#ECFDF5] text-[#0F4F2B] border border-[#BBF7D0] flex items-center justify-center shrink-0">
                            <Gift className="w-4 h-4" />
                          </span>
                          <div>
                            <div className="text-xs font-black text-[#0B261A]">
                              Referral Stuvvy ID (Optional)
                            </div>
                            <p className="text-[11px] text-[#525B55] font-medium">
                              Monthly Plan • ₹200 friend bonus after 30 active days
                            </p>
                          </div>
                        </div>
                        <div className="inline-flex rounded-xl bg-white border border-[#D4CEBF] p-0.5 text-[11px] font-bold shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setHasReferralChoice('no');
                              setReferralCodeInput('');
                              setVerifiedReferrer(null);
                              setReferralVerifyError('');
                            }}
                            className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${hasReferralChoice === 'no' && !verifiedReferrer
                              ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]'
                              : 'text-[#4D6155] hover:text-[#1A3B2A]'
                              }`}
                          >
                            No Referral
                          </button>
                          <button
                            type="button"
                            onClick={() => setHasReferralChoice('yes')}
                            className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${hasReferralChoice === 'yes' || !!verifiedReferrer
                              ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]'
                              : 'text-[#4D6155] hover:text-[#1A3B2A]'
                              }`}
                          >
                            Yes, Paste ID
                          </button>
                        </div>
                      </div>

                      {(hasReferralChoice === 'yes' || !!verifiedReferrer || !!referralCodeInput.trim()) && (
                        <div className="space-y-2">
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={referralCodeInput}
                              onChange={(e) => {
                                setHasReferralChoice('yes');
                                setReferralCodeInput(e.target.value.toUpperCase());
                                if (verifiedReferrer) setVerifiedReferrer(null);
                                setReferralVerifyError('');
                              }}
                              placeholder="Paste Friend's Stuvvy ID (e.g. STV-2026-4821)"
                              className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#D4CEBF] bg-white font-mono text-xs font-black text-[#0B261A] outline-none focus:border-[#82CAA0]"
                            />
                            <button
                              type="button"
                              disabled={verifyingReferral || !referralCodeInput.trim()}
                              onClick={handleVerifyReferrerCode}
                              className="px-4 py-2.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#8AD0A6] disabled:opacity-50 text-[#144D2E] text-xs font-black cursor-pointer shrink-0 transition-colors"
                            >
                              {verifyingReferral ? 'Verifying...' : 'Verify Stuvvy ID'}
                            </button>
                          </div>

                          {referralVerifyError && (
                            <div className="text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-xl">
                              {referralVerifyError}
                            </div>
                          )}

                          {verifiedReferrer && (
                            <div className="text-[11px] font-bold text-[#0F4F2B] bg-[#ECFDF5] border border-[#BBF7D0] px-3 py-2 rounded-xl flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>
                                Referrer Linked: <strong>{verifiedReferrer.referrerName}</strong> ({verifiedReferrer.stuvvyId}) saved for this registration!
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {approvedReferralCreditsCount > 0 && (
                        <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={applyReferralDiscount}
                            onChange={(e) => {
                              referralDiscountTouchedRef.current = true;
                              setApplyReferralDiscount(e.target.checked);
                            }}
                            className="w-4 h-4 mt-0.5 accent-[#0F4F2B] cursor-pointer shrink-0"
                          />
                          <div className="text-xs">
                            <div className="font-black text-[#0F4F2B]">
                              Deduct ₹200 from Your Approved Referral Credit (-₹200)
                            </div>
                            <div className="text-[11px] text-[#525B55] font-medium">
                              Your profile has ₹{approvedReferralCreditsCount * 200} Admin-approved credit ({approvedReferralCreditsCount} available).
                              Payable drops to <strong>₹{finalPayableTotal.toLocaleString('en-IN')}</strong>!
                            </div>
                          </div>
                        </label>
                      )}
                    </div>
                  ) : (
                    <div className="px-4 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-[11px] font-semibold text-[#525B55] flex items-center gap-2">
                      <Gift className="w-4 h-4 text-[#D49B35] shrink-0" />
                      <span>
                        Referral IDs apply to Monthly Plans only.
                      </span>
                    </div>
                  )
                )}

                {/* STEP 3A: DIRECT WEBSITE REGISTRATION (REPLACES GOOGLE FORM) -> STEP 3B: PAY NEXT */}
                <div className="p-4 sm:p-5 rounded-2xl bg-[#EFF7F1] border border-[#BCE0CA] space-y-3.5">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#DCF2E3] border border-[#96D4AE] text-[#144D2E] flex items-center justify-center shrink-0 shadow-2xs">
                        <FileText className="w-5 h-5 text-[#227347]" />
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-[10px] font-black uppercase tracking-wider text-[#227347]">
                          Direct Website Registration
                        </div>
                        <div className="text-xs sm:text-sm font-black text-[#1A3B2A]">
                          Save Registration Directly to Stuvvy Cloud &amp; Sheet Ledger
                        </div>
                      </div>
                    </div>
                    {registrationSubmittedConfirmed && (
                      <span className="text-[10px] font-black uppercase bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0] px-2.5 py-1 rounded-full shrink-0">
                        Saved &amp; Ready to Pay ✓
                      </span>
                    )}
                  </div>

                  {!registrationSubmittedConfirmed && (
                    <button
                      type="button"
                      id="checkout-google-form-btn"
                      disabled={savingRegistration}
                      onClick={handleOpenGoogleRegistrationForm}
                      className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] disabled:opacity-60 text-[#144D2E] text-xs font-black flex items-center justify-center gap-2 shadow-2xs cursor-pointer transition-all"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#227347]" />
                      <span>
                        {savingRegistration
                          ? 'Saving Registration Details...'
                          : 'Save & Confirm Website Registration (Unlock Payment →)'}
                      </span>
                    </button>
                  )}

                  {registrationSubmittedConfirmed && (
                    <div className="p-3.5 rounded-xl bg-white border border-[#BBF7D0] space-y-2.5">
                      <div className="text-[11px] font-bold text-[#0F4F2B] flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0F4F2B]" />
                        <span>Direct registration saved to Stuvvy Storage (+ Google Sheet ledger). Complete payment below to activate.</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={handleSubmitPayment}
                          className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0B261A] text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                        >
                          <ShieldCheck className="w-4 h-4 text-[#8EE6B4]" />
                          <span>Pay ₹{finalPayableTotal.toLocaleString('en-IN')} (Open Payment Page)</span>
                        </button>
                        <a
                          href={buildAdminWhatsAppNotifyUrl()}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            submitRegistrationToBackend(
                              'report_payment_status',
                              'payment_verification_pending',
                              'Customer submitted website registration & notified Administrator on WhatsApp for payment'
                            );
                          }}
                          className="min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                        >
                          <MessageSquare className="w-4 h-4" />
                          <span>Notify Admin on WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                {/* STEP B: ADMIN SETTLEMENT DETAILS */}
                <div className={`bg-amber-50/80 border border-amber-200/90 rounded-2xl p-4 sm:p-5 space-y-3.5 transition-opacity ${registrationSubmittedConfirmed ? 'opacity-100' : 'opacity-60'}`}>
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#FEF0C7] border border-[#E6C26B] text-[#7A4B0A] flex items-center justify-center shrink-0 shadow-2xs">
                      <ShieldCheck className="w-5 h-5 text-[#9E6810]" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-black text-zinc-950 uppercase tracking-wider">
                          Pay &amp; Notify Admin
                        </span>
                        <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                          Zero Fees
                        </span>
                      </div>
                      <p className="text-xs text-zinc-600 font-medium">
                        {registrationSubmittedConfirmed
                          ? `Pay ₹${finalPayableTotal.toLocaleString('en-IN')} via UPI / QR or notify Admin.`
                          : 'Complete registration above to unlock payment.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <a
                      href="tel:+919344795832"
                      className="bg-white hover:bg-zinc-50 p-3 rounded-xl border border-amber-200/90 flex items-center justify-between gap-2 shadow-2xs transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Phone className="w-4 h-4 text-amber-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Admin Hotline</div>
                          <div className="text-xs font-black text-zinc-950 truncate">+91 9344795832</div>
                        </div>
                      </div>
                      <span className="text-[10px] font-extrabold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md shrink-0">Call</span>
                    </a>

                    <a
                      href={buildAdminWhatsAppNotifyUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-white hover:bg-zinc-50 p-3 rounded-xl border border-amber-200/90 flex items-center justify-between gap-2 shadow-2xs transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">WhatsApp Direct</div>
                          <div className="text-xs font-black text-zinc-950 truncate">+91 9344795832</div>
                        </div>
                      </div>
                      <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md shrink-0">Chat</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Step 3 Bottom Navigation */}
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutStep(2);
                    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="min-h-[48px] px-5 py-3 rounded-2xl bg-white hover:bg-[#FBF7EE] border border-[#E4D9C5] text-[#0B261A] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
              </div>
            </div>
          )}

        </div>

        {/* RIGHT COLUMN: ORDER SUMMARY & CHECKOUT BUTTON (5 COLS — 100% LIGHT CARD) */}
        <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="bg-gradient-to-br from-[#F2FAF5] via-[#FAFBF8] to-[#FEF8EA] text-[#1A3B2A] rounded-2xl p-6 sm:p-8 shadow-md border border-[#C6E1CF] space-y-6">

            <div className="border-b border-[#D7E8DD] pb-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#9A5B12]">
                Order & Billing Summary
              </span>
              <h3 className="text-2xl font-black font-heading text-[#144D2E] mt-1">
                {currentMode === 'cart' ? 'Homely Meals Cart' : currentPlan.name}
              </h3>
              <p className="text-xs text-[#4D6155] font-medium mt-0.5">
                {currentMode === 'cart'
                  ? `${cart.length} items selected`
                  : `${activeFoodDays} Service Days • ₹${ratePerDay.toFixed(0)}/day`}
              </p>
            </div>

            {/* Calculations Breakdown */}
            <div className="space-y-3 text-xs">
              {is3Plus1 ? (
                <>
                  <div className="flex items-start justify-between gap-3 text-[#3C5647]">
                    <span className="min-w-0">Three-Month Package (90 Days • {selectedMeals.length} Meal{selectedMeals.length > 1 ? 's' : ''}/Day)</span>
                    <span className="font-mono font-bold text-[#144D2E] shrink-0 text-right">₹{pricing3Plus1.packagePrice.toLocaleString('en-IN')}</span>
                  </div>

                  <div className="flex items-start justify-between gap-3 text-[#3C5647]">
                    <span className="min-w-0">Fourth Month Benefit (30 Days)</span>
                    <span className="text-[#1F7A47] font-black uppercase shrink-0 text-right">100% FREE (₹0)</span>
                  </div>

                  <div className="flex items-start justify-between gap-3 text-[#3C5647]">
                    <span className="shrink-0">Selected Meals</span>
                    <span className="text-[#1A5936] font-bold text-right min-w-0">
                      {selectedMeals.join(' + ')}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-3 text-[#3C5647]">
                    <span className="min-w-0">Total Service Coverage</span>
                    <span className="text-[#144D2E] font-mono font-bold shrink-0 text-right">120 Days (4 Months)</span>
                  </div>

                  <div className="p-2.5 bg-white border border-[#D4E6DA] rounded-xl text-[11px] text-[#3C5647] font-semibold">
                    Pay 3 months upfront • 4th month free (120 days total)
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3 text-[#3C5647]">
                    <span className="min-w-0">
                      {currentMode === 'cart'
                        ? 'Food Items Subtotal'
                        : isProteinBowl
                          ? proteinPackType === 'trial'
                            ? `STUVVY PRO Single Trial (${selectedMeals[0] || 'Breakfast'} • ${activeFoodDays} bowl)`
                            : `STUVVY PRO Monthly (${selectedMeals[0] || 'Breakfast'} • ${monthsMultiplier} mo • ${activeFoodDays} bowls • ${proteinOffDay} Off)`
                          : isMonthlyStandard
                            ? `${selectedMeals.join(' + ')} (${monthsMultiplier} mo • ${activeFoodDays} days)`
                            : `Active Meal Days (${activeFoodDays} days)`}
                    </span>
                    <span className="font-black text-[#144D2E] shrink-0 text-right">₹{finalAmount.toLocaleString('en-IN')}</span>
                  </div>

                  <div className="flex items-start justify-between gap-3 text-[#3C5647]">
                    <span className="min-w-0">Delivery & Logistics</span>
                    <span className="text-[#1F7A47] font-black shrink-0 text-right">FREE (₹0)</span>
                  </div>

                  <div className="flex items-start justify-between gap-3 text-[#3C5647]">
                    <span className="min-w-0">Subsidized Meal Fund Contribution</span>
                    <span className="text-[#1F7A47] font-black shrink-0 text-right">Included (₹0)</span>
                  </div>
                </>
              )}

              {/* INSULATED LUNCH BOX LINE ITEM */}
              {isEligibleForDeposit && includeLunchBoxDeposit && (
                <div className="flex items-start justify-between gap-3 text-[#8C520D] pt-1 border-t border-[#D7E8DD]">
                  <span className="flex items-center gap-1.5 font-bold min-w-0">
                    <Package className="w-3.5 h-3.5 text-[#B86E14] shrink-0" />
                    <span>Insulated Lunch Box Deposit (Refundable)</span>
                  </span>
                  <span className="font-mono font-black text-[#9A5B12] shrink-0 text-right">+₹{INSULATED_LUNCH_BOX_DEPOSIT}</span>
                </div>
              )}

              {/* GYM REFERRAL LINE ITEM */}
              {isProteinBowl && referredByGymChoice === 'yes' && gymName.trim() && (
                <div className="flex items-start justify-between gap-3 text-[#C2410C] pt-1 border-t border-[#D7E8DD]">
                  <span className="font-bold min-w-0">
                    Gym Referral ({gymName.trim()})
                  </span>
                  <span className="font-semibold shrink-0 text-right">
                    {gymLocation.trim() || 'Linked for Commission'}
                  </span>
                </div>
              )}

              {/* REFER & EAT DISCOUNT LINE ITEM */}
              {referralDiscountApplied > 0 && (
                <div className="flex items-start justify-between gap-3 text-[#1F7A47] pt-1 border-t border-[#D7E8DD]">
                  <span className="flex items-center gap-1.5 font-bold min-w-0">
                    <Gift className="w-3.5 h-3.5 text-[#1F7A47] shrink-0" />
                    <span>Refer &amp; Eat Approved Discount</span>
                  </span>
                  <span className="font-mono font-black text-[#14532D] shrink-0 text-right">-₹{referralDiscountApplied}</span>
                </div>
              )}

              <div className="pt-3 border-t border-[#D7E8DD] flex justify-between items-baseline">
                <div>
                  <div className="text-sm font-black text-[#144D2E]">
                    Total Amount Payable
                  </div>
                  <div className="text-[10px] text-[#4D6155] font-medium">All taxes & fees included</div>
                </div>
                <div className="text-2xl font-black text-[#B06C10] font-heading">
                  ₹{finalPayableTotal.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {/* Submit / Next Step / Pay Button */}
            <div>
              {isSuccess ? (
                <div className="bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] font-extrabold py-4 rounded-2xl flex items-center justify-center gap-2 text-xs shadow-xs animate-bounce">
                  <CheckCircle2 className="w-5 h-5 text-[#227347]" />
                  <span>Order Logged! Redirecting to Dashboard...</span>
                </div>
              ) : checkoutStep < 3 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (checkoutStep === 1) {
                      setCheckoutStep(2);
                      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                    } else if (checkoutStep === 2) {
                      proceedToSlide3WithBoxCheck();
                    }
                  }}
                  className="w-full bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] text-[#1A3B2A] font-black py-4 rounded-2xl text-xs shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>
                    {checkoutStep === 1
                      ? 'Continue to Box & Delivery →'
                      : 'Continue to Review & Pay →'}
                  </span>
                </button>
              ) : !registrationSubmittedConfirmed ? (
                <button
                  type="button"
                  disabled={savingRegistration}
                  onClick={handleOpenGoogleRegistrationForm}
                  className="w-full bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] disabled:opacity-60 text-[#1A3B2A] font-black py-4 rounded-2xl text-xs shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01] active:scale-95"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {savingRegistration ? 'Saving Registration...' : 'Save Direct Registration & Pay →'}
                  </span>
                </button>
              ) : (
                <button
                  id="checkout-pay-btn"
                  onClick={handleSubmitPayment}
                  disabled={isProcessing || finalPayableTotal === 0}
                  className="w-full bg-[#144D2E] hover:bg-[#0B261A] border border-[#0B261A] disabled:opacity-50 text-white font-black py-4 rounded-2xl text-xs shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01] active:scale-95"
                >
                  <ShieldCheck className="w-4 h-4 text-[#8EE6B4]" />
                  <span>
                    {isProcessing
                      ? 'Opening Stuvvy Payment Page...'
                      : `Pay ₹${finalPayableTotal.toLocaleString('en-IN')} (Open Payment Page)`}
                  </span>
                </button>
              )}
            </div>

            <div className="pt-2 flex items-center justify-center gap-1.5 text-[10px] text-[#4D6155] text-center font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-[#227347]" />
              <span>Direct Admin Settlement • Zero transaction fees</span>
            </div>

          </div>
        </div>

      </div>

      {/* FULL-WIDTH PROTEIN BOWL PLANNER BELOW SUMMARY GRID (ZERO RIGHT-SIDE BLANK SPACE) */}
      {checkoutStep === 1 && isProteinBowl && (
        <div className="w-full">
          <ProteinBowlCalculator compact />
        </div>
      )}

      {/* OFFICIAL REAL-TIME STUVVY PAYMENT GATEWAY MODAL */}
      <StuvvyPaymentGatewayModal
        isOpen={showAdminPaymentNotify}
        orderId={orderId}
        customerName={fullName || 'Stuvvy Subscriber'}
        customerMobile={mobileNumber.replace(/\D/g, '').slice(-10)}
        customerEmail={email}
        customerAddress={address}
        planName={currentMode === 'cart' ? 'Custom Meal Order' : currentPlan.name}
        mealsSummary={
          is3Plus1
            ? `${selectedMeals.join(', ')} (3+1 Pass • 120 Days)`
            : isProteinBowl || isMonthlyStandard
              ? `${selectedMeals.join(', ')} (${monthsMultiplier} Month${monthsMultiplier > 1 ? 's' : ''})`
              : `${activeFoodDays} Delivery Days`
        }
        startDate={checkoutStartDate}
        amount={finalPayableTotal}
        requestedMeals={isProteinBowl || isMonthlyStandard || is3Plus1 ? selectedMeals : ['Breakfast', 'Lunch', 'Dinner']}
        hasInsulatedLunchBox={Boolean(isEligibleForDeposit && includeLunchBoxDeposit)}
        lunchBoxDeposit={depositAmount}
        breakdownRows={[
          {
            label: currentMode === 'cart' ? 'Food Items Subtotal' : `${currentPlan.name} Plan`,
            value: `₹${finalAmount.toLocaleString('en-IN')}`,
          },
          ...(isEligibleForDeposit && includeLunchBoxDeposit
            ? [{ label: 'Insulated Lunch Box Deposit', value: `+₹${INSULATED_LUNCH_BOX_DEPOSIT}` }]
            : []),
          ...(referralDiscountApplied > 0
            ? [{ label: 'Refer & Eat Discount', value: `-₹${referralDiscountApplied}`, highlight: true }]
            : []),
        ]}
        onClose={() => setShowAdminPaymentNotify(false)}
        onPaymentSubmitted={handleGatewayPaymentSubmitted}
      />

      {/* CONFIRMATION POPUP – IF CUSTOMER SKIPS THE DEPOSIT */}
      {showSkipDepositModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4 animate-in fade-in duration-200 select-none"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-zinc-200 rounded-2xl w-full max-w-md p-6 sm:p-7 shadow-2xl relative space-y-5 animate-in zoom-in-95 duration-150">
            <button
              onClick={() => setShowSkipDepositModal(false)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 border border-orange-200 flex items-center justify-center">
              <Package className="w-6 h-6" />
            </div>

            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-full">
                Box Packaging
              </div>
              <h3 className="text-lg sm:text-xl font-black font-heading text-zinc-950 tracking-tight">
                Add Insulated Steel Box?
              </h3>

              <ul className="space-y-2 bg-[#FBF7EE] border border-[#E4D9C5] rounded-2xl p-3.5 text-xs text-zinc-800 text-left">
                <li className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0F4F2B] shrink-0" />
                  <span>Spill-proof, hot &amp; plastic-free delivery</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0F4F2B] shrink-0" />
                  <span>₹{INSULATED_LUNCH_BOX_DEPOSIT} refundable deposit on box return</span>
                </li>
              </ul>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowSkipDepositModal(false);
                  setCheckoutStep(2);
                  setTimeout(() => {
                    document.getElementById('lunchbox-deposit-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 80);
                }}
                className="flex-1 bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] font-black text-xs py-3.5 px-4 rounded-2xl shadow-2xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Go Back &amp; Click Insulated Box</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  setShowSkipDepositModal(false);
                  setHasConfirmedSkipDeposit(true);
                  if (skipDepositIntent === 'next-step') {
                    setCheckoutStep(3);
                    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                  } else if (skipDepositIntent === 'register') {
                    setSavingRegistration(true);
                    const saved = await submitRegistrationToBackend(
                      'submit_registration',
                      'payment_pending',
                      'Direct Website Registration Form submitted (Regular Packaging Confirmed)'
                    );
                    setSavingRegistration(false);
                    if (saved.ok) {
                      setGoogleFormOpened(true);
                      setRegistrationSubmittedConfirmed(true);
                    } else {
                      setModalError(saved.error || 'Could not save registration details.');
                    }
                  } else {
                    setModalError('');
                    setShowAdminPaymentNotify(true);
                    const saved = await submitRegistrationToBackend('submit_registration', 'payment_pending');
                    if (!saved.ok) {
                      setModalError(saved.error || 'Could not log registration on server.');
                    }
                  }
                }}
                className="flex-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-bold text-xs py-3.5 px-4 rounded-2xl transition-all cursor-pointer text-center"
              >
                <span>Proceed Without Insulated Box</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
