import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { auth } from '@/lib/auth/config';
import { sanitizeCallbackPath } from '@/lib/auth/callback-url';
import {
  CSP_NONCE_HEADER,
  applySecurityHeaders,
  buildContentSecurityPolicy,
  generateCspNonce,
} from '@/lib/security/csp';

// Public routes — no auth needed
const PUBLIC_ROUTES = [
  '/',
  '/price',
  '/property-intelligence',
  '/location-intelligence',
  '/project-intelligence',
  '/investment-intelligence',
  '/reports',
  '/pricing',
  '/about',
  '/methodology',
  '/login',
  '/signup',
  '/forgot-password',
  '/privacy',
  '/terms',
  '/industrial',
  '/services',
  '/service-areas',
  '/join',
  '/partners',
  '/societies',
  '/refund-policy',
  '/how-it-works',
  '/membership',
  '/membership/checkout',
  '/faq',
  '/contact',
  '/businesses',
  '/business/register',
  '/listings',
  '/for-businesses',
  '/enquiries/new',
  '/guidelines',
  '/what-we-handle',
  '/wave1',
  '/legal',
  '/cookie-policy',
  '/refund-cancellation',
  '/cancellation-policy',
  '/ai-concierge-disclosure',
  '/data-rights',
  '/concierge-terms',
  '/third-party-disclosure',
  '/trust',
  '/sign-in',
  '/sign-up',
  '/verify',
  '/reset-password',
  '/recover-passkey',
  '/register-details',
  '/demo',
  '/categories',
  '/for-buyers',
  '/for-suppliers',
  '/supplier/register',
  '/onboarding/business',
  '/showcase',
  '/pilot/pacifica',
  '/market-intelligence',
  '/property-os',
  '/solutions',
  '/portfolio',
  '/sample-dossier',
  '/partner/login',
  '/partner/signup',
  '/partner/dashboard',
];

const AUTH_ROUTES = ['/sign-in', '/sign-up', '/forgot-password', '/reset-password', '/login', '/signup'];

