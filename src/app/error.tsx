'use client';

import React, { useEffect } from 'react';

function isStaleBuildError(error: (Error & { digest?: string }) | null | undefined): boolean {
  const msg = String(error?.message || error?.name || '');
  return (
    msg.includes('ChunkLoadError') ||
    msg.includes('Loading chunk') ||
    msg.includes('Failed to load chunk') ||
    msg.includes('Loading CSS chunk') ||
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('Unable to preload CSS') ||
    msg.includes("Unexpected token '<'") ||
    msg.includes('Failed to find Server Action')
  );
}

async function performFreshReload() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem('stuvvy_chunk_reload_at', String(Date.now()));
  } catch {}
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
  } catch {}
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {}
  window.location.reload();
}

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const staleBuild = isStaleBuildError(error);

  useEffect(() => {
    console.error('[Stuvvy ErrorBoundary]', error);
    if (typeof window === 'undefined') return;
    if (staleBuild) {
      const lastAt = Number(sessionStorage.getItem('stuvvy_chunk_reload_at') || '0');
      if (Date.now() - lastAt > 8000) {
        performFreshReload();
      }
    }
  }, [error, staleBuild]);

  return (
    <div className="min-h-screen bg-[#FBF7EE] text-[#0B261A] flex items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-white border border-[#E4D9C5] rounded-3xl p-8 shadow-sm space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#FFF4E6] border border-[#D49B35]/40 text-[#7A1F28] mx-auto flex items-center justify-center font-black text-xl">
          !
        </div>
        <h1 className="text-xl font-extrabold font-heading">
          {staleBuild ? 'Fresh Page Reload Needed' : 'Quick Refresh Needed'}
        </h1>
        <p className="text-xs sm:text-sm text-[#525B55] leading-relaxed">
          {staleBuild
            ? 'Stuvvy just received an update. Tap reload below to switch smoothly to the latest version.'
            : 'A temporary display issue interrupted this screen. Tap Try Again or Reload Page to continue.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => performFreshReload()}
            className="px-5 py-2.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-extrabold cursor-pointer"
          >
            Reload Page
          </button>
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-xl bg-[#F2E9D5] hover:bg-[#E7DAC0] border border-[#E4D9C5] text-[#0B261A] text-xs font-extrabold cursor-pointer"
          >
            Try Again
          </button>
        </div>
      </div>
    </div>
  );
}
