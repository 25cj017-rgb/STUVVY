import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  EXEC_SESSION_COOKIE_NAME,
  getSavedExecStore,
  verifyExecSessionToken,
  DeliveryExecutiveAccount,
} from '@/lib/deliveryExecutiveStorage';
import {
  getAdminNotificationStore,
  saveAdminNotificationStore,
} from '@/lib/adminNotificationStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function getAuthenticatedExecutive(): Promise<DeliveryExecutiveAccount | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(EXEC_SESSION_COOKIE_NAME)?.value;
  const payload = verifyExecSessionToken(token);
  if (!payload) return null;

  const store = await getSavedExecStore();
  const exec = store.executives.find((e) => e.id === payload.execId);
  if (!exec || !exec.active || exec.sessionVersion !== payload.sv) {
    return null;
  }
  return exec;
}

export async function GET() {
  try {
    const exec = await getAuthenticatedExecutive();
    if (!exec) {
      return NextResponse.json({ success: false, error: 'Unauthorized executive session' }, { status: 401 });
    }

    const store = await getAdminNotificationStore();
    const list = store.executiveNotifications.filter((n) => n.executiveId === exec.id);
    const unreadCount = list.filter((n) => !n.read).length;

    return NextResponse.json(
      {
        success: true,
        notifications: list,
        unreadCount,
      },
      { headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load executive notifications' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const exec = await getAuthenticatedExecutive();
    if (!exec) {
      return NextResponse.json({ success: false, error: 'Unauthorized executive session' }, { status: 401 });
    }

    const body = await request.json();
    const { action, id } = body || {};
    const store = await getAdminNotificationStore();

    if (action === 'mark_all_read') {
      for (const n of store.executiveNotifications) {
        if (n.executiveId === exec.id && !n.read) {
          n.read = true;
        }
      }
      await saveAdminNotificationStore(store);
      return NextResponse.json({ success: true, unreadCount: 0 });
    }

    if (action === 'mark_read' && id) {
      const target = store.executiveNotifications.find(
        (n) => n.id === id && n.executiveId === exec.id
      );
      if (target) {
        target.read = true;
        await saveAdminNotificationStore(store);
      }
      return NextResponse.json({
        success: true,
        unreadCount: store.executiveNotifications.filter((n) => n.executiveId === exec.id && !n.read).length,
      });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update executive notification' },
      { status: 500 }
    );
  }
}
