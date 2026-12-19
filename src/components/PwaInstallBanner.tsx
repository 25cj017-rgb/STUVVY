'use client';

import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

export const PwaInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Never prompt to "Install Web App" when running inside Capacitor Android/iOS app
    if ((window as any).Capacitor?.isNativePlatform?.()) return;

    // Register lightweight offline/shell Service Worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    try {
      if (sessionStorage.getItem('stuvvy_pwa_dismissed') === 'true') return;
    } catch {}

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setDismissed(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  if (dismissed || !deferredPrompt) return null;

  return (
    <div className="no-print hide-in-native-app fixed bottom-[calc(76px+env(safe-area-inset-bottom))] sm:bottom-5 right-3 left-3 sm:left-auto sm:w-[360px] z-40 bg-[#183B2B] text-white border border-[#C69A45]/40 rounded-2xl p-3.5 shadow-xl flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <img
          src="/STUVVY-LOGO.jpeg"
          alt="Stuvvy"
          className="w-9 h-9 rounded-xl object-cover border border-white/20 shrink-0"
        />
        <div className="min-w-0">
          <div className="text-xs font-extrabold leading-tight">Install Stuvvy App</div>
          <div className="text-[11px] text-[#EFECE4]/80 truncate">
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
          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#C69A45] text-[#183B2B] font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer"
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
          className="min-w-[36px] min-h-[36px] rounded-xl text-white/70 hover:text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
