import { describe, it, expect } from 'vitest';
import {
  MIN_VERIFIED_COMPARABLES,
  runSalesComparisonEngine,
  type ComparablePropertyRecord,
} from '@/lib/valuation-intelligence/engines/sales-comparison-engine';
import { selectValuationMethodologies } from '@/lib/valuation-intelligence/methodology-selector';
import { reconcileValuation } from '@/lib/valuation-intelligence/reconciliation-engine';
import { buildRiskAdjustedAssessment } from '@/lib/valuation-intelligence/risk-integration';
import { runExtendedTwelveFactorAnalysis } from '@/lib/valuation-intelligence/twelve-factor-adapter';
import { buildValuationIntelligencePdf } from '@/lib/valuation-intelligence/report-builder';

const SUBJECT = {
  assetCategory: 'RESIDENTIAL_APARTMENT' as const,
  locality: 'Ambli',
  areaSqFt: 1500,
  areaDefinition: 'CARPET' as const,
  buildingAgeYears: 2,
  condition: 'GOOD' as const,
  asOfDate: new Date('2026-12-01T00:00:00.000Z'),
};

function deed(id: string, valueRupees: number, overrides: Partial<ComparablePropertyRecord> = {}): ComparablePropertyRecord {
  return {
    id,
    deedId: `DEED-${id.toUpperCase()}`,
    label: `Verified Deed ${id}`,
    assetCategory: 'RESIDENTIAL_APARTMENT',
    locality: 'Ambli',
    localityEntityKind: 'LOCALITY',
    transactionDate: '2026-10-01',
    transactionValueRupees: valueRupees,
    areaSqFt: 1500,
    areaDefinition: 'CARPET',
    buildingAgeYears: 2,
    condition: 'GOOD',
    evidenceSource: 'Gujarat IGR Index-II',
    evidenceClassification: 'VERIFIED_TRANSACTION',
    verificationStatus: 'VERIFIED_REGISTERED',
    identityResolutionStatus: 'RESOLVED',
    isLatestVersion: true,
    duplicateOfId: null,
    ...overrides,
  };
}

function listing(id: string, valueRupees: number): ComparablePropertyRecord {
  return {
    id,
    label: `Portal Asking ${id}`,
    assetCategory: 'RESIDENTIAL_APARTMENT',
    locality: 'Ambli',
    localityEntityKind: 'LOCALITY',
    transactionDate: '2026-11-15',
    transactionValueRupees: valueRupees,
    areaSqFt: 1500,
    areaDefinition: 'CARPET',
    buildingAgeYears: 2,
    condition: 'GOOD',
    evidenceSource: 'Public Property Portal',
    evidenceClassification: 'PUBLIC_MARKET_LISTING',
    verificationStatus: 'ASKING_LISTING',
  };
}

