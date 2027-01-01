'use client';

import React, { useState } from 'react';
import {
  Dumbbell,
  Download,
  Printer,
  Utensils,
  Tag,
  Award,
  Truck,
  Check,
  QrCode,
  Globe,
  Mail,
  FileText,
} from 'lucide-react';
import { buildStuvvyProBrochureHtml } from '@/utils/stuvvyProBrochureBuilder';

const OFFERINGS = [
  {
    title: 'Protein-Focused Meals',
    desc: 'Freshly prepared meals with chicken, eggs, paneer, soya and other protein-rich ingredients.',
    icon: Utensils,
  },
  {
    title: 'Exclusive Member Benefits',
    desc: 'Special discounts and offers exclusively for your gym members.',
    icon: Tag,
  },
  {
    title: 'Trainer Ambassador Programme',
    desc: 'Referral rewards and exclusive benefits for personal trainers.',
    icon: Award,
  },
  {
    title: 'Direct Food Delivery',
    desc: 'Convenient ordering and scheduled deliveries for gym members.',
    icon: Truck,
  },
];

const WORKFLOW_STEPS = [
  { code: 'STEP 01: PARTNER', text: 'Your gym joins the Stuvvy Fitness Partner Programme with zero kitchen setup.' },
  { code: 'STEP 02: PROMOTE', text: 'Place our printed STUVVY PRO Reception QR Standee (stuvvy.in/pro) at your counter.' },
  { code: 'STEP 03: ORDER', text: 'Members scan, choose ₹237 Trial or ₹5,699 Monthly, and enter your Gym Name & Location.' },
  { code: 'STEP 04: EARN', text: 'Gym-referred orders flow directly to Stuvvy Admin for partner commission payouts.' },
];

const BENEFITS = [
  'Recurring referral commission opportunity on linked gym member plans.',
  'No kitchen setup or staff hiring required.',
  'No food inventory management.',
  '₹237 Single Trial Bowls so members can taste immediately.',
  'Printed A4 Reception QR Standee linking straight to stuvvy.in/pro.',
  'Co-branded member campaigns and tasting sessions.',
  'Direct support from our Coimbatore Partner Desk (+91 84387 14796).',
];

