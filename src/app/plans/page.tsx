import type { Metadata } from 'next';
import Link from 'next/link';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { PlansPageClient } from '@/components/PlansPageClient';

export const metadata: Metadata = {
  title: 'Plans & Pricing • STUVVY Meal Subscriptions',
  description:
    'Explore Stuvvy’s Daily (Rs. 149), Weekly (Rs. 689), Monthly (Rs. 2,499), and 3+1 Meal Pass (Rs. 7,999) subscriptions in Coimbatore.',
};

export default function PlansPage() {
  return (
    <CorporatePageShell activePath="/plans">
      <PlansPageClient />
      <div className="mt-8 text-center text-xs text-[#525B55]">
        Need help choosing a meal plan?{' '}
        <Link href="/contact-us" className="font-bold text-[#183B2B] underline">
          Contact our Kitchen Desk (+91 9344795832)
        </Link>
      </div>
    </CorporatePageShell>
  );
}