function reconcileSales(salesOut: ReturnType<typeof runSalesComparisonEngine>) {
  return reconcileValuation({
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
}

describe('Stage A.1 — Asking-Listing Valuation Integrity Remediation', () => {
  it('1. zero verified deeds + multiple asking listings -> abstains cleanly, never creates verified midpoint', () => {
    const sel = selectValuationMethodologies({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      valuationPurpose: 'MARKET_SALE',
      evidence: {
        verifiedComparableCount: 0,
        listingComparableCount: 3,
        hasRentalEvidence: false,
        hasLocalCapRateEvidence: false,
        hasLandValueEvidence: false,
        hasConstructionCostEvidence: false,
        hasVerifiedZoningAndFsi: false,
        hasDevelopmentBudgetInputs: false,
        hasDcfProjectionInputs: false,
      },
    });
    expect(sel.find((m) => m.method === 'SALES_COMPARISON')?.status).toBe('INSUFFICIENT_EVIDENCE');

    const out = runSalesComparisonEngine({
      subject: SUBJECT,
      comparables: [listing('l1', 18_000_000), listing('l2', 19_500_000), listing('l3', 21_000_000)],
      selectionStatus: 'INSUFFICIENT_EVIDENCE',
      selectionRationale: 'Asking listings only',
    });
    expect(out.selectionStatus).toBe('INSUFFICIENT_EVIDENCE');
    expect(out.indicatedValuePaise).toBeNull();
    expect(out.rangeMinPaise).toBeNull();
    expect(out.rangeMaxPaise).toBeNull();
    expect(out.unitRatePaise).toBeNull();
    expect(out.evidenceScore).toBe(0);
    expect(out.calculationTrace.verifiedTransactionCount).toBe(0);
    expect(out.calculationTrace.supplementaryListingCount).toBe(3);
    expect(out.indicativeAskingBenchmarkPaise).toBe(BigInt(19_500_000 * 100));
    expect(out.adjustedComparables.every((c) => c.includedInVerifiedCalculation === false)).toBe(true);
    expect(out.adjustedComparables.every((c) => c.finalContributionWeight === 0)).toBe(true);

    const rec = reconcileSales(out);
    expect(rec.marketValueOutput.estimatedMarketValuePaise).toBeNull();
    expect(rec.evidenceConfidence.label).toBe('INSUFFICIENT_EVIDENCE');
    expect(rec.evidenceConfidence.verifiedTransactionsCount).toBe(0);
  });

  it('2. one verified deed + asking listings -> abstains under 3-deed threshold', () => {
    const out = runSalesComparisonEngine({
      subject: SUBJECT,
      comparables: [deed('d1', 12_000_000), listing('l1', 18_000_000), listing('l2', 20_000_000)],
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Only 1 deed',
    });
    expect(out.selectionStatus).toBe('INSUFFICIENT_EVIDENCE');
    expect(out.indicatedValuePaise).toBeNull();
    expect(out.calculationTrace.verifiedTransactionCount).toBe(1);
    expect(out.calculationTrace.supplementaryListingCount).toBe(2);
    expect(out.evidenceScore).toBe(0);
  });

  it('3. two verified deeds + asking listings -> abstains under 3-deed threshold', () => {
    const sel = selectValuationMethodologies({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      valuationPurpose: 'MARKET_SALE',
      evidence: {
        verifiedComparableCount: 2,
        listingComparableCount: 4,
        hasRentalEvidence: false,
        hasLocalCapRateEvidence: false,
        hasLandValueEvidence: false,
        hasConstructionCostEvidence: false,
        hasVerifiedZoningAndFsi: false,
        hasDevelopmentBudgetInputs: false,
        hasDcfProjectionInputs: false,
      },
    });
    expect(sel.find((m) => m.method === 'SALES_COMPARISON')?.status).toBe('INSUFFICIENT_EVIDENCE');

    const out = runSalesComparisonEngine({
      subject: SUBJECT,
      comparables: [deed('d1', 12_000_000), deed('d2', 13_500_000), listing('l1', 22_000_000)],
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Only 2 deeds',
    });
    expect(out.selectionStatus).toBe('INSUFFICIENT_EVIDENCE');
    expect(out.indicatedValuePaise).toBeNull();
    expect(out.calculationTrace.verifiedTransactionCount).toBe(2);
  });

  it('4. three eligible verified deeds + multiple asking listings -> qualifies strictly on 3 deeds, confidence capped below HIGH', () => {
    const out = runSalesComparisonEngine({
      subject: SUBJECT,
      comparables: [
        deed('d1', 12_000_000),
        deed('d2', 13_500_000),
        deed('d3', 15_000_000),
        listing('l1', 45_000_000),
        listing('l2', 50_000_000),
      ],
      selectionStatus: 'PRIMARY',
      selectionRationale: '3 verified deeds',
    });
    expect(MIN_VERIFIED_COMPARABLES).toBe(3);
    expect(out.selectionStatus).toBe('PRIMARY');
    expect(Number(out.indicatedValuePaise) / 100).toBeCloseTo(13_500_000, 0);
    expect(out.calculationTrace.verifiedTransactionCount).toBe(3);
    expect(out.calculationTrace.supplementaryListingCount).toBe(2);

    const rec = reconcileSales(out);
    expect(rec.evidenceConfidence.verifiedTransactionsCount).toBe(3);
    expect(rec.evidenceConfidence.usableComparablesCount).toBe(3);
    expect(rec.evidenceConfidence.label).not.toBe('HIGH'); // Minimum 3 deeds alone cannot claim HIGH
  });

  it('5. four eligible verified deeds + asking listings -> qualifies and unlocks HIGH confidence when evidence score meets bar', () => {
    const out = runSalesComparisonEngine({
      subject: SUBJECT,
      comparables: [
        deed('d1', 12_000_000),
        deed('d2', 12_000_000),
        deed('d3', 12_000_000),
        deed('d4', 12_000_000),
        listing('l1', 99_000_000),
      ],
      selectionStatus: 'PRIMARY',
      selectionRationale: '4 verified deeds',
    });
    expect(out.selectionStatus).toBe('PRIMARY');
    expect(Number(out.indicatedValuePaise) / 100).toBeCloseTo(12_000_000, 0);
    expect(out.calculationTrace.verifiedTransactionCount).toBe(4);
    const rec = reconcileSales(out);
    expect(rec.evidenceConfidence.verifiedTransactionsCount).toBe(4);
    expect(rec.evidenceConfidence.label).toBe('HIGH');
  });

  it('6. asking-only dataset with calibration study -> STILL abstains from verified calculation', () => {
    const out = runSalesComparisonEngine({
      subject: SUBJECT,
      comparables: [listing('l1', 18_000_000), listing('l2', 18_000_000), listing('l3', 18_000_000)],
      askingCalibration: {
        assetCategory: 'RESIDENTIAL_APARTMENT',
        locality: 'Ambli',
        calibrationDate: '2026-10-01',
        sampleSize: 10,
        calibratedNegotiationSpreadPct: -5,
        calibrationSource: 'Paired Ask-vs-Deed Study',
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Asking-only with calibration',
    });
    expect(out.selectionStatus).toBe('INSUFFICIENT_EVIDENCE');
    expect(out.indicatedValuePaise).toBeNull();
    expect(out.evidenceScore).toBe(0);
    expect(out.indicativeAskingBenchmarkPaise).toBe(BigInt(17_100_000 * 100)); // 18M * 0.95 separate benchmark only!
    expect(out.adjustedComparables.every((c) => !c.includedInVerifiedCalculation)).toBe(true);
  });

  it('7. excludes duplicate, unresolved, superseded, and CITY_MACRO records mixed with 3 valid deeds and asking listings', () => {
    const out = runSalesComparisonEngine({
      subject: SUBJECT,
      comparables: [
        deed('v1', 12_000_000, { deedId: 'DEED-OK-1' }),
        deed('v2', 12_000_000, { deedId: 'DEED-OK-2' }),
        deed('v3', 12_000_000, { deedId: 'DEED-OK-3' }),
        deed('dup-deed', 50_000_000, { deedId: 'DEED-OK-1' }),
        deed('dup-ref', 50_000_000, { deedId: 'DEED-DUP-REF', duplicateOfId: 'v1' }),
        deed('unres', 50_000_000, { deedId: 'DEED-UNRES', identityResolutionStatus: 'NEEDS_HUMAN_REVIEW' }),
        deed('sup', 50_000_000, { deedId: 'DEED-SUP', isLatestVersion: false }),
        deed('macro', 50_000_000, { deedId: 'DEED-MACRO', localityEntityKind: 'CITY_MACRO' }),
        listing('l1', 80_000_000),
      ],
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Mixed records',
    });
    expect(out.selectionStatus).toBe('PRIMARY');
    expect(out.calculationTrace.verifiedTransactionCount).toBe(3);
    expect(out.calculationTrace.excludedVerifiedCount).toBe(5);
    expect(out.calculationTrace.supplementaryListingCount).toBe(1);
    expect(Number(out.indicatedValuePaise) / 100).toBeCloseTo(12_000_000, 0);
    const rec = reconcileSales(out);
    expect(rec.evidenceConfidence.verifiedTransactionsCount).toBe(3);
  });

  it('8 & 9. adding/removing extreme asking listings does not change midpoint, range, unit rate, verified count, or confidence', () => {
    const deedsOnly = [deed('d1', 12_000_000), deed('d2', 13_500_000), deed('d3', 15_000_000)];
    const withListings = [
      ...deedsOnly,
      listing('l1', 90_000_000),
      listing('l2', 110_000_000),
      listing('l3', 5_000_000),
    ];
    const outA = runSalesComparisonEngine({ subject: SUBJECT, comparables: deedsOnly, selectionStatus: 'PRIMARY', selectionRationale: 'Deeds only' });
    const outB = runSalesComparisonEngine({ subject: SUBJECT, comparables: withListings, selectionStatus: 'PRIMARY', selectionRationale: 'Deeds + asking' });

    expect(outB.indicatedValuePaise).toBe(outA.indicatedValuePaise);
    expect(outB.rangeMinPaise).toBe(outA.rangeMinPaise);
    expect(outB.rangeMaxPaise).toBe(outA.rangeMaxPaise);
    expect(outB.unitRatePaise).toBe(outA.unitRatePaise);
    expect(outB.evidenceScore).toBe(outA.evidenceScore);
    expect(outB.calculationTrace.verifiedTransactionCount).toBe(outA.calculationTrace.verifiedTransactionCount);

    const recA = reconcileSales(outA);
    const recB = reconcileSales(outB);
    expect(recB.evidenceConfidence.label).toBe(recA.evidenceConfidence.label);
    expect(recB.evidenceConfidence.verifiedTransactionsCount).toBe(recA.evidenceConfidence.verifiedTransactionsCount);
    expect(recB.evidenceConfidence.usableComparablesCount).toBe(recA.evidenceConfidence.usableComparablesCount);
  });

  it('10. PDF report clearly separates verified registered deeds from asking-market context', () => {
    const out = runSalesComparisonEngine({
      subject: SUBJECT,
      comparables: [listing('l1', 18_000_000), listing('l2', 20_000_000)],
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Asking only',
    });
    const rec = reconcileSales(out);
    const pdf = buildValuationIntelligencePdf({
      referenceCode: 'PV-TEST-A1',
      propertyTitle: 'Ambli Test Unit',
      assetCategory: 'RESIDENTIAL_APARTMENT',
      valuationPurpose: 'MARKET_SALE',
      locality: 'Ambli',
      city: 'Ahmedabad',
      state: 'Gujarat',
      areaSummary: '1500 sq.ft CARPET',
      methodologyVersion: 'v2.0.0',
      reportVersion: 1,
      methodResults: [out],
      outputs: rec,
    });
    expect(pdf.pdfBuffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(rec.marketValueOutput.estimatedMarketValuePaise).toBeNull();
    expect(rec.evidenceConfidence.limitations.some((l) => l.includes('asking listing(s) reported separately'))).toBe(true);
  });
});
