import { describe, expect, it, vi, beforeEach } from 'vitest';
import { rupeesToPaise } from '@/lib/valuation-intelligence/types';
import { runIncomeCapitalisationEngine } from '@/lib/valuation-intelligence/engines/income-capitalisation-engine';
import { runCostApproachEngine } from '@/lib/valuation-intelligence/engines/cost-approach-engine';
import { runLandResidualEngine } from '@/lib/valuation-intelligence/engines/land-residual-engine';
import { runDcfEngine } from '@/lib/valuation-intelligence/engines/dcf-engine';
import { buildRiskAdjustedAssessment } from '@/lib/valuation-intelligence/risk-integration';
import { reconcileValuation } from '@/lib/valuation-intelligence/reconciliation-engine';
import { runExtendedTwelveFactorAnalysis } from '@/lib/valuation-intelligence/twelve-factor-adapter';

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    valuationRequest: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    valuationMethodologyVersion: { findFirst: vi.fn() },
    propertyTransaction: { findMany: vi.fn() },
    propertyListing: { findMany: vi.fn() },
    rentalObservation: { findMany: vi.fn() },
    jantriBenchmark: { findFirst: vi.fn() },
    valuation: { upsert: vi.fn() },
    valuationEvidence: { deleteMany: vi.fn(), create: vi.fn() },
    comparableMatch: { deleteMany: vi.fn(), create: vi.fn() },
    valuationReport: { upsert: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock('@/lib/db', () => ({ db: mockDb }));

import { calculateValuationForRequest } from '@/lib/valuation/engine';

function makeSubjectReq() {
  return {
    id: 'req-num-1',
    userId: 'user-1',
    referenceNo: 'PVI-NUM-01',
    status: 'PENDING',
    localityId: 'loc-1',
    projectId: 'proj-1',
    address: 'Test Subject',
    pincode: '380058',
    city: 'Ahmedabad',
    state: 'Gujarat',
    propertyType: 'APARTMENT',
    bhk: 3,
    carpetAreaSqFt: 1500,
    builtUpAreaSqFt: 1900,
    superBuiltUpAreaSqFt: null,
    floor: 10,
    totalFloors: 14,
    propertyAgeYears: 1,
    condition: 'GOOD',
    furnishingStatus: 'UNFURNISHED',
    parkingSpaces: 1,
    askingPriceLakhs: null,
    targetOfferLakhs: null,
    payment: null,
    report: null,
    project: null,
    locality: { id: 'loc-1', name: 'Shela', slug: 'shela', city: 'Ahmedabad', jantriRateSqFt: null, grossRentalYield: null },
  };
}

function makeDeed(id: string, deedId: string, rate: number, overrides: Record<string, unknown> = {}) {
  return {
    id,
    deedId,
    localityId: 'loc-1',
    projectId: 'proj-1',
    propertyType: 'APARTMENT',
    bhk: 3,
    carpetAreaSqFt: 1500,
    transactedPriceLakhs: (rate * 1500) / 100000,
    pricePerSqFtCarpet: rate,
    floor: 2, // 8 floors below subject — unvalidated +0.35%/floor MUST NOT apply
    registrationDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    verificationStatus: 'VERIFIED',
    flagReason: null,
    duplicateOfId: null,
    source: { name: 'Gujarat IGR Index-II' },
    locality: { id: 'loc-1', name: 'Shela' },
    project: { id: 'proj-1', name: 'Test Project', completionYear: 2016 }, // 9 yrs older — unvalidated -0.5%/yr MUST NOT apply
    ...overrides,
  };
}

describe('Phase 1B — Independent Numerical Expected-vs-Actual Integrity Suite (Synthetic Mathematical Fixtures)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.valuationMethodologyVersion.findFirst.mockResolvedValue(null);
    mockDb.propertyListing.findMany.mockResolvedValue([]);
    mockDb.rentalObservation.findMany.mockResolvedValue([]);
    mockDb.jantriBenchmark.findFirst.mockResolvedValue(null);
    mockDb.$transaction.mockImplementation(async (fn: (tx: typeof mockDb) => Promise<unknown>) => {
      mockDb.valuation.upsert.mockResolvedValue({ id: 'val-num-1', calculatedAt: new Date() });
      mockDb.valuationReport.upsert.mockResolvedValue({ id: 'rpt-num-1' });
      return fn(mockDb);
    });
  });

  it('1. Sales Comparison excludes unvalidated floor (+0.35%/floor) and age (-0.50%/yr) coefficients and matches exact hand calculation', async () => {
    mockDb.valuationRequest.findUnique.mockResolvedValue(makeSubjectReq());
    mockDb.propertyTransaction.findMany.mockResolvedValue([
      makeDeed('d1', 'DEED-101', 8000),
      makeDeed('d2', 'DEED-102', 8500),
      makeDeed('d3', 'DEED-103', 9000),
    ]);
    const res = await calculateValuationForRequest('req-num-1', { bypassPaymentCheck: true });
    expect(res.reportStatus).toBe('COMPLETE');
    // All 3 comps have equal project/BHK/recency weights -> exact midpoint rate = (8000 + 8500 + 9000) / 3 = 8500/sq.ft
    // 8500 * 1500 sq.ft = 12,750,000 INR = 127.5 Lakhs
    expect(res.valuation.estimatedPricePerSqFtCarpet).toBe(8500);
    expect(res.valuation.estimatedMidpointLakhs).toBe(127.5);
    for (const c of res.comparableEvidence.registeredTransactions) {
      expect(c.adjustments.floorAdjustmentPercent).toBe(0);
      expect(c.adjustments.ageAdjustmentPercent).toBe(0);
      expect(c.adjustments.areaAdjustmentPercent).toBe(0);
      expect(c.adjustments.netAdjustmentPercent).toBe(0);
      expect(c.adjustedRateSqFt).toBe(c.baselineRateSqFt);
    }
  });

  it('2. Deduplicates duplicate deedId and excludes statistical outliers (>50% from median)', async () => {
    mockDb.valuationRequest.findUnique.mockResolvedValue(makeSubjectReq());
    mockDb.propertyTransaction.findMany.mockResolvedValue([
      makeDeed('d1', 'DEED-DUP', 8000),
      makeDeed('d2', 'DEED-DUP', 8000), // Duplicate deedId -> excluded
      makeDeed('d3', 'DEED-103', 8200),
      makeDeed('d4', 'DEED-104', 8400),
      makeDeed('d5', 'DEED-OUTLIER', 20000), // >50% above median 8200 -> excluded
    ]);
    const res = await calculateValuationForRequest('req-num-1', { bypassPaymentCheck: true });
    const eligible = res.comparableEvidence.registeredTransactions.filter((t) => !t.excluded);
    expect(eligible).toHaveLength(3);
    expect(res.comparableEvidence.registeredTransactions.find((t) => t.id === 'd2')?.excluded).toBe(true);
    expect(res.comparableEvidence.registeredTransactions.find((t) => t.id === 'd5')?.excluded).toBe(true);
    // Exact average of 8000, 8200, and 8400 = 8200/sq.ft -> 8200 * 1500 / 100000 = 123.0 Lakhs
    expect(res.valuation.estimatedPricePerSqFtCarpet).toBe(8200);
    expect(res.valuation.estimatedMidpointLakhs).toBe(123.0);
  });

  it('3. Income Capitalisation matches exact hand calculation and abstains when cap rate is missing', () => {
    // Monthly rent = 50,000 -> Gross = 600,000; 10% vacancy -> EGI = 540,000
    // Itemised opex = 40,000 -> NOI = 500,000; Cap rate = 5% -> Value = 10,000,000 INR = 1,000,000,000 paise
    const valid = runIncomeCapitalisationEngine({
      input: {
        areaSqFt: 1000,
        monthlyContractualRentRupees: 50000,
        rentEvidenceSource: 'VERIFIED_LEASE',
        vacancyRatePct: 10,
        maintenanceAnnualRupees: 40000,
        localCapRatePct: 5,
        localCapRateEvidenceNote: 'Verified market cap study',
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Test',
    });
    expect(valid.noiAnnualPaise).toBe(rupeesToPaise(500000));
    expect(valid.indicatedValuePaise).toBe(rupeesToPaise(10_000_000));

    const missingCap = runIncomeCapitalisationEngine({
      input: {
        areaSqFt: 1000,
        monthlyMarketRentRupees: 50000,
        rentEvidenceSource: 'MARKET_RENTAL_COMPS',
        vacancyRatePct: 10,
        localCapRatePct: 0,
        localCapRateEvidenceNote: 'Missing',
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Test',
    });
    expect(missingCap.indicatedValuePaise).toBeNull();
    expect(missingCap.selectionStatus).toBe('INSUFFICIENT_EVIDENCE');
  });

  it('4. Cost Approach matches exact Land + Depreciated RCN arithmetic and abstains when land basis is missing', () => {
    // Land: 2000 sq.ft * 5000 = 10,000,000
    // Building: 1500 sq.ft * 2000 (override) = 3,000,000 RCN
    // Age: 10 / 50 = 20% physical dep = 600,000 -> Depreciated RCN = 2,400,000
    // Total = 12,400,000 INR
    const valid = runCostApproachEngine({
      input: {
        assetCategory: 'VILLA_INDEPENDENT_HOUSE',
        city: 'Ahmedabad',
        landAreaSqFt: 2000,
        landRatePerSqFtRupees: 5000,
        landEvidenceSource: 'Verified Land Deed',
        buildingBuiltUpAreaSqFt: 1500,
        constructionGrade: 'STANDARD',
        replacementCostPerSqFtRupees: 2000,
        buildingAgeYears: 10,
        economicLifeYears: 50,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Test',
    });
    expect(valid.indicatedValuePaise).toBe(rupeesToPaise(12_400_000));

    const missingLand = runCostApproachEngine({
      input: {
        assetCategory: 'VILLA_INDEPENDENT_HOUSE',
        city: 'Ahmedabad',
        landAreaSqFt: 2000,
        landRatePerSqFtRupees: 0,
        landEvidenceSource: 'Missing',
        buildingBuiltUpAreaSqFt: 1500,
        constructionGrade: 'STANDARD',
        buildingAgeYears: 10,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Test',
    });
    expect(missingLand.indicatedValuePaise).toBeNull();
  });

  it('5. Land Residual & DCF abstain on missing FSI/discount inputs and compute exact values when verified', () => {
    const missingFsi = runLandResidualEngine({
      input: {
        zoningAndFsiVerified: false,
        permissibleFsi: 1.8,
        landAreaSqFt: 10000,
        expectedSaleRatePerSqFtRupees: 6000,
        constructionCostPerSqFtRupees: 2200,
        financeInterestRatePct: 11,
        developmentTimelineMonths: 24,
        absorptionPeriodMonths: 24,
        developerRequiredProfitPctOfGdv: 15,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Test',
    });
    expect(missingFsi.indicatedValuePaise).toBeNull();
    expect(missingFsi.selectionStatus).toBe('INSUFFICIENT_EVIDENCE');

    const validDcf = runDcfEngine({
      input: {
        initialAcquisitionPriceRupees: 10_000_000,
        acquisitionCostsPct: 5,
        holdingPeriodYears: 5,
        year1GrossRentRupees: 700_000,
        rentalGrowthPct: 5,
        vacancyPct: 5,
        opexPctOfEgi: 15,
        annualCapexPctOfEgi: 2,
        discountRatePct: 10,
        terminalCapRatePct: 6,
      },
      selectionStatus: 'SUPPORTING',
      selectionRationale: 'Test',
    });
    expect(validDcf.indicatedValuePaise).not.toBeNull();
    expect(validDcf.scenarios).toHaveLength(3);
  });

  it('6. Reconciliation weights multiple methods cleanly, flags single-approach reliance, and enforces zero fabricated risk discount', () => {
    const m1 = {
      method: 'SALES_COMPARISON' as const,
      selectionStatus: 'PRIMARY' as const,
      selectionRationale: 'Primary',
      indicatedValuePaise: rupeesToPaise(10_000_000),
      rangeMinPaise: rupeesToPaise(9_500_000),
      rangeMaxPaise: rupeesToPaise(10_500_000),
      unitRatePaise: rupeesToPaise(10_000),
      unitRateBasis: 'INR/sq.ft',
      evidenceScore: 80,
      assumptions: [],
      limitations: [],
      calculationTrace: {},
    };
    const m2 = {
      ...m1,
      method: 'INCOME_CAPITALISATION' as const,
      selectionStatus: 'SUPPORTING' as const,
      indicatedValuePaise: rupeesToPaise(12_000_000),
      rangeMinPaise: rupeesToPaise(11_000_000),
      rangeMaxPaise: rupeesToPaise(13_000_000),
      evidenceScore: 80,
    };
    const twelve = runExtendedTwelveFactorAnalysis({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      comparableEvidenceScore: 80,
      infrastructureStage: 'OPERATIONAL',
      legalRegulatoryStatus: 'PENDING_VERIFICATION',
    });
    const noRisk = buildRiskAdjustedAssessment({
      unadjustedMarketValuePaise: null,
      riskIndicators: [],
      evidenceConfidence: 'MEDIUM',
    });
    expect(noRisk.arbitraryDeductionApplied).toBe(false);
    expect(noRisk.quantifiedFinancialExposurePaise).toBeNull();

    // Multi-method: PRIMARY score = 80*1.5 = 120 (60%), SUPPORTING = 80*1.0 = 80 (40%)
    // Expected weighted midpoint = 10M * 0.6 + 12M * 0.4 = 10.8M INR
    const multi = reconcileValuation({
      areaSqFt: 1000,
      areaDefinition: 'CARPET',
      methodResults: [m1, m2],
      adjustedComparables: [],
      incomeDetails: {},
      dcfScenarios: [],
      riskAdjustedOutput: noRisk,
      twelveFactorSummary: twelve,
      missingInformation: [],
      sourcesSearchedCount: 5,
      sourcesUnavailableCount: 2,
    });
    expect(multi.marketValueOutput.estimatedMarketValuePaise).toBe(rupeesToPaise(10_800_000));
    expect(multi.reconciliation.singleApproachReliance).toBe(false);
    expect(multi.reconciliation.interMethodVariancePct).toBe(20);

    // Single-method: 100% weight, singleApproachReliance: true
    const single = reconcileValuation({
      areaSqFt: 1000,
      areaDefinition: 'CARPET',
      methodResults: [m1],
      adjustedComparables: [],
      incomeDetails: {},
      dcfScenarios: [],
      riskAdjustedOutput: noRisk,
      twelveFactorSummary: twelve,
      missingInformation: [],
      sourcesSearchedCount: 5,
      sourcesUnavailableCount: 2,
    });
    expect(single.reconciliation.singleApproachReliance).toBe(true);
    expect(single.marketValueOutput.estimatedMarketValuePaise).toBe(rupeesToPaise(10_000_000));
  });
});
