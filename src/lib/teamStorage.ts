import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_TEAM_MEMBERS, TeamMemberProfile } from '../config/corporateConfig';

export { DEFAULT_TEAM_MEMBERS, type TeamMemberProfile };

export interface TeamStoreData {
  members: TeamMemberProfile[];
  updatedAt: string;
}

const REPO_TEAM_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_team_profiles.json');
const TMP_TEAM_PATH = path.join(os.tmpdir(), 'stuvvy_team_profiles.json');
const GIST_FILENAME = 'stuvvy_team_profiles.json';
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyTeamStore: TeamStoreData | undefined;
}

async function fetchTeamFromCloud(): Promise<TeamStoreData | null> {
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
        if (parsed && Array.isArray(parsed.members) && parsed.members.length > 0) {
          return parsed as TeamStoreData;
        }
      }
    }
  } catch (err) {
    console.warn('Notice: Could not fetch team profiles from Gist:', err);
  }
  return null;
}

async function saveTeamToCloud(store: TeamStoreData): Promise<boolean> {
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
    console.warn('Notice: Could not save team profiles to Gist:', err);
    return false;
  }
}

export async function getTeamProfiles(): Promise<TeamStoreData> {
  const cloud = await fetchTeamFromCloud();
  if (cloud) {
    globalThis.__stuvvyTeamStore = cloud;
    try {
      fs.writeFileSync(TMP_TEAM_PATH, JSON.stringify(cloud, null, 2), 'utf-8');
    } catch {}
    return cloud;
  }

  if (globalThis.__stuvvyTeamStore?.members?.length) {
    return globalThis.__stuvvyTeamStore;
  }

  for (const p of [TMP_TEAM_PATH, REPO_TEAM_PATH]) {
    try {
      if (fs.existsSync(p)) {
        const raw = JSON.parse(fs.readFileSync(p, 'utf-8'));
        if (raw && Array.isArray(raw.members) && raw.members.length > 0) {
          globalThis.__stuvvyTeamStore = raw;
          return raw;
        }
      }
    } catch {}
  }

  const fallback: TeamStoreData = {
    members: DEFAULT_TEAM_MEMBERS,
    updatedAt: '2026-10-25T00:00:00.000Z',
  };
  return fallback;
}

export async function saveTeamProfiles(members: TeamMemberProfile[]): Promise<{ saved: boolean; persistedCloud: boolean; store: TeamStoreData }> {
  const cleanMembers: TeamMemberProfile[] = members.map((m, idx) => ({
    id: (m.id || `member-${idx + 1}`).trim(),
    name: (m.name || '').trim(),
    designation: (m.designation || '').trim(),
    photoUrl: (m.photoUrl || '').trim() || DEFAULT_TEAM_MEMBERS[idx]?.photoUrl || '/team/manikandan-ravichandran.jpg',
    bioParagraphs: Array.isArray(m.bioParagraphs) ? m.bioParagraphs.map((b) => b.trim()).filter(Boolean) : [],
    highlightsTitle: (m.highlightsTitle || 'Areas of Responsibility').trim(),
    highlights: Array.isArray(m.highlights) ? m.highlights.map((h) => h.trim()).filter(Boolean) : [],
    quoteTitle: m.quoteTitle?.trim() || undefined,
    quote: m.quote?.trim() || undefined,
    updatedAt: new Date().toISOString(),
  }));

  const store: TeamStoreData = {
    members: cleanMembers,
    updatedAt: new Date().toISOString(),
  };

  globalThis.__stuvvyTeamStore = store;
  const persistedCloud = await saveTeamToCloud(store);
  let persistedLocal = false;

  try {
    fs.writeFileSync(TMP_TEAM_PATH, JSON.stringify(store, null, 2), 'utf-8');
    if (!process.env.VERCEL) {
      fs.writeFileSync(REPO_TEAM_PATH, JSON.stringify(store, null, 2), 'utf-8');
      persistedLocal = true;
    }
  } catch {}

  return {
    saved: persistedCloud || persistedLocal,
    persistedCloud,
    store,
  };
}
