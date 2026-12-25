import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { getSavedPauseStore, normalizeMobile } from '@/lib/pauseStorage';
import { getMergedCancellationStore, findActiveCancellationForCustomer } from '@/lib/cancellationStorage';
import {
  getRegistrationStatusStore,
  findRegistrationOverrideForCustomer,
} from '@/lib/registrationStatusStorage';
import { getDeletedCustomersStore, isCustomerDeleted } from '@/lib/deletedCustomersStorage';
import { evaluateOperationalEligibility } from '@/utils/operationalEligibility';
import { evaluateSubscriptionExpiryWindow } from '@/utils/expiryUtils';
import {
  dispatchBulkCustomerNotifications,
  getNotificationStore,
  hasCustomerExpiryNotifForDate,
  DispatchNotificationInput,
} from '@/lib/notificationStorage';
import {
  dispatchBulkAdminExpiryNotifications,
  getAdminNotificationStore,
  getCurrentIstDateTimeStrings,
  hasAdminExpiryNotifForDate,
  type DispatchAdminNotificationInput,
} from '@/lib/adminNotificationStorage';
import { makeCustomerKey } from '@/utils/customerMatching';
import { formatTitleCase } from '@/utils/subscriptionUtils';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyLastExpiryCheckAt: number | undefined;
}

export interface ExpiringSubscriberSummary {
  customerKey: string;
  name: string;
  mobile: string;
  plan: string;
  startDisplay: string;
  endIso: string;
  displayEnd: string;
  daysRemaining: number;
  urgency: 'today' | '1day' | '2days' | 'soon';
  badgeLabel: string;
}

export interface ExpiryCheckRunResult {
  todayIso: string;
  checkedCount: number;
  expiringCount: number;
  expiringSubscribers: ExpiringSubscriberSummary[];
  customerNotificationsSent: number;
  adminNotificationsSent: number;
  throttled?: boolean;
}

/**
 * Checks all verified, active, started subscriptions ending today (0d), tomorrow (1d), or in 2 days (2d)
 * and sends idempotent in-app + web push notifications (using persistent dedupeKey so zero duplicates fire).
 */
