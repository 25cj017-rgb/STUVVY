import fs from 'fs';
import path from 'path';
import os from 'os';
import type { SubscriptionTransferRecord } from '@/utils/transferUtils';

export interface TransferStoreData {
  transfers: SubscriptionTransferRecord[];
}

const REPO_STORE_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_transfers.json');
const TMP_STORE_PATH = path.join(os.tmpdir(), 'stuvvy_transfers.json');
const GIST_FILE = 'stuvvy_transfers.json';
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || '';
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyTransferStore: TransferStoreData | undefined;
}

async function fetchFromUpstash(): Promise<TransferStoreData | null> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const res = await fetch(`${UPSTASH_URL}/get/stuvvy_transfers_store`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.result) return null;
    const parsed = JSON.parse(data.result);
    if (parsed && Array.isArray(parsed.transfers)) {
      return { transfers: parsed.transfers };
    }
  } catch {
    // ignore
  }
  return null;
}

async function saveToUpstash(store: TransferStoreData): Promise<void> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return;
  try {
    await fetch(`${UPSTASH_URL}/set/stuvvy_transfers_store`, {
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

async function fetchFromGist(): Promise<TransferStoreData | null> {
  if (!GIST_ID) return null;
  try {
    const headers: Record<string, string> = {
      'User-Agent': 'Stuvvy-App',
      Accept: 'application/vnd.github.v3+json',
    };
    if (GITHUB_TOKEN) headers.Authorization = `token ${GITHUB_TOKEN}`;
    const res = await fetch(`https://api.github.com/gists/${GIST_ID}?t=${Date.now()}`, {
      headers,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.files?.[GIST_FILE]?.content;
    if (!content) return null;
    const parsed = JSON.parse(content);
    if (parsed && Array.isArray(parsed.transfers)) {
      return { transfers: parsed.transfers };
    }
  } catch {
    // ignore
  }
  return null;
}

async function saveToGist(store: TransferStoreData): Promise<void> {
  if (!GIST_ID || !GITHUB_TOKEN) return;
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
          [GIST_FILE]: {
            content: JSON.stringify(store, null, 2),
          },
        },
      }),
    });
  } catch {
    // ignore
  }
}

export async function getSavedTransfersStore(): Promise<TransferStoreData> {
  const upstash = await fetchFromUpstash();
  if (upstash) {
    globalThis.__stuvvyTransferStore = upstash;
    return upstash;
  }

  const gist = await fetchFromGist();
  if (gist) {
    globalThis.__stuvvyTransferStore = gist;
    return gist;
  }

  if (globalThis.__stuvvyTransferStore) {
    return globalThis.__stuvvyTransferStore;
  }

  for (const p of [TMP_STORE_PATH, REPO_STORE_PATH]) {
    try {
      if (fs.existsSync(/*turbopackIgnore: true*/ p)) {
        const parsed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ p, 'utf-8'));
        if (parsed && Array.isArray(parsed.transfers)) {
          const store: TransferStoreData = { transfers: parsed.transfers };
          globalThis.__stuvvyTransferStore = store;
          return store;
        }
      }
    } catch {
      // ignore
    }
  }

  const empty: TransferStoreData = { transfers: [] };
  globalThis.__stuvvyTransferStore = empty;
  return empty;
}

export async function saveTransfersStore(store: TransferStoreData): Promise<void> {
  const trimmed: TransferStoreData = {
    transfers: (store.transfers || []).slice(0, 300),
  };
  globalThis.__stuvvyTransferStore = trimmed;

  try {
    fs.writeFileSync(/*turbopackIgnore: true*/ TMP_STORE_PATH, JSON.stringify(trimmed), 'utf-8');
  } catch {
    // ignore
  }
  try {
    const dir = path.dirname(REPO_STORE_PATH);
    if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) {
      fs.mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true });
    }
    fs.writeFileSync(/*turbopackIgnore: true*/ REPO_STORE_PATH, JSON.stringify(trimmed, null, 2), 'utf-8');
  } catch {
    // ignore read-only deploy fs
  }

  await Promise.all([saveToUpstash(trimmed), saveToGist(trimmed)]);
}
