'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChefHat,
  Clock,
  ExternalLink,
  MapPin,
  ShieldCheck,
  Store,
  Truck,
  Calendar,
} from 'lucide-react';
import { SUBSCRIPTION_PLANS, type PlanOption } from './PricingSection';
import { STUVVY_CORPORATE } from '../config/corporateConfig';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import { DailyThirukkuralBanner } from './DailyThirukkuralBanner';
import { FestivalCelebrationModal } from './FestivalCelebrationModal';
import { LiveMilestoneTicker } from './LiveMilestoneTicker';
import { SwiggyLiveShowcase } from './SwiggyLiveShowcase';
import { MealPlansSlideStage } from './MealPlansSlideStage';
import { CustomerReviewsCarousel } from './CustomerReviewsCarousel';
import type { CustomerTestimonialItem } from '@/app/api/testimonials/route';

interface LandingHomepageProps {
  onExploreMenu?: () => void;
  onViewPlans?: () => void;
  onSelectPlan: (plan: PlanOption) => void;
  onOpenCustomerLogin: () => void;
  onOpenAdminLogin: () => void;
  onOpenExecutiveLogin: () => void;
  isVerifiedUser?: boolean;
  userName?: string;
  onOpenAccount?: () => void;
}

const KITCHEN_COLLECTIONS = [
  {
    id: 'coimbatore',
    region: 'Coimbatore • Kongu Belt',
    title: 'Home-Style Sadam & Paruppu',
    note: 'Siruvani water warmth and native millet nourishment.',
    image: '/dishes/ven_pongal.jpg',
    href: '/menu',
  },
  {
    id: 'thanjavur',
    region: 'Thanjavur • Kaveri Delta',
    title: 'Red & Native Rice Meals',
    note: 'Balanced traditional meals cooked fresh every morning.',
    image: '/dishes/south_thali.jpg',
    href: '/menu',
  },
  {
    id: 'madurai',
    region: 'Madurai • Morning Craft',
    title: 'Steamed Idli & Malli Chutney',
    note: 'Stone-ground batter fermented naturally overnight.',
    image: '/dishes/steamed_idli.jpg',
    href: '/menu',
  },
  {
    id: 'chettinad',
    region: 'Karaikudi • Spice Pantry',
    title: 'Slow-Simmered Kolambu',
    note: 'Hand-roasted spices without heavy commercial oil.',
    image: '/dishes/traditional_kolambu.jpg',
    href: '/menu',
  },
  {
    id: 'kumbakonam',
    region: 'Kumbakonam • Tiffin',
    title: 'Steamed Idiyappam & Pittu',
    note: 'Light, digestible mornings built for busy routines.',
    image: '/dishes/steamed_idiyappam_pittu.jpg',
    href: '/menu',
  },
  {
    id: 'coastal',
    region: 'South India • Sattvic Sides',
    title: 'Seasonal Poriyal & Avial',
    note: 'Coconut-tempered greens and soothing daily rasam.',
    image: '/dishes/seasonal_poriyal.jpg',
    href: '/menu',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Pick Your Plan',
    desc: 'Choose Daily, Weekly, Monthly, or Stuvvy Pro protein bowls for Breakfast, Lunch, or Dinner.',
    icon: Calendar,
  },
  {
    step: '02',
    title: 'Cooked Fresh Daily',
    desc: 'Prepared every morning in our Coimbatore kitchen using cold-pressed oil and fresh produce.',
    icon: ChefHat,
  },
  {
    step: '03',
    title: 'Doorstep Delivery',
    desc: 'Scheduled hot-pack deliveries to your home or office with live executive GPS tracking.',
    icon: Truck,
  },
  {
    step: '04',
    title: 'Pause Anytime',
    desc: 'Skip meals before cutoff directly from the Stuvvy app and extend your cycle automatically.',
    icon: Clock,
  },
];

