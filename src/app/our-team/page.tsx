import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { OurTeamSection } from '@/components/OurTeamSection';
import { getTeamProfiles } from '@/lib/teamStorage';
import { JsonLd } from '@/components/JsonLd';
import { buildPageMetadata, buildBreadcrumbSchema } from '@/config/seoConfig';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Founding Leadership & Kitchen Team',
  description:
    'Meet the founders of Stuvvy.in Cloud Kitchen in Coimbatore: Manikandan Ravichandran (Founder) and Sri Ram V K (Co-Founder & Developer).',
  path: '/our-team',
  keywords: ['Stuvvy founders', 'Manikandan Ravichandran Stuvvy', 'Sri Ram V K Stuvvy'],
});

export default async function OurTeamPage() {
  const store = await getTeamProfiles();

  return (
    <CorporatePageShell activePath="/our-team">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Our Team', path: '/our-team' },
        ])}
      />
      <OurTeamSection initialMembers={store.members} />
    </CorporatePageShell>
  );
}
