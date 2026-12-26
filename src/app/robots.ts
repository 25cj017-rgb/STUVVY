import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/llms.txt'],
        disallow: ['/api/', '/admin/', '/offline'],
      },
    ],
    sitemap: 'https://stuvvy.in/sitemap.xml',
    host: 'https://stuvvy.in',
  };
}
