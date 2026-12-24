export type PosPlatform = 'zomato' | 'swiggy' | 'zepto' | 'direct' | 'other';

export type PosOrderStatus =
  | 'new'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'dispatched'
  | 'rejected'
  | 'cancelled';

export interface PosOrderItem {
  name: string;
  quantity: number;
  unitPrice: number;
  notes?: string;
}

export interface PosOrderRecord {
  id: string;
  kotNumber: string;
  externalOrderId: string;
  platform: PosPlatform;
  status: PosOrderStatus;
  customerName: string;
  customerPhone?: string;
  deliveryAddress?: string;
  riderName?: string;
  riderPhone?: string;
  items: PosOrderItem[];
  subtotal: number;
  packagingCharge: number;
  discount: number;
  tax: number;
  totalAmount: number;
  paymentMode: 'PREPAID_AGGREGATOR' | 'UPI' | 'CASH' | 'CARD';
  prepTimeMinutes: number;
  specialInstructions?: string;
  rejectionReason?: string;
  isTestOrder?: boolean;
  dateIst: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
  acceptedAt?: string;
  readyAt?: string;
  dispatchedAt?: string;
}

export interface PosChannelConfig {
  outletStatus: 'OPEN' | 'PAUSED';
  zomatoEnabled: boolean;
  swiggyEnabled: boolean;
  zeptoEnabled: boolean;
  externalBridgeProvider: 'aggregator_tablet' | 'custom_webhook' | 'petpooja' | 'urbanpiper';
  webhookSecret: string;
  defaultPrepMinutes: number;
  updatedAt: string;
}

export interface PosDailySummary {
  dateIst: string;
  totalOrders: number;
  newCount: number;
  activePrepCount: number;
  readyCount: number;
  dispatchedCount: number;
  cancelledCount: number;
  grossRevenue: number;
  byPlatform: Record<PosPlatform, { orders: number; revenue: number }>;
}

export const POS_PLATFORM_META: Record<
  PosPlatform,
  { label: string; shortLabel: string; badgeBg: string; badgeText: string; border: string }
> = {
  zomato: {
    label: 'Zomato',
    shortLabel: 'ZMT',
    badgeBg: 'bg-rose-50',
    badgeText: 'text-rose-700',
    border: 'border-rose-200',
  },
  swiggy: {
    label: 'Swiggy',
    shortLabel: 'SWG',
    badgeBg: 'bg-orange-50',
    badgeText: 'text-orange-700',
    border: 'border-orange-200',
  },
  zepto: {
    label: 'Zepto Cafe',
    shortLabel: 'ZPT',
    badgeBg: 'bg-purple-50',
    badgeText: 'text-purple-700',
    border: 'border-purple-200',
  },
  direct: {
    label: 'Direct / Walk-in',
    shortLabel: 'DIR',
    badgeBg: 'bg-[#ECFDF5]',
    badgeText: 'text-[#155E34]',
    border: 'border-[#BBF7D0]',
  },
  other: {
    label: 'ONDC / Other',
    shortLabel: 'OTH',
    badgeBg: 'bg-slate-100',
    badgeText: 'text-slate-700',
    border: 'border-slate-200',
  },
};

