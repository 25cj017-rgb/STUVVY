'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Utensils, Sparkles, MapPin, CheckCircle2,
  ArrowLeft, ArrowRight, Truck, Heart, Quote,
  Compass, Calendar, Landmark, X, ShieldCheck
} from 'lucide-react';
import { SUBSCRIPTION_PLANS, PlanOption } from './PricingSection';
import { MOCK_MENU_ITEMS } from '../data/mockData';
import { STUVVY_CORPORATE } from '../config/corporateConfig';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import { DailyThirukkuralBanner } from './DailyThirukkuralBanner';
import { FestivalCelebrationModal } from './FestivalCelebrationModal';
import { SwiggyLogo } from './SwiggyLogo';
import { ProteinBowlCalculator } from './ProteinBowlCalculator';

interface ReviewItem {
  name: string;
  review: string;
  rating?: number;
  plan?: string;
}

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
    accentBg: 'from-[#0B261A] via-[#1E4735] to-[#275440]',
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
    accentBg: 'from-[#6B3122] via-[#7A1F28] to-[#9E4F38]',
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
    accentBg: 'from-[#233D2E] via-[#2C4B38] to-[#0B261A]',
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
    accentBg: 'from-[#5A4218] via-[#7A5B23] to-[#4A3512]',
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
    accentBg: 'from-[#252820] via-[#34392D] to-[#0B261A]',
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
    accentBg: 'from-[#0B261A] via-[#2C4B38] to-[#5A4218]',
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

