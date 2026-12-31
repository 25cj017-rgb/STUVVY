'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Home, Menu, X, MoreHorizontal } from 'lucide-react';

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
  subtitle = 'Operations Console',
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
        className={`text-[10.5px] px-1.5 py-0.5 rounded-md font-semibold shrink-0 leading-none tabular-nums ${
          isActive
            ? 'bg-emerald-700 text-white'
            : item.badgeColor === 'green'
            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
            : item.badgeColor === 'orange'
            ? 'bg-amber-50 text-amber-800 border border-amber-200/80'
            : 'bg-slate-100 text-slate-600'
        }`}
      >
        {item.badge}
      </span>
    );
  };

  // Mobile Bottom App Dock items: show all if <= 5 tabs (Executive), else 4 + More drawer trigger (Admin)
  const showMoreInDock = navItems.length > 5;
  const dockItems = showMoreInDock ? navItems.slice(0, 4) : navItems;

  return (
    <div className="stuvvy-ops-portal min-h-dvh w-full flex bg-slate-50 text-slate-900 relative overflow-x-clip">
      {/* DESKTOP LEFT WORKSPACE SIDEBAR (Universal SaaS Navigation Rail) */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-60 xl:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-dvh bg-white border-r border-slate-200 z-30">
        {/* Brand Anchor */}
        <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onLogoClick?.()}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0 shadow-2xs">
              <img
                src="/STUVVY-LOGO.jpeg"
                alt="Stuvvy Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 tracking-tight leading-none flex items-center gap-1.5">
                <span>Stuvvy</span>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                  Ops
                </span>
              </div>
              <div className="text-[11px] font-medium text-slate-500 mt-0.5 truncate">
                {subtitle}
              </div>
            </div>
          </button>
        </div>

        {/* Nav Links */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <div className="px-2.5 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </div>
          <nav aria-label="Portal navigation" className="space-y-1">
            {navItems.map((item) => {
              const isActive = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer text-left ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-900 font-semibold ring-1 ring-emerald-200/80'
                      : 'text-slate-600 font-medium hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className={`shrink-0 ${isActive ? 'text-emerald-700' : 'text-slate-400'}`}>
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

        {/* Sidebar Footer Utilities */}
        <div className="p-3 border-t border-slate-200 bg-slate-50/70 space-y-2 shrink-0">
          <Link
            href="/"
            onClick={() => onLogoClick?.()}
            className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 transition-colors"
          >
            <Home className="w-3.5 h-3.5 text-slate-500" />
            <span>Open Public Website</span>
          </Link>
          {bottomAction && <div className="flex flex-wrap items-center gap-1.5">{bottomAction}</div>}
          <div className="text-[10.5px] text-slate-400 px-1 pt-0.5 truncate">
            Coimbatore • FSSAI 22426558000927
          </div>
        </div>
      </aside>

      {/* MOBILE / TABLET SLIDE-OVER DRAWER */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full bg-white text-slate-900 border-r border-slate-200 shadow-2xl flex flex-col justify-between pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
            <div className="p-4 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0">
                    <img src="/STUVVY-LOGO.jpeg" alt="Stuvvy Logo" className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 text-left">
                    <div className="text-sm font-bold text-slate-900 leading-none">
                      Stuvvy Ops
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 mt-0.5 truncate">
                      {subtitle}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="space-y-1">
                {navItems.map((item) => {
                  const isActive = item.id === activeId;
                  return (
                    <button
                      key={`drawer-${item.id}`}
                      type="button"
                      onClick={() => {
                        onSelect(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full min-h-[42px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer text-left ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-900 font-semibold ring-1 ring-emerald-200'
                          : 'text-slate-700 font-medium hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className={`shrink-0 ${isActive ? 'text-emerald-700' : 'text-slate-400'}`}>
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

            <div className="p-4 space-y-2.5 border-t border-slate-200 bg-slate-50">
              {bottomAction}
              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-medium">
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-2 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-center truncate"
                >
                  Website
                </Link>
                <Link
                  href="/#dashboard"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
                  }}
                  className="px-2 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-center truncate"
                >
                  Customer
                </Link>
                <Link
                  href="/#executive"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
                  }}
                  className="px-2 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-center truncate"
                >
                  Rider
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RIGHT WORKSPACE COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* SINGLE SLIM TOP BAR (56px height, zero duplicate titles or marketing headers) */}
        <header className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-slate-200 pt-[env(safe-area-inset-top)]">
          <div className="h-14 px-3 sm:px-6 max-w-[1440px] mx-auto flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden w-9 h-9 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Open portal navigation"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="min-w-0 flex items-center gap-2.5">
                {headerTitle && (
                  <h1 className="text-sm sm:text-base font-semibold text-slate-900 tracking-tight truncate">
                    {headerTitle}
                  </h1>
                )}
                {headerSubtitle && (
                  <span className="hidden 2xl:inline text-xs text-slate-500 border-l border-slate-200 pl-2.5 truncate max-w-md">
                    {headerSubtitle}
                  </span>
                )}
              </div>
            </div>

            {/* Right Utility Controls */}
            {topRightActions && (
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {topRightActions}
              </div>
            )}
          </div>
        </header>

        {/* WORKSPACE SCROLL CANVAS */}
        <main className="flex-1 w-full px-3 sm:px-6 py-4 sm:py-6 pb-24 lg:pb-8">
          <div className="max-w-[1400px] mx-auto space-y-5">
            {children}
          </div>
        </main>

        {/* MINIMALIST OPERATIONAL FOOTER */}
        <footer className="no-print hidden lg:flex items-center justify-between px-6 py-3 border-t border-slate-200/80 bg-white/50 text-[11px] text-slate-400">
          <span>Stuvvy Cloud Kitchen • Operations Workspace</span>
          <span>Coimbatore, Tamil Nadu • FSSAI 22426558000927</span>
        </footer>
      </div>

      {/* MOBILE APP BOTTOM DOCK (Swiggy/Linear Mobile Format — instant 1-thumb navigation) */}
      <nav
        aria-label="Mobile portal tabs"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)]"
      >
        <div
          className={`grid ${
            showMoreInDock || navItems.length >= 5
              ? 'grid-cols-5'
              : navItems.length === 4
              ? 'grid-cols-4'
              : navItems.length === 3
              ? 'grid-cols-3'
              : navItems.length === 2
              ? 'grid-cols-2'
              : 'grid-cols-1'
          } h-16 px-1`}
        >
          {dockItems.map((item) => {
            const isActive = item.id === activeId;
            return (
              <button
                key={`mob-${item.id}`}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 px-1 cursor-pointer transition-colors ${
                  isActive ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <div className="relative">
                  {item.icon}
                  {item.badge !== undefined && item.badge !== '' && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 px-1 min-w-[14px] h-[14px] rounded-full text-[9px] font-bold flex items-center justify-center leading-none ${
                        item.badgeColor === 'orange'
                          ? 'bg-amber-500 text-white'
                          : isActive
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {String(item.badge).split(' ')[0]}
                    </span>
                  )}
                </div>
                <span className={`text-[10px] leading-none truncate max-w-full ${isActive ? 'font-semibold' : 'font-medium'}`}>
                  {item.label.replace('Daily ', '').replace('Profile & ', '')}
                </span>
              </button>
            );
          })}

          {showMoreInDock && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center gap-1 px-1 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4" />
              <span className="text-[10px] font-medium leading-none">More</span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
};
