import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fetchGistJsonFile, patchGistJsonFile } from './gistClient';
import {
  getTodayIstDateString,
  type PosChannelConfig,
  type PosOrderItem,
  type PosOrderRecord,
  type PosOrderStatus,
  type PosPlatform,
} from '@/utils/kitchenPosTypes';

export interface KitchenPosStoreData {
  orders: PosOrderRecord[];
  config: PosChannelConfig;
  kotCounter: number;
  updatedAt: string;
}

const GIST_POS_FILENAME = 'stuvvy_kitchen_pos.json';
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';
const TMP_POS_PATH = path.join(/*turbopackIgnore: true*/ os.tmpdir(), 'stuvvy_kitchen_pos.json');
const REPO_POS_PATH = path.join(/*turbopackIgnore: true*/ process.cwd(), 'src', 'data', 'stuvvy_kitchen_pos.json');
const MAX_POS_ORDERS = 400;

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyKitchenPosStore: KitchenPosStoreData | undefined;
}

function generateWebhookSecret(): string {
  return `stv_pos_${crypto.randomBytes(16).toString('hex')}`;
}

export function getDefaultPosStore(): KitchenPosStoreData {
  return {
    orders: [],
    kotCounter: 100,
    config: {
      outletStatus: 'OPEN',
      zomatoEnabled: true,
      swiggyEnabled: true,
      zeptoEnabled: true,
      externalBridgeProvider: 'custom_webhook',
      webhookSecret: generateWebhookSecret(),
      defaultPrepMinutes: 15,
      updatedAt: new Date().toISOString(),
    },
    updatedAt: new Date().toISOString(),
  };
}

function normalizePosStore(raw: any): KitchenPosStoreData {
  const def = getDefaultPosStore();
  if (!raw || typeof raw !== 'object') return def;
  const orders: PosOrderRecord[] = Array.isArray(raw.orders) ? raw.orders : [];
  const cfg = raw.config && typeof raw.config === 'object' ? raw.config : {};
  return {
    orders: orders.slice(0, MAX_POS_ORDERS),
    kotCounter: typeof raw.kotCounter === 'number' && raw.kotCounter >= 1 ? raw.kotCounter : 100 + orders.length,
    config: {
      outletStatus: cfg.outletStatus === 'PAUSED' ? 'PAUSED' : 'OPEN',
      zomatoEnabled: cfg.zomatoEnabled !== false,
      swiggyEnabled: cfg.swiggyEnabled !== false,
      zeptoEnabled: cfg.zeptoEnabled !== false,
      externalBridgeProvider: ['aggregator_tablet', 'custom_webhook', 'petpooja', 'urbanpiper'].includes(cfg.externalBridgeProvider)
        ? cfg.externalBridgeProvider
        : 'custom_webhook',
      webhookSecret: typeof cfg.webhookSecret === 'string' && cfg.webhookSecret.length >= 12
        ? cfg.webhookSecret
        : def.config.webhookSecret,
      defaultPrepMinutes: typeof cfg.defaultPrepMinutes === 'number' ? cfg.defaultPrepMinutes : 15,
      updatedAt: typeof cfg.updatedAt === 'string' ? cfg.updatedAt : def.config.updatedAt,
    },
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : def.updatedAt,
  };
}

export async function getKitchenPosStore(forceRefresh = false): Promise<KitchenPosStoreData> {
  if (!forceRefresh && globalThis.__stuvvyKitchenPosStore) {
    return globalThis.__stuvvyKitchenPosStore;
  }

  try {
    const remote = await fetchGistJsonFile<KitchenPosStoreData>({
      gistId: GIST_ID,
      token: GITHUB_TOKEN,
      fileName: GIST_POS_FILENAME,
      forceFresh: forceRefresh,
    });
    if (remote) {
      const normalized = normalizePosStore(remote);
      globalThis.__stuvvyKitchenPosStore = normalized;
      return normalized;
    }
  } catch (err) {
    console.warn('Gist read warning (kitchen POS):', err);
  }

  for (const p of [TMP_POS_PATH, REPO_POS_PATH]) {
    try {
      if (fs.existsSync(/*turbopackIgnore: true*/ p)) {
        const parsed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ p, 'utf-8'));
        const normalized = normalizePosStore(parsed);
        globalThis.__stuvvyKitchenPosStore = normalized;
        return normalized;
      }
    } catch {}
  }

  const fresh = getDefaultPosStore();
  globalThis.__stuvvyKitchenPosStore = fresh;
  return fresh;
}

export async function saveKitchenPosStore(store: KitchenPosStoreData): Promise<void> {
  const payload = normalizePosStore({
    ...store,
    orders: store.orders.slice(0, MAX_POS_ORDERS),
    updatedAt: new Date().toISOString(),
  });
  globalThis.__stuvvyKitchenPosStore = payload;

  try {
    fs.writeFileSync(/*turbopackIgnore: true*/ TMP_POS_PATH, JSON.stringify(payload, null, 2), 'utf-8');
  } catch {}

  try {
    await patchGistJsonFile({
      gistId: GIST_ID,
      token: GITHUB_TOKEN,
      fileName: GIST_POS_FILENAME,
      data: payload,
    });
  } catch (err) {
    console.warn('Gist write warning (kitchen POS):', err);
  }
}

