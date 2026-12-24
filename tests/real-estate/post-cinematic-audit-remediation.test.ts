import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  AHMEDABAD_GANDHINAGAR_LOCALITIES,
  computeLocalityMarketBenchmark,
} from '@/lib/real-estate-intelligence/market-engine';

const mockCheckRateLimitAsync = vi.fn();
const mockFindManyProjects = vi.fn();
const mockFindManyLocalities = vi.fn();

vi.mock('@/lib/real-estate-intelligence/rate-limit', async () => {
  const actual = await vi.importActual<typeof import('@/lib/real-estate-intelligence/rate-limit')>(
    '@/lib/real-estate-intelligence/rate-limit'
  );
  return {
    ...actual,
    checkRateLimitAsync: (...args: unknown[]) => mockCheckRateLimitAsync(...args),
  };
});

vi.mock('@/lib/db', () => ({
  db: {
    project: {
      findMany: (...args: unknown[]) => mockFindManyProjects(...args),
    },
    locality: {
      findMany: (...args: unknown[]) => mockFindManyLocalities(...args),
    },
  },
}));

describe('Post-Cinematic Audit Remediation (AUD-01 through AUD-06)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimitAsync.mockResolvedValue({
      allowed: true,
      remaining: 29,
      limit: 30,
      resetAtEpochMs: Date.now() + 60_000,
    });
    mockFindManyProjects.mockResolvedValue([]);
    mockFindManyLocalities.mockResolvedValue([]);
  });

  describe('AUD-01: POST /api/real-estate/investment/analyze hardening', () => {
    it('rejects malformed JSON with HTTP 400 and rate-limit headers', async () => {
      const { POST } = await import('@/app/api/real-estate/investment/analyze/route');
      const req = new NextRequest('http://localhost/api/real-estate/investment/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      });
      const res = await POST(req);
      expect(res.status).toBe(400);
      expect(res.headers.get('X-RateLimit-Remaining')).toBe('29');
    });

    it('rejects abusive extreme monetary inputs with HTTP 400', async () => {
      const { POST } = await import('@/app/api/real-estate/investment/analyze/route');
      const req = new NextRequest('http://localhost/api/real-estate/investment/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purchasePriceRupees: 999_000_000_000_000,
          monthlyRentRupees: 50_000,
        }),
      });
      const res = await POST(req);
      expect(res.status).toBe(400);
    });

    it('rejects oversized payloads (>16KB) with HTTP 413', async () => {
      const { POST } = await import('@/app/api/real-estate/investment/analyze/route');
      const req = new NextRequest('http://localhost/api/real-estate/investment/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purchasePriceRupees: 10_000_000,
          monthlyRentRupees: 30_000,
          padding: 'x'.repeat(17_000),
        }),
      });
      const res = await POST(req);
      expect(res.status).toBe(413);
    });

    it('enforces rate limit HTTP 429 when exceeded and returns 200 on valid input', async () => {
      const { POST } = await import('@/app/api/real-estate/investment/analyze/route');

      mockCheckRateLimitAsync.mockResolvedValueOnce({
        allowed: false,
        remaining: 0,
        limit: 30,
        resetAtEpochMs: Date.now() + 60_000,
      });
      const limitedReq = new NextRequest('http://localhost/api/real-estate/investment/analyze', {
        method: 'POST',
        body: JSON.stringify({ purchasePriceRupees: 10_000_000, monthlyRentRupees: 30_000 }),
      });
      const limitedRes = await POST(limitedReq);
      expect(limitedRes.status).toBe(429);

      const okReq = new NextRequest('http://localhost/api/real-estate/investment/analyze', {
        method: 'POST',
        body: JSON.stringify({ purchasePriceRupees: 10_000_000, monthlyRentRupees: 30_000 }),
      });
      const okRes = await POST(okReq);
      expect(okRes.status).toBe(200);
      const okJson = await okRes.json();
      expect(okJson.analysis).toBeDefined();
    });
  });

  describe('AUD-03: Market provenance excludes ADMIN_SUBMITTED', () => {
    it('excludes ADMIN_SUBMITTED observations and requires >= 3 VERIFIED/EXTERNALLY_SOURCED records', () => {
      const adminOnly = computeLocalityMarketBenchmark('Shela', 'RESIDENTIAL', [
        {
          locality: 'Shela',
          segment: 'RESIDENTIAL',
          propertyType: 'APARTMENT',
          pricePerSqFtPaise: BigInt(650000),
          transactionCount: 5,
          reportingPeriod: '2026-Q4',
          observationDate: new Date(),
          dataSource: 'Admin Entry',
          methodology: 'Manual',
          verificationStatus: 'ADMIN_SUBMITTED',
        },
        {
          locality: 'Shela',
          segment: 'RESIDENTIAL',
          propertyType: 'APARTMENT',
          pricePerSqFtPaise: BigInt(660000),
          transactionCount: 4,
          reportingPeriod: '2026-Q4',
          observationDate: new Date(),
          dataSource: 'Admin Entry',
          methodology: 'Manual',
          verificationStatus: 'ADMIN_SUBMITTED',
        },
        {
          locality: 'Shela',
          segment: 'RESIDENTIAL',
          propertyType: 'APARTMENT',
          pricePerSqFtPaise: BigInt(670000),
          transactionCount: 6,
          reportingPeriod: '2026-Q4',
          observationDate: new Date(),
          dataSource: 'Admin Entry',
          methodology: 'Manual',
          verificationStatus: 'ADMIN_SUBMITTED',
        },
      ]);
      expect(adminOnly.status).toBe('INSUFFICIENT_DATA');
      expect(adminOnly.observationCount).toBe(0);

      const verifiedAndSourced = computeLocalityMarketBenchmark('Shela', 'RESIDENTIAL', [
        {
          locality: 'Shela',
          segment: 'RESIDENTIAL',
          propertyType: 'APARTMENT',
          pricePerSqFtPaise: BigInt(640000),
          rentalYieldPct: 3.3,
          transactionCount: 2,
          reportingPeriod: '2026-Q3',
          observationDate: new Date('2026-09-01'),
          dataSource: 'IGR Gujarat',
          methodology: 'Deed Median',
          verificationStatus: 'VERIFIED',
        },
        {
          locality: 'Shela',
          segment: 'RESIDENTIAL',
          propertyType: 'APARTMENT',
          pricePerSqFtPaise: BigInt(660000),
          rentalYieldPct: 3.4,
          transactionCount: 3,
          reportingPeriod: '2026-Q4',
          observationDate: new Date('2026-10-15'),
          dataSource: 'IGR Gujarat',
          methodology: 'Deed Median',
          verificationStatus: 'VERIFIED',
        },
        {
          locality: 'Shela',
          segment: 'RESIDENTIAL',
          propertyType: 'APARTMENT',
          pricePerSqFtPaise: BigInt(680000),
          rentalYieldPct: 3.5,
          transactionCount: 2,
          reportingPeriod: '2026-Q4',
          observationDate: new Date('2026-11-01'),
          dataSource: 'NHB Residex',
          methodology: 'Index',
          verificationStatus: 'EXTERNALLY_SOURCED',
        },
      ]);
      expect(verifiedAndSourced.status).toBe('RELIABLE');
      expect(verifiedAndSourced.observationCount).toBe(3);
      expect(verifiedAndSourced.minPriceSqFtPaise).toBe(BigInt(640000));
      expect(verifiedAndSourced.maxPriceSqFtPaise).toBe(BigInt(680000));
    });
  });

  describe('AUD-05: GET /api/projects rate limit, pagination, and governance', () => {
    it('enforces rate limit (429), validates pagination bounds (400), and enforces PUBLISHED filter', async () => {
      const { GET } = await import('@/app/api/projects/route');

      mockCheckRateLimitAsync.mockResolvedValueOnce({
        allowed: false,
        remaining: 0,
        limit: 60,
        resetAtEpochMs: Date.now() + 60_000,
      });
      const rateLimited = await GET(new NextRequest('http://localhost/api/projects'));
      expect(rateLimited.status).toBe(429);

      const badLimit = await GET(new NextRequest('http://localhost/api/projects?limit=500'));
      expect(badLimit.status).toBe(400);

      const validRes = await GET(new NextRequest('http://localhost/api/projects?limit=25&offset=10'));
      expect(validRes.status).toBe(200);
      expect(mockFindManyProjects).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 25,
          skip: 10,
          where: expect.objectContaining({
            isPubliclyVisible: true,
            publicationStatus: 'PUBLISHED',
            canonicalProjectId: null,
          }),
        })
      );
    });
  });

  describe('AUD-02, AUD-04 & AUD-06: CinematicHomepage corridor sync, observed range & error UI', () => {
    it('aligns CORRIDOR_NODES with AHMEDABAD_GANDHINAGAR_LOCALITIES, removes 0.94/1.06 heuristics, and includes retry state', () => {
      const src = fs.readFileSync(
        path.join(process.cwd(), 'src/components/cinematic/CinematicHomepage.tsx'),
        'utf8'
      );
      const validSlugs = new Set(AHMEDABAD_GANDHINAGAR_LOCALITIES.map((l) => l.slug));

      const nodeSlugs = [...src.matchAll(/\{\s*slug:\s*'([^']+)',\s*label:/g)].map((m) => m[1]);
      expect(nodeSlugs.length).toBeGreaterThanOrEqual(8);
      for (const s of nodeSlugs) {
        expect(validSlugs.has(s as (typeof AHMEDABAD_GANDHINAGAR_LOCALITIES)[number]['slug'])).toBe(true);
      }

      expect(src).not.toContain('estMarketLakhs * 0.94');
      expect(src).not.toContain('estMarketLakhs * 1.06');
      expect(src).not.toContain('Sub-Registrar observation(s)');
      expect(src).toContain('minPriceSqFtPaise');
      expect(src).toContain('maxPriceSqFtPaise');
      expect(src).toContain('Sourced market observation(s)');
      expect(src).toContain('Retry Market Feed');
      expect(src).toContain('Not buyer-specific legal advice');
    });
  });
});
