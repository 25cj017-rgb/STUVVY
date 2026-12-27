'use client';

import React from 'react';
import Link from 'next/link';
import { Phone, Mail, MapPin, ShieldCheck, MessageCircle } from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import { STUVVY_CORPORATE } from '../config/corporateConfig';

interface SiteFooterProps {
  compact?: boolean;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({ compact = false }) => {
  if (compact) {
    return (
      <footer className="w-full bg-tn-athangudi-tile text-[#1E3B2B] border-t border-[#CBE0D2] select-text relative overflow-hidden">
        <div className="bg-tn-temple-frieze w-full" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
          {/* App & Portal Workspace Compact Top Strip */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[#D2E2D7] text-left">
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/" className="inline-flex items-center gap-2.5 shrink-0">
                <div className="w-9 h-9 rounded-xl overflow-hidden bg-white p-0.5 shrink-0 border border-[#D49B35]/60 shadow-2xs">
                  <img
                    src="/STUVVY-LOGO.jpeg"
                    alt="Stuvvy Logo"
                    className="w-full h-full object-cover rounded-lg"
                  />
                </div>
                <div>
                  <div className="font-heading text-base font-bold text-[#144D2E] leading-none">
                    {STUVVY_CORPORATE.cloudKitchenName}
                  </div>
                  <div className="text-[11px] font-semibold text-[#8C5B12] mt-0.5">
                    Sit back and relax, let Stuvvy serve you.
                  </div>
                </div>
              </Link>

              <span className="inline-flex items-center gap-1.5 bg-white/90 border border-[#C8DFD0] rounded-full px-3 py-1 text-[11px] font-bold text-[#1C4D32] whitespace-nowrap">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2D7D50] shrink-0" />
                <span>FSSAI Reg: {STUVVY_CORPORATE.fssai.registrationNumber}</span>
              </span>
            </div>

            {/* Clean Quick Contacts & Links without ugly wrapping */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              <a
                href={STUVVY_CORPORATE.departments.kitchen.phoneHref}
                className="inline-flex items-center gap-1.5 font-bold text-[#144D2E] hover:underline whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5 text-[#8C5B12] shrink-0" />
                <span>{STUVVY_CORPORATE.departments.kitchen.phoneDisplay}</span>
              </a>
              <a
                href={STUVVY_CORPORATE.departments.kitchen.emailHref}
                className="inline-flex items-center gap-1.5 font-bold text-[#144D2E] hover:underline whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5 text-[#8C5B12] shrink-0" />
                <span>{STUVVY_CORPORATE.departments.kitchen.email}</span>
              </a>
              <a
                href={STUVVY_CORPORATE.departments.corporate.emailHref}
                className="inline-flex items-center gap-1.5 font-bold text-[#144D2E] hover:underline whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5 text-[#8C5B12] shrink-0" />
                <span>{STUVVY_CORPORATE.departments.corporate.email}</span>
              </a>
            </div>
          </div>

          {/* Quick Policy Links Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-semibold text-[#314E3D] pb-3 border-b border-[#D2E2D7]/70">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <Link href="/menu" className="hover:text-[#144D2E] hover:underline whitespace-nowrap">Daily Menu</Link>
              <Link href="/plans" className="hover:text-[#144D2E] hover:underline whitespace-nowrap">Meal Plans</Link>
              <Link href="/delivery-areas" className="hover:text-[#144D2E] hover:underline whitespace-nowrap">Delivery Areas</Link>
              <Link href="/faq" className="hover:text-[#144D2E] hover:underline whitespace-nowrap">FAQs</Link>
              <Link href="/help-and-support" className="hover:text-[#144D2E] hover:underline whitespace-nowrap">Customer Care</Link>
              <Link href="/privacy-policy" className="hover:text-[#144D2E] hover:underline whitespace-nowrap">Privacy</Link>
              <Link href="/terms-and-conditions" className="hover:text-[#144D2E] hover:underline whitespace-nowrap">Terms</Link>
              <Link href="/cancellation-and-refund-policy" className="hover:text-[#144D2E] hover:underline whitespace-nowrap">Refund Policy</Link>
              <Link href="/shipping-and-delivery-policy" className="hover:text-[#144D2E] hover:underline whitespace-nowrap">Delivery Policy</Link>
            </div>
            <span className="text-[#4E6959] whitespace-nowrap">Coimbatore, Tamil Nadu</span>
          </div>

          {/* Bottom Copyright, Portals & Social Row */}
          <div className="flex flex-col lg:flex-row items-center justify-between gap-3 text-xs text-[#436150] font-medium">
            <p className="text-center lg:text-left">{STUVVY_CORPORATE.copyright}</p>

            <div className="flex items-center gap-2.5 flex-wrap justify-center">
              <Link href="/#dashboard" className="hover:text-[#144D2E] underline-offset-4 hover:underline whitespace-nowrap">
                Customer Account
              </Link>
              <span className="text-[#8FB59E]">•</span>
              <Link href="/#executive" className="hover:text-[#144D2E] underline-offset-4 hover:underline whitespace-nowrap">
                Delivery Executive
              </Link>
              <span className="text-[#8FB59E]">•</span>
              <Link href="/admin" className="hover:text-[#144D2E] underline-offset-4 hover:underline whitespace-nowrap">
                Admin &amp; Kitchen POS
              </Link>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={STUVVY_CORPORATE.social.instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Instagram (${STUVVY_CORPORATE.social.instagramHandle})`}
                title={`Instagram (${STUVVY_CORPORATE.social.instagramHandle})`}
                className="w-8 h-8 rounded-full bg-white hover:bg-[#FDF2F8] border border-[#E6C9D8] text-[#9D174D] inline-flex items-center justify-center transition-colors shadow-2xs"
              >
                <InstagramIcon className="w-4 h-4" />
              </a>
              <a
                href={STUVVY_CORPORATE.social.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`WhatsApp (${STUVVY_CORPORATE.social.whatsappDisplay})`}
                title={`WhatsApp (${STUVVY_CORPORATE.social.whatsappDisplay})`}
                className="w-8 h-8 rounded-full bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] inline-flex items-center justify-center transition-colors shadow-2xs"
              >
                <MessageCircle className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="w-full bg-tn-athangudi-tile text-[#1E3B2B] border-t border-[#CBE0D2] select-text relative overflow-hidden">
      <div className="bg-tn-temple-frieze w-full" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 pb-8 border-b border-[#D2E2D7] text-left items-start">
          {/* 1. BRAND IDENTITY & FSSAI */}
          <div className="sm:col-span-2 lg:col-span-3 space-y-3.5">
            <Link href="/" className="inline-flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl overflow-hidden bg-white p-0.5 shrink-0 border border-[#D49B35]/60 shadow-xs">
                <img
                  src="/STUVVY-LOGO.jpeg"
                  alt="Stuvvy Logo"
                  className="w-full h-full object-cover rounded-lg"
                />
              </div>
              <div>
                <div className="font-heading text-xl font-bold text-[#144D2E] leading-none">
                  {STUVVY_CORPORATE.cloudKitchenName}
                </div>
                <div className="text-[11px] font-semibold text-[#8C5B12] mt-1">
                  Sit back and relax, let Stuvvy serve you.
                </div>
              </div>
            </Link>

            <p className="text-xs text-[#3C5849] leading-relaxed max-w-sm">
              Authentic traditional South Indian home-style meals and flexible daily, weekly, and monthly food subscriptions across Coimbatore, Tamil Nadu.
            </p>

            <div className="flex flex-wrap gap-2">
              <div className="inline-flex items-center gap-2 bg-white/85 border border-[#C8DFD0] rounded-xl px-3 py-1.5 text-[11px] font-bold text-[#1C4D32]">
                <ShieldCheck className="w-4 h-4 text-[#2D7D50] shrink-0" />
                <span>Cloud Kitchen: {STUVVY_CORPORATE.cloudKitchenName} • FSSAI Reg. No: {STUVVY_CORPORATE.fssai.registrationNumber}</span>
              </div>
            </div>
          </div>

          {/* 2. EXPLORE STUVVY */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[11px] font-black uppercase tracking-wider text-[#8C5B12] whitespace-nowrap">
              Explore Stuvvy
            </h3>
            <ul className="space-y-2 text-xs font-semibold text-[#314E3D]">
              <li>
                <Link href="/menu" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  Daily Menu
                </Link>
              </li>
              <li>
                <Link href="/plans" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  Meal Plans
                </Link>
              </li>
              <li>
                <Link href="/delivery-areas" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  Delivery Areas
                </Link>
              </li>
              <li>
                <Link href="/partner-with-us" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  Partner / Franchise
                </Link>
              </li>
              <li>
                <Link href="/about-us" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/our-team" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  Our Team
                </Link>
              </li>
              <li>
                <Link href="/contact-us" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/app" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  Get Mobile App
                </Link>
              </li>
            </ul>
          </div>

          {/* 3. HELP & POLICIES */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[11px] font-black uppercase tracking-wider text-[#8C5B12] whitespace-nowrap">
              Support Policies
            </h3>
            <ul className="space-y-2 text-xs font-semibold text-[#314E3D]">
              <li>
                <Link href="/help-and-support" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  Customer Care
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  FAQs
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms-and-conditions" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/cancellation-and-refund-policy" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  Refund Policy
                </Link>
              </li>
              <li>
                <Link href="/shipping-and-delivery-policy" className="hover:text-[#144D2E] hover:underline transition-colors whitespace-nowrap">
                  Delivery Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* 4. REACH OUR KITCHEN */}
          <div className="sm:col-span-2 lg:col-span-5 space-y-3">
            <h3 className="text-[11px] font-black uppercase tracking-wider text-[#8C5B12] whitespace-nowrap">
              Reach Our Kitchen
            </h3>
            <div className="grid grid-cols-1 gap-2.5 text-xs text-[#2E483A] bg-white/85 border border-[#CEE2D5] rounded-2xl p-4 shadow-2xs">
              <div className="flex items-start gap-2.5 min-w-0">
                <Phone className="w-3.5 h-3.5 text-[#8C5B12] shrink-0 mt-0.5" />
                <div className="min-w-0 flex flex-wrap items-baseline gap-x-1.5">
                  <span className="text-[#4E6959] font-semibold">Management &amp; Partnerships:</span>
                  <a href={STUVVY_CORPORATE.departments.corporate.phoneHref} className="font-bold text-[#144D2E] hover:underline whitespace-nowrap">
                    {STUVVY_CORPORATE.departments.corporate.phoneDisplay}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5 min-w-0">
                <Phone className="w-3.5 h-3.5 text-[#8C5B12] shrink-0 mt-0.5" />
                <div className="min-w-0 flex flex-wrap items-baseline gap-x-1.5">
                  <span className="text-[#4E6959] font-semibold">Kitchen &amp; Orders Care:</span>
                  <a href={STUVVY_CORPORATE.departments.kitchen.phoneHref} className="font-bold text-[#144D2E] hover:underline whitespace-nowrap">
                    {STUVVY_CORPORATE.departments.kitchen.phoneDisplay}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5 min-w-0">
                <Mail className="w-3.5 h-3.5 text-[#8C5B12] shrink-0 mt-0.5" />
                <div className="min-w-0 flex flex-wrap items-baseline gap-x-1.5">
                  <span className="text-[#4E6959] font-semibold">Support Email:</span>
                  <a href={STUVVY_CORPORATE.departments.corporate.emailHref} className="font-bold text-[#144D2E] hover:underline [overflow-wrap:anywhere]">
                    {STUVVY_CORPORATE.departments.corporate.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5 min-w-0">
                <Mail className="w-3.5 h-3.5 text-[#8C5B12] shrink-0 mt-0.5" />
                <div className="min-w-0 flex flex-wrap items-baseline gap-x-1.5">
                  <span className="text-[#4E6959] font-semibold">Orders Desk:</span>
                  <a href={STUVVY_CORPORATE.departments.kitchen.emailHref} className="font-bold text-[#144D2E] hover:underline [overflow-wrap:anywhere]">
                    {STUVVY_CORPORATE.departments.kitchen.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5 pt-2 border-t border-[#E2ECE5]">
                <MapPin className="w-3.5 h-3.5 text-[#8C5B12] shrink-0 mt-0.5" />
                <p className="text-[11px] text-[#3B5647] leading-relaxed">
                  <span className="font-bold text-[#144D2E]">Kitchen &amp; Office: </span>
                  {STUVVY_CORPORATE.address.singleLine}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-5 flex flex-col lg:flex-row items-center justify-between gap-4 text-xs text-[#436150] font-medium">
          <p className="text-center lg:text-left">{STUVVY_CORPORATE.copyright}</p>

          <div className="flex items-center gap-2.5 flex-wrap justify-center">
            <Link href="/#dashboard" className="hover:text-[#144D2E] underline-offset-4 hover:underline whitespace-nowrap">
              Customer Account
            </Link>
            <span className="text-[#8FB59E]">•</span>
            <Link href="/#executive" className="hover:text-[#144D2E] underline-offset-4 hover:underline whitespace-nowrap">
              Delivery Executive
            </Link>
            <span className="text-[#8FB59E]">•</span>
            <Link href="/admin" className="hover:text-[#144D2E] underline-offset-4 hover:underline whitespace-nowrap">
              Admin &amp; Kitchen POS
            </Link>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <p className="whitespace-nowrap">Coimbatore, Tamil Nadu</p>
            <div className="flex items-center gap-2">
              <a
                href={STUVVY_CORPORATE.social.instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Instagram (${STUVVY_CORPORATE.social.instagramHandle})`}
                title={`Instagram (${STUVVY_CORPORATE.social.instagramHandle})`}
                className="w-8 h-8 rounded-full bg-white hover:bg-[#FDF2F8] border border-[#E6C9D8] text-[#9D174D] inline-flex items-center justify-center transition-colors shadow-2xs"
              >
                <InstagramIcon className="w-4 h-4" />
              </a>
              <a
                href={STUVVY_CORPORATE.social.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`WhatsApp (${STUVVY_CORPORATE.social.whatsappDisplay})`}
                title={`WhatsApp (${STUVVY_CORPORATE.social.whatsappDisplay})`}
                className="w-8 h-8 rounded-full bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] inline-flex items-center justify-center transition-colors shadow-2xs"
              >
                <MessageCircle className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
