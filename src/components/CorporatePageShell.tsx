'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Menu, X, Utensils, LogIn } from 'lucide-react';
import { SiteFooter } from './SiteFooter';

interface CorporatePageShellProps {
  activePath:
    | '/about-us'
    | '/our-team'
    | '/contact-us'
    | '/privacy-policy'
    | '/terms-and-conditions'
    | '/cancellation-and-refund-policy'
    | '/shipping-and-delivery-policy'
    | '/faq'
    | '/help-and-support';
  children: React.ReactNode;
}

const TOP_NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/#discover', label: 'Daily Menu' },
  { href: '/#plans', label: 'Plans' },
  { href: '/about-us', label: 'About Us' },
  { href: '/our-team', label: 'Our Team' },
  { href: '/contact-us', label: 'Contact Us' },
];

export const CorporatePageShell: React.FC<CorporatePageShellProps> = ({ activePath, children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3E9] text-[#252820]">
      {/* PUBLIC TOP HEADER BAR */}
      <header className="sticky top-0 z-40 bg-[#F7F3E9]/95 backdrop-blur-md border-b border-[#E3DAC8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl overflow-hidden border border-[#C69A45]/60 bg-white shrink-0">
              <img
                src="/STUVVY-LOGO.jpeg"
                alt="Stuvvy Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="text-left">
              <div className="font-heading text-xl font-bold text-[#183B2B] leading-none">
                STUVVY
              </div>
              <div className="text-[10px] font-semibold text-[#777B70] mt-0.5 hidden sm:block">
                Sit back and relax, let Stuvvy serve you.
              </div>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {TOP_NAV_LINKS.map((link) => {
              const isActive = activePath === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#183B2B] text-white'
                      : 'text-[#252820] hover:bg-[#EFE8D8] hover:text-[#183B2B]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/#discover"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFF4E6] text-[#9A4205] border border-[#FADCB9] text-xs font-black hover:bg-[#FFE8CC] transition-colors whitespace-nowrap"
            >
              <Utensils className="w-3.5 h-3.5" />
              <span>Order Meals</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#183B2B] hover:bg-[#214F3A] text-white text-xs font-black transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Customer Portal</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((p) => !p)}
              className="lg:hidden w-9 h-9 rounded-xl border border-[#EAE6DF] bg-white text-[#181A18] flex items-center justify-center cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* MOBILE NAV DROPDOWN */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[#EAE6DF] bg-white px-4 py-3 space-y-1.5">
            {TOP_NAV_LINKS.map((link) => {
              const isActive = activePath === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`block px-3.5 py-2.5 rounded-xl text-xs font-extrabold ${
                    isActive ? 'bg-[#134E26] text-white' : 'text-[#181A18] hover:bg-[#EAF7EE]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      {/* MAIN PAGE BODY */}
      <main className="flex-1 w-full">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          {children}
        </div>
      </main>

      {/* GLOBAL CONSISTENT FOOTER */}
      <SiteFooter />
    </div>
  );
};
