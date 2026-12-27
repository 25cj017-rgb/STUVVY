'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Home, Menu, X } from 'lucide-react';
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

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full justify-between bg-[#FAF8F2] text-[#1A3B2A] border-r border-[#E4DCCB] relative overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* Subtle light botanical leaf accent pattern at bottom */}
      <svg
        viewBox="0 0 220 180"
        className="absolute bottom-0 left-0 w-full h-44 pointer-events-none opacity-25 select-none"
        fill="none"
      >
        <path
          d="M-10 175C30 140 55 110 110 120C80 155 40 175 -10 175Z"
          fill="#CBE8D5"
        />
        <path
          d="M15 180C25 135 60 95 95 80C90 125 60 160 15 180Z"
          fill="#BCE0C8"
        />
        <path
          d="M120 180C145 145 185 130 225 140C195 165 160 180 120 180Z"
          fill="#CBE8D5"
        />
      </svg>

      {/* TOP LOGO & NAVIGATION */}
      <div className="relative z-10 p-4 space-y-5 flex-1 overflow-y-auto min-h-0">
        {/* Existing Stuvvy Logo Preserved Unchanged */}
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E6DEC8]">
          <div
            onClick={() => {
              onLogoClick?.();
              if (isMobile) setMobileMenuOpen(false);
            }}
            className="flex items-center gap-2.5 cursor-pointer group min-w-0"
          >
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-white border border-[#DFD5BE] shadow-xs shrink-0 flex items-center justify-center">
              <img
                src="/STUVVY-LOGO.jpeg"
                alt="Stuvvy Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 text-left">
              <div className="font-heading text-xl font-black tracking-tight text-[#1A3B2A] leading-none">
                Stuvvy.in
              </div>
              <div className="text-[10px] font-semibold text-[#547360] tracking-wide mt-0.5 truncate">
                {subtitle}
              </div>
            </div>
          </div>

          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="w-8 h-8 rounded-lg bg-[#EFF6F1] hover:bg-[#DCF0E2] text-[#1A3B2A] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* NAVIGATION ITEMS */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const isActive = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item.id);
                  if (isMobile) setMobileMenuOpen(false);
                }}
                className={`w-full min-h-[42px] flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-[13px] transition-all cursor-pointer text-left ${
                  isActive
                    ? 'bg-[#DCF2E3] text-[#144D2E] font-bold border border-[#96D4AE] shadow-2xs'
                    : 'text-[#314E3D] font-semibold hover:bg-[#EFF7F1] hover:text-[#144D2E]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={`shrink-0 ${isActive ? 'text-[#247A4B]' : 'text-[#557461]'}`}>{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </span>

                {item.badge !== undefined && item.badge !== '' && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-black shrink-0 ${
                      isActive
                        ? 'bg-white text-[#144D2E] border border-[#96D4AE]'
                        : item.badgeColor === 'green'
                        ? 'bg-[#E2F4E8] text-[#14532D]'
                        : item.badgeColor === 'orange'
                        ? 'bg-[#FEF0D5] text-[#9A4D0E]'
                        : 'bg-[#F0ECE0] text-[#3E584A]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* BOTTOM MOTTO & ACTION */}
      <div className="relative z-10 p-4 space-y-2.5 border-t border-[#E6DEC8] bg-[#F4EFE2] shrink-0">
        {bottomAction}
        <div className="grid grid-cols-3 gap-1.5 text-[11px] font-semibold">
          <Link
            href="/"
            onClick={() => {
              if (isMobile) setMobileMenuOpen(false);
            }}
            className="px-2 py-1.5 rounded-lg bg-white hover:bg-[#E7F4EC] border border-[#DFD6C2] text-[#1C4D32] text-center truncate transition-colors"
          >
            Website
          </Link>
          <Link
            href="/#dashboard"
            onClick={() => {
              if (isMobile) setMobileMenuOpen(false);
              setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
            }}
            className="px-2 py-1.5 rounded-lg bg-white hover:bg-[#E7F4EC] border border-[#DFD6C2] text-[#1C4D32] text-center truncate transition-colors"
          >
            Customer
          </Link>
          <Link
            href="/#executive"
            onClick={() => {
              if (isMobile) setMobileMenuOpen(false);
              setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
            }}
            className="px-2 py-1.5 rounded-lg bg-white hover:bg-[#E7F4EC] border border-[#DFD6C2] text-[#1C4D32] text-center truncate transition-colors"
          >
            Rider
          </Link>
        </div>
        <div className="pt-0.5 text-left">
          <p className="font-heading italic text-xs leading-snug text-[#466251]">
            Sit back and relax, let{' '}
            <span className="text-[#9E6810] font-bold">Stuvvy</span> serve you.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh w-full bg-[#FAF8F2] text-[#1A2B21]">
      {/* DESKTOP FIXED FULL-HEIGHT LIGHT IVORY SIDEBAR */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-60 xl:w-64 h-dvh shadow-xs z-40">
        {renderSidebarContent(false)}
      </aside>

      {/* MOBILE SLIDE-OVER SIDEBAR */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/35 backdrop-blur-xs"
          />
          <div className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* RIGHT CONTENT CANVAS OFFSET BY FIXED SIDEBAR WIDTH */}
      <div className="min-h-dvh w-full lg:pl-60 xl:pl-64 flex flex-col bg-[#FAF8F2]">
        {/* CLEAN TOP BAR (MOBILE-SAFE 2-ROW STACK SO TITLE NEVER OVERLAPS ACTIONS) */}
        {(headerTitle || topRightActions) && (
          <header className="sticky top-0 z-30 bg-[#FAF8F2]/95 backdrop-blur-md border-b border-[#E6DEC8] px-3 sm:px-6 lg:px-8 pt-[calc(10px+env(safe-area-inset-top))] pb-3 lg:py-3 pl-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))]">
            <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0 w-full lg:w-auto">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden w-10 h-10 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#96D4AE] text-[#144D2E] flex items-center justify-center shrink-0 cursor-pointer shadow-2xs"
                  aria-label="Open navigation"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="min-w-0 flex-1 text-left">
                  {headerTitle && (
                    <h1 className="text-lg sm:text-2xl font-extrabold font-heading text-[#1A3B2A] tracking-tight leading-snug break-words">
                      {headerTitle}
                    </h1>
                  )}
                  {headerSubtitle && (
                    <p className="text-xs text-[#4D6155] font-medium line-clamp-1">
                      {headerSubtitle}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full lg:w-auto lg:justify-end">
                <Link
                  href="/"
                  onClick={() => {
                    onLogoClick?.();
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#EFF7F1] border border-[#E4DCCB] text-xs font-bold text-[#1A3B2A] inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                  title="Open Public Stuvvy Website"
                >
                  <Home className="w-3.5 h-3.5 text-[#2D7D50]" />
                  <span className="hidden sm:inline">Home</span>
                </Link>
                {topRightActions}
              </div>
            </div>
          </header>
        )}

        {/* PAGE CONTENT */}
        <div className="flex-1 px-3 sm:px-6 lg:px-8 py-3.5 sm:py-6 pb-8">
          <div className="max-w-7xl mx-auto">{children}</div>
        </div>

        {/* CONSISTENT FOOTER INSIDE APP CANVAS (WITH EXTRA BOTTOM PADDING ON MOBILE FOR FIXED BOTTOM NAV + SAFE AREA) */}
        <div className="pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0">
          <SiteFooter compact />
        </div>
      </div>
    </div>
  );
};
