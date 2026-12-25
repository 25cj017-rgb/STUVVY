'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Utensils, Sparkles, ShieldCheck, MapPin, CheckCircle2,
  ArrowRight, Truck, Heart, Quote, Phone,
  Compass, Calendar, Landmark, PauseCircle, CreditCard, UserCheck, X
} from 'lucide-react';
import { SUBSCRIPTION_PLANS, PlanOption } from './PricingSection';
import { MOCK_MENU_ITEMS } from '../data/mockData';
import { STUVVY_CORPORATE } from '../config/corporateConfig';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import { DailyThirukkuralBanner } from './DailyThirukkuralBanner';
import { FestivalCelebrationModal } from './FestivalCelebrationModal';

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
    accentBg: 'from-[#183B2B] via-[#1E4735] to-[#275440]',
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
    accentBg: 'from-[#6B3122] via-[#873F2B] to-[#9E4F38]',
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
    accentBg: 'from-[#233D2E] via-[#2C4B38] to-[#183B2B]',
    motif: 'temple',
  },
  {
    id: 'chettinad-karaikudi',
    place: 'Karaikudi • Athangudi & Chettinad Spice',
    dishTitle: 'Slow-Simmered Kara Kolambu & Poriyal',
    subtitle: 'Hand-roasted spices without heavy restaurant oil',
    image: '/dishes/poori_masala.jpg',
    categoryId: 'kolambu',
    cta: 'Explore Kolambu & Sides',
    accentBg: 'from-[#5A4218] via-[#7A5B23] to-[#4A3512]',
    motif: 'athangudi',
  },
  {
    id: 'kumbakonam-heritage',
    place: 'Kumbakonam • Brass Kitchen Craft',
    dishTitle: 'Wholesome Tiffin, Veg Stews & Fresh Juices',
    subtitle: 'Gentle, nourishing flavours crafted for daily wellness',
    image: '/dishes/rava_upma.jpg',
    categoryId: 'steamed',
    cta: 'Explore Steamed & Tiffin',
    accentBg: 'from-[#252820] via-[#34392D] to-[#183B2B]',
    motif: 'kolam',
  },
  {
    id: 'malabar-udupi-sattvic',
    place: 'Kerala & Karnataka • Coastal & Temple Roots',
    dishTitle: 'Banana-Leaf Avial, Rasam & Pure Sattvic Sides',
    subtitle: 'Coconut-tempered calm & soothing Ayurvedic warmth across South India',
    image: '/dishes/masala_dosa.jpg',
    categoryId: 'poriyal',
    cta: 'Explore Poriyal & Sattvic Sides',
    accentBg: 'from-[#183B2B] via-[#2C4B38] to-[#5A4218]',
    motif: 'temple',
  },
];

