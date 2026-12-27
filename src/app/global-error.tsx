'use client';

import React, { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const msg = String(error?.message || error?.name || '');
    const isChunk =
      msg.includes('ChunkLoadError') ||
      msg.includes('Loading chunk') ||
      msg.includes('Failed to fetch dynamically imported module') ||
      msg.includes('Importing a module script failed') ||
      msg.includes('error loading dynamically imported module');
    if (isChunk) {
      const lastAt = Number(sessionStorage.getItem('stuvvy_chunk_reload_at') || '0');
      if (Date.now() - lastAt > 10000) {
        try {
          sessionStorage.setItem('stuvvy_chunk_reload_at', String(Date.now()));
        } catch {}
        window.location.reload();
      }
    }
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#FBF7EE', color: '#0B261A', fontFamily: 'sans-serif' }}>
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              maxWidth: 420,
              width: '100%',
              background: '#fff',
              border: '1px solid #E4D9C5',
              borderRadius: 24,
              padding: 32,
            }}
          >
            <h1 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 8px' }}>
              Fresh Page Reload Needed
            </h1>
            <p style={{ fontSize: 13, color: '#525B55', margin: '0 0 20px', lineHeight: 1.5 }}>
              Stuvvy received a fresh update. Click reload to reconnect cleanly.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{
                  background: '#144D2E',
                  color: '#fff',
                  border: 0,
                  borderRadius: 12,
                  padding: '10px 20px',
                  fontSize: 13,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={() => reset()}
                style={{
                  background: '#F2E9D5',
                  color: '#0B261A',
                  border: '1px solid #E4D9C5',
                  borderRadius: 12,
                  padding: '10px 20px',
                  fontSize: 13,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
