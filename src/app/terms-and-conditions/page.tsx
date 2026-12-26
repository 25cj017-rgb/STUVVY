import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { buildPageMetadata } from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'Terms of Service',
  description: 'Terms and Conditions governing Stuvvy.in cloud kitchen meal orders and monthly subscriptions in Coimbatore.',
  path: '/terms-and-conditions',
});

export default function TermsPage() {
  return (
    <CorporatePageShell activePath="/terms-and-conditions">
      <div className="bg-white border border-[#EAE6DF] rounded-3xl p-6 sm:p-10 shadow-sm space-y-6 text-left max-w-4xl mx-auto">
        <div className="border-b border-zinc-100 pb-4 space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#134E26]">Official Policy</span>
          <h1 className="text-3xl font-black font-heading text-zinc-950">Terms of Service</h1>
          <p className="text-xs text-zinc-500 font-semibold">
            Cloud Kitchen: {STUVVY_CORPORATE.cloudKitchenName} • FSSAI Reg No: {STUVVY_CORPORATE.fssai.registrationNumber} ({STUVVY_CORPORATE.fssai.registrationYear})
          </p>
        </div>

        <div className="space-y-5 text-sm text-zinc-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">1. Service Scope &amp; Business Entity</h2>
            <p>
              This platform ({STUVVY_CORPORATE.websiteUrl}) is operated by Cloud Kitchen <strong>{STUVVY_CORPORATE.cloudKitchenName}</strong> ({STUVVY_CORPORATE.address.singleLine}). {STUVVY_CORPORATE.cloudKitchenName} prepares and delivers traditional South Indian home-style meals (Breakfast, Lunch, and Dinner from Monday to Saturday, and Lunch Only on Sundays) within active service zones across Coimbatore, Tamil Nadu.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">2. Meal Scheduling</h2>
            <p>
              Daily, weekly, and monthly subscriptions activate upon payment confirmation. Subscribers can view scheduled menus and manage meal-wise pauses for upcoming scheduled dates directly in their account dashboard in accordance with kitchen cut-off guidelines.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">3. Insulated Tiffin Box Deposit</h2>
            <p>
              Where a subscriber chooses the optional refundable insulated lunch box packaging, the one-time refundable deposit is accounted separately from meal subscription charges and remains refundable upon return of the insulated tiffin box in acceptable, clean condition upon service discontinuation.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">4. Customer Responsibilities</h2>
            <p>
              Customers must provide accurate contact numbers, reachable delivery addresses, and timely instructions for gate/office entry. Repeated non-availability at the delivery location may result in a delivery being logged as not delivered.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">5. Governing Law</h2>
            <p>
              These terms are governed by the laws of India, with jurisdiction in Coimbatore, Tamil Nadu. For questions, contact{' '}
              <a href={STUVVY_CORPORATE.departments.kitchen.emailHref} className="font-bold text-[#134E26] underline">
                {STUVVY_CORPORATE.departments.kitchen.email}
              </a>{' '}
              or{' '}
              <a href={STUVVY_CORPORATE.departments.corporate.emailHref} className="font-bold text-[#134E26] underline">
                {STUVVY_CORPORATE.departments.corporate.email}
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </CorporatePageShell>
  );
}