/* Architectural Tamil Nadu Temple Gopuram & Kongu Hills Horizon Silhouette Backdrop */
const TamilNaduHorizonBackdrop: React.FC<{ variant?: 'light' | 'dark' }> = ({ variant = 'light' }) => {
  const strokeColor = variant === 'dark' ? '#D49B35' : '#0B261A';
  const accentOpacity = variant === 'dark' ? 0.14 : 0.065;
  return (
    <svg
      viewBox="0 0 1440 280"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full h-44 sm:h-60 z-0"
    >
      {/* Rolling Marudhamalai & Western Ghats hills */}
      <path
        d="M0 245 Q210 175 430 220 T880 205 T1440 225 L1440 280 L0 280 Z"
        fill={strokeColor}
        fillOpacity={accentOpacity}
      />
      {/* Thanjavur Chola Vimanam + Madurai Stepped Gopuram silhouettes */}
      <g stroke={strokeColor} strokeOpacity={accentOpacity * 2.1} strokeWidth="1.6" fill="none">
        {/* Left Brihadeeswarar stepped pyramid silhouette */}
        <path d="M110 265 V238 H230 V265 M122 238 L130 212 H210 L218 238 M136 212 L144 186 H196 L204 212 M150 186 L158 162 H182 L190 186 M162 162 L170 142 L178 162" />
        {/* Right Madurai Temple Gateway Towers & Mandapam pillars */}
        <path d="M1160 265 V236 H1330 V265 M1174 236 L1182 208 H1318 L1326 236 M1190 208 L1198 182 H1302 L1310 208 M1206 182 L1214 156 H1286 L1294 182 M1220 156 L1250 132 L1280 156" />
        {/* Traditional Mandapam colonnade arches */}
        <path d="M520 265 V232 Q540 216 560 232 V265 M575 265 V232 Q595 216 615 232 V265 M630 265 V232 Q650 216 670 232 V265" />
      </g>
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
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [activePlanIdx, setActivePlanIdx] = useState<number>(0);
  const [slideMealTier, setSlideMealTier] = useState<1 | 2 | 3>(1);
  const [showProteinCalcOnSlide, setShowProteinCalcOnSlide] = useState<boolean>(false);

  const activeCategory = activeCategoryId
    ? FOOD_CATEGORIES.find((c) => c.id === activeCategoryId) || null
    : null;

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
          setReviews(data.testimonials.slice(0, 6));
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-dvh flex flex-col bg-[#FBF7EE] text-[#1A1F1C] pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0">
      <SiteHeader activePath="/" />

      <main className="flex-1">
        {/* ================================================================= */}
        {/* SECTION 1 – HERO                                                  */}
        {/* ================================================================= */}
        <section id="hero" className="relative overflow-hidden bg-tn-kolam-pattern border-b border-[#E4D9C5]">
          <TamilNaduHorizonBackdrop variant="light" />
          <DailyThirukkuralBanner />
          <FestivalCelebrationModal />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-center text-left">
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-[#7A1F28] tracking-wide">
                <MapPin className="w-4 h-4 text-[#7A1F28]" />
                <span>Coimbatore, Tamil Nadu</span>
              </div>

              <h1 className="heading-hero font-heading text-[#0B261A]">
                Healthy Eating. The Taste of Home.
              </h1>

              <p className="text-sm sm:text-base text-[#525B55] leading-relaxed max-w-xl font-medium">
                Wholesome, home-cooked South Indian meals crafted fresh daily in our Coimbatore kitchen — delivered right to your home or office.
              </p>

              <p className="text-xs sm:text-sm font-bold text-[#7A1F28] italic font-heading">
                “Sit back and relax, let Stuvvy serve you.”
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/menu"
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0B261A] hover:bg-[#133B29] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-sm transition-all"
                >
                  <Utensils className="w-4 h-4 text-[#D49B35]" />
                  <span>Explore Daily Menu</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  href="/plans"
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-white hover:bg-[#F2E9D5] text-[#0B261A] border border-[#D49B35] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all"
                >
                  <Sparkles className="w-4 h-4 text-[#D49B35]" />
                  <span>View Meal Plans</span>
                </Link>
              </div>
            </div>

            {/* Hero Visual Bento */}
            <div className="lg:col-span-6 grid grid-cols-12 gap-3 sm:gap-4">
              <div className="col-span-7 relative group rounded-2xl sm:rounded-3xl overflow-hidden border-2 border-[#D49B35]/55 bg-white shadow-lg aspect-[4/3.6] sm:aspect-[4/4.3]">
                <img
                  src="/dishes/south_thali.jpg"
                  alt="Authentic South Indian home-style meal thali"
                  fetchPriority="high"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="col-span-5 grid grid-rows-2 gap-3 sm:gap-4">
                <div className="relative group rounded-2xl overflow-hidden border-2 border-[#D49B35]/45 bg-white shadow-md">
                  <img
                    src="/dishes/steamed_idli.jpg"
                    alt="Steamed home-style South Indian idli breakfast"
                    fetchPriority="high"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="relative group rounded-2xl overflow-hidden border-2 border-[#D49B35]/45 bg-white shadow-md">
                  <img
                    src="/dishes/ven_pongal.jpg"
                    alt="Freshly prepared traditional pongal"
                    fetchPriority="high"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
              </div>
            </div>
          </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 2 – OUR PHILOSOPHY                                        */}
        {/* ================================================================= */}
        <section className="bg-[#F2E9D5]/85 bg-tn-kolam-pattern border-y border-[#E4D9C5] py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center text-left">
            <div className="lg:col-span-6 space-y-3">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#7A1F28]">
                Our Philosophy
              </span>
              <h2 className="heading-section font-heading text-[#0B261A]">
                Beyond Takeout. Everyday Warmth From Home.
              </h2>
              <p className="text-sm sm:text-base text-[#252820]/85 leading-relaxed">
                Commercial food is made for occasional indulgence. Stuvvy is crafted for everyday health — delivering the comforting aroma, light digestion, and honest nourishment of a family kitchen.
              </p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white border border-[#E4D9C5] rounded-2xl p-5 space-y-2">
                <h3 className="text-sm font-extrabold text-[#0B261A]">Homestyle Preparation</h3>
                <p className="text-xs text-[#252820] leading-relaxed font-medium">
                  Heirloom rice varieties, cold-pressed temperings, slow-simmered kolambu, and native millets cooked fresh without soda or commercial shortcuts.
                </p>
              </div>
              <div className="bg-white/80 border border-[#E4D9C5] rounded-2xl p-5 space-y-2">
                <h3 className="text-sm font-extrabold text-[#0B261A]">Built for Daily Wellness</h3>
                <p className="text-xs text-[#525B55] leading-relaxed font-medium">
                  Thoughtfully balanced Breakfast, Lunch, and Dinner routines trusted by working professionals, students, and families across Coimbatore.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 3 – EXPLORE OUR FOOD                                      */}
        {/* ================================================================= */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8 text-left">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#7A1F28]">
                Explore Our Food
              </span>
              <h2 className="heading-section font-heading text-[#0B261A]">
                Explore Our Kitchen Menu Categories
              </h2>
            </div>
            <Link
              href="/menu"
              className="text-xs font-extrabold text-[#0B261A] hover:text-[#7A1F28] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <span>View Weekly Menu Schedule</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FOOD_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategoryId(cat.id)}
                className="bg-white border border-[#E4D9C5] hover:border-[#D49B35] rounded-2xl overflow-hidden shadow-2xs hover:shadow-lg transition-all cursor-pointer group flex flex-col text-left"
              >
                <div className="h-40 w-full overflow-hidden bg-[#F2E9D5]">
                  <img
                    src={cat.image}
                    alt={cat.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between w-full">
                  <div className="space-y-1">
                    <h3 className="font-heading text-base font-extrabold text-[#0B261A] group-hover:text-[#7A1F28] transition-colors">
                      {cat.title}
                    </h3>
                    <p className="text-xs text-[#525B55] leading-relaxed">{cat.desc}</p>
                  </div>
                  <div className="pt-2 border-t border-[#F2E9D5] flex items-center justify-between text-[11px] font-extrabold text-[#0B261A]">
                    <span>View {cat.title.replace('Traditional ', '').replace('Seasonal ', '').replace('Fresh ', '')}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* IN-PAGE CATEGORY VARIETIES POPUP (SHOWS ONLY THE CLICKED CATEGORY VARIETIES) */}
          {activeCategory && (() => {
            const matchedCombos = MOCK_MENU_ITEMS.filter((item) => {
              const lower = item.name.toLowerCase();
              return activeCategory.matchTerms.some((term) => lower.includes(term));
            }).slice(0, 8);

            return (
              <div
                className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
                role="dialog"
                aria-modal="true"
                aria-label={`${activeCategory.title} varieties`}
                onClick={(e) => {
                  if (e.target === e.currentTarget) setActiveCategoryId(null);
                }}
              >
                <div className="bg-white border border-[#D49B35]/70 rounded-3xl max-w-3xl w-full shadow-2xl overflow-hidden text-left max-h-[90vh] flex flex-col">
                  {/* Modal Header */}
                  <div className="bg-[#0B261A] text-white px-5 sm:px-6 py-4 flex items-start justify-between gap-3 shrink-0">
                    <div className="space-y-1 min-w-0">
                      <span className="text-[10px] font-black uppercase tracking-widest text-[#F5C451]">
                        Stuvvy Category Showcase • {activeCategory.varieties.length} Varieties
                      </span>
                      <h3 className="text-lg sm:text-xl font-extrabold font-heading text-white leading-snug">
                        {activeCategory.title}
                      </h3>
                      <p className="text-xs text-[#DCEEE1] leading-relaxed">
                        {activeCategory.desc}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveCategoryId(null)}
                      aria-label="Close category varieties"
                      className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Category Switcher Tabs */}
                  <div className="px-4 sm:px-6 py-2.5 bg-[#FBF7EE] border-b border-[#E4D9C5] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                    {FOOD_CATEGORIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setActiveCategoryId(c.id)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                          c.id === activeCategory.id
                            ? 'bg-[#0B261A] text-white'
                            : 'bg-white text-[#525B55] border border-[#E4D9C5] hover:text-[#0B261A]'
                        }`}
                      >
                        {c.title}
                      </button>
                    ))}
                  </div>

                  {/* Modal Body: Only Varieties of Selected Category */}
                  <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeCategory.varieties.map((v) => (
                        <div
                          key={v.name}
                          className="p-3.5 rounded-2xl bg-[#FBF7EE] border border-[#E4D9C5] space-y-1"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs sm:text-sm font-extrabold text-[#0B261A]">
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
                      <div className="space-y-2.5 pt-2 border-t border-[#F2E9D5]">
                        <div className="text-[11px] font-black uppercase tracking-wider text-[#7A1F28]">
                          Served In These Daily Stuvvy Meal Boxes
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {matchedCombos.map((combo) => (
                            <div
                              key={combo.id}
                              className="p-3 rounded-xl bg-white border border-[#E4D9C5] flex items-start justify-between gap-2"
                            >
                              <div className="space-y-0.5 min-w-0">
                                <div className="text-xs font-bold text-[#0B261A] leading-snug">
                                  {combo.name}
                                </div>
                                <div className="text-[10px] font-semibold text-[#525B55] uppercase">
                                  {combo.mealTimes.join(', ')} • {combo.days.join(', ')}
                                </div>
                              </div>
                              <span className="font-mono text-xs font-black text-[#0F4F2B] shrink-0">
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
                      className="px-4 py-2 rounded-xl bg-white border border-[#D4CEBF] text-xs font-bold text-[#525B55] hover:text-[#0B261A] cursor-pointer"
                    >
                      Close &amp; Stay on Home
                    </button>
                    <Link
                      href="/plans"
                      onClick={() => setActiveCategoryId(null)}
                      className="px-4 py-2 rounded-xl bg-[#0B261A] hover:bg-[#133B29] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <span>View Meal Subscription Plans</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })()}
        </section>

        {/* ================================================================= */}
        {/* SECTION 3B – ALL-SOUTH-INDIAN TRADITIONAL CULINARY HERITAGE       */}
        {/* ================================================================= */}
        <section className="bg-tn-athangudi-tile text-white py-14 sm:py-18 relative overflow-hidden">
          <div className="bg-si-kanjeevaram-border w-full absolute top-0 inset-x-0" />
          <TamilNaduHorizonBackdrop variant="dark" />
          <div className="bg-tn-temple-frieze w-full absolute bottom-0 inset-x-0" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 text-left relative z-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/15 pb-6">
              <div className="space-y-2 max-w-2xl">
                <span className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-[#D49B35]">
                  <Landmark className="w-4 h-4" />
                  <span>தென்னிந்தியப் பாரம்பரியம் • South Indian Culinary Heritage</span>
                </span>
                <h2 className="heading-section font-heading text-white">
                  Inspired by Sacred South Indian Homes &amp; Heritage Kitchens
                </h2>
                <p className="text-xs sm:text-sm text-[#F2E9D5]/85 leading-relaxed">
                  Prepared fresh in our Coimbatore kitchen — every Stuvvy meal honours timeless South Indian culinary culture from Kongu hills, Kaveri delta, Madurai, and Chettinad to serene coastal banana-leaf kitchens.
                </p>
              </div>
              <Link
                href="/about-us"
                className="px-4 py-2.5 rounded-xl bg-[#D49B35] hover:bg-[#E2AA42] text-[#0B261A] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 self-start lg:self-end transition-colors"
              >
                <span>Read Our Food Culture</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {TAMIL_NADU_HERITAGE.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveCategoryId(item.categoryId)}
                  className={`rounded-2xl border border-[#D49B35]/45 bg-gradient-to-br ${item.accentBg} overflow-hidden shadow-lg hover:border-[#D49B35] hover:-translate-y-0.5 transition-all group flex flex-col justify-between text-left cursor-pointer`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 h-full w-full">
                    <div className="sm:col-span-5 min-h-[168px] relative overflow-hidden bg-black/20">
                      <img
                        src={item.image}
                        alt={`${item.place} — ${item.dishTitle}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>

                    <div className="sm:col-span-7 p-5 flex flex-col justify-between space-y-3">
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider text-[#FDE68A]">
                            {item.place}
                          </span>
                          <HeritageMotifSvg motif={item.motif} />
                        </div>
                        <h3 className="font-heading text-lg sm:text-xl text-white leading-snug">
                          {item.dishTitle}
                        </h3>
                        <p className="text-xs text-[#F2E9D5]/85 leading-relaxed">
                          {item.subtitle}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-white/15 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D49B35] group-hover:text-white transition-colors">
                        <span>{item.cta}</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 4 – HOW STUVVY WORKS                                      */}
        {/* ================================================================= */}
        <section id="how-it-works" className="bg-white border-y border-[#E4D9C5] py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 text-left">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#7A1F28]">
                How Stuvvy Works
              </span>
              <h2 className="heading-section font-heading text-[#0B261A]">
                Three Simple Steps to Home-Style Meals
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  step: '01',
                  title: 'Browse the Rotating Menu',
                  desc: 'Preview our Monday–Saturday Breakfast, Lunch & Dinner schedule alongside Sunday Lunch feasts.',
                  href: '/menu',
                  cta: 'View Live Menu',
                  icon: Utensils,
                },
                {
                  step: '02',
                  title: 'Choose Your Subscription',
                  desc: 'Pick a Daily, Weekly, Monthly, or Protein Bowl plan with flexible single-meal pause controls.',
                  href: '/plans',
                  cta: 'Compare Plans',
                  icon: Calendar,
                },
                {
                  step: '03',
                  title: 'Track Doorstep Delivery',
                  desc: 'Follow your assigned executive live via GPS from our Coimbatore kitchen straight to your door.',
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
                    className="bg-[#F2E9D5] hover:bg-white border border-[#E4D9C5] hover:border-[#D49B35] rounded-2xl p-6 space-y-3 transition-all shadow-2xs hover:shadow-md flex flex-col justify-between group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-black text-[#D49B35] bg-[#0B261A] px-2.5 py-1 rounded-lg">
                          STEP {s.step}
                        </span>
                        <Icon className="w-5 h-5 text-[#0B261A] group-hover:scale-110 transition-transform" />
                      </div>
                      <h3 className="font-heading text-xl font-extrabold text-[#0B261A]">{s.title}</h3>
                      <p className="text-xs sm:text-sm text-[#525B55] leading-relaxed">{s.desc}</p>
                    </div>
                    <div className="pt-2 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0B261A] group-hover:text-[#7A1F28]">
                      <span>{s.cta}</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 5 – MEAL PLANS (DYNAMIC BACKEND CONFIG, ZERO HARDCODING)   */}
        {/* ================================================================= */}
        <section id="meal-plans" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8 text-left">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#7A1F28]">
                Subscription Plans
              </span>
              <h2 className="heading-section font-heading text-[#0B261A]">
                Flexible Daily, Weekly &amp; Monthly Meal Plans
              </h2>
              <p className="text-xs sm:text-sm text-[#777B70] max-w-2xl">
                Monday to Saturday covers Breakfast, Lunch &amp; Dinner schedules. Sundays feature Lunch Only service. Consecutive paid Monthly subscriptions earn 12-Star loyalty progress toward a 4th-month Free Meal Pass.
              </p>
            </div>
            <Link
              href="/plans"
              className="px-4 py-2.5 rounded-xl bg-[#F2E9D5] hover:bg-[#e5dcc6] text-[#0B261A] text-xs font-extrabold cursor-pointer shrink-0 inline-flex items-center gap-1.5"
            >
              <span>Compare Full Plans</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {(() => {
            const totalSlides = SUBSCRIPTION_PLANS.length;
            const currentPlan = SUBSCRIPTION_PLANS[activePlanIdx] || SUBSCRIPTION_PLANS[0];
            const prevIdx = (activePlanIdx - 1 + totalSlides) % totalSlides;
            const nextIdx = (activePlanIdx + 1) % totalSlides;
            const nextPlan = SUBSCRIPTION_PLANS[nextIdx];

            const formatPlanPrice = (plan: PlanOption) => {
              if (plan.id === 'monthly') {
                return slideMealTier === 1 ? '1,399' : slideMealTier === 2 ? '1,899' : '2,499';
              }
              if (plan.id === '3plus1') {
                return slideMealTier === 1 ? '4,197' : slideMealTier === 2 ? '5,697' : '7,999';
              }
              return plan.price.toLocaleString('en-IN');
            };

            const formatPlanPeriod = (plan: PlanOption) => {
              if (plan.id === 'monthly') {
                return slideMealTier === 1 ? '/ month (1 meal)' : slideMealTier === 2 ? '/ month (any 2 meals)' : '/ month (all 3 meals)';
              }
              if (plan.id === '3plus1') {
                return slideMealTier === 1 ? '/ 4 mos (1 meal)' : slideMealTier === 2 ? '/ 4 mos (any 2 meals)' : '/ 4 mos (all 3 meals)';
              }
              return plan.period;
            };

            const formatDuration = (days: number) => (days === 1 ? '1 Day' : `${days} Days`);
            const isHeroDark = currentPlan.id === '3plus1';

            return (
              <div className="space-y-5">
                {/* Trendy Slide Stepper & Arrow Controls */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                    {SUBSCRIPTION_PLANS.map((plan, idx) => {
                      const isActive = idx === activePlanIdx;
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setActivePlanIdx(idx)}
                          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer border ${
                            isActive
                              ? 'bg-[#0B261A] text-white border-[#0B261A] shadow-sm'
                              : 'bg-white text-[#575B51] border-[#E4D9C5] hover:border-[#D49B35] hover:text-[#0B261A]'
                          }`}
                        >
                          <span className={`text-[10px] font-black tabular-nums ${isActive ? 'text-[#F5C451]' : 'text-[#7A1F28]'}`}>
                            0{idx + 1}
                          </span>
                          <span>{plan.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                    <span className="text-[11px] font-black tracking-widest text-[#777B70] tabular-nums mr-1">
                      0{activePlanIdx + 1} / 0{totalSlides}
                    </span>
                    <button
                      type="button"
                      aria-label="Previous plan slide"
                      onClick={() => setActivePlanIdx(prevIdx)}
                      className="w-9 h-9 rounded-full bg-white border border-[#E4D9C5] hover:border-[#0B261A] text-[#0B261A] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next plan slide"
                      onClick={() => setActivePlanIdx(nextIdx)}
                      className="w-9 h-9 rounded-full bg-[#0B261A] hover:bg-[#133B29] text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Next-to-Next Slide Stage */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Active Spotlight Slide */}
                  <div
                    key={currentPlan.id}
                    className={`lg:col-span-8 rounded-3xl p-6 sm:p-8 border transition-all flex flex-col justify-between gap-6 ${
                      isHeroDark
                        ? 'bg-[#0B261A] text-white border-[#D49B35] shadow-md'
                        : 'bg-white text-[#252820] border-[#E4D9C5] shadow-sm'
                    }`}
                  >
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full ${
                              isHeroDark ? 'bg-[#D49B35] text-[#0B261A]' : 'bg-[#F2E9D5] text-[#0B261A]'
                            }`}
                          >
                            {formatDuration(currentPlan.defaultDays)}
                          </span>
                          {currentPlan.savingsBadge && (
                            <span
                              className={`text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full ${
                                isHeroDark
                                  ? 'bg-[#F5C451]/20 text-[#F5C451] border border-[#F5C451]/35'
                                  : 'bg-[#FFF5EC] text-[#7A1F28] border border-[#D49B35]/35'
                              }`}
                            >
                              {currentPlan.savingsBadge}
                            </span>
                          )}
                        </div>
                        <span className={`text-[11px] font-bold uppercase tracking-wider ${isHeroDark ? 'text-[#F2E9D5]/75' : 'text-[#777B70]'}`}>
                          {currentPlan.billingText}
                        </span>
                      </div>

                      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b pb-5 border-current/10">
                        <div className="space-y-1.5">
                          <h3 className={`font-heading text-2xl sm:text-3xl leading-tight ${isHeroDark ? 'text-white' : 'text-[#0B261A]'}`}>
                            {currentPlan.name}
                          </h3>
                          <p className={`text-sm leading-relaxed max-w-xl ${isHeroDark ? 'text-[#F2E9D5]/85' : 'text-[#575B51]'}`}>
                            {currentPlan.description}
                          </p>
                        </div>

                        <div className="shrink-0 md:text-right">
                          <div className="flex items-baseline md:justify-end gap-1.5">
                            <span className="text-3xl sm:text-4xl font-black font-heading tabular-nums">
                              ₹{formatPlanPrice(currentPlan)}
                            </span>
                          </div>
                          <span className={`text-xs font-semibold ${isHeroDark ? 'text-[#F5C451]' : 'text-[#777B70]'}`}>
                            {formatPlanPeriod(currentPlan)}
                          </span>
                        </div>
                      </div>

                      {(currentPlan.id === 'monthly' || currentPlan.id === '3plus1') && (
                        <div className="space-y-2">
                          <span className={`text-[11px] font-extrabold uppercase tracking-wider ${isHeroDark ? 'text-[#F5C451]' : 'text-[#7A1F28]'}`}>
                            Preview Meal Tier Price
                          </span>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { tier: 1 as const, label: '1 Meal / Day', price: currentPlan.id === 'monthly' ? '₹1,399' : '₹4,197' },
                              { tier: 2 as const, label: 'Any 2 Meals', price: currentPlan.id === 'monthly' ? '₹1,899' : '₹5,697' },
                              { tier: 3 as const, label: 'All 3 Meals', price: currentPlan.id === 'monthly' ? '₹2,499' : '₹7,999' },
                            ].map((opt) => {
                              const activeTier = slideMealTier === opt.tier;
                              return (
                                <button
                                  key={opt.tier}
                                  type="button"
                                  onClick={() => setSlideMealTier(opt.tier)}
                                  className={`px-3 py-2 rounded-xl text-left transition-all cursor-pointer border ${
                                    activeTier
                                      ? isHeroDark
                                        ? 'bg-[#F5C451] text-[#0B261A] border-[#F5C451]'
                                        : 'bg-[#0B261A] text-white border-[#0B261A]'
                                      : isHeroDark
                                        ? 'bg-white/10 text-white border-white/15 hover:bg-white/15'
                                        : 'bg-[#FBF7EE] text-[#0B261A] border-[#E4D9C5] hover:border-[#D49B35]'
                                  }`}
                                >
                                  <div className="text-[10px] font-bold uppercase opacity-80">{opt.label}</div>
                                  <div className="text-sm font-black tabular-nums">{opt.price}</div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {currentPlan.id === 'protein-bowl' && (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#7A1F28] bg-[#FFF5EC] px-3.5 py-2 rounded-xl border border-[#D49B35]/45">
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                              <span>1 Protein-Rich Meal/Day • Breakfast OR Dinner</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowProteinCalcOnSlide((v) => !v)}
                              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0B261A] bg-[#F2E9D5] hover:bg-[#D49B35]/30 px-3.5 py-2 rounded-xl border border-[#D49B35]/55 cursor-pointer transition-colors"
                            >
                              <span>
                                {showProteinCalcOnSlide
                                  ? 'Hide Protein Calculator'
                                  : 'Calculate Protein (Weight & Height) + Home Salads'}
                              </span>
                            </button>
                          </div>
                          {showProteinCalcOnSlide && <ProteinBowlCalculator compact />}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        {currentPlan.features.slice(0, 4).map((feat, fIdx) => (
                          <div
                            key={fIdx}
                            className={`flex items-start gap-2 text-xs leading-snug ${isHeroDark ? 'text-[#F2E9D5]/90' : 'text-[#4B5146]'}`}
                          >
                            <CheckCircle2
                              className={`w-4 h-4 shrink-0 mt-0.5 ${isHeroDark ? 'text-[#F5C451]' : 'text-[#0B261A]'}`}
                            />
                            <span>{feat}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => onSelectPlan(currentPlan)}
                        className={`w-full sm:w-auto flex-1 py-3.5 px-6 rounded-xl text-sm font-extrabold cursor-pointer transition-colors inline-flex items-center justify-center gap-2 ${
                          isHeroDark
                            ? 'bg-[#D49B35] hover:bg-[#BA8628] text-[#0B261A]'
                            : 'bg-[#0B261A] hover:bg-[#133B29] text-white'
                        }`}
                      >
                        <span>Choose {currentPlan.name}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setActivePlanIdx(nextIdx)}
                        className={`w-full sm:w-auto py-3.5 px-5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5 border ${
                          isHeroDark
                            ? 'border-white/25 text-white hover:bg-white/10'
                            : 'border-[#E4D9C5] bg-[#FBF7EE] text-[#0B261A] hover:border-[#D49B35]'
                        }`}
                      >
                        <span>Next: {nextPlan.name}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Next-to-Next Adjacent Peek Slide */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setActivePlanIdx(nextIdx)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActivePlanIdx(nextIdx);
                      }
                    }}
                    className={`lg:col-span-4 rounded-3xl p-6 border cursor-pointer transition-all flex flex-col justify-between gap-5 group ${
                      nextPlan.id === '3plus1'
                        ? 'bg-[#0B261A]/95 text-white border-[#D49B35]/70 hover:border-[#D49B35]'
                        : 'bg-[#F2E9D5]/65 hover:bg-white text-[#252820] border-[#E4D9C5] hover:border-[#0B261A]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-black uppercase tracking-widest ${
                            nextPlan.id === '3plus1' ? 'text-[#F5C451]' : 'text-[#7A1F28]'
                          }`}
                        >
                          Up Next • 0{nextIdx + 1}
                        </span>
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform group-hover:translate-x-0.5 ${
                            nextPlan.id === '3plus1' ? 'bg-[#D49B35] text-[#0B261A]' : 'bg-white text-[#0B261A] border border-[#E4D9C5]'
                          }`}
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <span
                          className={`inline-block text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                            nextPlan.id === '3plus1' ? 'bg-white/15 text-white' : 'bg-white text-[#0B261A]'
                          }`}
                        >
                          {formatDuration(nextPlan.defaultDays)}
                        </span>
                        <h4
                          className={`font-heading text-xl pt-1 ${
                            nextPlan.id === '3plus1' ? 'text-white' : 'text-[#0B261A]'
                          }`}
                        >
                          {nextPlan.name}
                        </h4>
                        <div className="flex items-baseline gap-1">
                          <span className="text-2xl font-black font-heading tabular-nums">
                            ₹{nextPlan.id === 'monthly' ? '1,399' : nextPlan.id === '3plus1' ? '4,197' : nextPlan.price.toLocaleString('en-IN')}
                          </span>
                          <span className={`text-xs ${nextPlan.id === '3plus1' ? 'text-[#F2E9D5]/80' : 'text-[#777B70]'}`}>
                            {nextPlan.id === 'monthly' ? '/ mo onwards' : nextPlan.id === '3plus1' ? '/ 4 mos onwards' : nextPlan.period}
                          </span>
                        </div>
                      </div>

                      <p className={`text-xs leading-relaxed ${nextPlan.id === '3plus1' ? 'text-[#F2E9D5]/85' : 'text-[#575B51]'}`}>
                        {nextPlan.description}
                      </p>
                    </div>

                    <div className="space-y-3 pt-2 border-t border-current/10">
                      <div className="flex items-center justify-between text-xs font-extrabold">
                        <span className={nextPlan.id === '3plus1' ? 'text-[#F5C451]' : 'text-[#0B261A]'}>
                          Slide to view plan
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                      </div>
                      {/* Visual Progress Dots */}
                      <div className="flex items-center gap-1.5">
                        {SUBSCRIPTION_PLANS.map((p, dotIdx) => (
                          <span
                            key={p.id}
                            className={`h-1.5 rounded-full transition-all ${
                              dotIdx === activePlanIdx
                                ? nextPlan.id === '3plus1'
                                  ? 'w-6 bg-[#F5C451]'
                                  : 'w-6 bg-[#0B261A]'
                                : nextPlan.id === '3plus1'
                                  ? 'w-1.5 bg-white/30'
                                  : 'w-1.5 bg-[#0B261A]/20'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </section>

        {/* ================================================================= */}
        {/* SECTION 5B – AFFORDABLE IN PRICE & HEALTHY IN SERVING             */}
        {/* ================================================================= */}
        <section id="affordable-and-healthy" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16 text-left">
          <div className="bg-white border border-[#E4D9C5] rounded-3xl p-6 sm:p-8 lg:p-10 shadow-sm space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#F2E9D5] pb-5">
              <div className="space-y-1.5 max-w-2xl">
                <span className="text-[11px] font-black uppercase tracking-widest text-[#7A1F28]">
                  Transparent Kitchen Economics
                </span>
                <h2 className="heading-section font-heading text-[#0B261A]">
                  Why Stuvvy Is Affordable in Price &amp; Healthy in Serving
                </h2>
                <p className="text-xs sm:text-sm text-[#525B55] leading-relaxed">
                  Starting at ₹1,399/month doesn’t mean cheap ingredients — it means we cut out restaurant overheads, food waste, and middleman commissions, and invest directly into fresher grains and homestyle cooking.
                </p>
              </div>
              <Link
                href="/plans"
                className="px-4 py-2.5 rounded-xl bg-[#F2E9D5] hover:bg-[#e5dcc6] text-[#0B261A] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 self-start lg:self-end"
              >
                <span>See All Monthly Plans</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              {/* Column 1: Why Affordable */}
              <div className="bg-[#FBF7EE] border border-[#E4D9C5] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-[#0B261A] text-[#F5C451] font-mono text-xs font-black flex items-center justify-center shrink-0">
                    ₹
                  </span>
                  <div>
                    <h3 className="font-heading text-lg font-extrabold text-[#0B261A]">
                      How We Keep Prices Honest &amp; Low
                    </h3>
                    <p className="text-[11px] font-semibold text-[#7A1F28]">
                      Zero dine-in overheads • Savings passed straight to subscribers
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {[
                    {
                      title: 'Single Cloud Kitchen, Zero Restaurant Rent',
                      desc: 'No expensive main-road AC dining halls, waiters, or aggregator markups — every rupee goes into food quality and reliable doorstep routes.',
                    },
                    {
                      title: 'Planned Daily Batches = Near-Zero Food Waste',
                      desc: 'Cooking strictly for confirmed subscribers from tomorrow’s kitchen forecast eliminates leftover spoilage and bloated menu inventory costs.',
                    },
                    {
                      title: 'Direct Farm & Heritage Mill Sourcing',
                      desc: 'We procure native Ponni, Mapillai Samba, Karuppu Kavuni, and millets in planned regional batches instead of paying daily retail markups.',
                    },
                    {
                      title: 'Zone-Grouped Coimbatore Routes',
                      desc: 'Morning, lunch, and evening deliveries are batched across 8 dedicated city zones so you never pay ₹50–₹80 per-order delivery fees.',
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="bg-white border border-[#E4D9C5] rounded-xl p-3.5 flex items-start gap-2.5"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#0B261A] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="text-xs font-extrabold text-[#0B261A]">{item.title}</div>
                        <p className="text-[11px] text-[#525B55] leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Column 2: How Healthy */}
              <div className="bg-[#0B261A] text-white border border-[#D49B35]/50 rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-[#D49B35] text-[#0B261A] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="font-heading text-lg font-extrabold text-white">
                      How Every Meal Stays Healthy &amp; Homely
                    </h3>
                    <p className="text-[11px] font-semibold text-[#F5C451]">
                      FSSAI Reg. No: {STUVVY_CORPORATE.fssai.registrationNumber} • Fresh daily preparation
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {[
                    {
                      title: 'Zero Baking Soda, Artificial Colours & Reheated Gravies',
                      desc: 'Every sambar, kara kolambu, rasam, and poriyal is freshly simmered for that single meal slot with clean oils and whole home spices.',
                    },
                    {
                      title: 'Nutrient-Dense Native Rice & Millets',
                      desc: 'Rotating Karuppu Kavuni, Mapillai Samba, Seeraga Samba, Matta rice, Ragi, and Kambu gives sustained energy and fibre instead of heavy starch.',
                    },
                    {
                      title: 'Gentle Seasoning Suited for Everyday Digestion',
                      desc: 'Lightly spiced, oil-balanced dishes crafted so working professionals, elders, and students can eat 3 meals a day without acidity.',
                    },
                    {
                      title: 'Optional Zero-Plastic Insulated Steel Tiffin Boxes',
                      desc: 'Hot food is packed cleanly in refundable stainless-steel boxes on request, keeping meals piping hot without plastic contact.',
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="bg-white/10 border border-white/15 rounded-xl p-3.5 flex items-start gap-2.5"
                    >
                      <Heart className="w-4 h-4 text-[#F5C451] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="text-xs font-extrabold text-white">{item.title}</div>
                        <p className="text-[11px] text-[#DCEEE1]/90 leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 6 – WHY STUVVY & SECTION 7 – OUR PRESENCE                 */}
        {/* ================================================================= */}
        <section className="bg-[#F2E9D5]/60 border-y border-[#E4D9C5] py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 text-left">
            {/* Why Stuvvy */}
            <div className="lg:col-span-6 space-y-5">
              <div className="space-y-1">
                <span className="text-[11px] font-black uppercase tracking-widest text-[#7A1F28]">
                  Why Stuvvy
                </span>
                <h2 className="heading-section font-heading text-[#0B261A]">
                  Designed for Daily Health, Comfort &amp; Reliability
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  'Authentic home-kitchen seasoning',
                  'Native heritage rice & millets',
                  'Flexible single-meal pause & carryover',
                  'Live GPS delivery route tracking',
                  'Optional insulated steel tiffin boxes',
                  'Dedicated Coimbatore kitchen support',
                ].map((reason) => (
                  <div
                    key={reason}
                    className="bg-white border border-[#E4D9C5] rounded-xl p-3.5 flex items-center gap-2.5 text-xs font-extrabold text-[#252820]"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#0B261A] shrink-0" />
                    <span>{reason}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Our Presence */}
            <div className="lg:col-span-6 bg-white border border-[#E4D9C5] rounded-2xl p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="space-y-1">
                  <span className="text-[11px] font-black uppercase tracking-widest text-[#0B261A]">
                    Our Presence
                  </span>
                  <h2 className="text-2xl font-heading text-[#0B261A]">
                    Serving Across Coimbatore
                  </h2>
                </div>

                <div className="space-y-2.5">
                  <div className="text-[10px] font-black uppercase tracking-wider text-[#777B70]">
                    Active Delivery Zones (Coimbatore, Tamil Nadu)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-2 gap-2.5">
                    {STUVVY_CORPORATE.serviceAreas.map((area) => (
                      <Link
                        key={area}
                        href="/delivery-areas"
                        className="px-3.5 py-2.5 rounded-xl bg-[#F2E9D5] hover:bg-[#0B261A] hover:text-white border border-[#E4D9C5] text-xs font-bold text-[#0B261A] transition-colors inline-flex items-center justify-between gap-2 group"
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <MapPin className="w-3.5 h-3.5 text-[#7A1F28] group-hover:text-[#F5C451] shrink-0" />
                          <span className="truncate">{area}</span>
                        </span>
                        <ArrowRight className="w-3 h-3 opacity-60 group-hover:opacity-100 shrink-0" />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E4D9C5]/60 flex items-center justify-between text-xs font-extrabold text-[#0B261A]">
                <span className="text-[#525B55] font-semibold">Mon–Sat: All 3 Meals • Sun: Lunch Only</span>
                <Link href="/delivery-areas" className="inline-flex items-center gap-1 hover:text-[#7A1F28] transition-colors shrink-0">
                  <span>View Delivery Timings</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 8 – OUR STORY & SECTION 9 – CUSTOMER TRUST                */}
        {/* ================================================================= */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10 text-left">
          <div className="bg-white border border-[#E4D9C5] rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#7A1F28] inline-flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5" />
                <span>Our Story</span>
              </span>
              <h2 className="heading-section font-heading text-[#0B261A]">
                Two Friends. One Kitchen. A Daily Habit of Healthy Eating.
              </h2>
              <p className="text-xs sm:text-sm text-[#525B55] leading-relaxed">
                Founded on {STUVVY_CORPORATE.foundedDate} in Coimbatore, <strong>{STUVVY_CORPORATE.cloudKitchenName}</strong> brings honest home-kitchen nourishment into busy daily schedules under FSSAI Registration No. {STUVVY_CORPORATE.fssai.registrationNumber}.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                href="/about-us"
                className="px-5 py-2.5 rounded-xl bg-[#0B261A] hover:bg-[#133B29] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <span>Read About Us</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/our-team"
                className="px-5 py-2.5 rounded-xl bg-[#F2E9D5] hover:bg-[#F2E9D5] border border-[#E4D9C5] text-[#0B261A] text-xs font-extrabold"
              >
                Meet Our Founders
              </Link>
            </div>
          </div>

          {/* Genuine Subscriber Feedback from /api/testimonials (Only shown when real records exist) */}
          {reviews.length > 0 && (
            <div className="space-y-5">
              <div className="space-y-1">
                <span className="text-[11px] font-black uppercase tracking-widest text-[#7A1F28]">
                  Customer Trust
                </span>
                <h2 className="heading-section font-heading text-[#0B261A]">
                  Words from Verified Stuvvy Subscribers
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {reviews.slice(0, 3).map((r, i) => (
                  <div key={i} className="bg-white border border-[#E4D9C5] rounded-2xl p-5 space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <Quote className="w-5 h-5 text-[#D49B35]" />
                      <p className="text-xs text-[#252820] leading-relaxed line-clamp-5">
                        “{r.review}”
                      </p>
                    </div>
                    <div className="pt-2 border-t border-[#F2E9D5] flex items-center justify-between text-xs font-extrabold text-[#0B261A]">
                      <span>{r.name}</span>
                      {r.plan && <span className="text-[10px] text-[#777B70] uppercase">{r.plan}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* OUR OFFICIAL ORDERING PARTNER – SWIGGY */}
          <div className="bg-white border border-[#E4D9C5] rounded-3xl p-6 sm:p-8 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[11px] font-black uppercase tracking-widest text-[#7A1F28]">
                  Our Partners
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[#0F4F2B] text-[10px] font-black uppercase">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Onboarding Completed</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFF6EE] border border-[#FC8019]/40 text-[#C2410C] text-[10px] font-black uppercase">
                  <Calendar className="w-3 h-3" />
                  <span>Opens New Year • 01 Jan 2027</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3.5">
                <div className="inline-flex items-center px-3.5 py-2 rounded-2xl bg-[#FFF6EE] border border-[#FC8019]/35">
                  <SwiggyLogo />
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold font-heading text-[#0B261A]">
                  Officially Onboarded on Swiggy
                </h2>
              </div>

              <p className="text-xs sm:text-sm text-[#525B55] leading-relaxed">
                <strong>{STUVVY_CORPORATE.cloudKitchenName}</strong> has completed official Swiggy partner onboarding. Our Swiggy storefront is currently offline only while we update our daily menu catalog — starting <strong>New Year 2027 (01 Jan 2027)</strong>, everyone in Coimbatore can order our homestyle meals directly on Swiggy.
              </p>
            </div>

            <div className="bg-[#FBF7EE] border border-[#D49B35]/45 rounded-2xl p-5 space-y-2.5 lg:max-w-xs shrink-0">
              <div className="text-[10px] font-black uppercase tracking-wider text-[#7A1F28]">
                Active Now Direct on Stuvvy
              </div>
              <p className="text-xs text-[#252820] font-semibold leading-relaxed">
                Subscriptions for Daily, Weekly &amp; Monthly home deliveries are already live directly on Stuvvy.in.
              </p>
              <Link
                href="/plans"
                className="w-full px-4 py-2.5 rounded-xl bg-[#0B261A] hover:bg-[#133B29] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Order via Stuvvy Plans</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#D49B35]" />
              </Link>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 10 – FINAL CTA                                            */}
        {/* ================================================================= */}
        <section className="bg-[#F2E9D5] border-t border-[#E4D9C5] py-12 sm:py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-5">
            <h2 className="heading-hero font-heading text-[#0B261A]">
              Bring Home-Cooked Warmth to Your Daily Table.
            </h2>
            <p className="text-sm text-[#525B55] font-medium">
              Sit back and relax, let Stuvvy serve you — across Breakfast, Lunch &amp; Dinner in Coimbatore.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/menu"
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0B261A] hover:bg-[#133B29] text-white text-xs sm:text-sm font-extrabold inline-flex items-center cursor-pointer shadow-sm"
              >
                Explore Daily Menu
              </Link>
              <button
                type="button"
                onClick={onOpenCustomerLogin}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#D49B35] hover:bg-[#BA8628] text-[#0B261A] text-xs sm:text-sm font-extrabold cursor-pointer shadow-sm"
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
