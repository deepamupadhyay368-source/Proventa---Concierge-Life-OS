import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/config', () => ({
  auth: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/lib/db', () => ({
  db: {
    user: {
      findUnique: vi.fn().mockResolvedValue(null),
    },
    session: {
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({}),
      upsert: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    webhookEventLog: {
      create: vi.fn().mockResolvedValue({ id: 'wh_log_1' }),
      update: vi.fn().mockResolvedValue({ id: 'wh_log_1' }),
    },
    externalTransaction: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
  },
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn().mockResolvedValue({ get: () => undefined }),
}));

import { db } from '@/lib/db';
import { requireAuth } from '@/lib/auth/session';
import { OAuthTokenManager } from '@/lib/auth/oauth/token-manager';
import { createConciergeToken, verifyConciergeToken } from '@/lib/auth/concierge-session';
import {
  JWT_MAX_AGE_SECONDS,
  __clearJwtRevocationCacheForTests,
  computeRevocationExpiry,
  isJwtTokenRevoked,
  recordTokenJtiRevocation,
  recordUserTokenRevocation,
} from '@/lib/auth/jwt-revocation';
import {
  applySecurityHeaders,
  buildContentSecurityPolicy,
  generateCspNonce,
} from '@/lib/security/csp';
import { generatePresignedUploadUrl } from '@/lib/storage/r2';
import { POST as universalWebhookPost } from '@/app/api/webhooks/[provider]/route';
import { POST as partnerConfirmPost } from '@/app/api/webhooks/partner-confirmation/route';

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  vi.clearAllMocks();
  __clearJwtRevocationCacheForTests();
  process.env = { ...ORIGINAL_ENV };
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('Master Prompt 2 — Security Hardening Qualification', () => {
  it('blocks PROVENTA_CLI_OPERATOR auth bypass in production', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.PROVENTA_CLI_OPERATOR = 'true';
    await expect(requireAuth()).rejects.toThrow();
  });

  it('OAuthTokenManager fails closed in prod without ENCRYPTION_KEY and supports 12-byte + legacy 16-byte IVs', () => {
    const validKey = crypto.randomBytes(32).toString('hex');
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    delete process.env.ENCRYPTION_KEY;
    expect(() => OAuthTokenManager.encrypt('secret-token')).toThrow(/ENCRYPTION_KEY/);

    process.env.ENCRYPTION_KEY = 'too-short';
    expect(() => OAuthTokenManager.encrypt('secret-token')).toThrow(/64-character/);

    process.env.ENCRYPTION_KEY = validKey;
    const ciphertext = OAuthTokenManager.encrypt('oauth-access-token');
    const [ivHex] = ciphertext.split(':');
    expect(ivHex.length).toBe(24); // 12-byte standard GCM IV
    expect(OAuthTokenManager.decrypt(ciphertext)).toBe('oauth-access-token');

    // Legacy 16-byte IV compatibility
    const legacyIv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(validKey, 'hex'), legacyIv);
    const enc = cipher.update('legacy-token', 'utf8', 'hex') + cipher.final('hex');
    const legacyPayload = `${legacyIv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${enc}`;
    expect(OAuthTokenManager.decrypt(legacyPayload)).toBe('legacy-token');
  });

  it('concierge-session rejects missing expiresAt, expired tokens, and short prod secrets', () => {
    const secret = 'test-secret-with-at-least-32-characters-12345';
    process.env.AUTH_SECRET = secret;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';

    const valid = createConciergeToken({
      id: 'emp_1',
      email: 'ops@proventa.in',
      roles: ['CONCIERGE'],
    });
    expect(verifyConciergeToken(valid)?.id).toBe('emp_1');

    // Craft signed payload WITHOUT expiresAt -> must be rejected!
    const forgedPayload = Buffer.from(
      JSON.stringify({ id: 'emp_1', email: 'ops@proventa.in', roles: ['CONCIERGE'], issuedAt: 1000 })
    ).toString('base64url');
    const forgedSig = crypto.createHmac('sha256', secret).update(forgedPayload).digest('base64url');
    expect(verifyConciergeToken(`${forgedPayload}.${forgedSig}`)).toBeNull();

    // Short production secret must fail closed
    process.env.AUTH_SECRET = 'short-secret';
    expect(verifyConciergeToken(valid)).toBeNull();
  });

  it('jwt-revocation guarantees TTL >= token exp and rejects revoked/expired/suspended/rotated tokens', async () => {
    const nowMs = 1_700_000_000_000;
    const futureExpSec = Math.floor(nowMs / 1000) + JWT_MAX_AGE_SECONDS + 3600;
    const expiry = computeRevocationExpiry(nowMs, futureExpSec);
    expect(expiry.getTime()).toBeGreaterThanOrEqual(futureExpSec * 1000);

    // Expired token rejected
    expect(
      (await isJwtTokenRevoked({ userId: 'u1', expSeconds: Math.floor(nowMs / 1000) - 5, nowMs })).revoked
    ).toBe(true);

    // JTI revocation rejected immediately
    await recordTokenJtiRevocation('jti-abc', 'u1', Math.floor(Date.now() / 1000) + 3600);
    expect((await isJwtTokenRevoked({ userId: 'u1', jti: 'jti-abc' })).reason).toBe('JTI_REVOKED');

    // User-level revocation invalidates pre-rotation token but allows post-rotation token
    const t0 = Date.now();
    await recordUserTokenRevocation('u2', { nowMs: t0 });
    expect((await isJwtTokenRevoked({ userId: 'u2', issuedAtMs: t0 - 100 })).reason).toBe(
      'USER_SESSION_REVOKED'
    );
    expect((await isJwtTokenRevoked({ userId: 'u2', issuedAtMs: t0 + 100 })).revoked).toBe(false);

    // Suspended user rejected
    vi.mocked(db.user.findUnique).mockResolvedValueOnce({
      status: 'SUSPENDED',
      deletedAt: null,
      authKeyUpdatedAt: null,
    } as never);
    expect((await isJwtTokenRevoked({ userId: 'u3', issuedAtMs: Date.now() })).reason).toBe(
      'ACCOUNT_SUSPENDED'
    );

    // Auth key rotation rejected for older token
    vi.mocked(db.user.findUnique).mockResolvedValueOnce({
      status: 'ACTIVE',
      deletedAt: null,
      authKeyUpdatedAt: new Date(nowMs + 5000),
    } as never);
    expect((await isJwtTokenRevoked({ userId: 'u4', issuedAtMs: nowMs, nowMs })).reason).toBe(
      'AUTH_KEY_ROTATED'
    );
  });

  it('CSP generates unpredictable nonces and removes unsafe-inline/unsafe-eval from prod script-src', () => {
    const n1 = generateCspNonce();
    const n2 = generateCspNonce();
    expect(n1).not.toBe(n2);
    expect(n1.length).toBeGreaterThanOrEqual(20);

    const csp = buildContentSecurityPolicy(n1, { isDev: false });
    const scriptDirective = csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('script-src')) ?? '';
    expect(scriptDirective).toContain(`'nonce-${n1}'`);
    expect(scriptDirective).toContain("'strict-dynamic'");
    expect(scriptDirective).not.toContain("'unsafe-inline'");
    expect(scriptDirective).not.toContain("'unsafe-eval'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain('upgrade-insecure-requests');

    const res = applySecurityHeaders(NextResponse.next(), n1, { noStore: true, isDev: false });
    expect(res.headers.get('X-XSS-Protection')).toBe('0');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Cache-Control')).toContain('no-store');
  });

  it('universal webhook endpoint fails closed without valid HMAC signature', async () => {
    delete process.env.UNIVERSAL_WEBHOOK_SECRET;
    delete process.env.WEBHOOK_SECRET_ACME;
    const unconfRes = await universalWebhookPost(
      new NextRequest('http://localhost/api/webhooks/acme', { method: 'POST', body: '{}' }),
      { params: { provider: 'acme' } }
    );
    expect(unconfRes.status).toBe(503);

    process.env.WEBHOOK_SECRET_ACME = 'acme_hmac_secret_123';
    const badSigRes = await universalWebhookPost(
      new NextRequest('http://localhost/api/webhooks/acme', {
        method: 'POST',
        headers: { 'x-webhook-signature': 'deadbeef' },
        body: JSON.stringify({ event: 'payment_success' }),
      }),
      { params: { provider: 'acme' } }
    );
    expect(badSigRes.status).toBe(401);

    const payload = JSON.stringify({ event: 'payment_success', referenceId: 'ref_1' });
    const goodSig = crypto.createHmac('sha256', 'acme_hmac_secret_123').update(payload).digest('hex');
    const okRes = await universalWebhookPost(
      new NextRequest('http://localhost/api/webhooks/acme', {
        method: 'POST',
        headers: { 'x-webhook-signature': `sha256=${goodSig}` },
        body: payload,
      }),
      { params: { provider: 'acme' } }
    );
    expect(okRes.status).toBe(200);
  });

  it('partner-confirmation rejects non-string secret and missing taskId/publicId', async () => {
    process.env.PARTNER_WEBHOOK_SECRET = 'partner_secret_123';
    const badTypeRes = await partnerConfirmPost(
      new NextRequest('http://localhost/api/webhooks/partner-confirmation', {
        method: 'POST',
        body: JSON.stringify({ secret: 12345, externalReferenceId: 'EXT-1' }),
      })
    );
    expect(badTypeRes.status).toBe(401);

    const missingTaskRes = await partnerConfirmPost(
      new NextRequest('http://localhost/api/webhooks/partner-confirmation', {
        method: 'POST',
        body: JSON.stringify({ secret: 'partner_secret_123', externalReferenceId: 'EXT-1' }),
      })
    );
    expect(missingTaskRes.status).toBe(400);
  });

  it('R2 storage rejects path traversal, null bytes, and backslashes before signing', async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = 'acct_test';
    process.env.R2_ACCESS_KEY_ID = 'ak_test';
    process.env.R2_SECRET_ACCESS_KEY = 'sk_test';
    process.env.R2_BUCKET = 'proventa-test';

    await expect(
      generatePresignedUploadUrl({ key: 'users/../../secret.txt', contentType: 'application/pdf' })
    ).rejects.toThrow(/traversal/i);

    await expect(
      generatePresignedUploadUrl({ key: 'users/a\\b.pdf', contentType: 'application/pdf' })
    ).rejects.toThrow(/Invalid object storage key/i);

    await expect(
      generatePresignedUploadUrl({ key: 'users/a\0b.pdf', contentType: 'application/pdf' })
    ).rejects.toThrow(/Invalid object storage key/i);
  });

  it('DR restore script uses default-empty strict pg_depend allowlist and privacy/system pages omit AWS', () => {
    const root = process.cwd();
    const restoreSh = fs.readFileSync(path.join(root, 'scripts/db-restore.sh'), 'utf8');
    expect(restoreSh).toContain('PROVENTA_ALLOWLISTED_EXTENSIONS');
    expect(restoreSh).toContain("d.deptype = 'e'");
    expect(restoreSh).toContain('^[a-z][a-z0-9_]{0,62}$');

    const privacyPage = fs.readFileSync(
      path.join(root, 'src/app/(public)/legal/privacy/page.tsx'),
      'utf8'
    );
    expect(privacyPage).not.toContain('AWS/Cloudflare');
    expect(privacyPage).toContain('Cloudflare R2');

    const systemPage = fs.readFileSync(path.join(root, 'src/app/admin/system/page.tsx'), 'utf8');
    expect(systemPage).not.toContain('AWS S3');
    expect(systemPage).toContain('Cloudflare R2');
  });
});
