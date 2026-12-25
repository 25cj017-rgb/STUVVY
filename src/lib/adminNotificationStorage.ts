import fs from 'fs';
import path from 'path';
import os from 'os';
import * as webpush from 'web-push';
import { getNotificationStore, PushSubscriptionPayload } from '@/lib/notificationStorage';
import { enqueueGistWrite, fetchGistJsonFile } from '@/lib/gistClient';
import {
  ALL_ADMIN_NOTIFICATION_CATEGORIES,
  ADMIN_CATEGORY_LABELS,
  type AdminNotificationCategory,
  type AdminNotificationPriority,
  type AdminTargetScreen,
  type AdminNotificationMetadata,
  type AdminNotificationDeliveryStatus,
  type AdminNotificationItem,
  type ExecutiveNotificationCategory,
  type ExecutiveNotificationItem,
  type AdminNotificationSettings,
} from '@/utils/adminNotificationTypes';

export {
  ALL_ADMIN_NOTIFICATION_CATEGORIES,
  ADMIN_CATEGORY_LABELS,
  type AdminNotificationCategory,
  type AdminNotificationPriority,
  type AdminTargetScreen,
  type AdminNotificationMetadata,
  type AdminNotificationDeliveryStatus,
  type AdminNotificationItem,
  type ExecutiveNotificationCategory,
  type ExecutiveNotificationItem,
  type AdminNotificationSettings,
};

export interface AdminPushSubscriptionRecord {
  id: string;
  label: string;
  subscription: PushSubscriptionPayload;
  updatedAt: string;
}

export interface AdminNotificationStoreData {
  adminNotifications: AdminNotificationItem[];
  executiveNotifications: ExecutiveNotificationItem[];
  adminPushSubscriptions: AdminPushSubscriptionRecord[];
  settings: AdminNotificationSettings;
  updatedAt: string;
  /** Daily once-per-customer admin expiry alert ledger: IST YYYY-MM-DD -> 10-digit customer mobiles */
  dailyExpirySent?: Record<string, string[]>;
  /** Shared persistent timestamp of last scheduled expiry check across serverless instances */
  lastExpiryCheckAt?: string;
}

const ADMIN_NOTIF_GIST_FILE = 'stuvvy_admin_notifications.json';
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';
const TMP_ADMIN_NOTIF_PATH = path.join(os.tmpdir(), 'stuvvy_admin_notifications.json');
const REPO_ADMIN_NOTIF_PATH = path.join(process.cwd(), 'src', 'data', 'admin_notifications.json');
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || '';
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const MAX_ADMIN_NOTIFS = 350;
const MAX_EXEC_NOTIFS = 250;

export function getDefaultAdminNotificationSettings(): AdminNotificationSettings {
  const enabledCategories = {} as Record<AdminNotificationCategory, boolean>;
  for (const cat of ALL_ADMIN_NOTIFICATION_CATEGORIES) {
    enabledCategories[cat] = true;
  }
  return {
    enabledCategories,
    adminEmails: ['orders@stuvvy.in', 'stuvvy.in@gmail.com'],
    browserPushEnabled: true,
    emailAlertsEnabled: true,
    retentionDays: 90,
  };
}

export function getCurrentIstDateTimeStrings(now: Date = new Date()): {
  dateIst: string;
  timeIstDisplay: string;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';

  const timeIstDisplay = now.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  return {
    dateIst: `${y}-${m}-${d}`,
    timeIstDisplay,
  };
}

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyAdminNotifStore: AdminNotificationStoreData | undefined;
}

function normalizeAdminDailyLedger(raw: any): Record<string, string[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const keys = Object.keys(raw).sort().slice(-14);
  const out: Record<string, string[]> = {};
  for (const k of keys) {
    if (Array.isArray(raw[k])) {
      out[k] = Array.from(
        new Set(raw[k].map((m: any) => String(m || '').replace(/\D/g, '').slice(-10)).filter(Boolean))
      );
    }
  }
  return out;
}

