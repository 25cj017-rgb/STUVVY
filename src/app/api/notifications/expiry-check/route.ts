import { NextRequest, NextResponse } from 'next/server';
import { runPlanExpiryNotificationsCheck } from '@/lib/expiryReminderService';
import { syncPaidSheetReceiptsIfNeeded } from '@/lib/autoSheetReceiptSync';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function isAuthorizedAdmin(request: NextRequest): boolean {
  const pin = (request.headers.get('x-admin-pin') || '').trim();
  const cronSecret = process.env.CRON_SECRET || '';
  const authHeader = request.headers.get('authorization') || '';
  if (pin === '8825') return true;
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) return true;
  return false;
}

/**
 * GET /api/notifications/expiry-check
 * Triggered daily by Vercel Cron or automatically throttled from Admin / Customer portal checks.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const force = searchParams.get('force') === 'true' && isAuthorizedAdmin(request);
    const dateParam = searchParams.get('date') || undefined;

    const [result] = await Promise.all([
      runPlanExpiryNotificationsCheck({
        referenceDateIso: dateParam,
        force,
        throttleMinutes: 60,
      }),
      syncPaidSheetReceiptsIfNeeded({ force }).catch(() => 0),
    ]);

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Expiry check failed' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/notifications/expiry-check
 * On-demand Admin action to dispatch daily & 2-day expiry reminders immediately.
 */
export async function POST(request: NextRequest) {
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = await request.json().catch(() => ({}));
    const result = await runPlanExpiryNotificationsCheck({
      referenceDateIso: body?.date || undefined,
      force: true,
    });

    return NextResponse.json({
      success: true,
      ...result,
      message:
        result.customerNotificationsSent > 0 || result.adminNotificationsSent > 0
          ? `Sent ${result.customerNotificationsSent} customer & ${result.adminNotificationsSent} admin expiry reminder(s) for today.`
          : 'All expiring customers (≤2 days / today) have already been notified once today.',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to dispatch expiry notifications' },
      { status: 500 }
    );
  }
}
