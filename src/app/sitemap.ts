import { MetadataRoute } from 'next';
import { SEO_BASE_URL } from '@/config/seoConfig';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: SEO_BASE_URL, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${SEO_BASE_URL}/plans`, lastModified: now, changeFrequency: 'daily', priority: 0.95 },
    { url: `${SEO_BASE_URL}/menu`, lastModified: now, changeFrequency: 'daily', priority: 0.95 },
    { url: `${SEO_BASE_URL}/delivery-areas`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SEO_BASE_URL}/partner-with-us`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SEO_BASE_URL}/about-us`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${SEO_BASE_URL}/contact-us`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${SEO_BASE_URL}/faq`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${SEO_BASE_URL}/app`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SEO_BASE_URL}/our-team`, lastModified: now, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${SEO_BASE_URL}/help-and-support`, lastModified: now, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${SEO_BASE_URL}/privacy-policy`, lastModified: now, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${SEO_BASE_URL}/terms-and-conditions`, lastModified: now, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${SEO_BASE_URL}/cancellation-and-refund-policy`, lastModified: now, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${SEO_BASE_URL}/shipping-and-delivery-policy`, lastModified: now, changeFrequency: 'monthly', priority: 0.55 },
  ];
}
