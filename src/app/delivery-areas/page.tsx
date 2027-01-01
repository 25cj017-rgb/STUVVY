import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin, Truck, Clock, CheckCircle2, ArrowRight, ExternalLink, Store } from 'lucide-react';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';
import { SwiggyLogo } from '@/components/SwiggyLogo';
import { JsonLd } from '@/components/JsonLd';
import {
  buildPageMetadata,
  buildBreadcrumbSchema,
  SEO_BASE_URL,
  STUVVY_KEYWORD_CLUSTERS,
} from '@/config/seoConfig';

export const metadata: Metadata = buildPageMetadata({
  title: 'Coimbatore Home Food Delivery Areas (8 Active Neighborhoods)',
  description:
    'Check Stuvvy home-style tiffin & meal subscription delivery timings in Saravanampatti, Peelamedu, Thudiyalur, Kuniyamuthur, R.S. Puram, Saibaba Colony, Gandhipuram & Ganapathy.',
  path: '/delivery-areas',
  keywords: [
    ...STUVVY_KEYWORD_CLUSTERS.hyperLocalCoimbatore,
    'Coimbatore tiffin delivery timings',
    'IT park lunch delivery Coimbatore',
  ],
});

const ACTIVE_ZONES = [
  {
    name: 'Saravanampatti',
    breakfast: '7:30 AM – 8:45 AM',
    lunch: '12:15 PM – 1:30 PM',
    dinner: '7:30 PM – 8:45 PM',
  },
  {
    name: 'Peelamedu',
    breakfast: '7:45 AM – 9:00 AM',
    lunch: '12:15 PM – 1:30 PM',
    dinner: '7:30 PM – 8:45 PM',
  },
  {
    name: 'Thudiyalur',
    breakfast: '7:30 AM – 8:45 AM',
    lunch: '12:15 PM – 1:30 PM',
    dinner: '7:30 PM – 8:45 PM',
  },
  {
    name: 'Kuniyamuthur',
    breakfast: '7:45 AM – 9:00 AM',
    lunch: '12:30 PM – 1:45 PM',
    dinner: '7:45 PM – 9:00 PM',
  },
  {
    name: 'R.S. Puram',
    breakfast: '7:30 AM – 8:45 AM',
    lunch: '12:15 PM – 1:30 PM',
    dinner: '7:30 PM – 8:45 PM',
  },
  {
    name: 'Saibaba Colony',
    breakfast: '7:30 AM – 8:45 AM',
    lunch: '12:15 PM – 1:30 PM',
    dinner: '7:30 PM – 8:45 PM',
  },
  {
    name: 'Gandhipuram',
    breakfast: '7:30 AM – 8:45 AM',
    lunch: '12:15 PM – 1:30 PM',
    dinner: '7:30 PM – 8:45 PM',
  },
  {
    name: 'Ganapathy',
    breakfast: '7:30 AM – 8:45 AM',
    lunch: '12:15 PM – 1:30 PM',
    dinner: '7:30 PM – 8:45 PM',
  },
];

