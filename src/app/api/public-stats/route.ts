import { NextResponse } from 'next/server';
import { attachSubscriptionHistories, fetchCustomersFromSource } from '@/lib/customerSheets';
import { getDeletedCustomersStore, isCustomerDeleted } from '@/lib/deletedCustomersStorage';
import { getSavedPauseStore } from '@/lib/pauseStorage';
import { getMergedCancellationStore } from '@/lib/cancellationStorage';
import { getSavedLogs } from '@/lib/deliveryStorage';
import { getKitchenPosStore } from '@/lib/kitchenPosStorage';
import { computePublicMilestones, isPaidPublicRow } from '@/utils/publicStats';

export const dynamic = 'force-dynamic';
export const revalidate = 60;

export async function GET() {
  try {
    const [{ customers, allSubmissions }, deletedStore, pauseStore, cancelStore, deliveryLogs, posStore] =
      await Promise.all([
        fetchCustomersFromSource(),
        getDeletedCustomersStore(),
        getSavedPauseStore().catch(() => ({ customers: {}, events: [] })),
        getMergedCancellationStore().catch(() => ({ records: {} })),
        getSavedLogs().catch(() => []),
        getKitchenPosStore().catch(() => ({ orders: [] })),
      ]);

    const visibleSubmissions = (allSubmissions || customers).filter(
      (c) =>
        !isCustomerDeleted(deletedStore.deleted, c.name, c.mobileNo) &&
        isPaidPublicRow(c)
    );
    const visibleCustomers = attachSubscriptionHistories(visibleSubmissions);

    const stats = computePublicMilestones({
      customers: visibleCustomers,
      allSubmissions: visibleSubmissions,
      pauseByMobile: pauseStore.customers,
      cancellations: Object.values(cancelStore.records || {}),
      deliveryLogs,
      posOrders: posStore.orders,
    });

    return NextResponse.json(
      {
        success: true,
        stats,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to compute public stats' },
      { status: 500 }
    );
  }
}
