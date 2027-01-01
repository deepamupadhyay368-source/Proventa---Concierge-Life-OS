import { describe, it, expect } from 'vitest';
import {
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
  it('1. classifies all sectors cleanly and enforces 100% value-driver weight sums with Factor 10 separated at 0%', () => {
    expect(classifyValuationSector('RESIDENTIAL_APARTMENT')).toBe('RESIDENTIAL');
    expect(classifyValuationSector('VILLA_INDEPENDENT_HOUSE')).toBe('RESIDENTIAL');
    expect(classifyValuationSector('COMMERCIAL_OFFICE')).toBe('COMMERCIAL');
    expect(classifyValuationSector('RETAIL')).toBe('COMMERCIAL');
    expect(classifyValuationSector('INDUSTRIAL_BUILDING')).toBe('INDUSTRIAL');
    expect(classifyValuationSector('WAREHOUSE_LOGISTICS')).toBe('INDUSTRIAL');
    expect(classifyValuationSector('INDUSTRIAL_PLOT')).toBe('INDUSTRIAL');
    expect(classifyValuationSector('AGRICULTURAL_LAND')).toBe('LAND_OR_SPECIALISED');

    for (const profile of Object.values(SECTOR_TRACK_PROFILES)) {
      const f10 = profile.factorWeights[10];
      expect(f10.relevance).toBe('SEPARATED_GATE');
      expect(f10.weightPct).toBe(0);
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

    // TRIPLE_NET without itemised landlord expenses uses INR 0 and discloses it honestly
    const nnn = runIncomeCapitalisationEngine({
      input: {
        areaSqFt: 10000,
        monthlyContractualRentRupees: 250_000,
        rentEvidenceSource: 'VERIFIED_LEASE',
        vacancyRatePct: 0,
        localCapRatePct: 8.5,
        localCapRateEvidenceNote: 'Sanand/Changodar logistics cap benchmark',
        leaseStructure: 'TRIPLE_NET',
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'NNN warehouse lease',
    });
    expect(Number(nnn.totalOpexPaise)).toBe(0);
    expect(nnn.limitations.some((l) => l.includes('TRIPLE_NET'))).toBe(true);

    // Plant & machinery excluded without documentary source; included with source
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
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Industrial plant test with source',
    });
    expect(withSource.calculationTrace.plantAndMachineryIncludedRupees).toBe(5_000_000);
  });

  it('6. 12-factor produces distinct sector-weighted informational scores while keeping Factor 10 separated', () => {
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
    expect(res.factors.find((f) => f.factorNumber === 10)?.score).toBeNull();
    expect(res.factors.find((f) => f.factorNumber === 10)?.sectorWeightPct).toBe(0);
    expect(res.factors.find((f) => f.factorNumber === 10)?.status).toBe('SEPARATED_RISK_GATE');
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
});
