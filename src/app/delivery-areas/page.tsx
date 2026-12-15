import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin, Truck, Clock, CheckCircle2, Compass } from 'lucide-react';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';

export const metadata: Metadata = {
  title: 'Delivery Areas in Coimbatore • STUVVY',
  description:
    'Check active Coimbatore meal subscription delivery zones including Saravanampatti, Peelamedu, Thudiyalur, Kuniyamuthur, and R.S. Puram.',
};

const ACTIVE_ZONES = [
  { name: 'Saravanampatti & Tech Park Corridors', window: '7:30 AM – 8:45 AM / 12:15 PM – 1:30 PM / 7:30 PM – 8:45 PM' },
  { name: 'Peelamedu & Avinashi Road Hubs', window: '7:45 AM – 9:00 AM / 12:15 PM – 1:30 PM / 7:30 PM – 8:45 PM' },
  { name: 'Thudiyalur & NGGO Colony', window: '7:30 AM – 8:45 AM / 12:15 PM – 1:30 PM / 7:30 PM – 8:45 PM' },
  { name: 'Kuniyamuthur & South Coimbatore', window: '7:45 AM – 9:00 AM / 12:30 PM – 1:45 PM / 7:45 PM – 9:00 PM' },
  { name: 'R.S. Puram & Central City Zones', window: '7:30 AM – 8:45 AM / 12:15 PM – 1:30 PM / 7:30 PM – 8:45 PM' },
  { name: 'Nearby PG Hostels & College Zones', window: 'Daily Doorstep & Common-Desk Delivery' },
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
            Our dedicated kitchen dispatch team delivers fresh, hot meals across Coimbatore neighborhoods and IT corridors Monday through Saturday (Breakfast, Lunch &amp; Dinner) and Sunday Lunch.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ACTIVE_ZONES.map((zone) => (
            <div
              key={zone.name}
              className="bg-white border border-[#E2DDD2] rounded-2xl p-5 space-y-2 shadow-2xs"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#155E34] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-base font-extrabold text-[#183B2B]">{zone.name}</h2>
                  <div className="flex items-center gap-1.5 text-xs text-[#525B55] mt-1">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{zone.window}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </section>

        <section className="bg-white border border-[#E2DDD2] rounded-2xl p-6 sm:p-8 space-y-4 shadow-2xs">
          <div className="flex items-center gap-2 text-[#183B2B]">
            <Compass className="w-5 h-5" />
            <h2 className="text-lg font-extrabold">Upcoming Expansion Roadmap</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-semibold text-[#1A1F1C]">
            {STUVVY_CORPORATE.expansionPlans.map((plan) => (
              <div key={plan} className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2]">
                {plan}
              </div>
            ))}
          </div>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              href="/plans"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#183B2B] text-white font-bold text-xs inline-flex items-center gap-2"
            >
              <Truck className="w-4 h-4" />
              <span>Subscribe in Coimbatore</span>
            </Link>
            <Link
              href="/contact-us"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-[#183B2B] font-bold text-xs inline-flex items-center gap-2"
            >
              <span>Check Pin Code Availability</span>
            </Link>
          </div>
        </section>
      </div>
    </CorporatePageShell>
  );
}
