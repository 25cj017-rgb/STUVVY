import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fetchGistJsonFile, patchGistJsonFile } from './gistClient';
import {
  cleanIndianMobile,
  formatIstShortDate,
  PARTNER_STATUS_LABELS,
  toPublicPartnerTrackView,
  type PartnerApplicationRecord,
  type PartnerApplicationStatus,
  type PartnerPublicTrackView,
} from '@/utils/partnerTypes';

export interface PartnerStoreData {
  applications: PartnerApplicationRecord[];
  updatedAt: string;
}

const GIST_FILENAME = 'stuvvy_partner_applications.json';
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || '';
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const UPSTASH_KEY = 'stuvvy_partner_applications_store';
const TMP_PARTNER_PATH = path.join(os.tmpdir(), 'stuvvy_partner_applications.json');
const REPO_PARTNER_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_partner_applications.json');

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyPartnerStore: PartnerStoreData | undefined;
}

function normalizeStore(raw: any): PartnerStoreData {
  return {
    applications: Array.isArray(raw?.applications) ? raw.applications : [],
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

async function fetchFromUpstash(): Promise<PartnerStoreData | null> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const res = await fetch(`${UPSTASH_URL}/get/${UPSTASH_KEY}`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.result) return null;
    return normalizeStore(JSON.parse(data.result));
  } catch {
    return null;
  }
}

