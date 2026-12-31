import { NextResponse, after } from 'next/server';
import { fetchCustomersFromSource, invalidateCustomersCache } from '@/lib/customerSheets';
import { syncPaidSheetReceiptsIfNeeded } from '@/lib/autoSheetReceiptSync';
import { DEMO_CUSTOMERS_DATABASE } from '@/data/customerAuth';
import {
  getDeletedCustomersStore,
  getDeletedCustomerRecord,
  markCustomerDeleted,
  restoreDeletedCustomer,
  isCustomerDeleted,
} from '@/lib/deletedCustomersStorage';
import { getRegistrationStatusStore } from '@/lib/registrationStatusStorage';
import { areCustomerNamesMatching } from '@/utils/customerMatching';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function isAdminAuthorized(request: Request): boolean {
  const pin = request.headers.get('x-admin-pin') || '';
  return pin.trim() === '8825';
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const includeDeleted = url.searchParams.get('includeDeleted') === 'true' && isAdminAuthorized(request);
    const forceFresh = url.searchParams.get('fresh') === '1' || isAdminAuthorized(request);

    const [{ source, customers, allSubmissions }, deletedStore, regStore] = await Promise.all([
      fetchCustomersFromSource({ forceFresh }),
      getDeletedCustomersStore(),
      getRegistrationStatusStore(),
    ]);

    const isActivelyDeleted = (name?: string, mobileNo?: string): boolean => {
      const delRec = getDeletedCustomerRecord(deletedStore.deleted, name, mobileNo);
      if (!delRec) return false;
      const cleanMob = String(mobileNo || '').replace(/\D/g, '').slice(-10);
      const override = Object.values(regStore.records || {}).find(
        (r) => r.customerMobile === cleanMob && (!name || areCustomerNamesMatching(r.customerName, name))
      );
      if (override) {
        const overTs = Date.parse(override.updatedAt || override.createdAt || '') || 0;
        const delTs = Date.parse(delRec.deletedAt || '') || 0;
        if (overTs > delTs) return false;
      }
      return true;
    };

    const activeCustomers = customers.filter((c) => !isActivelyDeleted(c.name, c.mobileNo));
    const activeSubmissions = (allSubmissions || customers).filter(
      (c) => !isActivelyDeleted(c.name, c.mobileNo)
    );
    const deletedList = includeDeleted ? Object.values(deletedStore.deleted || {}) : undefined;

    if (customers.length > 0) {
      after(async () => {
        await syncPaidSheetReceiptsIfNeeded().catch(() => 0);
      });
      return NextResponse.json(
        {
          success: true,
          source,
          total: activeCustomers.length,
          customers: activeCustomers,
          allSubmissions: activeSubmissions,
          ...(includeDeleted ? { deletedList } : {}),
        },
        {
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
            Expires: '0',
          },
        }
      );
    }

    const activeDemo = DEMO_CUSTOMERS_DATABASE.filter(
      (c) => !isCustomerDeleted(deletedStore.deleted, c.name, c.mobileNo)
    );

    return NextResponse.json({
      success: true,
      source: 'demo-fallback',
      customers: activeDemo,
      allSubmissions: activeDemo,
    });
  } catch (error: any) {
    console.error('Error loading customers:', error);
    return NextResponse.json({
      success: false,
      error: error.message,
      customers: DEMO_CUSTOMERS_DATABASE,
      allSubmissions: DEMO_CUSTOMERS_DATABASE,
    });
  }
}

export async function DELETE(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Valid Admin PIN required' },
      { status: 401 }
    );
  }
  try {
    const body = await request.json();
    const name = String(body?.name || '').trim();
    const mobile = String(body?.mobile || '').trim();
    const reason = String(body?.reason || 'Deleted by Admin').trim();

    if (!name && !mobile) {
      return NextResponse.json(
        { success: false, error: 'Customer name or mobile is required' },
        { status: 400 }
      );
    }

    const record = await markCustomerDeleted({
      name,
      mobile,
      deletedBy: 'Admin',
      reason,
    });
    invalidateCustomersCache();

    return NextResponse.json({
      success: true,
      message: `Deleted subscriber ${name || mobile}`,
      record,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to delete subscriber' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Valid Admin PIN required' },
      { status: 401 }
    );
  }
  try {
    const body = await request.json();
    const name = String(body?.name || '').trim();
    const mobile = String(body?.mobile || '').trim();
    const customerKey = String(body?.customerKey || '').trim();

    if (!name && !mobile && !customerKey) {
      return NextResponse.json(
        { success: false, error: 'Customer name, mobile, or key is required' },
        { status: 400 }
      );
    }

    const res = await restoreDeletedCustomer({ name, mobile, customerKey });
    invalidateCustomersCache();
    return NextResponse.json({
      success: true,
      restoredCount: res.restoredCount,
      deletedList: Object.values(res.store.deleted || {}),
      message:
        res.restoredCount > 0
          ? `Restored subscriber ${name || mobile} back to registry.`
          : 'No matching deleted subscriber record found.',
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to restore subscriber' },
      { status: 500 }
    );
  }
}
