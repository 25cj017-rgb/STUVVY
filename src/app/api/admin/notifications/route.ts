import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminNotificationStore,
  saveAdminNotificationStore,
  dispatchAdminNotification,
  filterAdminNotifications,
  ALL_ADMIN_NOTIFICATION_CATEGORIES,
  ADMIN_CATEGORY_LABELS,
} from '@/lib/adminNotificationStorage';
import { getNotificationStore } from '@/lib/notificationStorage';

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
    const category = searchParams.get('category') || 'ALL';
    const dateIst = searchParams.get('date') || '';
    const query = searchParams.get('q') || '';
    const unreadOnly = searchParams.get('unreadOnly') === 'true';

    const [store, custStore] = await Promise.all([
      getAdminNotificationStore(),
      getNotificationStore(),
    ]);

    const filteredAll = filterAdminNotifications(store.adminNotifications, {
      category,
      dateIst,
      query,
      unreadOnly,
    });
    const limitParam = Number(searchParams.get('limit') || 0);
    const maxItems = limitParam > 0 ? Math.min(limitParam, 350) : query ? 200 : 100;
    const filtered = filteredAll.slice(0, maxItems);

    const unreadCount = store.adminNotifications.filter((n) => !n.read).length;

    return NextResponse.json(
      {
        success: true,
        notifications: filtered,
        totalCount: filteredAll.length,
        unreadCount,
        settings: store.settings,
        categories: ALL_ADMIN_NOTIFICATION_CATEGORIES.map((c) => ({
          id: c,
          label: ADMIN_CATEGORY_LABELS[c],
        })),
        pushPublicKey: custStore.vapidKeys?.publicKey || null,
        pushSubscribersCount: store.adminPushSubscriptions.length,
        emailConfigured: Boolean(
          process.env.RESEND_API_KEY ||
            process.env.ADMIN_EMAIL_WEBHOOK_URL ||
            process.env.CONTACT_WEBHOOK_URL ||
            process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL
        ),
        updatedAt: store.updatedAt,
      },
      { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to fetch admin notifications' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action } = body;

    if (action === 'save_settings') {
      const store = await getAdminNotificationStore();
      if (body.settings && typeof body.settings === 'object') {
        const next = body.settings;
        store.settings = {
          enabledCategories: {
            ...store.settings.enabledCategories,
            ...(next.enabledCategories || {}),
          },
          adminEmails: Array.isArray(next.adminEmails)
            ? next.adminEmails.map((e: string) => String(e).trim()).filter((e: string) => e.includes('@'))
            : store.settings.adminEmails,
          browserPushEnabled:
            typeof next.browserPushEnabled === 'boolean'
              ? next.browserPushEnabled
              : store.settings.browserPushEnabled,
          emailAlertsEnabled:
            typeof next.emailAlertsEnabled === 'boolean'
              ? next.emailAlertsEnabled
              : store.settings.emailAlertsEnabled,
          retentionDays:
            typeof next.retentionDays === 'number' && next.retentionDays >= 7
              ? Math.min(365, Math.round(next.retentionDays))
              : store.settings.retentionDays,
        };
        await saveAdminNotificationStore(store);
      }
      return NextResponse.json({
        success: true,
        settings: store.settings,
        message: 'Admin notification preferences saved.',
      });
    }

    if (action === 'subscribe_push') {
      const { subscription, label } = body;
      if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
        return NextResponse.json({ success: false, error: 'Invalid push subscription' }, { status: 400 });
      }
      const store = await getAdminNotificationStore();
      const idx = store.adminPushSubscriptions.findIndex(
        (s) => s.subscription?.endpoint === subscription.endpoint
      );
      const record = {
        id: idx >= 0 ? store.adminPushSubscriptions[idx].id : `APUSH-${Date.now()}`,
        label: String(label || 'Kitchen Admin Browser'),
        subscription,
        updatedAt: new Date().toISOString(),
      };
      if (idx >= 0) store.adminPushSubscriptions[idx] = record;
      else store.adminPushSubscriptions.unshift(record);
      await saveAdminNotificationStore(store);
      return NextResponse.json({ success: true, message: 'Admin browser push enabled!' });
    }

    if (action === 'test_notification') {
      const item = await dispatchAdminNotification({
        category: 'kitchen',
        priority: 'high',
        title: 'Test Admin Notification',
        message: 'In-app, Browser Push, and Free Email alert channels checked successfully.',
        createdBy: 'admin',
        metadata: { targetScreen: 'notifications' },
      });
      return NextResponse.json({
        success: true,
        notification: item,
        message: 'Test notification dispatched.',
      });
    }

    return NextResponse.json({ success: false, error: 'Unsupported notification action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update admin notifications' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, id } = body;
    const store = await getAdminNotificationStore();
    const nowIso = new Date().toISOString();

    if (action === 'mark_all_read') {
      for (const n of store.adminNotifications) {
        if (!n.read) {
          n.read = true;
          n.readAt = nowIso;
        }
      }
      await saveAdminNotificationStore(store);
      return NextResponse.json({ success: true, unreadCount: 0 });
    }

    if (action === 'mark_read' && id) {
      const target = store.adminNotifications.find((n) => n.id === id);
      if (target) {
        target.read = true;
        target.readAt = nowIso;
        await saveAdminNotificationStore(store);
      }
      return NextResponse.json({
        success: true,
        unreadCount: store.adminNotifications.filter((n) => !n.read).length,
      });
    }

    if (action === 'mark_unread' && id) {
      const target = store.adminNotifications.find((n) => n.id === id);
      if (target) {
        target.read = false;
        target.readAt = undefined;
        await saveAdminNotificationStore(store);
      }
      return NextResponse.json({
        success: true,
        unreadCount: store.adminNotifications.filter((n) => !n.read).length,
      });
    }

    return NextResponse.json({ success: false, error: 'Unsupported PATCH action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update read status' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized Admin Access' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id, clearReadOnly } = body || {};
    const store = await getAdminNotificationStore();

    if (clearReadOnly) {
      store.adminNotifications = store.adminNotifications.filter((n) => !n.read);
    } else if (id) {
      store.adminNotifications = store.adminNotifications.filter((n) => n.id !== id);
    }
    await saveAdminNotificationStore(store);
    return NextResponse.json({
      success: true,
      unreadCount: store.adminNotifications.filter((n) => !n.read).length,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message }, { status: 500 });
  }
}
