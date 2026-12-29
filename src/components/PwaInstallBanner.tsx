'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Download, X } from 'lucide-react';

export const PwaInstallBanner: React.FC = () => {
  const pathname = usePathname() || '/';
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [dismissed, setDismissed] = useState(true);
  const [isLandingHash, setIsLandingHash] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Never prompt to "Install Web App" when running inside Capacitor Android/iOS app
    if ((window as any).Capacitor?.isNativePlatform?.()) return;

    // Register lightweight offline/shell Service Worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    // Auto-recover seamlessly if an open tab hits a stale Next.js deploy chunk error
    const handleStaleChunkRecover = (msg: string) => {
      if (
        !msg.includes('ChunkLoadError') &&
        !msg.includes('Loading chunk') &&
        !msg.includes('Failed to load chunk') &&
        !msg.includes('Failed to fetch dynamically imported module') &&
        !msg.includes('Importing a module script failed')
      ) {
        return;
      }
      try {
        const lastAt = Number(sessionStorage.getItem('stuvvy_chunk_reload_at') || '0');
        if (Date.now() - lastAt < 12000) return;
        sessionStorage.setItem('stuvvy_chunk_reload_at', String(Date.now()));
      } catch {}
      if (typeof caches !== 'undefined') {
        caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).finally(() => {
          window.location.reload();
        });
      } else {
        window.location.reload();
      }
    };
    const onWinError = (ev: ErrorEvent) => handleStaleChunkRecover(String(ev?.message || ''));
    const onUnhandledRej = (ev: PromiseRejectionEvent) =>
      handleStaleChunkRecover(String((ev?.reason && (ev.reason.message || ev.reason)) || ''));
    window.addEventListener('error', onWinError);
    window.addEventListener('unhandledrejection', onUnhandledRej);

    const syncHash = () => {
      const h = (window.location.hash || '').toLowerCase();
      setIsLandingHash(!h || h === '#hero');
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);

    try {
      if (sessionStorage.getItem('stuvvy_pwa_dismissed') === 'true') {
        return () => {
          window.removeEventListener('hashchange', syncHash);
          window.removeEventListener('error', onWinError);
          window.removeEventListener('unhandledrejection', onUnhandledRej);
        };
      }
    } catch {}

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setDismissed(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('error', onWinError);
      window.removeEventListener('unhandledrejection', onUnhandledRej);
    };
  }, []);

  // Only show gently on the public landing page & /app — never float over Checkout, Plans, Menu, Account, Executive, or Admin UI
  const allowPromptOnRoute = (pathname === '/' && isLandingHash) || pathname === '/app';
  if (dismissed || !deferredPrompt || !allowPromptOnRoute) return null;

  return (
    <div className="no-print hide-in-native-app fixed bottom-[calc(76px+env(safe-area-inset-bottom))] sm:bottom-5 right-3 left-3 sm:left-auto sm:w-[360px] z-40 bg-white/95 backdrop-blur-md text-[#1A3B2A] border border-[#BFE0CA] rounded-2xl p-3.5 shadow-xl flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <img
          src="/STUVVY-LOGO.jpeg"
          alt="Stuvvy"
          className="w-9 h-9 rounded-xl object-cover border border-[#E4DCCB] shrink-0"
        />
        <div className="min-w-0">
          <div className="text-xs font-extrabold leading-tight text-[#1A3B2A]">Install Stuvvy App</div>
          <div className="text-[11px] text-[#4D6155] truncate">
            Quick access to menus &amp; meal pauses
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={async () => {
            try {
              deferredPrompt.prompt();
              await deferredPrompt.userChoice;
            } catch {}
            setDismissed(true);
            setDeferredPrompt(null);
          }}
          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#F7D774] hover:bg-[#F2CA52] text-[#1A3B2A] border border-[#DFB642] font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setDismissed(true);
            try {
              sessionStorage.setItem('stuvvy_pwa_dismissed', 'true');
            } catch {}
          }}
          aria-label="Dismiss install prompt"
          className="min-w-[36px] min-h-[36px] rounded-xl text-[#4D6155] hover:text-[#1A3B2A] hover:bg-[#EFF7F1] flex items-center justify-center cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
