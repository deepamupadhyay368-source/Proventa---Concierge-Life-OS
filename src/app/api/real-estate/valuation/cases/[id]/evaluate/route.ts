import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import {
  buildRateLimitHeaders,
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';
import { selectValuationMethodologies } from '@/lib/valuation-intelligence/methodology-selector';
import {
  isAskingComparable,
  isEligibleVerifiedComparable,
} from '@/lib/valuation-intelligence/comparable-mapper';
import {
  runSalesComparisonEngine,
  type ComparablePropertyRecord,
} from '@/lib/valuation-intelligence/engines/sales-comparison-engine';
import { runIncomeCapitalisationEngine } from '@/lib/valuation-intelligence/engines/income-capitalisation-engine';
import { runCostApproachEngine } from '@/lib/valuation-intelligence/engines/cost-approach-engine';
import { runLandResidualEngine } from '@/lib/valuation-intelligence/engines/land-residual-engine';
import { runDcfEngine } from '@/lib/valuation-intelligence/engines/dcf-engine';
import { runExtendedTwelveFactorAnalysis } from '@/lib/valuation-intelligence/twelve-factor-adapter';
import { buildRiskAdjustedAssessment, type RiskIndicatorInput } from '@/lib/valuation-intelligence/risk-integration';
import { reconcileValuation } from '@/lib/valuation-intelligence/reconciliation-engine';
import { VALUATION_DATA_SOURCE_REGISTRY } from '@/lib/valuation-intelligence/source-registry';
import { evaluateControlledRiskToValuation, type RiskDimensionKey } from '@/lib/shared-intelligence/risk-valuation-bridge';
import { resolveCanonicalEntity } from '@/lib/shared-intelligence/entity-resolver';
import { toJsonSafe } from '@/lib/valuation-intelligence/json-safe';
import { identifyMissingSectorInputs } from '@/lib/valuation-intelligence/sector-valuation-profiles';
import type { AreaDefinition, AssetCategory, ValuationPurpose } from '@/lib/valuation-intelligence/types';

const evaluateSchema = z.object({
  subjectDetails: z
    .object({
      configuration: z.string().trim().optional().nullable(),
      floor: z.number().int().optional().nullable(),
      buildingAgeYears: z.number().nonnegative().optional().nullable(),
      constructionQuality: z.enum(['ECONOMY', 'STANDARD', 'PREMIUM']).optional().nullable(),
      condition: z.enum(['EXCELLENT', 'GOOD', 'AVERAGE', 'NEEDS_RENOVATION']).optional().nullable(),
      frontageFt: z.number().positive().optional().nullable(),
      roadWidthMeters: z.number().positive().optional().nullable(),
      clearHeightFt: z.number().positive().optional().nullable(),
      occupancyRatePct: z.number().min(0).max(100).optional().nullable(),
      remainingLeaseTermYears: z.number().nonnegative().optional().nullable(),
      powerCapacityKva: z.number().positive().optional().nullable(),
      hasWaterSupply: z.boolean().optional().nullable(),
    })
    .optional()
    .nullable(),
  comparables: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        assetCategory: z.string(),
        locality: z.string(),
        distanceKm: z.number().nonnegative().optional().nullable(),
        transactionDate: z.string(),
        transactionValueRupees: z.number().positive(),
        areaSqFt: z.number().positive(),
        areaDefinition: z.enum(['CARPET', 'BUILT_UP', 'SUPER_BUILT_UP', 'PLOT', 'LAND_RECORD']),
        configuration: z.string().optional().nullable(),
        floor: z.number().int().optional().nullable(),
        buildingAgeYears: z.number().nonnegative().optional().nullable(),
        constructionQuality: z.enum(['ECONOMY', 'STANDARD', 'PREMIUM']).optional().nullable(),
        condition: z.enum(['EXCELLENT', 'GOOD', 'AVERAGE', 'NEEDS_RENOVATION']).optional().nullable(),
        frontageFt: z.number().positive().optional().nullable(),
        roadWidthMeters: z.number().positive().optional().nullable(),
        clearHeightFt: z.number().positive().optional().nullable(),
        evidenceSource: z.string(),
        evidenceClassification: z.enum([
          'OFFICIAL_VERIFIED_RECORD',
          'OFFICIAL_GUIDANCE_DATA',
          'VERIFIED_TRANSACTION',
          'LICENSED_THIRD_PARTY_DATA',
          'PUBLIC_MARKET_LISTING',
          'USER_PROVIDED_DOCUMENT',
          'ESTIMATED_MODEL_DERIVED',
        ]),
        verificationStatus: z.enum([
          'VERIFIED_REGISTERED',
          'VERIFIED_PROFESSIONAL',
          'USER_DOCUMENT',
          'ASKING_LISTING',
        ]),
        deedId: z.string().trim().optional().nullable(),
        identityResolutionStatus: z.enum(['RESOLVED', 'NEEDS_HUMAN_REVIEW', 'UNRESOLVED']).optional().nullable(),
        duplicateOfId: z.string().trim().optional().nullable(),
        amendedFromId: z.string().trim().optional().nullable(),
        supersededById: z.string().trim().optional().nullable(),
        isLatestVersion: z.boolean().optional().nullable(),
        localityEntityKind: z.enum(['LOCALITY', 'INDUSTRIAL_BELT', 'CITY_MACRO', 'CORRIDOR']).optional().nullable(),
      })
    )
    .default([]),
  incomeInput: z
    .object({
      monthlyMarketRentRupees: z.number().positive().optional().nullable(),
      monthlyContractualRentRupees: z.number().positive().optional().nullable(),
      rentEvidenceSource: z.enum(['VERIFIED_LEASE', 'MARKET_RENTAL_COMPS', 'ASKING_RENT_ONLY']),
      vacancyRatePct: z.number().min(0).max(60).default(7),
      operatingExpensesAnnualRupees: z.number().nonnegative().optional().nullable(),
      maintenanceAnnualRupees: z.number().nonnegative().optional().nullable(),
      insuranceAnnualRupees: z.number().nonnegative().optional().nullable(),
      propertyTaxAnnualRupees: z.number().nonnegative().optional().nullable(),
      otherRecurringCostsAnnualRupees: z.number().nonnegative().optional().nullable(),
      localCapRatePct: z.number().positive().max(100),
      localCapRateEvidenceNote: z.string().min(3),
      leaseStructure: z.enum(['GROSS', 'MODIFIED_GROSS', 'TRIPLE_NET']).optional().nullable(),
      leaseExpenseResponsibilityConfirmed: z.boolean().optional().nullable(),
      leaseTermsEvidenceNote: z.string().min(3).optional().nullable(),
      occupancyRatePct: z.number().min(0).max(100).optional().nullable(),
      remainingLeaseTermYears: z.number().nonnegative().optional().nullable(),
      annualEscalationPct: z.number().min(-10).max(30).optional().nullable(),
      securityDepositMonths: z.number().min(0).max(60).optional().nullable(),
    })
    .optional()
    .nullable(),
  costInput: z
    .object({
      landAreaSqFt: z.number().positive(),
      landRatePerSqFtRupees: z.number().positive(),
      landEvidenceSource: z.string().min(2),
      buildingBuiltUpAreaSqFt: z.number().nonnegative(),
      constructionGrade: z.enum(['ECONOMY', 'STANDARD', 'PREMIUM', 'GRADE_A_INDUSTRIAL', 'COLD_STORAGE']),
      replacementCostPerSqFtRupees: z.number().positive().optional().nullable(),
      benchmarkSourceNote: z.string().optional().nullable(),
      buildingAgeYears: z.number().nonnegative(),
      economicLifeYears: z.number().positive().optional().nullable(),
      functionalObsolescencePct: z.number().min(0).max(40).optional().nullable(),
      economicObsolescencePct: z.number().min(0).max(40).optional().nullable(),
      plantAndMachineryValueRupees: z.number().positive().optional().nullable(),
      plantAndMachineryEvidenceSource: z.string().min(3).optional().nullable(),
      plantAndMachineryExcludesBuildingAndLand: z.boolean().optional().nullable(),
      plantAndMachineryIncludesEmbeddedMep: z.boolean().optional().nullable(),
    })
    .optional()
    .nullable(),
  residualInput: z
    .object({
      landAreaSqFt: z.number().positive(),
      zoningClassification: z.string().optional().nullable(),
      zoningAndFsiVerified: z.boolean(),
      zoningVerificationSource: z.string().min(3).optional().nullable(),
      permissibleFsi: z.number().positive(),
      saleableEfficiencyRatio: z.number().min(0.4).max(1).optional().nullable(),
      expectedSaleRatePerSqFtRupees: z.number().positive(),
      constructionCostPerSqFtRupees: z.number().positive(),
      financeInterestRatePct: z.number().min(0).max(30).default(11.5),
      developmentTimelineMonths: z.number().int().min(6).max(180).default(36),
      absorptionPeriodMonths: z.number().int().min(6).max(180).default(42),
      developerRequiredProfitPctOfGdv: z.number().min(5).max(40).default(18),
    })
    .optional()
    .nullable(),
  dcfInput: z
    .object({
      initialAcquisitionPriceRupees: z.number().positive(),
      acquisitionCostsPct: z.number().min(0).max(20).default(6),
      year1GrossRentRupees: z.number().positive(),
      rentalGrowthPct: z.number().min(-10).max(25).default(5),
      vacancyPct: z.number().min(0).max(60).default(7),
      opexPctOfEgi: z.number().min(0).max(60).default(15),
      annualCapexPctOfEgi: z.number().min(0).max(20).default(2),
      holdingPeriodYears: z.number().int().min(1).max(30).default(7),
      discountRatePct: z.number().min(1).max(35).default(11),
      terminalCapRatePct: z.number().min(1).max(25).default(8),
      financing: z
        .object({
          ltvPct: z.number().min(0).max(85),
          interestRatePct: z.number().min(0).max(30),
          loanTenureYears: z.number().int().min(1).max(35),
        })
        .optional()
        .nullable(),
      userScenarioOverrides: z
        .object({
          rentalGrowthPct: z.number().optional(),
          vacancyPct: z.number().optional(),
          discountRatePct: z.number().optional(),
          terminalCapRatePct: z.number().optional(),
        })
        .optional()
        .nullable(),
    })
    .optional()
    .nullable(),
  askingCalibration: z
    .object({
      assetCategory: z.string(),
      locality: z.string().min(2),
      calibrationDate: z.string(),
      sampleSize: z.number().int().min(1),
      calibratedNegotiationSpreadPct: z.number().min(-35).max(0),
      calibrationSource: z.string().min(3),
    })
    .optional()
    .nullable(),
  jantriValueRupees: z.number().positive().optional().nullable(),
  infrastructureStage: z.enum(['OPERATIONAL', 'APPROVED', 'UNDER_CONSTRUCTION', 'PROPOSED']).optional(),
  twelveFactorInputs: z
    .object({
      propertyCharacteristicsScore: z.number().min(0).max(100).optional(),
      projectDeveloperQualityScore: z.number().min(0).max(100).optional(),
      locationQualityScore: z.number().min(0).max(100).optional(),
      infrastructureAccessScore: z.number().min(0).max(100).optional(),
      comparableEvidenceScore: z.number().min(0).max(100).optional(),
      supplyDemandScore: z.number().min(0).max(100).optional(),
      constructionQualityScore: z.number().min(0).max(100).optional(),
      ageDepreciationScore: z.number().min(0).max(100).optional(),
      environmentalNeighbourhoodScore: z.number().min(0).max(100).optional(),
      neighbourhoodDevScore: z.number().min(0).max(100).optional(),
      financialOwnershipCostsScore: z.number().min(0).max(100).optional(),
      rentalPotentialScore: z.number().min(0).max(100).optional(),
      marketConditionsScore: z.number().min(0).max(100).optional(),
      liquidityMarketabilityScore: z.number().min(0).max(100).optional(),
    })
    .optional(),
  riskIndicators: z
    .array(
      z.object({
        category: z.enum([
          'TITLE_OWNERSHIP',
          'LITIGATION',
          'RERA_COMPLIANCE',
          'CONSTRUCTION_APPROVAL',
          'FINANCIAL_ANOMALY',
          'DEVELOPER_PROMOTER',
          'LIQUIDITY',
          'DOCUMENTATION_GAP',
        ]),
        severity: z.enum(['LOW', 'MODERATE', 'HIGH', 'CRITICAL']),
        title: z.string().min(2),
        description: z.string().min(2),
        evidenceReference: z.string().optional().nullable(),
        quantifiedExposureRupees: z.number().nonnegative().optional().nullable(),
        quantifiedFormulaNote: z.string().optional().nullable(),
      })
    )
    .default([]),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimitAsync(`val-evaluate:${session.user.id}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for valuation evaluations.' },
      { status: 429, headers: buildRateLimitHeaders(rl) }
    );
  }

  const { id } = await context.params;
  const valCase = await db.valuationCase.findUnique({
    where: { id },
    include: { areaSpecs: true, reconciliations: { orderBy: { versionNumber: 'desc' }, take: 1 } },
  });

  if (!valCase) {
    return NextResponse.json({ error: 'Valuation case not found.' }, { status: 404 });
  }
  if (valCase.ownerUserId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden: cross-tenant evaluation denied.' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = evaluateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid evaluation payload.', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const primaryArea = valCase.areaSpecs[0];
  if (!primaryArea || !Number.isFinite(primaryArea.standardisedSqFt) || primaryArea.standardisedSqFt <= 0) {
    return NextResponse.json(
      { error: 'Valuation case is missing a valid standardised area specification (areaSqFt > 0).' },
      { status: 400 }
    );
  }
  const areaSqFt = primaryArea.standardisedSqFt;
  const areaDefinition = (primaryArea.areaDefinition ?? 'CARPET') as AreaDefinition;
  const assetCategory = valCase.assetCategory as AssetCategory;
  const valuationPurpose = valCase.valuationPurpose as ValuationPurpose;

  const verifiedComps = d.comparables.filter((c) => isEligibleVerifiedComparable(c));
  const listingComps = d.comparables.filter((c) => isAskingComparable(c));

  // 1. Automatic Methodology Selection (Part D)
  const selections = selectValuationMethodologies({
    assetCategory,
    valuationPurpose,
    evidence: {
      verifiedComparableCount: verifiedComps.length,
      listingComparableCount: listingComps.length,
      hasRentalEvidence: Boolean(d.incomeInput?.monthlyMarketRentRupees || d.incomeInput?.monthlyContractualRentRupees),
      hasLocalCapRateEvidence: Boolean(d.incomeInput?.localCapRatePct && d.incomeInput.localCapRatePct > 0),
      hasLandValueEvidence: Boolean(d.costInput?.landRatePerSqFtRupees && d.costInput.landRatePerSqFtRupees > 0),
      hasConstructionCostEvidence: Boolean(d.costInput),
      hasVerifiedZoningAndFsi: Boolean(d.residualInput?.zoningAndFsiVerified),
      hasDevelopmentBudgetInputs: Boolean(d.residualInput),
      hasDcfProjectionInputs: Boolean(d.dcfInput),
    },
  });

  const selMap = Object.fromEntries(selections.map((s) => [s.method, s]));

  // 2. Run all 5 Engines
  const salesOut = runSalesComparisonEngine({
    subject: {
      assetCategory,
      locality: valCase.locality,
      areaSqFt,
      areaDefinition,
      configuration: d.subjectDetails?.configuration ?? null,
      floor: d.subjectDetails?.floor ?? null,
      buildingAgeYears: d.subjectDetails?.buildingAgeYears ?? null,
      constructionQuality: d.subjectDetails?.constructionQuality ?? null,
      condition: d.subjectDetails?.condition ?? null,
      frontageFt: d.subjectDetails?.frontageFt ?? null,
      roadWidthMeters: d.subjectDetails?.roadWidthMeters ?? null,
      clearHeightFt: d.subjectDetails?.clearHeightFt ?? null,
    },
    comparables: d.comparables as ComparablePropertyRecord[],
    askingCalibration: d.askingCalibration
      ? {
          ...d.askingCalibration,
          assetCategory: d.askingCalibration.assetCategory as AssetCategory,
        }
      : null,
    selectionStatus: selMap.SALES_COMPARISON.status,
    selectionRationale: selMap.SALES_COMPARISON.rationale,
  });

  const incomeOut = runIncomeCapitalisationEngine({
    input: d.incomeInput ? { ...d.incomeInput, areaSqFt } : null,
    selectionStatus: selMap.INCOME_CAPITALISATION.status,
    selectionRationale: selMap.INCOME_CAPITALISATION.rationale,
  });

  const costOut = runCostApproachEngine({
    input: d.costInput ? { ...d.costInput, assetCategory, city: valCase.city } : null,
    selectionStatus: selMap.COST_APPROACH.status,
    selectionRationale: selMap.COST_APPROACH.rationale,
  });

  const residualOut = runLandResidualEngine({
    input: d.residualInput ?? null,
    selectionStatus: selMap.LAND_RESIDUAL.status,
    selectionRationale: selMap.LAND_RESIDUAL.rationale,
  });

  const dcfOut = runDcfEngine({
    input: d.dcfInput ?? null,
    selectionStatus: selMap.DCF.status,
    selectionRationale: selMap.DCF.rationale,
  });

  const allMethodResults = [salesOut, incomeOut, costOut, residualOut, dcfOut];

  // 3. Linked Risk Investigation Integration (with tenant isolation & anti-double-counting)
  const mergedRiskIndicators: RiskIndicatorInput[] = [...d.riskIndicators];
  const seenRiskTitles = new Set(d.riskIndicators.map((r) => r.title.trim().toLowerCase()));
  let linkedRiskCheckedAtIso = new Date().toISOString();

  if (valCase.linkedRiskInvestigationId) {
    const linkedInv = await db.riskInvestigation.findUnique({
      where: { id: valCase.linkedRiskInvestigationId },
      include: {
        findings: {
          where: {
            reviewStatus: { not: 'DISMISSED' },
            classification: { not: 'INSUFFICIENT_INFORMATION' },
          },
          orderBy: [{ isCriticalOverride: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });
    if (!linkedInv) {
      return NextResponse.json(
        { error: 'Linked risk investigation not found.' },
        { status: 404 }
      );
    }
    if (linkedInv.ownerUserId !== session.user.id) {
      return NextResponse.json(
        { error: 'Forbidden: cross-tenant risk investigation linkage denied.' },
        { status: 403 }
      );
    }
    if (linkedInv.lastAnalyzedAt) {
      linkedRiskCheckedAtIso = linkedInv.lastAnalyzedAt.toISOString();
    }
    for (const f of linkedInv.findings) {
      const normTitle = f.title.trim().toLowerCase();
      if (seenRiskTitles.has(normTitle)) continue; // Anti-double-counting guard
      seenRiskTitles.add(normTitle);
      const mappedCat: RiskIndicatorInput['category'] =
        f.engine === 'TITLE'
          ? 'TITLE_OWNERSHIP'
          : f.engine === 'LITIGATION'
            ? 'LITIGATION'
            : f.engine === 'RERA_COMPLIANCE'
              ? 'RERA_COMPLIANCE'
              : f.engine === 'FINANCIAL_ANOMALY'
                ? 'FINANCIAL_ANOMALY'
                : 'DEVELOPER_PROMOTER';
      const mappedSev: RiskIndicatorInput['severity'] =
        f.severity === 'ELEVATED' ? 'MODERATE' : (f.severity as RiskIndicatorInput['severity']);
      mergedRiskIndicators.push({
        category: mappedCat,
        severity: mappedSev,
        title: f.title,
        description: f.description,
        evidenceReference: f.evidenceDocumentId || f.sourceUrl || linkedInv.referenceCode,
        quantifiedExposureRupees: null,
        quantifiedFormulaNote: null,
      });
    }
  }

  // 4. Extended 12-Factor Analysis (Part H) — omitted factors stay INSUFFICIENT_DATA (null)
  const tfIn = d.twelveFactorInputs ?? {};
  const twelveFactor = runExtendedTwelveFactorAnalysis({
    assetCategory,
    propertyCharacteristicsScore: tfIn.propertyCharacteristicsScore,
    projectDeveloperQualityScore: tfIn.projectDeveloperQualityScore,
    locationQualityScore: tfIn.locationQualityScore,
    infrastructureStage: d.infrastructureStage ?? 'OPERATIONAL',
    infrastructureAccessScore: tfIn.infrastructureAccessScore,
    comparableEvidenceScore:
      tfIn.comparableEvidenceScore ??
      (salesOut.evidenceScore > 0 ? salesOut.evidenceScore : undefined),
    supplyDemandScore: tfIn.supplyDemandScore,
    constructionQualityScore: tfIn.constructionQualityScore,
    ageDepreciationScore: tfIn.ageDepreciationScore,
    environmentalNeighbourhoodScore: tfIn.environmentalNeighbourhoodScore ?? tfIn.neighbourhoodDevScore,
    financialOwnershipCostsScore: tfIn.financialOwnershipCostsScore,
    rentalPotentialScore: tfIn.rentalPotentialScore,
    marketConditionsScore: tfIn.marketConditionsScore,
    liquidityMarketabilityScore: tfIn.liquidityMarketabilityScore,
    legalRegulatoryStatus: mergedRiskIndicators.some((r) => r.severity === 'CRITICAL' || r.severity === 'HIGH')
      ? 'ISSUES_FLAGGED'
      : 'PENDING_VERIFICATION',
  });

  // 5. Risk-Adjusted Assessment (Output 4 — Part J, reconciled with midPaise inside reconcileValuation)
  const riskAssessment = buildRiskAdjustedAssessment({
    unadjustedMarketValuePaise: null,
    riskIndicators: mergedRiskIndicators,
    evidenceConfidence: 'MEDIUM',
  });

  // 5. Missing Information Audit
  const missingInfo: string[] = [];
  if (verifiedComps.length === 0) missingInfo.push('Verified registered sale transactions (Index-II / Sale Deeds)');
  if (!d.incomeInput) missingInfo.push('Local rental & capitalisation rate evidence');
  if (!d.costInput) missingInfo.push('Land rate & replacement construction cost parameters');
  if (d.residualInput && !d.residualInput.zoningAndFsiVerified) missingInfo.push('Verified GDCR zoning & permissible FSI');
  missingInfo.push(
    ...identifyMissingSectorInputs({
      assetCategory,
      areaDefinition,
      configuration: d.subjectDetails?.configuration ?? null,
      floor: d.subjectDetails?.floor ?? null,
      buildingAgeYears: d.subjectDetails?.buildingAgeYears ?? null,
      condition: d.subjectDetails?.condition ?? null,
      constructionQuality: d.subjectDetails?.constructionQuality ?? null,
      frontageFt: d.subjectDetails?.frontageFt ?? null,
      occupancyRatePct: d.subjectDetails?.occupancyRatePct ?? d.incomeInput?.occupancyRatePct ?? null,
      remainingLeaseTermYears: d.subjectDetails?.remainingLeaseTermYears ?? d.incomeInput?.remainingLeaseTermYears ?? null,
      monthlyRentRupees: d.incomeInput?.monthlyContractualRentRupees ?? d.incomeInput?.monthlyMarketRentRupees ?? null,
      localCapRatePct: d.incomeInput?.localCapRatePct ?? null,
      landAreaSqFt: d.costInput?.landAreaSqFt ?? d.residualInput?.landAreaSqFt ?? null,
      zoningAndFsiVerified: d.residualInput?.zoningAndFsiVerified ?? null,
      roadWidthMeters: d.subjectDetails?.roadWidthMeters ?? null,
      clearHeightFt: d.subjectDetails?.clearHeightFt ?? null,
      powerCapacityKva: d.subjectDetails?.powerCapacityKva ?? null,
      hasWaterSupply: d.subjectDetails?.hasWaterSupply ?? null,
    })
  );

  const sourcesSearchedCount = VALUATION_DATA_SOURCE_REGISTRY.length;
  const sourcesUnavailableCount = VALUATION_DATA_SOURCE_REGISTRY.filter(
    (s) => s.availability !== 'AVAILABLE'
  ).length;

  // 6. Reconciliation & 4 Outputs (Parts I, J, K)
  const outputs = reconcileValuation({
    areaSqFt,
    areaDefinition,
    methodResults: allMethodResults,
    adjustedComparables: salesOut.adjustedComparables,
    incomeDetails: {
      monthlyRentRupees: d.incomeInput?.monthlyContractualRentRupees ?? d.incomeInput?.monthlyMarketRentRupees ?? null,
      vacancyPct: d.incomeInput?.vacancyRatePct ?? null,
      rentEvidenceSource: d.incomeInput?.rentEvidenceSource ?? null,
      grossYieldPct: incomeOut.grossYieldPct,
      noiAnnualPaise: incomeOut.noiAnnualPaise,
    },
    dcfScenarios: dcfOut.scenarios,
    jantriValueRupees: d.jantriValueRupees ?? null,
    riskAdjustedOutput: riskAssessment,
    twelveFactorSummary: twelveFactor,
    missingInformation: missingInfo,
    sourcesSearchedCount,
    sourcesUnavailableCount,
  });

  // 7. Persist immutable method outputs, DCF scenarios, reconciliation & updated case
  await db.valuationMethodOutput.deleteMany({ where: { caseId: valCase.id } });
  await db.valuationDcfScenario.deleteMany({ where: { caseId: valCase.id } });

  await db.valuationMethodOutput.createMany({
    data: allMethodResults.map((m) => ({
      caseId: valCase.id,
      method: m.method,
      selectionStatus: m.selectionStatus,
      selectionRationale: m.selectionRationale,
      indicatedValuePaise: m.indicatedValuePaise,
      rangeMinPaise: m.rangeMinPaise,
      rangeMaxPaise: m.rangeMaxPaise,
      unitRatePaise: m.unitRatePaise,
      unitRateBasis: m.unitRateBasis,
      evidenceScore: m.evidenceScore,
      assumptionsJson: m.assumptions as unknown as object,
      calculationTraceJson: toJsonSafe(m.calculationTrace) as object,
      limitationsJson: m.limitations as unknown as object,
    })),
  });

  if (dcfOut.scenarios.length > 0) {
    await db.valuationDcfScenario.createMany({
      data: dcfOut.scenarios.map((s) => ({
        caseId: valCase.id,
        scenarioName: s.scenarioName,
        holdingPeriodYears: s.holdingPeriodYears,
        discountRatePct: s.discountRatePct,
        terminalCapRatePct: s.terminalCapRatePct,
        rentalGrowthPct: s.rentalGrowthPct,
        vacancyPct: s.vacancyPct,
        acquisitionPricePaise: s.acquisitionPricePaise,
        npvPaise: s.npvPaise,
        propertyIrrPct: s.propertyIrrPct,
        leveragedEquityIrrPct: s.leveragedEquityIrrPct,
        terminalValuePaise: s.terminalValuePaise,
        exitYieldPct: s.exitYieldPct,
        cashOnCashYr1Pct: s.cashOnCashYr1Pct,
        cashFlowScheduleJson: s.schedule as unknown as object,
        financingJson: (d.dcfInput?.financing ?? null) as object,
      })),
    });
  }

  const nextVersion = (valCase.reconciliations[0]?.versionNumber ?? 0) + 1;
  const reconciliationRow = await db.valuationReconciliation.create({
    data: {
      caseId: valCase.id,
      versionNumber: nextVersion,
      weightsJson: toJsonSafe(outputs.reconciliation.weights) as object,
      singleApproachReliance: outputs.reconciliation.singleApproachReliance,
      singleApproachNote: outputs.reconciliation.singleApproachNote,
      interMethodVariancePct: outputs.reconciliation.interMethodVariancePct,
      varianceWarning: outputs.reconciliation.varianceWarning,
      marketOutputJson: toJsonSafe(outputs.marketValueOutput) as object,
      rentalOutputJson: toJsonSafe(outputs.rentalValueOutput) as object,
      investmentOutputJson: toJsonSafe(outputs.investmentValueOutput) as object,
      riskAdjustedOutputJson: toJsonSafe(outputs.riskAdjustedOutput) as object,
      twelveFactorJson: toJsonSafe(outputs.twelveFactorSummary) as object,
      confidenceJson: toJsonSafe(outputs.evidenceConfidence) as object,
    },
  });

  await db.valuationCase.update({
    where: { id: valCase.id },
    data: {
      status: 'EVALUATED',
      marketValueMinPaise: outputs.marketValueOutput.rangeMinPaise,
      marketValueMidPaise: outputs.marketValueOutput.estimatedMarketValuePaise,
      marketValueMaxPaise: outputs.marketValueOutput.rangeMaxPaise,
      monthlyRentMidPaise: outputs.rentalValueOutput.estimatedMonthlyRentPaise,
      investmentValuePaise: outputs.investmentValueOutput.investorAcquisitionValuePaise,
      confidenceLabel: outputs.evidenceConfidence.label,
      dataSnapshotJson: toJsonSafe({
        evaluatedAt: new Date().toISOString(),
        comparablesCount: d.comparables.length,
        verifiedComparablesCount: verifiedComps.length,
        hasIncomeInput: Boolean(d.incomeInput),
        hasCostInput: Boolean(d.costInput),
        hasResidualInput: Boolean(d.residualInput),
        hasDcfInput: Boolean(d.dcfInput),
      }) as object,
      lastEvaluatedAt: new Date(),
    },
  });

  await db.valuationAuditEvent.create({
    data: {
      caseId: valCase.id,
      actorUserId: session.user.id,
      action: 'EVALUATED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: {
        versionNumber: nextVersion,
        confidenceLabel: outputs.evidenceConfidence.label,
        applicableMethods: outputs.marketValueOutput.applicableMethods,
      },
    },
  });

  const canonicalEntity = resolveCanonicalEntity({
    propertyId: valCase.id,
    projectName: valCase.propertyTitle,
    reraRegistrationNo: valCase.reraNumber ?? undefined,
    locality: valCase.locality,
    city: valCase.city,
    surveyOrFpNumber: valCase.surveyOrPlotNumber ?? undefined,
  });

  const controlledRiskBridge = evaluateControlledRiskToValuation({
    unadjustedMarketValueRupees:
      outputs.marketValueOutput.estimatedMarketValuePaise !== null
        ? Number(outputs.marketValueOutput.estimatedMarketValuePaise) / 100
        : null,
    payload: {
      canonicalEntityKey: canonicalEntity.canonicalEntityKey,
      riskInvestigationId: valCase.linkedRiskInvestigationId ?? null,
      overallRiskBand: mergedRiskIndicators.some((r) => r.severity === 'CRITICAL')
        ? 'CRITICAL'
        : mergedRiskIndicators.some((r) => r.severity === 'HIGH')
          ? 'HIGH'
          : mergedRiskIndicators.length > 0
            ? 'MODERATE'
            : 'INSUFFICIENT_DATA',
      criticalOverrideTriggered: mergedRiskIndicators.some((r) => r.severity === 'CRITICAL'),
      generatedAtIso: new Date().toISOString(),
      items: mergedRiskIndicators.map((r, idx) => {
        const dimMap: Record<RiskIndicatorInput['category'], RiskDimensionKey> = {
          TITLE_OWNERSHIP: 'LEGAL_AND_TITLE',
          LITIGATION: 'LEGAL_AND_TITLE',
          RERA_COMPLIANCE: 'RERA_COMPLIANCE',
          CONSTRUCTION_APPROVAL: 'PLANNING_AND_REGULATORY',
          FINANCIAL_ANOMALY: 'ESCROW_AND_FINANCIAL_INTEGRITY',
          DEVELOPER_PROMOTER: 'PROMOTER_AND_DEVELOPER',
          LIQUIDITY: 'PLANNING_AND_REGULATORY',
          DOCUMENTATION_GAP: 'LEGAL_AND_TITLE',
        };
        return {
          findingId: `val-risk-${idx + 1}`,
          dimension: dimMap[r.category],
          severity: r.severity,
          confidence: r.evidenceReference ? 'HIGH' : 'MEDIUM',
          title: r.title,
          summary: r.description,
          evidenceReference: r.evidenceReference || 'UNVERIFIED_USER_DISCLOSURE',
          sourceReliability: r.evidenceReference ? 'TIER_2_AUDITED_DISCLOSURE' : 'TIER_6_UNVERIFIED_OR_UNKNOWN',
          relevanceToValue: 'Evaluated under controlled Risk-to-Valuation bridge.',
          quantifiedExposureRupees: r.quantifiedExposureRupees ?? null,
          treatmentFormula: r.quantifiedFormulaNote ?? null,
          dateLastCheckedIso: linkedRiskCheckedAtIso,
          requiresHumanReview: true,
        };
      }),
    },
  });

  return NextResponse.json({
    reconciliationId: reconciliationRow.id,
    versionNumber: nextVersion,
    methodResults: toJsonSafe(allMethodResults),
    adjustedComparables: toJsonSafe(salesOut.adjustedComparables),
    incomeSensitivity: toJsonSafe(incomeOut.sensitivityMatrix),
    residualSensitivity: toJsonSafe(residualOut.sensitivityScenarios),
    dcfScenarios: toJsonSafe(dcfOut.scenarios),
    controlledRiskBridge: toJsonSafe(controlledRiskBridge),
    outputs: toJsonSafe(outputs),
  });
}
