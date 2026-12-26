import { NextRequest, NextResponse } from 'next/server';
import {
  computePosDailySummary,
  getTodayIstDateString,
  normalizePosPlatform,
  POS_PLATFORM_META,
  type PosOrderItem,
  type PosOrderStatus,
} from '@/utils/kitchenPosTypes';
import {
  createOrIngestPosOrder,
  deletePosOrder,
  getKitchenPosStore,
  updatePosChannelConfig,
  updatePosOrderStatus,
} from '@/lib/kitchenPosStorage';
import { dispatchAdminNotification } from '@/lib/adminNotificationStorage';

const ADMIN_PASSCODE = process.env.ADMIN_PASSCODE || '8825';

function isAuthorizedAdmin(req: NextRequest, body?: any): boolean {
  const code =
    req.nextUrl.searchParams.get('adminCode') ||
    req.headers.get('x-admin-code') ||
    body?.adminCode ||
    '';
  return String(code).trim() === ADMIN_PASSCODE;
}

export async function GET(req: NextRequest) {
  try {
    if (!isAuthorizedAdmin(req)) {
      return NextResponse.json({ success: false, error: 'Unauthorized admin request.' }, { status: 401 });
    }

    const dateParam = req.nextUrl.searchParams.get('date') || getTodayIstDateString();
    const store = await getKitchenPosStore(true);
    const dailySummary = computePosDailySummary(store.orders, dateParam);

    const origin =
      process.env.NEXT_PUBLIC_SITE_URL ||
      (req.headers.get('host') ? `${req.headers.get('x-forwarded-proto') || 'https'}://${req.headers.get('host')}` : 'https://www.stuvvy.in');
    const cleanOrigin = origin.replace(/\/$/, '');

    return NextResponse.json({
      success: true,
      orders: store.orders,
      config: store.config,
      dailySummary,
      webhookUrls: {
        zomato: `${cleanOrigin}/api/pos/webhook/zomato`,
        swiggy: `${cleanOrigin}/api/pos/webhook/swiggy`,
        zepto: `${cleanOrigin}/api/pos/webhook/zepto`,
        other: `${cleanOrigin}/api/pos/webhook/other`,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load Kitchen POS orders.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!isAuthorizedAdmin(req, body)) {
      return NextResponse.json({ success: false, error: 'Unauthorized admin action.' }, { status: 401 });
    }

    const action = String(body.action || '').trim();

    if (action === 'create_manual_order') {
      const platform = normalizePosPlatform(String(body.platform || 'direct'));
      const customerName = String(body.customerName || '').trim() || 'Walk-in Customer';
      const externalOrderId =
        String(body.externalOrderId || '').trim() ||
        `${POS_PLATFORM_META[platform].shortLabel}-${Date.now().toString().slice(-6)}`;

      const rawItems: any[] = Array.isArray(body.items) ? body.items : [];
      const items: PosOrderItem[] = rawItems
        .map((it) => ({
          name: String(it?.name || '').trim(),
          quantity: Math.max(1, Number(it?.quantity || 1)),
          unitPrice: Math.max(0, Number(it?.unitPrice || 0)),
          ...(it?.notes ? { notes: String(it.notes).trim() } : {}),
        }))
        .filter((it) => Boolean(it.name));

      if (items.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Please add at least one food item.' },
          { status: 400 }
        );
      }

      const subtotal = items.reduce((s, it) => s + it.quantity * it.unitPrice, 0);
      const packagingCharge = Math.max(0, Number(body.packagingCharge || 0));
      const discount = Math.max(0, Number(body.discount || 0));
      const totalAmount = Math.max(0, subtotal + packagingCharge - discount);

      const res = await createOrIngestPosOrder({
        externalOrderId,
        platform,
        customerName,
        customerPhone: body.customerPhone ? String(body.customerPhone).trim() : undefined,
        deliveryAddress: body.deliveryAddress ? String(body.deliveryAddress).trim() : undefined,
        items,
        subtotal,
        packagingCharge,
        discount,
        totalAmount,
        paymentMode: body.paymentMode || (platform === 'direct' ? 'UPI' : 'PREPAID_AGGREGATOR'),
        prepTimeMinutes: Math.max(5, Number(body.prepTimeMinutes || 15)),
        specialInstructions: body.specialInstructions ? String(body.specialInstructions).trim() : undefined,
        initialStatus: platform === 'direct' ? 'accepted' : 'new',
      });

      return NextResponse.json({ success: true, order: res.order, deduplicated: res.deduplicated });
    }

    if (action === 'simulate_test_order') {
      const platform = normalizePosPlatform(String(body.platform || 'zomato'));
      const meta = POS_PLATFORM_META[platform];
      const extId = `TEST-${meta.shortLabel}-${Math.floor(100000 + Math.random() * 899999)}`;
      const sampleItems: PosOrderItem[] =
        platform === 'zepto'
          ? [
              { name: 'Ragi Millet Idli & Sambar Box', quantity: 2, unitPrice: 129 },
              { name: 'Fresh Cold-Pressed ABC Juice (250ml)', quantity: 1, unitPrice: 89 },
            ]
          : platform === 'swiggy'
          ? [
              { name: 'Home-Style Sambar Rice + Curd Rice Combo', quantity: 1, unitPrice: 199 },
              { name: 'Keerai Poriyal Portion', quantity: 1, unitPrice: 69 },
            ]
          : [
              { name: 'Traditional South Indian Executive Lunch Thali', quantity: 1, unitPrice: 229 },
              { name: 'High-Protein Millet Pongal Bowl', quantity: 1, unitPrice: 149 },
            ];
      const subtotal = sampleItems.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
      const packagingCharge = 20;
      const totalAmount = subtotal + packagingCharge;

      const res = await createOrIngestPosOrder({
        externalOrderId: extId,
        platform,
        customerName: `${meta.label} Test Customer`,
        customerPhone: '9876543210',
        deliveryAddress: 'Saravanampatti, Coimbatore – 641035',
        items: sampleItems,
        subtotal,
        packagingCharge,
        totalAmount,
        paymentMode: 'PREPAID_AGGREGATOR',
        prepTimeMinutes: 15,
        specialInstructions: `Simulated ${meta.label} webhook test ticket (less spicy)`,
        isTestOrder: true,
        initialStatus: 'new',
      });

      if (!res.deduplicated) {
        dispatchAdminNotification({
          category: 'kitchen',
          priority: 'high',
          createdBy: 'system',
          title: `New ${meta.label} POS Order (${res.order.kotNumber})`,
          message: `${sampleItems.map((i) => `${i.quantity}x ${i.name}`).join(', ')} • ₹${totalAmount} [Test Order]`,
          dedupeKey: `pos-${res.order.platform}-${res.order.externalOrderId}`,
          metadata: {
            customerName: res.order.customerName,
            amount: totalAmount,
            targetScreen: 'kitchen-pos',
          },
        }).catch(() => {});
      }

      return NextResponse.json({ success: true, order: res.order });
    }

    if (action === 'update_status') {
      const orderId = String(body.orderId || '').trim();
      const status = String(body.status || '').trim() as PosOrderStatus;
      if (!orderId || !status) {
        return NextResponse.json({ success: false, error: 'Missing orderId or status.' }, { status: 400 });
      }
      const res = await updatePosOrderStatus({
        orderId,
        status,
        prepTimeMinutes: body.prepTimeMinutes !== undefined ? Number(body.prepTimeMinutes) : undefined,
        riderName: body.riderName,
        riderPhone: body.riderPhone,
        rejectionReason: body.rejectionReason,
      });
      if (!res.ok) {
        return NextResponse.json({ success: false, error: res.error }, { status: 404 });
      }
      return NextResponse.json({ success: true, order: res.order });
    }

    if (action === 'save_config') {
      const config = await updatePosChannelConfig({
        outletStatus: body.outletStatus === 'PAUSED' ? 'PAUSED' : body.outletStatus === 'OPEN' ? 'OPEN' : undefined,
        zomatoEnabled: typeof body.zomatoEnabled === 'boolean' ? body.zomatoEnabled : undefined,
        swiggyEnabled: typeof body.swiggyEnabled === 'boolean' ? body.swiggyEnabled : undefined,
        zeptoEnabled: typeof body.zeptoEnabled === 'boolean' ? body.zeptoEnabled : undefined,
        externalBridgeProvider: body.externalBridgeProvider,
        defaultPrepMinutes: typeof body.defaultPrepMinutes === 'number' ? body.defaultPrepMinutes : undefined,
      });
      return NextResponse.json({ success: true, config });
    }

    if (action === 'regenerate_secret') {
      const config = await updatePosChannelConfig({ regenerateSecret: true });
      return NextResponse.json({ success: true, config });
    }

    if (action === 'delete_order') {
      const orderId = String(body.orderId || '').trim();
      if (!orderId) {
        return NextResponse.json({ success: false, error: 'Missing orderId.' }, { status: 400 });
      }
      await deletePosOrder(orderId);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: 'Unsupported POS action.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to process POS request.' },
      { status: 500 }
    );
  }
}
