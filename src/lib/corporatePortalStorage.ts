import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export interface CorporateEmployeeItem {
  id: string;
  name: string;
  mobile: string;
  mealPlan: string;
  activeDaysThisMonth: number;
  pausedDaysThisMonth: number;
  status: 'active' | 'paused';
}

export interface CorporateGroupRecord {
  id: string;
  companyName: string;
  gstin?: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  locality: string;
  planTier: string;
  pricePerEmployee: number;
  billingCycleStartDisplay: string;
  billingCycleEndDisplay: string;
  employees: CorporateEmployeeItem[];
  status: 'active' | 'pending';
  createdAt: string;
}

export interface CorporateStoreData {
  groups: CorporateGroupRecord[];
  updatedAt: string;
}

const REPO_CORP_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_corporate_groups.json');
const TMP_CORP_PATH = path.join(os.tmpdir(), 'stuvvy_corporate_groups.json');
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyCorpStore: CorporateStoreData | undefined;
}

const DEFAULT_CORPORATE_GROUPS: CorporateGroupRecord[] = [
  {
    id: 'CORP-CBE-001',
    companyName: 'Saravanampatti Tech Park Meal Group (Template)',
    gstin: 'Unregistered / On Request',
    contactName: 'Corporate Operations Desk',
    contactPhone: '+91 8438714796',
    contactEmail: 'stuvvy.in@gmail.com',
    locality: 'Saravanampatti, Coimbatore',
    planTier: 'Corporate Bulk Lunch + Dinner Plan',
    pricePerEmployee: 2299,
    billingCycleStartDisplay: '01 Dec 2026',
    billingCycleEndDisplay: '30 Dec 2026',
    status: 'active',
    createdAt: '2026-12-01T09:00:00.000Z',
    employees: [
      {
        id: 'EMP-101',
        name: 'Working Professional Seat #1',
        mobile: '8438714796',
        mealPlan: 'Corporate Monthly',
        activeDaysThisMonth: 28,
        pausedDaysThisMonth: 2,
        status: 'active',
      },
      {
        id: 'EMP-102',
        name: 'Working Professional Seat #2',
        mobile: '9344795832',
        mealPlan: 'Corporate Monthly',
        activeDaysThisMonth: 30,
        pausedDaysThisMonth: 0,
        status: 'active',
      },
    ],
  },
];

export async function getCorporateStore(): Promise<CorporateStoreData> {
  if (globalThis.__stuvvyCorpStore) return globalThis.__stuvvyCorpStore;

  if (GIST_ID) {
    try {
      const headers: Record<string, string> = {
        'User-Agent': 'Stuvvy-App',
        Accept: 'application/vnd.github.v3+json',
      };
      if (GITHUB_TOKEN) headers['Authorization'] = `token ${GITHUB_TOKEN}`;
      const res = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
        headers,
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        const f = data?.files?.['stuvvy_corporate_groups.json'];
        if (f?.content) {
          const parsed = JSON.parse(f.content);
          if (parsed && Array.isArray(parsed.groups)) {
            globalThis.__stuvvyCorpStore = parsed;
            return parsed;
          }
        }
      }
    } catch {}
  }

  for (const p of [TMP_CORP_PATH, REPO_CORP_PATH]) {
    try {
      if (fs.existsSync(/*turbopackIgnore: true*/ p)) {
        const parsed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ p, 'utf8'));
        if (parsed && Array.isArray(parsed.groups)) {
          globalThis.__stuvvyCorpStore = parsed;
          return parsed;
        }
      }
    } catch {}
  }

  const seeded: CorporateStoreData = {
    groups: DEFAULT_CORPORATE_GROUPS,
    updatedAt: new Date().toISOString(),
  };
  globalThis.__stuvvyCorpStore = seeded;
  return seeded;
}

export async function saveCorporateStore(store: CorporateStoreData): Promise<void> {
  store.updatedAt = new Date().toISOString();
  globalThis.__stuvvyCorpStore = store;
  const json = JSON.stringify(store, null, 2);

  try {
    fs.writeFileSync(/*turbopackIgnore: true*/ TMP_CORP_PATH, json, 'utf8');
  } catch {}
  try {
    fs.writeFileSync(/*turbopackIgnore: true*/ REPO_CORP_PATH, json, 'utf8');
  } catch {}

  if (GIST_ID && GITHUB_TOKEN) {
    try {
      await fetch(`https://api.github.com/gists/${GIST_ID}`, {
        method: 'PATCH',
        headers: {
          'User-Agent': 'Stuvvy-App',
          Authorization: `token ${GITHUB_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          files: { 'stuvvy_corporate_groups.json': { content: json } },
        }),
      });
    } catch {}
  }
}
