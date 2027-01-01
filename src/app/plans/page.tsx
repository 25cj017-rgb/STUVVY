import type { Metadata } from 'next';
import Link from 'next/link';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { PlansPageClient } from '@/components/PlansPageClient';
import { JsonLd } from '@/components/JsonLd';
import {
  buildPageMetadata,
  buildBreadcrumbSchema,
  getSubscriptionPlansSchema,
  STUVVY_KEYWORD_CLUSTERS,
} from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'Meal Subscription Plans (₹149 Daily to ₹2,499/mo & STUVVY PRO ₹5,699)',
  description:
    'Compare Stuvvy meal plans in Coimbatore: 1-Day Trial (₹149), Weekly (₹689), Monthly starting ₹1,399 (1 Meal) / ₹1,899 (2 Meals) / ₹2,499 (3 Meals), STUVVY PRO for gyms (₹5,699/mo • ₹237 Trial), and 3+1 Meal Pass.',
  path: '/plans',
  keywords: [
    ...STUVVY_KEYWORD_CLUSTERS.coreCommercial,
    '1399 monthly meal plan Coimbatore',
    '2499 tiffin subscription Coimbatore',
    'STUVVY PRO gym protein bowl plan price',
    'Stuvvy 3+1 meal pass',
  ],
});

export default function PlansPage() {
  return (
    <CorporatePageShell activePath="/plans">
      <JsonLd data={getSubscriptionPlansSchema()} />
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Meal Plans', path: '/plans' },
        ])}
      />
      <PlansPageClient />
      <div className="mt-8 text-center text-xs text-[#525B55]">
        Need help choosing a meal plan?{' '}
        <Link href="/contact-us" className="font-bold text-[#0B261A] underline">
          Contact our Kitchen Desk (+91 9344795832)
        </Link>
      </div>
    </CorporatePageShell>
  );
}
