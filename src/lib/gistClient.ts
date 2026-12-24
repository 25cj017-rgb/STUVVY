/**
 * Shared GitHub Gist JSON reader/writer with:
 * - Single-flight deduplication + short TTL metadata/raw cache so parallel reads
 *   within a request don't hammer GitHub Gist API repeatedly.
 * - Automatic fallback to `file.raw_url` when GitHub sets `file.truncated = true` (>~1 MB Gist).
 * - Per-Gist serialized write queue (`enqueueGistWrite`) so concurrent PATCHes never collide.
 */

interface CachedGistMeta {
  data: any;
  fetchedAt: number;
}

interface CachedRawFile {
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
  var __stuvvyGistWriteQueues: Record<string, Promise<unknown> | undefined> | undefined;
}

const META_TTL_MS = 2500;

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

function getWriteQueues() {
  if (!globalThis.__stuvvyGistWriteQueues) globalThis.__stuvvyGistWriteQueues = {};
  return globalThis.__stuvvyGistWriteQueues;
}

export function invalidateGistCache(gistId: string): void {
  if (!gistId) return;
  delete getMetaCache()[gistId];
  delete getMetaInFlight()[gistId];
  const rawCache = getRawCache();
  for (const key of Object.keys(rawCache)) {
    if (key.startsWith(`${gistId}:`)) {
      delete rawCache[key];
    }
  }
}

export function enqueueGistWrite<T>(gistId: string, fn: () => Promise<T>): Promise<T> {
  const queues = getWriteQueues();
  const prev = queues[gistId] || Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(async () => {
      invalidateGistCache(gistId);
      try {
        return await fn();
      } finally {
        invalidateGistCache(gistId);
      }
    });
  queues[gistId] = next.catch(() => undefined);
  return next;
}

export async function patchGistJsonFile(params: {
  gistId: string;
  token?: string;
  fileName: string;
  data: unknown;
}): Promise<boolean> {
  const { gistId, token, fileName, data } = params;
  if (!gistId || !token || !fileName) return false;

  const payloadBody = JSON.stringify({
    files: {
      [fileName]: {
        content: typeof data === 'string' ? data : JSON.stringify(data),
      },
    },
  });

  return enqueueGistWrite(gistId, async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`https://api.github.com/gists/${gistId}`, {
          method: 'PATCH',
          headers: {
            'User-Agent': 'Stuvvy-App',
            Authorization: `token ${token}`,
            Accept: 'application/vnd.github.v3+json',
            'Content-Type': 'application/json',
          },
          body: payloadBody,
        });
        if (res.ok) return true;
        const retryable = [409, 429, 500, 502, 503, 504].includes(res.status);
        console.warn(`Gist PATCH failed (${fileName}) status=${res.status} attempt=${attempt + 1}`);
        if (!retryable || attempt === 1) return false;
      } catch (err) {
        console.warn(`Notice: Could not patch Gist file ${fileName} attempt=${attempt + 1}:`, err);
        if (attempt === 1) return false;
      }
      await new Promise((r) => setTimeout(r, 250));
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
      const headers: Record<string, string> = {
        'User-Agent': 'Stuvvy-App',
        Accept: 'application/vnd.github.v3+json',
        'Cache-Control': 'no-cache, no-store',
        Pragma: 'no-cache',
      };
      if (token) {
        headers['Authorization'] = `token ${token}`;
      }

      const res = await fetch(`https://api.github.com/gists/${gistId}?t=${Date.now()}`, {
        headers,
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
  if (!gistId || !fileName) return null;

  const rawKey = `${gistId}:${fileName}`;
  const rawCache = getRawCache();
  if (!forceFresh) {
    const cachedRaw = rawCache[rawKey];
    if (cachedRaw && Date.now() - cachedRaw.fetchedAt < META_TTL_MS) {
      return cachedRaw.data as T;
    }
  }

  try {
    const data = await fetchGistMetadata(gistId, token, forceFresh);
    const file = data?.files?.[fileName];
    if (!file) return null;

    // GitHub sets truncated=true on large or multi-file Gists (>~1 MB combined).
    // Always fetch raw_url when truncated or when content is missing.
    if (!file.truncated && typeof file.content === 'string' && file.content.trim().length > 0) {
      try {
        const parsed = JSON.parse(file.content) as T;
        rawCache[rawKey] = { data: parsed, fetchedAt: Date.now() };
        return parsed;
      } catch {
        // Fallback to raw_url if partial content failed to parse
      }
    }

    if (file.raw_url) {
      const rawHeaders: Record<string, string> = {
        'User-Agent': 'Stuvvy-App',
        'Cache-Control': 'no-cache, no-store',
        Pragma: 'no-cache',
      };
      if (token) rawHeaders['Authorization'] = `token ${token}`;
      const rawRes = await fetch(file.raw_url, {
        headers: rawHeaders,
        cache: 'no-store',
      });
      if (rawRes.ok) {
        const rawText = await rawRes.text();
        if (rawText && rawText.trim().length > 0) {
          const parsed = JSON.parse(rawText) as T;
          rawCache[rawKey] = { data: parsed, fetchedAt: Date.now() };
          return parsed;
        }
      }
    }
  } catch (err) {
    console.warn(`Notice: Could not fetch Gist file ${fileName}:`, err);
  }

  return null;
}
