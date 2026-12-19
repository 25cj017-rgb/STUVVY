import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest, normalizeIndianMobile } from '@/lib/authSession';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import {
  getOrCreateVapidKeys,
  removeCustomerPushSubscription,
  saveCustomerPushSubscription,
} from '@/lib/notificationStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const keys = await getOrCreateVapidKeys();
  return NextResponse.json(
    {
      success: true,
      publicKey: keys.publicKey,
    },
    {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const session = getSessionFromRequest(request);
    const mobile = normalizeIndianMobile(body?.mobile || session?.mobile || '');
    const name = (body?.name || session?.fullName || '').trim();
    const subscription = body?.subscription;

    if (!mobile || !subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      return NextResponse.json(
        { success: false, error: 'Valid mobile number and push subscription payload are required.' },
        { status: 400 }
      );
    }

    if (!session) {
      const { customers } = await fetchCustomersFromSource();
      const matched = customers.find((c) => {
        if (normalizeIndianMobile(c.mobileNo) !== mobile) return false;
        if (name) return areCustomerNamesMatching(c.name, name);
        return true;
      });
      if (!matched) {
        return NextResponse.json({ success: false, error: 'Unauthorized subscriber' }, { status: 401 });
      }
    }

    const saved = await saveCustomerPushSubscription({
      customerMobile: mobile,
      customerName: name || undefined,
      subscription,
      userAgent: request.headers.get('user-agent') || undefined,
    });

    return NextResponse.json({
      success: true,
      subscriptionId: saved.id,
      message: 'Free push delivery notifications enabled!',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to subscribe to push alerts' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    if (body?.endpoint) {
      await removeCustomerPushSubscription(String(body.endpoint));
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: true });
  }
}
