import fs from 'fs';
import path from 'path';
import os from 'os';

export interface ExecutiveLocationRecord {
  executiveId: string;
  executiveName: string;
  executiveMobile: string;
  lat: number;
  lng: number;
  accuracy?: number;
  speed?: number | null;
  heading?: number | null;
  mealSession?: 'Breakfast' | 'Lunch' | 'Dinner';
  isSharing: boolean;
  source: 'browser' | 'traccar' | 'admin';
  updatedAt: string;
}

export interface LiveLocationStoreData {
  locations: Record<string, ExecutiveLocationRecord>; // keyed by executiveId
  lastCloudSyncAt?: number;
}

const REPO_LOC_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_live_locations.json');
const TMP_LOC_PATH = path.join(os.tmpdir(), 'stuvvy_live_locations.json');
const GIST_FILENAME = 'stuvvy_live_locations.json';

const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || '';
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyLiveLocationStore: LiveLocationStoreData | undefined;
  // eslint-disable-next-line no-var
  var __stuvvyLastLocGistWrite: number | undefined;
}

export const COIMBATORE_CENTER = { lat: 11.0168, lng: 76.9558, label: 'Coimbatore' };

export const COIMBATORE_ZONE_COORDS: Record<string, { lat: number; lng: number; label: string }> = {
  saravanampatti: { lat: 11.0797, lng: 77.0046, label: 'Saravanampatti' },
  keeranatham: { lat: 11.1066, lng: 77.0156, label: 'Keeranatham' },
  peelamedu: { lat: 11.0285, lng: 77.0029, label: 'Peelamedu' },
  thudiyalur: { lat: 11.0802, lng: 76.9415, label: 'Thudiyalur' },
  kuniyamuthur: { lat: 10.9612, lng: 76.9499, label: 'Kuniyamuthur' },
  'rs puram': { lat: 11.0086, lng: 76.9502, label: 'R.S. Puram' },
  'r.s. puram': { lat: 11.0086, lng: 76.9502, label: 'R.S. Puram' },
  gandhipuram: { lat: 11.0176, lng: 76.9674, label: 'Gandhipuram' },
  'saibaba colony': { lat: 11.0249, lng: 76.9463, label: 'Saibaba Colony' },
  singanallur: { lat: 11.0018, lng: 77.0285, label: 'Singanallur' },
  vadavalli: { lat: 11.0211, lng: 76.9061, label: 'Vadavalli' },
  'race course': { lat: 11.0005, lng: 76.9765, label: 'Race Course' },
  kalapatti: { lat: 11.0695, lng: 77.0371, label: 'Kalapatti' },
  ukkadam: { lat: 10.9897, lng: 76.9619, label: 'Ukkadam' },
  'town hall': { lat: 10.9963, lng: 76.9614, label: 'Town Hall' },
  'hope college': { lat: 11.0287, lng: 77.0185, label: 'Hope College' },
  ramanathapuram: { lat: 10.9958, lng: 76.9949, label: 'Ramanathapuram' },
  tatabad: { lat: 11.0215, lng: 76.9619, label: 'Tatabad' },
  'tidel park': { lat: 11.0315, lng: 77.0191, label: 'Tidel Park' },
  annur: { lat: 11.2335, lng: 77.1051, label: 'Annur' },
};

export function resolveCoimbatoreZoneCoord(address?: string, locality?: string) {
  const hay = `${locality || ''} ${address || ''}`.toLowerCase();
  for (const [key, coord] of Object.entries(COIMBATORE_ZONE_COORDS)) {
    if (hay.includes(key)) return coord;
  }
  return COIMBATORE_CENTER;
}

export function computeDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function estimateRiderEtaMinutes(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0.2) return 2;
  // Average urban two-wheeler speed ~24 km/h
  return Math.max(3, Math.round((distanceKm / 24) * 60));
}

export function getLocationFreshness(updatedAt?: string, isSharing?: boolean): 'live' | 'recent' | 'offline' {
  if (!isSharing || !updatedAt) return 'offline';
  const ageMs = Date.now() - new Date(updatedAt).getTime();
  if (!Number.isFinite(ageMs) || ageMs < 0) return 'live';
  if (ageMs <= 2 * 60 * 1000) return 'live';
  if (ageMs <= 20 * 60 * 1000) return 'recent';
  return 'offline';
}

