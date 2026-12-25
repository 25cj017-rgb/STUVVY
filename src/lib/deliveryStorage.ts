import fs from 'fs';
import path from 'path';
import os from 'os';
import { areCustomerNamesMatching } from '@/utils/customerMatching';
import { enqueueGistWrite, fetchGistJsonFile, invalidateGistCache } from '@/lib/gistClient';

export interface DeliveryLogItem {
  id: string; // e.g. "LOG-2026-11-18-yamuna-9626531680-lunch"
  planKey?: string;
  date: string; // "2026-11-18"
  customerName: string;
  customerMobile: string;
  planName: string; // "Daily", "Weekly", "Monthly"
  deliveryAddress: string;
  locality?: string;
  mealSession: 'Breakfast' | 'Lunch' | 'Dinner';
  mealQuantity?: number;
  isManualEntry?: boolean;
  manualRecipientType?: 'subscriber' | 'external';
  manualOrderAmount?: number;
  status: 'delivered' | 'out_for_delivery' | 'pending' | 'not_received' | 'paused';
  deliveredAt?: string; // e.g. "12:35 PM"
  recipientNote?: string;
  issueReason?: string;
  markedBy: 'admin' | 'customer' | 'driver';
  updatedAt: string;
}

const PUBLIC_CSV_PATH = path.join(process.cwd(), 'public', 'stuvvy_delivery_orders.csv');
const REPO_LOGS_PATH = path.join(process.cwd(), 'src', 'data', 'delivery_logs.json');
const REPO_CSV_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_delivery_orders.csv');
const TMP_LOGS_PATH = path.join(os.tmpdir(), 'stuvvy_delivery_logs.json');
const TMP_CSV_PATH = path.join(os.tmpdir(), 'stuvvy_delivery_orders.csv');

const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || '';
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const UPSTASH_LOGS_KEY = 'stuvvy_delivery_logs_v1';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyDeliveryLogs: DeliveryLogItem[] | undefined;
  // eslint-disable-next-line no-var
  var __stuvvyDeliveryLastWriteAt: number | undefined;
  // eslint-disable-next-line no-var
  var __stuvvyDeliveryMutationQueue: Promise<unknown> | undefined;
}

