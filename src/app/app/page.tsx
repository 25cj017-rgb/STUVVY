import type { Metadata } from 'next';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { GetAppClient } from '@/components/GetAppClient';
import { JsonLd } from '@/components/JsonLd';
import { buildPageMetadata, buildBreadcrumbSchema, SEO_BASE_URL } from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'Get the Stuvvy Mobile App (Android & iOS)',
  description:
    'Install the Stuvvy meal subscription app on Android or iPhone to track live Coimbatore food deliveries, pause individual meals, view referrals, and get delivery alerts.',
  path: '/app',
  keywords: ['Stuvvy mobile app', 'Stuvvy tiffin tracking app', 'Coimbatore meal app'],
});

export default function GetAppPage() {
  const appSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Stuvvy Home-Style Meals',
    operatingSystem: 'Android, iOS, Web',
    applicationCategory: 'FoodAndDrinkApplication',
    url: `${SEO_BASE_URL}/app`,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'INR',
    },
  };

  return (
    <div className="min-h-dvh bg-[#F2E9D5] text-[#252820] flex flex-col safe-x">
      <JsonLd data={appSchema} />
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Get Mobile App', path: '/app' },
        ])}
      />
      <SiteHeader activePath="/app" />
      <main className="flex-1 pb-20 lg:pb-0">
        <GetAppClient />
      </main>
      <SiteFooter />
      <MobileBottomNav />
    </div>
  );
}
