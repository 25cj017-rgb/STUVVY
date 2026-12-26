import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { AboutUsSection } from '@/components/AboutUsSection';
import { JsonLd } from '@/components/JsonLd';
import {
  buildPageMetadata,
  buildBreadcrumbSchema,
  STUVVY_KEYWORD_CLUSTERS,
} from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'About Stuvvy.in Cloud Kitchen • FSSAI 22426558000927 (Coimbatore)',
  description:
    'Learn about Stuvvy.in, Coimbatore’s FSSAI-registered home-style cloud kitchen (Reg No: 22426558000927) serving healthy South Indian tiffins, heritage rice, millets, and zero-soda meals since Oct 2026.',
  path: '/about-us',
  keywords: [
    ...STUVVY_KEYWORD_CLUSTERS.brand,
    'FSSAI registered cloud kitchen Coimbatore',
    'healthy South Indian home kitchen Coimbatore',
    '22426558000927',
  ],
});

export default function AboutUsPage() {
  return (
    <CorporatePageShell activePath="/about-us">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'About Us', path: '/about-us' },
        ])}
      />
      <AboutUsSection />
    </CorporatePageShell>
  );
}
