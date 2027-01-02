import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.proventa.in';

  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/solutions',
          '/solutions/',
          '/portfolio',
          '/sample-dossier',
          '/price',
          '/property-intelligence',
          '/market-intelligence',
          '/location-intelligence',
          '/project-intelligence',
          '/investment-intelligence',
          '/reports',
          '/pricing',
          '/methodology',
          '/contact',
          '/about',
          '/legal',
          '/privacy',
          '/terms',
          '/login',
          '/signup',
        ],
        disallow: ['/dashboard/', '/professional/', '/admin/', '/api/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
