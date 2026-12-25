import fs from 'fs';
import path from 'path';
import os from 'os';
import * as webpush from 'web-push';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import { normalizeIndianMobile } from '@/lib/authSession';
import { enqueueGistWrite, fetchGistJsonFile } from '@/lib/gistClient';

export type NotificationCategory =
  | 'out_for_delivery'
  | 'delivered'
  | 'not_delivered'
  | 'meal_pause'
  | 'cancellation'
  | 'loyalty'
  | 'announcement';

export interface CustomerNotificationItem {
  id: string;
  customerMobile: string; // 10-digit mobile or 'ALL' for broadcast announcements
  customerName?: string;
  category: NotificationCategory;
  title: string;
  message: string;
  mealSession?: 'Breakfast' | 'Lunch' | 'Dinner';
  date?: string;
  actionUrl?: string;
  readByCustomer: boolean;
  createdBy: 'driver' | 'admin' | 'system';
  createdAt: string;
  dedupeKey?: string;
}

export interface PushSubscriptionPayload {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface PushSubscriptionRecord {
  id: string;
  customerMobile: string;
  customerName?: string;
  subscription: PushSubscriptionPayload;
  userAgent?: string;
  updatedAt: string;
}

export interface NotificationStoreData {
  notifications: CustomerNotificationItem[];
  subscriptions: PushSubscriptionRecord[];
  vapidKeys?: {
    publicKey: string;
    privateKey: string;
  };
  /** Daily once-per-customer expiry notification ledger: IST YYYY-MM-DD -> 10-digit mobiles notified */
  dailyExpirySent?: Record<string, string[]>;
}

export function getNotificationIstDate(dateInput: string | Date = new Date()): string {
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(dt.getTime())) {
    return getNotificationIstDate(new Date());
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dt);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

export function isPlanExpiryCustomerNotification(n: Pick<CustomerNotificationItem, 'dedupeKey' | 'title'>): boolean {
  if (n.dedupeKey && n.dedupeKey.startsWith('cust-expiry-')) return true;
  const title = n.title || '';
  return /Final Day of Your|Ends Tomorrow|Ends in 2 Days/i.test(title);
}

export function hasCustomerExpiryNotifForDate(
  store: NotificationStoreData,
  dateIst: string,
  customerMobile: string
): boolean {
  const cleanMob = normalizeIndianMobile(customerMobile);
  if (!cleanMob) return false;
  if (Array.isArray(store.dailyExpirySent?.[dateIst]) && store.dailyExpirySent[dateIst].includes(cleanMob)) {
    return true;
  }
  return store.notifications.some((n) => {
    if (normalizeIndianMobile(n.customerMobile) !== cleanMob) return false;
    if (!isPlanExpiryCustomerNotification(n)) return false;
    return getNotificationIstDate(n.createdAt) === dateIst;
  });
}

const NOTIF_GIST_FILE = 'stuvvy_notifications.json';
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';
const TMP_NOTIF_PATH = path.join(os.tmpdir(), 'stuvvy_notifications.json');
const REPO_NOTIF_PATH = path.join(process.cwd(), 'src', 'data', 'notifications.json');
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || '';
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';

const VAPID_SUBJECT = 'mailto:orders@stuvvy.in';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyNotificationStore: NotificationStoreData | undefined;
}

function emptyStore(): NotificationStoreData {
  return {
    notifications: [],
    subscriptions: [],
    dailyExpirySent: {},
  };
}

function normalizeDailyExpiryLedger(raw: any): Record<string, string[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const keys = Object.keys(raw).sort().slice(-14);
  const out: Record<string, string[]> = {};
  for (const k of keys) {
    if (Array.isArray(raw[k])) {
      out[k] = Array.from(new Set(raw[k].map((m: any) => normalizeIndianMobile(String(m || ''))).filter(Boolean)));
    }
  }
  return out;
}

