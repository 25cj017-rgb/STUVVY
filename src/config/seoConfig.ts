import type { Metadata } from 'next';
import { STUVVY_CORPORATE } from './corporateConfig';

export const SEO_BASE_URL = 'https://stuvvy.in';

export const STUVVY_KEYWORD_CLUSTERS = {
  brand: [
    'Stuvvy',
    'Stuvvy.in',
    'Stuvvy Cloud Kitchen',
    'Stuvvy Coimbatore',
    'Stuvvy home food',
    'Stuvvy meal subscription',
    'Stuvvy tiffin service',
  ],
  coreCommercial: [
    'home food delivery Coimbatore',
    'homely food subscription Coimbatore',
    'monthly tiffin service Coimbatore',
    'daily meal subscription Coimbatore',
    'weekly food subscription Coimbatore',
    'homemade food delivery Coimbatore',
    'healthy tiffin service Coimbatore',
    'office lunch box delivery Coimbatore',
    'PG hostel food subscription Coimbatore',
    'student meal plan Coimbatore',
    'home cooked meals near me Coimbatore',
    'affordable monthly meal plan Coimbatore',
  ],
  hyperLocalCoimbatore: [
    'home food delivery Saravanampatti',
    'tiffin service Saravanampatti Coimbatore',
    'homely meals Peelamedu',
    'tiffin subscription Peelamedu',
    'home food Gandhipuram Coimbatore',
    'tiffin service Saibaba Colony',
    'home cooked meals R.S. Puram',
    'daily meal delivery Thudiyalur',
    'homely food Kuniyamuthur',
    'tiffin delivery Ganapathy Coimbatore',
  ],
  culinaryAndNutrition: [
    'South Indian home style meals Coimbatore',
    'traditional Tamil home food delivery',
    'millet breakfast subscription Coimbatore',
    'high protein meal bowl Coimbatore',
    'protein bowl delivery Coimbatore',
    'pure veg home meals Coimbatore',
    'zero soda homemade food Coimbatore',
    'Stuvvy 3+1 meal pass Coimbatore',
    'insulated tiffin box delivery Coimbatore',
  ],
  businessAndPartner: [
    'cloud kitchen franchise Coimbatore',
    'cloud kitchen partnership Tamil Nadu',
    'home kitchen partner Coimbatore',
    'corporate lunch subscription Coimbatore',
    'IT park tiffin delivery Saravanampatti',
  ],
} as const;

export const GLOBAL_SEO_KEYWORDS: string[] = [
  ...STUVVY_KEYWORD_CLUSTERS.brand,
  ...STUVVY_KEYWORD_CLUSTERS.coreCommercial,
  ...STUVVY_KEYWORD_CLUSTERS.hyperLocalCoimbatore.slice(0, 6),
  ...STUVVY_KEYWORD_CLUSTERS.culinaryAndNutrition.slice(0, 5),
];

interface PageMetadataOptions {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  type?: 'website' | 'article';
  noIndex?: boolean;
}

