import {
  getPlanDurationDays,
  getPlanPauseLimit,
  parseDateFlexible,
  formatDisplayDate,
} from '@/utils/subscriptionUtils';
import { isCancelledOrderStatus } from '@/utils/cancellationUtils';
import { getScheduledMealsForDate, isMealPausedOnDate, isWholeDatePaused, MealSession } from '@/utils/mealScheduleUtils';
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

export type GatewayPaymentStage =
  | 'gateway_opened'
  | 'upi_qr_started'
  | 'upi_timer_expired'
  | 'payment_submitted'
  | 'payment_verified'
  | 'payment_failed';

export interface GatewayPaymentEventRecord {
  id: string;
  orderId: string;
  customerName: string;
  customerMobile: string;
  planName: string;
  amount: string;
  paymentMethod: string;
  upiVpa?: string;
  utrReference?: string;
  stage: GatewayPaymentStage;
  note?: string;
  createdAt: string;
}

export type MealLocationSlot = 'Primary' | 'Secondary';
export type MealDeliveryLocations = Partial<Record<MealSession, MealLocationSlot>>;

export interface RegistrationStatusOverride {
  id: string;
  customerKey: string;
  customerName: string;
  customerMobile: string;
  dob?: string;
  email?: string;
  address?: string;
  secondaryAddress?: string;
  sameLocationForAllMeals?: boolean;
  mealDeliveryLocations?: MealDeliveryLocations;
  locality?: string;
  planName: string;
  requestedMeals?: string[];
  startDate?: string;
  purchaseDate?: string;
  paymentAmount?: string;
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
  subscriberType?: string;
  previousPlan?: string;
  howHeard?: string;
  sheetSyncStatus?: 'synced' | 'skipped' | 'failed';
  sheetSyncedAt?: string;
  registrationSubmitted: boolean;
  paymentState: PaymentVerificationState;
  subscriptionState: SubscriptionActivationState;
  paymentMethod?: string;
  upiVpa?: string;
  paymentReference?: string;
  receiptNote?: string;
  adminRemarks?: string;
  referredByGym?: boolean;
  gymName?: string;
  gymLocation?: string;
  restDay?: string;
  gymCommissionStatus?: 'pending' | 'paid';
  gymCommissionAmount?: number;
  gymCommissionPaidAt?: string;
  gymCommissionRef?: string;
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
  isExtendedPauseDelivery: boolean;
  pauseExtensionDays: number;
  nominalEndIso: string;
  nominalEndDisplay: string;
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

/**
 * Returns true only when orderStatus explicitly indicates the row was superseded
 * by another subscription (Upgrade / Downgrade / Renewal / Transfer / Merge),
 * rather than simply reaching the 30-day calendar cutoff ("Closed"/"Completed"/"Expired").
 */
export function isSubscriptionTransitionClosedStatus(orderStatus?: string): boolean {
  const s = String(orderStatus || '').trim().toLowerCase();
  return (
    s.includes('upgrad') ||
    s.includes('downgrad') ||
    s.includes('renew') ||
    s.includes('transfer') ||
    s.includes('merge')
  );
}

/**
 * Computes cycle-accurate pause-extended end date for a subscription starting at `startDateObj`.
 * Iteratively extends the nominal end date by +1 day for every full-day pause falling inside the
 * cycle window `[startIso, runningEndIso]`, and preserves `pauseState.currentEndDate` when it belongs
 * to the same cycle — preventing prior renewal cycles' `originalEndDate` from erasing new extensions.
 */
export function computeCyclePauseExtension(params: {
  startDateObj: Date;
  durationDays: number;
  planName?: string;
  pauseState?: CustomerPauseState | null;
  requestedMeals?: string[];
}): {
  startIso: string;
  nominalEndIso: string;
  effectiveEndIso: string;
  nominalEndObj: Date;
  effectiveEndObj: Date;
  extensionDays: number;
  nominalEndDisplay: string;
  effectiveEndDisplay: string;
} {
  const startMidnight = new Date(
    params.startDateObj.getFullYear(),
    params.startDateObj.getMonth(),
    params.startDateObj.getDate()
  );
  const startIso = toIsoDate(startMidnight);
  const dur = Math.max(1, params.durationDays || 1);
  const maxExtensionCap = getPlanPauseLimit(
    params.planName || (dur >= 100 ? '3+1 Pass' : dur >= 28 ? 'Monthly Plan' : dur >= 7 ? 'Weekly Plan' : 'Daily Plan')
  );
  const nominalEndObj = new Date(
    startMidnight.getFullYear(),
    startMidnight.getMonth(),
    startMidnight.getDate() + dur - 1
  );
  nominalEndObj.setHours(0, 0, 0, 0);
  const nominalEndIso = toIsoDate(nominalEndObj);
  const maxAllowedEndObj = new Date(
    nominalEndObj.getFullYear(),
    nominalEndObj.getMonth(),
    nominalEndObj.getDate() + Math.max(0, maxExtensionCap)
  );
  maxAllowedEndObj.setHours(0, 0, 0, 0);
  const maxAllowedEndIso = toIsoDate(maxAllowedEndObj);

  let effectiveEndMidnight = new Date(nominalEndObj.getTime());
  const pState = params.pauseState;

  if (pState) {
    const candidateDates = new Set<string>([
      ...Object.keys(pState.pausedMealsByDate || {}),
      ...(pState.activePausedDates || []),
    ]);
    const sorted = Array.from(candidateDates)
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= startIso)
      .sort();

    let runningIso = nominalEndIso;
    let cycleFullPauses = 0;

    for (const dateStr of sorted) {
      if (dateStr > runningIso || cycleFullPauses >= maxExtensionCap) break;
      if (isWholeDatePaused(pState, dateStr, params.requestedMeals || pState.requestedMeals)) {
        cycleFullPauses++;
        const nextExt = new Date(
          nominalEndObj.getFullYear(),
          nominalEndObj.getMonth(),
          nominalEndObj.getDate() + Math.min(cycleFullPauses, maxExtensionCap)
        );
        runningIso = toIsoDate(nextExt);
      }
    }

    const cappedFullPauses = Math.min(cycleFullPauses, maxExtensionCap);
    if (cappedFullPauses > 0) {
      effectiveEndMidnight = new Date(
        nominalEndObj.getFullYear(),
        nominalEndObj.getMonth(),
        nominalEndObj.getDate() + cappedFullPauses
      );
    }

    const pauseOrigStart = (pState.originalStartDate || '').trim();
    const matchesSameCycleStart = !pauseOrigStart || pauseOrigStart === startIso;
    if (matchesSameCycleStart && pState.currentEndDate) {
      const parsedPauseEnd = parseDateFlexible(pState.currentEndDate);
      if (!Number.isNaN(parsedPauseEnd.getTime())) {
        parsedPauseEnd.setHours(0, 0, 0, 0);
        const clampedPauseTime = Math.min(parsedPauseEnd.getTime(), maxAllowedEndObj.getTime());
        if (clampedPauseTime > effectiveEndMidnight.getTime()) {
          effectiveEndMidnight = new Date(clampedPauseTime);
        }
      }
    }
    if (effectiveEndMidnight.getTime() > maxAllowedEndObj.getTime()) {
      effectiveEndMidnight = new Date(maxAllowedEndObj.getTime());
    }
    void maxAllowedEndIso;
  }

