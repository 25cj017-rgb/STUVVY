import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { AboutUsSection } from '@/components/AboutUsSection';

export const metadata: Metadata = {
  title: 'About Us • STUVVY — A Taste of Home, A Habit of Healthy Living',
  description:
    'Learn how Stuvvy started on 25 October 2026 in Coimbatore, Tamil Nadu to bring traditional South Indian home-style food and meal subscriptions to everyday life. FSSAI Reg No: 22426558000927.',
};

export default function AboutUsPage() {
  return (
    <CorporatePageShell activePath="/about-us">
      <AboutUsSection />
    </CorporatePageShell>
  );
}