export function getTodayIstDateString(date: Date = new Date()): string {
  const ist = new Date(date.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const y = ist.getFullYear();
  const m = String(ist.getMonth() + 1).padStart(2, '0');
  const d = String(ist.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizePosPlatform(raw: string): PosPlatform {
  const v = (raw || '').trim().toLowerCase();
  if (v.includes('zomato')) return 'zomato';
  if (v.includes('swiggy')) return 'swiggy';
  if (v.includes('zepto')) return 'zepto';
  if (v.includes('direct') || v.includes('walk') || v.includes('phone') || v.includes('stuvvy')) return 'direct';
  return 'other';
}

export function parseIncomingWebhookPayload(
  platformParam: string,
  payload: any
): {
  ok: boolean;
  error?: string;
  orderInput?: {
    externalOrderId: string;
    platform: PosPlatform;
    customerName: string;
    customerPhone?: string;
    deliveryAddress?: string;
    riderName?: string;
    riderPhone?: string;
    items: PosOrderItem[];
    subtotal: number;
    packagingCharge: number;
    discount: number;
    tax: number;
    totalAmount: number;
    paymentMode: 'PREPAID_AGGREGATOR' | 'UPI' | 'CASH' | 'CARD';
    prepTimeMinutes: number;
    specialInstructions?: string;
    isTestOrder?: boolean;
  };
} {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Invalid JSON payload.' };
  }

  // Support flat payloads + UrbanPiper/Petpooja/aggregator nested shapes
  const orderRoot = payload.order?.details || payload.order || payload.data || payload;
  const platform = normalizePosPlatform(
    String(orderRoot.channel || payload.channel || payload.platform || platformParam)
  );

  const externalOrderId = String(
    orderRoot.externalOrderId ||
      orderRoot.ext_platforms?.[0]?.id ||
      orderRoot.order_id ||
      orderRoot.orderId ||
      orderRoot.id ||
      payload.order_id ||
      payload.externalOrderId ||
      ''
  ).trim();

  if (!externalOrderId) {
    return { ok: false, error: 'Missing externalOrderId / order_id in payload.' };
  }

  const rawCustomer = payload.customer || payload.order?.customer || orderRoot.customer || {};
  const customerName = String(
    orderRoot.customerName ||
      rawCustomer.name ||
      payload.customerName ||
      'Aggregator Customer'
  ).trim();
  const customerPhone = String(
    orderRoot.customerPhone || rawCustomer.phone || rawCustomer.mobile || payload.customerPhone || ''
  ).trim();
  const deliveryAddress = String(
    orderRoot.deliveryAddress ||
      rawCustomer.address?.line_1 ||
      rawCustomer.address?.full_address ||
      (typeof rawCustomer.address === 'string' ? rawCustomer.address : '') ||
      payload.deliveryAddress ||
      ''
  ).trim();

  const rawItems: any[] = Array.isArray(payload.items)
    ? payload.items
    : Array.isArray(payload.order?.items)
    ? payload.order.items
    : Array.isArray(orderRoot.items)
    ? orderRoot.items
    : Array.isArray(orderRoot.cart_items)
    ? orderRoot.cart_items
    : Array.isArray(orderRoot.order_items)
    ? orderRoot.order_items
    : [];

  const items: PosOrderItem[] = rawItems
    .map((it) => {
      const qty = Math.max(1, Number(it?.quantity ?? it?.qty ?? 1) || 1);
      const unitPrice = Number(it?.unitPrice ?? it?.price ?? it?.total ?? 0) || 0;
      return {
        name: String(it?.name || it?.title || it?.item_name || 'Kitchen Meal Item').trim(),
        quantity: qty,
        unitPrice: unitPrice >= 0 ? unitPrice : 0,
        notes: it?.notes || it?.instructions ? String(it.notes || it.instructions).trim() : undefined,
      };
    })
    .filter((it) => Boolean(it.name));

  if (items.length === 0) {
    return { ok: false, error: 'At least one item is required in items[].' };
  }

  const computedItemsSum = items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
  const packagingCharge = Math.max(0, Number(orderRoot.packagingCharge ?? orderRoot.charges?.packing ?? 0) || 0);
  const discount = Math.max(0, Number(orderRoot.discount ?? orderRoot.total_discount ?? 0) || 0);
  const tax = Math.max(0, Number(orderRoot.tax ?? orderRoot.total_taxes ?? 0) || 0);
  const subtotal = Math.max(
    0,
    Number(orderRoot.subtotal ?? orderRoot.order_subtotal ?? computedItemsSum) || computedItemsSum
  );
  const totalAmount = Math.max(
    0,
    Number(orderRoot.totalAmount ?? orderRoot.order_total ?? orderRoot.gross_amount ?? subtotal + packagingCharge + tax - discount) || 0
  );

  const rawPay = String(orderRoot.paymentMode || orderRoot.payment_type || payload.paymentMode || '').toUpperCase();
  const paymentMode: 'PREPAID_AGGREGATOR' | 'UPI' | 'CASH' | 'CARD' =
    rawPay.includes('CASH') || rawPay === 'COD'
      ? 'CASH'
      : rawPay.includes('UPI')
      ? 'UPI'
      : rawPay.includes('CARD')
      ? 'CARD'
      : 'PREPAID_AGGREGATOR';

  return {
    ok: true,
    orderInput: {
      externalOrderId,
      platform,
      customerName,
      ...(customerPhone ? { customerPhone } : {}),
      ...(deliveryAddress ? { deliveryAddress } : {}),
      ...(orderRoot.riderName ? { riderName: String(orderRoot.riderName).trim() } : {}),
      ...(orderRoot.riderPhone ? { riderPhone: String(orderRoot.riderPhone).trim() } : {}),
      items,
      subtotal,
      packagingCharge,
      discount,
      tax,
      totalAmount,
      paymentMode,
      prepTimeMinutes: Math.max(5, Math.min(90, Number(orderRoot.prepTimeMinutes ?? 15) || 15)),
      specialInstructions: String(orderRoot.specialInstructions || orderRoot.instructions || payload.notes || '').trim() || undefined,
      isTestOrder: Boolean(payload.isTestOrder || orderRoot.isTestOrder),
    },
  };
}

export function computePosDailySummary(orders: PosOrderRecord[], dateIst: string): PosDailySummary {
  const dayOrders = orders.filter((o) => o.dateIst === dateIst);
  const byPlatform: Record<PosPlatform, { orders: number; revenue: number }> = {
    zomato: { orders: 0, revenue: 0 },
    swiggy: { orders: 0, revenue: 0 },
    zepto: { orders: 0, revenue: 0 },
    direct: { orders: 0, revenue: 0 },
    other: { orders: 0, revenue: 0 },
  };

  let newCount = 0;
  let activePrepCount = 0;
  let readyCount = 0;
  let dispatchedCount = 0;
  let cancelledCount = 0;
  let grossRevenue = 0;

  for (const ord of dayOrders) {
    if (ord.status === 'new') newCount += 1;
    else if (ord.status === 'accepted' || ord.status === 'preparing') activePrepCount += 1;
    else if (ord.status === 'ready') readyCount += 1;
    else if (ord.status === 'dispatched') dispatchedCount += 1;
    else cancelledCount += 1;

    if (ord.status !== 'rejected' && ord.status !== 'cancelled') {
      grossRevenue += ord.totalAmount || 0;
      byPlatform[ord.platform].orders += 1;
      byPlatform[ord.platform].revenue += ord.totalAmount || 0;
    }
  }

  return {
    dateIst,
    totalOrders: dayOrders.length,
    newCount,
    activePrepCount,
    readyCount,
    dispatchedCount,
    cancelledCount,
    grossRevenue,
    byPlatform,
  };
}