export function isPlanExpiryAdminNotification(
  n: Pick<AdminNotificationItem, 'dedupeKey' | 'title'>
): boolean {
  if (n.dedupeKey && n.dedupeKey.startsWith('admin-expiry-')) return true;
  const title = n.title || '';
  return /^Plan Ends Today|^Plan Ends Tomorrow|^Plan Ending in 2 Days/i.test(title);
}

export function hasAdminExpiryNotifForDate(
  store: AdminNotificationStoreData,
  dateIst: string,
  customerMobile: string
): boolean {
  const cleanMob = (customerMobile || '').replace(/\D/g, '').slice(-10);
  if (!cleanMob) return false;
  if (Array.isArray(store.dailyExpirySent?.[dateIst]) && store.dailyExpirySent[dateIst].includes(cleanMob)) {
    return true;
  }
  return store.adminNotifications.some((n) => {
    if (n.dateIst !== dateIst) return false;
    if (!isPlanExpiryAdminNotification(n)) return false;
    const itemMob = (n.metadata?.customerMobile || '').replace(/\D/g, '').slice(-10);
    return itemMob === cleanMob;
  });
}

function dedupeSameDayAdminExpiryList(items: AdminNotificationItem[]): AdminNotificationItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (!isPlanExpiryAdminNotification(item)) return true;
    const mob = (item.metadata?.customerMobile || '').replace(/\D/g, '').slice(-10);
    if (!mob || !item.dateIst) return true;
    const key = `${item.dateIst}_${mob}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function normalizeAdminNotifStore(raw: any): AdminNotificationStoreData {
  const defaults = getDefaultAdminNotificationSettings();
  const rawNotifs = Array.isArray(raw?.adminNotifications) ? raw.adminNotifications : [];
  return {
    adminNotifications: dedupeSameDayAdminExpiryList(rawNotifs),
    executiveNotifications: Array.isArray(raw?.executiveNotifications) ? raw.executiveNotifications : [],
    adminPushSubscriptions: Array.isArray(raw?.adminPushSubscriptions) ? raw.adminPushSubscriptions : [],
    settings: {
      enabledCategories: {
        ...defaults.enabledCategories,
        ...(raw?.settings?.enabledCategories || {}),
      },
      adminEmails:
        Array.isArray(raw?.settings?.adminEmails) && raw.settings.adminEmails.length > 0
          ? raw.settings.adminEmails
          : defaults.adminEmails,
      browserPushEnabled:
        typeof raw?.settings?.browserPushEnabled === 'boolean'
          ? raw.settings.browserPushEnabled
          : defaults.browserPushEnabled,
      emailAlertsEnabled:
        typeof raw?.settings?.emailAlertsEnabled === 'boolean'
          ? raw.settings.emailAlertsEnabled
          : defaults.emailAlertsEnabled,
      retentionDays: Number(raw?.settings?.retentionDays) || 90,
    },
    updatedAt: raw?.updatedAt || new Date().toISOString(),
    dailyExpirySent: normalizeAdminDailyLedger(raw?.dailyExpirySent),
    lastExpiryCheckAt: typeof raw?.lastExpiryCheckAt === 'string' ? raw.lastExpiryCheckAt : undefined,
  };
}

async function fetchFromUpstash(): Promise<AdminNotificationStoreData | null> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const res = await fetch(`${UPSTASH_URL}/get/stuvvy_admin_notifications_store`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.result) return null;
    return normalizeAdminNotifStore(JSON.parse(data.result));
  } catch {
    return null;
  }
}

async function saveToUpstash(store: AdminNotificationStoreData): Promise<void> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return;
  try {
    await fetch(`${UPSTASH_URL}/set/stuvvy_admin_notifications_store`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(JSON.stringify(store)),
    });
  } catch {}
}

async function fetchFromGist(): Promise<AdminNotificationStoreData | null> {
  const parsed = await fetchGistJsonFile<any>({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: ADMIN_NOTIF_GIST_FILE,
  });
  return parsed ? normalizeAdminNotifStore(parsed) : null;
}

async function syncToGist(store: AdminNotificationStoreData): Promise<boolean> {
  if (!GITHUB_TOKEN) return false;
  return enqueueGistWrite(GIST_ID, async () => {
    try {
      const res = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
        method: 'PATCH',
        headers: {
          'User-Agent': 'Stuvvy-App',
          Authorization: `token ${GITHUB_TOKEN}`,
          Accept: 'application/vnd.github.v3+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          files: {
            [ADMIN_NOTIF_GIST_FILE]: {
              content: JSON.stringify(store),
            },
          },
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  });
}

export async function getAdminNotificationStore(): Promise<AdminNotificationStoreData> {
  const upstash = await fetchFromUpstash();
  if (upstash) {
    globalThis.__stuvvyAdminNotifStore = upstash;
    return upstash;
  }

  const gist = await fetchFromGist();
  if (gist) {
    globalThis.__stuvvyAdminNotifStore = gist;
    try {
      fs.writeFileSync(TMP_ADMIN_NOTIF_PATH, JSON.stringify(gist, null, 2), 'utf-8');
    } catch {}
    return gist;
  }

  if (globalThis.__stuvvyAdminNotifStore) {
    return globalThis.__stuvvyAdminNotifStore;
  }

  for (const p of [TMP_ADMIN_NOTIF_PATH, REPO_ADMIN_NOTIF_PATH]) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
        const store = normalizeAdminNotifStore(parsed);
        globalThis.__stuvvyAdminNotifStore = store;
        return store;
      }
    } catch {}
  }

  const fresh = normalizeAdminNotifStore({});
  globalThis.__stuvvyAdminNotifStore = fresh;
  return fresh;
}

export async function saveAdminNotificationStore(store: AdminNotificationStoreData): Promise<void> {
  const retentionMs = Math.max(7, store.settings?.retentionDays || 90) * 24 * 60 * 60 * 1000;
  const cutoff = Date.now() - retentionMs;

  const trimmed: AdminNotificationStoreData = {
    ...store,
    adminNotifications: dedupeSameDayAdminExpiryList(
      store.adminNotifications.filter((n) => {
        const ts = Date.parse(n.createdAt);
        return Number.isNaN(ts) || ts >= cutoff;
      })
    ).slice(0, MAX_ADMIN_NOTIFS),
    executiveNotifications: store.executiveNotifications
      .filter((n) => {
        const ts = Date.parse(n.createdAt);
        return Number.isNaN(ts) || ts >= cutoff;
      })
      .slice(0, MAX_EXEC_NOTIFS),
    updatedAt: new Date().toISOString(),
    dailyExpirySent: normalizeAdminDailyLedger(store.dailyExpirySent),
    ...(store.lastExpiryCheckAt ? { lastExpiryCheckAt: store.lastExpiryCheckAt } : {}),
  };

  globalThis.__stuvvyAdminNotifStore = trimmed;
  const serialized = JSON.stringify(trimmed, null, 2);

  try {
    fs.writeFileSync(TMP_ADMIN_NOTIF_PATH, serialized, 'utf-8');
  } catch {}
  try {
    const dir = path.dirname(REPO_ADMIN_NOTIF_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(REPO_ADMIN_NOTIF_PATH, serialized, 'utf-8');
  } catch {}

  await Promise.all([saveToUpstash(trimmed), syncToGist(trimmed)]);
}

async function sendAdminEmailAlert(
  item: AdminNotificationItem,
  settings: AdminNotificationSettings
): Promise<'sent' | 'not_configured' | 'disabled' | 'failed'> {
  if (!settings.emailAlertsEnabled) return 'disabled';
  const recipients = (settings.adminEmails || []).filter((e) => e.includes('@'));
  if (recipients.length === 0) return 'not_configured';

  // Free option 1: Resend API if configured (free tier 100 emails/day, 3,000/month)
  const resendKey = process.env.RESEND_API_KEY || '';
  if (resendKey) {
    try {
      const fromAddr = process.env.RESEND_FROM_EMAIL || 'Stuvvy Operations <orders@stuvvy.in>';
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddr,
          to: recipients,
          subject: `[Stuvvy ${item.priority.toUpperCase()}] ${item.title}`,
          text: `${item.title}\n\n${item.message}\n\nCategory: ${ADMIN_CATEGORY_LABELS[item.category]}\nTime (IST): ${item.metadata?.submittedAtIst || item.createdAt}`,
        }),
      });
      if (res.ok) return 'sent';
    } catch {}
  }

  // Free option 2: Existing free Google Apps Script / custom email webhook
  const webhookUrl =
    process.env.ADMIN_EMAIL_WEBHOOK_URL ||
    process.env.CONTACT_WEBHOOK_URL ||
    process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL ||
    '';

  if (!webhookUrl) return 'not_configured';

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'stuvvy_admin_notification',
          recipients,
          category: item.category,
          priority: item.priority,
          title: item.title,
          message: item.message,
          metadata: item.metadata || {},
          createdAt: item.createdAt,
        }),
      });
      if (res.ok) return 'sent';
    } catch {}
  }
  return 'failed';
}

async function sendAdminBrowserPush(
  item: AdminNotificationItem,
  store: AdminNotificationStoreData
): Promise<'sent' | 'not_subscribed' | 'disabled' | 'failed'> {
  if (!store.settings.browserPushEnabled) return 'disabled';
  if (!store.adminPushSubscriptions || store.adminPushSubscriptions.length === 0) {
    return 'not_subscribed';
  }
  try {
    const custStore = await getNotificationStore();
    if (!custStore.vapidKeys?.publicKey || !custStore.vapidKeys?.privateKey) {
      return 'not_subscribed';
    }
    webpush.setVapidDetails(
      'mailto:orders@stuvvy.in',
      custStore.vapidKeys.publicKey,
      custStore.vapidKeys.privateKey
    );

    const payload = JSON.stringify({
      title: item.title,
      body: item.message,
      url: '/admin',
      category: item.category,
      tag: item.id,
    });

    let deliveredAny = false;
    const activeSubs: AdminPushSubscriptionRecord[] = [];
    for (const rec of store.adminPushSubscriptions) {
      try {
        await webpush.sendNotification(rec.subscription as any, payload);
        deliveredAny = true;
        activeSubs.push(rec);
      } catch (err: any) {
        if (err?.statusCode !== 410 && err?.statusCode !== 404) {
          activeSubs.push(rec);
        }
      }
    }
    store.adminPushSubscriptions = activeSubs;
    return deliveredAny ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

export interface DispatchAdminNotificationInput {
  category: AdminNotificationCategory;
  priority?: AdminNotificationPriority;
  title: string;
  message: string;
  createdBy?: 'customer' | 'driver' | 'admin' | 'system';
  dedupeKey?: string;
  metadata?: AdminNotificationMetadata;
}

export async function dispatchAdminNotification(
  input: DispatchAdminNotificationInput
): Promise<AdminNotificationItem | null> {
  const store = await getAdminNotificationStore();
  if (store.settings.enabledCategories?.[input.category] === false) {
    return null;
  }

  const now = new Date();
  const { dateIst, timeIstDisplay } = getCurrentIstDateTimeStrings(now);
  const dedupeKey = input.dedupeKey?.trim();
  const isDailyExpiryAlert = Boolean(
    (dedupeKey && dedupeKey.startsWith('admin-expiry-')) ||
      /^Plan Ends Today|^Plan Ends Tomorrow|^Plan Ending in 2 Days/i.test(input.title || '')
  );
  const cleanCustMob = (input.metadata?.customerMobile || '').replace(/\D/g, '').slice(-10);

  if (isDailyExpiryAlert && cleanCustMob) {
    if (hasAdminExpiryNotifForDate(store, dateIst, cleanCustMob)) {
      return null;
    }
  }

  // Duplicate prevention window (whole day / exact match for daily expiry alerts; 5 minutes otherwise)
  if (dedupeKey) {
    if (isDailyExpiryAlert) {
      const exactDup = store.adminNotifications.find((n) => n.dedupeKey === dedupeKey);
      if (exactDup) return null;
    } else {
      const fiveMinAgo = now.getTime() - 5 * 60 * 1000;
      const duplicate = store.adminNotifications.find(
        (n) => n.dedupeKey === dedupeKey && Date.parse(n.createdAt) >= fiveMinAgo
      );
      if (duplicate) return duplicate;
    }
  }

  if (isDailyExpiryAlert && cleanCustMob) {
    const ledger = normalizeAdminDailyLedger(store.dailyExpirySent);
    const list = new Set(ledger[dateIst] || []);
    list.add(cleanCustMob);
    ledger[dateIst] = Array.from(list);
    store.dailyExpirySent = ledger;
  }

  const item: AdminNotificationItem = {
    id: `ANOT-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    category: input.category,
    priority: input.priority || 'normal',
    title: input.title,
    message: input.message,
    read: false,
    createdBy: input.createdBy || 'system',
    createdAt: now.toISOString(),
    dateIst,
    dedupeKey,
    metadata: {
      ...(input.metadata || {}),
      submittedAtIst: input.metadata?.submittedAtIst || timeIstDisplay,
    },
    deliveryStatus: {
      inApp: 'delivered',
      push: 'not_subscribed',
      email: 'not_configured',
      attempts: 1,
      lastAttemptAt: now.toISOString(),
    },
  };

  store.adminNotifications.unshift(item);

  // Dispatch free push & email channels for high/urgent or enabled alerts
  const [pushStatus, emailStatus] = await Promise.all([
    sendAdminBrowserPush(item, store),
    item.priority === 'urgent' || item.priority === 'high' || item.category === 'enquiry' || item.category === 'complaint' || item.category === 'meal_pause'
      ? sendAdminEmailAlert(item, store.settings)
      : Promise.resolve(store.settings.emailAlertsEnabled ? ('not_configured' as const) : ('disabled' as const)),
  ]);

  item.deliveryStatus = {
    inApp: 'delivered',
    push: pushStatus,
    email: emailStatus,
    attempts: 1,
    lastAttemptAt: new Date().toISOString(),
  };

  await saveAdminNotificationStore(store);
  return item;
}

