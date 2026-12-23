import { formatDisplayDate, parseDateFlexible } from './subscriptionUtils';

export type ExpiryUrgency = 'today' | '1day' | '2days' | 'soon' | 'normal' | 'expired';

export interface SubscriptionExpiryInfo {
  daysRemaining: number;
  endIso: string;
  displayEnd: string;
  urgency: ExpiryUrgency;
  badgeLabel: string;
  shouldNotifyCustomer: boolean;
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Evaluates calendar days remaining between targetDateIso (YYYY-MM-DD) and endDateInput.
 * Captures Daily plans ending same day (daysRemaining === 0), 1 day left, and 2 days left.
 */
export function evaluateSubscriptionExpiryWindow(params: {
  endDateInput?: string | Date;
  targetDateIso: string;
  status?: string;
}): SubscriptionExpiryInfo {
  const statusLow = (params.status || '').toLowerCase();
  const baseDate = parseDateFlexible(params.targetDateIso);
  baseDate.setHours(0, 0, 0, 0);

  const endDateObj = parseDateFlexible(params.endDateInput || params.targetDateIso);
  endDateObj.setHours(0, 0, 0, 0);

  const endIso = toIsoDate(endDateObj);
  const displayEnd = formatDisplayDate(endDateObj);

  const msPerDay = 24 * 60 * 60 * 1000;
  const daysRemaining = Math.round((endDateObj.getTime() - baseDate.getTime()) / msPerDay);

  if (
    statusLow.includes('cancel') ||
    statusLow.includes('closed') ||
    statusLow.includes('expir') ||
    statusLow.includes('reject') ||
    statusLow.includes('pending') ||
    daysRemaining < 0
  ) {
    return {
      daysRemaining,
      endIso,
      displayEnd,
      urgency: 'expired',
      badgeLabel: daysRemaining < 0 ? 'Ended' : statusLow || 'Inactive',
      shouldNotifyCustomer: false,
    };
  }

  if (daysRemaining === 0) {
    return {
      daysRemaining: 0,
      endIso,
      displayEnd,
      urgency: 'today',
      badgeLabel: 'Ends Today',
      shouldNotifyCustomer: true,
    };
  }
  if (daysRemaining === 1) {
    return {
      daysRemaining: 1,
      endIso,
      displayEnd,
      urgency: '1day',
      badgeLabel: 'Ends Tomorrow (1d)',
      shouldNotifyCustomer: true,
    };
  }
  if (daysRemaining === 2) {
    return {
      daysRemaining: 2,
      endIso,
      displayEnd,
      urgency: '2days',
      badgeLabel: '2 Days Left',
      shouldNotifyCustomer: true,
    };
  }
  if (daysRemaining <= 7) {
    return {
      daysRemaining,
      endIso,
      displayEnd,
      urgency: 'soon',
      badgeLabel: `${daysRemaining} Days Left`,
      shouldNotifyCustomer: false,
    };
  }
  return {
    daysRemaining,
    endIso,
    displayEnd,
    urgency: 'normal',
    badgeLabel: `${daysRemaining} Days Left`,
    shouldNotifyCustomer: false,
  };
}
