import {
  getPlanDurationDays,
  parseDateFlexible,
  classifyPlanTransition,
} from '@/utils/subscriptionUtils';
import { areCustomerNamesMatching, makeCustomerKey } from '@/utils/customerMatching';
import { isCancelledOrderStatus } from '@/utils/cancellationUtils';
import { evaluateCustomerLoyaltyStreak } from '@/lib/loyaltyEngine';
import {
  derivePaymentStateFromRaw,
  type MealDeliveryLocations,
  type RegistrationStatusOverride,
} from '@/utils/operationalEligibility';

export { areCustomerNamesMatching, makeCustomerKey };

export interface SubscriptionHistoryEntry {
  plan: string;
  startDate?: string;
  purchaseDate?: string;
  endDate?: string;
  durationDays?: number;
  subscriberType?: string;
  orderStatus?: string;
  paymentAmount?: string;
  paymentStatus?: string;
  requestedMeals?: string[];
  isClosed?: boolean;
}

export interface CustomerRow {
  sNo: number;
  name: string;
  mobileNo: string;
  dob: string;
  address: string;
  addresses?: string[];
  sameLocationForAllMeals?: boolean;
  mealDeliveryLocations?: MealDeliveryLocations;
  aliases?: string[];
  plan?: string;
  startDate?: string;
  purchaseDate?: string;
  email?: string;
  locality?: string;
  paymentStatus?: string;
  paymentAmount?: string;
  orderStatus?: string;
  requestedMeals?: string[];
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
  subscriberType?: string;
  previousPlan?: string;
  consecutiveMonths?: number;
  review?: string;
  rating?: number;
  photoUrl?: string;
  referralSource?: string;
  rawReferral?: string;
  transferredFromName?: string;
  transferredFromMobile?: string;
  transferredAt?: string;
  transferredToName?: string;
  transferredToMobile?: string;
  subscriptionHistory?: SubscriptionHistoryEntry[];
}

export const GOOGLE_SHEET_CSV_URL =
  process.env.GOOGLE_SHEETS_CSV_URL ||
  'https://docs.google.com/spreadsheets/d/11Q7UbFV2V4kZZID1VloM80pD-rKMFdfD_6HYUfgHa6g/export?format=csv';

// RFC 4180 compliant CSV parser supporting multiline fields inside quotes and escaped quotes
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let currRow: string[] = [];
  let currField = '';
  let inQuotes = false;
  let i = 0;
  const n = text.length;

  while (i < n) {
    const c = text[i];
    const nextC = i + 1 < n ? text[i + 1] : '';

    if (c === '"') {
      if (inQuotes && nextC === '"') {
        currField += '"';
        i++; // skip escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === ',' && !inQuotes) {
      currRow.push(currField.trim());
      currField = '';
    } else if ((c === '\r' || c === '\n') && !inQuotes) {
      if (c === '\r' && nextC === '\n') {
        i++; // handle CRLF
      }
      currRow.push(currField.trim());
      currField = '';
      if (currRow.some((f) => f.length > 0)) {
        rows.push(currRow);
      }
      currRow = [];
    } else {
      currField += c;
    }
    i++;
  }

  if (currField.length > 0 || currRow.length > 0) {
    currRow.push(currField.trim());
    if (currRow.some((f) => f.length > 0)) {
      rows.push(currRow);
    }
  }

  return rows;
}

// Parses a single CSV line for backward compatibility
export function parseCsvLine(line: string): string[] {
  const rows = parseCsvRows(line);
  return rows.length > 0 ? rows[0] : [];
}

function normalizePlanLabel(rawPlan?: string): string {
  if (!rawPlan) return '';
  const trimmed = rawPlan.trim();
  const lower = trimmed.toLowerCase();
  if (lower.includes('stuvvy pro') || lower.includes('stuvvypro') || lower.includes('protein') || lower.includes('bowl')) {
    if (lower.includes('trial') || lower.includes('single')) return 'Stuvvy Pro Trial Bowl';
    return 'Stuvvy Pro';
  }
  if (lower.includes('daily')) return '₹149 Daily Plan';
  if (lower.includes('weekly')) return 'Weekly Plan';
  if (lower.includes('monthly')) return 'Monthly Plan';
  return trimmed;
}

function parseSortableTime(dateStr?: string): number {
  if (!dateStr) return 0;
  const parsed = Date.parse(dateStr);
  if (!Number.isNaN(parsed)) return parsed;
  const match = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (match) {
    const first = parseInt(match[1], 10);
    const second = parseInt(match[2], 10);
    const year = match[3].length === 2 ? 2000 + parseInt(match[3], 10) : parseInt(match[3], 10);
    // Support DD/MM/YYYY or MM/DD/YYYY safely
    const month = first > 12 ? second - 1 : first - 1;
    const day = first > 12 ? first : second;
    return new Date(year, month, day).getTime();
  }
  return 0;
}

