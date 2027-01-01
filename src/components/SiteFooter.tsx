'use client';

import React from 'react';
import Link from 'next/link';
import { Phone, Mail, MapPin, ShieldCheck, MessageCircle, ExternalLink } from 'lucide-react';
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
              <a
                href={STUVVY_CORPORATE.swiggy.orderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#C2410C] font-bold hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Order on Swiggy</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <Link href="/plans" className="hover:text-[#144D2E] hover:underline whitespace-nowrap">Meal Plans</Link>
              <Link href="/delivery-areas" className="hover:text-[#144D2E] hover:underline whitespace-nowrap">Outlets &amp; Areas</Link>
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
    <footer className="w-full bg-[#F5EFE2] text-[#1E3B2B] border-t border-[#DFD4BE] select-text relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-[#DFD4BE] text-left items-start">
          {/* 1. BRAND IDENTITY & FSSAI */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-full overflow-hidden bg-white p-0.5 shrink-0 border border-[#D49B35]/50">
                <img
                  src="/STUVVY-LOGO.jpeg"
                  alt="Stuvvy Logo"
                  className="w-full h-full object-cover rounded-full"
                />
              </div>
              <div>
                <div className="font-heading text-xl font-semibold text-[#0B261A] leading-none">
                  {STUVVY_CORPORATE.cloudKitchenName}
                </div>
                <div className="text-[11px] font-medium text-[#7A5214] mt-1">
                  Sit back and relax, let Stuvvy serve you.
                </div>
              </div>
            </Link>

            <p className="text-xs text-[#4B584F] leading-relaxed max-w-sm">
              Daily South Indian home-style meal subscriptions in Coimbatore, Tamil Nadu.
            </p>

            <div className="inline-flex items-center gap-2 text-[11px] font-semibold text-[#234C35] pt-1">
              <ShieldCheck className="w-4 h-4 text-[#2D7D50] shrink-0" />
              <span>FSSAI Reg. No: {STUVVY_CORPORATE.fssai.registrationNumber}</span>
            </div>
          </div>

          {/* 2. EXPLORE */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#7A5214] whitespace-nowrap">
              Explore
            </h3>
            <ul className="space-y-2 text-xs font-medium text-[#2F4437]">
              <li>
                <Link href="/menu" className="hover:text-[#0B261A] hover:underline transition-colors whitespace-nowrap">
                  Daily Menu
                </Link>
              </li>
              <li>
                <a
                  href={STUVVY_CORPORATE.swiggy.orderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#C2410C] font-bold hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Order on Swiggy</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
              <li>
                <Link href="/plans" className="hover:text-[#0B261A] hover:underline transition-colors whitespace-nowrap">
                  Meal Plans
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-[#0B261A] hover:underline transition-colors whitespace-nowrap">
                  Registration Form
                </Link>
              </li>
              <li>
                <Link href="/delivery-areas" className="hover:text-[#0B261A] hover:underline transition-colors whitespace-nowrap">
                  Our Outlets &amp; Areas
                </Link>
              </li>
              <li>
                <Link href="/partner-with-us" className="hover:text-[#0B261A] hover:underline transition-colors whitespace-nowrap">
                  Partner / Franchise
                </Link>
              </li>
              <li>
                <Link href="/about-us" className="hover:text-[#0B261A] hover:underline transition-colors whitespace-nowrap">
                  About &amp; Team
                </Link>
              </li>
              <li>
                <Link href="/app" className="hover:text-[#0B261A] hover:underline transition-colors whitespace-nowrap">
                  Mobile App
                </Link>
              </li>
            </ul>
          </div>

          {/* 3. POLICIES */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#7A5214] whitespace-nowrap">
              Support
            </h3>
            <ul className="space-y-2 text-xs font-medium text-[#2F4437]">
              <li>
                <Link href="/help-and-support" className="hover:text-[#0B261A] hover:underline transition-colors whitespace-nowrap">
                  Customer Care
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-[#0B261A] hover:underline transition-colors whitespace-nowrap">
                  FAQs
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-[#0B261A] hover:underline transition-colors whitespace-nowrap">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms-and-conditions" className="hover:text-[#0B261A] hover:underline transition-colors whitespace-nowrap">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/cancellation-and-refund-policy" className="hover:text-[#0B261A] hover:underline transition-colors whitespace-nowrap">
                  Refund Policy
                </Link>
              </li>
              <li>
                <Link href="/shipping-and-delivery-policy" className="hover:text-[#0B261A] hover:underline transition-colors whitespace-nowrap">
                  Delivery Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* 4. KITCHEN DESK */}
          <div className="sm:col-span-2 lg:col-span-4">
            <div className="bento-bezel">
              <div className="bento-core p-4 sm:p-5 space-y-3 text-xs text-[#2F4437]">
                <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#7A5214] whitespace-nowrap">
                  Coimbatore Kitchen Desk
                </h3>

                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-[#F5EFE2] border border-[#DFD4BE] flex items-center justify-center shrink-0">
                    <Phone className="w-3.5 h-3.5 text-[#7A5214]" />
                  </span>
                  <div className="min-w-0 flex flex-wrap items-baseline gap-x-1.5">
                    <a href={STUVVY_CORPORATE.departments.kitchen.phoneHref} className="font-bold text-[#0B261A] hover:underline whitespace-nowrap">
                      {STUVVY_CORPORATE.departments.kitchen.phoneDisplay}
                    </a>
                    <span className="text-[#B8B09E]">•</span>
                    <a href={STUVVY_CORPORATE.departments.corporate.phoneHref} className="font-bold text-[#0B261A] hover:underline whitespace-nowrap">
                      {STUVVY_CORPORATE.departments.corporate.phoneDisplay}
                    </a>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-[#EFF7F1] border border-[#CBE0D2] flex items-center justify-center shrink-0">
                    <Mail className="w-3.5 h-3.5 text-[#144D2E]" />
                  </span>
                  <div className="min-w-0 flex flex-wrap items-baseline gap-x-1.5">
                    <a href={STUVVY_CORPORATE.departments.kitchen.emailHref} className="font-semibold text-[#0B261A] hover:underline [overflow-wrap:anywhere]">
                      {STUVVY_CORPORATE.departments.kitchen.email}
                    </a>
                    <span className="text-[#B8B09E]">•</span>
                    <a href={STUVVY_CORPORATE.departments.corporate.emailHref} className="font-semibold text-[#0B261A] hover:underline [overflow-wrap:anywhere]">
                      {STUVVY_CORPORATE.departments.corporate.email}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-2 border-t border-[#ECE4D3]">
                  <span className="w-7 h-7 rounded-full bg-[#FAF8F2] border border-[#E4D9C5] flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#8C3B2B]" />
                  </span>
                  <p className="text-[11px] text-[#4B584F] leading-relaxed">
                    {STUVVY_CORPORATE.address.singleLine}
                  </p>
                </div>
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