/**
 * Batch-dispatches daily plan-expiry admin notifications atomically in a single load/save,
 * strictly enforcing at most 1 notification per subscriber mobile per IST calendar day.
 */
export async function dispatchBulkAdminExpiryNotifications(
  inputs: DispatchAdminNotificationInput[],
  options?: { updateLastCheckAt?: boolean }
): Promise<AdminNotificationItem[]> {
  const store = await getAdminNotificationStore();
  const now = new Date();
  const { dateIst, timeIstDisplay } = getCurrentIstDateTimeStrings(now);
  const createdItems: AdminNotificationItem[] = [];
  const ledger = normalizeAdminDailyLedger(store.dailyExpirySent);
  const sentTodaySet = new Set<string>(ledger[dateIst] || []);

  if (store.settings.enabledCategories?.subscription !== false) {
    for (const input of inputs) {
      const cleanMob = (input.metadata?.customerMobile || '').replace(/\D/g, '').slice(-10);
      if (cleanMob) {
        if (sentTodaySet.has(cleanMob) || hasAdminExpiryNotifForDate(store, dateIst, cleanMob)) {
          continue;
        }
        sentTodaySet.add(cleanMob);
      }

      const item: AdminNotificationItem = {
        id: `ANOT-${Date.now()}-${createdItems.length}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        category: input.category,
        priority: input.priority || 'normal',
        title: input.title,
        message: input.message,
        read: false,
        createdBy: input.createdBy || 'system',
        createdAt: now.toISOString(),
        dateIst,
        dedupeKey: input.dedupeKey?.trim(),
        metadata: {
          ...(input.metadata || {}),
          submittedAtIst: input.metadata?.submittedAtIst || timeIstDisplay,
        },
        deliveryStatus: {
          inApp: 'delivered',
          push: 'not_subscribed',
          email: 'not_configured',
          attempts: 1,
          lastAttemptAt: now.toISOString(),
        },
      };

      store.adminNotifications.unshift(item);
      createdItems.push(item);

      const [pushStatus, emailStatus] = await Promise.all([
        sendAdminBrowserPush(item, store),
        item.priority === 'high' || item.priority === 'urgent'
          ? sendAdminEmailAlert(item, store.settings)
          : Promise.resolve(store.settings.emailAlertsEnabled ? ('not_configured' as const) : ('disabled' as const)),
      ]);
      item.deliveryStatus = {
        inApp: 'delivered',
        push: pushStatus,
        email: emailStatus,
        attempts: 1,
        lastAttemptAt: new Date().toISOString(),
      };
    }
  }

  let changed = createdItems.length > 0;
  if (createdItems.length > 0) {
    ledger[dateIst] = Array.from(sentTodaySet);
    store.dailyExpirySent = ledger;
  }
  if (options?.updateLastCheckAt) {
    store.lastExpiryCheckAt = now.toISOString();
    changed = true;
  }

  if (changed) {
    await saveAdminNotificationStore(store);
  }
  return createdItems;
}

export async function dispatchExecutiveNotification(input: {
  executiveId: string;
  category: ExecutiveNotificationCategory;
  priority?: AdminNotificationPriority;
  title: string;
  message: string;
  date?: string;
  mealSession?: 'Breakfast' | 'Lunch' | 'Dinner';
  customerName?: string;
  dedupeKey?: string;
}): Promise<ExecutiveNotificationItem | null> {
  if (!input.executiveId) return null;
  const store = await getAdminNotificationStore();
  const now = new Date();
  if (input.dedupeKey) {
    const recentCutoff = now.getTime() - 3 * 60 * 1000;
    const dup = store.executiveNotifications.find(
      (n) =>
        n.executiveId === input.executiveId &&
        n.dedupeKey === input.dedupeKey &&
        Date.parse(n.createdAt) >= recentCutoff
    );
    if (dup) return dup;
  }

  const item: ExecutiveNotificationItem = {
    id: `ENOT-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    executiveId: input.executiveId,
    category: input.category,
    priority: input.priority || 'normal',
    title: input.title,
    message: input.message,
    date: input.date,
    mealSession: input.mealSession,
    customerName: input.customerName,
    read: false,
    createdAt: now.toISOString(),
    dedupeKey: input.dedupeKey,
  };

  store.executiveNotifications.unshift(item);
  await saveAdminNotificationStore(store);
  return item;
}

export function filterAdminNotifications(
  items: AdminNotificationItem[],
  filters: {
    category?: string;
    dateIst?: string;
    query?: string;
    unreadOnly?: boolean;
  }
): AdminNotificationItem[] {
  const q = (filters.query || '').trim().toLowerCase();
  return (items || []).filter((item) => {
    if (filters.unreadOnly && item.read) return false;
    if (filters.category && filters.category !== 'ALL' && item.category !== filters.category) return false;
    if (filters.dateIst && item.dateIst !== filters.dateIst) return false;
    if (q) {
      const hay = `${item.title} ${item.message} ${item.metadata?.customerName || ''} ${item.metadata?.customerMobile || ''} ${item.metadata?.fullMessage || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Pure builder for Meal Pause / Resume Admin Notification payloads ensuring every required detail
 * (customer name, mobile, meals, start/end dates, total days, submission time, pause status) is included.
 */
export function buildMealPauseAdminNotificationPayload(params: {
  action: 'paused' | 'extended' | 'modified' | 'resumed' | 'cancelled';
  customerName: string;
  customerMobile: string;
  affectedDates: string[];
  pausedMealsByDate?: Record<string, string[]>;
  totalPausedDays: number;
  performedBy: 'customer' | 'admin' | 'system';
  submittedAtIst?: string;
}): DispatchAdminNotificationInput {
  const sortedDates = [...(params.affectedDates || [])].sort();
  const startDate = sortedDates[0] || '';
  const endDate = sortedDates[sortedDates.length - 1] || startDate;

  const mealSet = new Set<string>();
  for (const d of sortedDates) {
    for (const m of params.pausedMealsByDate?.[d] || []) {
      mealSet.add(m);
    }
  }
  const selectedMeals = mealSet.size > 0 ? Array.from(mealSet) : ['All Meals'];
  const mealText =
    selectedMeals.length >= 3 ? 'All Meals (Breakfast, Lunch, Dinner)' : selectedMeals.join(', ');

  const pauseStatusLabel =
    params.action === 'resumed'
      ? 'Resumed'
      : params.action === 'cancelled'
      ? 'Scheduled Pause Cancelled'
      : params.action === 'extended'
      ? 'Leave Extended'
      : params.action === 'modified'
      ? 'Pause Dates Modified'
      : 'Paused';

  const submittedAtIst = params.submittedAtIst || getCurrentIstDateTimeStrings().timeIstDisplay;
  const actionVerb =
    params.action === 'resumed'
      ? 'resumed'
      : params.action === 'cancelled'
      ? 'cancelled pause for'
      : params.action === 'extended'
      ? 'extended pause for'
      : params.action === 'modified'
      ? 'modified pause for'
      : 'paused';

  return {
    category: 'meal_pause',
    priority: 'high',
    createdBy: params.performedBy === 'admin' ? 'admin' : 'customer',
    title: `${params.action === 'resumed' || params.action === 'cancelled' ? 'Meals Resumed' : 'Meal Pause Request'} — ${params.customerName}`,
    message: `${params.customerName} (+91 ${params.customerMobile}) ${actionVerb} ${mealText} from ${startDate || 'N/A'} to ${endDate || 'N/A'} (${params.totalPausedDays} total paused day${params.totalPausedDays === 1 ? '' : 's'}). Status: ${pauseStatusLabel} • Submitted: ${submittedAtIst}.`,
    dedupeKey: `mp-${params.action}-${params.customerMobile}-${startDate}-${endDate}-${selectedMeals.join(',')}`,
    metadata: {
      customerName: params.customerName,
      customerMobile: params.customerMobile,
      selectedMeals,
      pauseStartDate: startDate,
      pauseEndDate: endDate,
      totalPausedDays: params.totalPausedDays,
      pauseStatus: pauseStatusLabel,
      submittedAtIst,
      targetScreen: 'customer-plans',
      targetDate: startDate,
    },
  };
}

export async function notifyAssignedExecutiveForCustomerChange(params: {
  customerName: string;
  customerMobile: string;
  category: ExecutiveNotificationCategory;
  title: string;
  message: string;
  date?: string;
  mealSession?: 'Breakfast' | 'Lunch' | 'Dinner';
}): Promise<void> {
  try {
    const [{ getSavedExecStore }, { areCustomerNamesMatching }] = await Promise.all([
      import('@/lib/deliveryExecutiveStorage'),
      import('@/utils/customerMatching'),
    ]);
    const execStore = await getSavedExecStore();
    const cleanMob = (params.customerMobile || '').replace(/\D/g, '').slice(-10);
    const assignment = Object.values(execStore.assignments || {}).find(
      (a) =>
        a.customerMobile === cleanMob &&
        (!params.customerName || areCustomerNamesMatching(a.customerName, params.customerName))
    );
    if (!assignment?.executiveId) return;
    await dispatchExecutiveNotification({
      executiveId: assignment.executiveId,
      category: params.category,
      priority: 'high',
      title: params.title,
      message: params.message,
      date: params.date,
      mealSession: params.mealSession,
      customerName: params.customerName,
      dedupeKey: `exec-${params.category}-${cleanMob}-${params.date || ''}-${params.title}`,
    });
  } catch {
    // non-fatal
  }
}
