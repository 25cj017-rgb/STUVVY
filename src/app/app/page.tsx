import type { Metadata } from 'next';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { GetAppClient } from '@/components/GetAppClient';

export const metadata: Metadata = {
  title: 'Get the Stuvvy App (Android & iOS) • Stuvvy',
  description:
    'Install the Stuvvy mobile app on Android or iPhone to track live meal deliveries, manage meal-wise pauses, and receive delivery notifications.',
};

export default function GetAppPage() {
  return (
    <div className="min-h-screen bg-[#F7F3E9] text-[#252820] flex flex-col">
      <SiteHeader activePath="/app" />
      <main className="flex-1 pb-20 lg:pb-0">
        <GetAppClient />
      </main>
      <SiteFooter />
      <MobileBottomNav />
    </div>
  );
}