  const msPerDay = 24 * 60 * 60 * 1000;
  const extensionDays = Math.max(
    0,
    Math.round((effectiveEndMidnight.getTime() - nominalEndObj.getTime()) / msPerDay)
  );
  const effectiveEndObj = new Date(effectiveEndMidnight.getTime());
  effectiveEndObj.setHours(23, 59, 59, 999);

  return {
    startIso,
    nominalEndIso,
    effectiveEndIso: toIsoDate(effectiveEndMidnight),
    nominalEndObj,
    effectiveEndObj,
    extensionDays,
    nominalEndDisplay: formatDisplayDate(nominalEndObj),
    effectiveEndDisplay: formatDisplayDate(effectiveEndMidnight),
  };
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
  const meals = override?.requestedMeals || row.requestedMeals;
  const extInfo = computeCyclePauseExtension({
    startDateObj: validStart,
    durationDays: dur,
    planName,
    pauseState,
    requestedMeals: meals,
  });

  const startIso = extInfo.startIso;
  const nominalEndIso = extInfo.nominalEndIso;
  const effectiveEndIso = extInfo.effectiveEndIso;
  const startDisplay = formatDisplayDate(validStart);
  const nominalEndDisplay = extInfo.nominalEndDisplay;
  const effectiveEndDisplay = extInfo.effectiveEndDisplay;
  const pauseExtensionDays = extInfo.extensionDays;

  const isTransitionClosed = isSubscriptionTransitionClosedStatus(row.orderStatus);
  const isSheetAutoClosedAfterDuration =
    rawOrderStatus.includes('closed') ||
    rawOrderStatus === 'delivered' ||
    rawOrderStatus === 'completed' ||
    rawOrderStatus === 'expired';
  const hasActiveExtendedPauseDays =
    pauseExtensionDays > 0 &&
    isValidStartParsed &&
    targetDateIso <= effectiveEndIso &&
    !isTransitionClosed;

  const isExplicitlyClosedOrExpired =
    (isSheetAutoClosedAfterDuration && !hasActiveExtendedPauseDays) ||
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