async function fetchStoreFromUpstash(): Promise<NotificationStoreData | null> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const res = await fetch(`${UPSTASH_URL}/get/stuvvy_notifications_store`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.result) return null;
    const parsed = JSON.parse(data.result);
    if (parsed && Array.isArray(parsed.notifications)) {
      return {
        notifications: parsed.notifications || [],
        subscriptions: parsed.subscriptions || [],
        vapidKeys: parsed.vapidKeys,
        dailyExpirySent: normalizeDailyExpiryLedger(parsed.dailyExpirySent),
      };
    }
  } catch {
    // ignore
  }
  return null;
}

async function saveStoreToUpstash(store: NotificationStoreData): Promise<void> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return;
  try {
    await fetch(`${UPSTASH_URL}/set/stuvvy_notifications_store`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(JSON.stringify(store)),
    });
  } catch {
    // ignore
  }
}

async function fetchStoreFromGist(): Promise<NotificationStoreData | null> {
  const parsed = await fetchGistJsonFile<any>({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: NOTIF_GIST_FILE,
  });
  if (parsed && Array.isArray(parsed.notifications)) {
    return {
      notifications: parsed.notifications || [],
      subscriptions: parsed.subscriptions || [],
      vapidKeys: parsed.vapidKeys,
      dailyExpirySent: normalizeDailyExpiryLedger(parsed.dailyExpirySent),
    };
  }
  return null;
}

async function syncStoreToGist(store: NotificationStoreData): Promise<void> {
  if (!GITHUB_TOKEN) return;
  await enqueueGistWrite(GIST_ID, async () => {
    try {
      await fetch(`https://api.github.com/gists/${GIST_ID}`, {
        method: 'PATCH',
        headers: {
          'User-Agent': 'Stuvvy-App',
          Authorization: `token ${GITHUB_TOKEN}`,
          Accept: 'application/vnd.github.v3+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          files: {
            [NOTIF_GIST_FILE]: {
              content: JSON.stringify(store),
            },
          },
        }),
      });
    } catch {
      // ignore
    }
  });
}

export async function getNotificationStore(): Promise<NotificationStoreData> {
  // Always read shared cloud store first so notifications written by Admin or Executive lambdas
  // reach polling customers on any serverless instance immediately.
  const upstash = await fetchStoreFromUpstash();
  if (upstash) {
    globalThis.__stuvvyNotificationStore = upstash;
    return upstash;
  }

  const gist = await fetchStoreFromGist();
  if (gist) {
    globalThis.__stuvvyNotificationStore = gist;
    return gist;
  }

  if (globalThis.__stuvvyNotificationStore) {
    return globalThis.__stuvvyNotificationStore;
  }

  for (const p of [TMP_NOTIF_PATH, REPO_NOTIF_PATH]) {
    try {
      if (fs.existsSync(/*turbopackIgnore: true*/ p)) {
        const parsed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ p, 'utf-8'));
        if (parsed && Array.isArray(parsed.notifications)) {
          const store: NotificationStoreData = {
            notifications: parsed.notifications || [],
            subscriptions: parsed.subscriptions || [],
            vapidKeys: parsed.vapidKeys,
            dailyExpirySent: normalizeDailyExpiryLedger(parsed.dailyExpirySent),
          };
          globalThis.__stuvvyNotificationStore = store;
          return store;
        }
      }
    } catch {
      // ignore
    }
  }

  const empty = emptyStore();
  globalThis.__stuvvyNotificationStore = empty;
  return empty;
}