async function saveToUpstash(store: PartnerStoreData): Promise<boolean> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return false;
  try {
    const res = await fetch(`${UPSTASH_URL}/set/${UPSTASH_KEY}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(JSON.stringify(store)),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function getPartnerStore(): Promise<PartnerStoreData> {
  const upstash = await fetchFromUpstash();
  if (upstash) {
    globalThis.__stuvvyPartnerStore = upstash;
    return upstash;
  }

  if (GIST_ID) {
    const cloud = await fetchGistJsonFile<PartnerStoreData>({
      gistId: GIST_ID,
      token: GITHUB_TOKEN,
      fileName: GIST_FILENAME,
    });
    if (cloud && Array.isArray(cloud.applications)) {
      const normalized = normalizeStore(cloud);
      globalThis.__stuvvyPartnerStore = normalized;
      try {
        fs.writeFileSync(/*turbopackIgnore: true*/ TMP_PARTNER_PATH, JSON.stringify(normalized, null, 2), 'utf-8');
      } catch {}
      return normalized;
    }
  }

  if (globalThis.__stuvvyPartnerStore) {
    return globalThis.__stuvvyPartnerStore;
  }

  for (const p of [TMP_PARTNER_PATH, REPO_PARTNER_PATH]) {
    try {
      if (fs.existsSync(/*turbopackIgnore: true*/ p)) {
        const parsed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ p, 'utf-8'));
        if (parsed && Array.isArray(parsed.applications)) {
          const normalized = normalizeStore(parsed);
          globalThis.__stuvvyPartnerStore = normalized;
          return normalized;
        }
      }
    } catch {}
  }

  return {
    applications: [],
    updatedAt: new Date().toISOString(),
  };
}

async function persistPartnerStore(nextStore: PartnerStoreData): Promise<{
  saved: boolean;
  persistedCloud: boolean;
}> {
  const upstashSaved = await saveToUpstash(nextStore);
  const gistSaved = await patchGistJsonFile({
    gistId: GIST_ID,
    token: GITHUB_TOKEN,
    fileName: GIST_FILENAME,
    data: nextStore,
  });

  let localSaved = false;
  try {
    fs.writeFileSync(/*turbopackIgnore: true*/ TMP_PARTNER_PATH, JSON.stringify(nextStore, null, 2), 'utf-8');
    if (!process.env.VERCEL) {
      fs.writeFileSync(/*turbopackIgnore: true*/ REPO_PARTNER_PATH, JSON.stringify(nextStore, null, 2), 'utf-8');
      localSaved = true;
    }
  } catch {}

  const persistedCloud = upstashSaved || gistSaved;
  const saved = persistedCloud || localSaved;
  if (saved) {
    globalThis.__stuvvyPartnerStore = nextStore;
  }
  return { saved, persistedCloud };
}

function generatePartnerApplicationId(): string {
  const year = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
  }).format(new Date());
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const timeChunk = Date.now().toString(36).slice(-3).toUpperCase();
  return `STV-PTN-${year}-${timeChunk}${suffix}`;
}

export async function createPartnerApplication(
  input: Omit<
    PartnerApplicationRecord,
    'id' | 'status' | 'adminPublicNote' | 'adminInternalNote' | 'statusHistory' | 'createdAt' | 'updatedAt' | 'reviewedAt'
  >
): Promise<{
  saved: boolean;
  persistedCloud: boolean;
  record: PartnerApplicationRecord;
}> {
  const store = await getPartnerStore();
  const nowIso = new Date().toISOString();
  const record: PartnerApplicationRecord = {
    ...input,
    id: generatePartnerApplicationId(),
    status: 'submitted',
    adminPublicNote: '',
    adminInternalNote: '',
    statusHistory: [
      {
        status: 'submitted',
        updatedAt: nowIso,
        dateDisplay: formatIstShortDate(nowIso),
        note: 'Application received by Stuvvy Expansion Desk.',
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const nextStore: PartnerStoreData = {
    applications: [record, ...store.applications],
    updatedAt: nowIso,
  };

  const { saved, persistedCloud } = await persistPartnerStore(nextStore);
  return { saved, persistedCloud, record };
}

export async function updatePartnerApplicationReview(input: {
  id: string;
  status: PartnerApplicationStatus;
  adminPublicNote?: string;
  adminInternalNote?: string;
}): Promise<{
  saved: boolean;
  record?: PartnerApplicationRecord;
  applications: PartnerApplicationRecord[];
}> {
  const store = await getPartnerStore();
  const nowIso = new Date().toISOString();
  let updatedRecord: PartnerApplicationRecord | undefined;

  const updatedApps = store.applications.map((app) => {
    if (app.id !== input.id) return app;
    const statusChanged = app.status !== input.status;
    const publicNote =
      input.adminPublicNote !== undefined ? input.adminPublicNote.trim() : app.adminPublicNote;
    const internalNote =
      input.adminInternalNote !== undefined ? input.adminInternalNote.trim() : app.adminInternalNote;

    const nextHistory = statusChanged
      ? [
          ...(Array.isArray(app.statusHistory) ? app.statusHistory : []),
          {
            status: input.status,
            updatedAt: nowIso,
            dateDisplay: formatIstShortDate(nowIso),
            note: publicNote || PARTNER_STATUS_LABELS[input.status],
          },
        ]
      : Array.isArray(app.statusHistory)
      ? app.statusHistory
      : [];

    updatedRecord = {
      ...app,
      status: input.status,
      adminPublicNote: publicNote,
      adminInternalNote: internalNote,
      statusHistory: nextHistory,
      updatedAt: nowIso,
      reviewedAt: nowIso,
    };
    return updatedRecord;
  });

  if (!updatedRecord) {
    return { saved: false, applications: store.applications };
  }

  const nextStore: PartnerStoreData = {
    applications: updatedApps,
    updatedAt: nowIso,
  };

  const { saved } = await persistPartnerStore(nextStore);
  return {
    saved,
    record: updatedRecord,
    applications: updatedApps,
  };
}

export async function lookupPartnerApplicationForTracking(
  applicationId: string,
  mobileNumber: string
): Promise<PartnerPublicTrackView | null> {
  const cleanId = String(applicationId || '').trim().toUpperCase();
  const cleanMob = cleanIndianMobile(mobileNumber);
  if (!cleanId || cleanMob.length !== 10) return null;

  const store = await getPartnerStore();
  const match = store.applications.find(
    (app) => app.id.toUpperCase() === cleanId && cleanIndianMobile(app.mobileNumber) === cleanMob
  );

  return match ? toPublicPartnerTrackView(match) : null;
}
