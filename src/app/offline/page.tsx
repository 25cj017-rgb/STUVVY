import type { Metadata } from 'next';
import Link from 'next/link';
import { WifiOff, Home, Phone } from 'lucide-react';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';

export const metadata: Metadata = {
  title: 'Offline',
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main className="min-h-screen bg-[#FBF7EE] text-[#1A1F1C] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#E4D9C5] rounded-3xl p-8 text-center space-y-5 shadow-sm">
        <div className="w-16 h-16 rounded-2xl bg-[#ECFDF5] border border-[#BBF7D0] text-[#0F4F2B] flex items-center justify-center mx-auto">
          <WifiOff className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-[#0B261A]">You appear to be offline</h1>
          <p className="text-sm text-[#525B55] leading-relaxed">
            Reconnect to the internet to check live meal menus, pause dates, or manage your Stuvvy subscription.
          </p>
        </div>
        <div className="flex flex-col gap-3 pt-2">
          <Link
            href="/"
            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] font-bold text-sm inline-flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            <span>Retry Home</span>
          </Link>
          <a
            href={STUVVY_CORPORATE.departments.kitchen.phoneHref}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-[#0B261A] font-bold text-sm inline-flex items-center justify-center gap-2"
          >
            <Phone className="w-4 h-4" />
            <span>Kitchen Support: {STUVVY_CORPORATE.departments.kitchen.phoneDisplay}</span>
          </a>
        </div>
      </div>
    </main>
  );
}
