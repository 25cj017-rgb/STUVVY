import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { buildPageMetadata } from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'Privacy Policy',
  description: 'Privacy Policy detailing how Stuvvy.in collects, uses, and protects customer and subscriber data in Coimbatore.',
  path: '/privacy-policy',
});

export default function PrivacyPolicyPage() {
  return (
    <CorporatePageShell activePath="/privacy-policy">
      <div className="bg-white border border-[#EAE6DF] rounded-3xl p-6 sm:p-10 shadow-sm space-y-6 text-left max-w-4xl mx-auto">
        <div className="border-b border-zinc-100 pb-4 space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#134E26]">Official Policy</span>
          <h1 className="text-3xl font-black font-heading text-zinc-950">Privacy Policy</h1>
          <p className="text-xs text-zinc-500 font-semibold">
            Effective Date: {STUVVY_CORPORATE.foundedDate} • Cloud Kitchen: {STUVVY_CORPORATE.cloudKitchenName} ({STUVVY_CORPORATE.address.cityPin} {STUVVY_CORPORATE.address.stateCountry})
          </p>
        </div>

        <div className="space-y-5 text-sm text-zinc-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">1. Information We Collect</h2>
            <p>
              When you subscribe to daily, weekly, or monthly home-style meal plans, place an order, or submit an enquiry on www.stuvvy.in, we collect only the details needed to prepare and deliver your meals accurately: full name, mobile number, email address, delivery address, locality, subscription plan preferences, meal pause requests, and payment confirmation references.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">2. How We Use Information</h2>
            <p>
              Your contact and delivery details are used strictly to verify subscriber accounts, assign daily kitchen dispatches to our delivery executives, process meal-wise pause or unpause extensions, handle subscription cancellations and eligible tiffin deposit refunds, and respond to support enquiries.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">3. Data Handling</h2>
            <p>
              Stuvvy does not sell or rent customer personal data to third-party marketers. Assigned delivery executives only receive the customer name, mobile number, delivery address, and active meal details strictly required to complete that day’s delivery.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">4. Payment Security</h2>
            <p>
              Payment transactions made through authorized digital payment channels or verified administrator settlement do not expose or store your banking passwords, UPI PINs, or card CVV numbers on Stuvvy servers.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">5. Privacy Requests</h2>
            <p>
              To update, correct, or request deletion of your customer details, please contact us at{' '}
              <a href={STUVVY_CORPORATE.departments.corporate.emailHref} className="font-bold text-[#134E26] underline">
                {STUVVY_CORPORATE.departments.corporate.email}
              </a>{' '}
              or call{' '}
              <a href={STUVVY_CORPORATE.departments.corporate.phoneHref} className="font-bold text-[#134E26] underline">
                {STUVVY_CORPORATE.departments.corporate.phoneDisplay}
              </a>
              .
            </p>
            <p className="text-xs text-zinc-500">
              Registered Business Address: {STUVVY_CORPORATE.address.singleLine}
            </p>
          </section>
        </div>
      </div>
    </CorporatePageShell>
  );
}
