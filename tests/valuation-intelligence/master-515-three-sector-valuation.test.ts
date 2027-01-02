import { describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  CANONICAL_TWELVE_FACTOR_NAMES,
  SECTOR_TRACK_PROFILES,
  classifyValuationSector,
  identifyMissingSectorInputs,
} from '@/lib/valuation-intelligence/sector-valuation-profiles';
import { mapDbTransactionToComparable } from '@/lib/valuation-intelligence/comparable-mapper';
import { runSalesComparisonEngine, type ComparablePropertyRecord } from '@/lib/valuation-intelligence/engines/sales-comparison-engine';
import { runIncomeCapitalisationEngine } from '@/lib/valuation-intelligence/engines/income-capitalisation-engine';
import { runCostApproachEngine } from '@/lib/valuation-intelligence/engines/cost-approach-engine';
import { runLandResidualEngine } from '@/lib/valuation-intelligence/engines/land-residual-engine';
import { runDcfEngine } from '@/lib/valuation-intelligence/engines/dcf-engine';
import { runExtendedTwelveFactorAnalysis } from '@/lib/valuation-intelligence/twelve-factor-adapter';
import { buildRiskAdjustedAssessment } from '@/lib/valuation-intelligence/risk-integration';
import { reconcileValuation } from '@/lib/valuation-intelligence/reconciliation-engine';
import { runWalkForwardBacktest, type BacktestSampleRecord } from '@/lib/valuation-intelligence/backtest-engine';
import { buildValuationIntelligencePdf } from '@/lib/valuation-intelligence/report-builder';
import { standardiseMeasurement } from '@/lib/valuation-intelligence/unit-standardiser';

function makeDeed(overrides: Partial<ComparablePropertyRecord> & { id: string; deedId: string }): ComparablePropertyRecord {
  return {
    label: `Deed ${overrides.id}`,
    assetCategory: 'RESIDENTIAL_APARTMENT',
    locality: 'South Bopal',
    transactionDate: '2026-06-15',
    transactionValueRupees: 9_600_000,
    areaSqFt: 1200,
    areaDefinition: 'CARPET',
    evidenceSource: 'IGR Gujarat Index-II (Synthetic Fixture)',
    evidenceClassification: 'VERIFIED_TRANSACTION',
    verificationStatus: 'VERIFIED_REGISTERED',
    identityResolutionStatus: 'RESOLVED',
    isLatestVersion: true,
    ...overrides,
  };
}

