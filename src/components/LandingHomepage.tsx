'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Utensils, Sparkles, MapPin, CheckCircle2,
  ArrowRight, Heart, Landmark, X, ShieldCheck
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
        {/* BAND 1 – EDITORIAL ASYMMETRIC HERO                                */}
        {/* ================================================================= */}
        <section id="hero" className="relative overflow-hidden bg-[#FBF7EE] border-b border-[#E2D8C4]">
          <DailyThirukkuralBanner />
          <FestivalCelebrationModal />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-22">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center text-left">
              {/* Left Typographic Composition */}
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-[#7A1F28]">
                  <MapPin className="w-3.5 h-3.5 text-[#7A1F28] shrink-0" />
                  <span>Coimbatore, Tamil Nadu</span>
                  <span className="text-[#C7BBA2]">•</span>
                  <span className="text-[#525B55]">நம்ம வீட்டுச் சமையல்</span>
                </div>

                <h1 className="heading-hero font-heading text-[#0B261A]">
                  Healthy Eating.<br className="hidden sm:inline" /> The Taste of Home.
                </h1>

                <p className="font-heading italic text-base sm:text-lg text-[#7A1F28]">
                  “Sit back and relax, let Stuvvy serve you.”
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/menu"
                    className="min-h-[48px] px-6 py-3 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-all shadow-xs active:scale-[0.99]"
                  >
                    <Utensils className="w-4 h-4 shrink-0" />
                    <span>Explore Daily Menu</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </Link>

                  <Link
                    href="/plans"
                    className="min-h-[48px] px-6 py-3 rounded-full bg-[#F5EFE2] hover:bg-[#EBE2CE] text-[#0B261A] border border-[#D8CCB4] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99]"
                  >
                    <Sparkles className="w-4 h-4 text-[#9E6810] shrink-0" />
                    <span>View Meal Plans</span>
                  </Link>
                </div>

                <div className="pt-4 border-t border-[#E4D9C5] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#4D5A52]">
                  <span>Mon–Sat: Breakfast, Lunch &amp; Dinner</span>
                  <span className="text-[#C7BBA2]">•</span>
                  <span>Sun: Lunch Only</span>
                  <span className="text-[#C7BBA2]">•</span>
                  <span>Plans from ₹1,399/mo</span>
                </div>
              </div>

              {/* Right Editorial Asymmetric Arch & Circular Plate Composition */}
              <div className="lg:col-span-6 relative">
                <div className="relative lg:pl-8 pb-6 sm:pb-10">
                  <div className="relative rounded-t-[180px] rounded-b-[36px] overflow-hidden border border-[#D8CCB4] bg-[#F2E9D5] shadow-[0_24px_54px_-22px_rgba(11,38,26,0.24)] aspect-[4/3.6] sm:aspect-[4/3.5]">
                    <img
                      src="/dishes/south_thali.jpg"
                      alt="Authentic South Indian home-style meal thali"
                      fetchPriority="high"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Overlapping Circular Plated Dish Medallions */}
                  <div className="hidden sm:flex items-center gap-4 -mt-16 ml-auto mr-2 relative z-10 justify-end">
                    <div className="w-32 h-32 lg:w-36 lg:h-36 rounded-full overflow-hidden border-4 border-[#FBF7EE] ring-1 ring-[#D49B35]/55 bg-[#F2E9D5] shadow-xl">
                      <img
                        src="/dishes/steamed_idli.jpg"
                        alt="Steamed home-style South Indian idli breakfast"
                        fetchPriority="high"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="w-28 h-28 lg:w-32 lg:h-32 -mt-6 rounded-full overflow-hidden border-4 border-[#FBF7EE] ring-1 ring-[#D49B35]/55 bg-[#F2E9D5] shadow-xl">
                      <img
                        src="/dishes/ven_pongal.jpg"
                        alt="Freshly prepared traditional pongal"
                        fetchPriority="high"
                        className="w-full h-full object-cover"
                      />
                    </div>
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
        {/* BAND 2 – INTERACTIVE KITCHEN TABLE (SPECIALS + HERITAGE)          */}
        {/* ================================================================= */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-14 text-left">
          {/* Interactive Daily Kitchen Specials */}
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2D8C4] pb-5">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#7A1F28]">
                  Daily Kitchen
                </span>
                <h2 className="heading-section font-heading text-[#0B261A]">
                  Our Daily Kitchen Specials
                </h2>
              </div>
              <Link
                href="/menu"
                className="text-xs font-bold text-[#0B261A] hover:text-[#7A1F28] inline-flex items-center gap-1.5 cursor-pointer shrink-0 underline-offset-4 hover:underline"
              >
                <span>Weekly Menu Schedule</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
              {/* Left Index Selector */}
              <div className="lg:col-span-5 divide-y divide-[#E4D9C5] border-y border-[#E4D9C5]">
                {FOOD_CATEGORIES.map((cat, idx) => {
                  const isActive = idx === featuredCatIndex;
                  return (
                    <div
                      key={cat.id}
                      onMouseEnter={() => setFeaturedCatIndex(idx)}
                      className={`py-4 sm:py-5 transition-colors flex items-center justify-between gap-4 ${
                        isActive ? 'bg-[#F5EFE2]/70 px-3 -mx-3 rounded-xl border-transparent' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setFeaturedCatIndex(idx);
                          setActiveCategoryId(cat.id);
                        }}
                        className="flex-1 text-left flex items-baseline gap-3.5 cursor-pointer group"
                      >
                        <span className="font-mono text-xs font-bold text-[#8C5B12] tabular-nums shrink-0">
                          0{idx + 1}
                        </span>
                        <div className="space-y-0.5 min-w-0">
                          <h3 className={`font-heading text-lg sm:text-xl font-semibold transition-colors ${
                            isActive ? 'text-[#144D2E]' : 'text-[#0B261A] group-hover:text-[#7A1F28]'
                          }`}>
                            {cat.title}
                          </h3>
                          <span className="block text-[11px] font-medium text-[#6B7065]">
                            {cat.varieties.length} varieties cooked fresh
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveCategoryId(cat.id)}
                        aria-label={`Open ${cat.title} varieties`}
                        className="w-9 h-9 rounded-full border border-[#D8CCB4] bg-white hover:bg-[#DCF2E3] hover:border-[#82CAA0] text-[#0B261A] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Right Featured Curved Leaf/Arch Photo Stage */}
              <div className="lg:col-span-7 space-y-5 lg:sticky lg:top-24">
                <button
                  type="button"
                  onClick={() => setActiveCategoryId(featuredCategory.id)}
                  className="w-full group block text-left cursor-pointer focus:outline-none"
                >
                  <div className="relative rounded-[140px] rounded-tr-[32px] rounded-bl-[32px] overflow-hidden border border-[#D8CCB4] bg-[#F2E9D5] aspect-[16/10] sm:aspect-[16/9.5] shadow-[0_18px_42px_-22px_rgba(11,38,26,0.2)]">
                    <img
                      src={featuredCategory.image}
                      alt={featuredCategory.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  </div>
                </button>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {featuredCategory.varieties.slice(0, 3).map((v) => (
                      <span
                        key={v.name}
                        className="px-3 py-1 rounded-full bg-[#F5EFE2] border border-[#E2D8C4] text-[11px] font-semibold text-[#1A3B2A]"
                      >
                        {v.name}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveCategoryId(featuredCategory.id)}
                    className="text-xs font-bold text-[#144D2E] hover:text-[#7A1F28] inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>Explore {featuredCategory.varieties.length} Varieties</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* South Indian Regional Culinary Heritage Mosaic (Clean Photographic Tiles, Zero Box-Clutter) */}
          <div className="pt-8 border-t border-[#E2D8C4] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#8C5B12]">
                  <Landmark className="w-3.5 h-3.5" />
                  <span>தென்னிந்தியப் பாரம்பரியம் • South Indian Heritage</span>
                </span>
                <h2 className="heading-section font-heading text-[#0B261A]">
                  Regional Home Kitchens
                </h2>
              </div>
              <Link
                href="/about-us"
                className="text-xs font-bold text-[#0B261A] hover:text-[#7A1F28] inline-flex items-center gap-1.5 shrink-0 underline-offset-4 hover:underline"
              >
                <span>Our Food Culture</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5 sm:gap-6">
              {TAMIL_NADU_HERITAGE.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveCategoryId(item.categoryId)}
                  className="group text-center cursor-pointer space-y-3 focus:outline-none"
                >
                  <div className="aspect-square w-full max-w-[175px] mx-auto rounded-full p-1 bg-white border border-[#D8CCB4] group-hover:border-[#D49B35] shadow-xs transition-colors">
                    <div className="w-full h-full rounded-full overflow-hidden bg-[#F2E9D5]">
                      <img
                        src={item.image}
                        alt={`${item.place}: ${item.dishTitle}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                  </div>
                  <div className="space-y-0.5 px-1">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8C5B12]">
                      {item.place}
                    </span>
                    <h3 className="font-heading text-sm font-semibold text-[#0B261A] group-hover:text-[#144D2E] leading-snug transition-colors">
                      {item.dishTitle}
                    </h3>
                  </div>
                </button>
              ))}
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

                  {/* Modal Body: Hairline Editorial List Instead of Nested Boxes */}
                  <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 divide-y divide-[#EDE4D2]">
                      {activeCategory.varieties.map((v) => (
                        <div key={v.name} className="py-3 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs sm:text-sm font-bold text-[#0B261A]">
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
                              <div className="space-y-0.5 min-w-0">
                                <div className="text-xs font-bold text-[#0B261A] leading-snug">
                                  {combo.name}
                                </div>
                                <div className="text-[10px] font-semibold text-[#525B55] uppercase">
                                  {combo.mealTimes.join(', ')} • {combo.days.join(', ')}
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
            );
          })()}
        </section>

        {/* ================================================================= */}
        {/* BAND 3 – HOW STUVVY WORKS (OPEN NUMBERED EDITORIAL BAND)          */}
        {/* ================================================================= */}
        <section id="how-it-works" className="bg-[#EFF7F1] border-y border-[#CFE2D5] py-14 sm:py-18 text-left">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#CFE2D5] pb-5">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#144D2E]">
                  How It Works
                </span>
                <h2 className="heading-section font-heading text-[#0B261A]">
                  Three Simple Steps
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#C8DFD0]">
              {[
                {
                  step: '01',
                  title: 'Check This Week’s Menu',
                  detail: 'Mon–Sat Breakfast, Lunch & Dinner • Sun Lunch',
                  href: '/menu',
                  cta: 'View Live Menu',
                },
                {
                  step: '02',
                  title: 'Pick Your Meal Plan',
                  detail: 'Pause anytime before 6 AM when travelling',
                  href: '/plans',
                  cta: 'Compare Plans',
                },
                {
                  step: '03',
                  title: 'Doorstep Delivery',
                  detail: 'Live GPS delivery straight from Coimbatore',
                  href: '/delivery-areas',
                  cta: 'Check Coimbatore Zones',
                },
              ].map((s, idx) => (
                <Link
                  key={s.step}
                  href={s.href}
                  className={`group py-6 md:py-2 ${idx === 0 ? 'md:pr-8' : idx === 1 ? 'md:px-8' : 'md:pl-8'} flex flex-col justify-between gap-5`}
                >
                  <div className="space-y-3">
                    <span className="font-heading text-3xl sm:text-4xl font-light text-[#8C5B12] tabular-nums block">
                      {s.step}
                    </span>
                    <h3 className="font-heading text-xl font-semibold text-[#0B261A] group-hover:text-[#144D2E] transition-colors">
                      {s.title}
                    </h3>
                    <p className="text-xs font-medium text-[#456352]">
                      {s.detail}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#144D2E] group-hover:text-[#7A1F28] transition-colors">
                    <span>{s.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* BAND 4 – MEAL PLANS STAGE                                         */}
        {/* ================================================================= */}
        <section id="meal-plans" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 space-y-8 text-left">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2D8C4] pb-5">
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#7A1F28]">
                Meal Subscriptions
              </span>
              <h2 className="heading-section font-heading text-[#0B261A]">
                Daily, Weekly &amp; Monthly Plans
              </h2>
            </div>
            <Link
              href="/plans"
              className="text-xs font-bold text-[#0B261A] hover:text-[#7A1F28] cursor-pointer shrink-0 inline-flex items-center gap-1.5 underline-offset-4 hover:underline"
            >
              <span>Compare All Plans</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <MealPlansSlideStage plans={SUBSCRIPTION_PLANS} onSelectPlan={onSelectPlan} />
        </section>

        {/* ================================================================= */}
        {/* BAND 5 – KITCHEN LEDGER & HOME PHILOSOPHY (UNBOXED HAIRLINE LIST) */}
        {/* ================================================================= */}
        <section id="affordable-and-healthy" className="bg-[#FFFEFA] border-y border-[#E2D8C4] py-14 sm:py-18 text-left">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#7A1F28]">
                  Kitchen Standard
                </span>
                <h2 className="heading-section font-heading text-[#0B261A]">
                  Cooked Like Home. Priced for Everyday.
                </h2>
              </div>

              <div className="pt-4 border-t border-[#E4D9C5] space-y-2.5 text-xs font-medium text-[#456352]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#144D2E] shrink-0" />
                  <span>FSSAI Reg. No: {STUVVY_CORPORATE.fssai.registrationNumber}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#144D2E] shrink-0" />
                  <span>12-Star Loyalty toward 4th-Month Free Meal Pass</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#E4D9C5] border-y border-[#E4D9C5]">
              {[
                {
                  tag: 'Economics',
                  title: 'No Restaurant Overheads or App Markups',
                  note: 'Direct Coimbatore kitchen pricing starts from ₹1,399/month.',
                },
                {
                  tag: 'Zero Waste',
                  title: 'Freshly Cooked for Confirmed Orders Only',
                  note: 'No leftover gravies, no baking soda, no artificial colours.',
                },
                {
                  tag: 'Grains',
                  title: 'Native Ponni, Karuppu Kavuni & Millets',
                  note: 'Sourced from local mills in planned batches with light seasoning.',
                },
                {
                  tag: 'Tiffins',
                  title: 'Optional Zero-Plastic Steel Hot-Pack Boxes',
                  note: 'Pause meals anytime before 6 AM with automatic plan extension.',
                },
              ].map((row) => (
                <div key={row.title} className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-baseline">
                  <span className="sm:col-span-3 text-[11px] font-bold uppercase tracking-wider text-[#8C5B12]">
                    {row.tag}
                  </span>
                  <div className="sm:col-span-9 space-y-1">
                    <h3 className="font-heading text-base sm:text-lg font-semibold text-[#0B261A]">
                      {row.title}
                    </h3>
                    <p className="text-xs text-[#525B55] leading-relaxed">
                      {row.note}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* BAND 6 – COIMBATORE PRESENCE & FOUNDER STORY SPLIT                */}
        {/* ================================================================= */}
        <section className="bg-[#F5EFE2]/80 border-b border-[#E2D8C4] py-14 sm:py-16 text-left">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            {/* Delivery Areas */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#144D2E]">
                    Coimbatore Zones
                  </span>
                  <h2 className="heading-section font-heading text-[#0B261A]">
                    Serving Across Coimbatore
                  </h2>
                </div>
                <Link
                  href="/delivery-areas"
                  className="text-xs font-bold text-[#0B261A] hover:text-[#7A1F28] inline-flex items-center gap-1 underline-offset-4 hover:underline"
                >
                  <span>Timings</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="flex flex-wrap gap-2">
                {STUVVY_CORPORATE.serviceAreas.map((area) => (
                  <Link
                    key={area}
                    href="/delivery-areas"
                    className="px-3.5 py-2 rounded-full bg-white/90 hover:bg-[#DCF2E3] hover:text-[#144D2E] border border-[#DDD1B8] hover:border-[#82CAA0] text-xs font-semibold text-[#1A3B2A] transition-colors inline-flex items-center gap-1.5"
                  >
                    <MapPin className="w-3 h-3 text-[#8C3B2B] shrink-0" />
                    <span>{area}</span>
                  </Link>
                ))}
              </div>
            </div>

            {/* Our Story */}
            <div className="lg:col-span-5 lg:border-l lg:border-[#DFD4BE] lg:pl-10 space-y-4">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#7A1F28] inline-flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5" />
                  <span>எங்கள் கதை • Since {STUVVY_CORPORATE.foundedDate}</span>
                </span>
                <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-[#0B261A] leading-tight">
                  Two Friends. One Coimbatore Kitchen.
                </h2>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/about-us"
                  className="px-4 py-2 rounded-full bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>About Stuvvy</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/our-team"
                  className="px-4 py-2 rounded-full bg-white hover:bg-[#FAF8F2] border border-[#DDD1B8] text-[#0B261A] text-xs font-bold transition-colors"
                >
                  Meet Founders
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* BAND 7 – VERIFIED REVIEWS & PARTNERSHIPS / FRANCHISE              */}
        {/* ================================================================= */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 space-y-12 text-left">
          {reviews.length > 0 && (
            <CustomerReviewsCarousel
              reviews={reviews}
              eyebrow="மக்கள் நம்பிக்கை • Customer Trust"
              title="Verified Stuvvy Subscribers"
            />
          )}

          {/* Unboxed Two-Column Hairline Rail for Swiggy & Expansion */}
          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#E2D8C4] border-y border-[#E2D8C4]">
            {/* Left: Swiggy Official Partner */}
            <div className="py-8 lg:pr-10 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#7A1F28]">
                  Official Delivery Partner
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FFF6EE] border border-[#FC8019]/40 text-[#C2410C] text-[10px] font-bold uppercase">
                  Live From 01 Jan 2027
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <div className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-[#FFF6EE] border border-[#FC8019]/30 shrink-0">
                  <SwiggyLogo />
                </div>
                <div>
                  <h2 className="font-heading text-xl sm:text-2xl font-semibold text-[#0B261A]">
                    Partnered with Swiggy
                  </h2>
                  <p className="text-[11px] font-semibold text-[#8C5B12]">
                    கோவையின் வீட்டுச் சுவை இனி ஸ்விக்கியிலும்
                  </p>
                </div>
              </div>

              <div className="pt-1">
                <Link
                  href="/plans"
                  className="text-xs font-bold text-[#144D2E] hover:text-[#7A1F28] inline-flex items-center gap-1.5 underline-offset-4 hover:underline"
                >
                  <span>Subscriptions Active Now on Stuvvy.in</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Right: Cloud Kitchen Franchise & Delivery Partner */}
            <div className="py-8 lg:pl-10 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#144D2E]">
                  Expand with Stuvvy
                </span>
                <span className="text-[11px] font-semibold text-[#8C5B12]">
                  • உங்கள் பகுதியிலும் நம்ம சமையல்
                </span>
              </div>

              <h3 className="font-heading text-xl sm:text-2xl font-semibold text-[#0B261A]">
                Cloud Kitchen Franchise &amp; Location Delivery
              </h3>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/partner-with-us"
                  className="px-5 py-2.5 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Apply for Franchise / Partner</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/partner-with-us?tab=track"
                  className="px-5 py-2.5 rounded-full bg-[#F5EFE2] hover:bg-[#EBE2CE] border border-[#DDD1B8] text-[#0B261A] text-xs font-bold transition-colors"
                >
                  Track Application
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* BAND 8 – QUIET CLOSING INVITATION                                 */}
        {/* ================================================================= */}
        <section className="bg-[#FAF8F2] border-t border-[#E2D8C4] py-14 sm:py-16">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-5">
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#8C5B12]">
              நம்ம கோவை • Stuvvy.in
            </span>
            <h2 className="heading-hero font-heading text-[#0B261A]">
              Good Home Food, Every Single Day.
            </h2>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/menu"
                className="min-h-[48px] px-6 py-3 rounded-full bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs sm:text-sm font-bold inline-flex items-center cursor-pointer transition-colors"
              >
                Explore Daily Menu
              </Link>
              <button
                type="button"
                onClick={onOpenCustomerLogin}
                className="min-h-[48px] px-6 py-3 rounded-full bg-[#F5EFE2] hover:bg-[#EBE2CE] border border-[#D8CCB4] text-[#0B261A] text-xs sm:text-sm font-bold cursor-pointer transition-colors"
              >
                Get Started
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* GLOBAL CONSISTENT FOOTER */}
      <SiteFooter />
    </div>
  );
};
