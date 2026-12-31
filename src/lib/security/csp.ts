import type { NextResponse } from 'next/server';

/**
 * PROVENTA — Per-Request Nonce Content Security Policy & Web Security Headers
 *
 * - Scripts: `'nonce-<per-request>' 'strict-dynamic'` (NO `'unsafe-inline'` in `script-src`).
 *   Legacy host allowlist (`https://checkout.razorpay.com https://accounts.google.com`)
 *   is retained as a fallback for older browsers that ignore `'strict-dynamic'`.
 * - Styles: `'unsafe-inline'` is explicitly retained ONLY for `style-src` because
 *   Tailwind/Framer Motion/Radix UI/Sonner inject dynamic inline style attributes.
 * - `X-XSS-Protection: 0` disables the deprecated legacy browser XSS auditor per OWASP.
 * - Sensitive API and authenticated routes receive `Cache-Control: no-store, max-age=0`.
 */

export const CSP_NONCE_HEADER = 'x-nonce';

export function generateCspNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  // Edge- & Node-compatible base64 encoding without Node Buffer dependency
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

export interface BuildCspOptions {
  isDev?: boolean;
}

export function buildContentSecurityPolicy(
  nonce: string,
  options: BuildCspOptions = {}
): string {
  const isDev = options.isDev ?? process.env.NODE_ENV !== 'production';
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...(isDev ? ["'unsafe-eval'"] : []),
    'https://checkout.razorpay.com',
    'https://accounts.google.com',
  ].join(' ');

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://*.r2.cloudflarestorage.com https://lh3.googleusercontent.com https://images.unsplash.com",
    "connect-src 'self' https://api.razorpay.com https://accounts.google.com",
    "frame-src 'self' https://api.razorpay.com https://accounts.google.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(!isDev ? ['upgrade-insecure-requests'] : []),
  ];

  return directives.join('; ');
}

export interface ApplySecurityHeaderOptions {
  noStore?: boolean;
  isDev?: boolean;
}

export function applySecurityHeaders<T extends NextResponse>(
  response: T,
  nonce: string,
  options: ApplySecurityHeaderOptions = {}
): T {
  const csp = buildContentSecurityPolicy(nonce, { isDev: options.isDev });

  response.headers.set('Content-Security-Policy', csp);
  response.headers.set(CSP_NONCE_HEADER, nonce);
  if (!response.headers.has('X-Request-Id')) {
    response.headers.set('X-Request-Id', crypto.randomUUID());
  }
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-XSS-Protection', '0');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Strict-Transport-Security',
    'max-age=63072000; includeSubDomains; preload'
  );
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(self), geolocation=(self)'
  );

  if (options.noStore && !response.headers.has('Cache-Control')) {
    response.headers.set('Cache-Control', 'no-store, max-age=0');
    response.headers.set('Pragma', 'no-cache');
  }

  return response;
}
