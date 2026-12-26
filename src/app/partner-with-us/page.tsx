import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { PartnerWithUsSection } from '@/components/PartnerWithUsSection';
import { JsonLd } from '@/components/JsonLd';
import {
  buildPageMetadata,
  buildBreadcrumbSchema,
  STUVVY_KEYWORD_CLUSTERS,
} from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'Cloud Kitchen Franchise & Delivery Partner Program',
  description:
    'Collaborate with Stuvvy.in for Cloud Kitchen Franchise or location-based delivery partnerships across Coimbatore and Tamil Nadu. Apply online with or without existing FSSAI and track status live.',
  path: '/partner-with-us',
  keywords: [
    ...STUVVY_KEYWORD_CLUSTERS.businessAndPartner,
    'low investment cloud kitchen franchise Tamil Nadu',
    'home kitchen tie up Coimbatore',
  ],
});

export default function PartnerWithUsPage() {
  return (
    <CorporatePageShell activePath="/partner-with-us">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Partner / Franchise', path: '/partner-with-us' },
        ])}
      />
      <Suspense fallback={<div className="py-12 text-center text-xs font-bold text-[#525B55]">Loading partnership portal...</div>}>
        <PartnerWithUsSection />
      </Suspense>
    </CorporatePageShell>
  );
}
