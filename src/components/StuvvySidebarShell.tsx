'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Home, Menu, X, MapPin } from 'lucide-react';
import { SiteFooter } from './SiteFooter';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
  badgeColor?: 'orange' | 'green' | 'neutral';
}

interface StuvvySidebarShellProps {
  navItems: SidebarNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  subtitle?: string;
  headerTitle?: string;
  headerSubtitle?: string;
  topRightActions?: React.ReactNode;
  bottomAction?: React.ReactNode;
  onLogoClick?: () => void;
  children: React.ReactNode;
}

export const StuvvySidebarShell: React.FC<StuvvySidebarShellProps> = ({
  navItems,
  activeId,
  onSelect,
  subtitle = 'Taste of Home Food',
  headerTitle,
  headerSubtitle,
  topRightActions,
  bottomAction,
  onLogoClick,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const renderBadge = (item: SidebarNavItem, isActive: boolean) => {
    if (item.badge === undefined || item.badge === '') return null;
    return (
      <span
        className={`text-[10px] px-1.5 py-0.5 rounded-full font-black shrink-0 leading-none ${
          isActive
            ? 'bg-white/20 text-[#F7D774]'
            : item.badgeColor === 'green'
            ? 'bg-[#E2F4E8] text-[#14532D]'
            : item.badgeColor === 'orange'
            ? 'bg-[#FEF0D5] text-[#9A4D0E]'
            : 'bg-white border border-[#E5DAC3] text-[#3E584A]'
        }`}
      >
        {item.badge}
      </span>
    );
  };

  return (
    <div className="min-h-dvh w-full flex flex-col bg-[#FBF7EE] text-[#1A1F1C] relative overflow-x-clip">
      {/* SUBTLE HOME-PAGE RADIAL AMBIENT DEPTH */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 right-0 w-[620px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(212,155,53,0.14)_0%,rgba(28,91,56,0.06)_48%,transparent_72%)] z-0"
      />

      {/* FLOATING LUXE PILL TOP HEADER (MATCHING HOME PAGE SiteHeader.tsx) */}
      <header className="no-print sticky top-0 z-40 pt-[calc(8px+env(safe-area-inset-top))] pb-2 px-3 sm:px-6 pointer-events-none">
        <div className="max-w-7xl mx-auto bg-[#FFFEFA]/96 backdrop-blur-lg shadow-[0_10px_30px_-10px_rgba(11,38,26,0.14)] rounded-full px-3 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-2 pointer-events-auto border border-[#DFD4BE]">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => onLogoClick?.()}
            className="flex items-center gap-2.5 shrink-0 min-w-0 group pl-0.5 text-left cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full overflow-hidden border border-[#D49B35]/60 bg-white shrink-0 shadow-2xs">
              <img
                src="/STUVVY-LOGO.jpeg"
                alt="Stuvvy Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="font-heading text-lg sm:text-xl font-semibold tracking-tight text-[#0B261A] leading-none">
                Stuvvy.in
              </div>
              <div className="text-[10.5px] font-medium text-[#6B7065] mt-0.5 hidden 2xl:block truncate">
                {subtitle}
              </div>
            </div>
          </button>

          {/* Desktop Center Pill Navigation Track (exact Home Page format) */}
          <nav
            aria-label="Portal navigation"
            className="hidden lg:flex flex-1 min-w-0 items-center justify-center gap-1 bg-[#F5EFE2]/75 border border-[#E5DAC3]/80 rounded-full p-1 max-w-fit mx-auto overflow-x-auto no-scrollbar"
          >
            {navItems.map((item) => {
              const isActive = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className={`px-3 py-1.5 rounded-full text-[12px] transition-all duration-300 ease-luxe whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? 'bg-[#144D2E] text-white font-bold shadow-xs'
                      : 'font-semibold text-[#3C4B42] hover:text-[#0B261A] hover:bg-white/75'
                  }`}
                >
                  <span className={`shrink-0 ${isActive ? 'text-[#F7D774]' : 'text-[#557461]'}`}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {renderBadge(item, isActive)}
                </button>
              );
            })}
          </nav>

          {/* Right Utilities & Mobile Drawer Trigger */}
          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href="/"
              onClick={() => onLogoClick?.()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-xs font-semibold text-[#0B261A] transition-colors cursor-pointer shrink-0"
              title="Open Public Stuvvy Website"
            >
              <Home className="w-3.5 h-3.5 text-[#144D2E]" />
              <span className="hidden xl:inline">Home</span>
            </Link>

            <div className="hidden md:flex items-center gap-1.5">
              {topRightActions}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-10 h-10 rounded-full bg-[#EEF6F1] hover:bg-[#DCF2E3] border border-[#C4DFCF] text-[#144D2E] flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Open portal navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* MOBILE SLIDE-OVER NAVIGATION DRAWER */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#0B261A]/45 backdrop-blur-xs"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full bg-[#FBF7EE] text-[#0B261A] border-r border-[#E4DCCB] shadow-2xl flex flex-col justify-between pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
            <div className="p-4 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E6DEC8]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full overflow-hidden border border-[#D49B35]/60 bg-white shrink-0">
                    <img src="/STUVVY-LOGO.jpeg" alt="Stuvvy Logo" className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 text-left">
                    <div className="font-heading text-lg font-semibold text-[#0B261A] leading-none">
                      Stuvvy.in
                    </div>
                    <div className="text-[10px] font-semibold text-[#547360] mt-0.5 truncate">
                      {subtitle}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-8 h-8 rounded-full bg-white border border-[#DFD4BE] text-[#0B261A] flex items-center justify-center cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="space-y-1.5">
                {navItems.map((item) => {
                  const isActive = item.id === activeId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelect(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full min-h-[42px] flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-[13px] transition-all cursor-pointer text-left ${
                        isActive
                          ? 'bg-[#144D2E] text-white font-bold shadow-xs'
                          : 'bg-white/75 border border-[#EAE2D3] text-[#314E3D] font-semibold hover:bg-[#EEF6F1]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className={`shrink-0 ${isActive ? 'text-[#F7D774]' : 'text-[#557461]'}`}>
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {renderBadge(item, isActive)}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="p-4 space-y-2.5 border-t border-[#E6DEC8] bg-[#F4EFE2]">
              {bottomAction}
              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-semibold">
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-2 py-1.5 rounded-full bg-white hover:bg-[#E7F4EC] border border-[#DFD6C2] text-[#144D2E] text-center truncate"
                >
                  Website
                </Link>
                <Link
                  href="/#dashboard"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
                  }}
                  className="px-2 py-1.5 rounded-full bg-white hover:bg-[#E7F4EC] border border-[#DFD6C2] text-[#144D2E] text-center truncate"
                >
                  Customer
                </Link>
                <Link
                  href="/#executive"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
                  }}
                  className="px-2 py-1.5 rounded-full bg-white hover:bg-[#E7F4EC] border border-[#DFD6C2] text-[#144D2E] text-center truncate"
                >
                  Rider
                </Link>
              </div>
              <p className="font-heading italic text-xs text-[#466251] text-center">
                Sit back and relax, let <span className="text-[#9E6810] font-bold">Stuvvy</span> serve you.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* MAIN HOME-STYLE BENTO WORKSPACE */}
      <main className="relative z-10 flex-1 px-3 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-8">
        <div className="max-w-7xl mx-auto space-y-5">
          {/* DEEP FOREST EDITORIAL HERO COMMAND CARD (Matching Landing & Customer Care Signature Format) */}
          {(headerTitle || topRightActions || bottomAction) && (
            <section className="relative overflow-hidden rounded-[1.85rem] border border-[#1E4E3A] bg-[#0D2F22] p-5 sm:p-7 text-white shadow-[0_24px_56px_-22px_rgba(11,38,26,0.42)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#D99B26]/20 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-12 -bottom-20 h-56 w-56 rounded-full bg-emerald-500/15 blur-3xl"
              />

              <div className="relative flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
                <div className="space-y-2.5 max-w-2xl text-left">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#D99B26]/40 bg-[#D99B26]/15 px-3.5 py-1 text-[11px] font-bold tracking-[0.1em] uppercase text-[#F7D774]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>Coimbatore</span>
                    <span className="opacity-50">•</span>
                    <span>நம்ம வீட்டுச் சமையல்</span>
                    <span className="opacity-50">•</span>
                    <span className="text-white/95">{subtitle}</span>
                  </div>

                  {headerTitle && (
                    <h1 className="font-heading text-2xl sm:text-4xl font-semibold tracking-tight text-white leading-[1.12]">
                      {headerTitle}
                    </h1>
                  )}
                  {headerSubtitle && (
                    <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-xl">
                      {headerSubtitle}
                    </p>
                  )}
                </div>

                {/* Right Command Controls & Quick Portal Switcher */}
                <div className="flex flex-col sm:items-end gap-2.5 shrink-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link
                      href="/"
                      className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold text-white transition"
                    >
                      Website
                    </Link>
                    <Link
                      href="/#dashboard"
                      onClick={() => setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80)}
                      className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold text-white transition"
                    >
                      Customer
                    </Link>
                    <Link
                      href="/#executive"
                      onClick={() => setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80)}
                      className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold text-white transition"
                    >
                      Rider
                    </Link>
                    {bottomAction && <div className="hidden lg:block">{bottomAction}</div>}
                  </div>

                  {/* Mobile / Tablet Quick Action Strip */}
                  {topRightActions && (
                    <div className="md:hidden flex flex-wrap items-center gap-1.5 pt-1 text-[#0B261A]">
                      {topRightActions}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* MOBILE / TABLET HORIZONTAL PILL TABS (Matches Home Page / Menu Strip cleanly without sidebar) */}
          <nav
            aria-label="Mobile portal tabs"
            className="lg:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
          >
            {navItems.map((item) => {
              const isActive = item.id === activeId;
              return (
                <button
                  key={`mob-${item.id}`}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className={`px-3.5 py-2 rounded-full text-xs whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition cursor-pointer ${
                    isActive
                      ? 'bg-[#144D2E] text-white border-[#144D2E] font-bold shadow-xs'
                      : 'bg-white text-[#314E3D] border-[#DFD4BE] font-semibold hover:bg-[#EEF6F1]'
                  }`}
                >
                  <span className={isActive ? 'text-[#F7D774]' : 'text-[#557461]'}>{item.icon}</span>
                  <span>{item.label}</span>
                  {renderBadge(item, isActive)}
                </button>
              );
            })}
          </nav>

          {/* WORKSPACE CHILDREN */}
          <div>{children}</div>
        </div>
      </main>

      {/* CONSISTENT EDITORIAL FOOTER */}
      <div className="relative z-10 pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0">
        <SiteFooter compact />
      </div>
    </div>
  );
};
