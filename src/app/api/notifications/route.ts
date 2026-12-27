import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest, normalizeIndianMobile } from '@/lib/authSession';
import { fetchCustomersFromSource } from '@/lib/customerSheets';
import { getRegistrationStatusStore, findRegistrationOverrideForCustomer } from '@/lib/registrationStatusStorage';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import {
  dispatchCustomerNotification,
  getNotificationsForCustomer,
  getNotificationStore,
  getOrCreateVapidKeys,
  markCustomerNotificationsRead,
  NotificationCategory,
} from '@/lib/notificationStorage';
import { runPlanExpiryNotificationsCheck } from '@/lib/expiryReminderService';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function resolveCustomerAuth(request: NextRequest, mobileInput?: string, nameInput?: string) {
  const session = getSessionFromRequest(request);
  const mobile = normalizeIndianMobile(mobileInput || session?.mobile || '');
  const name = (nameInput || session?.fullName || '').trim();

  if (!mobile) return null;

  if (session && normalizeIndianMobile(session.mobile) === mobile) {
    return { mobile, name: name || session.fullName };
  }

  const { customers } = await fetchCustomersFromSource();
  const matched = customers.find((c) => {
    if (normalizeIndianMobile(c.mobileNo) !== mobile) return false;
    if (name) return areCustomerNamesMatching(c.name, name);
    return true;
  });

  if (matched) {
    return { mobile, name: matched.name || name };
  }

  // Fallback to checkout / registration overrides so brand-new web subscribers receive notifications before Sheet sync
  const regStore = await getRegistrationStatusStore().catch(() => null);
  const matchedOverride = regStore
    ? findRegistrationOverrideForCustomer(regStore.records, name, mobile)
    : null;
  if (matchedOverride) {
    return { mobile, name: matchedOverride.customerName || name };
  }

  return null;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const adminPin = (request.headers.get('x-admin-pin') || '').trim();

  // Admin overview mode
  if (adminPin === '8825' && searchParams.get('admin') === 'true') {
    const store = await getNotificationStore();
    return NextResponse.json({
      success: true,
      notifications: store.notifications.slice(0, 60),
      pushSubscribersCount: store.subscriptions.length,
    });
  }

  const auth = await resolveCustomerAuth(
    request,
    searchParams.get('mobile') || undefined,
    searchParams.get('name') || undefined
  );
  if (!auth) {
    return NextResponse.json({ success: false, error: 'Unauthorized notification lookup' }, { status: 401 });
  }

  // Non-blocking throttled daily/2-day-before plan expiry check so active customers always see timely reminders
  await runPlanExpiryNotificationsCheck({ throttleMinutes: 120 }).catch(() => {});

  const [{ notifications, unreadCount }, vapid] = await Promise.all([
    getNotificationsForCustomer(auth.mobile, auth.name),
    getOrCreateVapidKeys(),
  ]);

  return NextResponse.json(
    {
      success: true,
      notifications,
      unreadCount,
      vapidPublicKey: vapid.publicKey,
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
    const body = await request.json().catch(() => ({}));
    const adminPin = (request.headers.get('x-admin-pin') || body.adminPin || '').trim();

    // Admin Broadcast / Targeted Customer Notification
    if (body.action === 'admin_send') {
      if (adminPin !== '8825') {
        return NextResponse.json({ success: false, error: 'Unauthorized admin request' }, { status: 401 });
      }

      const targetMobile =
        String(body.targetMobile || 'ALL').trim().toUpperCase() === 'ALL'
          ? 'ALL'
          : normalizeIndianMobile(body.targetMobile);
      const title = String(body.title || '').trim();
      const message = String(body.message || '').trim();

      if (!targetMobile || !title || !message) {
        return NextResponse.json(
          { success: false, error: 'Target customer (or ALL), title, and message are required' },
          { status: 400 }
        );
      }

      const item = await dispatchCustomerNotification({
        customerMobile: targetMobile,
        customerName: body.targetName ? String(body.targetName).trim() : undefined,
        category: (body.category as NotificationCategory) || 'announcement',
        title,
        message,
        actionUrl: body.actionUrl || '/#delivery-logs',
        createdBy: 'admin',
      });

      return NextResponse.json({
        success: true,
        notification: item,
        message: targetMobile === 'ALL' ? 'Broadcast sent to all subscribers!' : 'Notification sent to customer!',
      });
    }

    // Customer marking notifications read
    if (body.action === 'mark_read') {
      const auth = await resolveCustomerAuth(request, body.mobile, body.name);
      if (!auth) {
        return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
      }

      await markCustomerNotificationsRead(
        auth.mobile,
        Array.isArray(body.notificationIds) ? body.notificationIds : undefined,
        auth.name
      );

      const { notifications, unreadCount } = await getNotificationsForCustomer(auth.mobile, auth.name);
      return NextResponse.json({
        success: true,
        notifications,
        unreadCount,
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to process notification request' },
      { status: 500 }
    );
  }
}
