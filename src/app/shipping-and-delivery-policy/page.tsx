import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { buildPageMetadata } from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'Shipping & Delivery Policy (Coimbatore Timings)',
  description: 'Coimbatore service zones, daily Breakfast/Lunch/Dinner timings, Sunday Lunch schedule, and tiffin delivery terms for Stuvvy.in.',
  path: '/shipping-and-delivery-policy',
});

export default function ShippingDeliveryPolicyPage() {
  return (
    <CorporatePageShell activePath="/shipping-and-delivery-policy">
      <div className="bg-white border border-[#EAE6DF] rounded-3xl p-6 sm:p-10 shadow-sm space-y-6 text-left max-w-4xl mx-auto">
        <div className="border-b border-zinc-100 pb-4 space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#134E26]">Official Policy</span>
          <h1 className="text-3xl font-black font-heading text-zinc-950">Delivery Policy</h1>
          <p className="text-xs text-zinc-500 font-semibold">
            Cloud Kitchen: {STUVVY_CORPORATE.cloudKitchenName} • Fresh local kitchen-to-doorstep delivery across Coimbatore, Tamil Nadu
          </p>
        </div>

        <div className="space-y-5 text-sm text-zinc-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">1. Current Delivery Coverage</h2>
            <p>
              All Stuvvy meals are freshly prepared daily and delivered directly by our assigned local delivery executives across Coimbatore, including {STUVVY_CORPORATE.serviceAreas.slice(0, 5).join(', ')}, and nearby Coimbatore service areas. We do not ship cooked meals outside Coimbatore through courier services.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">2. Weekly Delivery Schedule</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Monday to Saturday:</strong> Breakfast, Lunch, and Dinner deliveries as per the customer’s active subscription plan and non-paused schedule.
              </li>
              <li>
                <strong>Sundays:</strong> Lunch Only service. Breakfast and Dinner are not scheduled on Sundays.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">3. Delivery Coordination</h2>
            <p>
              Traffic, weather, or apartment/office security access conditions may cause minor delivery window variations. Subscribers can verify live meal statuses (`Pending`, `Out for Delivery`, `Delivered`) in their account or contact our Kitchen &amp; Orders Team directly at{' '}
              <a href={STUVVY_CORPORATE.departments.kitchen.phoneHref} className="font-bold text-[#134E26] underline">
                {STUVVY_CORPORATE.departments.kitchen.phoneDisplay}
              </a>{' '}
              for immediate delivery assistance.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">4. Kitchen Dispatch Contact</h2>
            <p>
              Kitchen &amp; Orders Email:{' '}
              <a href={STUVVY_CORPORATE.departments.kitchen.emailHref} className="font-bold text-[#134E26] underline">
                {STUVVY_CORPORATE.departments.kitchen.email}
              </a>
              <br />
              Registered Office Address: {STUVVY_CORPORATE.address.singleLine}
            </p>
          </section>
        </div>
      </div>
    </CorporatePageShell>
  );
}