function buildHistoryEntry(
  sub: CustomerRow,
  isLatest: boolean,
  priorPlanName?: string
): SubscriptionHistoryEntry {
  const normPlan = normalizePlanLabel(sub.plan);
  const duration = getPlanDurationDays(sub.plan);
  let endDate: string | undefined;
  let isClosed = false;

  if (sub.startDate) {
    const sDate = parseDateFlexible(sub.startDate);
    const eDate = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate() + duration - 1);
    endDate = `${eDate.getDate()} ${eDate.toLocaleString('en-IN', { month: 'short' })} ${eDate.getFullYear()}`;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    eDate.setHours(23, 59, 59, 999);
    if (now.getTime() > eDate.getTime()) {
      isClosed = true;
    }
  }

  const rawOrderStatus = (sub.orderStatus || '').toLowerCase();
  if (
    rawOrderStatus.includes('closed') ||
    rawOrderStatus === 'completed' ||
    rawOrderStatus === 'expired' ||
    isCancelledOrderStatus(sub.orderStatus)
  ) {
    isClosed = true;
  }

  const payState = derivePaymentStateFromRaw(sub.paymentStatus, sub.paymentAmount, sub.orderStatus);
  const isUnpaidOrInactive = payState !== 'payment_verified' || rawOrderStatus === 'inactive' || rawOrderStatus.includes('reject');

  const resolvedPrev = sub.previousPlan || priorPlanName;
  const transitionLabel = isUnpaidOrInactive
    ? 'Pending Payment'
    : resolvedPrev || sub.subscriberType
    ? classifyPlanTransition(sub.plan, resolvedPrev, sub.subscriberType)
    : isLatest
    ? 'Active'
    : 'Previous Plan';

  return {
    plan: normPlan,
    startDate: sub.startDate,
    purchaseDate: sub.purchaseDate,
    endDate,
    durationDays: duration,
    subscriberType: isLatest ? transitionLabel : transitionLabel || 'Previous Plan',
    orderStatus: isClosed
      ? (sub.orderStatus || 'Closed plan')
      : isUnpaidOrInactive
      ? (sub.orderStatus || (payState === 'payment_failed' ? 'Payment Failed' : 'Pending Payment'))
      : (sub.orderStatus || 'Active'),
    paymentAmount: sub.paymentAmount,
    paymentStatus: sub.paymentStatus,
    requestedMeals: sub.requestedMeals,
    isClosed,
  };
}

/**
 * Attaches non-destructive chronological subscriptionHistory[] to each customer
 * by clustering submissions using 10-digit mobile number + flexible name matching.
 * This automatically links upgrades across name variations (e.g. "Chhaya" and "Chhaya Mary")
 * while keeping distinct customers sharing a mobile (e.g. "Sanjana" and "Chandran") strictly separate.
 */
