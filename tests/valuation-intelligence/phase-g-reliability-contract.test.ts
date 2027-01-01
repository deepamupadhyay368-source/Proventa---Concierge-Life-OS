import { describe, expect, it } from 'vitest';
import {
  ALL_ASSET_CATEGORIES,
  rupeesToPaise,
} from '@/lib/valuation-intelligence/types';
import {
  convertAreaDefinition,
  standardiseMeasurement,
} from '@/lib/valuation-intelligence/unit-standardiser';
import { selectValuationMethodologies } from '@/lib/valuation-intelligence/methodology-selector';
import { runSalesComparisonEngine } from '@/lib/valuation-intelligence/engines/sales-comparison-engine';
import { runIncomeCapitalisationEngine } from '@/lib/valuation-intelligence/engines/income-capitalisation-engine';
import { runCostApproachEngine } from '@/lib/valuation-intelligence/engines/cost-approach-engine';
import { runLandResidualEngine } from '@/lib/valuation-intelligence/engines/land-residual-engine';
import { runDcfEngine } from '@/lib/valuation-intelligence/engines/dcf-engine';
import { buildRiskAdjustedAssessment } from '@/lib/valuation-intelligence/risk-integration';
import { reconcileValuation } from '@/lib/valuation-intelligence/reconciliation-engine';
import { runExtendedTwelveFactorAnalysis } from '@/lib/valuation-intelligence/twelve-factor-adapter';
import { evaluateControlledRiskToValuation } from '@/lib/shared-intelligence/risk-valuation-bridge';
import { computeSixDimensionRiskAssessment } from '@/lib/risk-intelligence/six-dimension-scoring';
import { runFinancialAnomalyEngine } from '@/lib/risk-intelligence/engines/financial-anomaly-engine';
import { evaluateLitigationEntityMatch, runLitigationEngine } from '@/lib/risk-intelligence/engines/litigation-engine';
import { verifyFileMagicBytes } from '@/lib/risk-intelligence/document-pipeline';

