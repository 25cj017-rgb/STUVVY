import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { EnquiryDepartment } from '../config/corporateConfig';

export interface CustomerEnquiryRecord {
  id: string;
  fullName: string;
  mobileNumber: string;
  email: string;
  department: EnquiryDepartment;
  subject: string;
  message: string;
  status: 'new' | 'in_review' | 'resolved';
  createdAt: string;
  updatedAt?: string;
}

export interface EnquiryStoreData {
  enquiries: CustomerEnquiryRecord[];
  updatedAt: string;
}

const REPO_ENQUIRY_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_customer_enquiries.json');
const TMP_ENQUIRY_PATH = path.join(os.tmpdir(), 'stuvvy_customer_enquiries.json');
const GIST_FILENAME = 'stuvvy_customer_enquiries.json';
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyEnquiryStore: EnquiryStoreData | undefined;
}

async function fetchEnquiriesFromCloud(): Promise<EnquiryStoreData | null> {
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
        if (parsed && Array.isArray(parsed.enquiries)) {
          return parsed as EnquiryStoreData;
        }
      }
    }
  } catch (err) {
    console.warn('Notice: Could not fetch enquiries from Gist:', err);
  }
  return null;
}

async function saveEnquiriesToCloud(store: EnquiryStoreData): Promise<boolean> {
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
    console.warn('Notice: Could not save enquiries to Gist:', err);
    return false;
  }
}

async function notifyWebhook(record: CustomerEnquiryRecord): Promise<boolean> {
  const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL || process.env.GOOGLE_ENQUIRY_WEBHOOK_URL || '';
  if (!webhookUrl) return false;
  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'customer_enquiry',
        ...record,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function getEnquiryStore(): Promise<EnquiryStoreData> {
  const cloud = await fetchEnquiriesFromCloud();
  if (cloud) {
    globalThis.__stuvvyEnquiryStore = cloud;
    try {
      fs.writeFileSync(TMP_ENQUIRY_PATH, JSON.stringify(cloud, null, 2), 'utf-8');
    } catch {}
    return cloud;
  }

  if (globalThis.__stuvvyEnquiryStore?.enquiries) {
    return globalThis.__stuvvyEnquiryStore;
  }

  for (const p of [TMP_ENQUIRY_PATH, REPO_ENQUIRY_PATH]) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
        if (parsed && Array.isArray(parsed.enquiries)) {
          globalThis.__stuvvyEnquiryStore = parsed;
          return parsed;
        }
      }
    } catch {}
  }

  return {
    enquiries: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function createCustomerEnquiry(input: {
  fullName: string;
  mobileNumber: string;
  email: string;
  department: EnquiryDepartment;
  subject: string;
  message: string;
}): Promise<{ saved: boolean; persistedCloud: boolean; webhookNotified: boolean; record: CustomerEnquiryRecord }> {
  const store = await getEnquiryStore();
  const nowIso = new Date().toISOString();
  const record: CustomerEnquiryRecord = {
    id: `ENQ-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    fullName: input.fullName.trim(),
    mobileNumber: input.mobileNumber.trim(),
    email: input.email.trim(),
    department: input.department,
    subject: input.subject.trim(),
    message: input.message.trim(),
    status: 'new',
    createdAt: nowIso,
  };

  const nextStore: EnquiryStoreData = {
    enquiries: [record, ...store.enquiries],
    updatedAt: nowIso,
  };

  const persistedCloud = await saveEnquiriesToCloud(nextStore);
  const webhookNotified = await notifyWebhook(record);

  let persistedLocal = false;
  try {
    fs.writeFileSync(TMP_ENQUIRY_PATH, JSON.stringify(nextStore, null, 2), 'utf-8');
    if (!process.env.VERCEL) {
      fs.writeFileSync(REPO_ENQUIRY_PATH, JSON.stringify(nextStore, null, 2), 'utf-8');
      persistedLocal = true;
    }
  } catch {}

  const saved = persistedCloud || webhookNotified || persistedLocal;
  if (saved) {
    globalThis.__stuvvyEnquiryStore = nextStore;
  }

  return {
    saved,
    persistedCloud,
    webhookNotified,
    record,
  };
}

export async function updateCustomerEnquiryStatus(
  id: string,
  status: 'new' | 'in_review' | 'resolved'
): Promise<{ saved: boolean; enquiries: CustomerEnquiryRecord[] }> {
  const store = await getEnquiryStore();
  const nowIso = new Date().toISOString();
  const updated = store.enquiries.map((e) =>
    e.id === id ? { ...e, status, updatedAt: nowIso } : e
  );
  const nextStore: EnquiryStoreData = {
    enquiries: updated,
    updatedAt: nowIso,
  };

  const persistedCloud = await saveEnquiriesToCloud(nextStore);
  let persistedLocal = false;
  try {
    fs.writeFileSync(TMP_ENQUIRY_PATH, JSON.stringify(nextStore, null, 2), 'utf-8');
    if (!process.env.VERCEL) {
      fs.writeFileSync(REPO_ENQUIRY_PATH, JSON.stringify(nextStore, null, 2), 'utf-8');
      persistedLocal = true;
    }
  } catch {}

  const saved = persistedCloud || persistedLocal;
  if (saved) {
    globalThis.__stuvvyEnquiryStore = nextStore;
  }
  return { saved, enquiries: updated };
}
