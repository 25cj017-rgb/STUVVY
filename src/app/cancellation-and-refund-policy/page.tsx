import type { Metadata } from 'next';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { buildPageMetadata } from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'Refund & Cancellation Policy',
  description: 'Transparent 5-day cancellation window and refundable ₹699 insulated tiffin box deposit terms for Stuvvy.in Coimbatore.',
  path: '/cancellation-and-refund-policy',
});

export default function CancellationRefundPolicyPage() {
  return (
    <CorporatePageShell activePath="/cancellation-and-refund-policy">
      <div className="bg-white border border-[#EAE6DF] rounded-3xl p-6 sm:p-10 shadow-sm space-y-6 text-left max-w-4xl mx-auto">
        <div className="border-b border-zinc-100 pb-4 space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#134E26]">Official Policy</span>
          <h1 className="text-3xl font-black font-heading text-zinc-950">Refund Policy</h1>
          <p className="text-xs text-zinc-500 font-semibold">
            Transparent cancellation terms for {STUVVY_CORPORATE.cloudKitchenName} (Cloud Kitchen) Meal Subscriptions
          </p>
        </div>

        <div className="space-y-5 text-sm text-zinc-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">1. Five-Day Cancellation Window</h2>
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
            <h2 className="text-base font-black font-heading text-zinc-950">Refund Eligibility Summary</h2>
            <div className="md:hidden space-y-2.5 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-1">
                <div className="font-extrabold text-[#0B261A]">Within First 5 Days</div>
                <div><strong>Subscription Fee:</strong> Pro-rated less delivered meals</div>
                <div><strong>Tiffin Box Deposit:</strong> Refundable upon box return</div>
                <div><strong>Settlement:</strong> 5–7 Working Days</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FEF2F2]/60 border border-[#FECACA] space-y-1">
                <div className="font-extrabold text-[#0B261A]">After 5 Completed Days</div>
                <div><strong>Subscription Fee:</strong> <span className="font-bold text-[#C62828]">Non-refundable</span></div>
                <div><strong>Tiffin Box Deposit:</strong> Refundable upon box return</div>
                <div><strong>Settlement:</strong> 5–7 Working Days</div>
              </div>
            </div>
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-[#E4D9C5]">
              <table className="w-full text-left border-collapse table-fixed min-w-[540px] text-xs">
                <thead className="bg-[#FBF7EE] border-b border-[#E4D9C5] text-[10px] font-black uppercase tracking-wider text-[#525B55]">
                  <tr>
                    <th className="py-3 px-4 w-[28%]">Cancellation Timing</th>
                    <th className="py-3 px-3 w-[30%]">Subscription Fee</th>
                    <th className="py-3 px-3 w-[24%]">Tiffin Box Deposit</th>
                    <th className="py-3 px-3 w-[18%] text-right">Settlement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9D5] text-zinc-800 align-top tabular-nums">
                  <tr>
                    <td className="py-3 px-4 font-bold text-[#0B261A]">Within First 5 Days</td>
                    <td className="py-3 px-3">Pro-rated less delivered meals</td>
                    <td className="py-3 px-3">Refundable upon box return</td>
                    <td className="py-3 px-3 text-right font-semibold">5–7 Working Days</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-bold text-[#0B261A]">After 5 Completed Days</td>
                    <td className="py-3 px-3 font-bold text-[#C62828]">Non-refundable</td>
                    <td className="py-3 px-3">Refundable upon box return</td>
                    <td className="py-3 px-3 text-right font-semibold">5–7 Working Days</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">3. Schedule Extensions</h2>
            <p>
              Instead of cancelling, subscribers may pause individual upcoming meals (Breakfast, Lunch, Dinner, or All Meals; Lunch only on Sundays) or unpause previously paused dates directly in the Meal Pause calendar. Full-day pauses automatically extend subscription validity accordingly.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black font-heading text-zinc-950">4. Refund Timeline</h2>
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
