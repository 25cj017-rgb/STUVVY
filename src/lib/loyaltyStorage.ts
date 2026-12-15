import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface LoyaltyRewardClaim {
  claimId: string;
  customerMobile: string;
  customerName: string;
  milestoneNumber: 4 | 8 | 12;
  earnedStarsAtClaim: number;
  status: 'claimed' | 'redeemed' | 'expired';
  claimedAt: string;
  validFrom: string;
  validUntil: string;
  verifiedByAdmin?: string;
  verifiedAt?: string;
  redeemedAt?: string;
}

export interface LoyaltyAuditEntry {
  id: string;
  customerMobile: string;
  customerName: string;
  action: 'reward_claimed' | 'admin_verified' | 'admin_redeemed' | 'admin_manual_adjustment';
  adminName?: string;
  reason: string;
  previousValue: string;
  newValue: string;
  timestamp: string;
}

export interface LoyaltyCustomerLedger {
  customerMobile: string;
  manualStarDelta: number;
  claims: LoyaltyRewardClaim[];
  updatedAt: string;
}

export interface LoyaltyStoreData {
  byMobile: Record<string, LoyaltyCustomerLedger>;
  auditLog: LoyaltyAuditEntry[];
  updatedAt: string;
}

const REPO_LOYALTY_PATH = path.join(/*turbopackIgnore: true*/ process.cwd(), 'src', 'data', 'stuvvy_loyalty_ledger.json');
const TMP_LOYALTY_PATH = path.join(/*turbopackIgnore: true*/ os.tmpdir(), 'stuvvy_loyalty_ledger.json');
const GIST_FILENAME = 'stuvvy_loyalty_ledger.json';
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyLoyaltyStore: LoyaltyStoreData | undefined;
}

export function normalizeLoyaltyMobile(mobile?: string): string {
  return String(mobile || '').replace(/\D/g, '').slice(-10);
}

async function fetchLoyaltyFromCloud(): Promise<LoyaltyStoreData | null> {
  if (!GIST_ID) return null;
  try {
    const headers: Record<string, string> = {
      'User-Agent': 'Stuvvy-App',
      Accept: 'application/vnd.github.v3+json',
    };
    if (GITHUB_TOKEN) {
      headers['Authorization'] = `token ${GITHUB_TOKEN}`;
    }
    const res = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      headers,
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      const file = data?.files?.[GIST_FILENAME];
      if (file?.content) {
        const parsed = JSON.parse(file.content);
        if (parsed && typeof parsed.byMobile === 'object') {
          return {
            byMobile: parsed.byMobile || {},
            auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
            updatedAt: parsed.updatedAt || new Date().toISOString(),
          };
        }
      }
    }
  } catch (err) {
    console.warn('Notice: Could not fetch loyalty ledger from Gist:', err);
  }
  return null;
}

async function saveLoyaltyToCloud(store: LoyaltyStoreData): Promise<boolean> {
  if (!GIST_ID || !GITHUB_TOKEN) return false;
  try {
    const res = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      method: 'PATCH',
      headers: {
        'User-Agent': 'Stuvvy-App',
        Authorization: `token ${GITHUB_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        files: {
          [GIST_FILENAME]: {
            content: JSON.stringify(store, null, 2),
          },
        },
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn('Notice: Could not save loyalty ledger to Gist:', err);
    return false;
  }
}

export async function getLoyaltyStore(): Promise<LoyaltyStoreData> {
  const cloud = await fetchLoyaltyFromCloud();
  if (cloud) {
    globalThis.__stuvvyLoyaltyStore = cloud;
    try {
      fs.writeFileSync(/*turbopackIgnore: true*/ TMP_LOYALTY_PATH, JSON.stringify(cloud, null, 2), 'utf-8');
    } catch {}
    return cloud;
  }

  if (globalThis.__stuvvyLoyaltyStore) {
    return globalThis.__stuvvyLoyaltyStore;
  }

  for (const p of [TMP_LOYALTY_PATH, REPO_LOYALTY_PATH]) {
    try {
      if (fs.existsSync(/*turbopackIgnore: true*/ p)) {
        const raw = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ p, 'utf-8'));
        if (raw && typeof raw.byMobile === 'object') {
          const store: LoyaltyStoreData = {
            byMobile: raw.byMobile || {},
            auditLog: Array.isArray(raw.auditLog) ? raw.auditLog : [],
            updatedAt: raw.updatedAt || new Date().toISOString(),
          };
          globalThis.__stuvvyLoyaltyStore = store;
          return store;
        }
      }
    } catch {}
  }

  return {
    byMobile: {},
    auditLog: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function persistLoyaltyStore(store: LoyaltyStoreData): Promise<{ saved: boolean; persistedCloud: boolean }> {
  store.updatedAt = new Date().toISOString();
  globalThis.__stuvvyLoyaltyStore = store;

  const persistedCloud = await saveLoyaltyToCloud(store);
  let persistedLocal = false;

  try {
    fs.writeFileSync(/*turbopackIgnore: true*/ TMP_LOYALTY_PATH, JSON.stringify(store, null, 2), 'utf-8');
    if (!process.env.VERCEL) {
      fs.writeFileSync(/*turbopackIgnore: true*/ REPO_LOYALTY_PATH, JSON.stringify(store, null, 2), 'utf-8');
      persistedLocal = true;
    }
  } catch {}

  return {
    saved: persistedCloud || persistedLocal || true,
    persistedCloud,
  };
}
