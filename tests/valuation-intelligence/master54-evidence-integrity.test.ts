import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  runSalesComparisonEngine,
  type ComparablePropertyRecord,
} from '@/lib/valuation-intelligence/engines/sales-comparison-engine';

/**
 * Master 5.4 — Valuation Evidence Integrity Regression Tests
 *
 * All comparable records below are explicitly synthetic test fixtures isolated
 * inside tests/ and must NEVER be imported by production application code.
 */
describe('Master 5.4 — Valuation Evidence Integrity', () => {
  const subject = {
    assetCategory: 'RESIDENTIAL_APARTMENT' as const,
    locality: 'Bodakdev',
    areaSqFt: 1850,
    areaDefinition: 'CARPET' as const,
    asOfDate: new Date('2026-12-31T00:00:00Z'),
  };

  it('ensures ValuationIntelligenceWorkspace.tsx contains ZERO hardcoded synthetic comparables or fake verified-deed labels', () => {
    const filePath = path.join(
      process.cwd(),
      'src/components/valuation-intelligence/ValuationIntelligenceWorkspace.tsx'
    );
    const source = fs.readFileSync(filePath, 'utf8');

    expect(source).not.toContain('comp-reg-1');
    expect(source).not.toContain('comp-lst-2');
    expect(source).not.toContain('IGR Gujarat Index-II / User-Verified Deed');
    expect(source).not.toContain('Public Market Listing (Supplementary Only)');
    expect(source).not.toContain('VERIFIED_REGISTERED');
    expect(source).toContain('comparables: []');
  });

  it('produces canonical INSUFFICIENT_EVIDENCE abstention with null indicated value when zero verified comparables are provided', () => {
    const result = runSalesComparisonEngine({
      subject,
      comparables: [],
      selectionStatus: 'PRIMARY',
      selectionRationale: 'No comparables supplied',
    });

    expect(result.selectionStatus).toBe('INSUFFICIENT_EVIDENCE');
    expect(result.indicatedValuePaise).toBeNull();
    expect(result.rangeMinPaise).toBeNull();
    expect(result.rangeMaxPaise).toBeNull();
    expect(result.adjustedComparables).toHaveLength(0);
    expect(result.limitations.length).toBeGreaterThan(0);
  });

  it('evaluates genuine verified comparable fixtures normally without regression (explicitly synthetic test fixture)', () => {
    const syntheticVerifiedComps: ComparablePropertyRecord[] = [
      {
        id: 'synthetic-test-deed-1',
        label: 'SYNTHETIC TEST FIXTURE — Deed 1',
        assetCategory: 'RESIDENTIAL_APARTMENT',
        locality: 'Bodakdev',
        distanceKm: 0.4,
        transactionDate: '2026-10-15',
        transactionValueRupees: 18500000,
        areaSqFt: 1850,
        areaDefinition: 'CARPET',
        evidenceSource: 'SYNTHETIC_VITEST_FIXTURE',
        evidenceClassification: 'VERIFIED_TRANSACTION',
        verificationStatus: 'VERIFIED_REGISTERED',
        deedId: 'TEST-SRO-2026-0001',
        identityResolutionStatus: 'RESOLVED',
        isLatestVersion: true,
        localityEntityKind: 'LOCALITY',
      },
      {
        id: 'synthetic-test-deed-2',
        label: 'SYNTHETIC TEST FIXTURE — Deed 2',
        assetCategory: 'RESIDENTIAL_APARTMENT',
        locality: 'Bodakdev',
        distanceKm: 0.7,
        transactionDate: '2026-11-01',
        transactionValueRupees: 19600000,
        areaSqFt: 1900,
        areaDefinition: 'CARPET',
        evidenceSource: 'SYNTHETIC_VITEST_FIXTURE',
        evidenceClassification: 'VERIFIED_TRANSACTION',
        verificationStatus: 'VERIFIED_REGISTERED',
        deedId: 'TEST-SRO-2026-0002',
        identityResolutionStatus: 'RESOLVED',
        isLatestVersion: true,
        localityEntityKind: 'LOCALITY',
      },
      {
        id: 'synthetic-test-deed-3',
        label: 'SYNTHETIC TEST FIXTURE — Deed 3',
        assetCategory: 'RESIDENTIAL_APARTMENT',
        locality: 'Bodakdev',
        distanceKm: 1.0,
        transactionDate: '2026-11-20',
        transactionValueRupees: 17800000,
        areaSqFt: 1800,
        areaDefinition: 'CARPET',
        evidenceSource: 'SYNTHETIC_VITEST_FIXTURE',
        evidenceClassification: 'VERIFIED_TRANSACTION',
        verificationStatus: 'VERIFIED_REGISTERED',
        deedId: 'TEST-SRO-2026-0003',
        identityResolutionStatus: 'RESOLVED',
        isLatestVersion: true,
        localityEntityKind: 'LOCALITY',
      },
    ];

    const result = runSalesComparisonEngine({
      subject,
      comparables: syntheticVerifiedComps,
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Synthetic test fixtures with verified metadata',
    });

    expect(result.selectionStatus).toBe('PRIMARY');
    expect(result.indicatedValuePaise).not.toBeNull();
    expect(result.indicatedValuePaise! > BigInt(0)).toBe(true);
    expect(result.adjustedComparables).toHaveLength(3);
  });
});
