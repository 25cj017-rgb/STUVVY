import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  getSessionFromRequest,
  normalizeIndianMobile,
} from '@/lib/authSession';
import { markCustomerDeleted } from '@/lib/deletedCustomersStorage';
import { removeRegistrationOverrideForCustomer } from '@/lib/registrationStatusStorage';
import { invalidateCustomersCache } from '@/lib/customerSheets';
import { dispatchAdminNotification } from '@/lib/adminNotificationStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * POST /api/customer/delete-profile
 * Allows a logged-in customer to delete their own Stuvvy profile and automatically
 * removes them from Admin Subscriber Plans & Pending Registration queues.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const session = getSessionFromRequest(request);
    const mobile = normalizeIndianMobile(session?.mobile || body?.mobile || '');
    const name = String(session?.fullName || body?.name || '').trim();
    const reason = String(body?.reason || 'Customer deleted profile from My Account').trim();

    if (!mobile || mobile.length < 10) {
      return NextResponse.json(
        { success: false, error: 'Valid 10-digit customer mobile is required to delete profile.' },
        { status: 400 }
      );
    }

    if (session && normalizeIndianMobile(session.mobile) !== mobile) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: You can only delete your own profile.' },
        { status: 403 }
      );
    }

    const [deletedRec] = await Promise.all([
      markCustomerDeleted({
        name: name || mobile,
        mobile,
        deletedBy: 'Customer Self-Delete',
        reason,
      }),
      removeRegistrationOverrideForCustomer(name, mobile).catch(() => false),
    ]);

    invalidateCustomersCache();

    await dispatchAdminNotification({
      category: 'subscription',
      priority: 'high',
      createdBy: 'customer',
      title: `Customer Deleted Profile: ${name || mobile}`,
      message: `${name || 'Subscriber'} (+91 ${mobile}) deleted their Stuvvy profile (${reason}). Subscriber was automatically removed from Admin Pending & Customer Plans.`,
      dedupeKey: `cust-del-prof-${mobile}-${Date.now()}`,
      metadata: {
        customerName: name || mobile,
        customerMobile: mobile,
        targetScreen: 'customer-plans',
      },
    }).catch(() => {});

    const response = NextResponse.json({
      success: true,
      message: 'Your profile has been deleted and automatically removed from Admin subscriber records.',
      record: deletedRec,
    });
    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to delete profile' },
      { status: 500 }
    );
  }
}