describe('Master 5.15 — Unified Three-Sector Valuation Intelligence & Calibration', () => {
  it('1. classifies all sectors cleanly and enforces 100% value-driver weight sums with Factor 7 separated at 0%', () => {
    expect(classifyValuationSector('RESIDENTIAL_APARTMENT')).toBe('RESIDENTIAL');
    expect(classifyValuationSector('VILLA_INDEPENDENT_HOUSE')).toBe('RESIDENTIAL');
    expect(classifyValuationSector('COMMERCIAL_OFFICE')).toBe('COMMERCIAL');
    expect(classifyValuationSector('RETAIL')).toBe('COMMERCIAL');
    expect(classifyValuationSector('INDUSTRIAL_BUILDING')).toBe('INDUSTRIAL');
    expect(classifyValuationSector('WAREHOUSE_LOGISTICS')).toBe('INDUSTRIAL');
    expect(classifyValuationSector('INDUSTRIAL_PLOT')).toBe('INDUSTRIAL');
    expect(classifyValuationSector('AGRICULTURAL_LAND')).toBe('LAND_OR_SPECIALISED');

    for (const profile of Object.values(SECTOR_TRACK_PROFILES)) {
      const f7 = profile.factorWeights[7];
      expect(f7.relevance).toBe('SEPARATED_GATE');
      expect(f7.weightPct).toBe(0);
      const f10 = profile.factorWeights[10];
      expect(f10.relevance).not.toBe('SEPARATED_GATE');
      expect(f10.weightPct).toBeGreaterThan(0);
      const sum = Object.values(profile.factorWeights).reduce((s, f) => s + f.weightPct, 0);
      expect(sum).toBe(100);
    }
  });

  it('2. fixes comparable-mapper asset-category classification across Residential, Commercial, Industrial, and Land', () => {
    const baseTx = {
      id: 'tx-cat',
      deedId: 'GJ:AHM-09:2026:101',
      identityResolutionStatus: 'RESOLVED',
      recordKind: 'REGISTERED_DEED',
      registrationDate: '2026-07-01',
      carpetAreaSqFt: 1000,
      transactedPriceLakhs: 100,
      verificationStatus: 'VERIFIED',
      duplicateOfId: null,
      isLatestVersion: true,
      locality: { name: 'SG Highway', entityKind: 'LOCALITY' },
    };

    expect(mapDbTransactionToComparable({ ...baseTx, propertyType: 'SHOP' }).assetCategory).toBe('RETAIL');
    expect(mapDbTransactionToComparable({ ...baseTx, propertyType: 'SHOWROOM' }).assetCategory).toBe('RETAIL');
    expect(mapDbTransactionToComparable({ ...baseTx, propertyType: 'COMMERCIAL_BUILDING' }).assetCategory).toBe('COMMERCIAL_OFFICE');
    expect(mapDbTransactionToComparable({ ...baseTx, propertyType: 'FACTORY' }).assetCategory).toBe('INDUSTRIAL_BUILDING');
    expect(mapDbTransactionToComparable({ ...baseTx, propertyType: 'LOGISTICS' }).assetCategory).toBe('WAREHOUSE_LOGISTICS');
    expect(mapDbTransactionToComparable({ ...baseTx, propertyType: 'INDUSTRIAL_PLOT' }).assetCategory).toBe('INDUSTRIAL_PLOT');
    expect(mapDbTransactionToComparable({ ...baseTx, propertyType: 'PLOT' }).assetCategory).toBe('VACANT_URBAN_LAND');
    expect(mapDbTransactionToComparable({ ...baseTx, propertyType: 'AGRICULTURAL' }).assetCategory).toBe('AGRICULTURAL_LAND');
    expect(mapDbTransactionToComparable({ ...baseTx, propertyType: 'BUNGALOW' }).assetCategory).toBe('VILLA_INDEPENDENT_HOUSE');
  });

  it('3. Residential: applies zero phantom adjustments when age/condition/quality/floor are omitted', () => {
    const comps = [
      makeDeed({ id: 'r1', deedId: 'DEED-R1', buildingAgeYears: 12, condition: 'AVERAGE', floor: 10, constructionQuality: 'ECONOMY' }),
      makeDeed({ id: 'r2', deedId: 'DEED-R2', buildingAgeYears: 2, condition: 'EXCELLENT', floor: 2, constructionQuality: 'PREMIUM' }),
      makeDeed({ id: 'r3', deedId: 'DEED-R3' }),
    ];
    const res = runSalesComparisonEngine({
      subject: {
        assetCategory: 'RESIDENTIAL_APARTMENT',
        locality: 'South Bopal',
        areaSqFt: 1200,
        areaDefinition: 'CARPET',
      },
      comparables: comps,
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Residential missing-attributes honesty test',
    });

    expect(res.indicatedValuePaise).not.toBeNull();
    for (const c of res.adjustedComparables) {
      expect(c.adjustmentsPct.ageConditionNetPct).toBe(0);
      expect(c.adjustmentsPct.floorPct).toBe(0);
      expect(c.adjustmentsPct.qualityPct).toBe(0);
      expect(c.adjustmentsPct.sectorAttributePct).toBe(0);
    }
    expect(identifyMissingSectorInputs({ assetCategory: 'RESIDENTIAL_APARTMENT' }).length).toBeGreaterThanOrEqual(4);
  });

  it('4. Commercial: applies Retail ground-floor usability & frontage adjustments and records lease terms', () => {
    const comps = [
      makeDeed({
        id: 'c1',
        deedId: 'DEED-C1',
        assetCategory: 'RETAIL',
        floor: 2,
        frontageFt: 20,
        transactionValueRupees: 15_000_000,
      }),
      makeDeed({
        id: 'c2',
        deedId: 'DEED-C2',
        assetCategory: 'RETAIL',
        floor: 0,
        frontageFt: 30,
        transactionValueRupees: 18_000_000,
      }),
      makeDeed({
        id: 'c3',
        deedId: 'DEED-C3',
        assetCategory: 'RETAIL',
        floor: 0,
        frontageFt: 30,
        transactionValueRupees: 18_000_000,
      }),
    ];
    const sales = runSalesComparisonEngine({
      subject: {
        assetCategory: 'RETAIL',
        locality: 'South Bopal',
        areaSqFt: 1200,
        areaDefinition: 'CARPET',
        floor: 0,
        frontageFt: 30,
      },
      comparables: comps,
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Commercial retail comparison',
    });
    const upperComp = sales.adjustedComparables.find((c) => c.id === 'c1')!;
    expect(upperComp.adjustmentsPct.floorPct).toBe(6);
    expect(upperComp.adjustmentsPct.sectorAttributePct).toBeGreaterThan(0);

    const inc = runIncomeCapitalisationEngine({
      input: {
        areaSqFt: 2000,
        monthlyContractualRentRupees: 200_000,
        rentEvidenceSource: 'VERIFIED_LEASE',
        vacancyRatePct: 5,
        operatingExpensesAnnualRupees: 200_000,
        localCapRatePct: 7.5,
        localCapRateEvidenceNote: 'Ahmedabad SG Highway Retail benchmark',
        leaseStructure: 'MODIFIED_GROSS',
        occupancyRatePct: 95,
        remainingLeaseTermYears: 6,
        annualEscalationPct: 5,
        securityDepositMonths: 6,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Commercial retail lease valuation',
    });
    expect(inc.calculationTrace.leaseStructure).toBe('MODIFIED_GROSS');
    expect(inc.calculationTrace.remainingLeaseTermYears).toBe(6);
    expect(inc.assumptions.some((a) => a.includes('Security deposit: 6 months'))).toBe(true);
  });

  it('5. Industrial: disables floor adjustment, applies road/clear-height, handles TRIPLE_NET NNN, and gates plant & machinery by source', () => {
    const whComps = [
      makeDeed({ id: 'i1', deedId: 'DEED-I1', assetCategory: 'WAREHOUSE_LOGISTICS', floor: 5, roadWidthMeters: 12, clearHeightFt: 24, areaSqFt: 10000, transactionValueRupees: 30_000_000 }),
      makeDeed({ id: 'i2', deedId: 'DEED-I2', assetCategory: 'WAREHOUSE_LOGISTICS', floor: 0, roadWidthMeters: 18, clearHeightFt: 30, areaSqFt: 10000, transactionValueRupees: 32_000_000 }),
      makeDeed({ id: 'i3', deedId: 'DEED-I3', assetCategory: 'WAREHOUSE_LOGISTICS', floor: 0, roadWidthMeters: 18, clearHeightFt: 30, areaSqFt: 10000, transactionValueRupees: 32_000_000 }),
    ];
    const whSales = runSalesComparisonEngine({
      subject: {
        assetCategory: 'WAREHOUSE_LOGISTICS',
        locality: 'South Bopal',
        areaSqFt: 10000,
        areaDefinition: 'CARPET',
        floor: 0,
        roadWidthMeters: 18,
        clearHeightFt: 30,
      },
      comparables: whComps,
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Industrial warehouse sales comparison',
    });
    const compI1 = whSales.adjustedComparables.find((c) => c.id === 'i1')!;
    expect(compI1.adjustmentsPct.floorPct).toBe(0);
    expect(compI1.adjustmentsPct.sectorAttributePct).toBeGreaterThan(0);

    // Confirmed TRIPLE_NET (VERIFIED_LEASE + explicit confirmation) permits INR 0 landlord opex with disclosure
    const nnn = runIncomeCapitalisationEngine({
      input: {
        areaSqFt: 10000,
        monthlyContractualRentRupees: 250_000,
        rentEvidenceSource: 'VERIFIED_LEASE',
        vacancyRatePct: 0,
        localCapRatePct: 8.5,
        localCapRateEvidenceNote: 'Sanand/Changodar logistics cap benchmark',
        leaseStructure: 'TRIPLE_NET',
        leaseExpenseResponsibilityConfirmed: true,
        leaseTermsEvidenceNote: 'Clause 7.2 — Registered NNN Lease Deed',
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Confirmed NNN warehouse lease',
    });
    expect(Number(nnn.totalOpexPaise)).toBe(0);
    expect(nnn.calculationTrace.opexResponsibilityVerified).toBe(true);
    expect(nnn.limitations.some((l) => l.includes('TRIPLE_NET'))).toBe(true);

    // Plant & machinery excluded without documentary source; included only with source + explicit non-overlap confirmation
    const withoutSource = runCostApproachEngine({
      input: {
        assetCategory: 'INDUSTRIAL_BUILDING',
        city: 'Ahmedabad',
        landAreaSqFt: 10000,
        landRatePerSqFtRupees: 2000,
        landEvidenceSource: 'GIDC Allotment Benchmark',
        buildingBuiltUpAreaSqFt: 5000,
        constructionGrade: 'GRADE_A_INDUSTRIAL',
        buildingAgeYears: 0,
        plantAndMachineryValueRupees: 5_000_000,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Industrial plant test without source',
    });
    expect(withoutSource.calculationTrace.plantAndMachineryIncludedRupees).toBe(0);
    expect(withoutSource.limitations.some((l) => l.includes('Plant & machinery figure was excluded'))).toBe(true);

    const withSource = runCostApproachEngine({
      input: {
        assetCategory: 'INDUSTRIAL_BUILDING',
        city: 'Ahmedabad',
        landAreaSqFt: 10000,
        landRatePerSqFtRupees: 2000,
        landEvidenceSource: 'GIDC Allotment Benchmark',
        buildingBuiltUpAreaSqFt: 5000,
        constructionGrade: 'GRADE_A_INDUSTRIAL',
        buildingAgeYears: 0,
        plantAndMachineryValueRupees: 5_000_000,
        plantAndMachineryEvidenceSource: 'IBBI Registered Plant & Machinery Valuer Report #PM-2026',
        plantAndMachineryExcludesBuildingAndLand: true,
        plantAndMachineryIncludesEmbeddedMep: false,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Industrial plant test with source and separation confirmation',
    });
    expect(withSource.calculationTrace.plantAndMachineryIncludedRupees).toBe(5_000_000);
    expect(Number(withSource.unitRatePaise) / 100).toBeCloseTo(
      Number(withSource.calculationTrace.realEstateOnlyValueRupees) / 5000,
      0
    );
  });

  it('6. 12-factor produces distinct sector-weighted informational scores while keeping Factor 7 separated', () => {
    const res = runExtendedTwelveFactorAnalysis({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      locationQualityScore: 90,
      rentalPotentialScore: 50,
      infrastructureAccessScore: 40,
    });
    const com = runExtendedTwelveFactorAnalysis({
      assetCategory: 'COMMERCIAL_OFFICE',
      locationQualityScore: 90,
      rentalPotentialScore: 50,
      infrastructureAccessScore: 40,
    });
    const ind = runExtendedTwelveFactorAnalysis({
      assetCategory: 'INDUSTRIAL_BUILDING',
      locationQualityScore: 90,
      rentalPotentialScore: 50,
      infrastructureAccessScore: 40,
    });

    expect(res.sector).toBe('RESIDENTIAL');
    expect(com.sector).toBe('COMMERCIAL');
    expect(ind.sector).toBe('INDUSTRIAL');
    expect(res.sectorWeightedCompositeScore).not.toBe(ind.sectorWeightedCompositeScore);
    expect(res.factors.find((f) => f.factorNumber === 7)?.score).toBeNull();
    expect(res.factors.find((f) => f.factorNumber === 7)?.sectorWeightPct).toBe(0);
    expect(res.factors.find((f) => f.factorNumber === 7)?.status).toBe('SEPARATED_RISK_GATE');
    expect(res.factors.find((f) => f.factorNumber === 7)?.domain).toBe('LEGAL_RISK_INDICATOR');
    expect(res.factors.find((f) => f.factorNumber === 10)?.domain).toBe('VALUE_DRIVER');
    expect(res.factors.find((f) => f.factorNumber === 10)?.sectorWeightPct).toBeGreaterThan(0);
    // Unweighted composite remains identical & strictly informational
    expect(res.valueDriverCompositeScore).toBe(60);
  });

  it('7. Legal risk gate flags humanReviewRequired without arbitrary monetary discounts and builds PDF report', () => {
    const risk = buildRiskAdjustedAssessment({
      unadjustedMarketValuePaise: BigInt(960_000_000),
      riskIndicators: [
        {
          category: 'TITLE_OWNERSHIP',
          severity: 'CRITICAL',
          title: 'Unresolved title dispute on parent survey number',
          description: 'Pending litigation in civil court.',
        },
      ],
      evidenceConfidence: 'MEDIUM',
    });
    const tf = runExtendedTwelveFactorAnalysis({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      legalRegulatoryStatus: 'ISSUES_FLAGGED',
      locationQualityScore: 80,
    });
    const outputs = reconcileValuation({
      areaSqFt: 1200,
      areaDefinition: 'CARPET',
      methodResults: [],
      adjustedComparables: [],
      incomeDetails: {},
      dcfScenarios: [],
      riskAdjustedOutput: risk,
      twelveFactorSummary: tf,
      missingInformation: ['Verified registered sale deeds'],
      sourcesSearchedCount: 5,
      sourcesUnavailableCount: 2,
    });

    expect(outputs.riskAdjustedOutput.arbitraryDeductionApplied).toBe(false);
    expect(outputs.riskAdjustedOutput.riskAdjustedIndicativeScenarioPaise).toBeNull();
    expect(outputs.reconciliation.humanReviewRequired).toBe(true);
    expect(outputs.reconciliation.humanReviewReasons?.some((r) => r.includes('critical legal'))).toBe(true);

    const pdf = buildValuationIntelligencePdf({
      referenceCode: 'TEST-M515',
      propertyTitle: 'Master 5.15 Smoke Property',
      assetCategory: 'RESIDENTIAL_APARTMENT',
      valuationPurpose: 'MARKET_SALE',
      locality: 'South Bopal',
      city: 'Ahmedabad',
      state: 'Gujarat',
      areaSummary: '1,200 sq.ft CARPET',
      methodologyVersion: 'v2.1-m515',
      reportVersion: 1,
      methodResults: [],
      outputs,
    });
    expect(pdf.pdfBuffer.subarray(0, 8).toString('utf8')).toContain('%PDF-1.4');
    expect(pdf.sha256).toHaveLength(64);
  });

  it('8. Walk-forward backtest reports INSUFFICIENT_DATA honestly, blocks asking targets, and tracks MAPE/outliers', () => {
    const emptyRes = runWalkForwardBacktest({
      assetCategory: 'INDUSTRIAL_BUILDING',
      city: 'Ahmedabad',
      asOfCutoffDate: new Date('2026-06-01'),
      historicalRecords: [],
      dataOrigin: 'EMPIRICAL_VERIFIED',
    });
    expect(emptyRes.status).toBe('INSUFFICIENT_DATA');
    expect(emptyRes.sector).toBe('INDUSTRIAL');
    expect(emptyRes.sampleCount).toBe(0);
    expect(emptyRes.mapePct).toBeNull();
    expect(emptyRes.limitations[0]).toContain('INSUFFICIENT_DATA');

    const records: BacktestSampleRecord[] = [
      { ...makeDeed({ id: 'bt-1', deedId: 'D1', transactionDate: '2026-01-10', transactionValueRupees: 9_600_000 }), city: 'Ahmedabad' },
      { ...makeDeed({ id: 'bt-2', deedId: 'D2', transactionDate: '2026-02-10', transactionValueRupees: 9_600_000 }), city: 'Ahmedabad' },
      { ...makeDeed({ id: 'bt-3', deedId: 'D3', transactionDate: '2026-03-10', transactionValueRupees: 9_600_000 }), city: 'Ahmedabad' },
      // Post-cutoff verified target (close match)
      { ...makeDeed({ id: 'bt-t1', deedId: 'DT1', transactionDate: '2026-08-01', transactionValueRupees: 9_800_000 }), city: 'Ahmedabad' },
      // Post-cutoff outlier verified target (>25% error)
      { ...makeDeed({ id: 'bt-t2', deedId: 'DT2', transactionDate: '2026-09-01', transactionValueRupees: 16_000_000 }), city: 'Ahmedabad' },
      // Post-cutoff asking listing (MUST be excluded from target accuracy!)
      {
        ...makeDeed({
          id: 'bt-ask',
          deedId: 'ASK-1',
          transactionDate: '2026-09-15',
          transactionValueRupees: 25_000_000,
          verificationStatus: 'ASKING_LISTING',
          evidenceClassification: 'PUBLIC_MARKET_LISTING',
        }),
        city: 'Ahmedabad',
      },
    ];

    const res = runWalkForwardBacktest({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      city: 'Ahmedabad',
      asOfCutoffDate: new Date('2026-06-01'),
      historicalRecords: records,
      dataOrigin: 'SYNTHETIC_FIXTURE',
    });
    expect(res.status).toBe('EVALUATED');
    expect(res.sampleCount).toBe(2);
    expect(res.excludedAskingOrInvalidTargetsCount).toBe(1);
    expect(res.mapePct).not.toBeNull();
    expect(res.outliers).toHaveLength(1);
    expect(res.outliers[0].id).toBe('bt-t2');
    expect(res.limitations.some((l) => l.includes('SYNTHETIC_FIXTURE'))).toBe(true);
  });

  it('9. Enforces numerical boundary and area-unit safety guards across engines', () => {
    expect(
      runIncomeCapitalisationEngine({
        input: {
          areaSqFt: 1000,
          monthlyMarketRentRupees: 50000,
          rentEvidenceSource: 'MARKET_RENTAL_COMPS',
          vacancyRatePct: 5,
          localCapRatePct: 120,
          localCapRateEvidenceNote: 'Invalid cap',
        },
        selectionStatus: 'PRIMARY',
        selectionRationale: 'Cap boundary test',
      }).indicatedValuePaise
    ).toBeNull();

    expect(
      runLandResidualEngine({
        input: {
          landAreaSqFt: 10000,
          zoningAndFsiVerified: true,
          permissibleFsi: 2.0,
          expectedSaleRatePerSqFtRupees: -5000,
          constructionCostPerSqFtRupees: 2200,
          financeInterestRatePct: 11,
          developmentTimelineMonths: 36,
          absorptionPeriodMonths: 36,
          developerRequiredProfitPctOfGdv: 18,
        },
        selectionStatus: 'PRIMARY',
        selectionRationale: 'Negative sale rate guard',
      }).indicatedValuePaise
    ).toBeNull();

    expect(
      runDcfEngine({
        input: {
          initialAcquisitionPriceRupees: 20_000_000,
          acquisitionCostsPct: 6,
          year1GrossRentRupees: 2_000_000,
          rentalGrowthPct: 5,
          vacancyPct: 100,
          opexPctOfEgi: 15,
          annualCapexPctOfEgi: 2,
          holdingPeriodYears: 5,
          discountRatePct: 11,
          terminalCapRatePct: 8,
        },
        selectionStatus: 'SUPPORTING',
        selectionRationale: '100% vacancy guard',
      }).indicatedValuePaise
    ).toBeNull();

    expect(
      runCostApproachEngine({
        input: {
          assetCategory: 'INDUSTRIAL_BUILDING',
          city: 'Ahmedabad',
          landAreaSqFt: 1000,
          landRatePerSqFtRupees: 1000,
          landEvidenceSource: 'Ref',
          buildingBuiltUpAreaSqFt: 500,
          constructionGrade: 'STANDARD',
          buildingAgeYears: -3,
        },
        selectionStatus: 'PRIMARY',
        selectionRationale: 'Negative age guard',
      }).indicatedValuePaise
    ).toBeNull();

    expect(() =>
      standardiseMeasurement({ value: 2, unit: 'BIGHA', areaDefinition: 'LAND_RECORD' })
    ).toThrow(/regionalVariant/i);
  });

  it('10. Master 5.15A-A: unconfirmed TRIPLE_NET falls back to conservative 15% opex and flags HUMAN_REVIEW_REQUIRED', () => {
    const unconfirmed = runIncomeCapitalisationEngine({
      input: {
        areaSqFt: 10000,
        monthlyMarketRentRupees: 250_000,
        rentEvidenceSource: 'MARKET_RENTAL_COMPS',
        vacancyRatePct: 0,
        localCapRatePct: 8.5,
        localCapRateEvidenceNote: 'Sanand industrial rent comps',
        leaseStructure: 'TRIPLE_NET',
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Unconfirmed NNN claim',
    });
    // Annual rent 30L -> conservative 15% opex = 4.5L (NOI = 25.5L, NOT overstated 30L)
    expect(Number(unconfirmed.totalOpexPaise) / 100).toBeCloseTo(450_000, 0);
    expect(unconfirmed.evidenceScore).toBeLessThanOrEqual(60);
    expect(unconfirmed.calculationTrace.opexResponsibilityVerified).toBe(false);
    expect(unconfirmed.limitations.some((l) => l.includes('HUMAN_REVIEW_REQUIRED'))).toBe(true);
  });

  it('11. Master 5.15A-B: excludes Plant & Machinery when separation from building/land/embedded MEP is unconfirmed', () => {
    const mepOverlap = runCostApproachEngine({
      input: {
        assetCategory: 'INDUSTRIAL_BUILDING',
        city: 'Ahmedabad',
        landAreaSqFt: 10000,
        landRatePerSqFtRupees: 2000,
        landEvidenceSource: 'GIDC Benchmark',
        buildingBuiltUpAreaSqFt: 5000,
        constructionGrade: 'COLD_STORAGE',
        buildingAgeYears: 0,
        plantAndMachineryValueRupees: 8_000_000,
        plantAndMachineryEvidenceSource: 'Schedule PM-2026',
        plantAndMachineryExcludesBuildingAndLand: true,
        plantAndMachineryIncludesEmbeddedMep: true,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Embedded MEP overlap test',
    });
    expect(mepOverlap.calculationTrace.plantAndMachineryIncludedRupees).toBe(0);
    expect(mepOverlap.calculationTrace.plantAndMachineryExcludedForSafety).toBe(true);
    expect(mepOverlap.limitations.some((l) => l.includes('double-counting'))).toBe(true);
  });

  it('12. Master 5.15A-C: caps stacked physical adjustments at ±25% and ignores invalid negative sector attributes', () => {
    const extremeComps = [
      makeDeed({
        id: 'cap-1',
        deedId: 'DEED-CAP-1',
        assetCategory: 'RETAIL',
        areaSqFt: 3000, // large areaScalePct (+8)
        buildingAgeYears: 25, // old (+12 combined with NEEDS_RENOVATION)
        condition: 'NEEDS_RENOVATION',
        floor: 3, // Retail upper floor (+6)
        constructionQuality: 'ECONOMY', // (+8)
        frontageFt: 10, // (+5)
        transactionValueRupees: 30_000_000,
      }),
      makeDeed({ id: 'cap-2', deedId: 'DEED-CAP-2', assetCategory: 'RETAIL', areaSqFt: 1000, transactionValueRupees: 10_000_000 }),
      makeDeed({ id: 'cap-3', deedId: 'DEED-CAP-3', assetCategory: 'RETAIL', areaSqFt: 1000, transactionValueRupees: 10_000_000 }),
    ];
    const capped = runSalesComparisonEngine({
      subject: {
        assetCategory: 'RETAIL',
        locality: 'South Bopal',
        areaSqFt: 1000,
        areaDefinition: 'CARPET',
        buildingAgeYears: 0,
        condition: 'EXCELLENT',
        floor: 0,
        constructionQuality: 'PREMIUM',
        frontageFt: 40,
      },
      comparables: extremeComps,
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Extreme adjustment stacking cap test',
    });
    const c1 = capped.adjustedComparables.find((c) => c.id === 'cap-1')!;
    expect(c1.adjustmentsPct.totalNetAdjustmentPct).toBe(25);
    expect(capped.limitations.some((l) => l.includes('Adjustment cap applied'))).toBe(true);

    // Invalid negative sector attributes must produce 0% sector adjustment
    const badAttr = runSalesComparisonEngine({
      subject: {
        assetCategory: 'WAREHOUSE_LOGISTICS',
        locality: 'South Bopal',
        areaSqFt: 10000,
        areaDefinition: 'CARPET',
        roadWidthMeters: -12,
        clearHeightFt: -30,
      },
      comparables: [
        makeDeed({ id: 'w1', deedId: 'W1', assetCategory: 'WAREHOUSE_LOGISTICS', areaSqFt: 10000, roadWidthMeters: 18, clearHeightFt: 30 }),
        makeDeed({ id: 'w2', deedId: 'W2', assetCategory: 'WAREHOUSE_LOGISTICS', areaSqFt: 10000, roadWidthMeters: 18, clearHeightFt: 30 }),
        makeDeed({ id: 'w3', deedId: 'W3', assetCategory: 'WAREHOUSE_LOGISTICS', areaSqFt: 10000, roadWidthMeters: 18, clearHeightFt: 30 }),
      ],
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Negative attribute guard',
    });
    expect(badAttr.adjustedComparables.every((c) => c.adjustmentsPct.sectorAttributePct === 0)).toBe(true);
  });

  it('13. Master 5.15A-D: backtest blocks target self-match (id/deedId), NaN dates, and unresolved identity records', () => {
    const records: BacktestSampleRecord[] = [
      { ...makeDeed({ id: 's1', deedId: 'SHARED-DEED', transactionDate: '2026-01-10' }), city: 'Ahmedabad' },
      { ...makeDeed({ id: 's2', deedId: 'UNIQUE-2', transactionDate: '2026-02-10' }), city: 'Ahmedabad' },
      { ...makeDeed({ id: 's3', deedId: 'UNIQUE-3', transactionDate: '2026-03-10' }), city: 'Ahmedabad' },
      // Invalid NaN date (must never enter either pool)
      { ...makeDeed({ id: 'bad-dt', deedId: 'BAD-DT', transactionDate: 'not-a-date' }), city: 'Ahmedabad' },
      // Unresolved identity target (must be excluded)
      { ...makeDeed({ id: 'unres', deedId: 'UNRES', transactionDate: '2026-08-01', identityResolutionStatus: 'NEEDS_HUMAN_REVIEW' }), city: 'Ahmedabad' },
      // Post-cutoff target sharing deedId with pre-cutoff record s1 -> perTargetReferencePool drops s1, leaving only 2 (< 3) -> INSUFFICIENT_DATA!
      { ...makeDeed({ id: 't-shared', deedId: 'SHARED-DEED', transactionDate: '2026-09-01' }), city: 'Ahmedabad' },
    ];
    const res = runWalkForwardBacktest({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      city: 'Ahmedabad',
      asOfCutoffDate: new Date('2026-06-01'),
      historicalRecords: records,
      dataOrigin: 'SYNTHETIC_FIXTURE',
    });
    expect(res.status).toBe('INSUFFICIENT_DATA');
    expect(res.sampleCount).toBe(0);
    expect(res.excludedAskingOrInvalidTargetsCount).toBe(1);
    expect(res.antiLeakageVerified).toBe(false);
  });

  it('14. Master 5.15B-H1: Plant & Machinery fails closed when embedded-MEP flag is omitted/null and rejects invalid RCN override', () => {
    const omittedMepFlag = runCostApproachEngine({
      input: {
        assetCategory: 'INDUSTRIAL_BUILDING',
        city: 'Ahmedabad',
        landAreaSqFt: 10000,
        landRatePerSqFtRupees: 2000,
        landEvidenceSource: 'GIDC Benchmark',
        buildingBuiltUpAreaSqFt: 5000,
        constructionGrade: 'COLD_STORAGE',
        buildingAgeYears: 0,
        plantAndMachineryValueRupees: 6_000_000,
        plantAndMachineryEvidenceSource: 'Schedule PM-2026',
        plantAndMachineryExcludesBuildingAndLand: true,
        // plantAndMachineryIncludesEmbeddedMep intentionally omitted (undefined)
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Omitted MEP flag fail-closed test',
    });
    expect(omittedMepFlag.calculationTrace.plantAndMachineryIncludedRupees).toBe(0);
    expect(omittedMepFlag.calculationTrace.plantAndMachineryExcludedForSafety).toBe(true);

    const nullMepFlag = runCostApproachEngine({
      input: {
        assetCategory: 'INDUSTRIAL_BUILDING',
        city: 'Ahmedabad',
        landAreaSqFt: 10000,
        landRatePerSqFtRupees: 2000,
        landEvidenceSource: 'GIDC Benchmark',
        buildingBuiltUpAreaSqFt: 5000,
        constructionGrade: 'GRADE_A_INDUSTRIAL',
        buildingAgeYears: 0,
        plantAndMachineryValueRupees: 6_000_000,
        plantAndMachineryEvidenceSource: 'Schedule PM-2026',
        plantAndMachineryExcludesBuildingAndLand: true,
        plantAndMachineryIncludesEmbeddedMep: null,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Null MEP flag fail-closed test',
    });
    expect(nullMepFlag.calculationTrace.plantAndMachineryIncludedRupees).toBe(0);
    expect(nullMepFlag.calculationTrace.plantAndMachineryExcludedForSafety).toBe(true);

    const badRcn = runCostApproachEngine({
      input: {
        assetCategory: 'INDUSTRIAL_BUILDING',
        city: 'Ahmedabad',
        landAreaSqFt: 10000,
        landRatePerSqFtRupees: 2000,
        landEvidenceSource: 'GIDC Benchmark',
        buildingBuiltUpAreaSqFt: 5000,
        constructionGrade: 'GRADE_A_INDUSTRIAL',
        replacementCostPerSqFtRupees: 0,
        buildingAgeYears: 0,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Zero RCN override guard',
    });
    expect(badRcn.indicatedValuePaise).toBeNull();
  });

  it('15. Master 5.15B-H2: blocks explicit operatingExpensesAnnualRupees=0 bypass unless VERIFIED_LEASE TRIPLE_NET is confirmed', () => {
    for (const leaseStructure of ['GROSS', 'MODIFIED_GROSS', 'TRIPLE_NET'] as const) {
      const blocked = runIncomeCapitalisationEngine({
        input: {
          areaSqFt: 5000,
          monthlyMarketRentRupees: 200_000,
          rentEvidenceSource: 'ASKING_RENT_ONLY',
          vacancyRatePct: 0,
          operatingExpensesAnnualRupees: 0,
          localCapRatePct: 8,
          localCapRateEvidenceNote: 'Ahmedabad benchmark',
          leaseStructure,
        },
        selectionStatus: 'PRIMARY',
        selectionRationale: `Zero opex bypass test (${leaseStructure})`,
      });
      // Annual rent 24L -> conservative 15% opex = 3.6L
      expect(Number(blocked.totalOpexPaise) / 100).toBeCloseTo(360_000, 0);
      expect(blocked.evidenceScore).toBeLessThanOrEqual(60);
      expect(blocked.calculationTrace.opexResponsibilityVerified).toBe(false);
      expect(blocked.limitations.some((l) => l.includes('HUMAN_REVIEW_REQUIRED'))).toBe(true);
    }

    const allowedConfirmed = runIncomeCapitalisationEngine({
      input: {
        areaSqFt: 5000,
        monthlyContractualRentRupees: 200_000,
        rentEvidenceSource: 'VERIFIED_LEASE',
        vacancyRatePct: 0,
        operatingExpensesAnnualRupees: 0,
        localCapRatePct: 8,
        localCapRateEvidenceNote: 'Ahmedabad benchmark',
        leaseStructure: 'TRIPLE_NET',
        leaseExpenseResponsibilityConfirmed: true,
        leaseTermsEvidenceNote: 'Registered NNN Clause 8',
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Confirmed NNN explicit zero opex',
    });
    expect(Number(allowedConfirmed.totalOpexPaise)).toBe(0);
    expect(allowedConfirmed.calculationTrace.opexResponsibilityVerified).toBe(true);
    expect(allowedConfirmed.limitations.some((l) => l.includes('TRIPLE_NET (NNN) confirmed'))).toBe(true);
  });

  it('16. Master 5.15B-M5: flags occupancy/vacancy contradiction, validates itemised opex components, and labels unverified rent honestly', () => {
    const mismatch = runIncomeCapitalisationEngine({
      input: {
        areaSqFt: 4000,
        monthlyContractualRentRupees: 100_000,
        rentEvidenceSource: 'MARKET_RENTAL_COMPS',
        vacancyRatePct: 0,
        occupancyRatePct: 80,
        operatingExpensesAnnualRupees: 180_000,
        localCapRatePct: 7.5,
        localCapRateEvidenceNote: 'Commercial comp note',
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Occupancy/vacancy mismatch test',
    });
    expect(mismatch.calculationTrace.occupancyVacancyMismatch).toBe(true);
    expect(mismatch.limitations.some((l) => l.includes('HUMAN_REVIEW_REQUIRED') && l.includes('do not reconcile to 100%'))).toBe(true);
    expect(mismatch.assumptions.some((a) => a.includes('Claimed Contractual Rent (Unverified Source)'))).toBe(true);

    const negativeItemised = runIncomeCapitalisationEngine({
      input: {
        areaSqFt: 4000,
        monthlyMarketRentRupees: 100_000,
        rentEvidenceSource: 'MARKET_RENTAL_COMPS',
        vacancyRatePct: 5,
        maintenanceAnnualRupees: -5000,
        localCapRatePct: 7.5,
        localCapRateEvidenceNote: 'Commercial comp note',
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Negative itemised opex guard',
    });
    expect(negativeItemised.indicatedValuePaise).toBeNull();
  });

  it('17. Master 5.15B-H4: backtest enforces VERIFIED_REGISTERED + non-empty deedId for targets and handles invalid cutoff date', () => {
    const invalidCutoff = runWalkForwardBacktest({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      city: 'Ahmedabad',
      asOfCutoffDate: new Date('not-a-valid-date'),
      historicalRecords: [],
    });
    expect(invalidCutoff.status).toBe('INSUFFICIENT_DATA');
    expect(invalidCutoff.asOfCutoffDateIso).toBe('INVALID_DATE');
    expect(invalidCutoff.antiLeakageVerified).toBe(false);

    const records: BacktestSampleRecord[] = [
      { ...makeDeed({ id: 'r1', deedId: 'DR-1', transactionDate: '2026-01-10' }), city: 'Ahmedabad' },
      { ...makeDeed({ id: 'r2', deedId: 'DR-2', transactionDate: '2026-02-10' }), city: 'Ahmedabad' },
      { ...makeDeed({ id: 'r3', deedId: 'DR-3', transactionDate: '2026-03-10' }), city: 'Ahmedabad' },
      // Post-cutoff non-registered targets MUST be excluded
      { ...makeDeed({ id: 't-user-doc', deedId: 'DU-1', transactionDate: '2026-08-01', verificationStatus: 'USER_DOCUMENT' }), city: 'Ahmedabad' },
      { ...makeDeed({ id: 't-prof', deedId: 'DP-1', transactionDate: '2026-08-10', verificationStatus: 'VERIFIED_PROFESSIONAL' }), city: 'Ahmedabad' },
      // Post-cutoff VERIFIED_REGISTERED missing deedId MUST be excluded
      { ...makeDeed({ id: 't-no-deed', deedId: '   ', transactionDate: '2026-08-20', verificationStatus: 'VERIFIED_REGISTERED' }), city: 'Ahmedabad' },
    ];
    const res = runWalkForwardBacktest({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      city: 'Ahmedabad',
      asOfCutoffDate: new Date('2026-06-01'),
      historicalRecords: records,
      dataOrigin: 'SYNTHETIC_FIXTURE',
    });
    expect(res.status).toBe('INSUFFICIENT_DATA');
    expect(res.sampleCount).toBe(0);
    expect(res.excludedAskingOrInvalidTargetsCount).toBe(3);
    expect(res.antiLeakageVerified).toBe(false);
  });

  it('18. Master 5.15B-H3: backtest API route validates cutoff date, preserves deedId fields, and returns 422 without persisting INSUFFICIENT_DATA', async () => {
    vi.resetModules();
    const createBacktestRun = vi.fn();
    const createAuditEvent = vi.fn();
    vi.doMock('@/lib/auth/session', () => ({
      getSession: vi.fn().mockResolvedValue({ user: { id: 'user-m515b' } }),
    }));
    vi.doMock('@/lib/real-estate-intelligence/rate-limit', () => ({
      checkRateLimitAsync: vi.fn().mockResolvedValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60_000 }),
      buildRateLimitHeaders: vi.fn().mockReturnValue({}),
      getClientIpFromHeaders: vi.fn().mockReturnValue('127.0.0.1'),
    }));
    vi.doMock('@/lib/db', () => ({
      db: {
        valuationBacktestRun: { create: createBacktestRun },
        valuationAuditEvent: { create: createAuditEvent },
      },
    }));

    const { POST } = await import('@/app/api/real-estate/valuation/backtest/route');

    // Invalid cutoff date -> 400 (never 500 RangeError)
    const badDateReq = new NextRequest('http://localhost/api/real-estate/valuation/backtest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assetCategory: 'RESIDENTIAL_APARTMENT',
        city: 'Ahmedabad',
        asOfCutoffDate: 'not-a-date',
        historicalRecords: [
          { ...makeDeed({ id: 'a1', deedId: 'DA-1' }), city: 'Ahmedabad' },
          { ...makeDeed({ id: 'a2', deedId: 'DA-2' }), city: 'Ahmedabad' },
        ],
      }),
    });
    const badDateRes = await POST(badDateReq);
    expect(badDateRes.status).toBe(400);
    expect(createBacktestRun).not.toHaveBeenCalled();

    // Insufficient data -> 422 without persisting misleading mdapePct=0 row
    const insuffReq = new NextRequest('http://localhost/api/real-estate/valuation/backtest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assetCategory: 'RESIDENTIAL_APARTMENT',
        city: 'Ahmedabad',
        asOfCutoffDate: '2026-06-01',
        historicalRecords: [
          { ...makeDeed({ id: 'i1', deedId: 'DI-1', transactionDate: '2026-01-10' }), city: 'Ahmedabad' },
          { ...makeDeed({ id: 'i2', deedId: 'DI-2', transactionDate: '2026-08-10' }), city: 'Ahmedabad' },
        ],
      }),
    });
    const insuffRes = await POST(insuffReq);
    expect(insuffRes.status).toBe(422);
    expect(createBacktestRun).not.toHaveBeenCalled();

    // Valid records WITH deedId preserved -> 201 and persisted with sampleCount=1
    createBacktestRun.mockResolvedValueOnce({ id: 'bt-run-1', sampleCount: 1 });
    createAuditEvent.mockResolvedValueOnce({ id: 'aud-1' });
    const okReq = new NextRequest('http://localhost/api/real-estate/valuation/backtest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assetCategory: 'RESIDENTIAL_APARTMENT',
        city: 'Ahmedabad',
        asOfCutoffDate: '2026-06-01',
        historicalRecords: [
          { ...makeDeed({ id: 'p1', deedId: 'DP-1', transactionDate: '2026-01-10' }), city: 'Ahmedabad' },
          { ...makeDeed({ id: 'p2', deedId: 'DP-2', transactionDate: '2026-02-10' }), city: 'Ahmedabad' },
          { ...makeDeed({ id: 'p3', deedId: 'DP-3', transactionDate: '2026-03-10' }), city: 'Ahmedabad' },
          { ...makeDeed({ id: 't1', deedId: 'DT-1', transactionDate: '2026-08-10', transactionValueRupees: 9_700_000 }), city: 'Ahmedabad' },
        ],
      }),
    });
    const okRes = await POST(okReq);
    expect(okRes.status).toBe(201);
    const okJson = await okRes.json();
    expect(okJson.details.sampleCount).toBe(1);
    expect(okJson.details.dataOrigin).toBe('CALLER_SUPPLIED');
    expect(okJson.details.antiLeakageVerified).toBe(true);
    expect(createBacktestRun).toHaveBeenCalledTimes(1);
    vi.doUnmock('@/lib/auth/session');
    vi.doUnmock('@/lib/real-estate-intelligence/rate-limit');
    vi.doUnmock('@/lib/db');
  });

  it('19. Master 5.15B-M6: sales-comparison explicitly discloses heuristic uncalibrated adjustment factors', () => {
    const res = runSalesComparisonEngine({
      subject: {
        assetCategory: 'RESIDENTIAL_APARTMENT',
        locality: 'South Bopal',
        areaSqFt: 1200,
        areaDefinition: 'CARPET',
      },
      comparables: [
        makeDeed({ id: 'h1', deedId: 'DH-1' }),
        makeDeed({ id: 'h2', deedId: 'DH-2' }),
        makeDeed({ id: 'h3', deedId: 'DH-3' }),
      ],
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Heuristic disclosure check',
    });
    expect(res.assumptions.some((a) => a.includes('heuristic rule-based assumptions') && a.includes('NOT yet empirically calibrated'))).toBe(true);
  });

  it('20. Master 5.15C: enforces exact canonical 12-factor numbering, names, Factor 7 legal gate, Factor 10 financial costs, and INSUFFICIENT_DATA honesty across all 4 tracks', () => {
    const expectedNames: Array<[number, string]> = [
      [1, 'Individual Property Characteristics'],
      [2, 'Project & Developer Quality'],
      [3, 'Location & Micro-Market'],
      [4, 'Infrastructure & Future Development'],
      [5, 'Registered Transaction Intelligence'],
      [6, 'Market Supply & Demand'],
      [7, 'Legal & Statutory Factors'],
      [8, 'Building Condition & Construction Quality'],
      [9, 'Environmental & Neighbourhood Risks'],
      [10, 'Financial & Ownership Costs'],
      [11, 'Rental & Income Potential'],
      [12, 'Economic & Historical Market Trends'],
    ];

    const categories = [
      'RESIDENTIAL_APARTMENT',
      'COMMERCIAL_OFFICE',
      'INDUSTRIAL_BUILDING',
      'VACANT_URBAN_LAND',
    ] as const;

    for (const assetCategory of categories) {
      const empty = runExtendedTwelveFactorAnalysis({
        assetCategory,
        legalRegulatoryStatus: 'ISSUES_FLAGGED',
      });
      expect(empty.factors).toHaveLength(12);
      expect(empty.totalValueDriversCount).toBe(11);
      expect(empty.assessedDriversCount).toBe(0);
      expect(empty.valueDriverCompositeScore).toBeNull();
      expect(empty.sectorWeightedCompositeScore).toBeNull();

      for (const [num, name] of expectedNames) {
        expect(CANONICAL_TWELVE_FACTOR_NAMES[num]).toBe(name);
        const item = empty.factors.find((f) => f.factorNumber === num)!;
        expect(item).toBeDefined();
        expect(item.factorName).toBe(name);

        if (num === 7) {
          expect(item.domain).toBe('LEGAL_RISK_INDICATOR');
          expect(item.status).toBe('SEPARATED_RISK_GATE');
          expect(item.score).toBeNull();
          expect(item.sectorWeightPct).toBe(0);
          expect(item.sectorRelevance).toBe('SEPARATED_GATE');
          expect(item.rationale).toContain('ISSUES_FLAGGED');
        } else {
          expect(item.domain).toBe('VALUE_DRIVER');
          expect(item.status).toBe('INSUFFICIENT_DATA');
          expect(item.score).toBeNull();
          expect(item.sectorWeightPct).toBeGreaterThan(0);
          expect(item.rationale).toContain('INSUFFICIENT_DATA');
        }
      }
      expect(empty.factors.reduce((sum, f) => sum + f.sectorWeightPct, 0)).toBe(100);
    }

    // Factor 10 (Financial & Ownership Costs) behaves strictly as a value driver; Factor 7 never blends into composite
    const populated = runExtendedTwelveFactorAnalysis({
      assetCategory: 'COMMERCIAL_OFFICE',
      propertyCharacteristicsScore: 80,
      projectDeveloperQualityScore: 70,
      locationQualityScore: 90,
      infrastructureAccessScore: 85,
      comparableEvidenceScore: 75,
      supplyDemandScore: 65,
      constructionQualityScore: 80,
      ageDepreciationScore: 60, // dampened blend -> 0.6*80 + 0.4*60 = 72
      environmentalNeighbourhoodScore: 70,
      financialOwnershipCostsScore: 55,
      rentalPotentialScore: 88,
      marketConditionsScore: 62,
      legalRegulatoryStatus: 'ISSUES_FLAGGED',
    });
    expect(populated.assessedDriversCount).toBe(11);
    expect(populated.factors.find((f) => f.factorNumber === 7)?.score).toBeNull();
    expect(populated.factors.find((f) => f.factorNumber === 7)?.status).toBe('SEPARATED_RISK_GATE');
    expect(populated.factors.find((f) => f.factorNumber === 8)?.score).toBe(72);
    expect(populated.factors.find((f) => f.factorNumber === 10)?.score).toBe(55);
    expect(populated.factors.find((f) => f.factorNumber === 10)?.status).toBe('ASSESSED');
    expect(populated.factors.find((f) => f.factorNumber === 10)?.domain).toBe('VALUE_DRIVER');
    expect(populated.factors.find((f) => f.factorNumber === 11)?.score).toBe(88);
    expect(populated.factors.find((f) => f.factorNumber === 12)?.score).toBe(62);
    expect(populated.valueDriverCompositeScore).not.toBeNull();
    expect(populated.sectorWeightedCompositeScore).not.toBeNull();

    // Changing legalRegulatoryStatus MUST NEVER alter numeric value-driver composite scores
    const clearLegal = runExtendedTwelveFactorAnalysis({
      assetCategory: 'COMMERCIAL_OFFICE',
      propertyCharacteristicsScore: 80,
      projectDeveloperQualityScore: 70,
      locationQualityScore: 90,
      infrastructureAccessScore: 85,
      comparableEvidenceScore: 75,
      supplyDemandScore: 65,
      constructionQualityScore: 80,
      ageDepreciationScore: 60,
      environmentalNeighbourhoodScore: 70,
      financialOwnershipCostsScore: 55,
      rentalPotentialScore: 88,
      marketConditionsScore: 62,
      legalRegulatoryStatus: 'VERIFIED_CLEAR_DOCS',
    });
    expect(clearLegal.valueDriverCompositeScore).toBe(populated.valueDriverCompositeScore);
    expect(clearLegal.sectorWeightedCompositeScore).toBe(populated.sectorWeightedCompositeScore);
  });

  it('21. Master 5.15C F-01: evaluate route keeps Factor 5 INSUFFICIENT_DATA when Sales Comparison abstains (evidenceScore 0), preserves positive score, and honours explicit override', async () => {
    vi.resetModules();
    const mockCase = {
      id: 'case-f01',
      referenceCode: 'VAL-F01',
      ownerUserId: 'user-f01',
      assetCategory: 'RESIDENTIAL_APARTMENT',
      valuationPurpose: 'MARKET_SALE',
      propertyTitle: 'F-01 Regression Flat',
      locality: 'South Bopal',
      city: 'Ahmedabad',
      state: 'Gujarat',
      surveyOrPlotNumber: null,
      reraNumber: null,
      linkedRiskInvestigationId: null,
      areaSpecs: [{ areaDefinition: 'CARPET', standardisedSqFt: 1200 }],
      reconciliations: [],
    };
    const dbMock = {
      valuationCase: {
        findUnique: vi.fn().mockResolvedValue(mockCase),
        update: vi.fn().mockResolvedValue(mockCase),
      },
      valuationMethodOutput: {
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
        createMany: vi.fn().mockResolvedValue({ count: 5 }),
      },
      valuationDcfScenario: {
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
        createMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      valuationReconciliation: {
        create: vi.fn().mockResolvedValue({ id: 'rec-f01' }),
      },
      valuationAuditEvent: {
        create: vi.fn().mockResolvedValue({ id: 'aud-f01' }),
      },
      riskInvestigation: {
        findUnique: vi.fn(),
      },
    };
    vi.doMock('@/lib/auth/session', () => ({
      getSession: vi.fn().mockResolvedValue({ user: { id: 'user-f01' } }),
    }));
    vi.doMock('@/lib/real-estate-intelligence/rate-limit', () => ({
      checkRateLimitAsync: vi.fn().mockResolvedValue({ allowed: true, remaining: 29, resetAt: Date.now() + 60_000 }),
      buildRateLimitHeaders: vi.fn().mockReturnValue({}),
      getClientIpFromHeaders: vi.fn().mockReturnValue('127.0.0.1'),
    }));
    vi.doMock('@/lib/db', () => ({ db: dbMock }));

    const { POST } = await import('@/app/api/real-estate/valuation/cases/[id]/evaluate/route');
    const makeReq = (payload: Record<string, unknown>) =>
      new NextRequest('http://localhost/api/real-estate/valuation/cases/case-f01/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

    // Case A: Sales Comparison abstains (0 comparables -> evidenceScore 0), no explicit override -> Factor 5 MUST stay INSUFFICIENT_DATA (null)
    const abstainedRes = await POST(makeReq({ comparables: [] }), { params: Promise.resolve({ id: 'case-f01' }) });
    expect(abstainedRes.status).toBe(200);
    const abstainedJson = await abstainedRes.json();
    const f5Abstained = abstainedJson.outputs.twelveFactorSummary.factors.find(
      (f: { factorNumber: number }) => f.factorNumber === 5
    );
    expect(f5Abstained.score).toBeNull();
    expect(f5Abstained.status).toBe('INSUFFICIENT_DATA');
    expect(abstainedJson.outputs.twelveFactorSummary.assessedDriversCount).toBe(0);
    expect(abstainedJson.outputs.twelveFactorSummary.valueDriverCompositeScore).toBeNull();

    // Case B: Valid positive Sales Comparison evidenceScore (3 verified deeds) -> Factor 5 ASSESSED with positive score
    const threeDeeds = [
      makeDeed({ id: 'f01-1', deedId: 'F01-D1' }),
      makeDeed({ id: 'f01-2', deedId: 'F01-D2' }),
      makeDeed({ id: 'f01-3', deedId: 'F01-D3' }),
    ];
    const validRes = await POST(makeReq({ comparables: threeDeeds }), { params: Promise.resolve({ id: 'case-f01' }) });
    expect(validRes.status).toBe(200);
    const validJson = await validRes.json();
    const f5Valid = validJson.outputs.twelveFactorSummary.factors.find(
      (f: { factorNumber: number }) => f.factorNumber === 5
    );
    expect(f5Valid.status).toBe('ASSESSED');
    expect(f5Valid.score).toBeGreaterThan(0);

    // Case C: Explicit twelveFactorInputs.comparableEvidenceScore takes precedence (even when Sales Comparison abstains)
    const overrideRes = await POST(
      makeReq({ comparables: [], twelveFactorInputs: { comparableEvidenceScore: 42 } }),
      { params: Promise.resolve({ id: 'case-f01' }) }
    );
    expect(overrideRes.status).toBe(200);
    const overrideJson = await overrideRes.json();
    const f5Override = overrideJson.outputs.twelveFactorSummary.factors.find(
      (f: { factorNumber: number }) => f.factorNumber === 5
    );
    expect(f5Override.status).toBe('ASSESSED');
    expect(f5Override.score).toBe(42);

    // Case D: Explicit override also takes precedence over a positive Sales Comparison evidenceScore
    const overridePosRes = await POST(
      makeReq({ comparables: threeDeeds, twelveFactorInputs: { comparableEvidenceScore: 55 } }),
      { params: Promise.resolve({ id: 'case-f01' }) }
    );
    expect(overridePosRes.status).toBe(200);
    const overridePosJson = await overridePosRes.json();
    const f5OverridePos = overridePosJson.outputs.twelveFactorSummary.factors.find(
      (f: { factorNumber: number }) => f.factorNumber === 5
    );
    expect(f5OverridePos.status).toBe('ASSESSED');
    expect(f5OverridePos.score).toBe(55);

    vi.doUnmock('@/lib/auth/session');
    vi.doUnmock('@/lib/real-estate-intelligence/rate-limit');
    vi.doUnmock('@/lib/db');
  });
});