function escapeCsvField(val: string | undefined): string {
  if (!val) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

export function syncExcelCsv(logs: DeliveryLogItem[]) {
  try {
    const headers = [
      'CUSTOMER NAME',
      'DATE',
      'STATUS',
      'MOBILE NUMBER',
      'SUBSCRIPTION PLAN',
      'MEAL SESSION',
      'DELIVERY ADDRESS',
      'DELIVERED TIME',
      'NOTES / ISSUE REASON'
    ];

    const rows = logs.map((l) => {
      let statusFormatted = 'PENDING';
      if (l.status === 'delivered') statusFormatted = 'DELIVERED';
      else if (l.status === 'not_received') statusFormatted = 'NOT DELIVERED';
      else if (l.status === 'paused') statusFormatted = 'CANCELED';
      else if (l.status === 'out_for_delivery') statusFormatted = 'OUT FOR DELIVERY';

      return [
        escapeCsvField(l.customerName),
        escapeCsvField(l.date),
        escapeCsvField(statusFormatted),
        escapeCsvField(l.customerMobile),
        escapeCsvField(l.planName),
        escapeCsvField(l.mealSession),
        escapeCsvField(l.deliveryAddress),
        escapeCsvField(l.deliveredAt || '-'),
        escapeCsvField(l.issueReason || l.recipientNote || '-')
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    try {
      fs.writeFileSync(TMP_CSV_PATH, csvContent, 'utf-8');
    } catch {}
    try {
      fs.writeFileSync(REPO_CSV_PATH, csvContent, 'utf-8');
    } catch {}
    try {
      fs.writeFileSync(PUBLIC_CSV_PATH, csvContent, 'utf-8');
    } catch {}
  } catch (err) {
    console.error('Error writing Excel CSV file:', err);
  }
}

export function generateSeedLogs(): DeliveryLogItem[] {
  return [
    {
      id: 'LOG-2026-11-05-9626531680',
      date: '2026-11-05',
      customerName: 'YAMUNA J N',
      customerMobile: '9626531680',
      planName: 'Monthly',
      deliveryAddress:
        'Cognizant Technology Solutions, Special Economic Zone (SEZ), Saravanampatti via Keeranatham, Coimbatore',
      locality: 'Saravanampatti',
      mealSession: 'Lunch',
      status: 'delivered',
      deliveredAt: '12:28 PM',
      recipientNote: 'Handed over at Cognizant SEZ Reception counter',
      markedBy: 'admin',
      updatedAt: '2026-11-05T12:28:14Z'
    },
    {
      id: 'LOG-2026-11-05-9444746064',
      date: '2026-11-05',
      customerName: 'SANJANA',
      customerMobile: '9444746064',
      planName: 'Daily',
      deliveryAddress: '2/712, teachers colony, NGGO COLONY Thudiyalur',
      locality: 'Thudiyalur',
      mealSession: 'Lunch',
      status: 'delivered',
      deliveredAt: '12:45 PM',
      recipientNote: 'Handed to customer at doorstep',
      markedBy: 'admin',
      updatedAt: '2026-11-05T12:45:00Z'
    }
  ];
}

// Fetch logs from Upstash Redis Cloud Store
export async function fetchLogsFromUpstash(): Promise<DeliveryLogItem[] | null> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const res = await fetch(`${UPSTASH_URL}/get/${UPSTASH_LOGS_KEY}`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.result) return null;
    const parsed = typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveLogsToUpstash(logs: DeliveryLogItem[]): Promise<boolean> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return false;
  try {
    const res = await fetch(`${UPSTASH_URL}/set/${UPSTASH_LOGS_KEY}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(logs),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function sortLogsByLatest(logs: DeliveryLogItem[]): DeliveryLogItem[] {
  return [...logs].sort(
    (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
  );
}

export function findLatestDeliveryLogForCustomer(
  logs: DeliveryLogItem[],
  query: {
    date: string;
    mobile?: string;
    name?: string;
    mealSession: 'Breakfast' | 'Lunch' | 'Dinner' | string;
    deliveryId?: string;
    planKey?: string;
  }
): DeliveryLogItem | undefined {
  const cleanMob = (query.mobile || '').replace(/\D/g, '').slice(-10);
  const candidates = logs.filter((l) => {
    if (l.date !== query.date) return false;
    if (query.deliveryId && l.id === query.deliveryId) return true;
    if (query.planKey && l.planKey && l.planKey !== query.planKey) return false;
    const lMob = (l.customerMobile || '').replace(/\D/g, '').slice(-10);
    if (!cleanMob || lMob !== cleanMob) return false;
    if (l.mealSession !== query.mealSession) return false;
    if (query.name && !areCustomerNamesMatching(l.customerName, query.name)) return false;
    return true;
  });
  if (candidates.length === 0) return undefined;
  return sortLogsByLatest(candidates)[0];
}

export function upsertDeliveryLogRecord(
  logs: DeliveryLogItem[],
  record: DeliveryLogItem
): DeliveryLogItem[] {
  const normMob = (record.customerMobile || '').replace(/\D/g, '').slice(-10);
  const filtered = logs.filter((l) => {
    if (l.id === record.id) return false;
    if (Boolean(l.isManualEntry) !== Boolean(record.isManualEntry)) return true;
    if (record.isManualEntry && l.isManualEntry && record.planKey && l.planKey && record.planKey !== l.planKey) {
      return true;
    }
    const lMob = (l.customerMobile || '').replace(/\D/g, '').slice(-10);
    const samePlanKey = !record.planKey || !l.planKey || record.planKey === l.planKey;
    const sameCustMeal =
      l.date === record.date &&
      lMob === normMob &&
      l.mealSession === record.mealSession &&
      samePlanKey &&
      areCustomerNamesMatching(l.customerName, record.customerName);
    return !sameCustMeal;
  });
  return [record, ...filtered];
}

export function deduplicateDeliveryLogs(logs: DeliveryLogItem[]): DeliveryLogItem[] {
  const sorted = sortLogsByLatest(logs);
  const kept: DeliveryLogItem[] = [];
  for (const item of sorted) {
    const normMob = (item.customerMobile || '').replace(/\D/g, '').slice(-10);
    const duplicate = kept.some((k) => {
      if (k.id === item.id) return true;
      if (Boolean(k.isManualEntry) !== Boolean(item.isManualEntry)) return false;
      if (item.isManualEntry && k.isManualEntry && item.planKey && k.planKey && item.planKey !== k.planKey) {
        return false;
      }
      if (k.date !== item.date || k.mealSession !== item.mealSession) return false;
      const kMob = (k.customerMobile || '').replace(/\D/g, '').slice(-10);
      if (!normMob || kMob !== normMob) return false;
      const samePlanKey = !item.planKey || !k.planKey || item.planKey === k.planKey;
      return samePlanKey && areCustomerNamesMatching(k.customerName, item.customerName);
    });
    if (!duplicate) {
      kept.push(item);
    }
  }
  return kept;
}

// Fetch logs from GitHub Gist Cloud Store (handles >1 MB truncated Gist responses via raw_url)
export async function fetchLogsFromCloud(forceFresh = false): Promise<DeliveryLogItem[] | null> {
  if (!GIST_ID) return null;
  const parsed = await fetchGistJsonFile<DeliveryLogItem[]>({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: 'stuvvy_delivery_logs.json',
    forceFresh,
  });
  return Array.isArray(parsed) ? parsed : null;
}

// Save logs to GitHub Gist Cloud Store (serialized via enqueueGistWrite with retry for transient collisions)
export async function saveLogsToCloud(logs: DeliveryLogItem[]): Promise<boolean> {
  if (!GIST_ID || !GITHUB_TOKEN) return false;
  const payloadBody = JSON.stringify({
    files: {
      'stuvvy_delivery_logs.json': {
        content: JSON.stringify(logs),
      },
    },
  });
  return enqueueGistWrite(GIST_ID, async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
          method: 'PATCH',
          headers: {
            'User-Agent': 'Stuvvy-App',
            Authorization: `token ${GITHUB_TOKEN}`,
            Accept: 'application/vnd.github.v3+json',
            'Content-Type': 'application/json',
          },
          body: payloadBody,
        });
        if (res.ok) return true;
        const retryable = [409, 429, 500, 502, 503, 504].includes(res.status);
        console.warn(`Delivery logs Gist PATCH failed status=${res.status} attempt=${attempt + 1}`);
        if (!retryable || attempt === 1) return false;
      } catch (err) {
        console.warn(`Notice: Could not save delivery logs to GitHub Gist attempt=${attempt + 1}:`, err);
        if (attempt === 1) return false;
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    return false;
  });
}

// Read logs with multi-layer persistence (Upstash -> Cloud Gist -> memory -> /tmp -> local file)
export async function getSavedLogs(options?: { forceFresh?: boolean }): Promise<DeliveryLogItem[]> {
  const forceFresh = Boolean(options?.forceFresh);
  // 1. Check Upstash Redis first (strongest immediate read-after-write consistency)
  const upstashLogs = await fetchLogsFromUpstash();
  if (upstashLogs && upstashLogs.length > 0) {
    const sorted = sortLogsByLatest(upstashLogs);
    globalThis.__stuvvyDeliveryLogs = sorted;
    try {
      fs.writeFileSync(TMP_LOGS_PATH, JSON.stringify(sorted, null, 2), 'utf-8');
    } catch {}
    return sorted;
  }

  // 2. Check cloud gist so all systems and browsers share persistent logs
  const cloudLogs = await fetchLogsFromCloud(forceFresh);
  if (cloudLogs && cloudLogs.length > 0) {
    const sorted = sortLogsByLatest(cloudLogs);
    globalThis.__stuvvyDeliveryLogs = sorted;
    try {
      fs.writeFileSync(TMP_LOGS_PATH, JSON.stringify(sorted, null, 2), 'utf-8');
    } catch {}
    return sorted;
  }

  // 3. In-memory cache
  if (Array.isArray(globalThis.__stuvvyDeliveryLogs) && globalThis.__stuvvyDeliveryLogs.length > 0) {
    return sortLogsByLatest(globalThis.__stuvvyDeliveryLogs);
  }

  // 4. Writable /tmp container file
  try {
    if (fs.existsSync(TMP_LOGS_PATH)) {
      const raw = fs.readFileSync(TMP_LOGS_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as DeliveryLogItem[];
      const sorted = sortLogsByLatest(parsed);
      globalThis.__stuvvyDeliveryLogs = sorted;
      return sorted;
    }
  } catch {}

  // 5. Repo fallback seed file
  try {
    if (fs.existsSync(REPO_LOGS_PATH)) {
      const raw = fs.readFileSync(REPO_LOGS_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as DeliveryLogItem[];
      const sorted = sortLogsByLatest(parsed);
      globalThis.__stuvvyDeliveryLogs = sorted;
      return sorted;
    }
  } catch {}

  const defaultLogs = generateSeedLogs();
  globalThis.__stuvvyDeliveryLogs = defaultLogs;
  return defaultLogs;
}

// Save logs across all storage layers. Fails loudly if configured remote persistence fails.
export async function saveLogs(logs: DeliveryLogItem[]): Promise<boolean> {
  const sorted = deduplicateDeliveryLogs(logs);
  const previousSnapshot = globalThis.__stuvvyDeliveryLogs;
  invalidateGistCache(GIST_ID);

  const remoteUpstashConfigured = Boolean(UPSTASH_URL && UPSTASH_TOKEN);
  const remoteGistConfigured = Boolean(GIST_ID && GITHUB_TOKEN);
  const remoteConfigured = remoteUpstashConfigured || remoteGistConfigured;

  const [upstashOk, cloudOk] = await Promise.all([
    saveLogsToUpstash(sorted).catch(() => false),
    saveLogsToCloud(sorted).catch(() => false),
  ]);

  if (remoteConfigured && !upstashOk && !cloudOk) {
    globalThis.__stuvvyDeliveryLogs = previousSnapshot;
    throw new Error('Could not save delivery update to cloud database. Please retry.');
  }

  globalThis.__stuvvyDeliveryLogs = sorted;
  globalThis.__stuvvyDeliveryLastWriteAt = Date.now();

  try {
    fs.writeFileSync(TMP_LOGS_PATH, JSON.stringify(sorted), 'utf-8');
  } catch {}
  try {
    const dir = path.dirname(REPO_LOGS_PATH);
    if (fs.existsSync(dir)) {
      fs.writeFileSync(REPO_LOGS_PATH, JSON.stringify(sorted), 'utf-8');
    }
  } catch {}

  syncExcelCsv(sorted);
  return true;
}

/**
 * Serializes delivery log read-modify-write mutations inside an async mutex queue.
 * Always reads fresh cloud state so concurrent mobile & laptop devices never overwrite each other.
 */
export function mutateDeliveryLogs<T>(
  mutator: (currentLogs: DeliveryLogItem[]) => Promise<{ nextLogs: DeliveryLogItem[]; result: T }> | { nextLogs: DeliveryLogItem[]; result: T },
  options?: { initialLogs?: DeliveryLogItem[] }
): Promise<T> {
  const prev = globalThis.__stuvvyDeliveryMutationQueue || Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(async () => {
      const baseLogs =
        options?.initialLogs && options.initialLogs.length > 0
          ? options.initialLogs
          : await getSavedLogs({ forceFresh: true });

      const { nextLogs, result } = await mutator(baseLogs);
      await saveLogs(nextLogs);
      return result;
    });
  globalThis.__stuvvyDeliveryMutationQueue = next.catch(() => undefined);
  return next;
}
