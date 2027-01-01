import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { DirectRegistrationFormClient } from '@/components/DirectRegistrationFormClient';
import { buildPageMetadata, STUVVY_KEYWORD_CLUSTERS } from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'Direct Subscription Registration Form • Stuvvy.in Coimbatore',
  description:
    'Register directly on Stuvvy.in for Daily, Weekly, Monthly, 3+1 Meal Pass, or STUVVY PRO protein bowls in Coimbatore with instant UPI payment verification.',
  path: '/register',
  keywords: [
    ...STUVVY_KEYWORD_CLUSTERS.coreCommercial,
    'Stuvvy registration form',
    'Coimbatore meal subscription signup',
  ],
});

export default function RegisterPage() {
  return (
    <CorporatePageShell activePath="/register">
      <Suspense fallback={<div className="py-12 text-center text-xs font-bold text-[#525B55]">Loading registration form...</div>}>
        <DirectRegistrationFormClient />
      </Suspense>
    </CorporatePageShell>
  );
}
