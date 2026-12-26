import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { PartnerWithUsSection } from '@/components/PartnerWithUsSection';

export const metadata: Metadata = {
  title: 'Partner or Franchise with Stuvvy • Cloud Kitchen Collaboration',
  description:
    'Collaborate with Stuvvy.in for Cloud Kitchen Franchise or Location-Based Delivery Partnerships across Tamil Nadu and Coimbatore. Apply online and track your application status live.',
};

export default function PartnerWithUsPage() {
  return (
    <CorporatePageShell activePath="/partner-with-us">
      <Suspense fallback={<div className="py-12 text-center text-xs font-bold text-[#525B55]">Loading partnership portal...</div>}>
        <PartnerWithUsSection />
      </Suspense>
    </CorporatePageShell>
  );
}