export const LandingHomepage: React.FC<LandingHomepageProps> = ({
  onExploreMenu,
  onViewPlans,
  onSelectPlan,
  onOpenCustomerLogin,
  onOpenAdminLogin,
  onOpenExecutiveLogin,
  isVerifiedUser = false,
  userName,
  onOpenAccount,
}) => {
  const [reviews, setReviews] = useState<CustomerTestimonialItem[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/testimonials', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.success && Array.isArray(data.testimonials)) {
          setReviews(data.testimonials);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#14201A]">
      <SiteHeader activePath="/" />

      <main className="flex-1">
        {/* Daily Wish & Festival Celebration Popups */}
        <DailyThirukkuralBanner />
        <FestivalCelebrationModal />

        {/* 1. CLEAN SPLIT EDITORIAL HERO */}
        <section id="hero" className="bg-white border-b border-[#E5E7E3]">
          <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6 text-left">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#14532D]">
                  <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
                  <span>Coimbatore Cloud Kitchen • Live Daily</span>
                </div>

                <h1 className="font-heading text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-tight text-[#0F291E] leading-[1.06]">
                  Homestyle South Indian meals, delivered fresh every day.
                </h1>

                <p className="text-base sm:text-lg text-[#4B5B52] leading-relaxed max-w-xl">
                  Thoughtfully cooked Breakfast, Lunch, Dinner, and high-protein Stuvvy Pro bowls. No palm oil, no shortcuts, flexible subscriptions.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/plans"
                    onClick={(e) => {
                      if (onViewPlans) {
                        e.preventDefault();
                        onViewPlans();
                      }
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0F291E] hover:bg-[#194030] text-white text-sm font-semibold transition-colors"
                  >
                    <span>Explore Meal Plans</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <a
                    href={STUVVY_CORPORATE.swiggy.orderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#E85D04] hover:bg-[#CF5303] text-white text-sm font-semibold transition-colors"
                  >
                    <span>Order on Swiggy</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <Link
                    href="/pro"
                    className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-[#0F291E] hover:text-[#14532D] underline underline-offset-4"
                  >
                    <span>Stuvvy Pro Bowls</span>
                  </Link>
                </div>

                <div className="grid grid-cols-3 gap-4 pt-6 border-t border-[#E5E7E3] max-w-lg">
                  <div>
                    <div className="text-xs font-bold text-[#0F291E] flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span>Fresh Daily</span>
                    </div>
                    <p className="text-[11px] text-[#5E6D64] mt-0.5">Cooked each morning</p>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#0F291E] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span>Clean Kitchen</span>
                    </div>
                    <p className="text-[11px] text-[#5E6D64] mt-0.5">FSSAI standard prep</p>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#0F291E] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span>Live Tracking</span>
                    </div>
                    <p className="text-[11px] text-[#5E6D64] mt-0.5">Across Coimbatore</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative rounded-2xl overflow-hidden border border-[#E5E7E3] aspect-[4/3] bg-[#F5F5F2]">
                  <img
                    src="/dishes/south_thali.jpg"
                    alt="Fresh Stuvvy South Indian meal"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-4 left-4 right-4 sm:right-auto bg-white/95 backdrop-blur-md border border-[#E5E7E3] rounded-xl px-4 py-3 flex items-center gap-3">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#16A34A] shrink-0" />
                    <div className="text-left">
                      <div className="text-xs font-bold text-[#0F291E]">Starting at ₹1,399 / month</div>
                      <div className="text-[11px] text-[#5E6D64]">
                        1, 2 &amp; 3 meal plans • Pause anytime
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. LIVE MILESTONES STRIP */}
        <section className="bg-[#F5F5F2] border-b border-[#E5E7E3] py-6">
          <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
            <LiveMilestoneTicker />
          </div>
        </section>

        {/* 3. LIVE ON SWIGGY SHOWCASE */}
        <section className="bg-white border-b border-[#E5E7E3] py-14 sm:py-16">
          <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
            <SwiggyLiveShowcase />
          </div>
        </section>

        {/* 4. MEAL PLANS STAGE */}
        <section id="meal-plans" className="bg-[#F5F5F2] border-b border-[#E5E7E3] py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 space-y-8 text-left">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E0E2DC] pb-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14532D]">
                  Meal Subscriptions
                </p>
                <h2 className="font-heading text-3xl sm:text-4xl font-semibold text-[#0F291E] mt-1">
                  Simple plans for every routine
                </h2>
              </div>
              <Link
                href="/menu"
                onClick={(e) => {
                  if (onExploreMenu) {
                    e.preventDefault();
                    onExploreMenu();
                  }
                }}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F291E] hover:text-[#14532D]"
              >
                <span>View Weekly Menu</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <MealPlansSlideStage plans={SUBSCRIPTION_PLANS} onSelectPlan={onSelectPlan} />
          </div>
        </section>

        {/* 5. HOW IT WORKS (4 Open Hairline Columns — Zero Nested Boxes) */}
        <section id="how-it-works" className="bg-white border-b border-[#E5E7E3] py-14 sm:py-20 text-left">
          <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14532D]">
                How It Works
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl font-semibold text-[#0F291E] mt-1">
                From our morning kitchen to your table
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {HOW_IT_WORKS_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.step} className="pt-5 border-t-2 border-[#0F291E] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[#64746B]">{item.step}</span>
                      <Icon className="w-4 h-4 text-[#14532D]" />
                    </div>
                    <h3 className="text-lg font-semibold text-[#0F291E]">{item.title}</h3>
                    <p className="text-sm text-[#4B5B52] leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 6. REGIONAL KITCHEN COLLECTIONS (Uniform 3x2 Photo Grid) */}
        <section className="bg-[#F5F5F2] border-b border-[#E5E7E3] py-14 sm:py-20 text-left">
          <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14532D]">
                  Daily Kitchen Craft
                </p>
                <h2 className="font-heading text-3xl sm:text-4xl font-semibold text-[#0F291E] mt-1">
                  Regional flavours, light everyday cooking
                </h2>
              </div>
              <Link
                href="/menu"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F291E] hover:text-[#14532D]"
              >
                <span>Browse All Dishes</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {KITCHEN_COLLECTIONS.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="group bg-white border border-[#E5E7E3] rounded-xl overflow-hidden hover:border-[#0F291E] transition-colors flex flex-col"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-[#EAEAE4]">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-5 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#14532D]">
                      {item.region}
                    </div>
                    <h3 className="text-base font-semibold text-[#0F291E]">{item.title}</h3>
                    <p className="text-xs text-[#4B5B52] leading-relaxed">{item.note}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 7. SERVICE ZONES & FOUNDERS (Unified Hairline Split) */}
        <section className="bg-white border-b border-[#E5E7E3] py-14 sm:py-20 text-left">
          <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#E5E7E3] rounded-2xl overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-[#E5E7E3]">
              <div className="lg:col-span-7 p-6 sm:p-8 space-y-5 bg-white">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14532D]">
                      Delivery Coverage
                    </p>
                    <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-[#0F291E] mt-1">
                      Serving across Coimbatore
                    </h2>
                  </div>
                  <Link
                    href="/delivery-areas"
                    className="text-xs font-semibold text-[#0F291E] hover:text-[#14532D] inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Timings</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {STUVVY_CORPORATE.serviceAreas.map((area) => (
                    <Link
                      key={area}
                      href="/delivery-areas"
                      className="px-3 py-2.5 rounded-lg bg-[#F5F5F2] hover:bg-[#EBF4EE] border border-[#E5E7E3] text-xs font-medium text-[#14201A] flex items-center justify-between gap-1.5 transition-colors"
                    >
                      <span className="truncate">{area}</span>
                      <ArrowRight className="w-3 h-3 text-[#5E6D64] shrink-0" />
                    </Link>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 p-6 sm:p-8 space-y-5 bg-[#F9F9F7] flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#14532D]">
                      Since {STUVVY_CORPORATE.foundedDate}
                    </span>
                    <div className="flex -space-x-2">
                      <img
                        src="/team/manikandan-ravichandran.jpg"
                        alt="Manikandan Ravichandran"
                        className="w-10 h-10 rounded-full object-cover border-2 border-white"
                      />
                      <img
                        src="/team/sriram-vk.jpg"
                        alt="Sriram VK"
                        className="w-10 h-10 rounded-full object-cover border-2 border-white"
                      />
                    </div>
                  </div>
                  <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-[#0F291E] leading-tight">
                    Two friends. One Coimbatore kitchen.
                  </h2>
                  <p className="text-sm text-[#4B5B52] leading-relaxed">
                    Built to make dependable, home-style everyday meals easy for students, professionals, and families.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href="/about-us"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F291E] hover:bg-[#194030] text-white text-xs font-semibold transition-colors"
                  >
                    <span>About Stuvvy</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/our-team"
                    className="inline-flex items-center px-5 py-2.5 rounded-lg bg-white hover:bg-[#F5F5F2] border border-[#D4D8D2] text-[#0F291E] text-xs font-semibold transition-colors"
                  >
                    Meet Founders
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 8. VERIFIED REVIEWS */}
        {reviews.length > 0 && (
          <section className="bg-[#F5F5F2] border-b border-[#E5E7E3] py-14 sm:py-20 text-left">
            <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
              <CustomerReviewsCarousel
                reviews={reviews}
                eyebrow="Customer Trust"
                title="Verified Stuvvy Subscribers"
              />
            </div>
          </section>
        )}

        {/* 9. CLEAN CLOSING CTA */}
        <section className="bg-[#0F291E] text-white py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8 text-left">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#86EFAC]">
                Ready to start
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl font-semibold leading-tight">
                Fresh, dependable meals without daily cooking stress.
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/plans"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-white hover:bg-[#F1F5F2] text-[#0F291E] text-sm font-semibold transition-colors"
              >
                <span>Start Meal Plan</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/partner-with-us"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-white/30 hover:bg-white/10 text-white text-sm font-semibold transition-colors"
              >
                <Store className="w-4 h-4" />
                <span>Partner With Us</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};
