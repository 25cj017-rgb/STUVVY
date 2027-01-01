'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Utensils, Sparkles, MapPin, CheckCircle2,
  ArrowRight, Heart, Landmark, X, ShieldCheck,
  Clock, Truck, Calendar, Award, ChefHat, Leaf, Store, ExternalLink
} from 'lucide-react';
import { SUBSCRIPTION_PLANS, PlanOption } from './PricingSection';
import { MOCK_MENU_ITEMS } from '../data/mockData';
import { STUVVY_CORPORATE } from '../config/corporateConfig';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import { DailyThirukkuralBanner } from './DailyThirukkuralBanner';
import { FestivalCelebrationModal } from './FestivalCelebrationModal';
import { SwiggyLogo } from './SwiggyLogo';
import { LiveMilestoneTicker } from './LiveMilestoneTicker';
import { SwiggyLiveShowcase } from './SwiggyLiveShowcase';
import { MealPlansSlideStage } from './MealPlansSlideStage';
import { CustomerReviewsCarousel } from './CustomerReviewsCarousel';
import { resolveDishImage, resolveCategoryVideo } from '@/utils/dishMediaResolver';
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

const TAMIL_NADU_HERITAGE = [
  {
    id: 'coimbatore-marudhamalai',
    place: 'Coimbatore • Marudhamalai & Kongu Belt',
    dishTitle: 'Kongu Home-Style Sadam & Paruppu',
    subtitle: 'Siruvani water warmth & native millet nourishment',
    image: '/dishes/ven_pongal.jpg',
    categoryId: 'rice',
    cta: 'Explore Kongu Rice & Sadam',
    accentBg: 'from-[#EDF7F1] via-[#F7FBF8] to-[#FFFFFF] border-[#BFE0CA]',
    motif: 'hills',
  },
  {
    id: 'thanjavur-brihadeeswarar',
    place: 'Thanjavur • Big Temple & Kaveri Delta',
    dishTitle: 'Traditional Red & Native Rice Meals',
    subtitle: 'Chola granary heritage on every balanced banana leaf',
    image: '/dishes/south_thali.jpg',
    categoryId: 'rice',
    cta: 'Explore Rice Varieties',
    accentBg: 'from-[#FDF3EE] via-[#FDF8F5] to-[#FFFFFF] border-[#EBCAC0]',
    motif: 'gopuram',
  },
  {
    id: 'madurai-meenakshi',
    place: 'Madurai • Thoonga Nagaram Virundhu',
    dishTitle: 'Steamed Idli, Malli Chutney & Kolambu',
    subtitle: 'Temple city hospitality & stone-ground morning batter',
    image: '/dishes/steamed_idli.jpg',
    categoryId: 'breakfast',
    cta: 'Explore Breakfast Varieties',
    accentBg: 'from-[#EEF6F0] via-[#F7FBF8] to-[#FFFFFF] border-[#C4E1CE]',
    motif: 'temple',
  },
  {
    id: 'chettinad-karaikudi',
    place: 'Karaikudi • Athangudi & Chettinad Spice',
    dishTitle: 'Slow-Simmered Kara Kolambu & Poriyal',
    subtitle: 'Hand-roasted traditional spices without heavy commercial oil',
    image: '/dishes/traditional_kolambu.jpg',
    categoryId: 'kolambu',
    cta: 'Explore Kolambu & Sides',
    accentBg: 'from-[#FEF7E6] via-[#FFFBF0] to-[#FFFFFF] border-[#ECD49A]',
    motif: 'athangudi',
  },
  {
    id: 'kumbakonam-heritage',
    place: 'Kumbakonam • Brass Kitchen Craft',
    dishTitle: 'Steamed Idiyappam, Pittu & Soft Millets',
    subtitle: 'Light, easy-to-digest morning craft for effortless wellness',
    image: '/dishes/steamed_idiyappam_pittu.jpg',
    categoryId: 'steamed',
    cta: 'Explore Steamed & Tiffin',
    accentBg: 'from-[#F5F3EC] via-[#FAF9F5] to-[#FFFFFF] border-[#DFD8C5]',
    motif: 'kolam',
  },
  {
    id: 'malabar-udupi-sattvic',
    place: 'Kerala & Karnataka • Coastal & Temple Roots',
    dishTitle: 'Banana-Leaf Avial, Rasam & Pure Sattvic Sides',
    subtitle: 'Coconut-tempered calm & soothing Ayurvedic warmth across South India',
    image: '/dishes/seasonal_poriyal.jpg',
    categoryId: 'poriyal',
    cta: 'Explore Poriyal & Sattvic Sides',
    accentBg: 'from-[#EDF7F3] via-[#F6FBF9] to-[#FFFFFF] border-[#BDE0D2]',
    motif: 'temple',
  },
];

