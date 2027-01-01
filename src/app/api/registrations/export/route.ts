import { NextRequest, NextResponse } from 'next/server';
import {
  getRegistrationStatusStore,
  buildRegistrationsCsvExport,
} from '@/lib/registrationStatusStorage';
import { getCurrentIstDateTimeStrings } from '@/lib/adminNotificationStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function isAdminAuthorized(request: NextRequest): boolean {
  const pin = request.headers.get('x-admin-pin') || '';
  return pin.trim() === '8825';
}

export async function GET(request: NextRequest) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get('scope') === 'all' ? 'all' : 'paid';
    const store = await getRegistrationStatusStore(true);
    const csv = buildRegistrationsCsvExport(store.records || {}, scope);
    const todayIst = getCurrentIstDateTimeStrings().dateIst;
    const filename =
      scope === 'paid'
        ? `stuvvy-paid-payments-${todayIst}.csv`
        : `stuvvy-all-registrations-${todayIst}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to export CSV' },
      { status: 500 }
    );
  }
}
