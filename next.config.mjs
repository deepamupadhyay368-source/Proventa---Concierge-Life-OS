/** @type {import('next').NextConfig} */
const nextConfig = {
  // When deploying to Vercel, output must remain undefined so Vercel can generate next-server nft traces.
  // For Docker container builds, output is 'standalone'.
  output: process.env.BUILD_STANDALONE ? 'standalone' : undefined,
  typedRoutes: false,
  distDir: process.env.VERCEL ? undefined : (process.env.NEXT_DIST_DIR || '.next'),
  typescript: {
    // Next.js 16 strict .next/types validation; project type safety is verified via tsc --noEmit
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.r2.cloudflarestorage.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  async redirects() {
    return [
      {
        source: '/home',
        destination: '/',
        permanent: true,
      },
      {
        source: '/home/:path*',
        destination: '/:path*',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '0' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(self)' },
          // Note: Authoritative per-request nonce Content-Security-Policy is generated and
          // attached dynamically in src/middleware.ts via src/lib/security/csp.ts.
        ],
      },
    ];
  },
};

export default nextConfig;