async function fetchFromUpstash(): Promise<Record<string, ExecutiveLocationRecord> | null> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const res = await fetch(`${UPSTASH_URL}/hgetall/stuvvy_exec_locations`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    const raw = data?.result;
    if (!raw) return {};
    const out: Record<string, ExecutiveLocationRecord> = {};
    if (Array.isArray(raw)) {
      for (let i = 0; i < raw.length; i += 2) {
        try {
          out[raw[i]] = JSON.parse(raw[i + 1]);
        } catch {}
      }
    } else if (typeof raw === 'object') {
      for (const [k, v] of Object.entries(raw)) {
        try {
          out[k] = typeof v === 'string' ? JSON.parse(v) : (v as ExecutiveLocationRecord);
        } catch {}
      }
    }
    return out;
  } catch {
    return null;
  }
}

async function saveRecordToUpstash(record: ExecutiveLocationRecord): Promise<boolean> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return false;
  try {
    const res = await fetch(`${UPSTASH_URL}/hset/stuvvy_exec_locations`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ [record.executiveId]: JSON.stringify(record) }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function fetchFromGist(): Promise<LiveLocationStoreData | null> {
  if (!GIST_ID) return null;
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
      const file = data?.files?.[GIST_FILENAME];
      if (file?.content) {
        const parsed = JSON.parse(file.content);
        if (parsed && typeof parsed === 'object') {
          return { locations: parsed.locations || {} };
        }
      }
    }
  } catch {}
  return null;
}

async function saveToGist(store: LiveLocationStoreData): Promise<boolean> {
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
            content: JSON.stringify({ locations: store.locations }, null, 2),
          },
        },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function getLiveLocationsStore(): Promise<LiveLocationStoreData> {
  const upstash = await fetchFromUpstash();
  if (upstash) {
    const store: LiveLocationStoreData = { locations: upstash };
    globalThis.__stuvvyLiveLocationStore = store;
    return store;
  }

  const gist = await fetchFromGist();
  if (gist) {
    // Merge newer in-memory entries if within same warm instance
    const mem = globalThis.__stuvvyLiveLocationStore?.locations || {};
    const merged: Record<string, ExecutiveLocationRecord> = { ...gist.locations };
    for (const [k, rec] of Object.entries(mem)) {
      const existing = merged[k];
      if (!existing || new Date(rec.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
        merged[k] = rec;
      }
    }
    const store = { locations: merged };
    globalThis.__stuvvyLiveLocationStore = store;
    return store;
  }

  if (globalThis.__stuvvyLiveLocationStore) {
    return globalThis.__stuvvyLiveLocationStore;
  }

  for (const p of [TMP_LOC_PATH, REPO_LOC_PATH]) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
        if (parsed && typeof parsed === 'object') {
          const store: LiveLocationStoreData = { locations: parsed.locations || {} };
          globalThis.__stuvvyLiveLocationStore = store;
          return store;
        }
      }
    } catch {}
  }

  const fresh: LiveLocationStoreData = { locations: {} };
  globalThis.__stuvvyLiveLocationStore = fresh;
  return fresh;
}

export async function saveExecutiveLocation(
  record: ExecutiveLocationRecord,
  options?: { forceSync?: boolean }
): Promise<LiveLocationStoreData> {
  const store = await getLiveLocationsStore();
  store.locations[record.executiveId] = record;
  globalThis.__stuvvyLiveLocationStore = store;

  const json = JSON.stringify({ locations: store.locations }, null, 2);
  try {
    fs.writeFileSync(TMP_LOC_PATH, json, 'utf-8');
  } catch {}
  try {
    fs.writeFileSync(REPO_LOC_PATH, json, 'utf-8');
  } catch {}

  if (UPSTASH_URL && UPSTASH_TOKEN) {
    await saveRecordToUpstash(record);
  } else {
    // Throttle Gist writes to once every 10 seconds unless stopping/starting sharing
    const now = Date.now();
    const lastWrite = globalThis.__stuvvyLastLocGistWrite || 0;
    if (options?.forceSync || now - lastWrite >= 10000) {
      globalThis.__stuvvyLastLocGistWrite = now;
      await saveToGist(store);
    }
  }

  return store;
}