  const isExtendedPauseDelivery =
    isOperationallyEligible && targetDateIso > nominalEndIso && pauseExtensionDays > 0;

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
    isExtendedPauseDelivery,
    pauseExtensionDays,
    nominalEndIso,
    nominalEndDisplay,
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

/**
 * Unified gate verifying whether a customer/user record actually has an approved & paid
 * subscription (vs. a new signup, pending checkout, verification-pending UTR, or failed/rejected row).
 */
export function isUserPaymentApproved(
  userLike?: {
    paymentStatus?: string;
    paymentAmount?: string | number;
    orderStatus?: string;
    subscriptionStatus?: string;
    plan?: string;
    currentPlan?: string;
  } | null,
  liveRegStatus?: {
    found?: boolean;
    isApproved?: boolean;
    paymentState?: string;
    subscriptionState?: string;
  } | null
): boolean {
  if (liveRegStatus?.found) {
    return Boolean(
      liveRegStatus.isApproved &&
        liveRegStatus.paymentState === 'payment_verified' &&
        liveRegStatus.subscriptionState !== 'rejected' &&
        liveRegStatus.subscriptionState !== 'cancelled' &&
        liveRegStatus.subscriptionState !== 'inactive'
    );
  }
  if (!userLike) return false;

  const subStatus = String(userLike.subscriptionStatus || '').trim().toLowerCase();
  const ordStatus = String(userLike.orderStatus || '').trim().toLowerCase();
  const rawPay = String(userLike.paymentStatus || '').trim();
  const planLower = String(userLike.currentPlan || userLike.plan || '').trim().toLowerCase();

  if (
    subStatus === 'visitor' ||
    subStatus === 'inactive' ||
    subStatus === 'rejected' ||
    subStatus.includes('pending') ||
    subStatus.includes('verification') ||
    subStatus.includes('fail') ||
    ordStatus === 'inactive' ||
    ordStatus.includes('reject') ||
    ordStatus.includes('pending') ||
    ordStatus.includes('verification') ||
    ordStatus.includes('fail')
  ) {
    return false;
  }

  if (!planLower || planLower === 'no active plan') {
    return false;
  }

  if (!rawPay) {
    // Allow legacy active/closed sheet rows only when paymentAmount > 0 and orderStatus confirms live/closed state
    const amtNum = Number(String(userLike.paymentAmount ?? '').replace(/[^0-9.]/g, '')) || 0;
    const isExplicitSheetPlan =
      ordStatus.includes('on going') ||
      ordStatus.includes('ongoing') ||
      ordStatus.includes('active') ||
      ordStatus.includes('closed') ||
      ordStatus.includes('completed') ||
      ordStatus.includes('expired');
    return isExplicitSheetPlan && amtNum > 0;
  }

  return derivePaymentStateFromRaw(rawPay, userLike.paymentAmount, userLike.orderStatus) === 'payment_verified';
}

/**
 * Resolves the exact delivery address for a specific meal session (Breakfast/Lunch/Dinner),
 * supporting subscribers who receive e.g. Lunch at Office (Secondary) and Breakfast/Dinner at Home (Primary).
 */
export function resolveDeliveryAddressForMeal(params: {
  mealSession: MealSession | string;
  primaryAddress?: string;
  secondaryAddress?: string;
  addresses?: string[];
  sameLocationForAllMeals?: boolean;
  mealDeliveryLocations?: MealDeliveryLocations;
}): string {
  const primary = (params.primaryAddress || params.addresses?.[0] || '').trim();
  const secondary = (params.secondaryAddress || params.addresses?.[1] || '').trim();
  if (params.sameLocationForAllMeals === false && secondary && params.mealDeliveryLocations) {
    const normMeal =
      params.mealSession === 'Breakfast' || params.mealSession === 'Lunch' || params.mealSession === 'Dinner'
        ? params.mealSession
        : undefined;
    if (normMeal && params.mealDeliveryLocations[normMeal] === 'Secondary') {
      return secondary;
    }
  }
  return primary || secondary;
}

export function formatMealLocationsSummary(params: {
  requestedMeals?: string[];
  sameLocationForAllMeals?: boolean;
  mealDeliveryLocations?: MealDeliveryLocations;
}): string {
  if (params.sameLocationForAllMeals !== false || !params.mealDeliveryLocations) {
    return 'Same Location (All Meals)';
  }
  const meals = (params.requestedMeals && params.requestedMeals.length > 0
    ? params.requestedMeals
    : ['Breakfast', 'Lunch', 'Dinner']
  ).filter((m): m is MealSession => m === 'Breakfast' || m === 'Lunch' || m === 'Dinner');

  return meals
    .map((m) => `${m}: ${params.mealDeliveryLocations?.[m] === 'Secondary' ? 'Address 2' : 'Address 1'}`)
    .join(' • ');
}

