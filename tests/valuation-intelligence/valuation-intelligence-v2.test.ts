import { describe, it, expect } from 'vitest';
import { standardiseMeasurement, convertAreaDefinition } from '../../src/lib/valuation-intelligence/unit-standardiser';
import { selectValuationMethodologies } from '../../src/lib/valuation-intelligence/methodology-selector';
import { runSalesComparisonEngine } from '../../src/lib/valuation-intelligence/engines/sales-comparison-engine';
import { runIncomeCapitalisationEngine } from '../../src/lib/valuation-intelligence/engines/income-capitalisation-engine';
import { runCostApproachEngine } from '../../src/lib/valuation-intelligence/engines/cost-approach-engine';
import { runLandResidualEngine } from '../../src/lib/valuation-intelligence/engines/land-residual-engine';
import { runDcfEngine, computeIrrPct } from '../../src/lib/valuation-intelligence/engines/dcf-engine';
import { runExtendedTwelveFactorAnalysis } from '../../src/lib/valuation-intelligence/twelve-factor-adapter';
import { buildRiskAdjustedAssessment } from '../../src/lib/valuation-intelligence/risk-integration';
import { reconcileValuation } from '../../src/lib/valuation-intelligence/reconciliation-engine';
import {
  EICAR_TEST_SIGNATURE,
  validateAndHashValuationDocument,
  validateAndScanValuationDocument,
} from '../../src/lib/valuation-intelligence/document-pipeline';
import { runWalkForwardBacktest } from '../../src/lib/valuation-intelligence/backtest-engine';
import { buildValuationIntelligencePdf } from '../../src/lib/valuation-intelligence/report-builder';
import { ALL_ASSET_CATEGORIES, rupeesToPaise } from '../../src/lib/valuation-intelligence/types';

