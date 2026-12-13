import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'CS Romania — Comunitatea Counter-Strike România',
    short_name: 'CS Romania',
    description:
      'Portalul comunității Counter-Strike din România: director de servere live și forum comunitar.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#0f1115',
    theme_color: '#f59e0b',
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
