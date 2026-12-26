'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Utensils, Sparkles, User } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface MobileBottomNavProps {
  activeTab?: string;
  setActiveTab?: (tab: any) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  setActiveTab,
}) => {
  const pathname = usePathname() || '/';
  const { user, openLogin } = useAuth();

  if (activeTab === 'executive' || activeTab === 'admin') return null;

  const isHome = pathname === '/' && (!activeTab || activeTab === 'landing');
  const isMenu = pathname === '/menu' || activeTab === 'discover';
  const isPlans = pathname === '/plans' || activeTab === 'plans';
  const isAccount = activeTab === 'dashboard';

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/98 backdrop-blur-md border-t border-[#E4D9C5] shadow-[0_-6px_24px_rgba(0,0,0,0.06)] px-2 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] select-none"
    >
      <div className="max-w-md mx-auto grid grid-cols-4 items-center gap-1">
        <Link
          href="/"
          onClick={() => {
            setActiveTab?.('landing');
            if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors ${
            isHome ? 'text-[#0B261A] font-extrabold' : 'text-[#525B55] font-semibold'
          }`}
        >
          <span className={`p-1 rounded-lg ${isHome ? 'bg-[#ECFDF5] text-[#0F4F2B]' : ''}`}>
            <Home className="w-5 h-5" />
          </span>
          <span className="text-[11px] leading-tight mt-0.5">Home</span>
        </Link>

        <Link
          href="/menu"
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors ${
            isMenu ? 'text-[#0B261A] font-extrabold' : 'text-[#525B55] font-semibold'
          }`}
        >
          <span className={`p-1 rounded-lg ${isMenu ? 'bg-[#ECFDF5] text-[#0F4F2B]' : ''}`}>
            <Utensils className="w-5 h-5" />
          </span>
          <span className="text-[11px] leading-tight mt-0.5">Menu</span>
        </Link>

        <Link
          href="/plans"
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors ${
            isPlans ? 'text-[#0B261A] font-extrabold' : 'text-[#525B55] font-semibold'
          }`}
        >
          <span className={`p-1 rounded-lg ${isPlans ? 'bg-[#ECFDF5] text-[#0F4F2B]' : ''}`}>
            <Sparkles className="w-5 h-5" />
          </span>
          <span className="text-[11px] leading-tight mt-0.5">Subscription</span>
        </Link>

        {user?.isVerified ? (
          <Link
            href="/#dashboard"
            onClick={() => {
              setActiveTab?.('dashboard');
              if (typeof window !== 'undefined') {
                setTimeout(() => window.dispatchEvent(new Event('hashchange')), 50);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors ${
              isAccount ? 'text-[#0B261A] font-extrabold' : 'text-[#525B55] font-semibold'
            }`}
          >
            <span className={`p-1 rounded-lg ${isAccount ? 'bg-[#ECFDF5] text-[#0F4F2B]' : ''}`}>
              <User className="w-5 h-5" />
            </span>
            <span className="text-[11px] leading-tight mt-0.5">Account</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => openLogin({ type: 'account' })}
            className="min-h-[48px] flex flex-col items-center justify-center rounded-xl text-[#525B55] font-semibold cursor-pointer"
          >
            <span className="p-1 rounded-lg">
              <User className="w-5 h-5" />
            </span>
            <span className="text-[11px] leading-tight mt-0.5">Account</span>
          </button>
        )}
      </div>
    </nav>
  );
};