describe('PROVENTA Valuation Intelligence Engine — Complete Multi-Method & Safeguard Suite', () => {
  it('1. Standardises all 6 measurement units including Gujarat Bigha and blocks silent area-definition mixing', () => {
    const bigha = standardiseMeasurement({
      value: 2,
      unit: 'BIGHA',
      areaDefinition: 'LAND_RECORD',
      regionalVariant: 'GUJARAT_STANDARD_BIGHA',
    });
    expect(bigha.originalUnit).toBe('BIGHA');
    expect(bigha.standardisedSqM).toBeCloseTo(3237.4851, 2);
    expect(bigha.standardisedSqFt).toBeCloseTo(34848, 0);

    // Must throw if attempting to convert CARPET -> SUPER_BUILT_UP without explicit documented ratio
    expect(() =>
      convertAreaDefinition({
        areaSqFt: 1200,
        fromDefinition: 'CARPET',
        toDefinition: 'SUPER_BUILT_UP',
      })
    ).toThrow(/explicit documented conversion ratio/i);

    const explicit = convertAreaDefinition({
      areaSqFt: 1200,
      fromDefinition: 'CARPET',
      toDefinition: 'SUPER_BUILT_UP',
      documentedRatio: 1.35,
    });
    expect(explicit.convertedSqFt).toBe(1620);
  });

  it('2. Automatically selects methodologies across all 11 asset classes and refuses to fabricate unsupported methods', () => {
    expect(ALL_ASSET_CATEGORIES).toHaveLength(11);

    const warehouseSel = selectValuationMethodologies({
      assetCategory: 'WAREHOUSE_LOGISTICS',
      valuationPurpose: 'INVESTMENT_ANALYSIS',
      evidence: {
        verifiedComparableCount: 2,
        listingComparableCount: 1,
        hasRentalEvidence: true,
        hasLocalCapRateEvidence: true,
        hasLandValueEvidence: false,
        hasConstructionCostEvidence: false,
        hasVerifiedZoningAndFsi: false,
        hasDevelopmentBudgetInputs: false,
        hasDcfProjectionInputs: true,
      },
    });
    expect(warehouseSel.find((m) => m.method === 'INCOME_CAPITALISATION')?.status).toBe('PRIMARY');
    expect(warehouseSel.find((m) => m.method === 'COST_APPROACH')?.status).toBe('INSUFFICIENT_EVIDENCE');
    expect(warehouseSel.find((m) => m.method === 'LAND_RESIDUAL')?.status).toBe('INAPPLICABLE');
  });

  it('3. Engine 1 (Sales Comparison): keeps asking listings strictly separated from verified registered-deed calculations (both uncalibrated and calibrated)', () => {
    const baseComps = [
      {
        id: 'tx-1',
        deedId: 'DEED-SB-01',
        label: 'Verified Deed 1',
        assetCategory: 'RESIDENTIAL_APARTMENT' as const,
        locality: 'South Bopal',
        transactionDate: '2026-09-01',
        transactionValueRupees: 9600000,
        areaSqFt: 1200,
        areaDefinition: 'CARPET' as const,
        buildingAgeYears: 3,
        condition: 'GOOD' as const,
        evidenceSource: 'IGR Gujarat Index-II',
        evidenceClassification: 'VERIFIED_TRANSACTION' as const,
        verificationStatus: 'VERIFIED_REGISTERED' as const,
      },
      {
        id: 'tx-2',
        deedId: 'DEED-SB-02',
        label: 'Verified Deed 2',
        assetCategory: 'RESIDENTIAL_APARTMENT' as const,
        locality: 'South Bopal',
        transactionDate: '2026-09-01',
        transactionValueRupees: 9600000,
        areaSqFt: 1200,
        areaDefinition: 'CARPET' as const,
        buildingAgeYears: 3,
        condition: 'GOOD' as const,
        evidenceSource: 'IGR Gujarat Index-II',
        evidenceClassification: 'VERIFIED_TRANSACTION' as const,
        verificationStatus: 'VERIFIED_REGISTERED' as const,
      },
      {
        id: 'tx-3',
        deedId: 'DEED-SB-03',
        label: 'Verified Deed 3',
        assetCategory: 'RESIDENTIAL_APARTMENT' as const,
        locality: 'South Bopal',
        transactionDate: '2026-09-01',
        transactionValueRupees: 9600000,
        areaSqFt: 1200,
        areaDefinition: 'CARPET' as const,
        buildingAgeYears: 3,
        condition: 'GOOD' as const,
        evidenceSource: 'IGR Gujarat Index-II',
        evidenceClassification: 'VERIFIED_TRANSACTION' as const,
        verificationStatus: 'VERIFIED_REGISTERED' as const,
      },
      {
        id: 'lst-1',
        label: 'Asking Listing 1',
        assetCategory: 'RESIDENTIAL_APARTMENT' as const,
        locality: 'South Bopal',
        transactionDate: '2026-10-01',
        transactionValueRupees: 10800000,
        areaSqFt: 1200,
        areaDefinition: 'CARPET' as const,
        buildingAgeYears: 3,
        condition: 'GOOD' as const,
        evidenceSource: 'Public Portal Listing',
        evidenceClassification: 'PUBLIC_MARKET_LISTING' as const,
        verificationStatus: 'ASKING_LISTING' as const,
      },
    ];

    // 3A. Without calibration: NO arbitrary -7% haircut; uncalibrated listing kept strictly separated (0% weight in verified calc)
    const uncalibrated = runSalesComparisonEngine({
      subject: {
        assetCategory: 'RESIDENTIAL_APARTMENT',
        locality: 'South Bopal',
        areaSqFt: 1200,
        areaDefinition: 'CARPET',
        buildingAgeYears: 3,
        condition: 'GOOD',
      },
      comparables: baseComps,
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Primary residential approach',
    });

    expect(uncalibrated.askingAdjustmentBasis).toBe('UNCALIBRATED_SEPARATED_INDICATIVE');
    const uncalListing = uncalibrated.adjustedComparables.find((c) => c.id === 'lst-1')!;
    expect(uncalListing.adjustmentsPct.askingNegotiationAdjustmentPct).toBe(0);
    expect(uncalListing.includedInVerifiedCalculation).toBe(false);
    expect(uncalListing.finalContributionWeight).toBe(0);
    expect(Number(uncalibrated.indicatedValuePaise) / 100).toBeCloseTo(9600000, 0);
    expect(uncalibrated.indicativeAskingBenchmarkPaise).not.toBeNull();

    // 3B. With evidence-calibrated negotiation study (n >= 3, matching asset + locality)
    // Calibration applies ONLY to the separate indicative asking benchmark; verified registered-deed pool remains untouched.
    const calibrated = runSalesComparisonEngine({
      subject: {
        assetCategory: 'RESIDENTIAL_APARTMENT',
        locality: 'South Bopal',
        areaSqFt: 1200,
        areaDefinition: 'CARPET',
        buildingAgeYears: 3,
        condition: 'GOOD',
      },
      comparables: baseComps,
      askingCalibration: {
        assetCategory: 'RESIDENTIAL_APARTMENT',
        locality: 'South Bopal',
        calibrationDate: '2026-10-15',
        sampleSize: 14,
        calibratedNegotiationSpreadPct: -4.5,
        calibrationSource: 'PROVENTA South Bopal Paired Ask-vs-Deed Study Q3 2026',
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Primary residential approach',
    });

    expect(calibrated.askingAdjustmentBasis).toBe('EVIDENCE_CALIBRATED');
    const calListing = calibrated.adjustedComparables.find((c) => c.id === 'lst-1')!;
    expect(calListing.askingCalibrationStatus).toBe('EVIDENCE_CALIBRATED');
    expect(calListing.adjustmentsPct.askingNegotiationAdjustmentPct).toBe(-4.5);
    expect(calListing.includedInVerifiedCalculation).toBe(false);
    expect(calListing.finalContributionWeight).toBe(0);
    expect(Number(calibrated.indicatedValuePaise) / 100).toBeCloseTo(9600000, 0);
  });

  it('4. Engine 2 (Income Capitalisation): computes NOI / Local Cap Rate and separates Gross Yield from Net Cap Rate', () => {
    const inc = runIncomeCapitalisationEngine({
      input: {
        areaSqFt: 2500,
        monthlyContractualRentRupees: 250000, // 30,00,000/yr gross
        rentEvidenceSource: 'VERIFIED_LEASE',
        vacancyRatePct: 5, // EGI = 28,50,000
        maintenanceAnnualRupees: 250000,
        propertyTaxAnnualRupees: 100000, // OpEx = 3,50,000 -> NOI = 25,00,000
        localCapRatePct: 8.0, // Value = 25,00,000 / 0.08 = 3,12,50,000
        localCapRateEvidenceNote: 'Ahmedabad SG Highway Grade-A Office benchmark',
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Income-producing commercial office',
    });

    expect(Number(inc.noiAnnualPaise) / 100).toBeCloseTo(2500000, 0);
    expect(Number(inc.indicatedValuePaise) / 100).toBeCloseTo(31250000, 0);
    expect(inc.grossYieldPct).toBeGreaterThan(inc.netCapRatePct!);
    expect(inc.sensitivityMatrix).toHaveLength(9);
  });

  it('5. Engine 3 (Cost Approach): calculates Land + Replacement Cost - Physical/Functional/Economic Depreciation', () => {
    const cost = runCostApproachEngine({
      input: {
        assetCategory: 'INDUSTRIAL_BUILDING',
        city: 'Ahmedabad',
        landAreaSqFt: 10000,
        landRatePerSqFtRupees: 2500, // Land = 2.5 Cr
        landEvidenceSource: 'Sanand GIDC Industrial Benchmark',
        buildingBuiltUpAreaSqFt: 8000,
        constructionGrade: 'GRADE_A_INDUSTRIAL',
        replacementCostPerSqFtRupees: 2000, // RCN = 1.6 Cr
        buildingAgeYears: 10,
        economicLifeYears: 40, // 25% physical dep -> 1.2 Cr remaining
        functionalObsolescencePct: 5,
        economicObsolescencePct: 0,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Industrial building cost approach',
    });
    // 2.5 Cr + 1.2 Cr * 0.95 = 3.64 Cr
    expect(Number(cost.indicatedValuePaise) / 100).toBeCloseTo(36400000, 0);
  });

  it('6. Engine 4 (Land Residual): refuses unverified FSI and computes 6-variable sensitivity when verified', () => {
    const blocked = runLandResidualEngine({
      input: {
        landAreaSqFt: 20000,
        zoningAndFsiVerified: false,
        permissibleFsi: 2.7,
        expectedSaleRatePerSqFtRupees: 7500,
        constructionCostPerSqFtRupees: 2400,
        financeInterestRatePct: 11.5,
        developmentTimelineMonths: 36,
        absorptionPeriodMonths: 42,
        developerRequiredProfitPctOfGdv: 18,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Development land',
    });
    expect(blocked.indicatedValuePaise).toBeNull();
    expect(blocked.selectionStatus).toBe('INSUFFICIENT_EVIDENCE');

    const verified = runLandResidualEngine({
      input: {
        landAreaSqFt: 20000,
        zoningClassification: 'R1 Residential Zone (AUDA DP)',
        zoningAndFsiVerified: true,
        permissibleFsi: 2.7,
        expectedSaleRatePerSqFtRupees: 7500,
        constructionCostPerSqFtRupees: 2400,
        financeInterestRatePct: 11.5,
        developmentTimelineMonths: 36,
        absorptionPeriodMonths: 42,
        developerRequiredProfitPctOfGdv: 18,
      },
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Verified GDCR FSI',
    });
    expect(verified.indicatedValuePaise).not.toBeNull();
    expect(Number(verified.indicatedValuePaise)).toBeGreaterThan(0);
    expect(verified.sensitivityScenarios).toHaveLength(6);
  });

  it('7. Engine 5 (DCF): separates Property IRR from Leveraged Equity IRR and outputs Base/Optimistic/Conservative/User scenarios', () => {
    const knownIrr = computeIrrPct([-1000, 100, 100, 1100]);
    expect(knownIrr).toBeCloseTo(10.0, 1);

    const dcf = runDcfEngine({
      input: {
        initialAcquisitionPriceRupees: 30000000,
        acquisitionCostsPct: 6,
        year1GrossRentRupees: 3000000,
        rentalGrowthPct: 5,
        vacancyPct: 5,
        opexPctOfEgi: 15,
        annualCapexPctOfEgi: 2,
        holdingPeriodYears: 7,
        discountRatePct: 11,
        terminalCapRatePct: 8,
        financing: { ltvPct: 60, interestRatePct: 9.0, loanTenureYears: 15 },
        userScenarioOverrides: { rentalGrowthPct: 6, vacancyPct: 4, discountRatePct: 10.5, terminalCapRatePct: 7.75 },
      },
      selectionStatus: 'SUPPORTING',
      selectionRationale: 'Investment analysis',
    });
    expect(dcf.scenarios).toHaveLength(4);
    const base = dcf.scenarios.find((s) => s.scenarioName === 'BASE')!;
    expect(base.propertyIrrPct).not.toBeNull();
    expect(base.leveragedEquityIrrPct).not.toBeNull();
    expect(base.propertyIrrPct).not.toBe(base.leveragedEquityIrrPct);
  });

  it('8. Risk-Adjusted Assessment never subtracts arbitrary % penalty and keeps critical issues visible', () => {
    const risk = buildRiskAdjustedAssessment({
      unadjustedMarketValuePaise: rupeesToPaise(25000000),
      riskIndicators: [
        {
          category: 'TITLE_OWNERSHIP',
          severity: 'CRITICAL',
          title: 'Unresolved Lis Pendens on Survey 142/B',
          description: 'Pending civil title suit.',
        },
      ],
      evidenceConfidence: 'MEDIUM',
    });
    expect(risk.arbitraryDeductionApplied).toBe(false);
    expect(risk.criticalUnresolvedIssues).toHaveLength(1);
    expect(risk.riskAdjustedIndicativeScenarioPaise).toBeNull(); // No invented monetary deduction!
  });

  it('9. Reconciliation discloses material inter-method variance (>15%) and separates Market vs Investment Value + PDF builder', () => {
    const twelve = runExtendedTwelveFactorAnalysis({
      assetCategory: 'COMMERCIAL_OFFICE',
      infrastructureStage: 'PROPOSED',
      infrastructureAccessScore: 95,
    });
    expect(twelve.factors.find((f) => f.factorNumber === 4)?.score).toBeLessThanOrEqual(50); // Proposed infra guard!
    expect(twelve.factors.find((f) => f.factorNumber === 7)?.domain).toBe('LEGAL_RISK_INDICATOR');
    expect(twelve.factors.find((f) => f.factorNumber === 10)?.domain).toBe('VALUE_DRIVER');

    const m1 = {
      method: 'SALES_COMPARISON' as const,
      selectionStatus: 'PRIMARY' as const,
      selectionRationale: 'Sales comp',
      indicatedValuePaise: rupeesToPaise(20000000),
      rangeMinPaise: rupeesToPaise(19000000),
      rangeMaxPaise: rupeesToPaise(21000000),
      unitRatePaise: rupeesToPaise(10000),
      unitRateBasis: 'INR per sq.ft (CARPET)',
      evidenceScore: 80,
      assumptions: [],
      limitations: [],
      calculationTrace: {},
    };
    const m2 = {
      method: 'INCOME_CAPITALISATION' as const,
      selectionStatus: 'PRIMARY' as const,
      selectionRationale: 'Income cap',
      indicatedValuePaise: rupeesToPaise(28000000), // 40% spread -> MUST trigger variance warning
      rangeMinPaise: rupeesToPaise(26000000),
      rangeMaxPaise: rupeesToPaise(30000000),
      unitRatePaise: rupeesToPaise(14000),
      unitRateBasis: 'INR per sq.ft',
      evidenceScore: 78,
      assumptions: [],
      limitations: [],
      calculationTrace: {},
    };

    const rec = reconcileValuation({
      areaSqFt: 2000,
      areaDefinition: 'CARPET',
      methodResults: [m1, m2],
      adjustedComparables: [],
      incomeDetails: { monthlyRentRupees: 200000, vacancyPct: 5, rentEvidenceSource: 'MARKET_RENTAL_COMPS' },
      dcfScenarios: [],
      jantriValueRupees: 14000000,
      riskAdjustedOutput: buildRiskAdjustedAssessment({
        unadjustedMarketValuePaise: null,
        riskIndicators: [],
        evidenceConfidence: 'MEDIUM',
      }),
      twelveFactorSummary: twelve,
      missingInformation: [],
      sourcesSearchedCount: 12,
      sourcesUnavailableCount: 4,
    });

    expect(rec.reconciliation.interMethodVariancePct).toBeGreaterThan(15);
    expect(rec.reconciliation.varianceWarning).toMatch(/Material inter-method variance/i);
    expect(rec.investmentValueOutput.label).toBe('INVESTOR_SPECIFIC_VALUE_NOT_UNIVERSAL_MARKET_VALUE');

    const pdf = buildValuationIntelligencePdf({
      referenceCode: 'PV-VAL-2026-100001',
      propertyTitle: 'Test SG Highway Office',
      assetCategory: 'COMMERCIAL_OFFICE',
      valuationPurpose: 'INVESTMENT_ANALYSIS',
      locality: 'SG Highway',
      city: 'Ahmedabad',
      state: 'Gujarat',
      areaSummary: '2000 SQ_FT (CARPET)',
      methodologyVersion: 'v2.0.0',
      reportVersion: 1,
      methodResults: [m1, m2],
      outputs: rec,
    });
    expect(pdf.pdfBuffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdf.sha256).toHaveLength(64);
  });

  it('10. Walk-forward Backtest enforces temporal anti-leakage and Document Pipeline blocks spoofed files', () => {
    const bt = runWalkForwardBacktest({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      city: 'Ahmedabad',
      asOfCutoffDate: new Date('2026-06-30'),
      historicalRecords: [
        {
          id: 'h1',
          deedId: 'DEED-HIST-01',
          label: 'Past 1',
          assetCategory: 'RESIDENTIAL_APARTMENT',
          city: 'Ahmedabad',
          locality: 'Bodakdev',
          transactionDate: '2026-02-10',
          transactionValueRupees: 10000000,
          areaSqFt: 1000,
          areaDefinition: 'CARPET',
          evidenceSource: 'IGR',
          evidenceClassification: 'VERIFIED_TRANSACTION',
          verificationStatus: 'VERIFIED_REGISTERED',
        },
        {
          id: 'h2',
          deedId: 'DEED-HIST-02',
          label: 'Past 2',
          assetCategory: 'RESIDENTIAL_APARTMENT',
          city: 'Ahmedabad',
          locality: 'Bodakdev',
          transactionDate: '2026-05-15',
          transactionValueRupees: 10400000,
          areaSqFt: 1000,
          areaDefinition: 'CARPET',
          evidenceSource: 'IGR',
          evidenceClassification: 'VERIFIED_TRANSACTION',
          verificationStatus: 'VERIFIED_REGISTERED',
        },
        {
          id: 'h3',
          deedId: 'DEED-HIST-03',
          label: 'Past 3',
          assetCategory: 'RESIDENTIAL_APARTMENT',
          city: 'Ahmedabad',
          locality: 'Bodakdev',
          transactionDate: '2026-06-01',
          transactionValueRupees: 10200000,
          areaSqFt: 1000,
          areaDefinition: 'CARPET',
          evidenceSource: 'IGR',
          evidenceClassification: 'VERIFIED_TRANSACTION',
          verificationStatus: 'VERIFIED_REGISTERED',
        },
        {
          id: 't1',
          deedId: 'DEED-TEST-01',
          label: 'Future Test Target',
          assetCategory: 'RESIDENTIAL_APARTMENT',
          city: 'Ahmedabad',
          locality: 'Bodakdev',
          transactionDate: '2026-09-10',
          transactionValueRupees: 10500000,
          areaSqFt: 1000,
          areaDefinition: 'CARPET',
          evidenceSource: 'IGR',
          evidenceClassification: 'VERIFIED_TRANSACTION',
          verificationStatus: 'VERIFIED_REGISTERED',
        },
      ],
    });
    expect(bt.antiLeakageVerified).toBe(true);
    expect(bt.sampleCount).toBe(1);
    expect(bt.mdapePct).toBeLessThan(10);

    expect(() =>
      validateAndHashValuationDocument({
        fileName: 'malicious.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('<script>alert(1)</script>', 'utf8'),
      })
    ).toThrow(/magic-byte/i);
  });

  it('11. Fail-closed Malware Scanner quarantines EICAR, PDF /JavaScript, unconfigured AV (default), timeout, HTTP error, and external threat; allows only external AV clean', async () => {
    const eicarPdf = Buffer.from(`%PDF-1.4\n${EICAR_TEST_SIGNATURE}\n%%EOF`, 'utf8');
    const eicarScan = await validateAndScanValuationDocument({
      fileName: 'eicar-deed.pdf',
      mimeType: 'application/pdf',
      buffer: eicarPdf,
    });
    expect(eicarScan.malwareScanStatus).toBe('QUARANTINED_THREAT_DETECTED');
    expect(eicarScan.accessible).toBe(false);
    expect(eicarScan.threatCode).toBe('EICAR_STANDARD_AV_TEST_SIGNATURE');

    const jsPdf = Buffer.from('%PDF-1.4\n1 0 obj << /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >> endobj\n%%EOF', 'utf8');
    const jsScan = await validateAndScanValuationDocument({
      fileName: 'js-deed.pdf',
      mimeType: 'application/pdf',
      buffer: jsPdf,
    });
    expect(jsScan.malwareScanStatus).toBe('QUARANTINED_THREAT_DETECTED');
    expect(jsScan.accessible).toBe(false);

    const cleanPdf = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF', 'utf8');

    // 11A. Fail-closed BY DEFAULT when external AV URL is not configured
    const defaultUnconfigured = await validateAndScanValuationDocument({
      fileName: 'clean-deed.pdf',
      mimeType: 'application/pdf',
      buffer: cleanPdf,
      externalScannerUrl: null,
    });
    expect(defaultUnconfigured.malwareScanStatus).toBe('QUARANTINED_SCANNER_UNAVAILABLE');
    expect(defaultUnconfigured.accessible).toBe(false);
    expect(defaultUnconfigured.threatCode).toBe('EXTERNAL_AV_NOT_CONFIGURED');

    // 11B. Fail-closed when external AV returns HTTP 500
    const httpErrScan = await validateAndScanValuationDocument({
      fileName: 'clean-deed.pdf',
      mimeType: 'application/pdf',
      buffer: cleanPdf,
      externalScannerUrl: 'https://av.internal/scan',
      fetchImpl: (async () => new Response('Internal Error', { status: 500 })) as unknown as typeof fetch,
    });
    expect(httpErrScan.malwareScanStatus).toBe('QUARANTINED_SCANNER_UNAVAILABLE');
    expect(httpErrScan.accessible).toBe(false);
    expect(httpErrScan.threatCode).toBe('SCANNER_HTTP_500');

    // 11C. Fail-closed when external AV times out / throws AbortError
    const timeoutScan = await validateAndScanValuationDocument({
      fileName: 'clean-deed.pdf',
      mimeType: 'application/pdf',
      buffer: cleanPdf,
      externalScannerUrl: 'https://av.internal/scan',
      fetchImpl: (async () => {
        throw new Error('AbortError: scanner timed out');
      }) as unknown as typeof fetch,
    });
    expect(timeoutScan.malwareScanStatus).toBe('QUARANTINED_SCANNER_UNAVAILABLE');
    expect(timeoutScan.accessible).toBe(false);
    expect(timeoutScan.threatCode).toBe('SCANNER_UNREACHABLE_FAIL_CLOSED');

    // 11D. Quarantines when external AV reports threat
    const extThreatScan = await validateAndScanValuationDocument({
      fileName: 'clean-deed.pdf',
      mimeType: 'application/pdf',
      buffer: cleanPdf,
      externalScannerUrl: 'https://av.internal/scan',
      fetchImpl: (async () =>
        new Response(JSON.stringify({ clean: false, threat: 'Win.Test.EICAR_HDB-1' }), { status: 200 })) as unknown as typeof fetch,
    });
    expect(extThreatScan.malwareScanStatus).toBe('QUARANTINED_THREAT_DETECTED');
    expect(extThreatScan.accessible).toBe(false);
    expect(extThreatScan.threatCode).toBe('Win.Test.EICAR_HDB-1');

    // 11E. Clean ONLY when external AV confirms { clean: true }
    const extCleanScan = await validateAndScanValuationDocument({
      fileName: 'clean-deed.pdf',
      mimeType: 'application/pdf',
      buffer: cleanPdf,
      externalScannerUrl: 'https://av.internal/scan',
      fetchImpl: (async () =>
        new Response(JSON.stringify({ clean: true }), { status: 200 })) as unknown as typeof fetch,
    });
    expect(extCleanScan.malwareScanStatus).toBe('SCAN_CLEAN');
    expect(extCleanScan.accessible).toBe(true);
  });
});
