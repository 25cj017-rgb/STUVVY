import type { CustomerRow } from '@/lib/customerSheets';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import { isCancelledOrderStatus } from '@/utils/cancellationUtils';

export interface SubscriptionTransferRecord {
  id: string;
  status: 'active' | 'reverted';
  fromCustomerKey: string;
  fromName: string;
  fromMobile: string;
  fromPlan: string;
  fromRequestedMeals?: string[];
  fromAddress?: string;
  fromLocality?: string;
  fromStartDate?: string;
  fromEndDate?: string;
  toCustomerKey: string;
  toName: string;
  toMobile: string;
  toPlan: string;
  toRequestedMeals: string[];
  toAddress: string;
  toLocality?: string;
  toStartDate: string;
  toEndDate?: string;
  effectiveDate: string;
  preserveRemainingDays: boolean;
  preservePauses: boolean;
  keepAssignedExec: boolean;
  reason?: string;
  transferredBy: string;
  createdAt: string;
  updatedAt: string;
}

function normMobile(m?: string): string {
  return (m || '').replace(/\D/g, '').slice(-10);
}

/**
 * Pure helper that overlays active subscription transfers onto parsed submission rows
 * so every downstream module (Customer login, Admin Directory, Kitchen Dispatches,
 * Executive routes, Loyalty) sees the transferred recipient cleanly.
 */
export function applySubscriptionTransfers(
  allSubmissions: CustomerRow[],
  transfers: SubscriptionTransferRecord[]
): CustomerRow[] {
  const activeTransfers = (transfers || [])
    .filter((t) => t && t.status === 'active' && t.toName && normMobile(t.toMobile))
    .slice()
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  if (activeTransfers.length === 0) return allSubmissions;

  const cloned: CustomerRow[] = allSubmissions.map((r) => ({ ...r }));
  let maxSNo = cloned.reduce((max, r) => Math.max(max, Number(r.sNo || 0)), 0);

  for (const t of activeTransfers) {
    const fromMob = normMobile(t.fromMobile);
    const toMob = normMobile(t.toMobile);

    const matchingFromIndices: number[] = [];
    for (let i = 0; i < cloned.length; i++) {
      const r = cloned[i];
      if (normMobile(r.mobileNo) !== fromMob) continue;
      if (t.fromName && !areCustomerNamesMatching(r.name, t.fromName)) continue;
      matchingFromIndices.push(i);
    }

    // Prefer the latest non-closed / non-cancelled row as the transferred source
    let targetIdx = -1;
    for (let k = matchingFromIndices.length - 1; k >= 0; k--) {
      const candidate = cloned[matchingFromIndices[k]];
      const st = (candidate.orderStatus || '').toLowerCase();
      if (!st.includes('closed') && !st.includes('inactive') && !isCancelledOrderStatus(candidate.orderStatus)) {
        targetIdx = matchingFromIndices[k];
        break;
      }
    }
    if (targetIdx < 0 && matchingFromIndices.length > 0) {
      targetIdx = matchingFromIndices[matchingFromIndices.length - 1];
    }

    const sourceRow = targetIdx >= 0 ? cloned[targetIdx] : undefined;
    if (targetIdx >= 0) {
      cloned[targetIdx] = {
        ...cloned[targetIdx],
        orderStatus: 'Closed (Transferred)',
        transferredToName: t.toName,
        transferredToMobile: toMob,
        transferredAt: t.createdAt,
      };
    }

    // Also close any already-existing active row for the SAME recipient (e.g. if the sheet was
    // edited directly alongside an in-app transfer) so Daily Meal Dispatches never shows duplicates.
    let inheritedRecipientPayment = '';
    for (let i = 0; i < cloned.length; i++) {
      if (i === targetIdx) continue;
      const r = cloned[i];
      if (normMobile(r.mobileNo) !== toMob) continue;
      if (!areCustomerNamesMatching(r.name, t.toName)) continue;
      const st = (r.orderStatus || '').toLowerCase();
      if (st.includes('closed') || st.includes('inactive') || isCancelledOrderStatus(r.orderStatus)) continue;
      if (!inheritedRecipientPayment && r.paymentAmount) {
        inheritedRecipientPayment = r.paymentAmount;
      }
      cloned[i] = {
        ...r,
        orderStatus: 'Closed (Transferred)',
        transferredToName: t.toName,
        transferredToMobile: toMob,
        transferredAt: t.createdAt,
      };
    }

    maxSNo += 1;
    const recipientMeals =
      t.toRequestedMeals && t.toRequestedMeals.length > 0
        ? t.toRequestedMeals
        : sourceRow?.requestedMeals && sourceRow.requestedMeals.length > 0
          ? sourceRow.requestedMeals
          : ['Breakfast', 'Lunch', 'Dinner'];

    cloned.push({
      sNo: maxSNo,
      name: t.toName.trim(),
      mobileNo: toMob,
      dob: '',
      address: (t.toAddress || sourceRow?.address || '').trim(),
      addresses: t.toAddress
        ? [t.toAddress.trim()]
        : sourceRow?.addresses,
      plan: t.toPlan || sourceRow?.plan || 'Monthly',
      startDate: t.toStartDate || sourceRow?.startDate || t.effectiveDate,
      purchaseDate: sourceRow?.purchaseDate || t.effectiveDate,
      email: sourceRow?.email,
      locality: (t.toLocality || sourceRow?.locality || '').trim(),
      paymentStatus: sourceRow?.paymentStatus || 'PAID',
      paymentAmount: sourceRow?.paymentAmount || inheritedRecipientPayment || '',
      orderStatus: 'Active (Transferred)',
      requestedMeals: recipientMeals,
      hasInsulatedLunchBox: sourceRow?.hasInsulatedLunchBox,
      lunchBoxDeposit: sourceRow?.lunchBoxDeposit,
      subscriberType: 'New',
      previousPlan: t.fromPlan,
      transferredFromName: t.fromName,
      transferredFromMobile: fromMob,
      transferredAt: t.createdAt,
    });
  }

  return cloned;
}
