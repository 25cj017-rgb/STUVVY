'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Smartphone,
  Download,
  CheckCircle2,
  BellRing,
  MapPin,
  PauseCircle,
  CreditCard,
  Share,
  MoreVertical,
  PlusSquare,
  ExternalLink,
  Apple,
  Play,
} from 'lucide-react';

const PLAY_STORE_URL = process.env.NEXT_PUBLIC_PLAY_STORE_URL || '';
const APP_STORE_URL = process.env.NEXT_PUBLIC_APP_STORE_URL || '';
const DIRECT_APK_URL = process.env.NEXT_PUBLIC_ANDROID_APK_URL || '';

export const GetAppClient: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [platform, setPlatform] = useState<'android' | 'ios' | 'desktop'>('desktop');
  const [isInstalled, setIsInstalled] = useState(false);
  const [installFeedback, setInstallFeedback] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/i.test(ua)) setPlatform('ios');
    else if (/Android/i.test(ua)) setPlatform('android');
    else setPlatform('desktop');

    if (
      (window as any).Capacitor?.isNativePlatform?.() ||
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as any).standalone === true
    ) {
      setIsInstalled(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const handleInstallNow = async () => {
    if (!deferredPrompt) {
      setInstallFeedback(
        platform === 'ios'
          ? 'In Safari, tap the Share button below and choose "Add to Home Screen".'
          : 'Open Chrome menu (⋮) in the top-right and tap "Install app" or "Add to Home screen".'
      );
      return;
    }

    try {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setIsInstalled(true);
        setInstallFeedback('Stuvvy App installed on your home screen!');
      }
      setDeferredPrompt(null);
    } catch {
      setInstallFeedback('Tap Chrome menu (⋮) → Install App to add Stuvvy to your home screen.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10 text-left">
      {/* HERO (100% LIGHT) */}
      <section className="bg-gradient-to-br from-[#EDF7F0] via-[#FAF8F2] to-[#FEF7E4] text-[#1A3B2A] rounded-3xl p-6 sm:p-10 border border-[#CBE2D3] shadow-sm grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#C6E1CF] text-[#8C5B12] text-[11px] font-black uppercase tracking-wider">
            <Smartphone className="w-3.5 h-3.5" />
            <span>Stuvvy Mobile App • Android &amp; iPhone</span>
          </div>

          <h1 className="font-heading text-3xl sm:text-4xl font-black text-[#144D2E] leading-tight">
            Get the Stuvvy App on Your Phone
          </h1>
          <p className="text-sm sm:text-base text-[#3F5C4B] leading-relaxed max-w-2xl">
            Manage daily meal pauses, track your delivery executive live on OpenStreetMap, receive Out for Delivery alerts, and access your 12-Star Digital Stuvvy Card in one tap.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {isInstalled ? (
              <span className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black">
                <CheckCircle2 className="w-4 h-4 text-[#227347]" />
                <span>Installed on This Device</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleInstallNow}
                className="px-5 py-3 rounded-2xl bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] text-[#1A3B2A] font-black text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>
                  {deferredPrompt
                    ? 'Install Stuvvy App Now (Free)'
                    : platform === 'ios'
                    ? 'How to Install on iPhone'
                    : 'Install on Android / Desktop'}
                </span>
              </button>
            )}

            {DIRECT_APK_URL && (
              <a
                href={DIRECT_APK_URL}
                className="px-4 py-3 rounded-2xl bg-white hover:bg-[#EFF7F1] border border-[#C6E1CF] text-[#1A3B2A] text-xs font-black inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4 text-[#227347]" />
                <span>Download Android APK</span>
              </a>
            )}
          </div>

          {installFeedback && (
            <div className="p-3 rounded-xl bg-white border border-[#C6E1CF] text-xs font-bold text-[#144D2E]">
              {installFeedback}
            </div>
          )}
        </div>

        <div className="md:col-span-4 flex justify-center">
          <div className="w-44 h-44 sm:w-52 sm:h-52 rounded-3xl bg-white p-3 shadow-2xl border-2 border-[#D49B35]/60 flex items-center justify-center">
            <img
              src="/icons/icon-512.png"
              alt="Stuvvy Mobile App Icon"
              className="w-full h-full object-contain rounded-2xl"
            />
          </div>
        </div>
      </section>

      {/* STORE & DIRECT INSTALL OPTIONS */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Android */}
        <div
          className={`bg-white rounded-3xl p-6 sm:p-7 border shadow-xs space-y-4 ${
            platform === 'android' ? 'border-[#82CAA0] ring-2 ring-[#0B261A]/10' : 'border-[#E4D9C5]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] flex items-center justify-center shrink-0">
                <Play className="w-5 h-5 fill-current" />
              </div>
              <div>
                <h2 className="font-heading text-lg font-black text-[#0B261A]">Android App</h2>
                <p className="text-xs text-[#6B726C] font-medium">
                  Works on all Android phones (Chrome &amp; Edge)
                </p>
              </div>
            </div>
            {PLAY_STORE_URL ? (
              <a
                href={PLAY_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[11px] font-black inline-flex items-center gap-1"
              >
                <span>Play Store</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-black uppercase">
                Instant Install Live
              </span>
            )}
          </div>

          <ol className="space-y-2.5 text-xs text-[#252820] pt-1">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                Open <strong>https://stuvvy.in</strong> in <strong>Google Chrome</strong> on your Android phone.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                Tap <strong>Install Stuvvy App</strong> at the bottom, or tap Chrome&apos;s{' '}
                <MoreVertical className="w-3.5 h-3.5 inline text-[#0B261A]" /> menu and select{' '}
                <strong>Install app / Add to Home screen</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                Open Stuvvy from your app drawer and tap the <strong>Alerts (🔔)</strong> bell to receive Out for Delivery notifications.
              </span>
            </li>
          </ol>
        </div>

        {/* Apple iOS */}
        <div
          className={`bg-white rounded-3xl p-6 sm:p-7 border shadow-xs space-y-4 ${
            platform === 'ios' ? 'border-[#82CAA0] ring-2 ring-[#0B261A]/10' : 'border-[#E4D9C5]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#F2E9D5] text-[#0B261A] border border-[#E4D9C5] flex items-center justify-center shrink-0">
                <Apple className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-heading text-lg font-black text-[#0B261A]">Apple iOS App</h2>
                <p className="text-xs text-[#6B726C] font-medium">
                  Works on iOS 16.4+ Safari with full push alerts
                </p>
              </div>
            </div>
            {APP_STORE_URL ? (
              <a
                href={APP_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[11px] font-black inline-flex items-center gap-1"
              >
                <span>App Store</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-black uppercase">
                Instant Install Live
              </span>
            )}
          </div>

          <ol className="space-y-2.5 text-xs text-[#252820] pt-1">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                Open <strong>https://stuvvy.in</strong> in <strong>Safari</strong> on your iPhone or iPad.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                Tap the <Share className="w-3.5 h-3.5 inline text-[#0B261A]" /> <strong>Share</strong> icon in Safari&apos;s toolbar and tap{' '}
                <PlusSquare className="w-3.5 h-3.5 inline text-[#0B261A]" /> <strong>Add to Home Screen</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                Launch Stuvvy from your iPhone Home Screen and tap <strong>Turn On Alerts</strong> inside the notification bell.
              </span>
            </li>
          </ol>
        </div>
      </section>

      {/* FEATURES */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            icon: <MapPin className="w-5 h-5 text-[#134E26]" />,
            title: 'Live Delivery Tracking',
            desc: 'Watch your assigned delivery executive route and ETA live in Delivery Logs.',
          },
          {
            icon: <BellRing className="w-5 h-5 text-[#D49B35]" />,
            title: 'Instant Meal Alerts',
            desc: 'Free push alerts for Out for Delivery, Delivered, Meal Pauses & Rewards.',
          },
          {
            icon: <PauseCircle className="w-5 h-5 text-[#7A1F28]" />,
            title: 'Meal-Wise Pause',
            desc: 'Pause Breakfast, Lunch, or Dinner individually with instant validity extension.',
          },
          {
            icon: <CreditCard className="w-5 h-5 text-[#0B261A]" />,
            title: '12-Star Stuvvy Card',
            desc: 'Track consecutive Monthly plans and claim your 4th-Month Free Meal Pass.',
          },
        ].map((f) => (
          <div key={f.title} className="bg-white rounded-2xl border border-[#E4D9C5] p-5 space-y-2">
            <div className="w-9 h-9 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] flex items-center justify-center">
              {f.icon}
            </div>
            <h3 className="font-heading text-sm font-black text-[#0B261A]">{f.title}</h3>
            <p className="text-xs text-[#525B55] leading-relaxed">{f.desc}</p>
          </div>
        ))}
      </section>

      <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-[#E4D9C5] text-xs">
        <span className="text-[#525B55]">
          Need help installing? Call Kitchen &amp; Customer Support at{' '}
          <a href="tel:+919344795832" className="font-black text-[#0B261A] underline">
            +91 9344795832
          </a>
        </span>
        <Link href="/menu" className="font-black text-[#0B261A] hover:underline">
          Browse 3-Day Menu →
        </Link>
      </div>
    </div>
  );
};
