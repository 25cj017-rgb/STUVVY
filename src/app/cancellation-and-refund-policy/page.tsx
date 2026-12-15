import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';

export const metadata: Metadata = {
  title: 'Cancellation & Refund Policy • STUVVY',
  description: 'Clear subscription cancellation rules, 5-day delivery window, and separate refundable tiffin box deposit terms for Stuvvy.',
};

export default function CancellationRefundPolicyPage() {
  return (
    <CorporatePageShell activePath="/cancellation-and-refund-policy">
      <div className="bg-white border border-[#EAE6DF] rounded-3xl p-6 sm:p-10 shadow-sm space-y-6 text-left max-w-4xl mx-auto">
        <div className="border-b border-zinc-100 pb-4 space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#134E26]">Official Policy</span>
          <h1 className="text-3xl font-black font-heading text-zinc-950">Cancellation &amp; Refund Policy</h1>
          <p className="text-xs text-zinc-500 font-semibold">
            Transparent cancellation terms for Stuvvy Meal Subscriptions
          </p>
        </div>

        <div className="space-y-5 text-sm text-zinc-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">1. Subscription Cancellation &amp; 5-Day Window</h2>
            <p>
              Subscribers may apply to cancel their active meal subscription directly from their Customer Dashboard or through Kitchen Admin support.
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>After 5 Completed Delivery Days:</strong> Once a subscription has crossed 5 days of delivery/service from the subscription start date, the subscription and service charges are <strong>non-refundable</strong>.
              </li>
              <li>
                <strong>Within 5 Days:</strong> Eligible cancellation requests within the initial 5-day period are reviewed and calculated after deducting meals already delivered and applicable packaging charges.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">2. Refundable Insulated Tiffin Box Deposit</h2>
            <p>
              If your subscription includes a one-time refundable deposit for an insulated, refillable tiffin box, that deposit is accounted separately from the subscription/service fee. The tiffin box deposit remains held with Stuvvy until the service is discontinued and the tiffin box is returned to our team in acceptable condition, after which only the eligible deposit amount is refunded.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">3. Meal-Wise Pause &amp; Schedule Extensions</h2>
            <p>
              Instead of cancelling, subscribers may pause individual upcoming meals (Breakfast, Lunch, Dinner, or All Meals; Lunch only on Sundays) or unpause previously paused dates directly in the Meal Pause calendar. Full-day pauses automatically extend subscription validity accordingly.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">4. Refund Timeline &amp; Support</h2>
            <p>
              Approved eligible refunds (such as tiffin deposit refunds upon box return or verified pre-5-day adjustments) are settled via UPI or bank transfer within 5–7 working days after verification. For assistance, reach our Kitchen &amp; Orders Team at{' '}
              <a href={STUVVY_CORPORATE.departments.kitchen.phoneHref} className="font-bold text-[#134E26] underline">
                {STUVVY_CORPORATE.departments.kitchen.phoneDisplay}
              </a>{' '}
              or{' '}
              <a href={STUVVY_CORPORATE.departments.kitchen.emailHref} className="font-bold text-[#134E26] underline">
                {STUVVY_CORPORATE.departments.kitchen.email}
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </CorporatePageShell>
  );
}