/** Build consistent page-level Metadata with canonical URL, OpenGraph, and Twitter card. */
export function buildPageMetadata({
  title,
  description,
  path,
  keywords = [],
  type = 'website',
  noIndex = false,
}: PageMetadataOptions): Metadata {
  const normalizedPath = path === '/' ? '/' : path.startsWith('/') ? path : `/${path}`;
  const fullUrl = normalizedPath === '/' ? SEO_BASE_URL : `${SEO_BASE_URL}${normalizedPath}`;

  return {
    title,
    description,
    keywords: Array.from(new Set([...keywords, ...STUVVY_KEYWORD_CLUSTERS.brand, 'Coimbatore home food'])),
    alternates: {
      canonical: normalizedPath,
    },
    openGraph: {
      title,
      description,
      url: fullUrl,
      siteName: 'Stuvvy.in',
      locale: 'en_IN',
      type,
      images: [
        {
          url: '/stuvvy-logo-horizontal.png',
          width: 1200,
          height: 630,
          alt: 'Stuvvy.in: Traditional South Indian Home-Style Meal Subscriptions in Coimbatore',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/stuvvy-logo-horizontal.png'],
      creator: '@stuvvy.in',
    },
    ...(noIndex
      ? {
          robots: {
            index: false,
            follow: false,
          },
        }
      : {}),
  };
}

/** Root FoodEstablishment / LocalBusiness + Organization JSON-LD for Google Rich Results. */
export function getOrganizationFoodSchema() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Organization', 'FoodEstablishment', 'LocalBusiness'],
        '@id': `${SEO_BASE_URL}/#organization`,
        name: 'Stuvvy.in (Stuvvy Cloud Kitchen)',
        alternateName: ['Stuvvy', 'Stuvvy.in', 'Stuvvy Cloud Kitchen'],
        url: SEO_BASE_URL,
        logo: {
          '@type': 'ImageObject',
          url: `${SEO_BASE_URL}/stuvvy-full-logo.png`,
        },
        image: [
          `${SEO_BASE_URL}/stuvvy-logo-horizontal.png`,
          `${SEO_BASE_URL}/landing_page.png`,
        ],
        description:
          'Traditional South Indian home-style meal and tiffin subscriptions starting from ₹1,399/month in Coimbatore, Tamil Nadu. Freshly prepared Breakfast, Lunch, Dinner, Millet bowls, and Protein bowls with flexible meal-wise pause.',
        foundingDate: '2026-10-25',
        priceRange: '₹149 - ₹7,999',
        servesCuisine: [
          'South Indian',
          'Traditional Home-Style Indian',
          'Millet Breakfasts',
          'Healthy Protein Bowls',
        ],
        currenciesAccepted: 'INR',
        paymentAccepted: 'UPI, PhonePe, Google Pay, Bank Transfer, Online Payment',
        address: {
          '@type': 'PostalAddress',
          streetAddress: '6/1041, Mookanur, Annur Via, Vadakallur Post',
          addressLocality: 'Coimbatore',
          addressRegion: 'Tamil Nadu',
          postalCode: '641653',
          addressCountry: 'IN',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 11.0168,
          longitude: 76.9558,
        },
        areaServed: STUVVY_CORPORATE.serviceAreas.map((area) => ({
          '@type': 'Place',
          name: `${area}, Coimbatore, Tamil Nadu`,
        })),
        openingHoursSpecification: [
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
            opens: '07:00',
            closes: '21:00',
          },
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Sunday'],
            opens: '11:30',
            closes: '14:30',
          },
        ],
        telephone: STUVVY_CORPORATE.departments.kitchen.phoneDisplay,
        email: STUVVY_CORPORATE.departments.kitchen.email,
        contactPoint: [
          {
            '@type': 'ContactPoint',
            telephone: STUVVY_CORPORATE.departments.kitchen.phoneDisplay,
            contactType: 'customer support',
            email: STUVVY_CORPORATE.departments.kitchen.email,
            areaServed: 'IN',
            availableLanguage: ['English', 'Tamil'],
          },
          {
            '@type': 'ContactPoint',
            telephone: STUVVY_CORPORATE.departments.corporate.phoneDisplay,
            contactType: 'sales',
            email: STUVVY_CORPORATE.departments.corporate.email,
            areaServed: 'IN',
            availableLanguage: ['English', 'Tamil'],
          },
        ],
        sameAs: [
          STUVVY_CORPORATE.social.instagramHref,
          'https://www.stuvvy.in',
        ],
        identifier: {
          '@type': 'PropertyValue',
          name: 'FSSAI Registration Number',
          value: STUVVY_CORPORATE.fssai.registrationNumber,
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${SEO_BASE_URL}/#website`,
        url: SEO_BASE_URL,
        name: 'Stuvvy.in',
        description:
          'Coimbatore Home-Style Meal Subscriptions: Daily, Weekly, Monthly, Protein Bowl & 3+1 Meal Pass',
        publisher: {
          '@id': `${SEO_BASE_URL}/#organization`,
        },
        inLanguage: 'en-IN',
      },
    ],
  };
}

/** Build BreadcrumbList JSON-LD for secondary routes. */
export function buildBreadcrumbSchema(items: Array<{ name: string; path: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.path === '/' ? SEO_BASE_URL : `${SEO_BASE_URL}${item.path}`,
    })),
  };
}

/** Subscription OfferCatalog JSON-LD for `/plans`. */
export function getSubscriptionPlansSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'OfferCatalog',
    name: 'Stuvvy Meal Subscription Plans (Coimbatore)',
    url: `${SEO_BASE_URL}/plans`,
    provider: { '@id': `${SEO_BASE_URL}/#organization` },
    itemListElement: [
      {
        '@type': 'Offer',
        name: '1-Day Trial Meal Pack',
        description: 'Same-day Breakfast, Lunch, and Dinner freshly cooked South Indian home-style trial in Coimbatore.',
        price: '149',
        priceCurrency: 'INR',
        availability: 'https://schema.org/InStock',
        url: `${SEO_BASE_URL}/plans`,
      },
      {
        '@type': 'Offer',
        name: 'Weekly Starter Meal Plan (7 Days)',
        description: '7-day flexible home-cooked Breakfast, Lunch & Dinner subscription across 8 Coimbatore neighborhoods.',
        price: '689',
        priceCurrency: 'INR',
        availability: 'https://schema.org/InStock',
        url: `${SEO_BASE_URL}/plans`,
      },
      {
        '@type': 'Offer',
        name: 'Monthly Home Meal Subscription (1 Meal / 2 Meals / 3 Meals)',
        description: 'Monthly homestyle subscription starting ₹1,399 (1 meal/day), ₹1,899 (2 meals/day), and ₹2,499 (all 3 meals/day) with up to 5 pause days that extend validity.',
        price: '1399',
        priceCurrency: 'INR',
        availability: 'https://schema.org/InStock',
        url: `${SEO_BASE_URL}/plans`,
      },
      {
        '@type': 'Offer',
        name: 'STUVVY PRO — Gym & Athlete Protein Bowl Plan (Monthly ₹5,699 • Single Trial ₹237)',
        description: 'Built exclusively for gyms and gym enthusiasts: 24 high-protein chicken, egg, paneer, or soya bowls per month (6 bowls/week with Sunday off or custom rest day) for ₹5,699, or ₹237 per single trial bowl.',
        price: '5699',
        priceCurrency: 'INR',
        availability: 'https://schema.org/InStock',
        url: `${SEO_BASE_URL}/pro`,
      },
      {
        '@type': 'Offer',
        name: 'Stuvvy 3+1 Meal Pass (Pay 3 Months, Get 4th Month Free)',
        description: 'Long-term quarterly meal pass paying for 3 months and unlocking the 4th month completely free.',
        price: '4197',
        priceCurrency: 'INR',
        availability: 'https://schema.org/InStock',
        url: `${SEO_BASE_URL}/plans`,
      },
    ],
  };
}