export default function DeliveryAreasPage() {
  const deliveryServiceSchema = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    serviceType: 'Daily Home-Style Meal & Tiffin Delivery',
    name: 'Stuvvy Coimbatore Doorstep Meal Delivery',
    url: `${SEO_BASE_URL}/delivery-areas`,
    provider: { '@id': `${SEO_BASE_URL}/#organization` },
    areaServed: ACTIVE_ZONES.map((z) => ({
      '@type': 'Place',
      name: `${z.name}, Coimbatore, Tamil Nadu, India`,
    })),
  };

  return (
    <CorporatePageShell activePath="/delivery-areas">
      <JsonLd data={deliveryServiceSchema} />
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Delivery Areas', path: '/delivery-areas' },
        ])}
      />
      <div className="max-w-5xl mx-auto space-y-8 text-left">
        <section className="bg-white border border-[#E4D9C5] rounded-3xl p-6 sm:p-10 shadow-sm space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[#0F4F2B] text-xs font-bold">
            <MapPin className="w-4 h-4" />
            <span>Our Outlets &amp; Coimbatore Service Locations</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0B261A]">
            Stuvvy Outlets &amp; Delivery Areas
          </h1>
          <p className="text-sm sm:text-base text-[#525B55] max-w-2xl leading-relaxed">
            Our dedicated kitchen dispatch team delivers fresh, hot home-style meals across 8 Coimbatore neighborhoods Monday through Saturday (Breakfast, Lunch &amp; Dinner) and Sunday Lunch. You can also order single meals today directly on Swiggy from our Coimbatore outlet.
          </p>

          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#FFF9F2] to-[#F5EFE2] border border-[#F0B48A]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <SwiggyLogo />
              <div className="space-y-0.5">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#9A3412]">
                  <Store className="w-3.5 h-3.5" />
                  <span>Primary Outlet #{STUVVY_CORPORATE.swiggy.outletId} • Live Today</span>
                </div>
                <div className="text-sm sm:text-base font-extrabold text-[#0B261A]">
                  {STUVVY_CORPORATE.swiggy.outletName}
                </div>
                <div className="text-xs text-[#525B55]">
                  {STUVVY_CORPORATE.address.singleLine}
                </div>
              </div>
            </div>
            <a
              href={STUVVY_CORPORATE.swiggy.orderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#FC8019] hover:bg-[#E56D0C] text-white font-extrabold text-xs inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
            >
              <span>Order Now on Swiggy</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
          {ACTIVE_ZONES.map((zone) => (
            <Link
              key={zone.name}
              href="/plans"
              className="bg-white border border-[#E4D9C5] hover:border-[#D49B35] rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-2xs hover:shadow-md transition-all group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[#0F4F2B] shrink-0 mt-0.5" />
                  <h2 className="text-base font-extrabold text-[#0B261A] group-hover:text-[#7A1F28] transition-colors">
                    {zone.name}
                  </h2>
                </div>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#0F4F2B] border border-[#BBF7D0] shrink-0">
                  Active
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#FBF7EE] border border-[#E4D9C5] rounded-xl p-2.5">
                <div>
                  <div className="font-extrabold text-[#0B261A]">Breakfast</div>
                  <div className="text-[#525B55] font-medium mt-0.5">{zone.breakfast}</div>
                </div>
                <div>
                  <div className="font-extrabold text-[#0B261A]">Lunch</div>
                  <div className="text-[#525B55] font-medium mt-0.5">{zone.lunch}</div>
                </div>
                <div>
                  <div className="font-extrabold text-[#0B261A]">Dinner</div>
                  <div className="text-[#525B55] font-medium mt-0.5">{zone.dinner}</div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-extrabold text-[#0B261A] pt-1 border-t border-[#FBF7EE]">
                <span className="inline-flex items-center gap-1.5 text-[#525B55] font-semibold text-[11px]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Sun: Lunch Only</span>
                </span>
                <span className="inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                  <span>Start Subscription</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </section>

        <section className="bg-white border border-[#E4D9C5] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-2xs">
          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-[#0B261A]">Ready to start your Coimbatore meal subscription?</h2>
            <p className="text-xs text-[#525B55]">Check your pin code or pick your Daily, Weekly, Monthly, or STUVVY PRO plan.</p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/plans"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-bold text-xs inline-flex items-center gap-2 transition-colors"
            >
              <Truck className="w-4 h-4" />
              <span>Subscribe in Coimbatore</span>
            </Link>
            <Link
              href="/partner-with-us"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#0B261A] font-bold text-xs inline-flex items-center gap-2 transition-colors"
            >
              <span>Partner / Launch Kitchen in Your Area</span>
            </Link>
          </div>
        </section>
      </div>
    </CorporatePageShell>
  );
}