export async function saveNotificationStore(store: NotificationStoreData): Promise<void> {
  // Keep latest 400 notifications and deduplicated subscriptions
  const trimmed: NotificationStoreData = {
    notifications: (store.notifications || []).slice(0, 400),
    subscriptions: (store.subscriptions || []).slice(0, 1000),
    vapidKeys: store.vapidKeys,
    dailyExpirySent: normalizeDailyExpiryLedger(store.dailyExpirySent),
  };

  globalThis.__stuvvyNotificationStore = trimmed;

  try {
    fs.writeFileSync(/*turbopackIgnore: true*/ TMP_NOTIF_PATH, JSON.stringify(trimmed), 'utf-8');
  } catch {
    // ignore
  }
  try {
    const dir = path.dirname(REPO_NOTIF_PATH);
    if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) {
      fs.mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true });
    }
    fs.writeFileSync(/*turbopackIgnore: true*/ REPO_NOTIF_PATH, JSON.stringify(trimmed, null, 2), 'utf-8');
  } catch {
    // ignore read-only deploy fs
  }

  await Promise.all([saveStoreToUpstash(trimmed), syncStoreToGist(trimmed)]);
}

export async function getOrCreateVapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const envPublic = (process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim();
  const envPrivate = (process.env.VAPID_PRIVATE_KEY || '').trim();
  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate };
  }

  const store = await getNotificationStore();
  if (store.vapidKeys?.publicKey && store.vapidKeys?.privateKey) {
    return store.vapidKeys;
  }

  const generated = webpush.generateVAPIDKeys();
  store.vapidKeys = generated;
  await saveNotificationStore(store);
  return generated;
}

