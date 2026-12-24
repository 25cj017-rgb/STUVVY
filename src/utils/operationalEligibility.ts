import { getPlanDurationDays, parseDateFlexible, formatDisplayDate } from '@/utils/subscriptionUtils';
import { isCancelledOrderStatus } from '@/utils/cancellationUtils';
import { getScheduledMealsForDate, isMealPausedOnDate, MealSession } from '@/utils/mealScheduleUtils';
import type { CustomerPauseState } from '@/lib/pauseStorage';

export type PaymentVerificationState =
  | 'payment_pending'
  | 'payment_received'
  | 'payment_verification_pending'
  | 'payment_verified'
  | 'payment_failed';

export type SubscriptionActivationState =
  | 'active'
  | 'inactive'
  | 'expired'
  | 'cancelled'
  | 'rejected';

export interface RegistrationStatusOverride {
  id: string;
  customerKey: string;
  customerName: string;
  customerMobile: string;
  email?: string;
  address?: string;
  locality?: string;
  planName: string;
  requestedMeals?: string[];
  startDate?: string;
  purchaseDate?: string;
  paymentAmount?: string;
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
  registrationSubmitted: boolean;
  paymentState: PaymentVerificationState;
  subscriptionState: SubscriptionActivationState;
  paymentReference?: string;
  receiptNote?: string;
  adminRemarks?: string;
  source: 'checkout' | 'sheet_override' | 'admin';
  verifiedBy?: string;
  verifiedAt?: string;
  activatedBy?: string;
  activatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OperationalEligibilityInput {
  name?: string;
  mobileNo?: string;
  plan?: string;
  startDate?: string;
  purchaseDate?: string;
  paymentStatus?: string;
  paymentAmount?: string | number;
  orderStatus?: string;
  requestedMeals?: string[];
  durationDays?: number;
  address?: string;
  locality?: string;
}

export interface OperationalEligibilityResult {
  registrationSubmitted: boolean;
  paymentState: PaymentVerificationState;
  subscriptionState: SubscriptionActivationState;
  isPaymentVerified: boolean;
  isSubscriptionActivated: boolean;
  isCancelled: boolean;
  isExpired: boolean;
  isFutureStart: boolean;
  isWithinDateWindow: boolean;
  isOperationallyEligible: boolean;
  isPendingQueueItem: boolean;
  exclusionReason: string;
  startIso: string;
  effectiveEndIso: string;
  startDisplay: string;
  effectiveEndDisplay: string;
  scheduledMealsOnDate: MealSession[];
  activeMealsOnDate: MealSession[];
  pausedMealsOnDate: MealSession[];
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function derivePaymentStateFromRaw(
  paymentStatus?: string,
  paymentAmount?: string | number,
  orderStatus?: string
): PaymentVerificationState {
  const ps = String(paymentStatus || '').trim().toLowerCase();
  const os = String(orderStatus || '').trim().toLowerCase();
  const amtNum = Number(String(paymentAmount ?? '').replace(/[^0-9.]/g, '')) || 0;

  if (ps.includes('fail') || ps.includes('declin') || ps.includes('cancel') || os.includes('payment fail')) {
    return 'payment_failed';
  }
  if (ps.includes('verification') || ps.includes('review') || os.includes('verification')) {
    return 'payment_verification_pending';
  }
  if (ps.includes('pend') || ps.includes('unpaid') || ps.includes('await') || ps.includes('due')) {
    return 'payment_pending';
  }
  if (ps.includes('receiv') && !ps.includes('verif')) {
    return 'payment_received';
  }
  if (ps.includes('paid') || ps.includes('verif') || ps.includes('success') || ps.includes('complete')) {
    return 'payment_verified';
  }
  if (os.includes('pending') || os.includes('unpaid') || os.includes('submitted') || os.includes('inactive')) {
    return 'payment_pending';
  }
  if (amtNum > 0) {
    return 'payment_verified';
  }
  return 'payment_pending';
}

export function evaluateOperationalEligibility(params: {
  row: OperationalEligibilityInput;
  targetDateIso: string;
  pauseState?: CustomerPauseState | null;
  isCancelledRecord?: boolean;
  override?: RegistrationStatusOverride | null;
}): OperationalEligibilityResult {
  const { row, targetDateIso, pauseState, isCancelledRecord, override } = params;

  const rawOrderStatus = String(row.orderStatus || '').trim().toLowerCase();
  const sheetPayState = derivePaymentStateFromRaw(row.paymentStatus, row.paymentAmount, row.orderStatus);
  const sheetAlreadyActivePaid =
    sheetPayState === 'payment_verified' &&
    (rawOrderStatus.includes('on going') || rawOrderStatus.includes('ongoing') || rawOrderStatus.includes('active'));
  const overrideIsStalePending =
    Boolean(override) &&
    override!.paymentState !== 'payment_verified' &&
    override!.subscriptionState !== 'rejected' &&
    override!.subscriptionState !== 'cancelled';
  const effectiveOverride = sheetAlreadyActivePaid && overrideIsStalePending ? null : override;

  const paymentState: PaymentVerificationState = effectiveOverride?.paymentState
    ? effectiveOverride.paymentState
    : sheetPayState;

  const isPaymentVerified = paymentState === 'payment_verified';

  const sheetCancelled = isCancelledOrderStatus(row.orderStatus);
  const isCancelled = Boolean(
    isCancelledRecord ||
      sheetCancelled ||
      effectiveOverride?.subscriptionState === 'cancelled'
  );

  const startRaw = (effectiveOverride?.startDate || row.startDate || '').trim();
  const hasExplicitStartDate = Boolean(startRaw);
  const startDateObj = hasExplicitStartDate ? parseDateFlexible(startRaw) : parseDateFlexible(targetDateIso);
  const isValidStartParsed = hasExplicitStartDate && !Number.isNaN(startDateObj.getTime());
  const validStart = isValidStartParsed ? startDateObj : parseDateFlexible(targetDateIso);
  validStart.setHours(0, 0, 0, 0);

  const planName = effectiveOverride?.planName || row.plan || 'Monthly Plan';
  const dur = row.durationDays || getPlanDurationDays(planName);
  const nominalEndObj = new Date(
    validStart.getFullYear(),
    validStart.getMonth(),
    validStart.getDate() + Math.max(0, dur - 1)
  );
  const pauseEndObj = pauseState?.currentEndDate ? parseDateFlexible(pauseState.currentEndDate) : null;
  const effectiveEndObj = new Date(
    Math.max(
      nominalEndObj.getTime(),
      pauseEndObj && !Number.isNaN(pauseEndObj.getTime()) && pauseEndObj.getTime() >= validStart.getTime()
        ? pauseEndObj.getTime()
        : 0
    )
  );
  effectiveEndObj.setHours(23, 59, 59, 999);

  const startIso = toIsoDate(validStart);
  const effectiveEndIso = toIsoDate(effectiveEndObj);
  const startDisplay = formatDisplayDate(validStart);
  const effectiveEndDisplay = formatDisplayDate(effectiveEndObj);

  const isExplicitlyClosedOrExpired =
    rawOrderStatus.includes('closed') ||
    rawOrderStatus === 'delivered' ||
    rawOrderStatus === 'completed' ||
    rawOrderStatus === 'expired' ||
    effectiveOverride?.subscriptionState === 'expired';

  const isRejected = effectiveOverride?.subscriptionState === 'rejected' || rawOrderStatus.includes('reject');
  const isFutureStart = !isValidStartParsed || targetDateIso < startIso;
  const isDateExpired = targetDateIso > effectiveEndIso;
  const isWithinDateWindow = isValidStartParsed && targetDateIso >= startIso && targetDateIso <= effectiveEndIso;

  let subscriptionState: SubscriptionActivationState = 'active';
  if (isCancelled) {
    subscriptionState = 'cancelled';
  } else if (isRejected) {
    subscriptionState = 'rejected';
  } else if (isExplicitlyClosedOrExpired || isDateExpired) {
    subscriptionState = 'expired';
  } else if (effectiveOverride?.subscriptionState === 'inactive' || rawOrderStatus === 'inactive' || !isPaymentVerified) {
    subscriptionState = 'inactive';
  } else if (effectiveOverride?.subscriptionState === 'active') {
    subscriptionState = 'active';
  } else {
    subscriptionState = 'active';
  }

  const isSubscriptionActivated = subscriptionState === 'active';
  const isExpired = subscriptionState === 'expired';

  // Pending Queue captures unpaid, payment pending, verification pending, failed, paid-not-activated, or rejected
  const isPendingQueueItem =
    !isCancelled &&
    !isExpired &&
    (!isPaymentVerified || subscriptionState === 'inactive' || subscriptionState === 'rejected');

  const isOperationallyEligible =
    isPaymentVerified && isSubscriptionActivated && isWithinDateWindow && !isCancelled;

  let exclusionReason = '';
  if (isCancelled) exclusionReason = 'Subscription cancelled';
  else if (isRejected) exclusionReason = 'Registration rejected';
  else if (paymentState === 'payment_failed') exclusionReason = 'Payment failed';
  else if (paymentState === 'payment_pending') exclusionReason = 'Payment pending';
  else if (paymentState === 'payment_verification_pending') exclusionReason = 'Payment verification pending';
  else if (paymentState === 'payment_received') exclusionReason = 'Payment received, awaiting Admin verification';
  else if (!isSubscriptionActivated) exclusionReason = 'Subscription not yet activated';
  else if (!isValidStartParsed) exclusionReason = 'Start date not scheduled';
  else if (isFutureStart) exclusionReason = `Subscription starts on ${startDisplay}`;
  else if (isExpired) exclusionReason = `Subscription ended on ${effectiveEndDisplay}`;

  const meals = override?.requestedMeals || row.requestedMeals;
  const scheduledMealsOnDate = getScheduledMealsForDate(targetDateIso, meals);
  const activeMealsOnDate: MealSession[] = [];
  const pausedMealsOnDate: MealSession[] = [];

  if (isOperationallyEligible) {
    for (const m of scheduledMealsOnDate) {
      if (isMealPausedOnDate(pauseState, targetDateIso, m, meals)) {
        pausedMealsOnDate.push(m);
      } else {
        activeMealsOnDate.push(m);
      }
    }
  }

  return {
    registrationSubmitted: true,
    paymentState,
    subscriptionState,
    isPaymentVerified,
    isSubscriptionActivated,
    isCancelled,
    isExpired,
    isFutureStart,
    isWithinDateWindow,
    isOperationallyEligible,
    isPendingQueueItem,
    exclusionReason,
    startIso,
    effectiveEndIso,
    startDisplay,
    effectiveEndDisplay,
    scheduledMealsOnDate,
    activeMealsOnDate,
    pausedMealsOnDate,
  };
}
