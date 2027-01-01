'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LogIn,
  ChevronDown,
  User,
  Package,
  PauseCircle,
  Headphones,
  LogOut,
  Menu,
  X,
  CalendarCheck,
  ShieldCheck,
  Phone,
  CreditCard,
  Truck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { formatTitleCase } from '@/utils/subscriptionUtils';
import { isUserPaymentApproved } from '@/utils/operationalEligibility';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { CustomerNotificationBell } from './CustomerNotificationBell';

interface SiteHeaderProps {
  activePath?: string;
}

const NAV_ITEMS = [
  { href: '/', label: 'Home' },
  { href: '/menu', label: 'Menu' },
  { href: '/plans', label: 'Plans' },
  { href: '/delivery-areas', label: 'Areas' },
  { href: '/partner-with-us', label: 'Partner' },
  { href: '/about-us', label: 'About' },
  { href: '/contact-us', label: 'Contact' },
];

export const SiteHeader: React.FC<SiteHeaderProps> = ({ activePath }) => {
  const pathname = usePathname();
  const router = useRouter();
  const { user, openLogin, logout } = useAuth();
  const currentPath = activePath || pathname || '/';

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [portalsOpen, setPortalsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAdminAuthed, setIsAdminAuthed] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const portalsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setIsAdminAuthed(sessionStorage.getItem('stuvvy_admin_auth') === 'true');
    } catch {}
  }, [pathname, portalsOpen]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      if (portalsRef.current && !portalsRef.current.contains(e.target as Node)) {
        setPortalsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const firstName = user?.fullName
    ? formatTitleCase(user.fullName).split(/\s+/)[0]
    : '';
  const isSubscriberActive = Boolean(
    user?.isVerified &&
      isUserPaymentApproved(user as any) &&
      user.subscriptionStatus !== 'Cancelled' &&
      user.subscriptionStatus !== 'Expired' &&
      user.subscriptionStatus !== 'Visitor' &&
      user.activeTillDisplay
  );

  return (
    <header className="no-print sticky top-0 z-40 pt-[calc(8px+env(safe-area-inset-top))] pb-2 px-3 sm:px-6 pointer-events-none">
      <div className="max-w-7xl mx-auto bg-[#FFFEFA]/96 backdrop-blur-lg shadow-[0_10px_30px_-10px_rgba(11,38,26,0.14)] rounded-full px-3 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-2 pointer-events-auto border border-[#DFD4BE]">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0 min-w-0 group pl-0.5">
          <div className="w-9 h-9 rounded-full overflow-hidden border border-[#D49B35]/60 bg-white shrink-0 shadow-2xs">
            <img
              src="/STUVVY-LOGO.jpeg"
              alt="Stuvvy Logo"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="text-left min-w-0">
            <div className="font-heading text-lg sm:text-xl font-semibold tracking-tight text-[#0B261A] leading-none">
              Stuvvy.in
            </div>
            <div className="text-[10.5px] font-medium text-[#6B7065] mt-0.5 hidden 2xl:block truncate">
              Sit back and relax, let Stuvvy serve you.
            </div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex flex-1 min-w-0 items-center justify-center gap-1 bg-[#F5EFE2]/70 border border-[#E5DAC3]/80 rounded-full p-1 max-w-fit mx-auto"
        >
          {NAV_ITEMS.map((item) => {
            const active = currentPath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3.5 py-1.5 rounded-full text-[12.5px] transition-all duration-300 ease-luxe whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#144D2E] text-white font-bold shadow-xs'
                    : 'font-semibold text-[#3C4B42] hover:text-[#0B261A] hover:bg-white/70'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Portals Switcher (Customer / Delivery Executive / Admin) */}
          <div className="relative hidden md:block" ref={portalsRef}>
            <button
              type="button"
              onClick={() => setPortalsOpen((o) => !o)}
              aria-expanded={portalsOpen}
              aria-haspopup="menu"
              className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[13px] font-semibold text-[#0B261A] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-[#D49B35]" />
              <span>Portals</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#525B55]" />
            </button>

            {portalsOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 bg-white border border-[#E4D9C5] rounded-2xl shadow-xl py-2 z-50 text-left"
              >
                <div className="px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#525B55] border-b border-[#F2E9D5]">
                  Quick Access Portals
                </div>
                {user?.isVerified ? (
                  <Link
                    href="/#dashboard"
                    onClick={() => {
                      setPortalsOpen(false);
                      setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
                    }}
                    role="menuitem"
                    className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-semibold text-[#0B261A] hover:bg-[#FBF7EE]"
                  >
                    <User className="w-4 h-4 text-[#0F4F2B]" />
                    <span>Customer Dashboard</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPortalsOpen(false);
                      openLogin({ type: 'account' });
                    }}
                    role="menuitem"
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-semibold text-[#0B261A] hover:bg-[#FBF7EE] cursor-pointer text-left"
                  >
                    <User className="w-4 h-4 text-[#0F4F2B]" />
                    <span>Customer Account Login</span>
                  </button>
                )}

                <Link
                  href="/#executive"
                  onClick={() => {
                    setPortalsOpen(false);
                    setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
                  }}
                  role="menuitem"
                  className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-semibold text-[#0B261A] hover:bg-[#FBF7EE]"
                >
                  <Truck className="w-4 h-4 text-[#D49B35]" />
                  <span>Delivery Executive Portal</span>
                </Link>

                <Link
                  href="/admin"
                  onClick={() => setPortalsOpen(false)}
                  role="menuitem"
                  className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-semibold text-[#0B261A] hover:bg-[#FBF7EE]"
                >
                  <ShieldCheck className="w-4 h-4 text-[#0B261A]" />
                  <span>Admin Operations &amp; POS</span>
                </Link>

                <div className="border-t border-[#F2E9D5] mt-1 pt-1">
                  {isAdminAuthed && (
                    <Link
                      href="/register"
                      onClick={() => setPortalsOpen(false)}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-bold text-[#144D2E] hover:bg-[#ECFDF5]"
                    >
                      <CalendarCheck className="w-4 h-4 text-[#144D2E]" />
                      <span>Direct Registration Form</span>
                    </Link>
                  )}
                  <a
                    href={STUVVY_CORPORATE.swiggy.orderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setPortalsOpen(false)}
                    role="menuitem"
                    className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-bold text-[#C2410C] hover:bg-[#FFF5EB]"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Order on Swiggy (Live)</span>
                  </a>
                  <Link
                    href="/app"
                    onClick={() => setPortalsOpen(false)}
                    role="menuitem"
                    className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-semibold text-[#0F4F2B] hover:bg-[#ECFDF5]"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Get Mobile App</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
          {user?.isVerified ? (
            <div className="flex items-center gap-1.5 sm:gap-2" ref={dropdownRef}>
              {isSubscriberActive && user.activeTillDisplay && (
                <Link
                  href="/#subscription-logs"
                  onClick={() => {
                    setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
                  }}
                  className="hidden 2xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ECFDF5] hover:bg-[#DCF2E3] border border-[#BBF7D0] text-[#0F4F2B] text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors"
                  title="View Subscription Ledger & Receipts"
                >
                  <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Active till {user.activeTillDisplay}</span>
                </Link>
              )}

              <CustomerNotificationBell
                compact
                customerMobile={user.mobileNumber}
                customerName={user.fullName}
              />

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setDropdownOpen((o) => !o)}
                  aria-expanded={dropdownOpen}
                  aria-haspopup="menu"
                  className="min-h-[40px] sm:min-h-[42px] pl-1.5 pr-2.5 sm:pr-3 py-1 rounded-full bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#E4D9C5] flex items-center gap-1.5 sm:gap-2 text-xs font-bold text-[#0B261A] cursor-pointer shrink-0"
                >
                  <span className="w-7 h-7 rounded-full bg-[#DCF2E3] border border-[#96D4AE] text-[#144D2E] flex items-center justify-center shrink-0">
                    <User className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </span>
                  <span className="max-w-[74px] sm:max-w-[110px] truncate">{firstName || 'Account'}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#525B55] shrink-0" />
                </button>

                {dropdownOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 bg-white border border-[#E4D9C5] rounded-2xl shadow-xl py-2 z-50 text-left"
                  >
                    <div className="px-4 py-2 border-b border-[#F2E9D5]">
                      <div className="text-xs font-extrabold text-[#0B261A] truncate">
                        {formatTitleCase(user.fullName)}
                      </div>
                      {user.activeTillDisplay && (
                        <div className="text-[11px] font-semibold text-[#0F4F2B] mt-0.5">
                          Active till {user.activeTillDisplay}
                        </div>
                      )}
                    </div>

                    <Link
                      href="/#dashboard"
                      onClick={() => {
                        setDropdownOpen(false);
                        setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
                      }}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-[#1A1F1C] hover:bg-[#FBF7EE]"
                    >
                      <User className="w-4 h-4 text-[#0B261A]" />
                      <span>My Subscription</span>
                    </Link>

                    <Link
                      href="/menu"
                      onClick={() => setDropdownOpen(false)}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-[#1A1F1C] hover:bg-[#FBF7EE]"
                    >
                      <Package className="w-4 h-4 text-[#0B261A]" />
                      <span>Full Menu</span>
                    </Link>

                    <Link
                      href="/#stuvvy-cards"
                      onClick={() => {
                        setDropdownOpen(false);
                        setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
                      }}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-[#1A1F1C] hover:bg-[#FBF7EE]"
                    >
                      <CreditCard className="w-4 h-4 text-[#D49B35]" />
                      <span>Digital Stuvvy Card</span>
                    </Link>

                    <Link
                      href="/#delivery-logs"
                      onClick={() => {
                        setDropdownOpen(false);
                        setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
                      }}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-[#1A1F1C] hover:bg-[#FBF7EE]"
                    >
                      <Truck className="w-4 h-4 text-[#0F4F2B]" />
                      <span>Track My Delivery</span>
                    </Link>

                    <Link
                      href="/#meal-pause"
                      onClick={() => {
                        setDropdownOpen(false);
                        setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
                      }}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-[#1A1F1C] hover:bg-[#FBF7EE]"
                    >
                      <PauseCircle className="w-4 h-4 text-[#C62828]" />
                      <span>Meal Pauses</span>
                    </Link>

                    <Link
                      href="/help-and-support"
                      onClick={() => setDropdownOpen(false)}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-[#1A1F1C] hover:bg-[#FBF7EE]"
                    >
                      <Headphones className="w-4 h-4 text-[#0B261A]" />
                      <span>Support</span>
                    </Link>

                    <div className="border-t border-[#F2E9D5] mt-1 pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={async () => {
                          setDropdownOpen(false);
                          await logout();
                          router.refresh();
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-[#C62828] hover:bg-[#FEF2F2] cursor-pointer text-left"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Logout</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openLogin({ type: 'none' })}
              className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#8AD0A6] text-[#144D2E] text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>Login</span>
            </button>
          )}

          {/* Mobile Drawer Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle site navigation"
            className="lg:hidden min-w-[44px] min-h-[44px] rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-[#0B261A] flex items-center justify-center cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Links */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E4D9C5] bg-white px-4 py-3 space-y-1.5 max-h-[calc(100dvh-60px-env(safe-area-inset-top))] overflow-y-auto pb-[calc(84px+env(safe-area-inset-bottom))]">
          {NAV_ITEMS.map((item) => {
            const active = currentPath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-3.5 py-3 rounded-xl text-sm font-bold ${
                  active
                    ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#8AD0A6]'
                    : 'text-[#1E3B2B] bg-[#FAF8F2]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <div className="pt-2 mt-2 border-t border-[#E4D9C5] grid grid-cols-2 gap-2">
            <Link
              href="/our-team"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-xl bg-[#FBF7EE] text-xs font-bold text-[#0B261A] text-center"
            >
              Our Team
            </Link>
            <Link
              href="/app"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-xs font-bold text-[#0F4F2B] text-center inline-flex items-center justify-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Get Mobile App</span>
            </Link>
          </div>

          <div className="pt-2 flex items-center justify-between gap-2 text-xs font-bold text-[#525B55]">
            <Link
              href="/#executive"
              onClick={() => {
                setMobileMenuOpen(false);
                setTimeout(() => window.dispatchEvent(new Event('hashchange')), 80);
              }}
              className="flex-1 py-3 px-3 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] text-center text-[#0B261A]"
            >
              Executive Portal
            </Link>
            <Link
              href="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 py-3 px-3 rounded-xl bg-[#DCF2E3] border border-[#8AD0A6] text-center text-[#144D2E] font-bold"
            >
              Admin Portal
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
