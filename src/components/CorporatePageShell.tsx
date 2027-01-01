'use client';

import React from 'react';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { MobileBottomNav } from './MobileBottomNav';

interface CorporatePageShellProps {
  activePath:
    | '/'
    | '/menu'
    | '/plans'
    | '/pro'
    | '/register'
    | '/delivery-areas'
    | '/about-us'
    | '/our-team'
    | '/contact-us'
    | '/partner-with-us'
    | '/privacy-policy'
    | '/terms-and-conditions'
    | '/cancellation-and-refund-policy'
    | '/shipping-and-delivery-policy'
    | '/faq'
    | '/help-and-support';
  children: React.ReactNode;
}

export const CorporatePageShell: React.FC<CorporatePageShellProps> = ({ activePath, children }) => {
  return (
    <div className="min-h-dvh flex flex-col bg-[#FBF7EE] text-[#1A1F1C] pb-[calc(76px+env(safe-area-inset-bottom))] md:pb-0 safe-x">
      <SiteHeader activePath={activePath} />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {children}
      </main>

      <SiteFooter />
      <MobileBottomNav />
    </div>
  );
};
