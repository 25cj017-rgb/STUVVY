'use client';

import React from 'react';
import Link from 'next/link';
import { Phone, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { STUVVY_CORPORATE } from '../config/corporateConfig';

interface SiteFooterProps {
  compact?: boolean;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({ compact = false }) => {
  return (
    <footer className="w-full bg-tn-athangudi-tile text-[#F2E9D5] border-t border-[#D49B35]/40 select-text relative overflow-hidden">
      <div className="bg-tn-temple-frieze w-full" />
      <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${compact ? 'py-8' : 'py-10 sm:py-14'}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 pb-8 border-b border-white/15 text-left items-start">
          {/* 1. BRAND IDENTITY & FSSAI */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-3.5">
            <Link href="/" className="inline-flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl overflow-hidden bg-white p-0.5 shrink-0 border border-[#D49B35]/70 shadow-xs">
                <img
                  src="/STUVVY-LOGO.jpeg"
                  alt="Stuvvy Logo"
                  className="w-full h-full object-cover rounded-lg"
                />
              </div>
              <div>
                <div className="font-heading text-xl font-bold text-white leading-none">
                  {STUVVY_CORPORATE.displayName}
                </div>
                <div className="text-[11px] font-semibold text-[#D49B35] mt-1">
                  Sit back and relax, let Stuvvy serve you.
                </div>
              </div>
            </Link>

            <p className="text-xs text-[#F2E9D5]/85 leading-relaxed max-w-sm">
              Authentic traditional South Indian home-style meals and flexible daily, weekly, and monthly food subscriptions across Coimbatore, Tamil Nadu. Operated by Cloud Kitchen <strong className="text-white">{STUVVY_CORPORATE.cloudKitchenName}</strong>.
            </p>

            <div className="flex flex-wrap gap-2">
              <div className="inline-flex items-center gap-2 bg-white/10 border border-[#D49B35]/35 rounded-xl px-3 py-1.5 text-[11px] font-bold text-[#F2E9D5]">
                <ShieldCheck className="w-4 h-4 text-[#D49B35] shrink-0" />
                <span>Cloud Kitchen: {STUVVY_CORPORATE.cloudKitchenName} • FSSAI Reg. No: {STUVVY_CORPORATE.fssai.registrationNumber}</span>
              </div>
            </div>
          </div>

          {/* 2. EXPLORE STUVVY */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[11px] font-black uppercase tracking-wider text-[#F5C451]">
              Explore Stuvvy
            </h3>
            <ul className="space-y-2 text-xs font-semibold text-[#DCEEE1]">
              <li>
                <Link href="/menu" className="hover:text-white hover:underline transition-colors">
                  Daily Menu
                </Link>
              </li>
              <li>
                <Link href="/plans" className="hover:text-white hover:underline transition-colors">
                  Meal Plans
                </Link>
              </li>
              <li>
                <Link href="/delivery-areas" className="hover:text-white hover:underline transition-colors">
                  Delivery Areas
                </Link>
              </li>
              <li>
                <Link href="/about-us" className="hover:text-white hover:underline transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/our-team" className="hover:text-white hover:underline transition-colors">
                  Our Team
                </Link>
              </li>
              <li>
                <Link href="/contact-us" className="hover:text-white hover:underline transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/app" className="hover:text-white hover:underline transition-colors">
                  Get Mobile App
                </Link>
              </li>
            </ul>
          </div>

          {/* 3. HELP & POLICIES */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[11px] font-black uppercase tracking-wider text-[#F5C451]">
              Support Policies
            </h3>
            <ul className="space-y-2 text-xs font-semibold text-[#DCEEE1]">
              <li>
                <Link href="/help-and-support" className="hover:text-white hover:underline transition-colors">
                  Customer Care
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-white hover:underline transition-colors">
                  FAQs
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-white hover:underline transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms-and-conditions" className="hover:text-white hover:underline transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/cancellation-and-refund-policy" className="hover:text-white hover:underline transition-colors">
                  Refund Policy
                </Link>
              </li>
              <li>
                <Link href="/shipping-and-delivery-policy" className="hover:text-white hover:underline transition-colors">
                  Delivery Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* 4. REACH OUR KITCHEN */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-3">
            <h3 className="text-[11px] font-black uppercase tracking-wider text-[#F5C451]">
              Reach Our Kitchen
            </h3>
            <div className="grid grid-cols-1 gap-2 text-xs text-[#DCEEE1] bg-white/[0.06] border border-white/10 rounded-2xl p-4">
              <div className="flex items-start gap-2.5">
                <Phone className="w-3.5 h-3.5 text-[#F5C451] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#BBE0C6] font-semibold">Management &amp; Partnerships: </span>
                  <a href={STUVVY_CORPORATE.departments.corporate.phoneHref} className="font-bold text-white hover:underline whitespace-nowrap">
                    {STUVVY_CORPORATE.departments.corporate.phoneDisplay}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone className="w-3.5 h-3.5 text-[#F5C451] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#BBE0C6] font-semibold">Kitchen &amp; Orders Care: </span>
                  <a href={STUVVY_CORPORATE.departments.kitchen.phoneHref} className="font-bold text-white hover:underline whitespace-nowrap">
                    {STUVVY_CORPORATE.departments.kitchen.phoneDisplay}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="w-3.5 h-3.5 text-[#F5C451] shrink-0 mt-0.5" />
                <div className="min-w-0 break-all">
                  <span className="text-[#BBE0C6] font-semibold">Support Email: </span>
                  <a href={STUVVY_CORPORATE.departments.corporate.emailHref} className="font-bold text-white hover:underline">
                    {STUVVY_CORPORATE.departments.corporate.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="w-3.5 h-3.5 text-[#F5C451] shrink-0 mt-0.5" />
                <div className="min-w-0 break-all">
                  <span className="text-[#BBE0C6] font-semibold">Orders Desk: </span>
                  <a href={STUVVY_CORPORATE.departments.kitchen.emailHref} className="font-bold text-white hover:underline">
                    {STUVVY_CORPORATE.departments.kitchen.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5 pt-1.5 border-t border-white/10">
                <MapPin className="w-3.5 h-3.5 text-[#F5C451] shrink-0 mt-0.5" />
                <p className="text-[11px] text-[#CBE6D3] leading-relaxed">
                  <span className="font-bold text-white">Kitchen &amp; Office: </span>
                  {STUVVY_CORPORATE.address.singleLine}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-5 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-[#BBE0C6] font-medium">
          <p>{STUVVY_CORPORATE.copyright}</p>
          <div className="flex items-center gap-3 flex-wrap justify-center">
            <Link href="/#dashboard" className="hover:text-white underline-offset-4 hover:underline">
              Customer Account
            </Link>
            <span className="text-white/30">•</span>
            <Link href="/#executive" className="hover:text-white underline-offset-4 hover:underline">
              Delivery Executive
            </Link>
            <span className="text-white/30">•</span>
            <Link href="/admin" className="hover:text-white underline-offset-4 hover:underline">
              Admin &amp; Kitchen POS
            </Link>
          </div>
          <p>
            Coimbatore, Tamil Nadu • Traditional Home-Style Meals
          </p>
        </div>
      </div>
    </footer>
  );
};
