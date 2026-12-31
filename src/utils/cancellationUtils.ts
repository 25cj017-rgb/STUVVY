import { getMonthlyBasePriceByMealCount, getPlanDurationDays, parseDateFlexible } from './subscriptionUtils';

export function isCancelledOrderStatus(orderStatus?: string): boolean {
  if (!orderStatus) return false;
  const lower = orderStatus.trim().toLowerCase();
  return lower.includes('cancel');
}

export const DEFAULT_TIFFIN_BOX_DEPOSIT = 699;

export interface CancellationEligibilityOptions {
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
  carriedForwardDeposit?: number;
  priorDepositPaidDate?: string;
  priorDepositReceiptId?: string;
  planName?: string;
  durationDays?: number;
  requestedMeals?: string[];
}

export interface CancellationEligibilitySummary {
  startDateStr: string;
  todayIstStr: string;
  daysCompleted: number;
  hasCrossedFiveDays: boolean;
  isRefundEligible: boolean;
  isSubscriptionRefundEligible: boolean;
  paidAmountNumber: number;
  hasInsulatedLunchBox: boolean;
  tiffinBoxDeposit: number;
  isDepositCarriedForward?: boolean;
  priorDepositPaidDate?: string;
  priorDepositReceiptId?: string;
  subscriptionCharge: number;
  usedServiceAmount: number;
  refundableSubscriptionAmount: number;
  refundableDepositAmount: number;
  refundableAmount: number;
  nonRefundableAmount: number;
  policyHeadline: string;
  policyMessage: string;
}

/**
 * Computes delivery days completed since subscription startDate (IST),
 * separates subscription/service charges from the refundable insulated tiffin box deposit,
 * and evaluates the 5-day non-refundable cancellation rule.
 */