export async function saveCustomerPushSubscription(input: {
  customerMobile: string;
  customerName?: string;
  subscription: PushSubscriptionPayload;
  userAgent?: string;
}): Promise<PushSubscriptionRecord> {
  const normMob = normalizeIndianMobile(input.customerMobile);
  const store = await getNotificationStore();
  const existingIdx = store.subscriptions.findIndex(
    (s) => s.subscription?.endpoint === input.subscription.endpoint
  );

  const rec: PushSubscriptionRecord = {
    id: existingIdx >= 0 ? store.subscriptions[existingIdx].id : `PSUB-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    customerMobile: normMob,
    customerName: input.customerName?.trim() || undefined,
    subscription: input.subscription,
    userAgent: input.userAgent?.slice(0, 160),
    updatedAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    store.subscriptions[existingIdx] = rec;
  } else {
    store.subscriptions.unshift(rec);
  }

  await saveNotificationStore(store);
  return rec;
}

export async function removeCustomerPushSubscription(endpoint: string): Promise<void> {
  if (!endpoint) return;
  const store = await getNotificationStore();
  const next = store.subscriptions.filter((s) => s.subscription?.endpoint !== endpoint);
  if (next.length !== store.subscriptions.length) {
    store.subscriptions = next;
    await saveNotificationStore(store);
  }
}

export async function getNotificationsForCustomer(mobile: string, name?: string) {
  const normMob = normalizeIndianMobile(mobile);
  const store = await getNotificationStore();

  const matching = store.notifications.filter((n) => {
    if (n.customerMobile === 'ALL') return true;
    if (!normMob || n.customerMobile !== normMob) return false;
    if (name && n.customerName) {
      return areCustomerNamesMatching(n.customerName, name);
    }
    return true;
  });

  matching.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Guarantee at most 1 plan-expiry notification per IST day is surfaced to the customer
  const seenExpiryDates = new Set<string>();
  const dedupedMatching = matching.filter((n) => {
    if (!isPlanExpiryCustomerNotification(n)) return true;
    const istDay = getNotificationIstDate(n.createdAt);
    const key = `${normalizeIndianMobile(n.customerMobile)}_${istDay}`;
    if (seenExpiryDates.has(key)) return false;
    seenExpiryDates.add(key);
    return true;
  });

  const sliced = dedupedMatching.slice(0, 50);
  const unreadCount = sliced.filter((n) => !n.readByCustomer).length;

  return {
    notifications: sliced,
    unreadCount,
  };
}

export async function markCustomerNotificationsRead(
  mobile: string,
  notificationIds?: string[],
  customerName?: string
): Promise<void> {
  const normMob = normalizeIndianMobile(mobile);
  if (!normMob) return;
  const store = await getNotificationStore();
  let changed = false;

  for (const n of store.notifications) {
    const matchesTarget =
      n.customerMobile === normMob &&
      (!customerName || !n.customerName || areCustomerNamesMatching(n.customerName, customerName));
    const matchesBroadcast = n.customerMobile === 'ALL' && notificationIds?.includes(n.id);

    if (!matchesTarget && !matchesBroadcast) continue;
    if (notificationIds && notificationIds.length > 0 && !notificationIds.includes(n.id)) continue;
    if (!n.readByCustomer) {
      n.readByCustomer = true;
      changed = true;
    }
  }

  if (changed) {
    await saveNotificationStore(store);
  }
}

export interface DispatchNotificationInput {
  customerMobile: string; // 10-digit mobile or 'ALL'
  customerName?: string;
  category: NotificationCategory;
  title: string;
  message: string;
  mealSession?: 'Breakfast' | 'Lunch' | 'Dinner';
  date?: string;
  actionUrl?: string;
  createdBy?: 'driver' | 'admin' | 'system';
  dedupeKey?: string;
}

async function sendWebPushToSubscribers(
  store: NotificationStoreData,
  items: CustomerNotificationItem[]
): Promise<void> {
  if (store.subscriptions.length === 0 || items.length === 0) return;

  try {
    const vapid = await getOrCreateVapidKeys();
    webpush.setVapidDetails(VAPID_SUBJECT, vapid.publicKey, vapid.privateKey);

    const expiredEndpoints = new Set<string>();
    const sendTasks: Array<Promise<void>> = [];

    for (const item of items) {
      const targetSubs = store.subscriptions.filter((sub) => {
        if (item.customerMobile === 'ALL') return true;
        if (sub.customerMobile !== item.customerMobile) return false;
        if (item.customerName && sub.customerName) {
          return areCustomerNamesMatching(sub.customerName, item.customerName);
        }
        return true;
      });

      for (const subRec of targetSubs) {
        const payload = JSON.stringify({
          title: item.title,
          body: item.message,
          url: item.actionUrl || '/#delivery-logs',
          tag: `${item.category}-${item.mealSession || 'stuvvy'}-${item.date || 'today'}`,
          category: item.category,
        });

        sendTasks.push(
          webpush
            .sendNotification(subRec.subscription, payload, { TTL: 3600 })
            .then(() => undefined)
            .catch((err: any) => {
              if (err?.statusCode === 404 || err?.statusCode === 410) {
                expiredEndpoints.add(subRec.subscription.endpoint);
              }
            })
        );
      }
    }

    if (sendTasks.length > 0) {
      await Promise.allSettled(sendTasks);
    }

    if (expiredEndpoints.size > 0) {
      store.subscriptions = store.subscriptions.filter(
        (s) => !expiredEndpoints.has(s.subscription.endpoint)
      );
      await saveNotificationStore(store);
    }
  } catch {
    // Non-fatal: in-app notification is already saved
  }
}

export async function dispatchBulkCustomerNotifications(
  inputs: DispatchNotificationInput[]
): Promise<CustomerNotificationItem[]> {
  if (!inputs || inputs.length === 0) return [];
  const store = await getNotificationStore();
  const nowIso = new Date().toISOString();
  const todayIst = getNotificationIstDate(nowIso);

  const existingDedupeKeys = new Set(
    store.notifications.map((n) => n.dedupeKey).filter((k): k is string => Boolean(k))
  );
  const nextDailyLedger: Record<string, string[]> = normalizeDailyExpiryLedger(store.dailyExpirySent);
  const sentTodaySet = new Set<string>(nextDailyLedger[todayIst] || []);

  const filteredInputs = inputs.filter((inp) => {
    const isExpiry = isPlanExpiryCustomerNotification(inp);
    if (isExpiry && inp.customerMobile !== 'ALL') {
      const cleanMob = normalizeIndianMobile(inp.customerMobile);
      if (sentTodaySet.has(cleanMob) || hasCustomerExpiryNotifForDate(store, todayIst, cleanMob)) {
        return false;
      }
      sentTodaySet.add(cleanMob);
    }
    if (!inp.dedupeKey) return true;
    if (existingDedupeKeys.has(inp.dedupeKey)) return false;
    existingDedupeKeys.add(inp.dedupeKey);
    return true;
  });

  if (filteredInputs.length === 0) return [];

  nextDailyLedger[todayIst] = Array.from(sentTodaySet);
  store.dailyExpirySent = nextDailyLedger;

  const createdItems: CustomerNotificationItem[] = filteredInputs.map((inp, idx) => {
    const mob = inp.customerMobile === 'ALL' ? 'ALL' : normalizeIndianMobile(inp.customerMobile);
    return {
      id: `NTF-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      customerMobile: mob,
      customerName: inp.customerName?.trim() || undefined,
      category: inp.category,
      title: inp.title,
      message: inp.message,
      mealSession: inp.mealSession,
      date: inp.date,
      actionUrl: inp.actionUrl || '/#delivery-logs',
      readByCustomer: false,
      createdBy: inp.createdBy || 'system',
      createdAt: nowIso,
      ...(inp.dedupeKey ? { dedupeKey: inp.dedupeKey } : {}),
    };
  });

  store.notifications = [...createdItems, ...store.notifications].slice(0, 400);
  await saveNotificationStore(store);
  await sendWebPushToSubscribers(store, createdItems);
  return createdItems;
}

