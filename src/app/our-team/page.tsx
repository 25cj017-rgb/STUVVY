import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { OurTeamSection } from '@/components/OurTeamSection';
import { getTeamProfiles } from '@/lib/teamStorage';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Our Team • STUVVY — Founders & Leadership',
  description:
    'Meet the founding leadership of Stuvvy: Founder Manikandan Ravichandran and Co-Founder & Developer Sri Ram V K.',
};

export default async function OurTeamPage() {
  const store = await getTeamProfiles();

  return (
    <CorporatePageShell activePath="/our-team">
      <OurTeamSection initialMembers={store.members} />
    </CorporatePageShell>
  );
}