export function attachSubscriptionHistories(rows: CustomerRow[]): CustomerRow[] {
  interface CustomerCluster {
    mobile: string;
    primaryName: string;
    aliases: string[];
    submissions: CustomerRow[];
  }

  const clusters: CustomerCluster[] = [];

  for (const row of rows) {
    const cleanMobile = (row.mobileNo || '').replace(/\D/g, '').slice(-10);
    const rowName = (row.name || '').trim();

    let matchedCluster: CustomerCluster | undefined;
    if (cleanMobile) {
      const rowEmail = (row.email || '').trim().toLowerCase();
      matchedCluster = clusters.find((c) => {
        if (c.mobile !== cleanMobile) return false;
        const clusterEmail = (c.submissions[0]?.email || '').trim().toLowerCase();
        // Never merge two customers with distinct real email addresses
        if (rowEmail && clusterEmail && rowEmail.includes('@') && clusterEmail.includes('@') && rowEmail !== clusterEmail) {
          return false;
        }
        // Check if names match phonetically, via tokens, or prefix
        if (areCustomerNamesMatching(c.primaryName, rowName)) return true;
        if (c.aliases.some((a) => areCustomerNamesMatching(a, rowName))) return true;
        // If a transition flag is present on the same phone number
        const isTransitionType = (st?: string) =>
          st === 'Upgrade' ||
          st === 'Renewal / Re-activation' ||
          st === 'Downgraded' ||
          st === 'Plan Switch';
        const hasTransitionFlag =
          isTransitionType(row.subscriberType) ||
          !!row.previousPlan ||
          c.submissions.some((s) => isTransitionType(s.subscriberType) || !!s.previousPlan);
        if (hasTransitionFlag) {
          const initialA = (c.primaryName || '').trim()[0]?.toUpperCase();
          const initialB = (rowName || '').trim()[0]?.toUpperCase();
          if (initialA && initialB && initialA === initialB) return true;
        }
        return false;
      });
    }

    if (matchedCluster) {
      matchedCluster.submissions.push(row);
      if (rowName && !matchedCluster.aliases.includes(rowName)) {
        matchedCluster.aliases.push(rowName);
      }
    } else {
      clusters.push({
        mobile: cleanMobile,
        primaryName: rowName,
        aliases: rowName ? [rowName] : [],
        submissions: [row],
      });
    }
  }

  const consolidated: CustomerRow[] = [];

  for (const cluster of clusters) {
    const { submissions, aliases } = cluster;

    if (submissions.length === 1) {
      const single = submissions[0];
      const history: SubscriptionHistoryEntry[] = [];
      if (single.previousPlan) {
        history.push({
          plan: normalizePlanLabel(single.previousPlan),
          subscriberType: 'Previously Registered Plan',
        });
      }
      if (single.plan) {
        history.push(buildHistoryEntry(single, true, single.previousPlan));
      }
      const singleLoyalty = evaluateCustomerLoyaltyStreak({
        currentPlan: single.plan,
        subscriptionHistory: history.map((h, idx) => ({ ...h, isLatest: idx === history.length - 1 })),
        isAccountCancelled: isCancelledOrderStatus(single.orderStatus),
      });
      consolidated.push({
        ...single,
        aliases: aliases.length > 0 ? aliases : [single.name],
        subscriptionHistory: history.length > 0 ? history : undefined,
        consecutiveMonths: singleLoyalty.consecutiveMonthlyPeriods,
      });
      continue;
    }

    // Sort submissions chronologically ascending (oldest first, latest renewed/upgraded last),
    // handling copy-pasted sheet rows where Timestamp (purchaseDate) might be older than updated Start Date.
    submissions.sort((a, b) => {
      const startA = parseSortableTime(a.startDate);
      const startB = parseSortableTime(b.startDate);
      const purchA = parseSortableTime(a.purchaseDate);
      const purchB = parseSortableTime(b.purchaseDate);
      const keyA = startA > 0 ? Math.max(startA, purchA) : purchA;
      const keyB = startB > 0 ? Math.max(startB, purchB) : purchB;
      if (keyA !== keyB) return keyA - keyB;
      return (a.sNo || 0) - (b.sNo || 0);
    });

    // The last submission is the latest active upgraded subscription
    const latest = submissions[submissions.length - 1];

    // Collect all historical subscription entries in chronological order
    const history: SubscriptionHistoryEntry[] = [];
    if (submissions[0].previousPlan) {
      history.push({
        plan: normalizePlanLabel(submissions[0].previousPlan),
        subscriberType: 'Initial Plan',
      });
    }

    for (let i = 0; i < submissions.length; i++) {
      const sub = submissions[i];
      if (!sub.plan) continue;
      const isLatest = i === submissions.length - 1;
      const priorPlanName = i > 0 ? submissions[i - 1]?.plan : sub.previousPlan;
      history.push(buildHistoryEntry(sub, isLatest, priorPlanName));
    }

    // Merge addresses without duplicates
    const allAddresses: string[] = [];
    for (const sub of submissions) {
      if (sub.addresses && sub.addresses.length > 0) {
        for (const addr of sub.addresses) {
          if (addr && !allAddresses.includes(addr)) allAddresses.push(addr);
        }
      } else if (sub.address && !allAddresses.includes(sub.address)) {
        allAddresses.push(sub.address);
      }
    }

    const previousPlan = latest.previousPlan || submissions[submissions.length - 2]?.plan;
    const transitionType = classifyPlanTransition(latest.plan, previousPlan, latest.subscriberType);
    const loyaltySummary = evaluateCustomerLoyaltyStreak({
      currentPlan: latest.plan,
      subscriptionHistory: history.map((h, idx) => ({ ...h, isLatest: idx === history.length - 1 })),
      isAccountCancelled: isCancelledOrderStatus(latest.orderStatus),
    });

    consolidated.push({
      ...latest,
      aliases: aliases.length > 0 ? aliases : [latest.name],
      address: allAddresses[0] || latest.address,
      addresses: allAddresses.length > 0 ? allAddresses : (latest.addresses || []),
      previousPlan: previousPlan ? normalizePlanLabel(previousPlan) : undefined,
      subscriberType: transitionType,
      consecutiveMonths: loyaltySummary.consecutiveMonthlyPeriods,
      subscriptionHistory: history.length > 0 ? history : undefined,
    });
  }

  return consolidated;
}

