import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { ContactUsSection } from '@/components/ContactUsSection';
import { JsonLd } from '@/components/JsonLd';
import {
  buildPageMetadata,
  buildBreadcrumbSchema,
  STUVVY_KEYWORD_CLUSTERS,
} from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'Contact Stuvvy.in Coimbatore • Orders Desk & Corporate Enquiries',
  description:
    'Reach Stuvvy Cloud Kitchen Coimbatore: Kitchen & Orders Support (+91 9344795832 / orders@stuvvy.in) or Corporate, Bulk & Hostel Tie-ups (+91 8438714796 / stuvvy.in@gmail.com).',
  path: '/contact-us',
  keywords: [
    ...STUVVY_KEYWORD_CLUSTERS.businessAndPartner,
    'Stuvvy contact number Coimbatore',
    'Stuvvy kitchen phone WhatsApp',
  ],
});

export default function ContactUsPage() {
  return (
    <CorporatePageShell activePath="/contact-us">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Contact Us', path: '/contact-us' },
        ])}
      />
      <ContactUsSection />
    </CorporatePageShell>
  );
}
