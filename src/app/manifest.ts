import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Stuvvy — Home-Style Meal Subscriptions',
    short_name: 'Stuvvy',
    description:
      'Authentic traditional South Indian home-style meal subscriptions delivered across Coimbatore.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F7F5F0',
    theme_color: '#183B2B',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/STUVVY-LOGO.jpeg',
        sizes: '192x192',
        type: 'image/jpeg',
        purpose: 'any',
      },
      {
        src: '/STUVVY-LOGO.jpeg',
        sizes: '512x512',
        type: 'image/jpeg',
        purpose: 'maskable',
      },
    ],
  };
}
