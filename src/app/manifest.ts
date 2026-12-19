import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Stuvvy — Home-Style Meal Subscriptions',
    short_name: 'Stuvvy',
    description:
      'Authentic traditional South Indian home-style meal subscriptions delivered across Coimbatore.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F7F5F0',
    theme_color: '#183B2B',
    orientation: 'portrait-primary',
    categories: ['food', 'lifestyle'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: '3-Day Menu Preview',
        short_name: 'Menu',
        url: '/menu',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Plans & Pricing',
        short_name: 'Plans',
        url: '/plans',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
  };
}
