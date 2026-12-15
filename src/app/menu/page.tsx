import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { MenuPreviewClient } from '@/components/MenuPreviewClient';

export const metadata: Metadata = {
  title: 'Daily & Weekly Meal Menu • STUVVY (Coimbatore)',
  description:
    'Browse Stuvvy’s 3-day live South Indian home-style meal menu preview. Active subscribers enjoy full monthly cycle schedules with meal-wise pause flexibility.',
};

export default function MenuPage() {
  return (
    <CorporatePageShell activePath="/menu">
      <MenuPreviewClient />
    </CorporatePageShell>
  );
}
