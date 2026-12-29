import { describe, it, expect } from 'vitest';
import {
  mapDbListingToComparable,
  mapDbTransactionToComparable,
} from '@/lib/valuation-intelligence/comparable-mapper';
import { runSalesComparisonEngine } from '@/lib/valuation-intelligence/engines/sales-comparison-engine';
import { selectValuationMethodologies } from '@/lib/valuation-intelligence/methodology-selector';
import { reconcileValuation } from '@/lib/valuation-intelligence/reconciliation-engine';
import { buildRiskAdjustedAssessment } from '@/lib/valuation-intelligence/risk-integration';
import { runExtendedTwelveFactorAnalysis } from '@/lib/valuation-intelligence/twelve-factor-adapter';

const SUBJECT = {
  assetCategory: 'RESIDENTIAL_APARTMENT' as const,
  locality: 'Ambli',
  areaSqFt: 1500,
  areaDefinition: 'CARPET' as const,
  floor: 4,
  buildingAgeYears: 2,
  asOfDate: new Date('2026-12-01T00:00:00.000Z'),
};

function dbTx(id: string, lakhs: number, overrides: Record<string, any> = {}) {
  return {
    id,
    deedId: `DEED-${id.toUpperCase()}`,
    deedIdentityKey: `SRO-AMB|${id}|2026`,
    identityResolutionStatus: 'RESOLVED',
    recordKind: 'REGISTERED_DEED',
    propertyType: 'APARTMENT',
    registrationDate: new Date('2026-10-01'),
    carpetAreaSqFt: 1500,
    transactedPriceLakhs: lakhs,
    totalPriceRupees: lakhs * 100_000,
    floor: 4,
    verificationStatus: 'VERIFIED',
    duplicateOfId: null,
    amendedFromId: null,
    supersededById: null,
    isLatestVersion: true,
    source: { name: 'Gujarat IGR Index-II' },
    locality: { name: 'Ambli', entityKind: 'LOCALITY' },
    project: { name: 'Test Residency', completionYear: 2024 },
    ...overrides,
  };
}

function dbListing(id: string, lakhs: number) {
  return {
    id,
    propertyType: 'APARTMENT',
    listingDate: new Date('2026-11-15'),
    carpetAreaSqFt: 1500,
    askingPriceLakhs: lakhs,
    floor: 4,
    source: { name: 'Public Portal' },
    locality: { name: 'Ambli', entityKind: 'LOCALITY' },
    project: null,
  };
}

function runPipeline(comps: ReturnType<typeof mapDbTransactionToComparable>[]) {
  const verifiedEligible = comps.filter(
    (c) =>
      c.verificationStatus !== 'ASKING_LISTING' &&
      c.evidenceClassification !== 'PUBLIC_MARKET_LISTING' &&
      c.localityEntityKind !== 'CITY_MACRO' &&
      !c.duplicateOfId &&
      !c.supersededById &&
      c.isLatestVersion !== false &&
      c.identityResolutionStatus !== 'NEEDS_HUMAN_REVIEW' &&
      c.identityResolutionStatus !== 'UNRESOLVED' &&
      !(c.verificationStatus === 'VERIFIED_REGISTERED' && (!c.deedId || !c.deedId.trim()))
  );
  const askingOnly = comps.filter((c) => c.verificationStatus === 'ASKING_LISTING');

  const sel = selectValuationMethodologies({
    assetCategory: 'RESIDENTIAL_APARTMENT',
    valuationPurpose: 'MARKET_SALE',
    evidence: {
      verifiedComparableCount: verifiedEligible.length,
      listingComparableCount: askingOnly.length,
      hasRentalEvidence: false,
      hasLocalCapRateEvidence: false,
      hasLandValueEvidence: false,
      hasConstructionCostEvidence: false,
      hasVerifiedZoningAndFsi: false,
      hasDevelopmentBudgetInputs: false,
      hasDcfProjectionInputs: false,
    },
  });
  const salesSel = sel.find((m) => m.method === 'SALES_COMPARISON')!;
  const salesOut = runSalesComparisonEngine({
    subject: SUBJECT,
    comparables: comps,
    selectionStatus: salesSel.status,
    selectionRationale: salesSel.rationale,
  });
  const rec = reconcileValuation({
    areaSqFt: SUBJECT.areaSqFt,
    areaDefinition: SUBJECT.areaDefinition,
    methodResults: [salesOut],
    adjustedComparables: salesOut.adjustedComparables,
    incomeDetails: { monthlyRentRupees: null, vacancyPct: null, rentEvidenceSource: null },
    dcfScenarios: [],
    riskAdjustedOutput: buildRiskAdjustedAssessment({
      unadjustedMarketValuePaise: null,
      riskIndicators: [],
      evidenceConfidence: 'MEDIUM',
    }),
    twelveFactorSummary: runExtendedTwelveFactorAnalysis({ assetCategory: 'RESIDENTIAL_APARTMENT' }),
    missingInformation: [],
    sourcesSearchedCount: 5,
    sourcesUnavailableCount: 2,
  });
  return { salesSel, salesOut, rec };
}

