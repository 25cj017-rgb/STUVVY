import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Building2,
  ShieldCheck,
  Phone,
  Mail,
  MapPin,
  FileText,
  CheckCircle2,
  Utensils,
} from 'lucide-react';
import { CorporatePageShell } from '@/components/CorporatePageShell';
import { STUVVY_CORPORATE } from '@/config/corporateConfig';

export const metadata: Metadata = {
  title: 'Merchant Information & Statutory KYC Profile • STUVVY (www.stuvvy.in)',
  description:
    'Official merchant profile, registered business address, FSSAI registration (22426558000927), service pricing schedule, and customer support directory for STUVVY.',
};

export default function MerchantInfoPage() {
  return (
    <CorporatePageShell activePath="/merchant-info">
      <div className="max-w-5xl mx-auto space-y-8 text-left">
        {/* Header Card */}
        <section className="bg-white border border-[#E2DDD2] rounded-3xl p-6 sm:p-10 shadow-sm space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[#155E34] text-xs font-bold">
            <ShieldCheck className="w-4 h-4" />
            <span>Official Merchant &amp; Business Disclosure</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#183B2B] tracking-tight">
            STUVVY — Merchant Information
          </h1>

          <p className="text-sm sm:text-base text-[#525B55] max-w-3xl leading-relaxed">
            This page presents verified business registration details, service pricing, food safety compliance, postal address, and customer grievance channels for <strong>www.stuvvy.in</strong>. All details below match Stuvvy’s official onboarding and banking records.
          </p>
        </section>

        {/* Registered Entity & Statutory Details */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E2DDD2] rounded-2xl p-6 space-y-4 shadow-2xs">
            <div className="flex items-center gap-2.5 text-[#183B2B]">
              <Building2 className="w-5 h-5" />
              <h2 className="text-lg font-extrabold">Registered Business Identity</h2>
            </div>

            <dl className="space-y-3 text-sm">
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1 pb-2 border-b border-[#EFECE4]">
                <dt className="text-[#525B55] font-medium">Brand / Trade Name</dt>
                <dd className="font-bold text-[#1A1F1C]">STUVVY (www.stuvvy.in)</dd>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1 pb-2 border-b border-[#EFECE4]">
                <dt className="text-[#525B55] font-medium">Founding Leadership</dt>
                <dd className="font-bold text-[#1A1F1C]">Manikandan Ravichandran (Founder) &amp; Sri Ram V K (Co-Founder)</dd>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1 pb-2 border-b border-[#EFECE4]">
                <dt className="text-[#525B55] font-medium">Nature of Business</dt>
                <dd className="font-bold text-[#1A1F1C]">Fresh Home-Style South Indian Meal Subscriptions</dd>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1 pb-2 border-b border-[#EFECE4]">
                <dt className="text-[#525B55] font-medium">FSSAI Registration No.</dt>
                <dd className="font-mono font-bold text-[#155E34]">{STUVVY_CORPORATE.fssai.registrationNumber} (2026)</dd>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1 pb-2 border-b border-[#EFECE4]">
                <dt className="text-[#525B55] font-medium">GSTIN / PAN Status</dt>
                <dd className="font-semibold text-[#1A1F1C] sm:text-right">
                  Verified Proprietor PAN &amp; Tax documents submitted with Payment Gateway KYC
                </dd>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt className="text-[#525B55] font-medium">Operations Launched</dt>
                <dd className="font-bold text-[#1A1F1C]">{STUVVY_CORPORATE.foundedDate}</dd>
              </div>
            </dl>
          </div>

          <div className="bg-white border border-[#E2DDD2] rounded-2xl p-6 space-y-4 shadow-2xs">
            <div className="flex items-center gap-2.5 text-[#183B2B]">
              <MapPin className="w-5 h-5" />
              <h2 className="text-lg font-extrabold">Registered Postal Address &amp; Support</h2>
            </div>

            <div className="p-4 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-sm font-semibold text-[#1A1F1C] space-y-1">
              <div className="font-extrabold text-[#183B2B]">{STUVVY_CORPORATE.address.entity}</div>
              <div>{STUVVY_CORPORATE.address.line1}</div>
              <div>{STUVVY_CORPORATE.address.line2}</div>
              <div>{STUVVY_CORPORATE.address.line3}</div>
              <div>{STUVVY_CORPORATE.address.cityPin} {STUVVY_CORPORATE.address.stateCountry}</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] space-y-1">
                <div className="font-bold text-[#525B55] uppercase">Corporate &amp; Billing</div>
                <a href={STUVVY_CORPORATE.departments.corporate.phoneHref} className="flex items-center gap-1.5 font-bold text-[#183B2B] hover:underline">
                  <Phone className="w-3.5 h-3.5" />
                  <span>{STUVVY_CORPORATE.departments.corporate.phoneDisplay}</span>
                </a>
                <a href={STUVVY_CORPORATE.departments.corporate.emailHref} className="flex items-center gap-1.5 font-bold text-[#183B2B] hover:underline">
                  <Mail className="w-3.5 h-3.5" />
                  <span>{STUVVY_CORPORATE.departments.corporate.email}</span>
                </a>
              </div>

              <div className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] space-y-1">
                <div className="font-bold text-[#525B55] uppercase">Kitchen &amp; Orders</div>
                <a href={STUVVY_CORPORATE.departments.kitchen.phoneHref} className="flex items-center gap-1.5 font-bold text-[#183B2B] hover:underline">
                  <Phone className="w-3.5 h-3.5" />
                  <span>{STUVVY_CORPORATE.departments.kitchen.phoneDisplay}</span>
                </a>
                <a href={STUVVY_CORPORATE.departments.kitchen.emailHref} className="flex items-center gap-1.5 font-bold text-[#183B2B] hover:underline">
                  <Mail className="w-3.5 h-3.5" />
                  <span>{STUVVY_CORPORATE.departments.kitchen.email}</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Plain-Words Service & Pricing Schedule */}
        <section className="bg-white border border-[#E2DDD2] rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xs">
          <div className="flex items-center gap-2.5 text-[#183B2B]">
            <Utensils className="w-5 h-5" />
            <h2 className="text-xl font-extrabold">Services &amp; Subscription Pricing Schedule (INR)</h2>
          </div>
          <p className="text-sm text-[#525B55] leading-relaxed">
            Stuvvy prepares and delivers fresh, home-style South Indian Breakfast, Lunch, and Dinner plans across active Coimbatore zones (Mondays–Saturdays 3 meals; Sundays Lunch only). Validity is counted in active service days, automatically extending for eligible paused days.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-[#E2DDD2] text-xs font-extrabold uppercase text-[#525B55]">
                  <th className="py-3 pr-4">Subscription Plan</th>
                  <th className="py-3 pr-4">Price (Rs.)</th>
                  <th className="py-3 pr-4">Service Days</th>
                  <th className="py-3">Pause &amp; Terms</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                <tr>
                  <td className="py-3.5 pr-4 font-bold text-[#183B2B]">Daily Trial Plan</td>
                  <td className="py-3.5 pr-4 font-extrabold">Rs. 149 / day</td>
                  <td className="py-3.5 pr-4">1 service day</td>
                  <td className="py-3.5 text-[#525B55]">Single-day doorstep trial delivery; no pause carry-forward.</td>
                </tr>
                <tr>
                  <td className="py-3.5 pr-4 font-bold text-[#183B2B]">Weekly Meal Plan</td>
                  <td className="py-3.5 pr-4 font-extrabold">Rs. 689 / week</td>
                  <td className="py-3.5 pr-4">7 service days</td>
                  <td className="py-3.5 text-[#525B55]">Up to 2 pause days per cycle; extends end date by paused days.</td>
                </tr>
                <tr>
                  <td className="py-3.5 pr-4 font-bold text-[#183B2B]">Monthly Meal Plan</td>
                  <td className="py-3.5 pr-4 font-extrabold">Rs. 2,499 / month</td>
                  <td className="py-3.5 pr-4">30 service days</td>
                  <td className="py-3.5 text-[#525B55]">Maximum 5 pause days per monthly cycle; each full pause extends validity by +1 day.</td>
                </tr>
                <tr>
                  <td className="py-3.5 pr-4 font-bold text-[#183B2B]">Stuvvy 3+1 Meal Pass</td>
                  <td className="py-3.5 pr-4 font-extrabold">Rs. 7,999 / 4 months</td>
                  <td className="py-3.5 pr-4">120 service days (90 paid + 30 free)</td>
                  <td className="py-3.5 text-[#525B55]">Prepaid 3 months unlocks 4th month free; pause extension rules apply.</td>
                </tr>
                <tr>
                  <td className="py-3.5 pr-4 font-bold text-[#183B2B]">Insulated Tiffin Box Deposit</td>
                  <td className="py-3.5 pr-4 font-extrabold">Rs. 699 (Optional, One-Time)</td>
                  <td className="py-3.5 pr-4">Refundable on box return</td>
                  <td className="py-3.5 text-[#525B55]">Accounted separately from meal subscription fees per Cancellation &amp; Refund Policy.</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="pt-2 flex flex-wrap gap-3 text-xs font-bold">
            <Link href="/plans" className="px-4 py-2.5 rounded-xl bg-[#183B2B] text-white inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>View Interactive Plans</span>
            </Link>
            <Link href="/cancellation-and-refund-policy" className="px-4 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-[#183B2B] inline-flex items-center gap-1.5">
              <FileText className="w-4 h-4" />
              <span>Cancellation &amp; Refund Policy</span>
            </Link>
            <Link href="/terms-and-conditions" className="px-4 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-[#183B2B] inline-flex items-center gap-1.5">
              <FileText className="w-4 h-4" />
              <span>Terms &amp; Conditions</span>
            </Link>
            <Link href="/privacy-policy" className="px-4 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-[#183B2B] inline-flex items-center gap-1.5">
              <FileText className="w-4 h-4" />
              <span>Privacy Policy</span>
            </Link>
            <Link href="/shipping-and-delivery-policy" className="px-4 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-[#183B2B] inline-flex items-center gap-1.5">
              <FileText className="w-4 h-4" />
              <span>Shipping &amp; Delivery Policy</span>
            </Link>
          </div>
        </section>
      </div>
    </CorporatePageShell>
  );
}
