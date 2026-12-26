import type { Metadata } from 'next';
import Link from 'next/link';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { JsonLd } from '@/components/JsonLd';
import {
  buildPageMetadata,
  buildBreadcrumbSchema,
  STUVVY_KEYWORD_CLUSTERS,
} from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'Frequently Asked Questions (Meal Pause, Delivery, Pricing & Refund)',
  description:
    'Answers to common questions about Stuvvy affordable home-style meal plans (₹1,399+), Coimbatore delivery zones, single-meal pause rules, insulated tiffin box deposit, and support.',
  path: '/faq',
  keywords: [
    ...STUVVY_KEYWORD_CLUSTERS.coreCommercial,
    'Stuvvy meal pause rules',
    'Stuvvy refundable tiffin box deposit',
    'why Stuvvy is affordable',
  ],
});

const FAQ_ITEMS = [
  {
    q: 'Why is Stuvvy so affordable (starting at ₹1,399/month) while still serving healthy food?',
    a: 'As a dedicated Cloud Kitchen (Stuvvy.in), we have zero expensive AC dining-hall rent, no middleman markups on direct subscriptions, and near-zero food waste because we cook strictly to confirmed subscriber quantities. Those savings go straight into freshly milled heritage rice, millets, seasonal vegetables, and zero-soda homestyle cooking.',
  },
  {
    q: 'What types of food does Stuvvy.in serve?',
    a: 'Stuvvy.in (Stuvvy Cloud Kitchen) prepares freshly cooked South Indian home-style meals including native rice and millet varieties, slow-simmered kolambu, seasonal poriyal, steamed tiffins, protein bowls, spiced buttermilk, and fresh fruit combinations crafted with gentle homestyle seasoning rather than heavy commercial gravies.',
  },
  {
    q: 'Which areas in Coimbatore do you currently deliver to?',
    a: `We currently deliver across 8 active Coimbatore locations: ${STUVVY_CORPORATE.serviceAreas.slice(0, -1).join(', ')}, and ${STUVVY_CORPORATE.serviceAreas[STUVVY_CORPORATE.serviceAreas.length - 1]}.`,
  },
  {
    q: 'What is Stuvvy’s weekly meal delivery schedule?',
    a: 'From Monday through Saturday, Breakfast, Lunch, and Dinner are scheduled. On Sundays, our kitchen prepares and delivers Lunch Only.',
  },
  {
    q: 'Can I pause only one meal (e.g., Lunch) on a particular date?',
    a: 'Yes. Using the meal-wise pause calendar in your Customer Account, you can pause Breakfast, Lunch, Dinner, or All Meals individually on any upcoming scheduled date. Monthly plans include up to 5 pause days per cycle, and full paused days automatically extend your subscription end date.',
  },
  {
    q: 'How is the refundable insulated tiffin box deposit handled if I cancel?',
    a: 'When you opt for our reusable insulated tiffin box (₹699 refundable deposit), the deposit is tracked separately from your meal subscription charges. Meal charges are non-refundable once 5 delivery days are crossed, while the box deposit remains refundable upon returning the insulated box in clean condition.',
  },
  {
    q: 'Who do I contact for orders vs corporate meal enquiries?',
    a: `For daily deliveries, meal pauses, or support, call our Kitchen Desk at ${STUVVY_CORPORATE.departments.kitchen.phoneDisplay} or email ${STUVVY_CORPORATE.departments.kitchen.email}. For corporate tie-ups or group plans, call ${STUVVY_CORPORATE.departments.corporate.phoneDisplay} or email ${STUVVY_CORPORATE.departments.corporate.email}.`,
  },
];

export default function FaqPage() {
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };

  return (
    <CorporatePageShell activePath="/faq">
      <JsonLd data={faqSchema} />
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'FAQs', path: '/faq' },
        ])}
      />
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
            className="px-4 py-2.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-black text-center shrink-0"
          >
            Go to Contact Us
          </Link>
        </div>
      </div>
    </CorporatePageShell>
  );
}
