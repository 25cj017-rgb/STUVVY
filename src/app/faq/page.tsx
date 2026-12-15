import type { Metadata } from 'next';
import Link from 'next/link';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';

export const metadata: Metadata = {
  title: 'FAQs • STUVVY',
  description: 'Frequently asked questions about Stuvvy home-style meal subscriptions, Coimbatore delivery, pausing meals, and support.',
};

const FAQ_ITEMS = [
  {
    q: 'What types of food does Stuvvy serve?',
    a: 'Stuvvy prepares traditional South Indian home-style meals including native rice and millet varieties, kolambu, poriyal, steamed foods, healthy breakfast options, balanced meals, juices, and fruit combinations — focused on everyday home-kitchen taste rather than hotel or restaurant food.',
  },
  {
    q: 'Which areas in Coimbatore do you currently deliver to?',
    a: `We currently serve 6+ locations across Coimbatore including ${STUVVY_CORPORATE.serviceAreas.slice(0, 5).join(', ')}, and nearby service areas.`,
  },
  {
    q: 'What is Stuvvy’s Sunday meal schedule?',
    a: 'Monday to Saturday, Breakfast, Lunch, and Dinner are scheduled. On Sundays, Stuvvy prepares and delivers Lunch Only.',
  },
  {
    q: 'Can I pause only one meal (e.g., Lunch) on a particular date?',
    a: 'Yes. Using the meal-wise pause feature in your My Account dashboard, you can pause Breakfast, Lunch, Dinner, or All Meals individually on any upcoming scheduled date. Full-day pauses automatically extend your plan end date.',
  },
  {
    q: 'How is the refundable insulated tiffin box deposit handled if I cancel?',
    a: 'If your subscription includes a one-time refundable deposit for an insulated refillable tiffin box, it is tracked separately from your meal subscription charges. Subscription fees are non-refundable once 5 days of delivery have crossed, while the insulated box deposit remains refundable upon returning the box in acceptable condition.',
  },
  {
    q: 'Who do I contact for orders vs corporate meal enquiries?',
    a: `For daily orders, pauses, or delivery assistance, call our Kitchen & Orders Team at ${STUVVY_CORPORATE.departments.kitchen.phoneDisplay} or email ${STUVVY_CORPORATE.departments.kitchen.email}. For corporate meal subscriptions or partnerships, call ${STUVVY_CORPORATE.departments.corporate.phoneDisplay} or email ${STUVVY_CORPORATE.departments.corporate.email}.`,
  },
];

export default function FaqPage() {
  return (
    <CorporatePageShell activePath="/faq">
      <div className="max-w-4xl mx-auto space-y-6 text-left">
        <div className="bg-white border border-[#EAE6DF] rounded-3xl p-6 sm:p-10 shadow-sm space-y-3">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#134E26]">Customer Support</span>
          <h1 className="text-3xl font-black font-heading text-zinc-950">Frequently Asked Questions</h1>
          <p className="text-sm text-zinc-600 font-medium">
            Clear answers about Stuvvy meal plans, Coimbatore deliveries, pauses, and support channels.
          </p>
        </div>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item, i) => (
            <div key={i} className="bg-white border border-[#EAE6DF] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-2">
              <h2 className="text-base font-black font-heading text-zinc-950">{item.q}</h2>
              <p className="text-sm text-zinc-700 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>

        <div className="bg-[#EAF7EE] border border-[#C9E7D2] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs font-bold text-[#102A18]">
            Still have a question for our Kitchen or Corporate team?
          </div>
          <Link
            href="/contact-us"
            className="px-4 py-2.5 rounded-xl bg-[#134E26] hover:bg-[#0E3A1C] text-white text-xs font-black text-center shrink-0"
          >
            Go to Contact Us
          </Link>
        </div>
      </div>
    </CorporatePageShell>
  );
}
