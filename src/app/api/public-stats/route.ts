import { NextResponse } from 'next/server';
import { attachSubscriptionHistories, fetchCustomersFromSource } from '@/lib/customerSheets';
import { getDeletedCustomersStore, isCustomerDeleted } from '@/lib/deletedCustomersStorage';
import { computePublicMilestones } from '@/utils/publicStats';

export const dynamic = 'force-dynamic';
export const revalidate = 60;

export async function GET() {
  try {
    const [{ customers, allSubmissions }, deletedStore] = await Promise.all([
      fetchCustomersFromSource(),
      getDeletedCustomersStore(),
    ]);

    const visibleSubmissions = (allSubmissions || customers).filter(
      (c) => !isCustomerDeleted(deletedStore.deleted, c.name, c.mobileNo) && !c.transferredFromName
    );
    const visibleCustomers = attachSubscriptionHistories(visibleSubmissions);

    const stats = computePublicMilestones({
      customers: visibleCustomers,
      allSubmissions: visibleSubmissions,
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
