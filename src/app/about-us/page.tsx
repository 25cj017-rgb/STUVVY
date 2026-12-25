import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { AboutUsSection } from '@/components/AboutUsSection';

export const metadata: Metadata = {
  title: 'About Us • STUVVY.IN (Stuvvy Cloud Kitchen) — Coimbatore',
  description:
    'STUVVY.IN is a Coimbatore-based registered Cloud Kitchen (FSSAI Reg No: 22426558000927) serving healthy traditional South Indian home-style meal subscriptions since 25 October 2026.',
};

export default function AboutUsPage() {
  return (
    <CorporatePageShell activePath="/about-us">
      <AboutUsSection />
    </CorporatePageShell>
  );
}
