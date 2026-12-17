import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin, Truck, Clock, CheckCircle2, Compass, ArrowRight } from 'lucide-react';
import { CorporatePageShell } from '@/components/CorporatePageShell';

export const metadata: Metadata = {
  title: 'Delivery Areas in Coimbatore • STUVVY',
  description:
    'Check active Coimbatore meal subscription delivery zones including Saravanampatti, Peelamedu, Thudiyalur, Kuniyamuthur, and R.S. Puram.',
};

const ACTIVE_ZONES = [
  {
    name: 'Saravanampatti & Tech Corridors',
    breakfast: '7:30 AM – 8:45 AM',
    lunch: '12:15 PM – 1:30 PM',
    dinner: '7:30 PM – 8:45 PM',
  },
  {
    name: 'Peelamedu & Avinashi Road Hubs',
    breakfast: '7:45 AM – 9:00 AM',
    lunch: '12:15 PM – 1:30 PM',
    dinner: '7:30 PM – 8:45 PM',
  },
  {
    name: 'Thudiyalur & NGGO Colony',
    breakfast: '7:30 AM – 8:45 AM',
    lunch: '12:15 PM – 1:30 PM',
    dinner: '7:30 PM – 8:45 PM',
  },
  {
    name: 'Kuniyamuthur & South Coimbatore',
    breakfast: '7:45 AM – 9:00 AM',
    lunch: '12:30 PM – 1:45 PM',
    dinner: '7:45 PM – 9:00 PM',
  },
  {
    name: 'R.S. Puram & Central City Zones',
    breakfast: '7:30 AM – 8:45 AM',
    lunch: '12:15 PM – 1:30 PM',
    dinner: '7:30 PM – 8:45 PM',
  },
  {
    name: 'Nearby PG Hostels & College Zones',
    breakfast: '7:30 AM – 9:00 AM',
    lunch: '12:15 PM – 1:45 PM',
    dinner: '7:30 PM – 9:00 PM',
  },
];

const EXPANSION_ZONES = [
  'Additional Coimbatore neighborhoods',
  'Expansion into Erode district',
  'Chennai as our next major expansion',
];

export default function DeliveryAreasPage() {
  return (
    <CorporatePageShell activePath="/delivery-areas">
      <div className="max-w-5xl mx-auto space-y-8 text-left">
        <section className="bg-white border border-[#E2DDD2] rounded-3xl p-6 sm:p-10 shadow-sm space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[#155E34] text-xs font-bold">
            <MapPin className="w-4 h-4" />
            <span>Coimbatore Service Coverage</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#183B2B]">
            Stuvvy Delivery Areas
          </h1>
          <p className="text-sm sm:text-base text-[#525B55] max-w-2xl leading-relaxed">
            Our dedicated kitchen dispatch team delivers fresh, hot home-style meals across Coimbatore Monday through Saturday (Breakfast, Lunch &amp; Dinner) and Sunday Lunch. Click any zone below to view plans and subscribe.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
          {ACTIVE_ZONES.map((zone) => (
            <Link
              key={zone.name}
              href="/plans"
              className="bg-white border border-[#E2DDD2] hover:border-[#C69A45] rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-2xs hover:shadow-md transition-all group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[#155E34] shrink-0 mt-0.5" />
                  <h2 className="text-base font-extrabold text-[#183B2B] group-hover:text-[#873F2B] transition-colors">
                    {zone.name}
                  </h2>
                </div>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#155E34] border border-[#BBF7D0] shrink-0">
                  Active
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#F7F5F0] border border-[#E2DDD2] rounded-xl p-2.5">
                <div>
                  <div className="font-extrabold text-[#183B2B]">Breakfast</div>
                  <div className="text-[#525B55] font-medium mt-0.5">{zone.breakfast}</div>
                </div>
                <div>
                  <div className="font-extrabold text-[#183B2B]">Lunch</div>
                  <div className="text-[#525B55] font-medium mt-0.5">{zone.lunch}</div>
                </div>
                <div>
                  <div className="font-extrabold text-[#183B2B]">Dinner</div>
                  <div className="text-[#525B55] font-medium mt-0.5">{zone.dinner}</div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-extrabold text-[#183B2B] pt-1 border-t border-[#F7F5F0]">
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

        <section className="bg-white border border-[#E2DDD2] rounded-2xl p-6 sm:p-8 space-y-4 shadow-2xs">
          <div className="flex items-center gap-2 text-[#183B2B]">
            <Compass className="w-5 h-5" />
            <h2 className="text-lg font-extrabold">Upcoming Expansion Roadmap</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-semibold text-[#1A1F1C]">
            {EXPANSION_ZONES.map((plan) => (
              <div key={plan} className="p-3.5 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2]">
                {plan}
              </div>
            ))}
          </div>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              href="/plans"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#183B2B] hover:bg-[#1F4E39] text-white font-bold text-xs inline-flex items-center gap-2 transition-colors"
            >
              <Truck className="w-4 h-4" />
              <span>Subscribe in Coimbatore</span>
            </Link>
            <Link
              href="/contact-us"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F7F5F0] hover:bg-[#EFECE4] border border-[#E2DDD2] text-[#183B2B] font-bold text-xs inline-flex items-center gap-2 transition-colors"
            >
              <span>Check Pin Code Availability</span>
            </Link>
          </div>
        </section>
      </div>
    </CorporatePageShell>
  );
}