export async function dispatchCustomerNotification(
  input: DispatchNotificationInput
): Promise<CustomerNotificationItem> {
  const [created] = await dispatchBulkCustomerNotifications([input]);
  return created;
}

export function buildDeliveryStatusNotification(params: {
  customerMobile: string;
  customerName?: string;
  mealSession: 'Breakfast' | 'Lunch' | 'Dinner';
  status: string;
  date: string;
  actorName: string;
  createdBy: 'driver' | 'admin';
  deliveredAt?: string;
  issueReason?: string;
}): DispatchNotificationInput | null {
  const { customerMobile, customerName, mealSession, status, date, actorName, createdBy, deliveredAt, issueReason } = params;
  if (status === 'out_for_delivery') {
    const dispatchedByAdmin = createdBy === 'admin';
    return {
      customerMobile,
      customerName,
      category: 'out_for_delivery',
      title: `🚚 Out for Delivery — ${mealSession}`,
      message: dispatchedByAdmin
        ? `${actorName} has marked your ${mealSession} meal Out for Delivery! Open Delivery Logs for live tracking.`
        : `${actorName} has picked up your ${mealSession} meal and is on the way! Open Delivery Logs for live GPS & ETA.`,
      mealSession,
      date,
      actionUrl: '/#delivery-logs',
      createdBy,
    };
  }
  if (status === 'delivered') {
    return {
      customerMobile,
      customerName,
      category: 'delivered',
      title: `✅ ${mealSession} Delivered`,
      message: `Your ${mealSession} meal was delivered${deliveredAt ? ` at ${deliveredAt}` : ''} by ${actorName}. Enjoy your meal!`,
      mealSession,
      date,
      actionUrl: '/#delivery-logs',
      createdBy,
    };
  }
  if (status === 'not_received') {
    return {
      customerMobile,
      customerName,
      category: 'not_delivered',
      title: `⚠️ Delivery Update — ${mealSession}`,
      message: `${actorName} could not complete ${mealSession} delivery${issueReason ? ` (${issueReason})` : ''}. Contact Kitchen Support at +91 9344795832 if needed.`,
      mealSession,
      date,
      actionUrl: '/#delivery-logs',
      createdBy,
    };
  }
  return null;
}
