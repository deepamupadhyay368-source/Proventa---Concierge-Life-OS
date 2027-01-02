import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { QueryProvider } from '@/components/providers/query-provider';
import { SessionProvider } from '@/components/providers/session-provider';
import { Toaster } from '@/components/ui/sonner';
import './globals.css';

// Font imports removed to avoid network dependency during build.
// Using system default fonts via CSS.

const sansFont = { variable: '--font-sans' };
const displayFont = { variable: '--font-display' };

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://www.proventa.in'),
  title: {
    default: 'PROVENTA — Institutional Real Estate Value & Risk Intelligence | Gujarat',
    template: '%s | PROVENTA Real Estate Value & Risk Intelligence',
  },
  description:
    'Evidence-backed property valuation intelligence, statutory due-diligence support, collateral screening and investment underwriting for banks, NBFCs, AIFs, IBBI-registered valuers, lawyers and institutional investors across Ahmedabad, Gandhinagar and GIFT City.',
  keywords: [
    'Real estate valuation intelligence Gujarat',
    'Property collateral intelligence Ahmedabad',
    'NBFC property valuation support',
    'Real estate due diligence Gujarat',
    'Commercial property underwriting Ahmedabad',
    'GIFT City property intelligence',
    'Gujarat property transaction intelligence',
    'Institutional real estate portfolio screening',
    'PROVENTA',
    'Gujarat Jantri benchmark',
  ],
  alternates: {
    canonical: 'https://www.proventa.in',
  },
  authors: [{ name: 'PROVENTA Real Estate Value & Risk Intelligence' }],
  creator: 'PROVENTA Real Estate Value & Risk Intelligence',
  publisher: 'PROVENTA Real Estate Value & Risk Intelligence',
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://www.proventa.in',
    siteName: 'PROVENTA Real Estate Value & Risk Intelligence',
    title: 'PROVENTA — Every Property Has a Value. Every Decision Needs Evidence.',
    description:
      'Evidence-backed property valuation, statutory intelligence and investment underwriting across Ahmedabad, Gandhinagar and GIFT City.',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'PROVENTA — Institutional Real Estate Value & Risk Intelligence',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PROVENTA — Real Estate Value & Risk Intelligence',
    description:
      'Every Property Has a Value. Every Decision Needs Evidence. Gujarat institutional real estate intelligence.',
    images: ['/og-image.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
  manifest: '/site.webmanifest',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#0A0E14',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headerStore = await headers();
  const nonce = headerStore.get('x-nonce') ?? undefined;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${sansFont.variable} ${displayFont.variable}`}
    >
      <body className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] antialiased selection:bg-[#C8A96E] selection:text-[#0A0E14]">
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: 'PROVENTA Real Estate Value & Risk Intelligence',
              url: 'https://www.proventa.in',
              areaServed: ['Ahmedabad', 'Gandhinagar', 'GIFT City', 'Gujarat'],
              description:
                'Evidence-backed property valuation, statutory intelligence and institutional real estate underwriting platform.',
            }),
          }}
        />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          forcedTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
          nonce={nonce}
        >
          <SessionProvider>
            <QueryProvider>
              {children}
              <Toaster richColors closeButton position="top-right" />
            </QueryProvider>
          </SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
