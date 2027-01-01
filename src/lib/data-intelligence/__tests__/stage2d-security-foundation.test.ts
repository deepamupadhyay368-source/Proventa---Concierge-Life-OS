import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  checkPostgresRateLimit,
  checkRateLimitAsync,
  cleanupExpiredRateLimitBuckets,
  type PgRateLimitQueryExecutor,
} from '@/lib/real-estate-intelligence/rate-limit';
import {
  getStorageConfig,
  generatePresignedUploadUrl,
  generatePresignedDownloadUrl,
  checkObjectExists,
  deleteStorageObject,
} from '@/lib/storage';

describe('Stage 2D Prompt 1 — Zero-AWS Storage & Security Verification', () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.CLOUDFLARE_ACCOUNT_ID;
    delete process.env.R2_ACCESS_KEY_ID;
    delete process.env.R2_SECRET_ACCESS_KEY;
    delete process.env.R2_BUCKET;
    delete process.env.R2_ENDPOINT;
  });

  afterEach(() => {
    process.env = { ...savedEnv };
    vi.restoreAllMocks();
  });

  it('package.json and next.config.mjs contain zero AWS SDK packages or amazonaws.com references', () => {
    const root = process.cwd();
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const allDeps = [
      ...Object.keys(pkg.dependencies || {}),
      ...Object.keys(pkg.devDependencies || {}),
    ];
    expect(allDeps.filter((d) => d.includes('aws-sdk') || d.startsWith('@aws-'))).toEqual([]);

    const nextCfg = fs.readFileSync(path.join(root, 'next.config.mjs'), 'utf8');
    expect(nextCfg).not.toContain('amazonaws.com');
    expect(nextCfg).not.toContain("'unsafe-eval'");
    expect(nextCfg).toContain("X-Frame-Options");
    expect(nextCfg).toContain("DENY");

    // Authoritative per-request nonce CSP moved to src/lib/security/csp.ts (attached by src/middleware.ts)
    const cspMod = fs.readFileSync(path.join(root, 'src/lib/security/csp.ts'), 'utf8');
    expect(cspMod).toContain("frame-ancestors 'none'");
    expect(cspMod).toContain("object-src 'none'");
  });

  it('rejects any amazonaws.com endpoint via R2_ENDPOINT fail-closed guard', () => {
    process.env.R2_ENDPOINT = 'https://proventa.s3.ap-south-1.amazonaws.com';
    process.env.R2_ACCESS_KEY_ID = 'test-key';
    process.env.R2_SECRET_ACCESS_KEY = 'test-secret';
    process.env.R2_BUCKET = 'proventa-uploads';

    expect(() => getStorageConfig()).toThrow(/PROHIBITED_AWS_ENDPOINT|strictly prohibited/i);
  });

  it('generates valid SigV4 presigned Cloudflare R2 upload & download URLs without AWS SDK', async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = 'acct1234567890';
    process.env.R2_ACCESS_KEY_ID = 'r2_test_access_key';
    process.env.R2_SECRET_ACCESS_KEY = 'r2_test_secret_key';
    process.env.R2_BUCKET = 'proventa-private-vault';

    const up = await generatePresignedUploadUrl({
      key: 'customers/u1/requests/r1/deed.pdf',
      contentType: 'application/pdf',
      expiresInSeconds: 600,
    });
    expect(up.uploadUrl).toContain('https://acct1234567890.r2.cloudflarestorage.com/proventa-private-vault/customers/u1/requests/r1/deed.pdf');
    expect(up.uploadUrl).toContain('X-Amz-Algorithm=AWS4-HMAC-SHA256');
    expect(up.uploadUrl).toContain('X-Amz-Expires=600');
    expect(up.uploadUrl).toContain('X-Amz-Signature=');
    expect(up.uploadUrl).not.toContain('amazonaws.com');

    const dl = await generatePresignedDownloadUrl({
      key: 'customers/u1/requests/r1/deed.pdf',
      filename: 'deed.pdf',
      expiresInSeconds: 300,
    });
    expect(dl.downloadUrl).toContain('response-content-disposition=');
    expect(dl.downloadUrl).toContain('X-Amz-Signature=');

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    expect(await checkObjectExists('customers/u1/requests/r1/deed.pdf')).toBe(true);
    expect(await deleteStorageObject('customers/u1/requests/r1/deed.pdf')).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});

describe('Stage 2D Prompt 1 — Atomic PostgreSQL Distributed Rate Limiter', () => {
  it('enforces shared distributed window across concurrent serverless instances via atomic PG upsert', async () => {
    const store = new Map<string, { count: number; resetAtMs: number }>();

    const mockPg: PgRateLimitQueryExecutor = {
      async $queryRawUnsafe<T>(_sql: string, ...values: unknown[]): Promise<T> {
        const key = String(values[0]);
        const nextReset = Number(values[1]);
        const now = Number(values[2]);
        const cur = store.get(key);
        if (!cur || cur.resetAtMs <= now) {
          const entry = { count: 1, resetAtMs: nextReset };
          store.set(key, entry);
          return [{ count: entry.count, reset_at_ms: BigInt(entry.resetAtMs) }] as unknown as T;
        }
        cur.count += 1;
        return [{ count: cur.count, reset_at_ms: BigInt(cur.resetAtMs) }] as unknown as T;
      },
    };

    const now = 1_766_650_000_000;
    const results = await Promise.all([
      checkRateLimitAsync('invest:10.0.0.1', 3, 60_000, null, now, mockPg),
      checkRateLimitAsync('invest:10.0.0.1', 3, 60_000, null, now, mockPg),
      checkRateLimitAsync('invest:10.0.0.1', 3, 60_000, null, now, mockPg),
      checkRateLimitAsync('invest:10.0.0.1', 3, 60_000, null, now, mockPg),
    ]);

    expect(results.every((r) => r.backend === 'postgres')).toBe(true);
    expect(results.filter((r) => r.allowed).length).toBe(3);
    expect(results.filter((r) => !r.allowed).length).toBe(1);

    // After window expiry, counter resets cleanly
    const afterExpiry = await checkPostgresRateLimit('invest:10.0.0.1', 3, 60_000, now + 61_000, mockPg);
    expect(afterExpiry?.allowed).toBe(true);
    expect(afterExpiry?.remaining).toBe(2);
    expect(afterExpiry?.backend).toBe('postgres');

    // Cleanup helper executes safely
    const mockCleanup: PgRateLimitQueryExecutor = {
      async $queryRawUnsafe<T>(): Promise<T> {
        return [{ deleted_count: 1 }] as unknown as T;
      },
    };
    expect(await cleanupExpiredRateLimitBuckets(now + 61_000, mockCleanup)).toBe(1);
  });
});
