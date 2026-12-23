/**
 * Shared GitHub Gist JSON reader that automatically handles GitHub's ~1 MB Gist API
 * truncation (`file.truncated === true` or malformed partial `file.content`) by
 * fetching the un-truncated `file.raw_url`.
 */
export async function fetchGistJsonFile<T = any>(params: {
  gistId: string;
  token?: string;
  fileName: string;
}): Promise<T | null> {
  const { gistId, token, fileName } = params;
  if (!gistId || !fileName) return null;

  try {
    const headers: Record<string, string> = {
      'User-Agent': 'Stuvvy-App',
      Accept: 'application/vnd.github.v3+json',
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
    const file = data?.files?.[fileName];
    if (!file) return null;

    // GitHub sets truncated=true on large or multi-file Gists (>~1 MB combined).
    // Always fetch raw_url when truncated or when content is missing.
    if (!file.truncated && typeof file.content === 'string' && file.content.trim().length > 0) {
      try {
        return JSON.parse(file.content) as T;
      } catch {
        // Fallback to raw_url if partial content failed to parse
      }
    }

    if (file.raw_url) {
      const rawRes = await fetch(file.raw_url, {
        headers: token
          ? { 'User-Agent': 'Stuvvy-App', Authorization: `token ${token}` }
          : { 'User-Agent': 'Stuvvy-App' },
        cache: 'no-store',
      });
      if (rawRes.ok) {
        const rawText = await rawRes.text();
        if (rawText && rawText.trim().length > 0) {
          return JSON.parse(rawText) as T;
        }
      }
    }
  } catch (err) {
    console.warn(`Notice: Could not fetch Gist file ${fileName}:`, err);
  }

  return null;
}
