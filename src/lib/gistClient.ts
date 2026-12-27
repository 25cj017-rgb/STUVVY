/**
 * Shared Cloud JSON Store Client (`25cj017-rgb/stuvvy-data-store` Contents API + Gist fallback):
 * - Primary backend uses GitHub Contents API on the dedicated private `stuvvy-data-store` repo
 *   (`X-RateLimit-Resource: core` = 5,000 req/hr instead of Gist's 100/hr `gist_update` cap).
 * - Handles >1 MB files via Git Blob fallback (`git/blobs/{sha}`), per-file SHA caching,
 *   automatic 409/422 SHA-conflict refresh retries, and read fallback to the legacy Gist.
 */

interface CachedRawFile {
  data: any;
  fetchedAt: number;
}

interface CachedGistMeta {
  data: any;
  fetchedAt: number;
}

declare global {
  // eslint-disable-next-line no-var
  var __stuvvyGistMetaCache: Record<string, CachedGistMeta | undefined> | undefined;
  // eslint-disable-next-line no-var
  var __stuvvyGistMetaInFlight: Record<string, Promise<any> | undefined> | undefined;
  // eslint-disable-next-line no-var
  var __stuvvyGistRawCache: Record<string, CachedRawFile | undefined> | undefined;
  // eslint-disable-next-line no-var
  var __stuvvyRepoShaCache: Record<string, string | undefined> | undefined;
  // eslint-disable-next-line no-var
  var __stuvvyGistWriteQueues: Record<string, Promise<unknown> | undefined> | undefined;
}

const DATA_REPO = process.env.GITHUB_DATA_REPO || '25cj017-rgb/stuvvy-data-store';
const META_TTL_MS = 1200;

function getMetaCache() {
  if (!globalThis.__stuvvyGistMetaCache) globalThis.__stuvvyGistMetaCache = {};
  return globalThis.__stuvvyGistMetaCache;
}

function getMetaInFlight() {
  if (!globalThis.__stuvvyGistMetaInFlight) globalThis.__stuvvyGistMetaInFlight = {};
  return globalThis.__stuvvyGistMetaInFlight;
}

function getRawCache() {
  if (!globalThis.__stuvvyGistRawCache) globalThis.__stuvvyGistRawCache = {};
  return globalThis.__stuvvyGistRawCache;
}

function getShaCache() {
  if (!globalThis.__stuvvyRepoShaCache) globalThis.__stuvvyRepoShaCache = {};
  return globalThis.__stuvvyRepoShaCache;
}

function getWriteQueues() {
  if (!globalThis.__stuvvyGistWriteQueues) globalThis.__stuvvyGistWriteQueues = {};
  return globalThis.__stuvvyGistWriteQueues;
}

export function invalidateGistCache(gistId: string): void {
  if (gistId) {
    delete getMetaCache()[gistId];
    delete getMetaInFlight()[gistId];
  }
  const rawCache = getRawCache();
  for (const key of Object.keys(rawCache)) {
    delete rawCache[key];
  }
}

export function enqueueGistWrite<T>(queueKey: string, fn: () => Promise<T>): Promise<T> {
  const queues = getWriteQueues();
  const prev = queues[queueKey] || Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(async () => {
      invalidateGistCache(queueKey);
      try {
        return await fn();
      } finally {
        invalidateGistCache(queueKey);
      }
    });
  queues[queueKey] = next.catch(() => undefined);
  return next;
}

function buildGithubHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'User-Agent': 'Stuvvy-App',
    Accept: 'application/vnd.github.v3+json',
    'Cache-Control': 'no-cache, no-store',
    Pragma: 'no-cache',
  };
  if (token) headers['Authorization'] = `token ${token}`;
  return headers;
}

async function fetchRepoFileMeta(
  fileName: string,
  token?: string
): Promise<{ sha?: string; content?: string; status: number }> {
  if (!token) return { status: 401 };
  const safePath = encodeURIComponent(fileName);
  const res = await fetch(
    `https://api.github.com/repos/${DATA_REPO}/contents/data/${safePath}?t=${Date.now()}`,
    {
      headers: buildGithubHeaders(token),
      cache: 'no-store',
    }
  );
  if (!res.ok) return { status: res.status };
  const json = await res.json();
  const sha = typeof json?.sha === 'string' ? json.sha : undefined;
  if (sha) {
    getShaCache()[fileName] = sha;
  }

  let text: string | undefined;
  if (typeof json?.content === 'string' && json.content.trim().length > 0) {
    text = Buffer.from(json.content.replace(/\n/g, ''), 'base64').toString('utf8');
  } else if (sha) {
    const blobRes = await fetch(`https://api.github.com/repos/${DATA_REPO}/git/blobs/${sha}`, {
      headers: buildGithubHeaders(token),
      cache: 'no-store',
    });
    if (blobRes.ok) {
      const blobJson = await blobRes.json();
      if (typeof blobJson?.content === 'string' && blobJson.content.length > 0) {
        text = Buffer.from(blobJson.content.replace(/\n/g, ''), 'base64').toString('utf8');
      }
    }
  }
  return { sha, content: text, status: res.status };
}