export function parseRawSubmissions(fileContent: string): CustomerRow[] {
  const rows = parseCsvRows(fileContent);

  if (rows.length <= 1) {
    return [];
  }

  const headers = rows[0].map((h) => h.replace(/\s+/g, ' ').toUpperCase().trim());

  const timestampIdx = headers.findIndex((h) => h.includes('TIMESTAMP') || h.includes('PURCHASE') || h.includes('ORDER DATE'));
  const nameIdx = headers.findIndex((h) => h.includes('FULL NAME') || h.includes('NAME'));
  const mobileIdx = headers.findIndex((h) => h.includes('MOBILE') || h.includes('PHONE'));
  const dobIdx = headers.findIndex((h) => h.includes('DATE OF BIRTH') || h.includes('DOB') || h.includes('BIRTH'));
  const emailIdx = headers.findIndex((h) => h.includes('EMAIL'));
  const addressIdx = headers.findIndex((h) => !h.includes('EMAIL') && (h.includes('DELIVERY ADDRESS') || h.includes('ADDRESS')));
  const address2Idx = headers.findIndex((h) => h.includes('ADDRESS 2') || h.includes('LOCATION 2') || h.includes('SECONDARY'));
  const localityIdx = headers.findIndex((h) => h.includes('AREA') || h.includes('LOCALITY') || h.includes('CITY'));
  const planIdx = headers.findIndex((h) => h.includes('SUBSCRIPTION PLAN') || h.includes('NEW PLAN') || h === 'PLAN' || h.includes('PLAN'));
  const mealsIdx = headers.findIndex((h) => h.includes('WHICH MEALS DO U NEED') || h.includes('WHICH MEALS') || h.includes('MEALS DO U NEED') || h.includes('MEALS NEEDED'));
  const startDateIdx = headers.findIndex(
    (h) => !h.includes('DOB') && !h.includes('BIRTH') && (h.includes('START') || h.includes('WHEN WOULD YOU LIKE TO START') || h.includes('BEGIN'))
  );
  // Payment Status: matches 'PAYMNET STATUS' / 'PAYMENT STATUS' (e.g. 'PAID')
  const paymentStatusIdx = headers.findIndex((h) => h === 'PAYMNET STATUS' || h === 'PAYMENT STATUS' || h.includes('PAYMNET STATUS') || h.includes('PAYMENT STATUS'));
  // Payment Amount: matches exact 'PAYMENT' column, excluding questionnaire headers ('ALREADY', 'METHOD', 'STATUS')
  const paymentAmountIdx = headers.findIndex(
    (h) =>
      !h.includes('ALREADY') &&
      !h.includes('HAVE U') &&
      !h.includes('STATUS') &&
      !h.includes('METHOD') &&
      (h === 'PAYMENT' ||
        h === 'AMOUNT' ||
        h === 'PAID' ||
        h.includes('AMOUNT PAID') ||
        h.includes('PAYMENT AMOUNT') ||
        h.endsWith('PAYMENT'))
  );
  const orderStatusIdx = headers.findIndex((h) => h.includes('ORDER STATUS'));
  const tiffinBoxIdx = headers.findIndex(
    (h) => h.includes('INSULATED') || h.includes('TIFFIN BOX') || h.includes('LUNCH BOX')
  );
  const sNoIdx = headers.findIndex((h) => h.includes('S.NO') || h.includes('SNO') || h === 'ID');
  const subscriberTypeIdx = headers.findIndex(
    (h) => h.includes('NEW SUBSCRIBER OR UPGRADING') || h.includes('SUBSCRIBER TYPE') || h.includes('EXISTING')
  );
  const previousPlanIdx = headers.findIndex(
    (h) => h.includes('PREVIOUSLY REGISTERED') || h.includes('PREVIOUS PLAN')
  );
  const reviewIdx = headers.findIndex((h) => h.includes('REVIEW') || h.includes('TESTIMONIAL') || h.includes('EXPERIENCE') || h.includes('FEEDBACK'));
  const ratingIdx = headers.findIndex((h) => h.includes('RATING') || h.includes('STAR'));
  const photoUrlIdx = headers.findIndex((h) => h.includes('PHOTO') || h.includes('AVATAR') || h.includes('PROFILE PIC') || h.includes('IMAGE'));
  const referralIdx = headers.findIndex((h) => h.includes('HEAR ABOUT') || h.includes('REFERRED') || h.includes('REFERRAL'));

  const customers: CustomerRow[] = [];

  for (let i = 1; i < rows.length; i++) {
    const parts = rows[i];
    if (parts.length === 0 || parts.every((p) => !p)) continue;

    const sNo = sNoIdx >= 0 && parts[sNoIdx] && !isNaN(parseInt(parts[sNoIdx], 10)) ? parseInt(parts[sNoIdx], 10) : i;
    const name = (nameIdx >= 0 ? parts[nameIdx] : parts[1] || '').replace(/^"|"$/g, '').trim().toUpperCase();
    const mobileNo = (mobileIdx >= 0 ? parts[mobileIdx] : parts[2] || '').replace(/\D/g, '').slice(-10);
    const dob = (dobIdx >= 0 ? parts[dobIdx] : parts[3] || '').replace(/^"|"$/g, '').trim();
    const email = (emailIdx >= 0 ? parts[emailIdx] : '').replace(/^"|"$/g, '').trim();
    const locality = (localityIdx >= 0 ? parts[localityIdx] : '').replace(/^"|"$/g, '').trim();

    const rawAddr1 = (addressIdx >= 0 ? parts[addressIdx] : parts[4] || '').replace(/^"|"$/g, '').trim();
    const rawAddr2 = (address2Idx >= 0 ? parts[address2Idx] : '').replace(/^"|"$/g, '').trim();

    const rawAddrs: string[] = [];
    if (rawAddr1) {
      if (/(?:^|\s)\d+\.\s+/.test(rawAddr1)) {
        const splitNumbered = rawAddr1
          .split(/(?:^|\s)\d+\.\s+/)
          .map((s) => s.trim().replace(/^[,.-]\s*/, '').replace(/[,.-]\s*$/, ''))
          .filter(Boolean);
        rawAddrs.push(...splitNumbered);
      } else if (rawAddr1.includes('|') || rawAddr1.includes(';') || rawAddr1.includes('\n') || rawAddr1.includes('//')) {
        rawAddrs.push(...rawAddr1.split(/[|;\n]|\/\//).map((a) => a.trim()).filter(Boolean));
      } else {
        rawAddrs.push(rawAddr1);
      }
    }
    if (rawAddr2) {
      rawAddrs.push(rawAddr2);
    }

    const addresses = Array.from(new Set(rawAddrs.filter(Boolean)));
    const address = addresses[0] || '';

    const plan = planIdx >= 0 && parts[planIdx] ? parts[planIdx].replace(/^"|"$/g, '').trim() : undefined;
    const startDate = startDateIdx >= 0 && parts[startDateIdx] ? parts[startDateIdx].replace(/^"|"$/g, '').trim() : undefined;
    const purchaseDate = timestampIdx >= 0 && parts[timestampIdx] ? parts[timestampIdx].replace(/^"|"$/g, '').trim() : undefined;
    const paymentStatus = paymentStatusIdx >= 0 && parts[paymentStatusIdx] ? parts[paymentStatusIdx].replace(/^"|"$/g, '').trim() : undefined;
    const paymentAmount = paymentAmountIdx >= 0 && parts[paymentAmountIdx] ? parts[paymentAmountIdx].replace(/^"|"$/g, '').trim() : undefined;
    const orderStatus = orderStatusIdx >= 0 && parts[orderStatusIdx] ? parts[orderStatusIdx].replace(/^"|"$/g, '').trim() : undefined;

    const rawTiffinBox =
      tiffinBoxIdx >= 0 && parts[tiffinBoxIdx] ? parts[tiffinBoxIdx].replace(/^"|"$/g, '').trim() : '';
    const tiffinUpper = rawTiffinBox.toUpperCase();
    const declinedTiffinBox =
      !rawTiffinBox ||
      tiffinUpper.includes('ENOUGH OF PLASTIC') ||
      tiffinUpper.includes('NO ') ||
      tiffinUpper === 'NO';
    const hasInsulatedLunchBox =
      !declinedTiffinBox &&
      (tiffinUpper.includes('INSULATED') ||
        tiffinUpper.includes('NEED') ||
        tiffinUpper.includes('699') ||
        tiffinUpper.includes('599'));
    let lunchBoxDeposit: number | undefined = undefined;
    if (hasInsulatedLunchBox) {
      const depMatch = rawTiffinBox.match(/\b(599|699|799|499)\b/);
      lunchBoxDeposit = depMatch ? parseInt(depMatch[1], 10) : 699;
    }

    // Parse requested meals (e.g. "BREAKFAST, LUNCH, DINNER" or "LUNCH")
    const rawMeals = mealsIdx >= 0 && parts[mealsIdx] ? parts[mealsIdx].replace(/^"|"$/g, '').trim() : '';
    const requestedMeals: string[] = [];
    if (rawMeals) {
      const upper = rawMeals.toUpperCase();
      if (upper.includes('BREAKFAST')) requestedMeals.push('Breakfast');
      if (upper.includes('LUNCH')) requestedMeals.push('Lunch');
      if (upper.includes('DINNER')) requestedMeals.push('Dinner');
    }

    const rawSubType = subscriberTypeIdx >= 0 && parts[subscriberTypeIdx] ? parts[subscriberTypeIdx].replace(/^"|"$/g, '').trim() : '';
    const rawPrevPlan = previousPlanIdx >= 0 && parts[previousPlanIdx] ? parts[previousPlanIdx].replace(/^"|"$/g, '').trim() : '';
    const previousPlan = rawPrevPlan ? normalizePlanLabel(rawPrevPlan) : undefined;

    const subscriberType =
      rawSubType || previousPlan
        ? classifyPlanTransition(plan, previousPlan, rawSubType)
        : undefined;

    const review = reviewIdx >= 0 && parts[reviewIdx] ? parts[reviewIdx].replace(/^"|"$/g, '').trim() : undefined;
    const rawRating = ratingIdx >= 0 && parts[ratingIdx] ? parseFloat(parts[ratingIdx].replace(/[^\d.]/g, '')) : NaN;
    const rating = !Number.isNaN(rawRating) && rawRating >= 1 && rawRating <= 5 ? Math.round(rawRating) : undefined;
    const photoUrl = photoUrlIdx >= 0 && parts[photoUrlIdx] ? parts[photoUrlIdx].replace(/^"|"$/g, '').trim() : undefined;

    const rawReferral = referralIdx >= 0 && parts[referralIdx] ? parts[referralIdx].replace(/^"|"$/g, '').trim() : '';
    const refUpper = rawReferral.toUpperCase();
    const referralSource = !rawReferral
      ? 'Direct / Walk-in'
      : refUpper.includes('FRIEND') || refUpper.includes('REFER') || refUpper.includes('FAMILY') || refUpper.includes('WORD')
      ? 'Referred by Friends'
      : refUpper.includes('INSTA') || refUpper.includes('IG')
      ? 'Instagram'
      : refUpper.includes('WHATSAPP') || refUpper.includes('WA')
      ? 'WhatsApp'
      : refUpper.includes('GOOGLE') || refUpper.includes('SEARCH') || refUpper.includes('WEB')
      ? 'Google / Search'
      : 'Other';

    if (name || mobileNo) {
      customers.push({
        sNo,
        name,
        mobileNo,
        dob,
        address,
        addresses: addresses.length > 0 ? addresses : address ? [address] : [],
        plan: plan || undefined,
        startDate: startDate || undefined,
        purchaseDate: purchaseDate || undefined,
        email: email || undefined,
        locality: locality || undefined,
        paymentStatus: paymentStatus || undefined,
        paymentAmount: paymentAmount || undefined,
        orderStatus: orderStatus || undefined,
        requestedMeals: requestedMeals.length > 0 ? requestedMeals : undefined,
        hasInsulatedLunchBox: hasInsulatedLunchBox || undefined,
        lunchBoxDeposit,
        subscriberType,
        previousPlan,
        review: review || undefined,
        rating,
        photoUrl: photoUrl || undefined,
        referralSource,
        rawReferral: rawReferral || undefined,
      });
    }
  }

  return customers;
}

export function parseCsvContent(fileContent: string): CustomerRow[] {
  const raw = parseRawSubmissions(fileContent);
  return attachSubscriptionHistories(raw);
}

export async function applyRegistrationOverridesOverlay(
  rows: CustomerRow[],
  regRecords: Record<string, RegistrationStatusOverride>
): Promise<CustomerRow[]> {
  const entries = Object.values(regRecords || {});
  if (entries.length === 0) return rows;

  const mapPaymentToCsvStatus = (pState: RegistrationStatusOverride['paymentState']): string => {
    if (pState === 'payment_verified') return 'PAID';
    if (pState === 'payment_failed') return 'FAILED';
    if (pState === 'payment_verification_pending') return 'VERIFICATION PENDING';
    if (pState === 'payment_received') return 'PAYMENT RECEIVED';
    return 'PENDING';
  };

  const mapSubToCsvStatus = (sState: RegistrationStatusOverride['subscriptionState']): string => {
    if (sState === 'active') return 'On Going';
    if (sState === 'cancelled') return 'Subscription Cancelled';
    if (sState === 'expired') return 'Closed plan';
    if (sState === 'rejected') return 'Rejected';
    return 'Inactive';
  };

  const updated = [...rows];
  const matchedOverrideIds = new Set<string>();

  // Identify customers who already have an active PAID + On Going row in the Google Sheet
  // so stale pending/inactive checkout overrides never downgrade their sheet rows or closed history.
  const activePaidSheetKeys = new Set<string>();
  for (const r of updated) {
    const cleanMob = (r.mobileNo || '').replace(/\D/g, '').slice(-10);
    const sheetPay = derivePaymentStateFromRaw(r.paymentStatus, r.paymentAmount, r.orderStatus);
    const sheetOrderLow = (r.orderStatus || '').trim().toLowerCase();
    if (
      cleanMob &&
      sheetPay === 'payment_verified' &&
      (sheetOrderLow.includes('on going') || sheetOrderLow.includes('ongoing') || sheetOrderLow.includes('active'))
    ) {
      activePaidSheetKeys.add(makeCustomerKey(r.name, cleanMob));
    }
  }

  // Pick only ONE target row per override (prefer latest non-closed row, else latest matching row)
  // so historical closed rows from prior cycles remain untouched when Admin edits or upgrades the current cycle.
  const targetIdxByOverrideId = new Map<string, number>();
  for (const ov of entries) {
    let bestIdx = -1;
    let fallbackIdx = -1;
    for (let i = 0; i < updated.length; i++) {
      const r = updated[i];
      const cleanMob = (r.mobileNo || '').replace(/\D/g, '').slice(-10);
      if (ov.customerMobile !== cleanMob) continue;
      if (ov.customerName && !areCustomerNamesMatching(ov.customerName, r.name)) continue;
      fallbackIdx = i;
      const ordLow = (r.orderStatus || '').trim().toLowerCase();
      const isClosedHistorical =
        ordLow.includes('closed') ||
        ordLow.includes('completed') ||
        ordLow.includes('expired') ||
        ordLow.includes('transfer');
      if (!isClosedHistorical) {
        bestIdx = i;
      }
    }
    const chosen = bestIdx >= 0 ? bestIdx : fallbackIdx;
    if (chosen >= 0) {
      targetIdxByOverrideId.set(ov.id, chosen);
    }
  }

  for (let i = 0; i < updated.length; i++) {
    const r = updated[i];
    const cleanMob = (r.mobileNo || '').replace(/\D/g, '').slice(-10);
    const match = entries.find(
      (ov) =>
        targetIdxByOverrideId.get(ov.id) === i &&
        ov.customerMobile === cleanMob &&
        (!ov.customerName || areCustomerNamesMatching(ov.customerName, r.name))
    );
    if (match) {
      const sheetPayState = derivePaymentStateFromRaw(r.paymentStatus, r.paymentAmount, r.orderStatus);
      const sheetOrderLow = (r.orderStatus || '').trim().toLowerCase();
      const sheetIsAlreadyVerifiedOrClosed =
        sheetPayState === 'payment_verified' &&
        (sheetOrderLow.includes('on going') ||
          sheetOrderLow.includes('ongoing') ||
          sheetOrderLow.includes('active') ||
          sheetOrderLow.includes('closed'));
      const custAlreadyActivePaidInSheet =
        activePaidSheetKeys.has(makeCustomerKey(r.name, cleanMob)) ||
        Array.from(activePaidSheetKeys).some(
          (k) => k.endsWith(`_${cleanMob}`) && areCustomerNamesMatching(k.split('_')[0], r.name)
        );
      const overrideIsStalePending =
        match.source !== 'admin' &&
        match.paymentState !== 'payment_verified' &&
        match.subscriptionState !== 'rejected' &&
        match.subscriptionState !== 'cancelled';

      if ((sheetIsAlreadyVerifiedOrClosed || custAlreadyActivePaidInSheet) && overrideIsStalePending) {
        matchedOverrideIds.add(match.id);
        continue;
      }

      matchedOverrideIds.add(match.id);
      const ovAddresses = Array.from(
        new Set([match.address || r.address || '', match.secondaryAddress || ''].filter(Boolean))
      );
      updated[i] = {
        ...r,
        name: match.source === 'admin' && match.customerName ? match.customerName : r.name,
        plan: match.planName || r.plan,
        dob: match.dob || r.dob,
        email: match.email || r.email,
        locality: match.locality || r.locality,
        address: ovAddresses[0] || r.address,
        addresses: ovAddresses.length > 0 ? ovAddresses : r.addresses,
        sameLocationForAllMeals: match.sameLocationForAllMeals ?? r.sameLocationForAllMeals,
        mealDeliveryLocations: match.mealDeliveryLocations ?? r.mealDeliveryLocations,
        subscriberType: match.subscriberType || r.subscriberType,
        previousPlan: match.previousPlan || r.previousPlan,
        paymentStatus: mapPaymentToCsvStatus(match.paymentState),
        orderStatus: mapSubToCsvStatus(match.subscriptionState),
        paymentAmount: match.paymentAmount || r.paymentAmount,
        startDate: match.startDate || r.startDate,
        requestedMeals: match.requestedMeals || r.requestedMeals,
        hasInsulatedLunchBox: match.hasInsulatedLunchBox ?? r.hasInsulatedLunchBox,
        lunchBoxDeposit: match.lunchBoxDeposit ?? r.lunchBoxDeposit,
        rawReferral: match.howHeard || r.rawReferral,
      };
    }
  }

  for (const ov of entries) {
    if (matchedOverrideIds.has(ov.id)) continue;
    const ovAddrs = Array.from(
      new Set([ov.address || '', ov.secondaryAddress || ''].filter(Boolean))
    );
    updated.push({
      sNo: updated.length + 1,
      name: ov.customerName,
      mobileNo: ov.customerMobile,
      dob: ov.dob || '',
      email: ov.email,
      address: ovAddrs[0] || '',
      addresses: ovAddrs,
      sameLocationForAllMeals: ov.sameLocationForAllMeals,
      mealDeliveryLocations: ov.mealDeliveryLocations,
      locality: ov.locality,
      plan: ov.planName,
      startDate: ov.startDate,
      purchaseDate: ov.purchaseDate,
      paymentStatus: mapPaymentToCsvStatus(ov.paymentState),
      paymentAmount: ov.paymentAmount,
      orderStatus: mapSubToCsvStatus(ov.subscriptionState),
      requestedMeals: ov.requestedMeals,
      hasInsulatedLunchBox: ov.hasInsulatedLunchBox,
      lunchBoxDeposit: ov.lunchBoxDeposit,
      subscriberType: ov.subscriberType,
      previousPlan: ov.previousPlan,
      rawReferral: ov.howHeard,
    });
  }

  return updated;
}

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyCustomersCache:
    | { data: { source: string; customers: CustomerRow[]; allSubmissions: CustomerRow[] }; fetchedAt: number }
    | undefined;
  // eslint-disable-next-line no-var
  var __stuvvyCustomersInFlight:
    | Promise<{ source: string; customers: CustomerRow[]; allSubmissions: CustomerRow[] }>
    | undefined;
}

const DEFAULT_CUSTOMERS_CACHE_MS = 5000;

export function invalidateCustomersCache(): void {
  globalThis.__stuvvyCustomersCache = undefined;
}

export async function fetchCustomersFromSource(options?: {
  maxAgeMs?: number;
  forceFresh?: boolean;
}): Promise<{
  source: string;
  customers: CustomerRow[];
  allSubmissions: CustomerRow[];
}> {
  const maxAgeMs = options?.forceFresh
    ? 0
    : typeof options?.maxAgeMs === 'number'
    ? options.maxAgeMs
    : DEFAULT_CUSTOMERS_CACHE_MS;

  if (
    maxAgeMs > 0 &&
    globalThis.__stuvvyCustomersCache &&
    Date.now() - globalThis.__stuvvyCustomersCache.fetchedAt < maxAgeMs
  ) {
    return globalThis.__stuvvyCustomersCache.data;
  }

  if (!options?.forceFresh && globalThis.__stuvvyCustomersInFlight) {
    return globalThis.__stuvvyCustomersInFlight;
  }

  const runFetch = async (): Promise<{
    source: string;
    customers: CustomerRow[];
    allSubmissions: CustomerRow[];
  }> => {
    try {
      const sheetRes = await fetch(GOOGLE_SHEET_CSV_URL, {
        cache: 'no-store',
        headers: {
          Accept: 'text/csv, text/plain, */*',
        },
      });

      if (sheetRes.ok) {
        const csvText = await sheetRes.text();
        let allSubmissions = parseRawSubmissions(csvText);
        try {
          const [
            { getSavedTransfersStore },
            { applySubscriptionTransfers },
            { getRegistrationStatusStore },
          ] = await Promise.all([
            import('@/lib/transferStorage'),
            import('@/utils/transferUtils'),
            import('@/lib/registrationStatusStorage'),
          ]);
          const [tStore, regStore] = await Promise.all([
            getSavedTransfersStore(),
            getRegistrationStatusStore(),
          ]);
          if (Object.keys(regStore.records || {}).length > 0) {
            allSubmissions = await applyRegistrationOverridesOverlay(allSubmissions, regStore.records);
          }
          if (tStore.transfers.length > 0) {
            allSubmissions = applySubscriptionTransfers(allSubmissions, tStore.transfers);
          }
        } catch {
          // non-fatal overlay fallback
        }
        const customers = attachSubscriptionHistories(allSubmissions);
        if (customers.length > 0) {
          const result = { source: 'google-sheets-live', customers, allSubmissions };
          globalThis.__stuvvyCustomersCache = { data: result, fetchedAt: Date.now() };
          return result;
        }
      }
    } catch (sheetErr) {
      console.warn('Could not fetch live Google Sheet, falling back to local CSV:', sheetErr);
    }

    try {
      const fs = await import('fs');
      const path = await import('path');
      const rootPath = path.join(process.cwd(), 'customers.csv');
      const publicPath = path.join(process.cwd(), 'public', 'customers.csv');

      let csvPath = '';
      if (fs.existsSync(rootPath) && fs.existsSync(publicPath)) {
        const rootMtime = fs.statSync(rootPath).mtimeMs;
        const pubMtime = fs.statSync(publicPath).mtimeMs;
        csvPath = pubMtime > rootMtime ? publicPath : rootPath;
      } else if (fs.existsSync(rootPath)) {
        csvPath = rootPath;
      } else if (fs.existsSync(publicPath)) {
        csvPath = publicPath;
      }

      if (csvPath && fs.existsSync(/*turbopackIgnore: true*/ csvPath)) {
        const fileContent = fs.readFileSync(/*turbopackIgnore: true*/ csvPath, 'utf8');
        let allSubmissions = parseRawSubmissions(fileContent);
        try {
          const [
            { getSavedTransfersStore },
            { applySubscriptionTransfers },
            { getRegistrationStatusStore },
          ] = await Promise.all([
            import('@/lib/transferStorage'),
            import('@/utils/transferUtils'),
            import('@/lib/registrationStatusStorage'),
          ]);
          const [tStore, regStore] = await Promise.all([
            getSavedTransfersStore(),
            getRegistrationStatusStore(),
          ]);
          if (Object.keys(regStore.records || {}).length > 0) {
            allSubmissions = await applyRegistrationOverridesOverlay(allSubmissions, regStore.records);
          }
          if (tStore.transfers.length > 0) {
            allSubmissions = applySubscriptionTransfers(allSubmissions, tStore.transfers);
          }
        } catch {
          // non-fatal overlay fallback
        }
        const customers = attachSubscriptionHistories(allSubmissions);
        const result = { source: 'local-customers.csv', customers, allSubmissions };
        globalThis.__stuvvyCustomersCache = { data: result, fetchedAt: Date.now() };
        return result;
      }
    } catch (error) {
      console.error('Error reading local customers.csv:', error);
    }

    return { source: 'empty', customers: [], allSubmissions: [] };
  };

  if (options?.forceFresh) {
    return runFetch();
  }

  const inFlight = runFetch().finally(() => {
    globalThis.__stuvvyCustomersInFlight = undefined;
  });
  globalThis.__stuvvyCustomersInFlight = inFlight;
  return inFlight;
}