export const StuvvyProGymSection: React.FC = () => {
  const [contactPhone, setContactPhone] = useState('');
  const [instagramHandle, setInstagramHandle] = useState('');
  const [representativeName, setRepresentativeName] = useState('');
  const [activeSlide, setActiveSlide] = useState<'all' | 1 | 2 | 3 | 4 | 5 | 6>('all');

  const handlePrintCustomBrochure = () => {
    if (typeof window === 'undefined') return;
    const origin = window.location.origin;
    const html = buildStuvvyProBrochureHtml(
      {
        logoUrl: `${origin}/stuvvy-full-logo.png`,
        chickenBowlUrl: `${origin}/images/stuvvy-pro-chicken-bowl.jpg`,
        athleteUrl: `${origin}/images/stuvvy-pro-athlete.jpg`,
        proteinSpreadUrl: `${origin}/images/stuvvy-pro-protein-spread.jpg`,
        paneerBowlUrl: `${origin}/bowls/paneer-bell-pepper.jpg`,
        soyaBowlUrl: `${origin}/bowls/soya-chilla-protein.jpg`,
        sproutedBowlUrl: `${origin}/bowls/sprouted-moong-kosambari.jpg`,
        qrCodeUrl: `${origin}/images/stuvvy-pro-qr.png`,
      },
      {
        contactPhone,
        instagramHandle,
        representativeName,
      }
    );
    const printScript =
      '<script>window.onload=function(){var d=false;function g(){if(d)return;d=true;window.print();}if(document.fonts&&document.fonts.ready){document.fonts.ready.then(function(){setTimeout(g,200);}).catch(g);setTimeout(g,1800);}else{g();}};</script>';
    const win = window.open('', '_blank', 'width=940,height=1150');
    if (!win) return;
    win.document.open();
    win.document.write(html.replace('</body>', `${printScript}</body>`));
    win.document.close();
  };

  return (
    <div className="space-y-6 text-left">
      {/* Top Corporate Header Bar + Actions (Light Editorial Palette) */}
      <div className="bg-[#FBF7EE] text-[#144D2E] border border-[#D8C79D] rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-xl bg-white p-1.5 border border-[#D8C79D] shrink-0 flex items-center justify-center">
              <img
                src="/stuvvy-full-logo.png"
                alt="STUVVY Official Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#C2410C]">
                <Dumbbell className="w-3.5 h-3.5" />
                <span>STUVVY PRO &bull; YOUR WORKOUT. OUR FUEL.</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#144D2E]">
                Fitness Partner Programme: Printable Business Brochure
              </h2>
              <p className="text-xs sm:text-sm text-[#3D5245]">
                Partnership proposal for gyms, fitness centres, bodybuilding studios and personal trainers.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href="/brochures/stuvvy-pro-fitness-partnership-brochure.pdf"
              download="STUVVY-PRO-Fitness-Partnership-Brochure.pdf"
              className="px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download Partner Brochure (PDF)</span>
            </a>
            <button
              type="button"
              onClick={handlePrintCustomBrochure}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#EFF7F1] border border-[#82CAA0] text-[#144D2E] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Custom Save PDF</span>
            </button>
          </div>
        </div>

        {/* Optional Print Customization Inputs */}
        <div className="pt-4 border-t border-[#E4D9C5] grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#4D6155] mb-1">
              Partner Contact Number (Optional Override)
            </label>
            <input
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+91 93447 95832 / +91 84387 14796"
              className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8C79D] text-xs font-mono text-[#144D2E] placeholder:text-[#7A8C81] outline-none focus:border-[#1F7A47]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#4D6155] mb-1">
              Instagram Handle (Optional Override)
            </label>
            <input
              type="text"
              value={instagramHandle}
              onChange={(e) => setInstagramHandle(e.target.value)}
              placeholder="@stuvvy.in"
              className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8C79D] text-xs font-mono text-[#144D2E] placeholder:text-[#7A8C81] outline-none focus:border-[#1F7A47]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#4D6155] mb-1">
              Gym Partnership Representative (Optional Override)
            </label>
            <input
              type="text"
              value={representativeName}
              onChange={(e) => setRepresentativeName(e.target.value)}
              placeholder="Stuvvy Fitness Partnerships Desk"
              className="w-full px-3 py-2 rounded-lg bg-white border border-[#D8C79D] text-xs text-[#144D2E] placeholder:text-[#7A8C81] outline-none focus:border-[#1F7A47]"
            />
          </div>
        </div>
      </div>

      {/* Gym Reception QR Standee Kit Card */}
      <div className="bg-white border border-[#E4D9C5] rounded-3xl p-5 sm:p-7 grid grid-cols-1 md:grid-cols-[1fr_180px] gap-6 items-center shadow-xs">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF7ED] border border-[#FDBA74] text-[#C2410C] text-[10px] font-black uppercase tracking-wider">
            <QrCode className="w-3.5 h-3.5" />
            <span>Gym Reception Desk Scanner Kit</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-extrabold text-[#144D2E]">
            Printable Reception QR Standee (Links Directly to STUVVY PRO)
          </h3>
          <p className="text-xs sm:text-sm text-[#3D5245] leading-relaxed">
            Place this light reception QR standee at your gym desk. Scanning opens{' '}
            <strong className="font-mono text-[#144D2E]">stuvvy.in/pro</strong> where gym members can order a{' '}
            <strong>Single Trial Bowl (₹237)</strong> or <strong>Monthly 24-Bowl Pack (₹5,699 &bull; 6/wk &bull; Sunday Off or Chosen Day)</strong>.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <a
              href="/brochures/stuvvy-pro-gym-reception-qr-standee.pdf"
              download="STUVVY-PRO-Gym-Reception-QR-Standee.pdf"
              className="px-4 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-extrabold inline-flex items-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4 text-[#DCF2E3]" />
              <span>Download Reception QR Standee (PDF)</span>
            </a>
            <a
              href="/images/stuvvy-pro-qr.png"
              download="STUVVY-PRO-Reception-QR.png"
              className="px-4 py-2.5 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#D8C79D] text-[#144D2E] text-xs font-bold inline-flex items-center gap-2 transition-colors"
            >
              <QrCode className="w-4 h-4" />
              <span>Download QR PNG</span>
            </a>
            <a
              href="/pro"
              className="px-4 py-2.5 rounded-xl border border-[#EA580C] text-[#C2410C] hover:bg-[#FFF7ED] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Open STUVVY PRO Scanner Page</span>
            </a>
          </div>
        </div>

        <div className="bg-[#EFF7F1] rounded-2xl p-4 flex flex-col items-center justify-center text-center border border-[#82CAA0]">
          <div className="bg-white rounded-xl p-2 border border-[#C6E1CF]">
            <img
              src="/images/stuvvy-pro-qr.png"
              alt="STUVVY PRO Gym Reception QR Code"
              className="w-28 h-28 object-contain"
            />
          </div>
          <span className="font-mono text-[10px] font-bold text-[#144D2E] mt-2">stuvvy.in/pro</span>
          <span className="text-[9px] font-black uppercase tracking-wider text-[#C2410C]">
            Scan &bull; Gym Exclusive
          </span>
        </div>
      </div>

      {/* Page Filter Tabs */}
      <div className="bg-white border border-[#E4D9C5] rounded-2xl p-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { id: 'all' as const, label: 'All 6 Brochure Pages' },
          { id: 1 as const, label: 'Cover' },
          { id: 2 as const, label: 'Opportunity' },
          { id: 3 as const, label: 'Offerings & Pricing' },
          { id: 4 as const, label: 'How It Works' },
          { id: 5 as const, label: 'Benefits' },
          { id: 6 as const, label: 'Connect & Scanner' },
        ].map((tab) => (
          <button
            key={String(tab.id)}
            type="button"
            onClick={() => setActiveSlide(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
              activeSlide === tab.id
                ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]'
                : 'text-[#4D6155] hover:bg-[#FBF7EE] hover:text-[#144D2E]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 6 BROCHURE PAGES SHOWCASE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* PAGE 1 – COVER */}
        {(activeSlide === 'all' || activeSlide === 1) && (
          <article className="bg-[#FBF7EE] text-[#144D2E] rounded-2xl border border-[#D8C79D] p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4D9C5] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg bg-white border border-[#D8C79D] p-1 shrink-0 flex items-center justify-center">
                    <img src="/stuvvy-full-logo.png" alt="STUVVY Logo" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold tracking-[0.16em] uppercase text-[#144D2E]">STUVVY PRO</div>
                    <div className="text-[10px] font-bold tracking-[0.12em] uppercase text-[#C2410C]">YOUR WORKOUT. OUR FUEL.</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#EFF7F1] border border-[#82CAA0] text-[#144D2E]">
                  Page 01 / 06
                </span>
              </div>

              <div className="space-y-2">
                <div className="w-10 h-1 bg-[#EA580C]" />
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C2410C]">
                  Stuvvy Fitness Partner Proposal &bull; Coimbatore
                </div>
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-[1.05] text-[#144D2E]">
                  YOU BUILD STRONGER PEOPLE. <span className="text-[#C2410C]">WE FUEL THEIR JOURNEY.</span>
                </h3>
                <p className="text-xs text-[#3D5245]">
                  Fresh protein meals prepared in our Coimbatore kitchen and delivered on schedule for gyms and athletes.
                </p>
              </div>

              <div className="rounded-xl overflow-hidden border border-[#D8C79D] aspect-[16/10] bg-white">
                <img
                  src="/images/stuvvy-pro-chicken-bowl.jpg"
                  alt="Grilled chicken protein rice bowl with vegetables and eggs"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="grid grid-cols-12 gap-3 items-stretch">
                <div className="col-span-5 rounded-xl overflow-hidden border border-[#D8C79D] h-28 bg-white">
                  <img
                    src="/images/stuvvy-pro-athlete.jpg"
                    alt="Post-workout gym athlete"
                    className="w-full h-full object-cover object-[center_20%]"
                  />
                </div>
                <div className="col-span-7 rounded-xl bg-white border border-[#82CAA0] border-l-4 border-l-[#144D2E] p-3.5 flex flex-col justify-center">
                  <div className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#C2410C]">
                    Gym Member Plans
                  </div>
                  <div className="text-sm font-extrabold text-[#144D2E] mt-0.5">Monthly ₹5,699 &bull; Trial ₹237</div>
                </div>
              </div>
            </div>
          </article>
        )}

        {/* PAGE 2 – THE OPPORTUNITY */}
        {(activeSlide === 'all' || activeSlide === 2) && (
          <article className="bg-white text-[#0B0B0C] rounded-2xl border border-zinc-200 p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-zinc-200 p-1 shrink-0 flex items-center justify-center">
                    <img src="/stuvvy-full-logo.png" alt="STUVVY Logo" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold tracking-[0.14em] uppercase">STUVVY PRO</div>
                    <div className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#EA580C]">YOUR WORKOUT. OUR FUEL.</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500">Page 02 / 06</span>
              </div>

              <div className="space-y-1.5">
                <div className="w-10 h-1 bg-[#EA580C]" />
                <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#EA580C]">The Opportunity</div>
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">LET&apos;S GROW TOGETHER.</h3>
              </div>

              <div className="space-y-3 text-xs sm:text-sm text-zinc-700 leading-relaxed">
                <p className="font-semibold text-zinc-900">
                  Your members invest time, dedication and effort into their fitness journeys. But nutrition is equally important.
                </p>
                <p>
                  Stuvvy wants to bridge the gap between fitness and everyday nutrition by bringing convenient, protein-focused meals directly to gym communities.
                </p>
                <p className="font-bold text-zinc-950">
                  We are inviting gyms and fitness centres to become official Stuvvy Fitness Partners.
                </p>
              </div>
            </div>

            <div className="rounded-xl overflow-hidden border border-zinc-200">
              <div className="aspect-[16/8]">
                <img
                  src="/images/stuvvy-pro-protein-spread.jpg"
                  alt="Protein-focused bowls"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="bg-[#EFF7F1] text-[#144D2E] px-4 py-2.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider border-t border-[#C6E1CF]">
                <span>Bridging Fitness &amp; Nutrition</span>
                <span className="text-[#C2410C]">STUVVY PRO</span>
              </div>
            </div>
          </article>
        )}

        {/* PAGE 3 – WHAT WE OFFER */}
        {(activeSlide === 'all' || activeSlide === 3) && (
          <article className="bg-white text-[#0B0B0C] rounded-2xl border border-zinc-200 p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-zinc-200 p-1 shrink-0 flex items-center justify-center">
                    <img src="/stuvvy-full-logo.png" alt="STUVVY Logo" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold tracking-[0.14em] uppercase">STUVVY PRO</div>
                    <div className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#EA580C]">YOUR WORKOUT. OUR FUEL.</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500">Page 03 / 06</span>
              </div>

              <div className="space-y-1.5">
                <div className="w-10 h-1 bg-[#EA580C]" />
                <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#EA580C]">What We Offer</div>
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">A COMPLETE FOOD PARTNERSHIP.</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {OFFERINGS.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className={`p-4 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] border-t-[3px] ${
                        idx % 2 === 0 ? 'border-t-[#144D2E]' : 'border-t-[#EA580C]'
                      } space-y-2`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#EFF7F1] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#144D2E]">{item.title}</h4>
                      <p className="text-[11px] text-[#3D5245] leading-relaxed">{item.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl overflow-hidden border border-zinc-200 h-28">
                <img src="/images/stuvvy-pro-chicken-bowl.jpg" alt="Chicken & egg bowl" className="w-full h-full object-cover" />
              </div>
              <div className="rounded-xl overflow-hidden border border-zinc-200 h-28">
                <img src="/bowls/paneer-bell-pepper.jpg" alt="Paneer protein bowl" className="w-full h-full object-cover" />
              </div>
            </div>
          </article>
        )}

        {/* PAGE 4 – HOW THE PARTNERSHIP WORKS */}
        {(activeSlide === 'all' || activeSlide === 4) && (
          <article className="bg-white text-[#0B0B0C] rounded-2xl border border-zinc-200 p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-zinc-200 p-1 shrink-0 flex items-center justify-center">
                    <img src="/stuvvy-full-logo.png" alt="STUVVY Logo" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold tracking-[0.14em] uppercase">STUVVY PRO</div>
                    <div className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#EA580C]">YOUR WORKOUT. OUR FUEL.</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500">Page 04 / 06</span>
              </div>

              <div className="space-y-1.5">
                <div className="w-10 h-1 bg-[#EA580C]" />
                <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#EA580C]">How the Partnership Works</div>
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                  SIMPLE FOR YOU. CONVENIENT FOR YOUR MEMBERS.
                </h3>
              </div>

              <div className="space-y-2.5">
                {WORKFLOW_STEPS.map((st, idx) => (
                  <div key={st.code} className="grid grid-cols-[64px_1fr] border border-[#E4D9C5] rounded-xl overflow-hidden">
                    <div
                      className={`flex flex-col items-center justify-center py-3 font-mono font-bold border-r ${
                        idx % 2 === 0
                          ? 'bg-[#EFF7F1] text-[#144D2E] border-[#C6E1CF]'
                          : 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]'
                      }`}
                    >
                      <span className="text-[8px] tracking-widest opacity-80">STEP</span>
                      <span className="text-lg leading-none">0{idx + 1}</span>
                    </div>
                    <div className="p-3 bg-[#FBF7EE] flex flex-col justify-center">
                      <div className="text-[11px] font-extrabold tracking-wider uppercase text-[#144D2E]">{st.code}</div>
                      <div className="text-xs text-[#3D5245] mt-0.5">{st.text}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FFF7ED] text-[#163022] border border-[#FDBA74] border-l-4 border-l-[#EA580C] text-xs font-medium">
              &ldquo;Flexible partnership models and commission structures can be discussed based on gym requirements.&rdquo;
            </div>
          </article>
        )}

        {/* PAGE 5 – PARTNERSHIP BENEFITS */}
        {(activeSlide === 'all' || activeSlide === 5) && (
          <article className="bg-white text-[#0B0B0C] rounded-2xl border border-zinc-200 p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-zinc-200 p-1 shrink-0 flex items-center justify-center">
                    <img src="/stuvvy-full-logo.png" alt="STUVVY Logo" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold tracking-[0.14em] uppercase">STUVVY PRO</div>
                    <div className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#EA580C]">YOUR WORKOUT. OUR FUEL.</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500">Page 05 / 06</span>
              </div>

              <div className="space-y-1.5">
                <div className="w-10 h-1 bg-[#EA580C]" />
                <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#EA580C]">Partnership Benefits</div>
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">WHY PARTNER WITH STUVVY?</h3>
              </div>

              <div className="space-y-2">
                {BENEFITS.map((b, idx) => (
                  <div
                    key={b}
                    className={`px-3.5 py-2.5 rounded-lg bg-[#FBF7EE] border border-[#E4D9C5] border-l-4 ${
                      idx % 2 === 0 ? 'border-l-[#EA580C]' : 'border-l-[#144D2E]'
                    } flex items-center gap-2.5 text-xs font-semibold text-[#163022]`}
                  >
                    <Check className="w-3.5 h-3.5 text-[#C2410C] shrink-0" />
                    <span>{b}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-xl bg-[#EFF7F1] text-[#144D2E] border border-[#82CAA0] border-t-4 border-t-[#144D2E]">
              <div className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#C2410C] mb-1">
                STUVVY PRO PROMISE
              </div>
              <div className="text-lg font-extrabold tracking-tight">
                &ldquo;YOU FOCUS ON FITNESS. <span className="text-[#C2410C]">WE TAKE CARE OF THE FOOD.</span>&rdquo;
              </div>
            </div>
          </article>
        )}

        {/* PAGE 6 – LET'S CONNECT (LIGHT PALETTE) */}
        {(activeSlide === 'all' || activeSlide === 6) && (
          <article className="bg-[#FBF7EE] text-[#144D2E] rounded-2xl border border-[#D8C79D] p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4D9C5] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-[#D8C79D] p-1 shrink-0 flex items-center justify-center">
                    <img src="/stuvvy-full-logo.png" alt="STUVVY Logo" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold tracking-[0.14em] uppercase text-[#144D2E]">STUVVY PRO</div>
                    <div className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#C2410C]">YOUR WORKOUT. OUR FUEL.</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4D6155]">Page 06 / 06</span>
              </div>

              <div className="space-y-1.5">
                <div className="w-10 h-1 bg-[#EA580C]" />
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-[#144D2E]">
                  LET&apos;S BUILD A STRONGER <span className="text-[#C2410C]">FITNESS COMMUNITY.</span>
                </h3>
                <p className="text-xs font-semibold text-[#3D5245]">Become an Official STUVVY PRO Fitness Partner.</p>
              </div>

              <div className="p-4 rounded-xl bg-white border border-[#96D4AE] border-l-4 border-l-[#144D2E] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#4D6155] block">Orders Desk</span>
                  <strong className="font-mono text-[#144D2E]">+91 93447 95832 &bull; orders@stuvvy.in</strong>
                </div>
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#4D6155] block">Gym Partnerships</span>
                  <strong className="font-mono text-[#144D2E]">+91 84387 14796 &bull; stuvvy.in@gmail.com</strong>
                </div>
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#4D6155] flex items-center gap-1">
                    <Globe className="w-3 h-3 text-[#C2410C]" /> Website &amp; Scanner
                  </span>
                  <strong className="font-mono text-[#144D2E]">www.stuvvy.in &bull; stuvvy.in/pro</strong>
                </div>
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#4D6155] flex items-center gap-1">
                    <Mail className="w-3 h-3 text-[#C2410C]" /> Kitchen Address
                  </span>
                  <strong className="text-[#163022]">Coimbatore 641653 &bull; FSSAI 22426558000927</strong>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-[#FDBA74] text-[#163022] grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-4 items-center">
                <div className="space-y-2.5 text-xs">
                  <div>
                    <div className="text-[9px] font-extrabold uppercase tracking-wider text-[#C2410C]">Partner Phone</div>
                    <div className="border-b border-[#E4D9C5] py-1 font-mono font-bold text-[#144D2E]">
                      {contactPhone.trim() || '+91 93447 95832 / +91 84387 14796'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] font-extrabold uppercase tracking-wider text-[#C2410C]">Instagram Handle</div>
                    <div className="border-b border-[#E4D9C5] py-1 font-mono font-bold text-[#144D2E]">
                      {instagramHandle.trim() || '@stuvvy.in'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] font-extrabold uppercase tracking-wider text-[#C2410C]">Representative Desk</div>
                    <div className="border-b border-[#E4D9C5] py-1 font-bold text-[#163022]">
                      {representativeName.trim() || 'Stuvvy Fitness Partnerships Desk, Coimbatore'}
                    </div>
                  </div>
                </div>
                <div className="border border-[#82CAA0] rounded-lg bg-[#EFF7F1] p-2 flex flex-col items-center justify-center text-center h-28">
                  <div className="bg-white p-1 rounded">
                    <img
                      src="/images/stuvvy-pro-qr.png"
                      alt="STUVVY PRO QR Code"
                      className="w-16 h-16 object-contain"
                    />
                  </div>
                  <span className="text-[8.5px] font-extrabold uppercase text-[#144D2E] mt-1">STUVVY.IN/PRO</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E4D9C5] flex items-center justify-between gap-3">
              <div className="text-xs font-extrabold tracking-tight text-[#144D2E]">
                &ldquo;BETTER FOOD. <span className="text-[#C2410C]">BETTER FUEL.</span> STRONGER COMMUNITIES.&rdquo;
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-zinc-400 shrink-0">
                <FileText className="w-3 h-3 text-[#EA580C]" /> A4
              </span>
            </div>
          </article>
        )}
      </div>
    </div>
  );
};