describe('Phase G — Valuation & Escrow Risk Reliability Contract Suite', () => {
  it('1. Enforces explicit Gujarat regionalVariant for BIGHA and guards against negative/zero/NaN measurements', () => {
    expect(() =>
      standardiseMeasurement({
        value: 1,
        unit: 'BIGHA',
        areaDefinition: 'LAND_RECORD',
      })
    ).toThrow(/regionalVariant/i);

    const stdBigha = standardiseMeasurement({
      value: 1,
      unit: 'BIGHA',
      areaDefinition: 'LAND_RECORD',
      regionalVariant: 'GUJARAT_STANDARD_BIGHA',
    });
    const puccaBigha = standardiseMeasurement({
      value: 1,
      unit: 'BIGHA',
      areaDefinition: 'LAND_RECORD',
      regionalVariant: 'GUJARAT_PUCCA_BIGHA',
    });
    expect(puccaBigha.standardisedSqFt).toBeGreaterThan(stdBigha.standardisedSqFt);

    expect(() =>
      standardiseMeasurement({ value: 0, unit: 'SQ_FT', areaDefinition: 'CARPET' })
    ).toThrow(/positive finite/i);

    expect(() =>
      convertAreaDefinition({
        areaSqFt: 1000,
        fromDefinition: 'CARPET',
        toDefinition: 'BUILT_UP',
      })
    ).toThrow(/explicit documented conversion ratio/i);
  });

  it('2. Selects appropriate methodologies across ALL 11 asset categories and marks missing evidence INSUFFICIENT_EVIDENCE', () => {
    expect(ALL_ASSET_CATEGORIES).toHaveLength(11);

    for (const category of ALL_ASSET_CATEGORIES) {
      const noEvidence = selectValuationMethodologies({
        assetCategory: category,
        valuationPurpose: 'MARKET_SALE',
        evidence: {
          verifiedComparableCount: 0,
          listingComparableCount: 0,
          hasRentalEvidence: false,
          hasLocalCapRateEvidence: false,
          hasLandValueEvidence: false,
          hasConstructionCostEvidence: false,
          hasVerifiedZoningAndFsi: false,
          hasDevelopmentBudgetInputs: false,
          hasDcfProjectionInputs: false,
        },
      });
      expect(noEvidence).toHaveLength(5);
      // With zero evidence, no method may claim PRIMARY or SUPPORTING
      expect(noEvidence.every((s) => s.status === 'INSUFFICIENT_EVIDENCE' || s.status === 'INAPPLICABLE')).toBe(true);

      const fullEvidence = selectValuationMethodologies({
        assetCategory: category,
        valuationPurpose: 'INVESTMENT_ANALYSIS',
        evidence: {
          verifiedComparableCount: 4,
          listingComparableCount: 1,
          hasRentalEvidence: true,
          hasLocalCapRateEvidence: true,
          hasLandValueEvidence: true,
          hasConstructionCostEvidence: true,
          hasVerifiedZoningAndFsi: true,
          hasDevelopmentBudgetInputs: true,
          hasDcfProjectionInputs: true,
        },
      });
      expect(fullEvidence.some((s) => s.status === 'PRIMARY')).toBe(true);
    }
  });

  it('3. Guards zero/invalid denominators & negative edge cases across Income, Cost, Land Residual, and DCF engines', () => {
    // Income: vacancy >= 100% or capRate <= 0 -> INSUFFICIENT_EVIDENCE
    const badVacancy = runIncomeCapitalisationEngine({
      input: {
        areaSqFt: 1200,
        monthlyMarketRentRupees: 40000,
        rentEvidenceSource: 'MARKET_RENTAL_COMPS',
        vacancyRatePct: 100,
        localCapRatePct: 4.5,
        localCapRateEvidenceNote: 'Ahmedabad market survey',
      },
      selectionStatus: 'SUPPORTING',
      selectionRationale: 'Test',
    });
    expect(badVacancy.indicatedValuePaise).toBeNull();
    expect(badVacancy.selectionStatus).toBe('INSUFFICIENT_EVIDENCE');

    // Income: opex > EGI floors NOI at 0 and appends limitation note
    const negNoi = runIncomeCapitalisationEngine({
      input: {
        areaSqFt: 1200,
        monthlyMarketRentRupees: 10000,
        rentEvidenceSource: 'MARKET_RENTAL_COMPS',
        vacancyRatePct: 10,
        operatingExpensesAnnualRupees: 200000,
        localCapRatePct: 5,
        localCapRateEvidenceNote: 'Ahmedabad market survey',
      },
      selectionStatus: 'SUPPORTING',
      selectionRationale: 'Test',
    });
    expect(negNoi.noiAnnualPaise).toBe(BigInt(0));
    expect(negNoi.limitations.some((l) => /exceed Effective Gross Income/i.test(l))).toBe(true);

    // DCF: discountRatePct <= 0 -> INSUFFICIENT_EVIDENCE (never silent clamp)
    const badDcf = runDcfEngine({
      input: {
        initialAcquisitionPriceRupees: 10_000_000,
        acquisitionCostsPct: 6,
        holdingPeriodYears: 5,
        year1GrossRentRupees: 600_000,
        rentalGrowthPct: 5,
        vacancyPct: 5,
        opexPctOfEgi: 15,
        annualCapexPctOfEgi: 3,
        discountRatePct: 0,
        terminalCapRatePct: 6,
      },
      selectionStatus: 'SUPPORTING',
      selectionRationale: 'Test',
    });
    expect(badDcf.indicatedValuePaise).toBeNull();
    expect(badDcf.selectionStatus).toBe('INSUFFICIENT_EVIDENCE');

    // Cost approach: missing land value -> INSUFFICIENT_EVIDENCE
    const missingCost = runCostApproachEngine({
      input: {
        assetCategory: 'INDUSTRIAL_BUILDING',
        city: 'Ahmedabad',
        landAreaSqFt: 5000,
        landRatePerSqFtRupees: 0,
        landEvidenceSource: 'Missing',
        buildingBuiltUpAreaSqFt: 3000,
        constructionGrade: 'STANDARD',
        buildingAgeYears: 5,
        economicLifeYears: 50,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Test',
    });
    expect(missingCost.indicatedValuePaise).toBeNull();

    // Land Residual: unfeasible development floors indicatedValuePaise at 0 while preserving negative trace
    const unfeasibleResidual = runLandResidualEngine({
      input: {
        zoningAndFsiVerified: true,
        zoningClassification: 'R1',
        permissibleFsi: 1.8,
        landAreaSqFt: 10000,
        saleableEfficiencyRatio: 0.8,
        expectedSaleRatePerSqFtRupees: 3500,
        constructionCostPerSqFtRupees: 3200,
        professionalFeesPctOfConstruction: 6,
        statutoryApprovalCostPctOfConstruction: 6,
        contingencyPctOfHardCosts: 5,
        marketingAndAdminPctOfGdv: 3,
        financeInterestRatePct: 12,
        developmentTimelineMonths: 24,
        absorptionPeriodMonths: 24,
        developerRequiredProfitPctOfGdv: 18,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Test',
    });
    expect(unfeasibleResidual.indicatedValuePaise).toBe(BigInt(0));
    expect(Number(unfeasibleResidual.calculationTrace.residualLandValueRupees)).toBeLessThan(0);
  });

  it('4. Recomputes riskAdjustedIndicativeScenarioPaise during reconciliation without double-counting or arbitrary % haircuts', () => {
    const salesOut = runSalesComparisonEngine({
      subject: { assetCategory: 'RESIDENTIAL_APARTMENT', locality: 'Bodakdev', areaSqFt: 1500, areaDefinition: 'CARPET' },
      comparables: [
        {
          id: 'c1',
          deedId: 'DEED-BDK-01',
          label: 'Deed 1',
          assetCategory: 'RESIDENTIAL_APARTMENT',
          locality: 'Bodakdev',
          transactionDate: '2026-08-01',
          areaSqFt: 1500,
          areaDefinition: 'CARPET',
          transactionValueRupees: 15_000_000,
          verificationStatus: 'VERIFIED_REGISTERED',
          evidenceSource: 'Gujarat IGR Index-II',
          evidenceClassification: 'VERIFIED_TRANSACTION',
        },
        {
          id: 'c2',
          deedId: 'DEED-BDK-02',
          label: 'Deed 2',
          assetCategory: 'RESIDENTIAL_APARTMENT',
          locality: 'Bodakdev',
          transactionDate: '2026-08-01',
          areaSqFt: 1500,
          areaDefinition: 'CARPET',
          transactionValueRupees: 15_000_000,
          verificationStatus: 'VERIFIED_REGISTERED',
          evidenceSource: 'Gujarat IGR Index-II',
          evidenceClassification: 'VERIFIED_TRANSACTION',
        },
        {
          id: 'c3',
          deedId: 'DEED-BDK-03',
          label: 'Deed 3',
          assetCategory: 'RESIDENTIAL_APARTMENT',
          locality: 'Bodakdev',
          transactionDate: '2026-08-01',
          areaSqFt: 1500,
          areaDefinition: 'CARPET',
          transactionValueRupees: 15_000_000,
          verificationStatus: 'VERIFIED_REGISTERED',
          evidenceSource: 'Gujarat IGR Index-II',
          evidenceClassification: 'VERIFIED_TRANSACTION',
        },
      ],
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Verified Index-II comparable',
    });

    const riskOut = buildRiskAdjustedAssessment({
      unadjustedMarketValuePaise: null, // Simulate evaluate/route.ts calling before reconciliation
      riskIndicators: [
        {
          category: 'TITLE_OWNERSHIP',
          severity: 'HIGH',
          title: 'Recorded Bank Mortgage Charge',
          description: 'Registered equitable mortgage recorded in Index-II.',
          evidenceReference: 'DOC-EC-2026',
          quantifiedExposureRupees: 2_000_000,
          quantifiedFormulaNote: 'Unpaid principal charge verified in Sub-Registrar EC.',
        },
        {
          category: 'LITIGATION',
          severity: 'MODERATE',
          title: 'Unquantified Civil Boundary Suit',
          description: 'Pending civil suit without monetary claim.',
          evidenceReference: 'CS-104-2025',
          quantifiedExposureRupees: null,
          quantifiedFormulaNote: null,
        },
      ],
      evidenceConfidence: 'MEDIUM',
    });

    const reconciled = reconcileValuation({
      areaSqFt: 1500,
      areaDefinition: 'CARPET',
      methodResults: [salesOut],
      adjustedComparables: salesOut.adjustedComparables,
      incomeDetails: { monthlyRentRupees: null, vacancyPct: null, rentEvidenceSource: null },
      dcfScenarios: [],
      riskAdjustedOutput: riskOut,
      twelveFactorSummary: runExtendedTwelveFactorAnalysis({
        assetCategory: 'RESIDENTIAL_APARTMENT',
        comparableEvidenceScore: salesOut.evidenceScore,
        infrastructureStage: 'OPERATIONAL',
        legalRegulatoryStatus: 'ISSUES_FLAGGED',
      }),
      missingInformation: [],
      sourcesSearchedCount: 5,
      sourcesUnavailableCount: 2,
    });

    expect(reconciled.marketValueOutput.estimatedMarketValuePaise).toBe(rupeesToPaise(15_000_000));
    expect(reconciled.riskAdjustedOutput.arbitraryDeductionApplied).toBe(false);
    expect(reconciled.riskAdjustedOutput.quantifiedFinancialExposurePaise).toBe(rupeesToPaise(2_000_000));
    expect(reconciled.riskAdjustedOutput.riskAdjustedIndicativeScenarioPaise).toBe(rupeesToPaise(13_000_000));
  });

  it('5. Enforces 90-day staleness guard in Risk-to-Valuation bridge & non-accusatory escrow / anti-homonym litigation safeguards', () => {
    const bridge = evaluateControlledRiskToValuation({
      unadjustedMarketValueRupees: 15_000_000,
      referenceDateIso: '2026-12-01T00:00:00.000Z',
      maxEvidenceAgeDays: 90,
      payload: {
        canonicalEntityKey: 'PV-AMD-TEST-001',
        riskInvestigationId: 'inv-1',
        overallRiskBand: 'HIGH',
        criticalOverrideTriggered: false,
        generatedAtIso: '2026-12-01T00:00:00.000Z',
        items: [
          {
            findingId: 'stale-1',
            dimension: 'LEGAL_AND_TITLE',
            severity: 'HIGH',
            confidence: 'HIGH',
            title: 'Stale Charge Record',
            summary: 'Checked 120 days ago.',
            evidenceReference: 'EC-OLD',
            sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
            relevanceToValue: 'Encumbrance',
            quantifiedExposureRupees: 1_000_000,
            treatmentFormula: 'Direct balance',
            dateLastCheckedIso: '2026-07-01T00:00:00.000Z',
            requiresHumanReview: true,
          },
        ],
      },
    });
    expect(bridge.arbitraryPercentageDeductionApplied).toBe(false);
    expect(bridge.staleEvidenceWarnings).toHaveLength(1);
    expect(bridge.documentedQuantifiedExposures).toHaveLength(0);
    expect(bridge.totalDocumentedExposureRupees).toBeNull();

    // Escrow anomaly never asserts proven diversion
    const finFindings = runFinancialAnomalyEngine([
      {
        reraNumber: 'PR/GJ/AHMEDABAD/TEST/001',
        reportingPeriod: 'Q1-2026',
        asOfDate: '2026-03-31',
        collectionsReportedPaise: rupeesToPaise(10_000_000),
        depositedIn70PctAccountPaise: rupeesToPaise(4_000_000),
        form1Present: true,
        form2Present: true,
        form3Present: true,
        form5Present: false,
      },
    ]);
    expect(finFindings.length).toBeGreaterThan(0);
    for (const f of finFindings) {
      expect(f.description.toLowerCase()).not.toMatch(/proven fraud|guilty of diversion|criminal/);
    }

    // Litigation name-only match is AMBIGUOUS, never HIGH
    const match = evaluateLitigationEntityMatch({
      targetName: 'Shreeji Developers',
      casePartyName: 'Shreeji Developers',
      corroboratingIdentifiers: {},
    });
    expect(match.confidence).toBe('AMBIGUOUS');
    expect(match.requiresHumanConfirmation).toBe(true);

    const litOut = runLitigationEngine({
      cases: [
        {
          caseNumber: 'CS/99/2025',
          courtOrTribunal: 'Civil Court Ahmedabad',
          parties: ['Shreeji Developers'],
          category: 'TITLE_DISPUTE',
          proceduralStatus: 'STAYED',
          findingNature: 'ALLEGATION_UNADJUDICATED',
          entityMatchConfidence: 'AMBIGUOUS',
          entityMatchEvidence: 'Name only',
        },
      ],
      automatedEcourtsAvailable: false,
    });
    expect(litOut[0].isCriticalOverride).toBe(false);
    expect(litOut[0].classification).toBe('INSUFFICIENT_INFORMATION');

    // Six-dimension assessment preserves null for missing dimensions
    const sixDim = computeSixDimensionRiskAssessment({
      canonicalEntityKey: 'PV-AMD-TEST-001',
      buckets: {
        LEGAL_AND_TITLE: { findings: [], hasAnyData: false },
        RERA_COMPLIANCE: { findings: [], hasAnyData: false },
        ESCROW_AND_FINANCIAL_INTEGRITY: { findings: finFindings, hasAnyData: true },
        CONSTRUCTION_AND_DELIVERY: { findings: [], hasAnyData: false },
        PROMOTER_AND_DEVELOPER: { findings: [], hasAnyData: false },
        PLANNING_AND_REGULATORY: { findings: [], hasAnyData: false },
      },
    });
    expect(sixDim.dimensions.LEGAL_AND_TITLE.score).toBeNull();
    expect(sixDim.escrowIntegrityDisclosure.isProvenDiversion).toBe(false);
    expect(sixDim.escrowIntegrityDisclosure.publicFilingsCannotProveLiveBankBalance).toBe(true);

    // Spoofed HTML disguised as PDF must fail magic bytes check
    expect(verifyFileMagicBytes(Buffer.from('<!DOCTYPE html><html></html>'), 'application/pdf')).toBe(false);
    expect(verifyFileMagicBytes(Buffer.from('%PDF-1.4\n...'), 'application/pdf')).toBe(true);
  });
});