export default auth(async (req) => {
  const { nextUrl, auth: session } = req as NextRequest & {
    auth: { user?: { id?: string; roles?: string[] } } | null;
  };
  const pathname = nextUrl.pathname;
  const isLoggedIn = !!session?.user?.id;
  const userRoles: string[] = (session?.user as { roles?: string[] } | undefined)?.roles ?? [];

  // Per-request cryptographic CSP nonce propagated to Server Components & response headers
  const nonce = generateCspNonce();
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set(CSP_NONCE_HEADER, nonce);
  requestHeaders.set('Content-Security-Policy', buildContentSecurityPolicy(nonce));

  const isSensitiveNoStore =
    pathname.startsWith('/api/') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/concierge') ||
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/buyer/') ||
    pathname.startsWith('/supplier/');

  const nextWithSecurity = () =>
    applySecurityHeaders(
      NextResponse.next({ request: { headers: requestHeaders } }),
      nonce,
      { noStore: isSensitiveNoStore }
    );
  const redirectWithSecurity = (url: URL) =>
    applySecurityHeaders(NextResponse.redirect(url), nonce, { noStore: true });
  const jsonWithSecurity = (body: unknown, init?: ResponseInit) =>
    applySecurityHeaders(NextResponse.json(body, init), nonce, { noStore: true });

  // Direct route aliases & redirects
  if (pathname === '/onboarding') {
    const search = nextUrl.search;
    return redirectWithSecurity(new URL(`/onboarding/business${search}`, nextUrl));
  }

  if (pathname === '/register' || pathname === '/sign-up') {
    const search = nextUrl.search;
    return redirectWithSecurity(new URL(`/signup${search}`, nextUrl));
  }

  if (pathname === '/sign-in') {
    const search = nextUrl.search;
    return redirectWithSecurity(new URL(`/login${search}`, nextUrl));
  }

  if (pathname === '/register-details') {
    return redirectWithSecurity(new URL(isLoggedIn ? '/dashboard' : '/login', nextUrl));
  }

  const isPublicGetApi =
    req.method === 'GET' &&
    (pathname.startsWith('/api/categories') ||
      (pathname.startsWith('/api/businesses') && nextUrl.searchParams.get('mine') !== 'true') ||
      pathname.startsWith('/api/listings') ||
      pathname.startsWith('/api/supplier/storefront') ||
      pathname.startsWith('/api/supplier/discovery') ||
      pathname === '/api/business/subscription' ||
      pathname === '/api/procurement/pilot/pacifica' ||
      pathname === '/api/procurement/catalogue' ||
      pathname === '/api/real-estate/registry' ||
      pathname === '/api/real-estate/market' ||
      pathname === '/api/real-estate/projects/compare' ||
      pathname === '/api/projects' ||
      pathname.startsWith('/api/projects/') ||
      pathname === '/api/institutional/sample-dossier');

  const isPublicRealEstateComputeApi =
    req.method === 'POST' &&
    (pathname === '/api/real-estate/investment/analyze' ||
      pathname === '/api/real-estate/projects/compare' ||
      pathname === '/api/institutional/sample-dossier' ||
      pathname === '/api/institutional/demo-request');

  const isPublic =
    PUBLIC_ROUTES.some((r) => pathname === r) ||
    pathname === '/solutions' ||
    pathname.startsWith('/solutions/') ||
    pathname === '/project-intelligence' ||
    pathname.startsWith('/project-intelligence/') ||
    pathname.startsWith('/price') ||
    pathname.startsWith('/api/price') ||
    pathname.startsWith('/home') ||
    pathname.startsWith('/api/home') ||
    pathname.startsWith('/partner') ||
    pathname.startsWith('/api/partner') ||
    pathname.startsWith('/suppliers/') ||
    (pathname.startsWith('/business/') && !pathname.startsWith('/business/dashboard')) ||
    pathname.startsWith('/businesses') ||
    pathname.startsWith('/listings') ||
    pathname.startsWith('/for-businesses') ||
    pathname.startsWith('/guidelines') ||
    isPublicGetApi ||
    isPublicRealEstateComputeApi ||
    pathname.startsWith('/legal') ||
    pathname.startsWith('/api/legal') ||
    pathname.startsWith('/membership') ||
    pathname.startsWith('/api/membership') ||
    pathname === '/concierge/sign-in' ||
    pathname.startsWith('/api/concierge/auth') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/requests/parse-intent') ||
    pathname.startsWith('/api/health') ||
    pathname.startsWith('/api/webhooks') ||
    pathname.startsWith('/api/wave1') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/services') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/robots.txt') ||
    pathname.startsWith('/sitemap.xml') ||
    pathname.startsWith('/site.webmanifest');

  const isAuthRoute = AUTH_ROUTES.some((r) => pathname.startsWith(r));
  const conciergeToken = req.cookies.get('proventa_concierge_session')?.value;

  if (isAuthRoute && isLoggedIn) {
    const callbackUrl = nextUrl.searchParams.get('callbackUrl');
    if (callbackUrl) {
      const safePath = sanitizeCallbackPath(callbackUrl, nextUrl.origin);
      return redirectWithSecurity(new URL(safePath, nextUrl.origin));
    }
    const defaultDashboard = userRoles.includes('SUPPLIER')
      ? '/supplier/dashboard'
      : userRoles.includes('BUYER')
        ? '/buyer/dashboard'
        : '/dashboard';
    return redirectWithSecurity(new URL(defaultDashboard, nextUrl));
  }

  // Concierge employee sign-in page handling
  if (pathname === '/concierge/sign-in') {
    if (
      conciergeToken ||
      (isLoggedIn &&
        userRoles.some((r) =>
          ['CONCIERGE', 'SENIOR_CONCIERGE', 'CONCIERGE_MANAGER', 'ADMIN', 'FOUNDER', 'SUPER_ADMIN'].includes(r),
        ))
    ) {
      return redirectWithSecurity(new URL('/concierge/tasks', nextUrl));
    }
    return nextWithSecurity();
  }

  // Special handling for admin routes
  if (pathname === '/admin/login') {
    if (isLoggedIn && userRoles.some((r) => ['SUPER_ADMIN', 'FOUNDER', 'ADMIN', 'MODERATOR'].includes(r))) {
      return redirectWithSecurity(new URL('/admin/overview', nextUrl));
    }
    return nextWithSecurity();
  }

  // Allow public routes
  if (isPublic) return nextWithSecurity();

  // Admin route protection: strictly for SUPER_ADMIN, FOUNDER, ADMIN, MODERATOR
  if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
    if (!isLoggedIn) {
      if (pathname.startsWith('/api/')) {
        return jsonWithSecurity(
          { error: 'Admin authentication required', code: 'UNAUTHORIZED' },
          { status: 401 },
        );
      }
      const adminLoginUrl = new URL('/admin/login', nextUrl);
      adminLoginUrl.searchParams.set('callbackUrl', pathname);
      return redirectWithSecurity(adminLoginUrl);
    }
    const isFounderOrAdmin = userRoles.some((r) =>
      ['SUPER_ADMIN', 'FOUNDER', 'ADMIN', 'MODERATOR'].includes(r),
    );
    if (!isFounderOrAdmin) {
      if (pathname.startsWith('/api/')) {
        return jsonWithSecurity(
          { error: 'Forbidden: Admin / Moderator privileges required', code: 'FORBIDDEN' },
          { status: 403 },
        );
      }
      return redirectWithSecurity(new URL('/admin/login?error=Unauthorized', nextUrl));
    }
  }

  // Concierge operations portal protection: separate employee session required
  const isConciergeRoute = pathname.startsWith('/concierge') || pathname.startsWith('/concierge-ops');
  if (isConciergeRoute) {
    const isEmployeeRole = userRoles.some((r) =>
      ['SUPER_ADMIN', 'FOUNDER', 'ADMIN', 'CONCIERGE_MANAGER', 'SENIOR_CONCIERGE', 'CONCIERGE', 'FINANCE', 'SUPPORT'].includes(r),
    );
    const hasConciergeAuth = Boolean(conciergeToken) || (isLoggedIn && isEmployeeRole);

    if (!hasConciergeAuth) {
      if (pathname.startsWith('/api/concierge')) {
        return jsonWithSecurity(
          { error: 'Concierge authentication required. Please sign in to the Concierge Desk.', code: 'UNAUTHORIZED' },
          { status: 401 },
        );
      }
      const conciergeSignInUrl = new URL('/concierge/sign-in', nextUrl);
      conciergeSignInUrl.searchParams.set('callbackUrl', pathname);
      return redirectWithSecurity(conciergeSignInUrl);
    }
  }

  // Require authentication for other protected routes
  if (!isLoggedIn) {
    if (pathname.startsWith('/api/')) {
      return jsonWithSecurity(
        { error: 'Authentication required. Please sign in.', code: 'UNAUTHORIZED' },
        { status: 401 },
      );
    }
    const signInUrl = new URL('/login', nextUrl);
    signInUrl.searchParams.set('callbackUrl', pathname);
    return redirectWithSecurity(signInUrl);
  }

  // Authenticated users proceed cleanly to their requested route (removed legacy /register-details 404 redirect)

  return nextWithSecurity();
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