export function evaluateCancellationEligibility(
  startDateInput?: string,
  paidAmountInput?: string | number,
  options?: CancellationEligibilityOptions
): CancellationEligibilitySummary {
  // Resolve today's calendar date in IST
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = Number(parts.find((p) => p.type === 'year')?.value || new Date().getFullYear());
  const m = Number(parts.find((p) => p.type === 'month')?.value || new Date().getMonth() + 1);
  const d = Number(parts.find((p) => p.type === 'day')?.value || new Date().getDate());

  const todayIst = new Date(y, m - 1, d);
  todayIst.setHours(0, 0, 0, 0);
  const todayIstStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  const startDate = parseDateFlexible(startDateInput);
  startDate.setHours(0, 0, 0, 0);

  const diffDays = Math.floor((todayIst.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  // Inclusive count of scheduled delivery days elapsed since subscription start
  const daysCompleted = diffDays < 0 ? 0 : diffDays + 1;
  const hasCrossedFiveDays = daysCompleted >= 5;

  const numericPaid =
    typeof paidAmountInput === 'number'
      ? Math.max(0, Math.round(paidAmountInput))
      : parseInt(String(paidAmountInput || '').replace(/\D/g, ''), 10) || 0;

  const mealsCount =
    Array.isArray(options?.requestedMeals) && options.requestedMeals.length > 0
      ? options.requestedMeals.length
      : 3;
  const baseTierRate =
    (options?.planName || '').toLowerCase().includes('month')
      ? getMonthlyBasePriceByMealCount(mealsCount)
      : 0;

  let rawDeposit =
    options?.lunchBoxDeposit && options.lunchBoxDeposit > 0
      ? Math.round(options.lunchBoxDeposit)
      : options?.hasInsulatedLunchBox
      ? DEFAULT_TIFFIN_BOX_DEPOSIT
      : 0;

  // If paid amount exceeds the 1/2/3 meal base rate by box deposit range (Rs. 499-800), preserve box deposit separation
  if (rawDeposit === 0 && baseTierRate > 0 && numericPaid > baseTierRate) {
    const extraAboveBase = numericPaid - baseTierRate;
    if (extraAboveBase >= 499 && extraAboveBase <= 800) {
      rawDeposit = Math.min(DEFAULT_TIFFIN_BOX_DEPOSIT, extraAboveBase);
    }
  }

  // Separate one-time insulated tiffin box deposit only when present and consistent with paid amount
  const hasCurrentCycleBox = Boolean(options?.hasInsulatedLunchBox || rawDeposit > 0);
  const currentCycleDeposit =
    hasCurrentCycleBox && rawDeposit > 0 && (numericPaid === 0 || numericPaid >= rawDeposit)
      ? rawDeposit
      : 0;

  const carriedDeposit = Math.max(0, Math.round(Number(options?.carriedForwardDeposit || 0)));
  const isDepositCarriedForward = currentCycleDeposit === 0 && carriedDeposit > 0;
  const hasInsulatedLunchBox = Boolean(hasCurrentCycleBox || isDepositCarriedForward);
  const tiffinBoxDeposit = isDepositCarriedForward ? carriedDeposit : currentCycleDeposit;
  const subscriptionCharge = isDepositCarriedForward
    ? numericPaid
    : Math.max(0, numericPaid - currentCycleDeposit);

  const formattedStart = startDate.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  if (hasCrossedFiveDays) {
    const refundableDepositAmount = tiffinBoxDeposit;
    const refundableAmount = refundableDepositAmount;
    const nonRefundableAmount = subscriptionCharge;

    return {
      startDateStr: formattedStart,
      todayIstStr,
      daysCompleted,
      hasCrossedFiveDays: true,
      isRefundEligible: refundableAmount > 0,
      isSubscriptionRefundEligible: false,
      paidAmountNumber: numericPaid,
      hasInsulatedLunchBox,
      tiffinBoxDeposit,
      ...(isDepositCarriedForward
        ? {
            isDepositCarriedForward: true,
            priorDepositPaidDate: options?.priorDepositPaidDate,
            priorDepositReceiptId: options?.priorDepositReceiptId,
          }
        : {}),
      subscriptionCharge,
      usedServiceAmount: subscriptionCharge,
      refundableSubscriptionAmount: 0,
      refundableDepositAmount,
      refundableAmount,
      nonRefundableAmount,
      policyHeadline: 'Subscription Charges Non-Refundable (5+ Days Completed)',
      policyMessage: `Your subscription has crossed the 5-day delivery period (${daysCompleted} days completed since ${formattedStart}). Therefore, the subscription/service charges are non-refundable.`,
    };
  }

  // Within < 5 days: deduct delivered days' proportional service charge from subscriptionCharge (not full payment)
  const planDuration = Math.max(
    1,
    options?.durationDays || (options?.planName ? getPlanDurationDays(options.planName) : 30)
  );
  const usedServiceAmount =
    daysCompleted > 0 && subscriptionCharge > 0
      ? Math.min(subscriptionCharge, Math.round((subscriptionCharge / planDuration) * daysCompleted))
      : 0;
  const refundableSubscriptionAmount = Math.max(0, subscriptionCharge - usedServiceAmount);
  const refundableDepositAmount = tiffinBoxDeposit;
  const refundableAmount = refundableSubscriptionAmount + refundableDepositAmount;

  return {
    startDateStr: formattedStart,
    todayIstStr,
    daysCompleted,
    hasCrossedFiveDays: false,
    isRefundEligible: refundableAmount > 0,
    isSubscriptionRefundEligible: refundableSubscriptionAmount > 0,
    paidAmountNumber: numericPaid,
    hasInsulatedLunchBox,
    tiffinBoxDeposit,
    ...(isDepositCarriedForward
      ? {
          isDepositCarriedForward: true,
          priorDepositPaidDate: options?.priorDepositPaidDate,
          priorDepositReceiptId: options?.priorDepositReceiptId,
        }
      : {}),
    subscriptionCharge,
    usedServiceAmount,
    refundableSubscriptionAmount,
    refundableDepositAmount,
    refundableAmount,
    nonRefundableAmount: usedServiceAmount,
    policyHeadline: 'Within 5-Day Delivery Cancellation Window',
    policyMessage: `${daysCompleted} delivery day(s) completed since ${formattedStart}. Any delivered meal charges are deducted from the subscription fee, and any insulated tiffin box deposit is refunded separately upon box return.`,
  };
}
