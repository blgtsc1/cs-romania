import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/src/components/Providers';
import { AppShell } from '@/src/components/AppShell';
import {
  ENTITY_LINKS,
  SAME_AS_URLS,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from '@/lib/site-config';

export const viewport: Viewport = {
  themeColor: '#1e1e1e',
  width: 'device-width',
  initialScale: 1,
};

const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || '';
const bingVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION || '';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'CS Romania — Comunitatea Counter-Strike România',
    template: '%s | CS Romania',
  },
  description: SITE_DESCRIPTION,
  keywords: [
    'CS Romania',
    'Counter-Strike 1.6 Romania',
    'servere CS 1.6',
    'servere CS2 Romania',
    'TeamSpeak 3 Romania',
    'AMX Mod X',
    'ReHLDS',
    'ReAPI',
    'forum Counter-Strike Romania',
    'csromania.online',
  ],
  alternates: {
    canonical: `${SITE_URL}/`,
    types: {
      'application/rss+xml': `${SITE_URL}/rss.xml`,
    },
  },
  openGraph: {
    title: 'CS Romania — Comunitatea Counter-Strike România',
    description:
      'Director live de servere CS 1.6, CS2 și TeamSpeak 3, forum tehnic AMX Mod X & ReHLDS și status rețea.',
    url: `${SITE_URL}/`,
    siteName: SITE_NAME,
    locale: 'ro_RO',
    type: 'website',
    images: [
      {
        url: `${SITE_URL}/images/hero-arena.jpg`,
        width: 1280,
        height: 720,
        alt: 'CS Romania — Comunitatea Counter-Strike din România',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CS Romania — Comunitatea Counter-Strike România',
    description:
      'Director live de servere CS 1.6, CS2 și TeamSpeak 3 și forum AMX Mod X & ReHLDS.',
    images: [`${SITE_URL}/images/hero-arena.jpg`],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  verification: {
    google: googleVerification || undefined,
    other: bingVerification ? { 'msvalidate.01': bingVerification } : undefined,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: SITE_NAME,
  },
  icons: {
    icon: '/icon.svg',
    apple: '/apple-touch-icon.png',
  },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/pwa-512x512.png`,
      description: SITE_DESCRIPTION,
      sameAs: [...SAME_AS_URLS],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: 'ro-RO',
      publisher: { '@id': `${SITE_URL}/#organization` },
      sameAs: [...SAME_AS_URLS],
      potentialAction: {
        '@type': 'SearchAction',
        target: `${SITE_URL}/cauta?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${SITE_URL}/#app`,
      name: SITE_NAME,
      applicationCategory: 'GameApplication',
      operatingSystem: 'Web, PWA',
      url: SITE_URL,
      codeRepository: ENTITY_LINKS.githubRepo,
      license: 'https://opensource.org/licenses/MIT',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'EUR',
      },
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ro"
      data-theme="tactical-dark"
      className="dark"
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
