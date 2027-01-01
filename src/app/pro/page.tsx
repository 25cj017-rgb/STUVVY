import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { StuvvyProOrderClient } from '@/components/StuvvyProOrderClient';
import { JsonLd } from '@/components/JsonLd';
import {
  buildPageMetadata,
  buildBreadcrumbSchema,
  STUVVY_KEYWORD_CLUSTERS,
} from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'STUVVY PRO — Gym & Athlete Protein Bowls (₹237 Trial • ₹5,699/mo)',
  description:
    'Exclusive STUVVY PRO high-protein meal bowls for gyms, trainers, and gym enthusiasts in Coimbatore. Weekly 6 bowls/week (Sunday off or your choice) for ₹5,699/month or order a ₹237 Single Trial Bowl.',
  path: '/pro',
  keywords: [
    ...STUVVY_KEYWORD_CLUSTERS.coreCommercial,
    'STUVVY PRO',
    'gym protein bowl Coimbatore',
    'high protein meal subscription Coimbatore',
    '5699 protein bowl plan',
    '237 single protein bowl trial',
  ],
});

export default function StuvvyProPage() {
  return (
    <CorporatePageShell activePath="/pro">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Meal Plans', path: '/plans' },
          { name: 'STUVVY PRO', path: '/pro' },
        ])}
      />
      <StuvvyProOrderClient />
    </CorporatePageShell>
  );
}
