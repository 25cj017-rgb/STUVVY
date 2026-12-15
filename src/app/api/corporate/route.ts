import { NextRequest, NextResponse } from 'next/server';
import { getCorporateStore, saveCorporateStore, CorporateGroupRecord } from '@/lib/corporatePortalStorage';
import { getSessionFromRequest, ADMIN_PASSCODE, CORPORATE_MANAGER_PASSCODE } from '@/lib/authSession';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function isAuthorizedCorporateAdmin(req: NextRequest): boolean {
  const session = getSessionFromRequest(req);
  if (session && (session.role === 'admin' || session.role === 'corporate_manager')) return true;
  const code = (req.nextUrl.searchParams.get('adminCode') || '').trim();
  return code === ADMIN_PASSCODE || code === CORPORATE_MANAGER_PASSCODE;
}

export async function GET(req: NextRequest) {
  if (!isAuthorizedCorporateAdmin(req)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
  }
  const store = await getCorporateStore();
  return NextResponse.json({ success: true, groups: store.groups, updatedAt: store.updatedAt });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);
    const code = String(body?.adminCode || '').trim();
    const authorized =
      (session && (session.role === 'admin' || session.role === 'corporate_manager')) ||
      code === ADMIN_PASSCODE ||
      code === CORPORATE_MANAGER_PASSCODE;

    if (!authorized) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
    }

    const store = await getCorporateStore();
    const { action } = body || {};

    if (action === 'add_group') {
      const companyName = String(body.companyName || '').trim();
      const contactName = String(body.contactName || '').trim();
      const contactPhone = String(body.contactPhone || '').trim();
      const contactEmail = String(body.contactEmail || '').trim();
      const pricePerEmployee = Number(body.pricePerEmployee || 2299);
      const seatCount = Math.max(1, Number(body.seatCount || 5));

      if (!companyName || !contactName) {
        return NextResponse.json(
          { success: false, error: 'Company name and contact name are required' },
          { status: 400 }
        );
      }

      const newGroup: CorporateGroupRecord = {
        id: `CORP-${Date.now().toString().slice(-5)}`,
        companyName,
        gstin: String(body.gstin || 'On Request').trim(),
        contactName,
        contactPhone: contactPhone || '+91 8438714796',
        contactEmail: contactEmail || 'stuvvy.in@gmail.com',
        locality: String(body.locality || 'Coimbatore'),
        planTier: String(body.planTier || 'Corporate Bulk Monthly'),
        pricePerEmployee,
        billingCycleStartDisplay: String(body.billingCycleStartDisplay || '01 Dec 2026'),
        billingCycleEndDisplay: String(body.billingCycleEndDisplay || '30 Dec 2026'),
        status: 'active',
        createdAt: new Date().toISOString(),
        employees: Array.from({ length: Math.min(seatCount, 15) }, (_, idx) => ({
          id: `EMP-${Date.now().toString().slice(-4)}-${idx + 1}`,
          name: `${companyName.split(' ')[0]} Seat #${idx + 1}`,
          mobile: contactPhone.replace(/\D/g, '').slice(-10) || '8438714796',
          mealPlan: 'Corporate Monthly',
          activeDaysThisMonth: 30,
          pausedDaysThisMonth: 0,
          status: 'active' as const,
        })),
      };

      store.groups.unshift(newGroup);
      await saveCorporateStore(store);
      return NextResponse.json({ success: true, group: newGroup, groups: store.groups });
    }

    if (action === 'add_employee') {
      const groupId = String(body.groupId || '');
      const empName = String(body.name || '').trim();
      const empMobile = String(body.mobile || '').replace(/\D/g, '').slice(-10);
      const group = store.groups.find((g) => g.id === groupId);
      if (!group || !empName) {
        return NextResponse.json({ success: false, error: 'Valid group and employee name required' }, { status: 400 });
      }
      group.employees.push({
        id: `EMP-${Date.now().toString().slice(-5)}`,
        name: empName,
        mobile: empMobile || '9000000000',
        mealPlan: String(body.mealPlan || group.planTier),
        activeDaysThisMonth: 30,
        pausedDaysThisMonth: 0,
        status: 'active',
      });
      await saveCorporateStore(store);
      return NextResponse.json({ success: true, group, groups: store.groups });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Corporate request failed' }, { status: 500 });
  }
}
