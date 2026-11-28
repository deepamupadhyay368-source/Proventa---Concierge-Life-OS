/**
 * PROVENTA — P0 Authenticated Navigation & Valuation Engine Regression Test
 *
 * Verifies all 15 authenticated navigation scenarios across:
 *   /dashboard, /price (Valuation Engine), /property-intelligence,
 *   /market-intelligence, /project-intelligence, /investment-intelligence,
 *   page refresh, new tab direct navigation, mobile drawer, sign-out,
 *   and unauthenticated server-side protection.
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3106 node tests/e2e/p0-authenticated-nav-valuation.spec.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const repoRoot = process.cwd();

// Load .env.staging.local if DATABASE_URL not already present
if (!process.env.DATABASE_URL) {
  const envPath = path.join(repoRoot, '.env.staging.local');
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx === -1) continue;
      const key = trimmed.slice(0, idx).trim();
      let val = trimmed.slice(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

const { chromium } = require(path.join(repoRoot, 'node_modules', 'playwright'));

const BASE_URL = (process.env.BASE_URL || 'http://127.0.0.1:3106').replace(/\/$/, '');
const REPRO_MODE = process.env.REPRO_BUG === '1';

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function inspectHeader(page, label) {
  const info = await page.evaluate(() => {
    const header = document.querySelector('header');
    const text = header ? header.innerText : '';
    const loginLinks = header ? header.querySelectorAll('a[href="/login"]').length : 0;
    const signupLinks = header ? header.querySelectorAll('a[href="/signup"]').length : 0;
    const hasSignInText = /\bSign In\b/i.test(text);
    const hasGetStartedText = /\bGet Started\b/i.test(text);
    const hasSignOutText = /\bSign Out\b/i.test(text);
    const hasAccountControl =
      /\bDashboard\b/i.test(text) ||
      /\bMember Workspace\b/i.test(text) ||
      hasSignOutText;
    return {
      url: window.location.pathname,
      loginLinks,
      signupLinks,
      hasSignInText,
      hasGetStartedText,
      hasSignOutText,
      hasAccountControl,
      headerText: text.replace(/\s+/g, ' ').trim(),
    };
  });
  console.log(`[HEADER ${label}]`, JSON.stringify({
    url: info.url,
    loginLinks: info.loginLinks,
    signupLinks: info.signupLinks,
    hasSignInText: info.hasSignInText,
    hasGetStartedText: info.hasGetStartedText,
    hasSignOutText: info.hasSignOutText,
    hasAccountControl: info.hasAccountControl,
  }));
  return info;
}

async function assertAuthenticatedHeader(page, label, expectedNamePart) {
  const info = await inspectHeader(page, label);
  assert(info.loginLinks === 0 && !info.hasSignInText, `[${label}] Sign In reappeared in header! (${info.headerText})`);
  assert(info.signupLinks === 0 && !info.hasGetStartedText, `[${label}] Get Started reappeared in header! (${info.headerText})`);
  assert(info.hasAccountControl, `[${label}] Authenticated account controls missing in header! (${info.headerText})`);
  if (expectedNamePart && !label.includes('DASHBOARD')) {
    assert(
      info.headerText.toLowerCase().includes(expectedNamePart.toLowerCase()) || info.hasSignOutText,
      `[${label}] Expected user profile/Sign Out control in header (${info.headerText})`
    );
  }
}

async function main() {
  let prisma = null;
  let ephemeralUser = null;
  let email = process.env.TEST_EMAIL || '';
  let password = process.env.TEST_PASSWORD || '';
  const displayName = 'P0 Nav Auditor';

  if (!email || !password) {
    const { PrismaClient } = require(path.join(repoRoot, 'node_modules', '@prisma', 'client'));
    const bcrypt = require(path.join(repoRoot, 'node_modules', 'bcryptjs'));
    prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
    const ts = Date.now();
    email = `p0-nav-e2e-${ts}@proventa.test`;
    password = `ProventaNav!${ts}`;
    const passHash = await bcrypt.hash(password, 10);
    ephemeralUser = await prisma.user.create({
      data: {
        email,
        name: displayName,
        passwordHash: passHash,
        status: 'ACTIVE',
      },
    });
    console.log('[SETUP] Created ephemeral staging user:', email);
  }

  let browser = null;
  try {
    try {
      browser = await chromium.launch({ headless: true, channel: 'chrome' });
    } catch {
      browser = await chromium.launch({ headless: true, channel: 'msedge' });
    }

    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    // 1. Sign in with existing account
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await page.fill('input[type="email"], input[name="email"]', email);
    await page.fill('input[type="password"], input[name="password"]', password);
    await Promise.all([
      page.waitForURL((u) => u.pathname.startsWith('/dashboard'), { timeout: 25000 }),
      page.click('button[type="submit"]'),
    ]);
    await page.waitForLoadState('networkidle');
    console.log('[1] Signed in successfully ->', page.url());

    // Verify /api/auth/session endpoint
    const sessionCheck1 = await page.evaluate(async () => {
      const r = await fetch('/api/auth/session');
      return { status: r.status, body: await r.json() };
    });
    assert(sessionCheck1.status === 200 && sessionCheck1.body?.user?.email === email, 'Session endpoint did not return authenticated user');
    console.log('[SESSION] /api/auth/session -> 200', sessionCheck1.body.user.email);

    // 2. Dashboard displays authenticated header
    await assertAuthenticatedHeader(page, '2-DASHBOARD');

    // 3. Click Valuation Engine (/price)
    const valLink = page.locator('a[href="/price"]').first();
    await valLink.waitFor({ state: 'visible', timeout: 10000 });
    await Promise.all([
      page.waitForURL((u) => u.pathname === '/price', { timeout: 15000 }),
      valLink.click(),
    ]);
    await page.waitForLoadState('networkidle');
    console.log('[3] Navigated to Valuation Engine ->', page.url());

    if (REPRO_MODE) {
      const reproInfo = await inspectHeader(page, 'REPRO-PRICE');
      console.log('[REPRO RESULT] Bug reproduced (Sign In visible while authenticated):', reproInfo.hasSignInText && reproInfo.loginLinks > 0);
      if (reproInfo.hasSignInText || reproInfo.loginLinks > 0) {
        console.log('=== P0 BUG REPRODUCED SUCCESSFULLY ===');
        return;
      }
      throw new Error('Expected to reproduce bug in REPRO_MODE, but Sign In was not present');
    }

    // 4 & 5. Confirm Sign In does not reappear & user profile controls visible
    await assertAuthenticatedHeader(page, '4-PRICE-VALUATION', 'P0');

    // 6. Navigate back to Dashboard
    const dashLink = page.locator('header a[href="/dashboard"]').first();
    await dashLink.waitFor({ state: 'visible', timeout: 10000 });
    await Promise.all([
      page.waitForURL((u) => u.pathname === '/dashboard', { timeout: 15000 }),
      dashLink.click(),
    ]);
    await page.waitForLoadState('networkidle');
    await assertAuthenticatedHeader(page, '6-BACK-DASHBOARD');

    // 7-10. Navigate across Intelligence modules
    for (const [stepNum, routePath, label] of [
      [7, '/property-intelligence', '7-PROPERTY-INTEL'],
      [8, '/market-intelligence', '8-MARKET-INTEL'],
      [9, '/project-intelligence', '9-PROJECT-INTEL'],
      [10, '/investment-intelligence', '10-INVESTMENT-INTEL'],
    ]) {
      await page.goto(`${BASE_URL}${routePath}`, { waitUntil: 'networkidle' });
      await assertAuthenticatedHeader(page, label, 'P0');
      console.log(`[${stepNum}] Verified authenticated header on ${routePath}`);
    }

    // 11. Refresh Valuation Engine page
    await page.goto(`${BASE_URL}/price`, { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    await assertAuthenticatedHeader(page, '11-PRICE-REFRESH', 'P0');

    // 12. Open /price directly in a new browser tab while authenticated
    const newTab = await context.newPage();
    await newTab.goto(`${BASE_URL}/price`, { waitUntil: 'networkidle' });
    await assertAuthenticatedHeader(newTab, '12-PRICE-NEW-TAB', 'P0');
    await newTab.close();

    // 13. Verify authenticated navigation on mobile (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    await page.click('button[aria-label="Toggle navigation menu"]');
    await page.waitForTimeout(300);
    await assertAuthenticatedHeader(page, '13-PRICE-MOBILE-DRAWER', 'P0');
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    assert(!mobileOverflow, 'Mobile horizontal overflow detected on /price');
    console.log('[13] Mobile authenticated drawer verified (overflowX: false)');

    // 14. Sign out and confirm public navigation returns
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(200);
    await Promise.all([
      page.waitForURL((u) => u.pathname.startsWith('/login'), { timeout: 20000 }),
      page.locator('header button:has-text("Sign Out")').first().click(),
    ]);
    await page.goto(`${BASE_URL}/price`, { waitUntil: 'networkidle' });
    const loggedOutHeader = await inspectHeader(page, '14-PRICE-SIGNED-OUT');
    assert(loggedOutHeader.loginLinks > 0 && loggedOutHeader.hasSignInText, 'Public Sign In link did not return after sign out');
    assert(loggedOutHeader.signupLinks > 0 && loggedOutHeader.hasGetStartedText, 'Public Get Started link did not return after sign out');
    const sessionAfterLogout = await page.evaluate(async () => {
      const r = await fetch('/api/auth/session');
      return { status: r.status, body: await r.json() };
    });
    assert(!sessionAfterLogout.body?.user, 'Session still present after sign out');
    console.log('[14] Sign out verified -> public navigation restored & session cleared');

    // 15. Attempt to access protected routes without authentication
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
    assert(new URL(page.url()).pathname.startsWith('/login'), `Expected redirect to /login for unauthenticated /dashboard, got ${page.url()}`);
    const protectedApiStatus = await page.evaluate(async () => {
      const r = await fetch('/api/real-estate/property-os');
      return r.status;
    });
    assert(protectedApiStatus === 401, `Expected 401 on unauthenticated /api/real-estate/property-os, got ${protectedApiStatus}`);
    console.log('[15] Server-side route & API protection verified (/dashboard -> /login, /api/real-estate/property-os -> 401)');

    await context.close();
    console.log('\n=== ALL 15 P0 AUTHENTICATED NAVIGATION & VALUATION ENGINE CHECKS PASSED ===');
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (prisma && ephemeralUser) {
      await prisma.user.deleteMany({ where: { id: ephemeralUser.id } }).catch(() => {});
      await prisma.$disconnect();
      console.log('[CLEANUP] Ephemeral staging user removed.');
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