describe('Stage B — DB-to-Valuation-Engine Metadata Mapping & Integrity Suite', () => {
  it('1. maps all required metadata fields faithfully and fails closed when identity status is missing', () => {
    const valid = mapDbTransactionToComparable(dbTx('tx1', 120));
    expect(valid.deedId).toBe('DEED-TX1');
    expect(valid.identityResolutionStatus).toBe('RESOLVED');
    expect(valid.isLatestVersion).toBe(true);
    expect(valid.localityEntityKind).toBe('LOCALITY');
    expect(valid.verificationStatus).toBe('VERIFIED_REGISTERED');

    const missingIdentity = mapDbTransactionToComparable(dbTx('tx2', 120, { identityResolutionStatus: null }));
    expect(missingIdentity.identityResolutionStatus).toBe('UNRESOLVED');

    const missingDeed = mapDbTransactionToComparable(dbTx('tx3', 120, { deedId: null }));
    expect(missingDeed.deedId).toBeNull();
  });

  it('2. asking-only DB dataset abstains cleanly with 0 verified deeds', () => {
    const { salesSel, salesOut, rec } = runPipeline([
      mapDbListingToComparable(dbListing('l1', 180)),
      mapDbListingToComparable(dbListing('l2', 200)),
    ]);
    expect(salesSel.status).toBe('INSUFFICIENT_EVIDENCE');
    expect(salesOut.indicatedValuePaise).toBeNull();
    expect(salesOut.calculationTrace.verifiedTransactionCount).toBe(0);
    expect(salesOut.calculationTrace.supplementaryListingCount).toBe(2);
    expect(rec.evidenceConfidence.label).toBe('INSUFFICIENT_EVIDENCE');
  });

  it('3. one and two verified deeds + asking listings abstain cleanly', () => {
    const one = runPipeline([mapDbTransactionToComparable(dbTx('t1', 120)), mapDbListingToComparable(dbListing('l1', 210))]);
    expect(one.salesOut.indicatedValuePaise).toBeNull();
    expect(one.salesOut.calculationTrace.verifiedTransactionCount).toBe(1);

    const two = runPipeline([
      mapDbTransactionToComparable(dbTx('t1', 120)),
      mapDbTransactionToComparable(dbTx('t2', 130)),
      mapDbListingToComparable(dbListing('l1', 210)),
    ]);
    expect(two.salesOut.indicatedValuePaise).toBeNull();
    expect(two.salesOut.calculationTrace.verifiedTransactionCount).toBe(2);
  });

  it('4. three and four eligible verified deeds qualify with exact calculations and confidence gating', () => {
    const three = runPipeline([
      mapDbTransactionToComparable(dbTx('t1', 120)),
      mapDbTransactionToComparable(dbTx('t2', 135)),
      mapDbTransactionToComparable(dbTx('t3', 150)),
    ]);
    expect(three.salesSel.status).toBe('PRIMARY');
    expect(Number(three.salesOut.indicatedValuePaise) / 100).toBeCloseTo(13_500_000, 0);
    expect(three.rec.evidenceConfidence.label).not.toBe('HIGH');

    const four = runPipeline([
      mapDbTransactionToComparable(dbTx('t1', 120)),
      mapDbTransactionToComparable(dbTx('t2', 120)),
      mapDbTransactionToComparable(dbTx('t3', 120)),
      mapDbTransactionToComparable(dbTx('t4', 120)),
    ]);
    expect(four.rec.evidenceConfidence.verifiedTransactionsCount).toBe(4);
    expect(four.rec.evidenceConfidence.label).toBe('HIGH');
  });

  it('5. excludes duplicate, unresolved, superseded, amended-non-latest, CITY_MACRO, and missing-deedId records', () => {
    const mixed = [
      mapDbTransactionToComparable(dbTx('v1', 120)),
      mapDbTransactionToComparable(dbTx('v2', 120)),
      mapDbTransactionToComparable(dbTx('v3', 120)),
      mapDbTransactionToComparable(dbTx('dup', 500, { duplicateOfId: 'v1' })),
      mapDbTransactionToComparable(dbTx('unres', 500, { identityResolutionStatus: 'NEEDS_HUMAN_REVIEW' })),
      mapDbTransactionToComparable(dbTx('sup', 500, { supersededById: 'v3' })),
      mapDbTransactionToComparable(dbTx('amend-old', 500, { isLatestVersion: false, amendedFromId: 'orig' })),
      mapDbTransactionToComparable(dbTx('macro', 500, { locality: { name: 'Gandhinagar', entityKind: 'CITY_MACRO' } })),
      mapDbTransactionToComparable(dbTx('no-deed', 500, { deedId: null })),
      mapDbTransactionToComparable(dbTx('missing-id-status', 500, { identityResolutionStatus: null })),
      mapDbListingToComparable(dbListing('l1', 800)),
    ];
    const res = runPipeline(mixed);
    expect(res.salesOut.selectionStatus).toBe('PRIMARY');
    expect(res.salesOut.calculationTrace.verifiedTransactionCount).toBe(3);
    expect(res.salesOut.calculationTrace.excludedVerifiedCount).toBe(7);
    expect(res.salesOut.calculationTrace.supplementaryListingCount).toBe(1);
    expect(Number(res.salesOut.indicatedValuePaise) / 100).toBeCloseTo(12_000_000, 0);
    expect(res.rec.evidenceConfidence.verifiedTransactionsCount).toBe(3);
  });

  it('6. adding asking listings does not change DB-mapped verified calculation output', () => {
    const base = [
      mapDbTransactionToComparable(dbTx('v1', 120)),
      mapDbTransactionToComparable(dbTx('v2', 135)),
      mapDbTransactionToComparable(dbTx('v3', 150)),
    ];
    const withListings = [...base, mapDbListingToComparable(dbListing('l1', 900)), mapDbListingToComparable(dbListing('l2', 50))];
    const a = runPipeline(base);
    const b = runPipeline(withListings);
    expect(b.salesOut.indicatedValuePaise).toBe(a.salesOut.indicatedValuePaise);
    expect(b.salesOut.rangeMinPaise).toBe(a.salesOut.rangeMinPaise);
    expect(b.salesOut.rangeMaxPaise).toBe(a.salesOut.rangeMaxPaise);
    expect(b.salesOut.unitRatePaise).toBe(a.salesOut.unitRatePaise);
    expect(b.rec.evidenceConfidence.label).toBe(a.rec.evidenceConfidence.label);
  });
});
