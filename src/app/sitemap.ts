import { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: 'https://stuvvy.in', lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: 'https://stuvvy.in/menu', lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: 'https://stuvvy.in/plans', lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: 'https://stuvvy.in/delivery-areas', lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: 'https://stuvvy.in/partner-with-us', lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: 'https://stuvvy.in/app', lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: 'https://stuvvy.in/about-us', lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: 'https://stuvvy.in/our-team', lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: 'https://stuvvy.in/contact-us', lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: 'https://stuvvy.in/help-and-support', lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: 'https://stuvvy.in/faq', lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: 'https://stuvvy.in/privacy-policy', lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: 'https://stuvvy.in/terms-and-conditions', lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: 'https://stuvvy.in/cancellation-and-refund-policy', lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: 'https://stuvvy.in/shipping-and-delivery-policy', lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
  ];
}
