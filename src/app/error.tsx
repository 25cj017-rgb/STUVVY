'use client';

import React, { useEffect } from 'react';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    const msg = String(error?.message || '');
    const isChunkError =
      msg.includes('ChunkLoadError') ||
      msg.includes('Loading chunk') ||
      msg.includes('Failed to fetch dynamically imported module');
    if (isChunkError && typeof window !== 'undefined') {
      const key = 'stuvvy_chunk_reload_once';
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        window.location.reload();
      }
    }
  }, [error]);

  return (
    <div className="min-h-screen bg-[#FBF7EE] text-[#0B261A] flex items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-white border border-[#E4D9C5] rounded-3xl p-8 shadow-sm space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#FFF4E6] border border-[#D49B35]/40 text-[#7A1F28] mx-auto flex items-center justify-center font-black text-xl">
          !
        </div>
        <h1 className="text-xl font-extrabold font-heading">Session Refresh Needed</h1>
        <p className="text-xs sm:text-sm text-[#525B55] leading-relaxed">
          Your workspace paused after a background update. Reload cleanly to resume right where you left off.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-extrabold cursor-pointer"
          >
            Reload Workspace
          </button>
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-xl bg-[#F2E9D5] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#0B261A] text-xs font-extrabold cursor-pointer"
          >
            Try Again
          </button>
        </div>
      </div>
    </div>
  );
}
