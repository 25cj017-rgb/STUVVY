import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { ContactUsSection } from '@/components/ContactUsSection';

export const metadata: Metadata = {
  title: 'Contact Us • STUVVY — Corporate & Kitchen Support',
  description:
    'Contact Stuvvy Corporate Team (+91 8438714796, stuvvy.in@gmail.com) or Kitchen & Orders Team (+91 9344795832, orders@stuvvy.in) in Coimbatore, Tamil Nadu.',
};

export default function ContactUsPage() {
  return (
    <CorporatePageShell activePath="/contact-us">
      <ContactUsSection />
    </CorporatePageShell>
  );
}
