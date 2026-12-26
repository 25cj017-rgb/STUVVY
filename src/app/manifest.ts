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
    background_color: '#FBF7EE',
    theme_color: '#0B261A',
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
        name: 'Meal Plans',
        short_name: 'Plans',
        url: '/plans',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
  };
}
