import type { Metadata, Viewport } from 'next'
import { SessionGuard } from '@/components/shared/session-guard'
import { LangProvider } from '@/lib/i18n/context'
import localFont from 'next/font/local'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import PWAInstallBanner from '@/components/PWAInstallBanner'
import NativePush from '@/components/NativePush'
import NativeAppFixes from '@/components/NativeAppFixes'
import SnowFall from '@/components/SnowFall'
import CookieBanner from '@/components/CookieBanner'
import ErrorReporter from '@/components/shared/ErrorReporter'
import HalloweenTheme from '@/components/shared/HalloweenTheme'
import '../styles/mobile.css'

const _geist = localFont({ src: '../lib/fonts/geist-latin-wght-normal.woff2', weight: '100 900', display: 'swap' });
const _geistMono = localFont({ src: '../lib/fonts/geist-mono-latin-wght-normal.woff2', weight: '100 900', display: 'swap' });

export const metadata: Metadata = {
  title: {
    default: 'AddFame — Influencer Marketing fără agenție',
    template: '%s | AddFame',
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'AddFame',
  },
  description: 'Conectăm branduri cu influenceri români verificați. Campanii cu micro-influenceri reali, fără agenție.',
  keywords: [
    'influencer marketing', 'marketing influenceri', 'campanii influenceri',
    'influencer marketing Romania', 'platform influenceri Romania',
    'colaborare branduri influenceri', 'micro influenceri Romania',
    'TikTok influenceri', 'Instagram influenceri', 'brand collaboration Romania',
    'publicitate influenceri', 'addfame', 'add fame',
    'influencer marketing platforma', 'campanii tiktok romania',
  ],
  authors: [{ name: 'AddFame', url: 'https://addfame.ro' }],
  creator: 'AddFame',
  metadataBase: new URL('https://addfame.ro'),
  openGraph: {
    type: 'website',
    locale: 'ro_RO',
    url: 'https://addfame.ro',
    siteName: 'AddFame',
    title: 'AddFame — Influencer Marketing fără agenție',
    description: 'Conectăm branduri cu influenceri români verificați. Campanii cu micro-influenceri reali, fără agenție.',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'AddFame — Influencer Marketing Platform' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AddFame — Influencer Marketing fără agenție',
    description: 'Conectăm branduri cu influenceri români verificați. Campanii cu micro-influenceri reali, fără agenție.',
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  formatDetection: { email: false, telephone: false, address: false },
}

export const viewport: Viewport = {
  themeColor: '#f97316',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // Permite env(safe-area-inset-*): butoanele de jos nu mai intră sub bara iPhone-ului.
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ro">
      <head>
        <link rel="apple-touch-icon" href="/apple-icon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="AddFame" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="application-name" content="AddFame" />
      </head>
      <body className="font-sans antialiased">
        <LangProvider>
          <SessionGuard>{children}</SessionGuard>
        </LangProvider>
        <Analytics />
        <PWAInstallBanner />
        <NativePush />
        <NativeAppFixes />
        <SnowFall />
        <CookieBanner />
        <ErrorReporter />
        <HalloweenTheme />
        <script dangerouslySetInnerHTML={{
          __html: `
          if ('serviceWorker' in navigator) {
            window.addEventListener('load', function() {
              navigator.serviceWorker.register('/sw.js')
                .then(function(reg) { console.log('SW registered:', reg.scope); })
                .catch(function(err) { console.log('SW failed:', err); });
            });
          }
        `}} />
      </body>
    </html>
  )
}
