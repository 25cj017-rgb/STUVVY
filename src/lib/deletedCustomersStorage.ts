import fs from 'fs';
import path from 'path';
import os from 'os';

export interface DeletedCustomerRecord {
  customerKey: string;
  name: string;
  mobile: string;
  deletedAt: string;
  deletedBy: string;
  reason?: string;
}

export interface DeletedCustomersStoreData {
  deleted: Record<string, DeletedCustomerRecord>;
}

const REPO_STORE_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_deleted_customers.json');
const TMP_STORE_PATH = path.join(os.tmpdir(), 'stuvvy_deleted_customers.json');

const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyDeletedCustomersStore: DeletedCustomersStoreData | undefined;
}

function normalizeMobile(m?: string): string {
  if (!m) return '';
  return m.replace(/\D/g, '').slice(-10);
}

function normalizeName(n?: string): string {
  if (!n) return '';
  return n.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function buildDeletedCustomerKey(name?: string, mobile?: string): string {
  const mob = normalizeMobile(mobile);
  const nm = normalizeName(name);
  if (mob && nm) return `${mob}::${nm}`;
  if (mob) return mob;
  return nm;
}

async function fetchFromCloud(): Promise<DeletedCustomersStoreData | null> {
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
      const file = data?.files?.['stuvvy_deleted_customers.json'];
      if (file && file.content) {
        const parsed = JSON.parse(file.content);
        if (parsed && typeof parsed === 'object') {
          return {
            deleted: parsed.deleted || {},
          };
        }
      }
    }
  } catch (err) {
    console.warn('Notice: Could not fetch deleted customers store from Gist:', err);
  }
  return null;
}

async function saveToCloud(store: DeletedCustomersStoreData): Promise<boolean> {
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
          'stuvvy_deleted_customers.json': {
            content: JSON.stringify(store, null, 2),
          },
        },
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn('Notice: Could not save deleted customers store to Gist:', err);
    return false;
  }
}

export async function getDeletedCustomersStore(): Promise<DeletedCustomersStoreData> {
  const cloud = await fetchFromCloud();
  if (cloud) {
    globalThis.__stuvvyDeletedCustomersStore = cloud;
    try {
      fs.writeFileSync(TMP_STORE_PATH, JSON.stringify(cloud, null, 2), 'utf-8');
    } catch {}
    return cloud;
  }

  if (globalThis.__stuvvyDeletedCustomersStore && typeof globalThis.__stuvvyDeletedCustomersStore === 'object') {
    return globalThis.__stuvvyDeletedCustomersStore;
  }

  try {
    if (fs.existsSync(TMP_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(TMP_STORE_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        const store: DeletedCustomersStoreData = { deleted: parsed.deleted || {} };
        globalThis.__stuvvyDeletedCustomersStore = store;
        return store;
      }
    }
  } catch {}

  try {
    if (fs.existsSync(REPO_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(REPO_STORE_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        const store: DeletedCustomersStoreData = { deleted: parsed.deleted || {} };
        globalThis.__stuvvyDeletedCustomersStore = store;
        return store;
      }
    }
  } catch {}

  const fresh: DeletedCustomersStoreData = { deleted: {} };
  globalThis.__stuvvyDeletedCustomersStore = fresh;
  return fresh;
}

export async function saveDeletedCustomersStore(store: DeletedCustomersStoreData): Promise<void> {
  globalThis.__stuvvyDeletedCustomersStore = store;
  const json = JSON.stringify(store, null, 2);

  try {
    fs.writeFileSync(TMP_STORE_PATH, json, 'utf-8');
  } catch {}

  try {
    fs.writeFileSync(REPO_STORE_PATH, json, 'utf-8');
  } catch {}

  await saveToCloud(store);
}

export async function markCustomerDeleted(params: {
  name: string;
  mobile: string;
  deletedBy?: string;
  reason?: string;
}): Promise<DeletedCustomerRecord> {
  const store = await getDeletedCustomersStore();
  const cleanMobile = normalizeMobile(params.mobile);
  const key = buildDeletedCustomerKey(params.name, cleanMobile) || cleanMobile || normalizeName(params.name);

  const record: DeletedCustomerRecord = {
    customerKey: key,
    name: params.name.trim(),
    mobile: cleanMobile,
    deletedAt: new Date().toISOString(),
    deletedBy: params.deletedBy || 'Admin',
    reason: params.reason || 'Deleted by Admin',
  };

  store.deleted[key] = record;
  // Also index by mobile-only when mobile exists if requested without separate family member ambiguity,
  // or keep exact composite key so family members sharing a mobile are protected unless both match.
  await saveDeletedCustomersStore(store);
  return record;
}

export async function restoreDeletedCustomer(params: {
  name?: string;
  mobile?: string;
  customerKey?: string;
}): Promise<{ restoredCount: number; store: DeletedCustomersStoreData }> {
  const store = await getDeletedCustomersStore();
  const cleanMobile = normalizeMobile(params.mobile);
  const cleanName = normalizeName(params.name);
  const targetKey = params.customerKey ? params.customerKey.trim() : '';

  let restoredCount = 0;
  for (const [k, rec] of Object.entries(store.deleted)) {
    const recMob = normalizeMobile(rec.mobile);
    const recName = normalizeName(rec.name);
    const keyMatches = Boolean(targetKey && (k === targetKey || rec.customerKey === targetKey));
    const identityMatches = Boolean(
      cleanMobile &&
        recMob === cleanMobile &&
        (!cleanName || !recName || recName === cleanName)
    );
    const nameOnlyMatches = Boolean(!cleanMobile && cleanName && recName === cleanName);

    if (keyMatches || identityMatches || nameOnlyMatches) {
      delete store.deleted[k];
      restoredCount++;
    }
  }

  if (restoredCount > 0) {
    await saveDeletedCustomersStore(store);
  }
  return { restoredCount, store };
}

export function isCustomerDeleted(
  deletedMap: Record<string, DeletedCustomerRecord>,
  name?: string,
  mobile?: string
): boolean {
  if (!deletedMap || Object.keys(deletedMap).length === 0) return false;
  const cleanMob = normalizeMobile(mobile);
  const cleanName = normalizeName(name);
  const compositeKey = buildDeletedCustomerKey(name, cleanMob);

  if (compositeKey && deletedMap[compositeKey]) return true;
  if (cleanMob && deletedMap[cleanMob]) return true;
  if (cleanName && deletedMap[cleanName]) return true;

  // Fallback check by scanning values if mobile matches and name matches (or deleted entry had no name)
  return Object.values(deletedMap).some((rec) => {
    const recMob = normalizeMobile(rec.mobile);
    const recName = normalizeName(rec.name);
    if (cleanMob && recMob === cleanMob) {
      if (!recName || !cleanName || recName === cleanName) return true;
    }
    return false;
  });
}