export async function createOrIngestPosOrder(params: {
  externalOrderId: string;
  platform: PosPlatform;
  customerName: string;
  customerPhone?: string;
  deliveryAddress?: string;
  riderName?: string;
  riderPhone?: string;
  items: PosOrderItem[];
  subtotal: number;
  packagingCharge?: number;
  discount?: number;
  tax?: number;
  totalAmount: number;
  paymentMode?: 'PREPAID_AGGREGATOR' | 'UPI' | 'CASH' | 'CARD';
  prepTimeMinutes?: number;
  specialInstructions?: string;
  isTestOrder?: boolean;
  initialStatus?: PosOrderStatus;
}): Promise<{ ok: boolean; order: PosOrderRecord; deduplicated: boolean }> {
  const store = await getKitchenPosStore(true);
  const cleanExtId = params.externalOrderId.trim();

  // Deduplicate aggregator webhook retries
  const existing = store.orders.find(
    (o) => o.platform === params.platform && o.externalOrderId.toLowerCase() === cleanExtId.toLowerCase()
  );
  if (existing) {
    return { ok: true, order: existing, deduplicated: true };
  }

  const nextCounter = store.kotCounter + 1;
  const nowIso = new Date().toISOString();
  const dateIst = getTodayIstDateString();
  const initialStatus = params.initialStatus || 'new';

  const order: PosOrderRecord = {
    id: `POS-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    kotNumber: `KOT-${nextCounter}`,
    externalOrderId: cleanExtId,
    platform: params.platform,
    status: initialStatus,
    customerName: params.customerName.trim() || 'Guest Customer',
    ...(params.customerPhone ? { customerPhone: params.customerPhone.trim() } : {}),
    ...(params.deliveryAddress ? { deliveryAddress: params.deliveryAddress.trim() } : {}),
    ...(params.riderName ? { riderName: params.riderName.trim() } : {}),
    ...(params.riderPhone ? { riderPhone: params.riderPhone.trim() } : {}),
    items: params.items,
    subtotal: Math.max(0, Number(params.subtotal) || 0),
    packagingCharge: Math.max(0, Number(params.packagingCharge) || 0),
    discount: Math.max(0, Number(params.discount) || 0),
    tax: Math.max(0, Number(params.tax) || 0),
    totalAmount: Math.max(0, Number(params.totalAmount) || 0),
    paymentMode: params.paymentMode || 'PREPAID_AGGREGATOR',
    prepTimeMinutes: params.prepTimeMinutes || store.config.defaultPrepMinutes || 15,
    ...(params.specialInstructions ? { specialInstructions: params.specialInstructions.trim() } : {}),
    ...(params.isTestOrder ? { isTestOrder: true } : {}),
    dateIst,
    createdAt: nowIso,
    updatedAt: nowIso,
    ...(initialStatus === 'accepted' ? { acceptedAt: nowIso } : {}),
  };

  store.kotCounter = nextCounter;
  store.orders.unshift(order);
  await saveKitchenPosStore(store);

  return { ok: true, order, deduplicated: false };
}

export async function updatePosOrderStatus(params: {
  orderId: string;
  status: PosOrderStatus;
  prepTimeMinutes?: number;
  riderName?: string;
  riderPhone?: string;
  rejectionReason?: string;
}): Promise<{ ok: boolean; order?: PosOrderRecord; error?: string }> {
  const store = await getKitchenPosStore(true);
  const idx = store.orders.findIndex((o) => o.id === params.orderId);
  if (idx === -1) {
    return { ok: false, error: 'POS order not found.' };
  }

  const nowIso = new Date().toISOString();
  const updated: PosOrderRecord = {
    ...store.orders[idx],
    status: params.status,
    updatedAt: nowIso,
  };

  if (typeof params.prepTimeMinutes === 'number' && params.prepTimeMinutes >= 5) {
    updated.prepTimeMinutes = params.prepTimeMinutes;
  }
  if (params.riderName !== undefined) updated.riderName = params.riderName.trim() || undefined;
  if (params.riderPhone !== undefined) updated.riderPhone = params.riderPhone.trim() || undefined;
  if (params.rejectionReason !== undefined) updated.rejectionReason = params.rejectionReason.trim() || undefined;

  if (params.status === 'accepted' && !updated.acceptedAt) updated.acceptedAt = nowIso;
  if (params.status === 'ready' && !updated.readyAt) updated.readyAt = nowIso;
  if (params.status === 'dispatched' && !updated.dispatchedAt) updated.dispatchedAt = nowIso;

  store.orders[idx] = updated;
  await saveKitchenPosStore(store);
  return { ok: true, order: updated };
}

export async function updatePosChannelConfig(
  patch: Partial<Omit<PosChannelConfig, 'webhookSecret' | 'updatedAt'>> & { regenerateSecret?: boolean }
): Promise<PosChannelConfig> {
  const store = await getKitchenPosStore(true);
  const nowIso = new Date().toISOString();
  store.config = {
    ...store.config,
    ...(patch.outletStatus ? { outletStatus: patch.outletStatus } : {}),
    ...(typeof patch.zomatoEnabled === 'boolean' ? { zomatoEnabled: patch.zomatoEnabled } : {}),
    ...(typeof patch.swiggyEnabled === 'boolean' ? { swiggyEnabled: patch.swiggyEnabled } : {}),
    ...(typeof patch.zeptoEnabled === 'boolean' ? { zeptoEnabled: patch.zeptoEnabled } : {}),
    ...(patch.externalBridgeProvider ? { externalBridgeProvider: patch.externalBridgeProvider } : {}),
    ...(typeof patch.defaultPrepMinutes === 'number' ? { defaultPrepMinutes: patch.defaultPrepMinutes } : {}),
    ...(patch.regenerateSecret ? { webhookSecret: generateWebhookSecret() } : {}),
    updatedAt: nowIso,
  };
  await saveKitchenPosStore(store);
  return store.config;
}

export async function deletePosOrder(orderId: string): Promise<{ ok: boolean }> {
  const store = await getKitchenPosStore(true);
  const before = store.orders.length;
  store.orders = store.orders.filter((o) => o.id !== orderId);
  if (store.orders.length !== before) {
    await saveKitchenPosStore(store);
  }
  return { ok: true };
}