const HeritageMotifSvg: React.FC<{ motif: string }> = ({ motif }) => {
  if (motif === 'gopuram') {
    return (
      <svg viewBox="0 0 120 72" className="w-24 h-14 text-[#C69A45]/75 shrink-0" fill="none" aria-hidden="true">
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
      <svg viewBox="0 0 120 72" className="w-24 h-14 text-[#C69A45]/75 shrink-0" fill="none" aria-hidden="true">
        <path d="M6 62C22 36 38 22 56 42C72 18 92 22 114 62" stroke="currentColor" strokeWidth="1.6" />
        <path d="M46 36L52 24H68L74 36" stroke="currentColor" strokeWidth="1.5" />
        <path d="M54 24L60 12L66 24" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 66H108" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" />
      </svg>
    );
  }
  if (motif === 'athangudi') {
    return (
      <svg viewBox="0 0 120 72" className="w-24 h-14 text-[#C69A45]/80 shrink-0" fill="none" aria-hidden="true">
        <rect x="28" y="10" width="52" height="52" rx="4" stroke="currentColor" strokeWidth="1.5" />
        <path d="M54 10L80 36L54 62L28 36Z" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="54" cy="36" r="10" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="54" cy="36" r="3" fill="currentColor" />
      </svg>
    );
  }
  if (motif === 'kolam') {
    return (
      <svg viewBox="0 0 120 72" className="w-24 h-14 text-[#C69A45]/80 shrink-0" fill="none" aria-hidden="true">
        <circle cx="60" cy="36" r="22" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 2" />
        <path d="M60 12C68 24 68 48 60 60C52 48 52 24 60 12Z" stroke="currentColor" strokeWidth="1.5" />
        <path d="M36 36C48 28 72 28 84 36C72 44 48 44 36 36Z" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="60" cy="36" r="3.5" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 72" className="w-24 h-14 text-[#C69A45]/80 shrink-0" fill="none" aria-hidden="true">
      <path d="M24 62V36L40 20L56 36V62" stroke="currentColor" strokeWidth="1.5" />
      <path d="M64 62V36L80 20L96 36V62" stroke="currentColor" strokeWidth="1.5" />
      <path d="M40 20V11M80 20V11" stroke="currentColor" strokeWidth="1.6" />
      <path d="M16 64H104" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
};

/* Architectural Tamil Nadu Temple Gopuram & Kongu Hills Horizon Silhouette Backdrop */
const TamilNaduHorizonBackdrop: React.FC<{ variant?: 'light' | 'dark' }> = ({ variant = 'light' }) => {
  const strokeColor = variant === 'dark' ? '#C69A45' : '#183B2B';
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
    desc: 'Wholesome native rice & millet meals rooted in South Indian tradition.',
    image: '/dishes/south_thali.jpg',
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
    desc: 'Warm, gentle, stone-ground morning staples prepared fresh daily.',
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
    desc: 'Slow-simmered sambar, vatha kolambu, mor kolambu & homely gravies.',
    image: '/dishes/ven_pongal.jpg',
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
    desc: 'Fresh daily seasonal vegetables lightly tempered with traditional spices.',
    image: '/dishes/rava_upma.jpg',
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
    desc: 'Complete balanced thali lunches and comforting evening dinners.',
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
    desc: 'Soft idlis, idiyappam, paniyaram, and nutritious steamed selections.',
    image: '/dishes/masala_dosa.jpg',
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
    desc: 'Wholesome traditional accompaniments crafted without harsh additives.',
    image: '/dishes/filter_coffee.jpg',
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
    desc: 'Balanced homely accompaniments to support healthy everyday living.',
    image: '/dishes/medu_vada.jpg',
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
    <div className="min-h-dvh flex flex-col bg-[#F7F5F0] text-[#1A1F1C] pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0">
      <SiteHeader activePath="/" />

      {/* FRIENDLY QUICK-ACCESS HUB (UNIFIED ACROSS MOBILE, TABLET & DESKTOP) */}
      <div className="bg-white border-b border-[#E2DDD2] shadow-2xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5">
          {/* Mobile Compact 4-Tile Command Row */}
          <div className="grid grid-cols-4 gap-2 md:hidden">
            <Link
              href="/menu"
              className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl bg-[#F7F5F0] border border-[#E2DDD2] active:scale-95 transition-transform"
            >
              <Utensils className="w-4 h-4 text-[#183B2B]" />
              <span className="text-[10px] font-extrabold text-[#183B2B] leading-none">Menu</span>
            </Link>
            <Link
              href="/plans"
              className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl bg-[#ECFDF5] border border-[#BBF7D0] active:scale-95 transition-transform"
            >
              <Sparkles className="w-4 h-4 text-[#155E34]" />
              <span className="text-[10px] font-extrabold text-[#155E34] leading-none">Plans</span>
            </Link>
            <Link
              href="/#meal-pause"
              onClick={() => {
                if (!isVerifiedUser) onOpenCustomerLogin();
              }}
              className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] active:scale-95 transition-transform"
            >
              <Calendar className="w-4 h-4 text-[#B45309]" />
              <span className="text-[10px] font-extrabold text-[#B45309] leading-none">Pause</span>
            </Link>
            {isVerifiedUser ? (
              <button
                type="button"
                onClick={onOpenAccount}
                className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl bg-[#183B2B] text-white active:scale-95 transition-transform cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-[#C69A45]" />
                <span className="text-[10px] font-extrabold leading-none truncate max-w-full px-1">Account</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenCustomerLogin}
                className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl bg-[#183B2B] text-white active:scale-95 transition-transform cursor-pointer"
              >
                <ArrowRight className="w-4 h-4 text-[#C69A45]" />
                <span className="text-[10px] font-extrabold leading-none">Sign In</span>
              </button>
            )}
          </div>

          {/* Desktop & Tablet Easy-Access 5-Action Command Ribbon */}
          <div className="hidden md:grid grid-cols-5 gap-2.5">
            <Link
              href="/menu"
              className="flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-[#F7F5F0] hover:bg-[#EFECE4] border border-[#E2DDD2] transition-all group text-left"
            >
              <span className="w-8 h-8 rounded-xl bg-white border border-[#E2DDD2] flex items-center justify-center text-[#183B2B] shrink-0 group-hover:scale-105 transition-transform">
                <Utensils className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-[#183B2B] truncate">Today&apos;s Menu</span>
                <span className="block text-[10px] font-semibold text-[#525B55] truncate">3-day live schedule</span>
              </span>
            </Link>

            <Link
              href="/plans"
              className="flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-[#ECFDF5]/70 hover:bg-[#ECFDF5] border border-[#BBF7D0] transition-all group text-left"
            >
              <span className="w-8 h-8 rounded-xl bg-white border border-[#BBF7D0] flex items-center justify-center text-[#155E34] shrink-0 group-hover:scale-105 transition-transform">
                <Sparkles className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-[#155E34] truncate">Meal Plans</span>
                <span className="block text-[10px] font-semibold text-[#155E34]/80 truncate">From ₹1,399 / month</span>
              </span>
            </Link>

            <button
              type="button"
              onClick={() => {
                if (isVerifiedUser && onOpenAccount) {
                  window.location.hash = '#calendar-schedule';
                  onOpenAccount();
                } else {
                  onOpenCustomerLogin();
                }
              }}
              className="flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-[#FFFBEB]/80 hover:bg-[#FFFBEB] border border-[#FDE68A] transition-all group text-left cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-white border border-[#FDE68A] flex items-center justify-center text-[#B45309] shrink-0 group-hover:scale-105 transition-transform">
                <PauseCircle className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-[#92400E] truncate">Pause Meals</span>
                <span className="block text-[10px] font-semibold text-[#B45309] truncate">Extends validity auto</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isVerifiedUser && onOpenAccount) {
                  window.location.hash = '#delivery-logs';
                  onOpenAccount();
                } else {
                  onOpenCustomerLogin();
                }
              }}
              className="flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-[#F7F5F0] hover:bg-[#EFECE4] border border-[#E2DDD2] transition-all group text-left cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-white border border-[#E2DDD2] flex items-center justify-center text-[#183B2B] shrink-0 group-hover:scale-105 transition-transform">
                <Truck className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-[#183B2B] truncate">Track Delivery</span>
                <span className="block text-[10px] font-semibold text-[#525B55] truncate">Live GPS &amp; logs</span>
              </span>
            </button>

            <Link
              href="/contact-us"
              className="flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-[#183B2B] hover:bg-[#1F4E39] border border-[#183B2B] text-white transition-all group text-left"
            >
              <span className="w-8 h-8 rounded-xl bg-white/15 border border-[#C69A45]/40 flex items-center justify-center text-[#C69A45] shrink-0 group-hover:scale-105 transition-transform">
                <Phone className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-white truncate">Kitchen Support</span>
                <span className="block text-[10px] font-semibold text-[#C69A45] truncate">+91 93447 95832</span>
              </span>
            </Link>
          </div>
        </div>
      </div>

      <main className="flex-1">
        {/* ================================================================= */}
        {/* SECTION 1 – HERO (TRADITIONAL TAMIL NADU KOLAM & TEMPLE HORIZON)  */}
        {/* ================================================================= */}
        <section id="hero" className="relative overflow-hidden bg-tn-kolam-pattern border-b border-[#E3DAC8]">
          <TamilNaduHorizonBackdrop variant="light" />
          <DailyThirukkuralBanner />
          <FestivalCelebrationModal />
          <div className="relative z-10 max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-12 items-center text-left">
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-2 bg-[#EFE8D8] border border-[#C69A45]/40 text-[#183B2B] px-3.5 py-1.5 rounded-full text-[11px] font-extrabold tracking-wide">
                <MapPin className="w-3.5 h-3.5 text-[#873F2B]" />
                <span>Coimbatore, Tamil Nadu • Est. {STUVVY_CORPORATE.foundedDate}</span>
              </div>

              <h1 className="heading-hero font-heading text-[#183B2B] font-normal">
                Healthy Eating. The Taste of Home.
              </h1>

              <p className="text-sm sm:text-base text-[#777B70] leading-relaxed max-w-xl font-medium">
                Discover thoughtfully prepared everyday meals inspired by traditional home cooking. Healthy food, familiar flavours and convenient meal subscriptions from Stuvvy.
              </p>

              <p className="text-xs sm:text-sm font-bold text-[#873F2B] italic font-heading">
                “Sit back and relax, let Stuvvy serve you.”
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/menu"
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#183B2B] hover:bg-[#214F3A] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-sm transition-all"
                >
                  <Utensils className="w-4 h-4 text-[#C69A45]" />
                  <span>Explore Daily Menu</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  href="/plans"
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-white hover:bg-[#EFE8D8] text-[#183B2B] border border-[#C69A45] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all"
                >
                  <Sparkles className="w-4 h-4 text-[#C69A45]" />
                  <span>View Meal Plans</span>
                </Link>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3 text-[11px] font-bold text-[#525B55]">
                <Link
                  href="/about-us"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E3DAC8] hover:border-[#183B2B] text-[#183B2B] transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#155E34]" />
                  <span>FSSAI Reg: {STUVVY_CORPORATE.fssai.registrationNumber}</span>
                </Link>
                <Link
                  href="/menu"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E3DAC8] hover:border-[#183B2B] text-[#183B2B] transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#155E34]" />
                  <span>Breakfast, Lunch &amp; Dinner (Sun: Lunch Only)</span>
                </Link>
              </div>
            </div>

            {/* Hero Visual Bento (Framed in Heritage Gold & Banana Leaf Style) */}
            <div className="lg:col-span-6 grid grid-cols-12 gap-2.5 sm:gap-4">
              <div className="col-span-7 relative group rounded-2xl sm:rounded-3xl overflow-hidden border-2 border-[#C69A45]/55 bg-white shadow-lg aspect-[4/3.6] sm:aspect-[4/4.3]">
                <img
                  src="/dishes/south_thali.jpg"
                  alt="Authentic South Indian home-style meal thali"
                  fetchPriority="high"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-[#183B2B]/90 via-[#183B2B]/40 to-transparent">
                  <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-extrabold text-[#F8C25C]">
                    <span>இலை விருந்து • Home Banana-Leaf Thali</span>
                  </span>
                </div>
              </div>
              <div className="col-span-5 grid grid-rows-2 gap-3 sm:gap-4">
                <div className="relative group rounded-2xl overflow-hidden border-2 border-[#C69A45]/45 bg-white shadow-md">
                  <img
                    src="/dishes/steamed_idli.jpg"
                    alt="Steamed home-style South Indian idli breakfast"
                    fetchPriority="high"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-[#183B2B]/85 to-transparent">
                    <span className="text-[10px] font-bold text-[#F7F3E9]">மல்லிகை இட்லி</span>
                  </div>
                </div>
                <div className="relative group rounded-2xl overflow-hidden border-2 border-[#C69A45]/45 bg-white shadow-md">
                  <img
                    src="/dishes/ven_pongal.jpg"
                    alt="Freshly prepared traditional pongal"
                    fetchPriority="high"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-[#183B2B]/85 to-transparent">
                    <span className="text-[10px] font-bold text-[#F7F3E9]">நெய் வெண்பொங்கல்</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 2 – OUR PHILOSOPHY                                        */}
        {/* ================================================================= */}
        <section className="bg-[#EFE8D8]/85 bg-tn-kolam-pattern border-y border-[#E3DAC8] py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center text-left">
            <div className="lg:col-span-6 space-y-4">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B]">
                Our Philosophy
              </span>
              <h2 className="heading-section font-heading text-[#183B2B]">
                More Than Food. A Feeling of Home.
              </h2>
              <p className="text-sm sm:text-base text-[#252820]/85 leading-relaxed">
                Conventional hotel and restaurant food is crafted for occasional indulgence. Stuvvy was created for everyday nourishment — delivering the comfort, balanced nutrition, and authentic familiarity of home-cooked South Indian meals.
              </p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white border border-[#E3DAC8] rounded-2xl p-5 space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#183B2B] bg-[#EFE8D8] px-2.5 py-0.5 rounded-full inline-block">
                  Stuvvy Home Kitchen
                </span>
                <p className="text-xs text-[#252820] leading-relaxed font-medium">
                  Traditional rice varieties, balanced kolambu and poriyal, native millets, steamed breakfast staples, and gentle homestyle seasoning suited for daily eating.
                </p>
              </div>
              <div className="bg-white/70 border border-[#E3DAC8] rounded-2xl p-5 space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#777B70] bg-[#F7F3E9] px-2.5 py-0.5 rounded-full inline-block">
                  Not Restaurant Food
                </span>
                <p className="text-xs text-[#777B70] leading-relaxed font-medium">
                  Built for professionals, students, and families seeking a reliable everyday habit of healthy living instead of heavy commercial restaurant meals.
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
              <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B]">
                Explore Our Food
              </span>
              <h2 className="heading-section font-heading text-[#183B2B]">
                Wholesome Categories Crafted for Everyday Living
              </h2>
            </div>
            <Link
              href="/menu"
              className="text-xs font-extrabold text-[#183B2B] hover:text-[#873F2B] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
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
                className="bg-white border border-[#E3DAC8] hover:border-[#C69A45] rounded-2xl overflow-hidden shadow-2xs hover:shadow-lg transition-all cursor-pointer group flex flex-col text-left"
              >
                <div className="h-40 w-full overflow-hidden bg-[#EFE8D8] relative">
                  <img
                    src={cat.image}
                    alt={cat.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#183B2B]/88 backdrop-blur-xs text-[#F8C25C] text-[10px] font-extrabold uppercase tracking-wider">
                    {cat.varieties.length} Varieties
                  </span>
                </div>
                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between w-full">
                  <div className="space-y-1">
                    <h3 className="font-heading text-base font-extrabold text-[#183B2B] group-hover:text-[#873F2B] transition-colors">
                      {cat.title}
                    </h3>
                    <p className="text-xs text-[#525B55] leading-relaxed">{cat.desc}</p>
                  </div>
                  <div className="pt-2 border-t border-[#F7F3E9] flex items-center justify-between text-[11px] font-extrabold text-[#183B2B]">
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
                <div className="bg-white border border-[#C69A45]/70 rounded-3xl max-w-3xl w-full shadow-2xl overflow-hidden text-left max-h-[90vh] flex flex-col">
                  {/* Modal Header */}
                  <div className="bg-[#183B2B] text-white px-5 sm:px-6 py-4 flex items-start justify-between gap-3 shrink-0">
                    <div className="space-y-1 min-w-0">
                      <span className="text-[10px] font-black uppercase tracking-widest text-[#F8C25C]">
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
                  <div className="px-4 sm:px-6 py-2.5 bg-[#FAF8F4] border-b border-[#E2DDD2] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                    {FOOD_CATEGORIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setActiveCategoryId(c.id)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                          c.id === activeCategory.id
                            ? 'bg-[#183B2B] text-white'
                            : 'bg-white text-[#525B55] border border-[#E2DDD2] hover:text-[#183B2B]'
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
                          className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E2DDD2] space-y-1"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs sm:text-sm font-extrabold text-[#183B2B]">
                              {v.name}
                            </div>
                            <span
                              className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full shrink-0 ${
                                v.isVeg === false
                                  ? 'bg-red-50 text-red-700 border border-red-200'
                                  : 'bg-[#ECFDF5] text-[#155E34] border border-[#BBF7D0]'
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
                      <div className="space-y-2.5 pt-2 border-t border-[#EFE8D8]">
                        <div className="text-[11px] font-black uppercase tracking-wider text-[#873F2B]">
                          Served In These Daily Stuvvy Meal Boxes
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {matchedCombos.map((combo) => (
                            <div
                              key={combo.id}
                              className="p-3 rounded-xl bg-white border border-[#E2DDD2] flex items-start justify-between gap-2"
                            >
                              <div className="space-y-0.5 min-w-0">
                                <div className="text-xs font-bold text-[#183B2B] leading-snug">
                                  {combo.name}
                                </div>
                                <div className="text-[10px] font-semibold text-[#525B55] uppercase">
                                  {combo.mealTimes.join(', ')} • {combo.days.join(', ')}
                                </div>
                              </div>
                              <span className="font-mono text-xs font-black text-[#155E34] shrink-0">
                                ₹{combo.standardPrice}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Footer Actions */}
                  <div className="px-5 sm:px-6 py-3.5 bg-[#FAF8F4] border-t border-[#E2DDD2] flex items-center justify-between gap-3 flex-wrap shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveCategoryId(null)}
                      className="px-4 py-2 rounded-xl bg-white border border-[#D4CEBF] text-xs font-bold text-[#525B55] hover:text-[#183B2B] cursor-pointer"
                    >
                      Close &amp; Stay on Home
                    </button>
                    <Link
                      href="/plans"
                      onClick={() => setActiveCategoryId(null)}
                      className="px-4 py-2 rounded-xl bg-[#183B2B] hover:bg-[#1F4E39] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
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
                <span className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-[#C69A45]">
                  <Landmark className="w-4 h-4" />
                  <span>தென்னிந்தியப் பாரம்பரியம் • South Indian Culinary Heritage</span>
                </span>
                <h2 className="heading-section font-heading text-white">
                  Inspired by Sacred South Indian Homes &amp; Heritage Kitchens
                </h2>
                <p className="text-xs sm:text-sm text-[#EFE8D8]/85 leading-relaxed">
                  Prepared fresh in our Coimbatore kitchen — every Stuvvy meal honours timeless South Indian culinary culture from Kongu hills, Kaveri delta, Madurai, and Chettinad to serene coastal banana-leaf kitchens.
                </p>
              </div>
              <Link
                href="/about-us"
                className="px-4 py-2.5 rounded-xl bg-[#C69A45] hover:bg-[#d8ab54] text-[#183B2B] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 self-start lg:self-end transition-colors"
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
                  className={`rounded-2xl border border-[#C69A45]/45 bg-gradient-to-br ${item.accentBg} overflow-hidden shadow-lg hover:border-[#C69A45] hover:-translate-y-0.5 transition-all group flex flex-col justify-between text-left cursor-pointer`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 h-full w-full">
                    <div className="sm:col-span-5 min-h-[168px] relative overflow-hidden bg-black/20">
                      <img
                        src={item.image}
                        alt={`${item.place} — ${item.dishTitle}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                      <span className="absolute bottom-2.5 left-2.5 max-w-[calc(100%-20px)] truncate bg-[#183B2B]/90 backdrop-blur-xs text-[#FDE68A] border border-[#C69A45]/50 px-2.5 py-0.5 rounded-full text-[10px] font-bold">
                        {item.place.split('•')[0].trim()}
                      </span>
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
                        <p className="text-xs text-[#EFE8D8]/85 leading-relaxed">
                          {item.subtitle}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-white/15 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#C69A45] group-hover:text-white transition-colors">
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
        <section id="how-it-works" className="bg-white border-y border-[#E3DAC8] py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 text-left">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B]">
                How Stuvvy Works
              </span>
              <h2 className="heading-section font-heading text-[#183B2B]">
                Three Simple Steps to Home-Style Meals
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  step: '01',
                  title: 'Explore the menu.',
                  desc: 'Browse our rotating Monday–Saturday Breakfast, Lunch & Dinner schedule and Sunday Lunch specials.',
                  href: '/menu',
                  cta: 'View Live Menu',
                  icon: Utensils,
                },
                {
                  step: '02',
                  title: 'Choose your meal subscription.',
                  desc: 'Select Daily, Weekly, or Monthly subscription plans with flexible meal-wise pause controls.',
                  href: '/plans',
                  cta: 'Compare Plans',
                  icon: Calendar,
                },
                {
                  step: '03',
                  title: 'Enjoy convenient meal deliveries.',
                  desc: 'Our local Coimbatore delivery team brings freshly cooked meals right to your home or workplace.',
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
                    className="bg-[#F7F3E9] hover:bg-white border border-[#E3DAC8] hover:border-[#C69A45] rounded-2xl p-6 space-y-3 transition-all shadow-2xs hover:shadow-md flex flex-col justify-between group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-black text-[#C69A45] bg-[#183B2B] px-2.5 py-1 rounded-lg">
                          STEP {s.step}
                        </span>
                        <Icon className="w-5 h-5 text-[#183B2B] group-hover:scale-110 transition-transform" />
                      </div>
                      <h3 className="font-heading text-xl font-extrabold text-[#183B2B]">{s.title}</h3>
                      <p className="text-xs sm:text-sm text-[#525B55] leading-relaxed">{s.desc}</p>
                    </div>
                    <div className="pt-2 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#183B2B] group-hover:text-[#873F2B]">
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
              <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B]">
                Subscription Plans
              </span>
              <h2 className="heading-section font-heading text-[#183B2B]">
                Flexible Daily, Weekly &amp; Monthly Meal Plans
              </h2>
              <p className="text-xs sm:text-sm text-[#777B70] max-w-2xl">
                Monday to Saturday covers Breakfast, Lunch &amp; Dinner schedules. Sundays feature Lunch Only service. Consecutive paid Monthly subscriptions earn 12-Star loyalty progress toward a 4th-month Free Meal Pass.
              </p>
            </div>
            <Link
              href="/plans"
              className="px-4 py-2.5 rounded-xl bg-[#EFE8D8] hover:bg-[#e5dcc6] text-[#183B2B] text-xs font-extrabold cursor-pointer shrink-0 inline-flex items-center gap-1.5"
            >
              <span>Compare Full Plans</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {SUBSCRIPTION_PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-2xl p-5 border flex flex-col justify-between space-y-4 ${
                  plan.id === '3plus1'
                    ? 'bg-[#183B2B] text-white border-[#C69A45]'
                    : 'bg-white border-[#E3DAC8] text-[#252820]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                        plan.id === '3plus1'
                          ? 'bg-[#C69A45] text-[#183B2B]'
                          : 'bg-[#EFE8D8] text-[#183B2B]'
                      }`}
                    >
                      {plan.defaultDays} Days
                    </span>
                  </div>
                  <h3 className={`font-heading text-xl ${plan.id === '3plus1' ? 'text-white' : 'text-[#183B2B]'}`}>
                    {plan.name}
                  </h3>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-black font-heading">
                      ₹{plan.id === 'monthly' ? '1,399' : plan.price.toLocaleString('en-IN')}
                    </span>
                    <span className={`text-xs ${plan.id === '3plus1' ? 'text-[#EFE8D8]/80' : 'text-[#777B70]'}`}>
                      {plan.id === 'monthly' ? '/ mo onwards' : plan.period}
                    </span>
                  </div>
                  {plan.id === 'monthly' && (
                    <div className="text-[10px] font-bold text-[#183B2B] bg-[#EFE8D8] px-2.5 py-1.5 rounded-lg border border-[#C69A45]/35">
                      1 Meal ₹1,399 • Any 2 Meals ₹1,899 • All 3 Meals ₹2,499
                    </div>
                  )}
                  {plan.id === 'protein-bowl' && (
                    <div className="text-[10px] font-bold text-[#873F2B] bg-[#FFFBEB] px-2.5 py-1.5 rounded-lg border border-[#C69A45]/45">
                      1 Protein Meal/Day • Breakfast OR Dinner
                    </div>
                  )}
                  <p className={`text-xs leading-relaxed ${plan.id === '3plus1' ? 'text-[#EFE8D8]/90' : 'text-[#777B70]'}`}>
                    {plan.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPlan(plan)}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                    plan.id === '3plus1'
                      ? 'bg-[#C69A45] hover:bg-[#b58a38] text-[#183B2B]'
                      : 'bg-[#183B2B] hover:bg-[#214F3A] text-white'
                  }`}
                >
                  Choose {plan.name}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 6 – WHY STUVVY & SECTION 7 – OUR PRESENCE                 */}
        {/* ================================================================= */}
        <section className="bg-[#EFE8D8]/60 border-y border-[#E3DAC8] py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 text-left">
            {/* Why Stuvvy */}
            <div className="lg:col-span-6 space-y-5">
              <div className="space-y-1">
                <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B]">
                  Why Stuvvy
                </span>
                <h2 className="heading-section font-heading text-[#183B2B]">
                  Designed for Daily Health, Comfort &amp; Reliability
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  'Traditional food inspiration',
                  'Home-style meal experience',
                  'Healthy everyday options',
                  'Flexible subscription management',
                  'Convenient local delivery',
                  'Customer-focused support',
                ].map((reason) => (
                  <div
                    key={reason}
                    className="bg-white border border-[#E3DAC8] rounded-xl p-3.5 flex items-center gap-2.5 text-xs font-extrabold text-[#252820]"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#183B2B] shrink-0" />
                    <span>{reason}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Our Presence */}
            <div className="lg:col-span-6 bg-white border border-[#E3DAC8] rounded-2xl p-6 space-y-5">
              <div className="space-y-1">
                <span className="text-[11px] font-black uppercase tracking-widest text-[#183B2B]">
                  Our Presence
                </span>
                <h2 className="text-2xl font-heading text-[#183B2B]">
                  Serving Coimbatore • Future Expansion Ahead
                </h2>
              </div>

              <div className="space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-[#777B70]">
                  Active Delivery Zones (Coimbatore, Tamil Nadu)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {STUVVY_CORPORATE.serviceAreas.map((area) => (
                    <Link
                      key={area}
                      href="/delivery-areas"
                      className="px-3 py-2.5 rounded-xl bg-[#F7F3E9] hover:bg-[#183B2B] hover:text-white border border-[#E3DAC8] text-xs font-bold text-[#183B2B] transition-colors inline-flex items-center justify-between gap-1 group"
                    >
                      <span className="truncate">{area}</span>
                      <ArrowRight className="w-3 h-3 opacity-60 group-hover:opacity-100 shrink-0" />
                    </Link>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#EFE8D8]/70 border border-[#C69A45]/40 space-y-1.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-[#873F2B] flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" />
                  <span>Upcoming Expansion Roadmap (Not Yet Operational)</span>
                </div>
                <p className="text-xs text-[#252820] font-semibold">
                  Planned future service expansion: Additional Coimbatore neighborhoods, Erode district, Chennai focus, and more working professionals &amp; families.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 7B – POSITIVE SOUTH INDIAN COURTYARD & MINDFUL VALUES     */}
        {/* ================================================================= */}
        <section className="bg-tn-kolam-pattern border-b border-[#E3DAC8] py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center text-left">
            {/* Serene Heritage Courtyard Artwork Frame */}
            <div className="lg:col-span-6 space-y-3">
              <div className="rounded-3xl overflow-hidden border-2 border-[#C69A45]/60 bg-white shadow-lg relative group">
                <img
                  src="/images/south-indian-courtyard.jpg"
                  alt="Traditional South Indian Agraharam and Chettinad Heritage Home Courtyard"
                  className="w-full h-64 sm:h-80 object-cover group-hover:scale-[1.02] transition-transform duration-700"
                />
                <div className="bg-si-kanjeevaram-border w-full" aria-hidden="true" />
                <div className="p-4 sm:p-5 bg-[#FAF6EB] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-wider text-[#873F2B]">
                      மங்கலமும் மனநலமும் • Timeless Heritage
                    </div>
                    <div className="text-sm font-extrabold text-[#183B2B] mt-0.5">
                      Warmth of Morning Kolam, Brass Lamp &amp; Home Kitchen Care
                    </div>
                  </div>
                  <Sparkles className="w-5 h-5 text-[#C69A45] shrink-0" />
                </div>
              </div>
            </div>

            {/* 4 Admirable Pillars of Positive Traditional Living */}
            <div className="lg:col-span-6 space-y-4">
              <div className="space-y-1.5">
                <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B]">
                  இல்லற நலம் &amp; நேர்மறை சிந்தனை
                </span>
                <h2 className="heading-section font-heading text-[#183B2B]">
                  A Calm Space for Positive Living &amp; Traditional Pride
                </h2>
                <p className="text-xs sm:text-sm text-[#525B55] leading-relaxed">
                  In South Indian tradition, food is never rushed or commercial — it is an offering of peace, gratitude, and wellbeing shared from our home kitchen to yours.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {[
                  {
                    ta: 'விருந்தோம்பல்',
                    title: 'Athithi Devo Bhava',
                    desc: 'Every subscriber meal is prepared and delivered with personal warmth and care.',
                  },
                  {
                    ta: 'உணவே மருந்து',
                    title: 'Nourishment That Heals',
                    desc: 'Native rice, mild home spices, and greens crafted for calm daily digestion.',
                  },
                  {
                    ta: 'மண் மணம்',
                    title: 'Soil & Farmer Gratitude',
                    desc: 'Proudly rooted in Coimbatore agricultural culture and fresh local produce.',
                  },
                  {
                    ta: 'சுத்தம் & அமைதி',
                    title: 'Clean Mindful Kitchen',
                    desc: 'Hygienic morning cooking with reusable zero-plastic insulated steel tiffins.',
                  },
                ].map((pillar) => (
                  <div
                    key={pillar.title}
                    className="bg-si-brass-card rounded-2xl p-4 space-y-1.5 hover:border-[#183B2B]/60 transition-all"
                  >
                    <div className="text-[11px] font-extrabold text-[#873F2B]">{pillar.ta}</div>
                    <div className="text-sm font-black text-[#183B2B] font-heading">{pillar.title}</div>
                    <p className="text-[11px] text-[#525B55] leading-relaxed">{pillar.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 8 – OUR STORY & SECTION 9 – CUSTOMER TRUST                */}
        {/* ================================================================= */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10 text-left">
          <div className="bg-white border border-[#E3DAC8] rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B] inline-flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5" />
                <span>Our Story</span>
              </span>
              <h2 className="heading-section font-heading text-[#183B2B]">
                Two Friends, One Shared Belief in Healthy Home Food
              </h2>
              <p className="text-xs sm:text-sm text-[#777B70] leading-relaxed">
                Launched on {STUVVY_CORPORATE.foundedDate} in Coimbatore, Stuvvy brings traditional home-kitchen nourishment to everyday routines under FSSAI Registration No. {STUVVY_CORPORATE.fssai.registrationNumber}.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                href="/about-us"
                className="px-5 py-2.5 rounded-xl bg-[#183B2B] hover:bg-[#214F3A] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <span>Read About Us</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/our-team"
                className="px-5 py-2.5 rounded-xl bg-[#F7F3E9] hover:bg-[#EFE8D8] border border-[#E3DAC8] text-[#183B2B] text-xs font-extrabold"
              >
                Meet Our Founders
              </Link>
            </div>
          </div>

          {/* Genuine Subscriber Feedback from /api/testimonials (Only shown when real records exist) */}
          {reviews.length > 0 && (
            <div className="space-y-5">
              <div className="space-y-1">
                <span className="text-[11px] font-black uppercase tracking-widest text-[#873F2B]">
                  Customer Trust
                </span>
                <h2 className="heading-section font-heading text-[#183B2B]">
                  Words from Verified Stuvvy Subscribers
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {reviews.slice(0, 3).map((r, i) => (
                  <div key={i} className="bg-white border border-[#E3DAC8] rounded-2xl p-5 space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <Quote className="w-5 h-5 text-[#C69A45]" />
                      <p className="text-xs text-[#252820] leading-relaxed line-clamp-5">
                        “{r.review}”
                      </p>
                    </div>
                    <div className="pt-2 border-t border-[#EFE8D8] flex items-center justify-between text-xs font-extrabold text-[#183B2B]">
                      <span>{r.name}</span>
                      {r.plan && <span className="text-[10px] text-[#777B70] uppercase">{r.plan}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ================================================================= */}
        {/* SECTION 10 – FINAL CTA + ROLE ACCESS STRIP                        */}
        {/* ================================================================= */}
        <section className="bg-[#EFE8D8] border-t border-[#E3DAC8] py-12 sm:py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6">
            <h2 className="heading-hero font-heading text-[#183B2B]">
              Bring the Taste of Home to Your Everyday.
            </h2>
            <p className="text-sm text-[#777B70] font-medium">
              Sit back and relax, let Stuvvy serve you.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/menu"
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#183B2B] hover:bg-[#214F3A] text-white text-xs sm:text-sm font-extrabold inline-flex items-center cursor-pointer shadow-sm"
              >
                Explore Daily Menu
              </Link>
              <button
                type="button"
                onClick={onOpenCustomerLogin}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#C69A45] hover:bg-[#b58a38] text-[#183B2B] text-xs sm:text-sm font-extrabold cursor-pointer shadow-sm"
              >
                Get Started
              </button>
            </div>

            <div className="pt-6 border-t border-[#D8CFC0] grid grid-cols-1 sm:grid-cols-3 gap-3 text-left max-w-3xl mx-auto">
              <button
                type="button"
                onClick={onOpenCustomerLogin}
                className="bg-white hover:bg-[#ECFDF5] border border-[#E2DDD2] hover:border-[#183B2B] rounded-2xl px-4 py-3 flex items-center justify-between gap-2 transition-all cursor-pointer group"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <CreditCard className="w-4 h-4 text-[#155E34] shrink-0" />
                  <span>
                    <span className="block text-xs font-extrabold text-[#183B2B]">Subscriber Login</span>
                    <span className="block text-[10px] font-semibold text-[#525B55]">OTP sign-in &amp; pauses</span>
                  </span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#183B2B] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              <button
                type="button"
                onClick={onOpenExecutiveLogin}
                className="bg-white hover:bg-[#FAF8F4] border border-[#E2DDD2] hover:border-[#183B2B] rounded-2xl px-4 py-3 flex items-center justify-between gap-2 transition-all cursor-pointer group"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Truck className="w-4 h-4 text-[#873F2B] shrink-0" />
                  <span>
                    <span className="block text-xs font-extrabold text-[#183B2B]">Delivery Executive</span>
                    <span className="block text-[10px] font-semibold text-[#525B55]">STV access &amp; routes</span>
                  </span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#183B2B] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="bg-white hover:bg-[#FAF8F4] border border-[#E2DDD2] hover:border-[#183B2B] rounded-2xl px-4 py-3 flex items-center justify-between gap-2 transition-all cursor-pointer group"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <UserCheck className="w-4 h-4 text-[#183B2B] shrink-0" />
                  <span>
                    <span className="block text-xs font-extrabold text-[#183B2B]">Admin Portal</span>
                    <span className="block text-[10px] font-semibold text-[#525B55]">Kitchen &amp; fleet control</span>
                  </span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#183B2B] group-hover:translate-x-0.5 transition-transform shrink-0" />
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
