import { NextRequest, NextResponse } from 'next/server';
import {
  normalizePosPlatform,
  parseIncomingWebhookPayload,
  POS_PLATFORM_META,
} from '@/utils/kitchenPosTypes';
import { createOrIngestPosOrder, getKitchenPosStore } from '@/lib/kitchenPosStorage';
import { dispatchAdminNotification } from '@/lib/adminNotificationStorage';

function extractSecretFromRequest(req: NextRequest, body?: any): string {
  const headerSecret =
    req.headers.get('x-stuvvy-pos-secret') ||
    req.headers.get('x-webhook-secret') ||
    req.headers.get('x-api-key') ||
    '';
  const auth = req.headers.get('authorization') || '';
  const bearer = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  const querySecret = req.nextUrl.searchParams.get('secret') || '';
  const bodySecret = body?.secret || '';
  return String(headerSecret || bearer || querySecret || bodySecret).trim();
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> }
) {
  const { platform: rawPlatform } = await context.params;
  const platform = normalizePosPlatform(rawPlatform);
  const store = await getKitchenPosStore(true);
  const providedSecret = extractSecretFromRequest(req);
  const authorized = Boolean(providedSecret && providedSecret === store.config.webhookSecret);

  return NextResponse.json({
    success: true,
    service: 'Stuvvy Kitchen POS Webhook Receiver',
    platform,
    outletStatus: store.config.outletStatus,
    secretVerified: authorized,
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> }
) {
  try {
    const { platform: rawPlatform } = await context.params;
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ success: false, error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const store = await getKitchenPosStore(true);
    const providedSecret = extractSecretFromRequest(req, body);

    if (!providedSecret || providedSecret !== store.config.webhookSecret) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid or missing x-stuvvy-pos-secret webhook credential.',
        },
        { status: 401 }
      );
    }

    const parsed = parseIncomingWebhookPayload(rawPlatform, body);
    if (!parsed.ok || !parsed.orderInput) {
      return NextResponse.json(
        { success: false, error: parsed.error || 'Malformed aggregator payload.' },
        { status: 400 }
      );
    }

    const ordInput = parsed.orderInput;
    if (
      (ordInput.platform === 'zomato' && !store.config.zomatoEnabled) ||
      (ordInput.platform === 'swiggy' && !store.config.swiggyEnabled) ||
      (ordInput.platform === 'zepto' && !store.config.zeptoEnabled)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: `${POS_PLATFORM_META[ordInput.platform].label} channel is currently paused in Stuvvy POS.`,
        },
        { status: 409 }
      );
    }

    if (store.config.outletStatus === 'PAUSED') {
      return NextResponse.json(
        { success: false, error: 'Stuvvy Kitchen POS outlet is currently PAUSED.' },
        { status: 503 }
      );
    }

    const created = await createOrIngestPosOrder({
      ...ordInput,
      initialStatus: 'new',
    });

    if (!created.deduplicated) {
      const meta = POS_PLATFORM_META[created.order.platform];
      dispatchAdminNotification({
        category: 'kitchen',
        priority: 'urgent',
        createdBy: 'system',
        title: `New ${meta.label} Order (${created.order.kotNumber})`,
        message: `${created.order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')} • ₹${created.order.totalAmount} • ${created.order.customerName}`,
        dedupeKey: `pos-${created.order.platform}-${created.order.externalOrderId}`,
        metadata: {
          customerName: created.order.customerName,
          customerMobile: created.order.customerPhone,
          amount: created.order.totalAmount,
          targetScreen: 'kitchen-pos',
        },
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      kotNumber: created.order.kotNumber,
      orderId: created.order.id,
      externalOrderId: created.order.externalOrderId,
      status: created.order.status,
      deduplicated: created.deduplicated,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to ingest POS webhook order.' },
      { status: 500 }
    );
  }
}
