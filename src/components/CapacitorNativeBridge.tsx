'use client';

import { useEffect } from 'react';

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: {
      StatusBar?: {
        setOverlaysWebView?: (opts: { overlay: boolean }) => Promise<void>;
        setBackgroundColor?: (opts: { color: string }) => Promise<void>;
        setStyle?: (opts: { style: 'DARK' | 'LIGHT' | 'DEFAULT' }) => Promise<void>;
      };
      SplashScreen?: {
        hide?: () => Promise<void>;
      };
      App?: {
        addListener?: (
          eventName: 'backButton',
          cb: (data: { canGoBack: boolean }) => void
        ) => Promise<{ remove: () => Promise<void> }> | { remove: () => void };
        exitApp?: () => Promise<void>;
      };
    };
  };
}

export const CapacitorNativeBridge: React.FC = () => {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as CapacitorWindow;
    const root = document.documentElement;
    const ua = navigator.userAgent || '';

    const isIOSDevice =
      /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isAndroidDevice = /Android/i.test(ua);

    if (isIOSDevice) root.classList.add('mobile-os-ios');
    if (isAndroidDevice) root.classList.add('mobile-os-android');

    const cap = win.Capacitor;
    const isNative = Boolean(cap?.isNativePlatform?.());
    if (!isNative) return;

    const platform = cap?.getPlatform?.() || (isIOSDevice ? 'ios' : isAndroidDevice ? 'android' : 'native');
    root.classList.add('capacitor-native');
    root.classList.add(`capacitor-${platform}`);

    const statusBar = cap?.Plugins?.StatusBar;
    if (statusBar) {
      statusBar.setOverlaysWebView?.({ overlay: platform === 'ios' }).catch(() => {});
      if (platform === 'android') {
        statusBar.setBackgroundColor?.({ color: '#183B2B' }).catch(() => {});
        statusBar.setStyle?.({ style: 'DARK' }).catch(() => {});
      } else if (platform === 'ios') {
        // Light webpage headers use dark text on iOS status bar
        statusBar.setStyle?.({ style: 'LIGHT' }).catch(() => {});
      }
    }

    cap?.Plugins?.SplashScreen?.hide?.().catch(() => {});

    let handlePromise: Promise<{ remove: () => Promise<void> }> | { remove: () => void } | undefined;
    if (platform === 'android' && cap?.Plugins?.App?.addListener) {
      handlePromise = cap.Plugins.App.addListener('backButton', ({ canGoBack }) => {
        if (window.location.hash && window.location.hash !== '#landing') {
          window.history.back();
        } else if (canGoBack && window.history.length > 1) {
          window.history.back();
        } else if (window.location.pathname !== '/') {
          window.history.back();
        } else {
          cap.Plugins?.App?.exitApp?.().catch(() => {});
        }
      });
    }

    return () => {
      if (handlePromise && typeof (handlePromise as any).then === 'function') {
        (handlePromise as Promise<{ remove: () => Promise<void> }>)
          .then((h) => h?.remove?.())
          .catch(() => {});
      } else if (handlePromise && typeof (handlePromise as any).remove === 'function') {
        (handlePromise as { remove: () => void }).remove();
      }
    };
  }, []);

  return null;
};