export async function runPlanExpiryNotificationsCheck(options?: {
  referenceDateIso?: string;
  force?: boolean;
  throttleMinutes?: number;
}): Promise<ExpiryCheckRunResult> {
  const actualTodayIst = getCurrentIstDateTimeStrings().dateIst;
  const todayIso = options?.referenceDateIso || actualTodayIst;
  const throttleMs = (options?.throttleMinutes ?? 60) * 60 * 1000;

  if (
    !options?.force &&
    globalThis.__stuvvyLastExpiryCheckAt &&
    Date.now() - globalThis.__stuvvyLastExpiryCheckAt < throttleMs
  ) {
    return {
      todayIso,
      checkedCount: 0,
      expiringCount: 0,
      expiringSubscribers: [],
      customerNotificationsSent: 0,
      adminNotificationsSent: 0,
      throttled: true,
    };
  }

  // Load persistent notification stores upfront so cold-start serverless instances respect
  // the shared lastExpiryCheckAt throttle AND per-day customer/admin ledgers.
  const [adminNotifStore, custNotifStore] = await Promise.all([
    getAdminNotificationStore(),
    getNotificationStore(),
  ]);

  const sharedLastCheckMs = adminNotifStore.lastExpiryCheckAt
    ? Date.parse(adminNotifStore.lastExpiryCheckAt)
    : 0;
  if (
    !options?.force &&
    sharedLastCheckMs &&
    !Number.isNaN(sharedLastCheckMs) &&
    Date.now() - sharedLastCheckMs < throttleMs
  ) {
    globalThis.__stuvvyLastExpiryCheckAt = sharedLastCheckMs;
    return {
      todayIso,
      checkedCount: 0,
      expiringCount: 0,
      expiringSubscribers: [],
      customerNotificationsSent: 0,
      adminNotificationsSent: 0,
      throttled: true,
    };
  }

  globalThis.__stuvvyLastExpiryCheckAt = Date.now();

  const [custData, pauseStore, cancelStore, regStore, deletedStore] = await Promise.all([
    fetchCustomersFromSource(),
    getSavedPauseStore(),
    getMergedCancellationStore(),
    getRegistrationStatusStore(),
    getDeletedCustomersStore(),
  ]);

  const rows = (custData.allSubmissions.length > 0 ? custData.allSubmissions : custData.customers).filter(
    (c) => !isCustomerDeleted(deletedStore.deleted, c.name, c.mobileNo)
  );

  const seenCustomers = new Set<string>();
  const expiringSubscribers: ExpiringSubscriberSummary[] = [];
  const custInputs: DispatchNotificationInput[] = [];
  const adminInputs: DispatchAdminNotificationInput[] = [];

  // Iterate newest-first so active/latest submission for a customer takes precedence
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    const cleanMob = normalizeMobile(row.mobileNo || '');
    if (!cleanMob) continue;

    const custKey = makeCustomerKey(row.name, cleanMob);
    if (seenCustomers.has(custKey)) continue;

    const cancelRec = findActiveCancellationForCustomer(cancelStore.records, row.name, cleanMob);
    const regOv = findRegistrationOverrideForCustomer(regStore.records, row.name, cleanMob);
    const pauseState = pauseStore.customers[cleanMob];

    const elig = evaluateOperationalEligibility({
      row,
      targetDateIso: todayIso,
      pauseState,
      isCancelledRecord: Boolean(cancelRec && cancelRec.status === 'cancelled'),
      override: regOv,
    });

    if (!elig.isOperationallyEligible) continue;

    seenCustomers.add(custKey);

    const expInfo = evaluateSubscriptionExpiryWindow({
      endDateInput: elig.effectiveEndIso,
      targetDateIso: todayIso,
      status: 'Active',
    });

    if (expInfo.urgency === 'expired' || expInfo.urgency === 'normal') continue;

    const displayName = formatTitleCase(row.name || 'Subscriber');
    const planLabel = regOv?.planName || row.plan || 'Meal Plan';

    expiringSubscribers.push({
      customerKey: custKey,
      name: displayName,
      mobile: cleanMob,
      plan: planLabel,
      startDisplay: elig.startDisplay,
      endIso: expInfo.endIso,
      displayEnd: expInfo.displayEnd,
      daysRemaining: expInfo.daysRemaining,
      urgency: expInfo.urgency,
      badgeLabel: expInfo.badgeLabel,
    });

    if (!expInfo.shouldNotifyCustomer) continue;

    // Daily once-per-customer guard (Customer Page): never send >1 expiry reminder per IST calendar day
    if (!hasCustomerExpiryNotifForDate(custNotifStore, actualTodayIst, cleanMob)) {
      const custDedupeKey = `cust-expiry-daily-${actualTodayIst}-${cleanMob}`;
      const title =
        expInfo.daysRemaining === 0
          ? `⏰ Final Day of Your ${planLabel}`
          : expInfo.daysRemaining === 1
          ? `⏰ ${planLabel} Ends Tomorrow`
          : `⏰ ${planLabel} Ends in 2 Days`;
      const message =
        expInfo.daysRemaining === 0
          ? `Hi ${displayName}, today (${expInfo.displayEnd}) is the last day of your ${planLabel}. Renew now to continue tomorrow's meals without interruption.`
          : expInfo.daysRemaining === 1
          ? `Hi ${displayName}, your Stuvvy ${planLabel} ends tomorrow (${expInfo.displayEnd}). Renew today to keep your meal deliveries going smoothly!`
          : `Hi ${displayName}, your Stuvvy ${planLabel} is ending in 2 days (${expInfo.displayEnd}). Renew early to continue enjoying daily home-style meals!`;

      custInputs.push({
        customerMobile: cleanMob,
        customerName: row.name,
        category: 'announcement',
        title,
        message,
        date: expInfo.endIso,
        actionUrl: '/#subscription-logs',
        createdBy: 'system',
        dedupeKey: custDedupeKey,
      });
    }

    // Daily once-per-customer guard (Admin Page): never notify Admin >1 time per subscriber per IST day
    if (!hasAdminExpiryNotifForDate(adminNotifStore, actualTodayIst, cleanMob)) {
      adminInputs.push({
        category: 'subscription',
        priority: expInfo.daysRemaining === 0 ? 'high' : 'normal',
        createdBy: 'system',
        title:
          expInfo.daysRemaining === 0
            ? `Plan Ends Today — ${displayName}`
            : expInfo.daysRemaining === 1
            ? `Plan Ends Tomorrow — ${displayName}`
            : `Plan Ending in 2 Days — ${displayName}`,
        message: `${displayName} (+91 ${cleanMob}) on ${planLabel} ends ${expInfo.displayEnd} (${expInfo.badgeLabel}). Daily reminder sent once for today.`,
        dedupeKey: `admin-expiry-daily-${actualTodayIst}-${cleanMob}`,
        metadata: {
          customerName: row.name,
          customerMobile: cleanMob,
          planName: planLabel,
          targetScreen: 'customer-plans',
        },
      });
    }
  }

  expiringSubscribers.sort((a, b) => a.daysRemaining - b.daysRemaining);
  const [sentList, createdAdminNotifs] = await Promise.all([
    dispatchBulkCustomerNotifications(custInputs),
    dispatchBulkAdminExpiryNotifications(adminInputs, { updateLastCheckAt: true }),
  ]);

  return {
    todayIso,
    checkedCount: seenCustomers.size,
    expiringCount: expiringSubscribers.length,
    expiringSubscribers,
    customerNotificationsSent: sentList.length,
    adminNotificationsSent: createdAdminNotifs.length,
  };
}