export async function patchGistJsonFile(params: {
  gistId: string;
  token?: string;
  fileName: string;
  data: unknown;
}): Promise<boolean> {
  const { gistId, token, fileName, data } = params;
  if (!token || !fileName) return false;

  const serialized = typeof data === 'string' ? data : JSON.stringify(data);
  const parsedObj = typeof data === 'string' ? (() => { try { return JSON.parse(data); } catch { return data; } })() : data;
  const base64Content = Buffer.from(serialized, 'utf8').toString('base64');

  return enqueueGistWrite(`${DATA_REPO}:${fileName}`, async () => {
    const shaCache = getShaCache();
    const safePath = encodeURIComponent(fileName);

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        let sha = shaCache[fileName];
        if (!sha) {
          const meta = await fetchRepoFileMeta(fileName, token);
          sha = meta.sha;
        }

        const putRes = await fetch(
          `https://api.github.com/repos/${DATA_REPO}/contents/data/${safePath}`,
          {
            method: 'PUT',
            headers: {
              ...buildGithubHeaders(token),
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              message: `Update ${fileName}`,
              content: base64Content,
              ...(sha ? { sha } : {}),
            }),
          }
        );

        if (putRes.ok) {
          const putJson = await putRes.json().catch(() => null);
          const newSha = putJson?.content?.sha;
          if (typeof newSha === 'string') shaCache[fileName] = newSha;
          const rawCache = getRawCache();
          rawCache[`${gistId}:${fileName}`] = { data: parsedObj, fetchedAt: Date.now() };
          rawCache[`repo:${fileName}`] = { data: parsedObj, fetchedAt: Date.now() };
          return true;
        }

        const status = putRes.status;
        if (status === 409 || status === 422) {
          delete shaCache[fileName];
          const fresh = await fetchRepoFileMeta(fileName, token);
          if (fresh.sha) shaCache[fileName] = fresh.sha;
        } else {
          console.warn(`Data repo PUT failed (${fileName}) status=${status} attempt=${attempt + 1}`);
        }
      } catch (err) {
        console.warn(`Data repo PUT error (${fileName}) attempt=${attempt + 1}:`, err);
      }
      await new Promise((r) => setTimeout(r, 120 + attempt * 150));
    }

    // Fallback to legacy Gist if repo write failed
    if (gistId) {
      try {
        const res = await fetch(`https://api.github.com/gists/${gistId}`, {
          method: 'PATCH',
          headers: {
            ...buildGithubHeaders(token),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ files: { [fileName]: { content: serialized } } }),
        });
        if (res.ok) return true;
        console.warn(`Fallback Gist PATCH failed (${fileName}) status=${res.status}`);
      } catch {}
    }

    return false;
  });
}

async function fetchGistMetadata(gistId: string, token?: string, forceFresh?: boolean): Promise<any | null> {
  const metaCache = getMetaCache();
  const now = Date.now();
  if (!forceFresh) {
    const cached = metaCache[gistId];
    if (cached && now - cached.fetchedAt < META_TTL_MS) {
      return cached.data;
    }
  }

  const inFlight = getMetaInFlight();
  const activePromise = inFlight[gistId];
  if (!forceFresh && activePromise) {
    return activePromise;
  }

  const promise = (async () => {
    try {
      const res = await fetch(`https://api.github.com/gists/${gistId}?t=${Date.now()}`, {
        headers: buildGithubHeaders(token),
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const data = await res.json();
      metaCache[gistId] = { data, fetchedAt: Date.now() };
      return data;
    } catch {
      return null;
    } finally {
      delete inFlight[gistId];
    }
  })();

  if (!forceFresh) {
    inFlight[gistId] = promise;
  }
  return promise;
}

export async function fetchGistJsonFile<T = any>(params: {
  gistId: string;
  token?: string;
  fileName: string;
  forceFresh?: boolean;
}): Promise<T | null> {
  const { gistId, token, fileName, forceFresh } = params;
  if (!fileName) return null;

  const rawCache = getRawCache();
  const repoRawKey = `repo:${fileName}`;
  if (!forceFresh) {
    const cached = rawCache[repoRawKey] || rawCache[`${gistId}:${fileName}`];
    if (cached && Date.now() - cached.fetchedAt < META_TTL_MS) {
      return cached.data as T;
    }
  }

  // 1. Primary: Read from private GitHub data store repo (5,000 req/hr core rate limit)
  if (token) {
    try {
      const meta = await fetchRepoFileMeta(fileName, token);
      if (meta.content && meta.content.trim().length > 0) {
        const parsed = JSON.parse(meta.content) as T;
        rawCache[repoRawKey] = { data: parsed, fetchedAt: Date.now() };
        return parsed;
      }
    } catch (err) {
      console.warn(`Notice: Could not fetch ${fileName} from data store repo:`, err);
    }
  }

  // 2. Fallback: Legacy Gist read
  if (!gistId) return null;
  try {
    const data = await fetchGistMetadata(gistId, token, forceFresh);
    const file = data?.files?.[fileName];
    if (!file) return null;

    if (!file.truncated && typeof file.content === 'string' && file.content.trim().length > 0) {
      try {
        const parsed = JSON.parse(file.content) as T;
        rawCache[`${gistId}:${fileName}`] = { data: parsed, fetchedAt: Date.now() };
        return parsed;
      } catch {
        // Fallback to raw_url
      }
    }

    if (file.raw_url) {
      const rawRes = await fetch(file.raw_url, {
        headers: buildGithubHeaders(token),
        cache: 'no-store',
      });
      if (rawRes.ok) {
        const rawText = await rawRes.text();
        if (rawText && rawText.trim().length > 0) {
          const parsed = JSON.parse(rawText) as T;
          rawCache[`${gistId}:${fileName}`] = { data: parsed, fetchedAt: Date.now() };
          return parsed;
        }
      }
    }
  } catch (err) {
    console.warn(`Notice: Could not fetch Gist file ${fileName}:`, err);
  }

  return null;
}
