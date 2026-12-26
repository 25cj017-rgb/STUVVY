import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { MenuPreviewClient } from '@/components/MenuPreviewClient';
import { JsonLd } from '@/components/JsonLd';
import {
  buildPageMetadata,
  buildBreadcrumbSchema,
  STUVVY_KEYWORD_CLUSTERS,
} from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'Daily South Indian Menu • Breakfast, Lunch, Dinner & Millets',
  description:
    'Browse Stuvvy.in’s live 3-day South Indian home-style meal menu in Coimbatore: traditional rice varieties, sambar & kolambu, poriyal, millet breakfasts, steamed tiffins, and protein bowls.',
  path: '/menu',
  keywords: [
    ...STUVVY_KEYWORD_CLUSTERS.culinaryAndNutrition,
    'daily South Indian tiffin menu Coimbatore',
    'millet dosa idli pongal menu Coimbatore',
    'home cooked lunch dinner menu',
  ],
});

export default function MenuPage() {
  return (
    <CorporatePageShell activePath="/menu">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Daily Menu', path: '/menu' },
        ])}
      />
      <MenuPreviewClient />
    </CorporatePageShell>
  );
}
