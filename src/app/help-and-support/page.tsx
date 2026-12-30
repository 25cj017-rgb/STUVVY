import type { Metadata } from 'next';
import Link from 'next/link';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { Phone, Mail, MessageSquare, HelpCircle, ArrowRight } from 'lucide-react';
import { JsonLd } from '@/components/JsonLd';
import { HelpSupportInteractiveSection } from '@/components/HelpSupportInteractiveSection';
import { buildPageMetadata, buildBreadcrumbSchema } from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'Customer Care & Subscriber Support',
  description:
    'Get quick support for Stuvvy daily meal deliveries, meal-wise pause calendar, plan transfers, and corporate bulk food enquiries in Coimbatore.',
  path: '/help-and-support',
  keywords: ['Stuvvy customer support', 'Coimbatore meal delivery help', 'Stuvvy orders support'],
});

export default function HelpAndSupportPage() {
  return (
    <CorporatePageShell activePath="/help-and-support">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Customer Care', path: '/help-and-support' },
        ])}
      />
      <div className="max-w-4xl mx-auto space-y-6 text-left">
        <div className="bg-white border border-[#EAE6DF] rounded-3xl p-6 sm:p-10 shadow-sm space-y-3">
          <div className="inline-flex items-center gap-2 bg-[#EAF7EE] border border-[#C9E7D2] text-[#134E26] px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Customer Support</span>
          </div>
          <h1 className="text-3xl font-black font-heading text-zinc-950">Customer Care</h1>
          <p className="text-sm text-zinc-600 font-medium">
            Raise a support ticket, chat live with Stuvvy Kitchen Admin, or connect directly for delivery, meal pause, and subscription assistance.
          </p>
        </div>

        <HelpSupportInteractiveSection />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-black font-heading text-zinc-950">
              {STUVVY_CORPORATE.departments.kitchen.title}
            </h2>
            <p className="text-xs text-zinc-600">
              Daily food orders, weekly/monthly plans, delivery tracking, feedback, and meal pause assistance.
            </p>
            <div className="space-y-2 text-xs font-bold">
              <div>Phone: {STUVVY_CORPORATE.departments.kitchen.phoneDisplay}</div>
              <div>Email: {STUVVY_CORPORATE.departments.kitchen.email}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={STUVVY_CORPORATE.departments.kitchen.phoneHref}
                className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call</span>
              </a>
              <a
                href={STUVVY_CORPORATE.departments.kitchen.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black inline-flex items-center gap-1.5"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
              <a
                href={STUVVY_CORPORATE.departments.kitchen.emailHref}
                className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </a>
            </div>
          </div>

          <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-black font-heading text-zinc-950">
              {STUVVY_CORPORATE.departments.corporate.title}
            </h2>
            <p className="text-xs text-zinc-600">
              Corporate meal subscriptions, IT park collaborations, partnerships, and business enquiries.
            </p>
            <div className="space-y-2 text-xs font-bold">
              <div>Phone: {STUVVY_CORPORATE.departments.corporate.phoneDisplay}</div>
              <div>Email: {STUVVY_CORPORATE.departments.corporate.email}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={STUVVY_CORPORATE.departments.corporate.phoneHref}
                className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call</span>
              </a>
              <a
                href={STUVVY_CORPORATE.departments.corporate.emailHref}
                className="px-3.5 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </a>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#EAE6DF] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs text-zinc-700 font-semibold">
            Submit a written enquiry with department routing on our Contact Us page.
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link href="/faq" className="px-4 py-2 rounded-xl bg-[#FBF7EE] border border-[#EAE6DF] text-xs font-black text-zinc-900">
              Read FAQs
            </Link>
            <Link href="/contact-us" className="px-4 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-xs font-black inline-flex items-center gap-1.5">
              <span>Enquiry Form</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </CorporatePageShell>
  );
}
