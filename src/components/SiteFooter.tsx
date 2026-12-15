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
    <footer className="w-full bg-[#183B2B] text-[#F7F3E9] border-t border-[#C69A45]/30 select-text">
      <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${compact ? 'py-8' : 'py-12 sm:py-14'}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 pb-8 border-b border-white/15 text-left">
          {/* BRAND SUMMARY & FSSAI */}
          <div className="lg:col-span-4 space-y-3">
            <Link href="/" className="inline-flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl overflow-hidden bg-white p-0.5 shrink-0 border border-[#C69A45]/60">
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
                <div className="text-[11px] font-semibold text-[#C69A45] mt-0.5">
                  Sit back and relax, let Stuvvy serve you.
                </div>
              </div>
            </Link>

            <p className="text-xs text-[#EFE8D8]/85 leading-relaxed max-w-sm">
              Authentic traditional South Indian home-style meals and flexible daily, weekly, and monthly food subscriptions across Coimbatore, Tamil Nadu.
            </p>

            <div className="inline-flex items-center gap-2 bg-white/10 border border-[#C69A45]/30 rounded-xl px-3 py-1.5 text-[11px] font-bold text-[#F7F3E9]">
              <ShieldCheck className="w-4 h-4 text-[#C69A45] shrink-0" />
              <span>FSSAI Reg. No: {STUVVY_CORPORATE.fssai.registrationNumber}</span>
            </div>
          </div>

          {/* COMPANY */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#F8C25C]">
              Company
            </h3>
            <ul className="space-y-2 text-xs font-semibold text-[#DCEEE1]">
              <li>
                <Link href="/menu" className="hover:text-white hover:underline transition-colors">
                  3-Day Menu Preview
                </Link>
              </li>
              <li>
                <Link href="/plans" className="hover:text-white hover:underline transition-colors">
                  Plans &amp; Pricing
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
                <Link href="/merchant-info" className="hover:text-white hover:underline transition-colors">
                  Merchant Info &amp; KYC
                </Link>
              </li>
            </ul>
          </div>

          {/* CUSTOMER SUPPORT & POLICIES */}
          <div className="lg:col-span-3 space-y-5">
            <div className="space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#F8C25C]">
                Customer Support
              </h3>
              <ul className="space-y-2 text-xs font-semibold text-[#DCEEE1]">
                <li>
                  <Link href="/help-and-support" className="hover:text-white hover:underline transition-colors">
                    Help &amp; Support
                  </Link>
                </li>
                <li>
                  <Link href="/faq" className="hover:text-white hover:underline transition-colors">
                    FAQs
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#F8C25C]">
                Policies
              </h3>
              <ul className="space-y-2 text-xs font-semibold text-[#DCEEE1]">
                <li>
                  <Link href="/privacy-policy" className="hover:text-white hover:underline transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/terms-and-conditions" className="hover:text-white hover:underline transition-colors">
                    Terms &amp; Conditions
                  </Link>
                </li>
                <li>
                  <Link href="/cancellation-and-refund-policy" className="hover:text-white hover:underline transition-colors">
                    Cancellation &amp; Refund Policy
                  </Link>
                </li>
                <li>
                  <Link href="/shipping-and-delivery-policy" className="hover:text-white hover:underline transition-colors">
                    Shipping &amp; Delivery Policy
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* CONTACT DETAILS */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#F8C25C]">
              Contact Details
            </h3>
            <div className="space-y-2 text-xs text-[#DCEEE1]">
              <div className="flex items-start gap-2">
                <Phone className="w-3.5 h-3.5 text-[#F8C25C] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#BBE0C6] font-semibold">Corporate: </span>
                  <a href={STUVVY_CORPORATE.departments.corporate.phoneHref} className="font-bold text-white hover:underline whitespace-nowrap">
                    {STUVVY_CORPORATE.departments.corporate.phoneDisplay}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Phone className="w-3.5 h-3.5 text-[#F8C25C] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#BBE0C6] font-semibold">Kitchen: </span>
                  <a href={STUVVY_CORPORATE.departments.kitchen.phoneHref} className="font-bold text-white hover:underline whitespace-nowrap">
                    {STUVVY_CORPORATE.departments.kitchen.phoneDisplay}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Mail className="w-3.5 h-3.5 text-[#F8C25C] shrink-0 mt-0.5" />
                <div className="min-w-0 break-all">
                  <span className="text-[#BBE0C6] font-semibold">Email: </span>
                  <a href={STUVVY_CORPORATE.departments.corporate.emailHref} className="font-bold text-white hover:underline">
                    {STUVVY_CORPORATE.departments.corporate.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Mail className="w-3.5 h-3.5 text-[#F8C25C] shrink-0 mt-0.5" />
                <div className="min-w-0 break-all">
                  <span className="text-[#BBE0C6] font-semibold">Orders: </span>
                  <a href={STUVVY_CORPORATE.departments.kitchen.emailHref} className="font-bold text-white hover:underline">
                    {STUVVY_CORPORATE.departments.kitchen.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2 pt-1">
                <MapPin className="w-3.5 h-3.5 text-[#F8C25C] shrink-0 mt-0.5" />
                <p className="text-[11px] text-[#CBE6D3] leading-relaxed">
                  <span className="font-bold text-white">Address: </span>
                  {STUVVY_CORPORATE.address.singleLine}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#BBE0C6] font-medium">
          <p>{STUVVY_CORPORATE.copyright}</p>
          <p>
            Coimbatore, Tamil Nadu • Fresh Home Food &amp; Meal Subscriptions
          </p>
        </div>
      </div>
    </footer>
  );
};