const HeritageMotifSvg: React.FC<{ motif: string }> = ({ motif }) => {
  if (motif === 'gopuram') {
    return (
      <svg viewBox="0 0 120 72" className="w-24 h-14 text-[#D49B35]/75 shrink-0" fill="none" aria-hidden="true">
        <path d="M22 66V54H98V66" stroke="currentColor" strokeWidth="1.6" />
        <path d="M30 54L36 42H84L90 54" stroke="currentColor" strokeWidth="1.5" />
        <path d="M38 42L44 30H76L82 42" stroke="currentColor" strokeWidth="1.5" />
        <path d="M46 30L51 19H69L74 30" stroke="currentColor" strokeWidth="1.5" />
        <path d="M53 19L60 8L67 19" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="60" cy="6" r="2" fill="currentColor" />
        <line x1="60" y1="19" x2="60" y2="66" stroke="currentColor" strokeWidth="1" strokeDasharray="2 3" />
      </svg>
    );
  }
  if (motif === 'hills') {
    return (
      <svg viewBox="0 0 120 72" className="w-24 h-14 text-[#D49B35]/75 shrink-0" fill="none" aria-hidden="true">
        <path d="M6 62C22 36 38 22 56 42C72 18 92 22 114 62" stroke="currentColor" strokeWidth="1.6" />
        <path d="M46 36L52 24H68L74 36" stroke="currentColor" strokeWidth="1.5" />
        <path d="M54 24L60 12L66 24" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 66H108" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" />
      </svg>
    );
  }
  if (motif === 'athangudi') {
    return (
      <svg viewBox="0 0 120 72" className="w-24 h-14 text-[#D49B35]/80 shrink-0" fill="none" aria-hidden="true">
        <rect x="28" y="10" width="52" height="52" rx="4" stroke="currentColor" strokeWidth="1.5" />
        <path d="M54 10L80 36L54 62L28 36Z" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="54" cy="36" r="10" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="54" cy="36" r="3" fill="currentColor" />
      </svg>
    );
  }
  if (motif === 'kolam') {
    return (
      <svg viewBox="0 0 120 72" className="w-24 h-14 text-[#D49B35]/80 shrink-0" fill="none" aria-hidden="true">
        <circle cx="60" cy="36" r="22" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 2" />
        <path d="M60 12C68 24 68 48 60 60C52 48 52 24 60 12Z" stroke="currentColor" strokeWidth="1.5" />
        <path d="M36 36C48 28 72 28 84 36C72 44 48 44 36 36Z" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="60" cy="36" r="3.5" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 72" className="w-24 h-14 text-[#D49B35]/80 shrink-0" fill="none" aria-hidden="true">
      <path d="M24 62V36L40 20L56 36V62" stroke="currentColor" strokeWidth="1.5" />
      <path d="M64 62V36L80 20L96 36V62" stroke="currentColor" strokeWidth="1.5" />
      <path d="M40 20V11M80 20V11" stroke="currentColor" strokeWidth="1.6" />
      <path d="M16 64H104" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
};

interface FoodCategoryEntry {
  id: string;
  title: string;
  desc: string;
  image: string;
  varieties: Array<{ name: string; detail: string; isVeg?: boolean }>;
  matchTerms: string[];
}

const FOOD_CATEGORIES: FoodCategoryEntry[] = [
  {
    id: 'rice',
    title: 'Traditional Rice Varieties',
    desc: 'Karuppu Kavuni, Mapillai Samba, Seeraga Samba & comforting Kongu one-pot sadams.',
    image: '/dishes/ven_pongal.jpg',
    matchTerms: ['rice', 'sadham', 'pulao', 'kuska', 'biryani'],
    varieties: [
      { name: 'Karuppu Kavuni Rice', detail: 'Heritage antioxidant-rich black rice thali (Tue & Fri)' },
      { name: 'Mapillai Samba Rice', detail: 'Strength-giving red heritage rice feast (Wed)' },
      { name: 'Kichili Samba Rice', detail: 'Aromatic traditional samba rice lunch (Sat)' },
      { name: 'Seeraga Samba Rice', detail: 'Fragrant heritage lunch rice & Sunday Biryani grain (Wed & Sat)' },
      { name: 'Matta Brown Rice', detail: 'Fibre-rich unpolished brown rice thali (Wed & Fri)' },
      { name: 'White Ponni Rice', detail: 'Classic home-style steamed Ponni rice (Mon, Thu, Fri, Sat)' },
      { name: 'Arisi Paruppu Sadham', detail: 'Authentic Kongu-style rice & dal one-pot feast (Mon)' },
      { name: 'Millet Rice & Lemon Millet Rice', detail: 'Wholesome foxtail/barnyard millet rice & tangy lemon bowl (Tue & Thu)' },
      { name: 'Carrot Rice, Tomato Rice, Pudina Rice & Veg Pulao', detail: 'Lightly spiced fresh herb & vegetable rice varieties' },
    ],
  },
  {
    id: 'breakfast',
    title: 'Healthy Breakfast',
    desc: 'Stone-ground idli batters, millet pongal, ragi sevai & warm morning tiffins.',
    image: '/dishes/steamed_idli.jpg',
    matchTerms: ['pongal', 'koozh', 'sevai', 'aval upma', 'kali', 'pittu', 'idiyappam', 'idli'],
    varieties: [
      { name: 'Kuthiraivali, Samai & Millet Pongal', detail: 'Slow-cooked millet Ven Pongal with chutney & fruit' },
      { name: 'Kambu Koozh', detail: 'Traditional pearl millet porridge with Nendram banana & sesame chutney' },
      { name: 'Millet Idli, Ragi Idli & Classic Idli', detail: 'Soft stone-ground steamed idlis with drumstick sambar & chutney' },
      { name: 'Ragi Sevai & Idiyappam', detail: 'Steamed string hoppers paired with vegetable kurma or coconut milk' },
      { name: 'Ragi Kali & Ragi Pittu', detail: 'Nutritious finger millet morning staples with spicy chutney & guava' },
      { name: 'Vegetable Aval Upma', detail: 'Light flattened-rice breakfast with peanut chutney & apple slices' },
      { name: 'Ragi Dosa with Mint Chutney', detail: 'Crisp millet dosas (optional Friday Egg Salad pairing)' },
    ],
  },
  {
    id: 'kolambu',
    title: 'Traditional Kolambu',
    desc: 'Slow-simmered kara kolambu, mor kolambu, drumstick sambar & pepper rasam.',
    image: '/dishes/traditional_kolambu.jpg',
    matchTerms: ['kolambu', 'kuzhambu', 'sambar', 'rasam', 'gothsu'],
    varieties: [
      { name: 'Kara Kolambu & Drumstick Kara Kolambu', detail: 'Tangy shallots-and-tamarind home gravy simmered with drumstick' },
      { name: 'Puli Kolambu (Brinjal)', detail: 'Slow-roasted country brinjal in tamarind & sesame-spice kolambu' },
      { name: 'Vathal Kolambu', detail: 'Authentic Tamil sun-dried turkey berry / shallots kolambu' },
      { name: 'Mor Kolambu', detail: 'Cooling spiced curd & ash gourd / coconut kolambu' },
      { name: 'Keerai Kuzhambu', detail: 'Nourishing country greens simmered in traditional lentil gravy' },
      { name: 'Pachai Payir Kolambu', detail: 'Whole green gram Kongu-style healthy kuzhambu' },
      { name: 'Traditional, Drumstick & Pumpkin Sambar', detail: 'Freshly ground sambar with garden vegetables' },
      { name: 'Tomato, Paruppu, Poondu, Kollu & Lemon Rasam', detail: 'Digestive pepper-garlic and lentil rasam varieties' },
    ],
  },
  {
    id: 'poriyal',
    title: 'Seasonal Poriyal Sides',
    desc: 'Garden vegetables and native greens lightly tempered with freshly grated coconut.',
    image: '/dishes/seasonal_poriyal.jpg',
    matchTerms: ['poriyal', 'kootu', 'kadaisal', 'kadayal', 'masiyal'],
    varieties: [
      { name: 'Avarakkai & Cluster Beans Poriyal', detail: 'Broad beans & kothavarangai tossed with freshly grated coconut' },
      { name: 'Beetroot & Beetroot-Carrot Poriyal', detail: 'Lightly steamed earthy root vegetables with mustard tempering' },
      { name: 'Cabbage, Cabbage-Peas & Beans-Carrot Poriyal', detail: 'Everyday fibre-rich crunchy vegetable stir-fries' },
      { name: 'Kovakkai & Vazhaikkai Poriyal / Podi', detail: 'Ivy gourd and tender raw banana sides with roasted spice' },
      { name: 'Keerai Kadaisal & Poriyal', detail: 'Murungai, Mulai, Siru, Thandu, Pasalai, Vallarai, Araikeerai & Mudakathan' },
      { name: 'Sorakkai Kootu & Murungai Keerai Kootu', detail: 'Bottle gourd & drumstick leaves simmered with moong dal' },
    ],
  },
  {
    id: 'meals',
    title: 'Healthy Meals',
    desc: 'Complete 7–8 item heritage lunch thalis, millet rotis & comforting dinners.',
    image: '/dishes/south_thali.jpg',
    matchTerms: ['chapathi', 'roti', 'kurma', 'kuruma', 'uthappam', 'dosa', 'adai', 'thali', 'biryani', 'kuska'],
    varieties: [
      { name: 'Full 7–8 Item Heritage Lunch Thalis', detail: 'Rice + Kolambu/Sambar + Keerai + Poriyal + Rasam + Curd + Appalam + Sweet' },
      { name: 'Ragi Roti & Kambu Roti Combos', detail: 'Millet flatbreads paired with vegetable kurma, grilled paneer or brinjal chutney' },
      { name: 'Whole-Wheat Chapathi & Ragi Chapathi Meals', detail: 'Light evening dinners with peas/potato/veg kurma & buttermilk' },
      { name: 'Kambu Dosa, Millet Dosa & Veg Uthappam', detail: 'Wholesome fermented tiffin dinners with fresh chutneys' },
      { name: 'Adai & Avial Steamed Veggies', detail: 'Protein-rich multi-lentil adai served with coconut chutney' },
      { name: 'Sunday Royal Non-Veg Feast (Lunch Only)', detail: 'Mutton Kuska or Chicken Biryani with Chicken Sukka, Fish & Egg sides', isVeg: false },
    ],
  },
  {
    id: 'steamed',
    title: 'Steamed Food',
    desc: 'Light, oil-free idiyappam, ragi pittu, kuzhi paniyaram & fluffy millet idlis.',
    image: '/dishes/steamed_idiyappam_pittu.jpg',
    matchTerms: ['idli', 'idiyappam', 'pittu', 'paniyaram', 'sevai', 'steamed'],
    varieties: [
      { name: 'Classic, Ragi & Multi-Millet Idli', detail: 'Fluffy oil-free steamed idlis served with sambar & chutneys' },
      { name: 'Kuzhi Paniyaram (Millet)', detail: 'Golden millet paniyarams served with fresh coconut chutney' },
      { name: 'Traditional & Thinai Idiyappam', detail: 'Delicate steamed rice & foxtail millet string hoppers' },
      { name: 'Ragi Pittu & Ragi Sevai', detail: 'Steamed finger millet layered with coconut or tossed gently' },
      { name: 'Steamed Corn, Sweet Potato & Mixed Veggies', detail: 'Oil-free steamed sides for balanced digestion' },
    ],
  },
  {
    id: 'beverages',
    title: 'Fresh Beverages',
    desc: 'Probiotic spiced buttermilk (Neer Mor), fresh coconut milk & traditional payasam.',
    image: '/dishes/fresh_healthy_beverages.jpg',
    matchTerms: ['buttermilk', 'thengai paal', 'koozh', 'rasam', 'payasam'],
    varieties: [
      { name: 'Spiced Buttermilk (Mor)', detail: 'Cooling probiotic buttermilk tempered with curry leaves, ginger & asafoetida' },
      { name: 'Thengai Paal (Fresh Coconut Milk)', detail: 'Naturally sweet cold-pressed coconut milk paired with Idiyappam' },
      { name: 'Traditional Kambu Koozh Drink', detail: 'Cooling fermented pearl millet morning health drink' },
      { name: 'Elaneer Payasam & Semiya Payasam', detail: 'Tender coconut and traditional festive dessert drinks' },
      { name: 'Warm Pepper, Poondu & Kollu Rasam', detail: 'Traditional comforting digestive broths' },
    ],
  },
  {
    id: 'fruits',
    title: 'Fresh Fruit Bowls',
    desc: 'Freshly cut pomegranate, Nendram banana, guava, papaya & crisp orchard slices.',
    image: '/dishes/fresh_fruit_bowls.jpg',
    matchTerms: ['fruit', 'banana', 'guava', 'papaya', 'apple', 'orange', 'pomegranate'],
    varieties: [
      { name: 'Pomegranate & Seasonal Mixed Fruit Bowls', detail: 'Freshly cut morning fruit portions alongside breakfast' },
      { name: 'Nendram Banana & Fresh Banana Slices', detail: 'Traditional potassium-rich Kerala/Coimbatore banana servings' },
      { name: 'Fresh Guava & Papaya Slices', detail: 'Fibre-rich sliced orchard fruits for morning nutrition' },
      { name: 'Apple & Orange Slices', detail: 'Crisp vitamin-C morning accompaniments' },
    ],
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
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [featuredCatIndex, setFeaturedCatIndex] = useState<number>(0);

  const activeCategory = activeCategoryId
    ? FOOD_CATEGORIES.find((c) => c.id === activeCategoryId) || null
    : null;
  const featuredCategory = FOOD_CATEGORIES[featuredCatIndex] || FOOD_CATEGORIES[0];

  useEffect(() => {
    if (!activeCategoryId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveCategoryId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeCategoryId]);

  useEffect(() => {
    fetch('/api/testimonials', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.testimonials)) {
          setReviews(data.testimonials);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-dvh flex flex-col bg-[#FBF7EE] text-[#1A1F1C] pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0">
      <SiteHeader activePath="/" />

      <main className="flex-1">
        {/* ================================================================= */}
        {/* BAND 1 – MODERN LUXE ASYMMETRIC HERO BENTO                       */}
        {/* ================================================================= */}
        <section id="hero" className="relative overflow-hidden bg-[#FBF7EE]">
          <DailyThirukkuralBanner />
          <FestivalCelebrationModal />

          {/* Subtle ambient radial depth */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 w-[620px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(212,155,53,0.14)_0%,rgba(28,91,56,0.06)_48%,transparent_72%)]"
          />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 lg:pt-14 pb-10 sm:pb-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center text-left">
              {/* Left Brand Authority & Button-in-Button CTAs */}
              <div className="lg:col-span-5 space-y-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-[#DFD4BE] shadow-2xs text-[11px] font-bold tracking-wider uppercase text-[#7A1F28]">
                  <MapPin className="w-3.5 h-3.5 text-[#7A1F28] shrink-0" />
                  <span>Coimbatore</span>
                  <span className="text-[#C7BBA2]">•</span>
                  <span className="text-[#144D2E]">நம்ம வீட்டுச் சமையல்</span>
                </div>

                <h1 className="heading-hero font-heading text-[#0B261A]">
                  Healthy Eating.<br />The Taste of Home.
                </h1>

                <p className="font-heading italic text-base sm:text-lg text-[#7A1F28]">
                  “Sit back and relax, let Stuvvy serve you.”
                </p>

                {/* Button-in-Button Pill CTAs */}
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/menu"
                    className="group min-h-[50px] pl-5 pr-2 py-1.5 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-3 cursor-pointer transition-all duration-300 ease-luxe shadow-[0_12px_28px_-10px_rgba(20,77,46,0.45)] active:scale-[0.98]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Utensils className="w-4 h-4 text-[#F7D774] shrink-0" />
                      <span>Explore Daily Menu</span>
                    </span>
                    <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center transition-transform duration-300 ease-luxe group-hover:translate-x-0.5">
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </Link>

                  <Link
                    href="/plans"
                    className="group min-h-[50px] pl-5 pr-2 py-1.5 rounded-full bg-white hover:bg-[#F5EFE2] text-[#0B261A] border border-[#D8CCB4] text-xs sm:text-sm font-bold inline-flex items-center gap-3 cursor-pointer transition-all duration-300 ease-luxe shadow-2xs active:scale-[0.98]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#9E6810] shrink-0" />
                      <span>Meal Plans</span>
                    </span>
                    <span className="w-8 h-8 rounded-full bg-[#F5EFE2] border border-[#DFD4BE] flex items-center justify-center transition-transform duration-300 ease-luxe group-hover:translate-x-0.5">
                      <ArrowRight className="w-3.5 h-3.5 text-[#144D2E]" />
                    </span>
                  </Link>

                  <a
                    href={STUVVY_CORPORATE.swiggy.orderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group min-h-[50px] pl-4 pr-3 py-1.5 rounded-full bg-[#FFF5EB] hover:bg-[#FC8019] text-[#9A3412] hover:text-white border border-[#F0B48A] hover:border-[#FC8019] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all duration-300 ease-luxe shadow-2xs active:scale-[0.98]"
                  >
                    <SwiggyLogo compact />
                    <span>Order on Swiggy</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>

                {/* Structured Icon-Badge Micro Strip */}
                <div className="bento-bezel !rounded-2xl !p-1">
                  <div className="bento-core !rounded-xl grid grid-cols-3 divide-x divide-[#ECE4D3]">
                    <div className="p-2.5 sm:p-3 space-y-0.5">
                      <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#8C5B12]">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>Schedule</span>
                      </div>
                      <div className="text-[11px] sm:text-xs font-extrabold text-[#0B261A] truncate">
                        Mon–Sat • 3 Meals
                      </div>
                    </div>
                    <div className="p-2.5 sm:p-3 space-y-0.5">
                      <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#144D2E]">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span>Starting</span>
                      </div>
                      <div className="text-[11px] sm:text-xs font-extrabold text-[#0B261A] tabular-nums truncate">
                        ₹1,399 / month
                      </div>
                    </div>
                    <div className="p-2.5 sm:p-3 space-y-0.5">
                      <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#7A1F28]">
                        <ShieldCheck className="w-3 h-3 shrink-0" />
                        <span>Certified</span>
                      </div>
                      <div className="text-[11px] sm:text-xs font-extrabold text-[#0B261A] truncate">
                        FSSAI Kitchen
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right High-Contrast Asymmetric Bento Grid */}
              <div className="lg:col-span-7">
                <div className="bento-bezel">
                  <div className="grid grid-cols-12 sm:grid-rows-[1.15fr_1fr] gap-2.5 sm:gap-3 sm:h-[430px]">
                    {/* Large Primary Bento Food Tile */}
                    <button
                      type="button"
                      onClick={() => setActiveCategoryId('meals')}
                      className="col-span-12 sm:col-span-7 sm:row-span-2 relative group rounded-[1.55rem] overflow-hidden aspect-[16/10] sm:aspect-auto sm:h-full bg-[#144D2E] text-left cursor-pointer"
                    >
                      <img
                        src="/dishes/south_thali.jpg"
                        alt="Authentic South Indian banana leaf meal thali"
                        fetchPriority="high"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-luxe"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#081C11]/80 via-transparent to-transparent"
                      />
                      <div className="absolute bottom-3 left-3 right-3 luxe-glass-photo-caption rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-white">
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-widest text-[#F7D774]">
                            Daily Signature
                          </div>
                          <div className="font-heading text-sm sm:text-base font-semibold leading-tight">
                            Banana Leaf Home Thali
                          </div>
                        </div>
                        <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </div>
                    </button>

                    {/* Top-Right Tile: Steamed Tiffin */}
                    <button
                      type="button"
                      onClick={() => setActiveCategoryId('breakfast')}
                      className="col-span-6 sm:col-span-5 relative group rounded-[1.55rem] overflow-hidden aspect-[4/3] sm:aspect-auto sm:h-full bg-[#144D2E] text-left cursor-pointer"
                    >
                      <img
                        src="/dishes/steamed_idli.jpg"
                        alt="Steamed home-style South Indian idli breakfast"
                        fetchPriority="high"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-luxe"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#081C11]/80 via-transparent to-transparent"
                      />
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-white">
                        <span className="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/20 text-[10px] font-bold">
                          Morning Idli &amp; Sambar
                        </span>
                      </div>
                    </button>

                    {/* Bottom-Right Split: Pongal & Protein Bowl */}
                    <button
                      type="button"
                      onClick={() => setActiveCategoryId('rice')}
                      className="col-span-6 sm:col-span-5 grid grid-cols-2 gap-2.5 sm:h-full text-left cursor-pointer"
                    >
                      <div className="relative group rounded-[1.35rem] overflow-hidden aspect-square sm:aspect-auto sm:h-full bg-[#144D2E]">
                        <img
                          src="/dishes/ven_pongal.jpg"
                          alt="Freshly prepared traditional pongal"
                          fetchPriority="high"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-luxe"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#081C11]/75 via-transparent to-transparent" />
                        <span className="absolute bottom-2 left-2 right-2 text-[10px] font-bold text-white leading-tight">
                          Ghee Ven Pongal
                        </span>
                      </div>
                      <div className="relative group rounded-[1.35rem] overflow-hidden aspect-square sm:aspect-auto sm:h-full bg-[#144D2E]">
                        <img
                          src="/bowls/sprouted-moong-kosambari.jpg"
                          alt="High protein South Indian moong salad bowl"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-luxe"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#081C11]/75 via-transparent to-transparent" />
                        <span className="bottom-2 left-2 right-2 text-[10px] font-bold text-white leading-tight absolute">
                          Stuvvy Pro
                        </span>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* LIVE MILESTONE TICKER                                             */}
        {/* ================================================================= */}
        <LiveMilestoneTicker />

        {/* ================================================================= */}
        {/* BAND 1B – LIVE ON SWIGGY MENU SLIDESHOW WITH PRICING & OUTLETS    */}
        {/* ================================================================= */}
        <SwiggyLiveShowcase />

        {/* ================================================================= */}
        {/* BAND 2 – ASYMMETRIC DAILY KITCHEN & HERITAGE BENTO SHOWCASE       */}
        {/* ================================================================= */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12 text-left">
          {/* Interactive Daily Kitchen Specials Bento */}
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5EFE2] border border-[#DFD4BE] text-[10px] font-bold uppercase tracking-[0.18em] text-[#7A1F28]">
                  Daily Kitchen Bento
                </span>
                <h2 className="heading-section font-heading text-[#0B261A]">
                  Our Daily Kitchen Specials
                </h2>
              </div>
              <Link
                href="/menu"
                className="group inline-flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-full bg-white border border-[#DFD4BE] hover:border-[#82CAA0] text-xs font-bold text-[#0B261A] transition-all shrink-0 self-start sm:self-auto"
              >
                <span>Weekly Menu Schedule</span>
                <span className="w-7 h-7 rounded-full bg-[#EFF7F1] flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                  <ArrowRight className="w-3.5 h-3.5 text-[#144D2E]" />
                </span>
              </Link>
            </div>

            {/* Glassmorphic Floating Category Selector Tray */}
            <div className="luxe-glass-pill rounded-full p-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar border border-[#DFD4BE]">
              {FOOD_CATEGORIES.map((cat, idx) => {
                const isActive = idx === featuredCatIndex;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFeaturedCatIndex(idx)}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition-all duration-300 ease-luxe shrink-0 inline-flex items-center gap-1 ${
                      isActive
                        ? 'bg-[#144D2E] text-white shadow-xs'
                        : 'text-[#3C4B42] hover:text-[#0B261A] hover:bg-white/80'
                    }`}
                  >
                    <span className={`font-mono text-[10px] ${isActive ? 'text-[#F7D774]' : 'text-[#8C5B12]'}`}>
                      0{idx + 1}
                    </span>
                    <span>{cat.title}</span>
                  </button>
                );
              })}
            </div>

            {/* Asymmetric Featured Category + Quick Bento Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Featured Large Video & Photo Stage Inside Double-Bezel */}
              <div className="lg:col-span-7 bento-bezel flex flex-col">
                <button
                  type="button"
                  onClick={() => setActiveCategoryId(featuredCategory.id)}
                  className="relative flex-1 min-h-[280px] sm:min-h-[380px] w-full rounded-[1.55rem] overflow-hidden bg-[#144D2E] group text-left cursor-pointer"
                >
                  <video
                    key={featuredCategory.id}
                    src={resolveCategoryVideo(featuredCategory.id)}
                    poster={featuredCategory.image}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-luxe"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#081C11]/85 via-[#081C11]/15 to-transparent"
                  />
                  <div className="absolute top-3.5 left-3.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/20 text-[9.5px] font-bold uppercase tracking-wider text-white">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F7D774] animate-pulse" />
                      <span>Kitchen Video Reel</span>
                    </span>
                  </div>
                  <div className="absolute bottom-4 left-4 right-4 luxe-glass-photo-caption rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-white">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-bold uppercase tracking-wider text-[#F7D774]">
                          {featuredCategory.varieties.length} Kitchen Varieties
                        </span>
                      </div>
                      <h3 className="font-heading text-xl sm:text-2xl font-semibold">
                        {featuredCategory.title}
                      </h3>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {featuredCategory.varieties.slice(0, 3).map((v) => (
                          <span
                            key={v.name}
                            className="text-[10.5px] font-medium text-white/90 bg-white/10 px-2 py-0.5 rounded-full"
                          >
                            {v.name}
                          </span>
                        ))}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F7D774] text-[#0B261A] text-xs font-extrabold shrink-0 self-start sm:self-center">
                      <span>Explore Varieties</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              </div>

              {/* Right 2x2 High-Contrast Bento Tiles */}
              <div className="lg:col-span-5 bento-bezel">
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 h-full">
                  {[
                    FOOD_CATEGORIES[2], // Traditional Kolambu
                    FOOD_CATEGORIES[3], // Seasonal Poriyal Sides
                    FOOD_CATEGORIES[5], // Steamed Food
                    FOOD_CATEGORIES[7], // Fresh Fruit Bowls
                  ]
                    .filter(Boolean)
                    .map((tile) => (
                      <button
                        key={tile.id}
                        type="button"
                        onClick={() => setActiveCategoryId(tile.id)}
                        className="relative group rounded-[1.35rem] overflow-hidden min-h-[155px] sm:min-h-[180px] bg-[#144D2E] text-left cursor-pointer"
                      >
                        <img
                          src={tile.image}
                          alt={tile.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-luxe"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-[#081C11]/88 via-[#081C11]/20 to-transparent"
                        />
                        <div className="absolute bottom-2.5 left-2.5 right-2.5 space-y-0.5 text-white">
                          <span className="inline-block text-[9.5px] font-bold uppercase tracking-wider text-[#F7D774]">
                            {tile.varieties.length} Items
                          </span>
                          <div className="font-heading text-xs sm:text-sm font-semibold leading-snug">
                            {tile.title}
                          </div>
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            </div>
          </div>

          {/* South Indian Regional Culinary Heritage — Asymmetric 2-Row Bento */}
          <div className="pt-4 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF7F1] border border-[#C6E1CF] text-[10px] font-bold uppercase tracking-[0.18em] text-[#144D2E]">
                  <Landmark className="w-3 h-3" />
                  <span>தென்னிந்தியப் பாரம்பரியம் • South Indian Heritage</span>
                </span>
                <h2 className="heading-section font-heading text-[#0B261A]">
                  Regional Home Kitchens
                </h2>
              </div>
              <Link
                href="/about-us"
                className="group inline-flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-full bg-white border border-[#DFD4BE] hover:border-[#D49B35] text-xs font-bold text-[#0B261A] transition-all shrink-0 self-start sm:self-auto"
              >
                <span>Our Food Culture</span>
                <span className="w-7 h-7 rounded-full bg-[#FEF4D6] flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                  <ArrowRight className="w-3.5 h-3.5 text-[#8C5B12]" />
                </span>
              </Link>
            </div>

            <div className="bento-bezel">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                {TAMIL_NADU_HERITAGE.map((item, idx) => {
                  const spanMap = [
                    'lg:col-span-5 min-h-[220px] sm:min-h-[240px]',
                    'lg:col-span-4 min-h-[220px] sm:min-h-[240px]',
                    'lg:col-span-3 min-h-[220px] sm:min-h-[240px]',
                    'lg:col-span-3 min-h-[220px] sm:min-h-[240px]',
                    'lg:col-span-4 min-h-[220px] sm:min-h-[240px]',
                    'lg:col-span-5 min-h-[220px] sm:min-h-[240px]',
                  ];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveCategoryId(item.categoryId)}
                      className={`${spanMap[idx] || 'lg:col-span-4 min-h-[220px]'} relative group rounded-[1.5rem] overflow-hidden bg-[#144D2E] text-left cursor-pointer`}
                    >
                      <img
                        src={item.image}
                        alt={`${item.place}: ${item.dishTitle}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-luxe"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#081C11]/90 via-[#081C11]/25 to-transparent"
                      />
                      <div className="absolute top-3 left-3">
                        <span className="px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/20 text-[9.5px] font-bold uppercase tracking-wider text-[#F7D774]">
                          {item.place}
                        </span>
                      </div>
                      <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-end justify-between gap-2 text-white">
                        <h3 className="font-heading text-base font-semibold leading-snug">
                          {item.dishTitle}
                        </h3>
                        <span className="w-7 h-7 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* IN-PAGE CATEGORY VARIETIES POPUP */}
          {activeCategory && (() => {
            const matchedCombos = MOCK_MENU_ITEMS.filter((item) => {
              const lower = item.name.toLowerCase();
              return activeCategory.matchTerms.some((term) => lower.includes(term));
            }).slice(0, 8);

            return (
              <div
                className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-xs flex items-center justify-center pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] px-3 sm:p-5 overflow-y-auto"
                role="dialog"
                aria-modal="true"
                aria-label={`${activeCategory.title} varieties`}
                onClick={(e) => {
                  if (e.target === e.currentTarget) setActiveCategoryId(null);
                }}
              >
                <div className="bg-white border border-[#D49B35]/70 rounded-3xl max-w-3xl w-full shadow-2xl overflow-hidden text-left max-h-[calc(100dvh-24px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex flex-col">
                  {/* Modal Header */}
                  <div className="bg-gradient-to-r from-[#EDF7F0] to-[#FEF7E4] text-[#1A3B2A] border-b border-[#CBE2D3] px-5 sm:px-6 py-4 flex items-start justify-between gap-3 shrink-0">
                    <div className="space-y-1 min-w-0">
                      <span className="text-[10px] font-black uppercase tracking-widest text-[#8C5B12]">
                        Stuvvy Kitchen • {activeCategory.varieties.length} Varieties
                      </span>
                      <h3 className="text-lg sm:text-xl font-semibold font-heading text-[#144D2E] leading-snug">
                        {activeCategory.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveCategoryId(null)}
                      aria-label="Close category varieties"
                      className="w-9 h-9 rounded-full bg-white hover:bg-[#DCF2E3] border border-[#C6E1CF] text-[#1A3B2A] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Category Switcher Tabs */}
                  <div className="px-4 sm:px-6 py-2.5 bg-[#FAF8F2] border-b border-[#E4DCCB] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                    {FOOD_CATEGORIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setActiveCategoryId(c.id)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                          c.id === activeCategory.id
                            ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]'
                            : 'bg-white text-[#4D6155] border border-[#E4DCCB] hover:text-[#1A3B2A]'
                        }`}
                      >
                        {c.title}
                      </button>
                    ))}
                  </div>

                  {/* Modal Body: Medium Visual Reel + Crisp Medium Dish Thumbnails */}
                  <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
                    {/* Medium Category Video & Overview Banner */}
                    <div className="flex flex-col sm:flex-row gap-4 items-center p-3.5 rounded-2xl bg-[#FAF8F2] border border-[#E4D9C5]">
                      <div className="relative w-full sm:w-52 h-36 sm:h-32 rounded-xl overflow-hidden bg-[#144D2E] border border-[#D4C8AF] shrink-0">
                        <video
                          key={activeCategory.id}
                          src={resolveCategoryVideo(activeCategory.id)}
                          poster={activeCategory.image}
                          autoPlay
                          muted
                          loop
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-xs text-[9px] font-bold uppercase tracking-wider text-[#F7D774]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#F7D774] animate-pulse" />
                          <span>Reel</span>
                        </span>
                      </div>
                      <div className="flex-1 min-w-0 space-y-1.5 text-left">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8C5B12]">
                          Freshly Ground &amp; Prepared Daily
                        </div>
                        <p className="text-xs sm:text-sm text-[#1A3B2A] font-medium leading-relaxed">
                          {activeCategory.desc}
                        </p>
                      </div>
                    </div>

                    {/* Varieties Grid with Medium Dish Thumbnails */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {activeCategory.varieties.map((v) => (
                        <div
                          key={v.name}
                          className="p-3 rounded-2xl bg-[#FFFEFA] border border-[#EAE1CE] hover:border-[#C5D9CB] transition-colors flex items-start gap-3"
                        >
                          <img
                            src={resolveDishImage(v.name, activeCategory.id)}
                            alt={v.name}
                            className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-[#E4D9C5] shrink-0 bg-[#F5EFE2]"
                          />
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs sm:text-[13px] font-bold text-[#0B261A] leading-snug">
                                {v.name}
                              </div>
                              <span
                                className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full shrink-0 ${
                                  v.isVeg === false
                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                    : 'bg-[#ECFDF5] text-[#0F4F2B] border border-[#BBF7D0]'
                                }`}
                              >
                                {v.isVeg === false ? 'Non-Veg' : 'Pure Veg'}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#525B55] leading-relaxed">{v.detail}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {matchedCombos.length > 0 && (
                      <div className="space-y-2.5 pt-3 border-t border-[#E4D9C5]">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A1F28]">
                          Served In Weekly Meal Boxes
                        </div>
                        <div className="divide-y divide-[#EDE4D2] border-y border-[#EDE4D2]">
                          {matchedCombos.map((combo) => (
                            <div
                              key={combo.id}
                              className="py-2.5 flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={resolveDishImage(combo.name, activeCategory.id)}
                                  alt={combo.name}
                                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover border border-[#E4D9C5] shrink-0 bg-[#F5EFE2]"
                                />
                                <div className="space-y-0.5 min-w-0">
                                  <div className="text-xs font-bold text-[#0B261A] leading-snug">
                                    {combo.name}
                                  </div>
                                  <div className="text-[10px] font-semibold text-[#525B55] uppercase">
                                    {combo.mealTimes.join(', ')} • {combo.days.join(', ')}
                                  </div>
                                </div>
                              </div>
                              <span className="font-mono text-xs font-bold text-[#0F4F2B] shrink-0">
                                ₹{combo.standardPrice}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Footer Actions */}
                  <div className="px-5 sm:px-6 py-3.5 bg-[#FBF7EE] border-t border-[#E4D9C5] flex items-center justify-between gap-3 flex-wrap shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveCategoryId(null)}
                      className="px-5 py-2 rounded-full bg-white border border-[#D4CEBF] text-xs font-bold text-[#525B55] hover:text-[#0B261A] cursor-pointer"
                    >
                      Close
                    </button>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={STUVVY_CORPORATE.swiggy.orderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-5 py-2 rounded-full bg-[#FC8019] hover:bg-[#E56D0C] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                      >
                        <span>Order Now on Swiggy</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <Link
                        href="/plans"
                        onClick={() => setActiveCategoryId(null)}
                        className="px-5 py-2 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <span>View Meal Plans</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </section>

        {/* ================================================================= */}
        {/* BAND 3 – STRUCTURED ICON-BADGE SERVICE STRIP                      */}
        {/* ================================================================= */}
        <section id="how-it-works" className="bg-[#EFF7F1]/75 border-y border-[#CBE0D2] py-12 sm:py-16 text-left">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#C6E1CF] text-[10px] font-bold uppercase tracking-[0.18em] text-[#144D2E]">
                  How It Works
                </span>
                <h2 className="heading-section font-heading text-[#0B261A]">
                  Three Simple Steps
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  step: '01',
                  title: 'Check This Week’s Menu',
                  detail: 'Mon–Sat Breakfast, Lunch & Dinner • Sun Lunch',
                  href: '/menu',
                  cta: 'View Live Menu',
                  icon: Utensils,
                },
                {
                  step: '02',
                  title: 'Pick Your Meal Plan',
                  detail: 'Pause anytime before 6 AM when travelling',
                  href: '/plans',
                  cta: 'Compare Plans',
                  icon: Calendar,
                },
                {
                  step: '03',
                  title: 'Doorstep Delivery',
                  detail: 'Live GPS delivery straight from Coimbatore',
                  href: '/delivery-areas',
                  cta: 'Check Coimbatore Zones',
                  icon: Truck,
                },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <Link
                    key={s.step}
                    href={s.href}
                    className="bento-bezel group transition-transform duration-300 ease-luxe hover:-translate-y-0.5 block"
                  >
                    <div className="bento-core p-5 sm:p-6 h-full flex flex-col justify-between gap-5">
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <span className="w-10 h-10 rounded-full bg-[#EFF7F1] border border-[#C6E1CF] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4 text-[#144D2E]" />
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FEF4D6] border border-[#E5C166] font-mono text-[10px] font-black text-[#6E470A] tabular-nums">
                            STEP {s.step}
                          </span>
                        </div>
                        <h3 className="font-heading text-xl font-semibold text-[#0B261A] group-hover:text-[#144D2E] transition-colors">
                          {s.title}
                        </h3>
                        <p className="text-xs font-medium text-[#456352]">
                          {s.detail}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#ECE4D3] flex items-center justify-between text-xs font-bold text-[#144D2E]">
                        <span>{s.cta}</span>
                        <span className="w-7 h-7 rounded-full bg-[#EFF7F1] flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* BAND 4 – GLASSMORPHIC MEAL PLANS BENTO STAGE                      */}
        {/* ================================================================= */}
        <section id="meal-plans" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-7 text-left">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5EFE2] border border-[#DFD4BE] text-[10px] font-bold uppercase tracking-[0.18em] text-[#7A1F28]">
                Meal Subscriptions
              </span>
              <h2 className="heading-section font-heading text-[#0B261A]">
                Daily, Weekly &amp; Monthly Plans
              </h2>
            </div>
            <Link
              href="/plans"
              className="group inline-flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-full bg-white border border-[#DFD4BE] hover:border-[#82CAA0] text-xs font-bold text-[#0B261A] shrink-0 self-start sm:self-auto"
            >
              <span>Compare All Plans</span>
              <span className="w-7 h-7 rounded-full bg-[#EFF7F1] flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                <ArrowRight className="w-3.5 h-3.5 text-[#144D2E]" />
              </span>
            </Link>
          </div>

          <MealPlansSlideStage plans={SUBSCRIPTION_PLANS} onSelectPlan={onSelectPlan} />
        </section>

        {/* ================================================================= */}
        {/* BAND 5 – STRUCTURED KITCHEN STANDARD BENTO MATRIX                 */}
        {/* ================================================================= */}
        <section id="affordable-and-healthy" className="bg-[#F5EFE2]/65 border-y border-[#E2D8C4] py-12 sm:py-16 text-left">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#DFD4BE] text-[10px] font-bold uppercase tracking-[0.18em] text-[#7A1F28]">
                Kitchen Standard
              </span>
              <h2 className="heading-section font-heading text-[#0B261A]">
                Cooked Like Home. Priced for Everyday.
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left Atmospheric Kitchen Courtyard Bento Tile */}
              <div className="lg:col-span-5 bento-bezel flex flex-col">
                <div className="relative flex-1 min-h-[260px] rounded-[1.55rem] overflow-hidden bg-[#144D2E]">
                  <img
                    src="/images/south-indian-courtyard.jpg"
                    alt="Traditional South Indian home kitchen preparation"
                    className="w-full h-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#081C11]/88 via-[#081C11]/20 to-transparent"
                  />
                  <div className="absolute bottom-4 left-4 right-4 space-y-2">
                    <div className="luxe-glass-photo-caption rounded-2xl p-3.5 text-white flex items-center gap-3">
                      <span className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4 text-[#F7D774]" />
                      </span>
                      <div className="text-xs">
                        <div className="font-bold">FSSAI Reg: {STUVVY_CORPORATE.fssai.registrationNumber}</div>
                        <div className="text-[11px] text-white/80">12-Star Loyalty toward 4th-Month Free Pass</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 2x2 Structured Icon-Badge Bento Grid */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    tag: 'Economics',
                    title: 'No Restaurant Overheads',
                    note: 'Direct Coimbatore kitchen pricing starts from ₹1,399/month.',
                    icon: Award,
                  },
                  {
                    tag: 'Zero Waste',
                    title: 'Cooked for Confirmed Orders',
                    note: 'No leftover gravies, no baking soda, no artificial colours.',
                    icon: ChefHat,
                  },
                  {
                    tag: 'Grains',
                    title: 'Native Ponni, Kavuni & Millets',
                    note: 'Direct mill sourcing in planned batches with gentle seasoning.',
                    icon: Leaf,
                  },
                  {
                    tag: 'Tiffins',
                    title: 'Optional Steel Hot-Pack Boxes',
                    note: 'Pause meals anytime before 6 AM with auto plan extension.',
                    icon: CheckCircle2,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="bento-bezel">
                      <div className="bento-core p-5 h-full flex flex-col justify-between gap-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="w-9 h-9 rounded-full bg-[#F5EFE2] border border-[#DFD4BE] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4 text-[#144D2E]" />
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C5B12]">
                            {item.tag}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <h3 className="font-heading text-base sm:text-lg font-semibold text-[#0B261A]">
                            {item.title}
                          </h3>
                          <p className="text-xs text-[#525B55] leading-relaxed">
                            {item.note}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* BAND 6 – COIMBATORE PRESENCE BENTO & FOUNDER STORY                */}
        {/* ================================================================= */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 text-left">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Delivery Areas Bento */}
            <div className="lg:col-span-7 bento-bezel">
              <div className="bento-core p-5 sm:p-7 h-full flex flex-col justify-between gap-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#EFF7F1] border border-[#C6E1CF] text-[10px] font-bold uppercase tracking-wider text-[#144D2E]">
                      Coimbatore Zones
                    </span>
                    <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-[#0B261A]">
                      Serving Across Coimbatore
                    </h2>
                  </div>
                  <Link
                    href="/delivery-areas"
                    className="group inline-flex items-center gap-1.5 text-xs font-bold text-[#144D2E] hover:text-[#7A1F28]"
                  >
                    <span>Timings</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-2 gap-2.5">
                  {STUVVY_CORPORATE.serviceAreas.map((area) => (
                    <Link
                      key={area}
                      href="/delivery-areas"
                      className="px-3.5 py-2.5 rounded-full bg-[#FAF8F2] hover:bg-[#DCF2E3] hover:text-[#144D2E] border border-[#E4DCCB] hover:border-[#82CAA0] text-xs font-semibold text-[#1A3B2A] transition-colors inline-flex items-center justify-between gap-2 group"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-[#227347] shrink-0" />
                        <span className="truncate">{area}</span>
                      </span>
                      <ArrowRight className="w-3 h-3 opacity-50 group-hover:opacity-100 shrink-0" />
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* Founder Story Bento */}
            <div className="lg:col-span-5 bento-bezel">
              <div className="bento-core p-5 sm:p-7 h-full flex flex-col justify-between gap-5 bg-gradient-to-br from-[#FFFEFA] to-[#F6EFE0]">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#FEF4D6] border border-[#E5C166] text-[10px] font-bold uppercase tracking-wider text-[#6E470A]">
                      <Heart className="w-3 h-3 text-[#7A1F28]" />
                      <span>Since {STUVVY_CORPORATE.foundedDate}</span>
                    </span>

                    <div className="flex -space-x-2.5">
                      <img
                        src="/team/manikandan-ravichandran.jpg"
                        alt="Manikandan Ravichandran"
                        className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-xs"
                      />
                      <img
                        src="/team/sriram-vk.jpg"
                        alt="Sriram VK"
                        className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-xs"
                      />
                    </div>
                  </div>

                  <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-[#0B261A] leading-tight">
                    Two Friends. One Coimbatore Kitchen.
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <Link
                    href="/about-us"
                    className="group pl-4 pr-1.5 py-1.5 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    <span>About Stuvvy</span>
                    <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                  <Link
                    href="/our-team"
                    className="px-4 py-2 rounded-full bg-white hover:bg-[#FAF8F2] border border-[#DDD1B8] text-[#0B261A] text-xs font-bold transition-colors inline-flex items-center"
                  >
                    Meet Founders
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* BAND 7 – VERIFIED REVIEWS & PARTNER BENTO RAIL                    */}
        {/* ================================================================= */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10 text-left">
          {reviews.length > 0 && (
            <CustomerReviewsCarousel
              reviews={reviews}
              eyebrow="மக்கள் நம்பிக்கை • Customer Trust"
              title="Verified Stuvvy Subscribers"
            />
          )}

          {/* Dual Partner Bento */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Swiggy Partner Tile */}
            <div className="lg:col-span-5 bento-bezel">
              <div className="bento-core p-5 sm:p-7 h-full flex flex-col justify-between gap-5">
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#7A1F28]">
                      Official Partner
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-bold uppercase">
                      Live Now • Order Today
                    </span>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <div className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-[#FFF6EE] border border-[#FC8019]/30 shrink-0">
                      <SwiggyLogo />
                    </div>
                    <div>
                      <h2 className="font-heading text-xl font-semibold text-[#0B261A]">
                        Order Stuvvy on Swiggy
                      </h2>
                      <p className="text-[11px] font-semibold text-[#8C5B12]">
                        Coimbatore Outlet #{STUVVY_CORPORATE.swiggy.outletId} • கோவையின் வீட்டுச் சுவை இனி ஸ்விக்கியிலும்
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#ECE4D3] flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={STUVVY_CORPORATE.swiggy.orderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FC8019] hover:bg-[#E56D0C] text-white text-xs font-extrabold transition-colors"
                  >
                    <span>Menu Order Now in Swiggy</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <Link
                    href="/delivery-areas"
                    className="text-xs font-bold text-[#144D2E] hover:text-[#7A1F28] underline underline-offset-4"
                  >
                    Our Outlets
                  </Link>
                </div>
              </div>
            </div>

            {/* Expand with Stuvvy Franchise & Delivery Bento */}
            <div className="lg:col-span-7 bento-bezel">
              <div className="bento-core p-5 sm:p-7 h-full flex flex-col justify-between gap-5 bg-gradient-to-br from-[#FFFEFA] to-[#EFF7F1]/70">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="w-8 h-8 rounded-full bg-[#DCF2E3] border border-[#96D4AE] flex items-center justify-center shrink-0">
                      <Store className="w-4 h-4 text-[#144D2E]" />
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#144D2E]">
                      Expand with Stuvvy • உங்கள் பகுதியிலும் நம்ம சமையல்
                    </span>
                  </div>

                  <h3 className="font-heading text-xl sm:text-2xl font-semibold text-[#0B261A]">
                    Cloud Kitchen Franchise &amp; Location Delivery
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/partner-with-us"
                    className="group pl-5 pr-2 py-1.5 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-bold inline-flex items-center gap-2.5 transition-colors"
                  >
                    <span>Apply for Franchise / Partner</span>
                    <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                  <Link
                    href="/partner-with-us?tab=track"
                    className="px-5 py-2.5 rounded-full bg-white hover:bg-[#F5EFE2] border border-[#DDD1B8] text-[#0B261A] text-xs font-bold transition-colors"
                  >
                    Track Application
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* BAND 8 – DOUBLE-BEZEL CLOSING INVITATION                          */}
        {/* ================================================================= */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16">
          <div className="bento-bezel">
            <div className="bento-core px-6 py-10 sm:py-14 text-center space-y-5 bg-gradient-to-br from-[#FBF7EE] via-[#FFFEFA] to-[#EFF7F1]">
              <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-white border border-[#DFD4BE] text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C5B12]">
                நம்ம கோவை • Stuvvy.in
              </span>
              <h2 className="heading-hero font-heading text-[#0B261A]">
                Good Home Food, Every Single Day.
              </h2>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  href="/menu"
                  className="group min-h-[48px] pl-5 pr-2 py-1.5 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-3 cursor-pointer transition-all"
                >
                  <span>Explore Daily Menu</span>
                  <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={onOpenCustomerLogin}
                  className="min-h-[48px] px-6 py-3 rounded-full bg-[#F7D774] hover:bg-[#F2CA52] border border-[#DFB642] text-[#1A3B2A] text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                >
                  Get Started
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* GLOBAL CONSISTENT FOOTER */}
      <SiteFooter />
    </div>
  );
};
