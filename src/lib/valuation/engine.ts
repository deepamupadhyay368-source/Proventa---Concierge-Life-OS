import { db } from '../db';
import { AVM_ELIGIBLE_TRANSACTION_WHERE } from '../data-intelligence/canonical-foundation';
import {
  RealEstateType,
  PropertyCondition,
  FurnishingStatus,
  TransactionContext,
  ValuationRequestStatus,
  ValuationConfidenceLevel,
  ComparableEvidenceType,
  ValuationReportStatus,
} from '@prisma/client';
import {
  evaluateAll12Factors,
  FactorAnalysisResult,
  ValuationPropertyInput,
  ValuationContextInput,
  OwnershipCostSummary,
  ProjectIntelligenceData,
} from './factors';
import { runIncomeCapitalisationEngine } from '../valuation-intelligence/engines/income-capitalisation-engine';
import { runCostApproachEngine } from '../valuation-intelligence/engines/cost-approach-engine';

export interface ComparableAdjustmentLedger {
  carpetAreaDiffPercent: number;
  areaAdjustmentPercent: number;
  floorDiff: number;
  floorAdjustmentPercent: number;
  ageDiffYears: number;
  ageAdjustmentPercent: number;
  conditionAdjustmentPercent: number;
  askingHaircutPercent: number;
  netAdjustmentPercent: number;
}

export interface MatchedComparableItem {
  id: string;
  sourceType: 'REGISTERED_TRANSACTION' | 'ASKING_LISTING';
  evidenceType: ComparableEvidenceType;
  deedOrListingId: string;
  sourceName: string;
  date: Date;
  localityName: string;
  projectName?: string;
  bhk: number;
  carpetAreaSqFt: number;
  transactedOrAskingPriceLakhs: number;
  baselineRateSqFt: number;
  adjustedRateSqFt: number;
  floor?: number;
  matchScore: number;
  matchTier: 'PROJECT_IDENTICAL' | 'LOCALITY_CORE' | 'LOCALITY_PROXIMATE';
  selectionRationale: string;
  adjustments: ComparableAdjustmentLedger;
  weight: number;
  excluded: boolean;
  exclusionReason?: string;
}

export type PriceReportStatus = 'COMPLETE' | 'PARTIAL' | 'INSUFFICIENT_EVIDENCE' | 'FAILED';

export interface MethodEvaluationSummary {
  method: 'SALES_COMPARISON' | 'INCOME_CAPITALISATION' | 'COST_APPROACH' | 'LAND_RESIDUAL' | 'DCF';
  label: string;
  status: 'QUALIFIED' | 'INSUFFICIENT_EVIDENCE' | 'INAPPLICABLE';
  requiredInputs: string[];
  evidenceAvailable: string[];
  evidenceMissing: string[];
  indicatedMidpointLakhs: number | null;
  confidence: 'HIGH' | 'MODERATE' | 'LIMITED' | 'INSUFFICIENT_EVIDENCE';
  explanation: string;
  limitations: string[];
}

export interface ValuationEngineResult {
  requestId: string;
  valuationId: string;
  reportReference: string;
  reportStatus: PriceReportStatus;
  methodologyVersion: string;
  propertySummary: {
    address: string;
    localityName: string;
    projectName?: string;
    propertyType: string;
    bhk: number;
    carpetAreaSqFt: number;
    builtUpAreaSqFt?: number;
    floor?: number;
    totalFloors?: number;
    buildingAgeYears?: number;
    condition?: string;
    furnishingStatus?: string;
    parkingSpaces: number;
  };
  valuation: {
    estimatedMidpointLakhs: number | null;
    estimatedValueMinLakhs: number | null;
    estimatedValueMaxLakhs: number | null;
    estimatedPricePerSqFtCarpet: number | null;
    jantriBenchmarkLakhs: number | null;
    grossRentalYieldPercent: number | null;
    indicativeMonthlyRentRupees: number | null;
    confidenceScore: number;
    confidenceLevel: ValuationConfidenceLevel;
    confidenceRationale: string;
    eligibleCompsCount: number;
    dispersionCoefficientPercent: number;
    calculatedAt: Date;
  };
  methodEvaluations: MethodEvaluationSummary[];
  missingEvidence: string[];
  nextSteps: string[];
  comparableEvidence: {
    registeredTransactions: MatchedComparableItem[];
    askingListings: MatchedComparableItem[];
  };
  askingPriceAssessment?: {
    sellerPriceLakhs: number;
    differenceLakhs: number;
    differencePercent: number;
    verdict: 'PREMIUM_ASKING' | 'FAIR_MARKET' | 'VALUE_BUY';
    analysis: string;
  };
  twelveFactorResults: FactorAnalysisResult[];
  ownershipCostSummary: OwnershipCostSummary;
  layeredArchitecture: {
    layerA_marketBaseline: {
      baselineRateSqFt: number;
      compsCount: number;
      dispersionCoeff: number;
    };
    layerB_propertyAdjustments: {
      netAdjustmentPercent: number;
    };
    layerC_locationContext: {
      locality: string;
      district: string;
    };
    layerD_riskGates: {
      gateTriggered: boolean;
      blockingReasons: string[];
    };
    layerE_financialContext: OwnershipCostSummary;
    layerF_confidence: {
      score: number;
      level: ValuationConfidenceLevel;
      rationale: string;
    };
  };
  methodologyHighlights: {
    carpetAreaNormalisation: string;
    floorAdjustmentRule: string;
    ageDepreciationRule: string;
    askingPriceHaircutRule: string;
    statutoryJantriReference: string;
  };
  disclaimers: string[];
}

/**
 * Deterministic Comparable Matching & Valuation Engine
 */
export async function calculateValuationForRequest(
  requestId: string,
  options: { bypassPaymentCheck?: boolean; lockToken?: string } = {}
): Promise<ValuationEngineResult> {
  // 1. Fetch Request with Locality and Project
  const request = await db.valuationRequest.findUnique({
    where: { id: requestId },
    include: {
      locality: true,
      project: true,
      payment: true,
    },
  });

  if (!request) {
    throw new Error(`Valuation request not found for ID: ${requestId}`);
  }

  // 2. Historical Refund Revocation Guard (Free-Access Policy: no mandatory payment required)
  if (request.payment?.status === 'REFUNDED') {
    throw new Error('ACCESS_REVOKED: Valuation cannot be generated for a previously refunded request.');
  }

  // 2B. Asset Class Protection: Reject Commercial Properties
  if ((request.propertyType as string) === 'COMMERCIAL') {
    throw new Error('UNSUPPORTED_ASSET_CLASS: Commercial properties cannot be evaluated using residential valuation engine.');
  }

  // 3. Methodology Parameters
  const activeMethodology = await db.valuationMethodologyVersion.findFirst({
    where: { active: true },
    orderBy: { createdAt: 'desc' },
  });

  const methodologyVersion = activeMethodology?.versionNumber || 'v1.0.0';
  const params = (activeMethodology?.parametersJson as Record<string, number>) || {
    carpetAreaTolerancePercent: 30.0,
    sameProjectBonusPoints: 35.0,
    sameLocalityBonusPoints: 20.0,
    maxFloorAdjustmentPerFloorPercent: 0.35,
    maxAgeDepreciationPerYearPercent: 0.75,
    askingPriceNegotiationDiscountPercent: 6.5,
    minEligibleCompsForValuation: 3,
  };

  // Preserve minimum 3 verified comparable transactions for Sales Comparison (owner-approved unified policy)
  if (!params.minEligibleCompsForValuation || params.minEligibleCompsForValuation < 3) {
    params.minEligibleCompsForValuation = 3;
  }

  const subjectCarpet = request.carpetAreaSqFt;
  const minCarpet = subjectCarpet * (1 - params.carpetAreaTolerancePercent / 100);
  const maxCarpet = subjectCarpet * (1 + params.carpetAreaTolerancePercent / 100);

  // 4. Retrieve Registered Transactions from Database
  // Exclude test artifacts, duplicate transactions, and quarantined/unverified projects
  const registeredCandidates = await db.propertyTransaction.findMany({
    where: {
      ...AVM_ELIGIBLE_TRANSACTION_WHERE,
      localityId: request.localityId,
      locality: { entityKind: { not: 'CITY_MACRO' } },
      carpetAreaSqFt: { gte: minCarpet, lte: maxCarpet },
      flagReason: null,
      NOT: {
        deedId: { startsWith: 'DEED-ACTION-TEST' },
      },
      OR: [
        {
          project: {
            publicationStatus: 'PUBLISHED',
            isPubliclyVisible: true,
          },
        },
        {
          projectId: null,
        },
      ],
    },
    include: {
      source: true,
      locality: true,
      project: true,
    },
    orderBy: { registrationDate: 'desc' },
    take: 15,
  });

  // 5. Retrieve Advertised Listings from Database
  const listingCandidates = await db.propertyListing.findMany({
    where: {
      localityId: request.localityId,
      carpetAreaSqFt: { gte: minCarpet, lte: maxCarpet },
      listingStatus: 'ACTIVE',
    },
    include: {
      source: true,
      locality: true,
      project: true,
    },
    orderBy: { listingDate: 'desc' },
    take: 8,
  });

  const matchedRegistered: MatchedComparableItem[] = [];
  const matchedListings: MatchedComparableItem[] = [];
  const seenDeedIds = new Set<string>();

  // Match and score registered transactions (strictly excluding unvalidated heuristic coefficients)
  for (const cand of registeredCandidates) {
    const isSameProject = Boolean(request.projectId && cand.projectId === request.projectId);
    let matchScore = isSameProject ? 90 : 75;

    // BHK compatibility
    const bhkDiff = Math.abs(cand.bhk - request.bhk);
    if (bhkDiff === 0) matchScore += 5;
    else if (bhkDiff > 1) matchScore -= 15;

    // Raw observable differences (for transparency only — unvalidated heuristics excluded from numerical rate)
    const areaDiffPct = ((cand.carpetAreaSqFt - subjectCarpet) / subjectCarpet) * 100;
    const areaAdjPct = 0; // Unvalidated -0.08%/1% area-scale heuristic excluded

    const floorDiff =
      request.floor !== null && request.floor !== undefined && cand.floor !== null && cand.floor !== undefined
        ? request.floor - cand.floor
        : 0;
    const floorAdjPct = 0; // Unvalidated +0.35%/floor heuristic excluded

    const compAge = cand.project?.completionYear ? 2026 - cand.project.completionYear : null;
    const ageDiff =
      request.propertyAgeYears !== null && request.propertyAgeYears !== undefined && compAge !== null
        ? request.propertyAgeYears - compAge
        : 0;
    const ageAdjPct = 0; // Unvalidated -0.50%/yr age depreciation heuristic excluded

    const netAdjPct = 0;
    const baselineRate = cand.pricePerSqFtCarpet;
    const adjustedRate = Math.round(baselineRate);

    // Weight based on recency and score
    const monthsAgo = Math.max(1, (new Date().getTime() - new Date(cand.registrationDate).getTime()) / (1000 * 60 * 60 * 24 * 30));
    const recencyDecay = Math.max(0.6, 1 - (monthsAgo / 36) * 0.4);
    const weight = Math.round((matchScore / 100) * recencyDecay * 100) / 100;

    // Compatibility, freshness (<= 24 months), duplicate deedId, and provenance validation
    let excluded = false;
    let exclusionReason: string | undefined;
    const normDeedId = cand.deedId ? cand.deedId.trim().toUpperCase() : null;
    if (normDeedId && seenDeedIds.has(normDeedId)) {
      excluded = true;
      exclusionReason = `Duplicate deed identifier (${cand.deedId}).`;
    } else if (cand.propertyType !== request.propertyType) {
      excluded = true;
      exclusionReason = `Incompatible property type (${cand.propertyType} vs ${request.propertyType}).`;
    } else if (monthsAgo > 24) {
      excluded = true;
      exclusionReason = `Stale transaction (${Math.round(monthsAgo)} months old > 24-month freshness threshold).`;
    } else if (!cand.source?.name || !baselineRate || baselineRate <= 0) {
      excluded = true;
      exclusionReason = 'Missing verified source provenance or invalid carpet rate.';
    }
    if (normDeedId && !excluded) {
      seenDeedIds.add(normDeedId);
    }

    matchedRegistered.push({
      id: cand.id,
      sourceType: 'REGISTERED_TRANSACTION',
      evidenceType: 'REGISTERED_TRANSACTION',
      deedOrListingId: cand.deedId || `REG-${cand.id.slice(-6)}`,
      sourceName: cand.source.name,
      date: cand.registrationDate,
      localityName: cand.locality.name,
      projectName: cand.project?.name,
      bhk: cand.bhk,
      carpetAreaSqFt: cand.carpetAreaSqFt,
      transactedOrAskingPriceLakhs: cand.transactedPriceLakhs,
      baselineRateSqFt: baselineRate,
      adjustedRateSqFt: adjustedRate,
      floor: cand.floor ?? undefined,
      matchScore,
      matchTier: isSameProject ? 'PROJECT_IDENTICAL' : 'LOCALITY_CORE',
      selectionRationale: excluded
        ? `Excluded from Sales Comparison: ${exclusionReason}`
        : isSameProject
          ? `Registered deed from identical project (${cand.project?.name}) registered on ${cand.registrationDate.toISOString().split('T')[0]}; unvalidated floor/age heuristics excluded.`
          : `Registered deed from core micro-market within ${Math.abs(Math.round(areaDiffPct))}% carpet area tolerance; unvalidated floor/age heuristics excluded.`,
      adjustments: {
        carpetAreaDiffPercent: Math.round(areaDiffPct * 10) / 10,
        areaAdjustmentPercent: areaAdjPct,
        floorDiff,
        floorAdjustmentPercent: floorAdjPct,
        ageDiffYears: ageDiff,
        ageAdjustmentPercent: ageAdjPct,
        conditionAdjustmentPercent: 0,
        askingHaircutPercent: 0,
        netAdjustmentPercent: netAdjPct,
      },
      weight,
      excluded,
      exclusionReason,
    });
  }

  // Statistical outlier exclusion when >= 3 non-excluded registered transactions exist (>50% from median)
  const preOutlierEligible = matchedRegistered.filter((m) => !m.excluded);
  if (preOutlierEligible.length >= 3) {
    const sortedRates = [...preOutlierEligible].map((m) => m.baselineRateSqFt).sort((a, b) => a - b);
    const midIdx = Math.floor(sortedRates.length / 2);
    const medianRate =
      sortedRates.length % 2 === 1
        ? sortedRates[midIdx]
        : (sortedRates[midIdx - 1] + sortedRates[midIdx]) / 2;
    if (medianRate > 0) {
      for (const comp of preOutlierEligible) {
        const dev = Math.abs(comp.baselineRateSqFt - medianRate) / medianRate;
        if (dev > 0.5) {
          comp.excluded = true;
          comp.exclusionReason = `Statistical outlier (${Math.round(dev * 100)}% deviation from median INR ${Math.round(medianRate)}/sq.ft).`;
          comp.selectionRationale = `Excluded from Sales Comparison: ${comp.exclusionReason}`;
        }
      }
    }
  }

  // Match and score asking listings (strictly supplementary — NEVER blended into Market Value or given arbitrary haircut)
  for (const list of listingCandidates) {
    const isSameProject = Boolean(request.projectId && list.projectId === request.projectId);
    const matchScore = isSameProject ? 75 : 60;

    const areaDiffPct = ((list.carpetAreaSqFt - subjectCarpet) / subjectCarpet) * 100;
    const floorDiff =
      request.floor !== null && request.floor !== undefined && list.floor !== null && list.floor !== undefined
        ? request.floor - list.floor
        : 0;

    const baselineRate = list.pricePerSqFtCarpet;
    const adjustedRate = Math.round(baselineRate);

    matchedListings.push({
      id: list.id,
      sourceType: 'ASKING_LISTING',
      evidenceType: 'ASKING_LISTING',
      deedOrListingId: `LIST-${list.id.slice(-6)}`,
      sourceName: list.source.name,
      date: list.listingDate,
      localityName: list.locality.name,
      projectName: list.project?.name,
      bhk: list.bhk,
      carpetAreaSqFt: list.carpetAreaSqFt,
      transactedOrAskingPriceLakhs: list.askingPriceLakhs,
      baselineRateSqFt: baselineRate,
      adjustedRateSqFt: adjustedRate,
      floor: list.floor ?? undefined,
      matchScore,
      matchTier: isSameProject ? 'PROJECT_IDENTICAL' : 'LOCALITY_CORE',
      selectionRationale: `Supplementary active asking listing on ${list.source.name}; kept separate from registered-transaction Market Value with 0% weight and no uncalibrated haircut.`,
      adjustments: {
        carpetAreaDiffPercent: Math.round(areaDiffPct * 10) / 10,
        areaAdjustmentPercent: 0,
        floorDiff,
        floorAdjustmentPercent: 0,
        ageDiffYears: 0,
        ageAdjustmentPercent: 0,
        conditionAdjustmentPercent: 0,
        askingHaircutPercent: 0,
        netAdjustmentPercent: 0,
      },
      weight: 0, // Strictly supplementary: 0% weight in Market Value
      excluded: false,
    });
  }

  // 6. Independent 5-Methodology Evaluation & Continuity (Phase 1A)
  const eligibleRegistered = matchedRegistered.filter((m) => !m.excluded);
  const eligibleListings = matchedListings.filter((m) => !m.excluded);
  const salesQualified = eligibleRegistered.length >= params.minEligibleCompsForValuation;

  let finalRatePerSqFt: number | null = null;
  let dispersionCoeff = 0;
  let spreadPercent = 0;
  let meanRate = 0;
  let totalWeights = 0;
  let ratesForDispersion: number[] = [];
  let midpointLakhs: number | null = null;
  let minLakhs: number | null = null;
  let maxLakhs: number | null = null;

  if (salesQualified) {
    let totalWeightedRate = 0;
    for (const comp of eligibleRegistered) {
      totalWeightedRate += comp.adjustedRateSqFt * comp.weight;
      totalWeights += comp.weight;
      ratesForDispersion.push(comp.adjustedRateSqFt);
    }
    // Supplementary asking listings receive 0% weight in Market Value calculation

    finalRatePerSqFt = Math.round(totalWeightedRate / totalWeights);
    meanRate = ratesForDispersion.reduce((a, b) => a + b, 0) / ratesForDispersion.length;
    const variance = ratesForDispersion.reduce((sum, r) => sum + Math.pow(r - meanRate, 2), 0) / ratesForDispersion.length;
    const standardDev = Math.sqrt(variance);
    dispersionCoeff = meanRate > 0 ? Math.round((standardDev / meanRate) * 1000) / 10 : 0;
    spreadPercent = Math.min(Math.max(dispersionCoeff * 0.6, 4.0), 8.0);
    midpointLakhs = Math.round(((finalRatePerSqFt * subjectCarpet) / 100000) * 10) / 10;
    minLakhs = Math.round((midpointLakhs * (1 - spreadPercent / 100)) * 10) / 10;
    maxLakhs = Math.round((midpointLakhs * (1 + spreadPercent / 100)) * 10) / 10;
  }

  // Independent Methodology 2: Income Capitalisation (requires genuine RentalObservation + grossRentalYield)
  const verifiedRentals =
    typeof (db as any).rentalObservation?.findMany === 'function'
      ? await db.rentalObservation.findMany({
          where: {
            localityId: request.localityId,
            propertyType: request.propertyType,
            verificationStatus: 'VERIFIED',
          },
          orderBy: { observationDate: 'desc' },
          take: 10,
        })
      : [];

  let incomeMethodEval: MethodEvaluationSummary;
  let incomeMidpointLakhs: number | null = null;
  let incomeMinLakhs: number | null = null;
  let incomeMaxLakhs: number | null = null;
  let incomeMonthlyRent: number | null = null;

  if (verifiedRentals.length > 0 && request.locality.grossRentalYield && request.locality.grossRentalYield > 0) {
    const rentRates = verifiedRentals
      .filter((r) => r.carpetAreaSqFt > 0 && r.monthlyRentRupees > 0)
      .map((r) => r.monthlyRentRupees / r.carpetAreaSqFt);
    if (rentRates.length > 0) {
      const avgRentPerSqFt = rentRates.reduce((a, b) => a + b, 0) / rentRates.length;
      incomeMonthlyRent = Math.round(avgRentPerSqFt * subjectCarpet);
      const incomeOut = runIncomeCapitalisationEngine({
        input: {
          areaSqFt: subjectCarpet,
          monthlyMarketRentRupees: incomeMonthlyRent,
          rentEvidenceSource: 'MARKET_RENTAL_COMPS',
          vacancyRatePct: 5,
          localCapRatePct: request.locality.grossRentalYield,
          localCapRateEvidenceNote: `${request.locality.name} locality rental yield benchmark`,
        },
        selectionStatus: salesQualified ? 'SUPPORTING' : 'PRIMARY',
        selectionRationale: 'Verified locality rental observations and capitalisation rate available.',
      });
      if (incomeOut.indicatedValuePaise !== null && incomeOut.indicatedValuePaise > BigInt(0)) {
        incomeMidpointLakhs = Math.round((Number(incomeOut.indicatedValuePaise) / 100 / 100000) * 10) / 10;
        incomeMinLakhs = incomeOut.rangeMinPaise !== null
          ? Math.round((Number(incomeOut.rangeMinPaise) / 100 / 100000) * 10) / 10
          : incomeMidpointLakhs;
        incomeMaxLakhs = incomeOut.rangeMaxPaise !== null
          ? Math.round((Number(incomeOut.rangeMaxPaise) / 100 / 100000) * 10) / 10
          : incomeMidpointLakhs;
      }
    }
  }

  if (incomeMidpointLakhs !== null) {
    incomeMethodEval = {
      method: 'INCOME_CAPITALISATION',
      label: 'Income Capitalisation Approach',
      status: 'QUALIFIED',
      requiredInputs: ['Verified locality rental observations', 'Local market capitalisation rate', 'Subject carpet area'],
      evidenceAvailable: [`${verifiedRentals.length} verified rental observation(s) in ${request.locality.name}`, `Local cap rate: ${request.locality.grossRentalYield}%`],
      evidenceMissing: [],
      indicatedMidpointLakhs: incomeMidpointLakhs,
      confidence: verifiedRentals.length >= 3 ? 'MODERATE' : 'LIMITED',
      explanation: `NOI capitalised at ${request.locality.grossRentalYield}% based on ${verifiedRentals.length} verified rental observation(s) (est. rent INR ${incomeMonthlyRent?.toLocaleString('en-IN')}/mo).`,
      limitations: ['Uses market rental comparables rather than an executed lease on the subject unit.'],
    };
  } else {
    incomeMethodEval = {
      method: 'INCOME_CAPITALISATION',
      label: 'Income Capitalisation Approach',
      status: 'INSUFFICIENT_EVIDENCE',
      requiredInputs: ['Verified locality rental observations', 'Local market capitalisation rate'],
      evidenceAvailable: request.locality.grossRentalYield ? [`Locality benchmark yield: ${request.locality.grossRentalYield}%`] : [],
      evidenceMissing: [
        ...(verifiedRentals.length === 0 ? [`No verified rental observations found in ${request.locality.name} for ${request.propertyType}`] : []),
        ...(!request.locality.grossRentalYield ? ['No local capitalisation rate benchmark available'] : []),
      ],
      indicatedMidpointLakhs: null,
      confidence: 'INSUFFICIENT_EVIDENCE',
      explanation: `Income Capitalisation could not be evaluated due to missing verified rental evidence in ${request.locality.name}.`,
      limitations: ['Actual contractual lease or verified market rental comparables are required.'],
    };
  }

  // Independent Methodology 3: Cost Approach (requires independent land-value benchmark + built-up area for house/villa)
  const verifiedJantri =
    typeof (db as any).jantriBenchmark?.findFirst === 'function'
      ? await db.jantriBenchmark.findFirst({
          where: { localityId: request.localityId, verificationStatus: 'VERIFIED' },
          orderBy: { effectiveDate: 'desc' },
        })
      : null;

  let costMethodEval: MethodEvaluationSummary;
  let costMidpointLakhs: number | null = null;
  let costMinLakhs: number | null = null;
  let costMaxLakhs: number | null = null;

  const isLandBearingAsset = request.propertyType === 'INDEPENDENT_HOUSE' || request.propertyType === 'VILLA';
  if (
    isLandBearingAsset &&
    verifiedJantri?.residentialLandRateSqMeter &&
    verifiedJantri.residentialLandRateSqMeter > 0 &&
    request.builtUpAreaSqFt &&
    request.builtUpAreaSqFt > 0
  ) {
    const landRateSqFt = verifiedJantri.residentialLandRateSqMeter / 10.7639104;
    const costOut = runCostApproachEngine({
      input: {
        assetCategory: 'VILLA_INDEPENDENT_HOUSE',
        city: request.locality.city,
        landAreaSqFt: subjectCarpet,
        landRatePerSqFtRupees: landRateSqFt,
        landEvidenceSource: `Verified Gujarat Jantri Benchmark (${verifiedJantri.jantriEdition})`,
        buildingBuiltUpAreaSqFt: request.builtUpAreaSqFt,
        constructionGrade: 'STANDARD',
        buildingAgeYears: request.propertyAgeYears ?? 5,
      },
      selectionStatus: salesQualified ? 'SUPPORTING' : 'PRIMARY',
      selectionRationale: 'Verified land benchmark and built-up area supplied for standalone residential asset.',
    });
    if (costOut.indicatedValuePaise !== null && costOut.indicatedValuePaise > BigInt(0)) {
      costMidpointLakhs = Math.round((Number(costOut.indicatedValuePaise) / 100 / 100000) * 10) / 10;
      costMinLakhs = costOut.rangeMinPaise !== null
        ? Math.round((Number(costOut.rangeMinPaise) / 100 / 100000) * 10) / 10
        : costMidpointLakhs;
      costMaxLakhs = costOut.rangeMaxPaise !== null
        ? Math.round((Number(costOut.rangeMaxPaise) / 100 / 100000) * 10) / 10
        : costMidpointLakhs;
    }
  }

  if (costMidpointLakhs !== null) {
    costMethodEval = {
      method: 'COST_APPROACH',
      label: 'Cost Approach (Land + Depreciated Replacement Cost)',
      status: 'QUALIFIED',
      requiredInputs: ['Verified land rate benchmark', 'Built-up area', 'Building age & construction grade'],
      evidenceAvailable: [`Verified Jantri benchmark (${verifiedJantri?.jantriEdition})`, `Built-up area: ${request.builtUpAreaSqFt} sq.ft`],
      evidenceMissing: [],
      indicatedMidpointLakhs: costMidpointLakhs,
      confidence: 'LIMITED',
      explanation: `Calculated from land value benchmark plus depreciated Gujarat SOR replacement cost.`,
      limitations: ['Uses statutory Jantri land reference where private land sale deeds are unavailable.'],
    };
  } else {
    costMethodEval = {
      method: 'COST_APPROACH',
      label: 'Cost Approach (Land + Depreciated Replacement Cost)',
      status: isLandBearingAsset ? 'INSUFFICIENT_EVIDENCE' : 'INAPPLICABLE',
      requiredInputs: ['Undivided land area & verified land rate', 'Built-up area', 'Construction specification'],
      evidenceAvailable: request.builtUpAreaSqFt ? [`Built-up area: ${request.builtUpAreaSqFt} sq.ft`] : [],
      evidenceMissing: isLandBearingAsset
        ? ['Verified land rate benchmark and/or built-up area specification']
        : ['Cost Approach is secondary/inapplicable for strata apartments without undivided land-share market rate'],
      indicatedMidpointLakhs: null,
      confidence: 'INSUFFICIENT_EVIDENCE',
      explanation: isLandBearingAsset
        ? 'Insufficient land-rate or built-up area evidence to run Cost Approach.'
        : 'Strata apartment unit without separate undivided land-share valuation.',
      limitations: ['Cannot estimate replacement value without verified land rate and built-up area.'],
    };
  }

  const salesMethodEval: MethodEvaluationSummary = salesQualified
    ? {
        method: 'SALES_COMPARISON',
        label: 'Sales Comparison Approach',
        status: 'QUALIFIED',
        requiredInputs: [`Minimum ${params.minEligibleCompsForValuation} verified registered deeds in ${request.locality.name}`],
        evidenceAvailable: [
          `${eligibleRegistered.length} verified registered deed(s) within carpet area limits`,
          ...(eligibleListings.length > 0 ? [`${eligibleListings.length} active market listing(s) tracked separately`] : []),
        ],
        evidenceMissing: [],
        indicatedMidpointLakhs: midpointLakhs,
        confidence: eligibleRegistered.length >= 4 && dispersionCoeff <= 14 ? 'HIGH' : 'MODERATE',
        explanation: `Weighted comparable analysis across ${eligibleRegistered.length} verified registered deed(s) at INR ${finalRatePerSqFt?.toLocaleString('en-IN')}/sq.ft carpet.`,
        limitations: matchedRegistered.filter((m) => m.excluded).map((m) => `Excluded ${m.deedOrListingId}: ${m.exclusionReason}`),
      }
    : {
        method: 'SALES_COMPARISON',
        label: 'Sales Comparison Approach',
        status: 'INSUFFICIENT_EVIDENCE',
        requiredInputs: [`Minimum ${params.minEligibleCompsForValuation} verified registered deeds in ${request.locality.name} within carpet area limits`],
        evidenceAvailable: [
          ...(eligibleRegistered.length > 0 ? [`${eligibleRegistered.length} eligible verified deed(s) (below minimum ${params.minEligibleCompsForValuation})`] : []),
          ...(eligibleListings.length > 0 ? [`${eligibleListings.length} asking listing(s) (not registered transactions)`] : []),
        ],
        evidenceMissing: [
          `Only ${eligibleRegistered.length} verified comparable transaction(s) found in ${request.locality.name} within carpet area limits (minimum ${params.minEligibleCompsForValuation} required).`,
        ],
        indicatedMidpointLakhs: null,
        confidence: 'INSUFFICIENT_EVIDENCE',
        explanation:
          eligibleRegistered.length === 0
            ? `Zero qualifying verified registered transactions were found in ${request.locality.name}. Asking listings, if any, are never converted into registered transaction prices.`
            : `Only ${eligibleRegistered.length} qualifying verified registered transaction(s) were found in ${request.locality.name}; minimum ${params.minEligibleCompsForValuation} required for defensible Sales Comparison.`,
        limitations: [
          `Minimum ${params.minEligibleCompsForValuation} verified registered comparables required; Sales Comparison abstained.`,
          ...matchedRegistered.filter((m) => m.excluded).map((m) => `Excluded ${m.deedOrListingId}: ${m.exclusionReason}`),
        ],
      };

  const landResidualMethodEval: MethodEvaluationSummary = {
    method: 'LAND_RESIDUAL',
    label: 'Land Residual / Development Approach',
    status: 'INAPPLICABLE',
    requiredInputs: ['Verified GDCR zoning & permissible FSI', 'Development cost budget & absorption schedule'],
    evidenceAvailable: [],
    evidenceMissing: ['Verified GDCR FSI/zoning parameters and development feasibility budget not supplied'],
    indicatedMidpointLakhs: null,
    confidence: 'INSUFFICIENT_EVIDENCE',
    explanation: 'Land Residual approach applies to development land with verified zoning/FSI and construction budget.',
    limitations: ['Cannot assume permissible FSI or development rights without verified GDCR inputs.'],
  };

  const dcfMethodEval: MethodEvaluationSummary = {
    method: 'DCF',
    label: 'Discounted Cash Flow (Investment Value)',
    status: 'INSUFFICIENT_EVIDENCE',
    requiredInputs: ['Multi-year rental cash-flow projection', 'Investor discount rate', 'Exit capitalisation rate'],
    evidenceAvailable: [],
    evidenceMissing: ['Investor-specific holding period, discount rate, and terminal cap-rate assumptions not supplied'],
    indicatedMidpointLakhs: null,
    confidence: 'INSUFFICIENT_EVIDENCE',
    explanation: 'Discounted Cash Flow requires explicit multi-period cash-flow, discount rate, and exit cap assumptions.',
    limitations: ['Investment Value is distinct from Market Value and requires explicit investor inputs.'],
  };

  const methodEvaluations: MethodEvaluationSummary[] = [
    salesMethodEval,
    incomeMethodEval,
    costMethodEval,
    landResidualMethodEval,
    dcfMethodEval,
  ];

  // Determine overall reportStatus & defensible valuation figures (without inventing values!)
  let reportStatus: PriceReportStatus = 'INSUFFICIENT_EVIDENCE';
  if (salesQualified) {
    reportStatus = 'COMPLETE';
  } else if (incomeMethodEval.status === 'QUALIFIED' && incomeMidpointLakhs !== null) {
    reportStatus = 'PARTIAL';
    midpointLakhs = incomeMidpointLakhs;
    minLakhs = incomeMinLakhs;
    maxLakhs = incomeMaxLakhs;
    finalRatePerSqFt = Math.round((incomeMidpointLakhs * 100000) / subjectCarpet);
  } else if (costMethodEval.status === 'QUALIFIED' && costMidpointLakhs !== null) {
    reportStatus = 'PARTIAL';
    midpointLakhs = costMidpointLakhs;
    minLakhs = costMinLakhs;
    maxLakhs = costMaxLakhs;
    finalRatePerSqFt = Math.round((costMidpointLakhs * 100000) / subjectCarpet);
  } else {
    reportStatus = 'INSUFFICIENT_EVIDENCE';
  }

  // Jantri statutory benchmark (only when genuinely verified, else null — never fabricate!)
  const jantriRate = verifiedJantri?.residentialApartmentRateSqFt ?? request.locality.jantriRateSqFt ?? null;
  const jantriLakhs = jantriRate && jantriRate > 0 ? Math.round(((jantriRate * subjectCarpet) / 100000) * 10) / 10 : null;

  // Rental estimates (only when genuine rental or market valuation exists)
  const yieldPct = request.locality.grossRentalYield ?? null;
  const monthlyRentRupees =
    incomeMonthlyRent !== null
      ? incomeMonthlyRent
      : midpointLakhs !== null && yieldPct !== null && yieldPct > 0
        ? Math.round((midpointLakhs * 100000 * (yieldPct / 100)) / 12 / 500) * 500
        : null;

  // 9. Confidence Assessment
  let confidenceScore = 0;
  let confidenceLevel: ValuationConfidenceLevel = 'LIMITED';
  let confidenceRationale = '';

  if (reportStatus === 'COMPLETE') {
    confidenceScore = 88;
    confidenceLevel = 'HIGH';
    confidenceRationale = `High evidence density: ${eligibleRegistered.length} verified registered deeds indexed with low rate dispersion (${dispersionCoeff}% CV).`;
    if (dispersionCoeff > 22) {
      confidenceScore = 58;
      confidenceLevel = 'LIMITED';
      confidenceRationale = `Limited evidence consistency: High price variance (${dispersionCoeff}% CV) across comparable deeds.`;
    } else if (dispersionCoeff > 14 || eligibleRegistered.length < 4) {
      confidenceScore = 72;
      confidenceLevel = 'MODERATE';
      confidenceRationale = `Moderate evidence density: ${eligibleRegistered.length} registered deeds with ${dispersionCoeff}% CV (HIGH confidence requires >= 4 deeds and <= 14% CV).`;
    }
  } else if (reportStatus === 'PARTIAL') {
    confidenceScore = 48;
    confidenceLevel = 'LIMITED';
    const qualifyingLabels = methodEvaluations.filter((m) => m.status === 'QUALIFIED').map((m) => m.label).join(', ');
    confidenceRationale = `Partial Valuation Report: Sales Comparison lacked minimum ${params.minEligibleCompsForValuation} verified registered deeds (${eligibleRegistered.length} found), so indicative valuation relies on ${qualifyingLabels}.`;
  } else {
    confidenceScore = 0;
    confidenceLevel = 'LIMITED';
    confidenceRationale = `INSUFFICIENT_EVIDENCE: Only ${eligibleRegistered.length} verified comparable transaction(s) found in ${request.locality.name} within carpet area limits (minimum ${params.minEligibleCompsForValuation} required), and no alternative methodology had sufficient verified evidence. No monetary market value was invented.`;
  }

  const missingEvidence = Array.from(
    new Set(methodEvaluations.flatMap((m) => m.evidenceMissing))
  );
  const nextSteps =
    reportStatus === 'COMPLETE'
      ? ['Verify title chain and Sub-Registrar Encumbrance Certificate via Risk Intelligence before commitment.']
      : [
          `Upload certified Index-II / registered sale deed comparables for ${request.locality.name} (${request.propertyType}, ~${subjectCarpet} sq.ft carpet).`,
          'Provide executed lease agreement or verified rental comparables to enable Income Capitalisation.',
          'Request analyst-assisted manual research review for localities with thin registered-deed coverage.',
        ];

  // 10. Asking Price Assessment (if provided and defensible market value exists)
  let askingAssessment: ValuationEngineResult['askingPriceAssessment'] | undefined;
  if (request.askingPriceLakhs && midpointLakhs !== null && minLakhs !== null && maxLakhs !== null && midpointLakhs > 0) {
    const sellerPrice = request.askingPriceLakhs;
    const diffLakhs = Math.round((sellerPrice - midpointLakhs) * 10) / 10;
    const diffPct = Math.round(((sellerPrice - midpointLakhs) / midpointLakhs) * 1000) / 10;

    let verdict: 'PREMIUM_ASKING' | 'FAIR_MARKET' | 'VALUE_BUY' = 'FAIR_MARKET';
    let analysis = `Seller asking price of ₹${sellerPrice} Lakhs is within the fair market valuation band (₹${minLakhs}L - ₹${maxLakhs}L).`;

    if (diffPct > 6.0) {
      verdict = 'PREMIUM_ASKING';
      analysis = `Seller asking price of ₹${sellerPrice} Lakhs commands a +${diffPct}% premium above estimated market value midpoint of ₹${midpointLakhs} Lakhs. Recommended offer range: ₹${minLakhs}L - ₹${midpointLakhs}L.`;
    } else if (diffPct < -5.0) {
      verdict = 'VALUE_BUY';
      analysis = `Seller asking price of ₹${sellerPrice} Lakhs is priced at a attractive ${Math.abs(diffPct)}% discount below estimated market value midpoint.`;
    }

    askingAssessment = {
      sellerPriceLakhs: sellerPrice,
      differenceLakhs: diffLakhs,
      differencePercent: diffPct,
      verdict,
      analysis,
    };
  }

  // 11. Run 12-Factor Valuation Intelligence Framework
  const propertyInput: ValuationPropertyInput = {
    carpetAreaSqFt: request.carpetAreaSqFt,
    builtUpAreaSqFt: request.builtUpAreaSqFt,
    superBuiltUpAreaSqFt: request.superBuiltUpAreaSqFt,
    bhk: request.bhk,
    floor: request.floor,
    totalFloors: request.totalFloors,
    propertyAgeYears: request.propertyAgeYears,
    condition: request.condition,
    furnishingStatus: request.furnishingStatus,
    parkingSpaces: request.parkingSpaces,
  };

  const contextInput: ValuationContextInput = {
    propertyType: request.propertyType,
    localityId: request.localityId,
    localitySlug: request.locality.slug,
    localityName: request.locality.name,
    district: request.locality.city,
    address: request.address,
    pincode: request.pincode,
    projectId: request.projectId,
    projectName: request.project?.name,
    askingPriceLakhs: request.askingPriceLakhs,
    targetOfferLakhs: request.targetOfferLakhs,
    grossRentalYieldPercent: yieldPct,
    indicativeMonthlyRentRupees: monthlyRentRupees,
    verifiedRentalObservationsCount: verifiedRentals.length,
    verifiedTransactions: eligibleRegistered.map((c) => ({
      id: c.id,
      deedId: c.deedOrListingId,
      date: c.date,
      carpetAreaSqFt: c.carpetAreaSqFt,
      transactedPriceLakhs: c.transactedOrAskingPriceLakhs,
      pricePerSqFtCarpet: c.baselineRateSqFt,
      projectName: c.projectName,
    })),
  };

  const projectData: ProjectIntelligenceData | null = request.project
    ? {
        id: request.project.id,
        name: request.project.name,
        reraNumber: request.project.reraNumber,
        developer: request.project.developer,
        publicationStatus: request.project.publicationStatus,
        possessionStatus: request.project.possessionStatus,
        totalTowers: request.project.totalTowers,
        totalUnits: request.project.totalUnits,
        openSpaceRatioPercent: request.project.openSpaceRatioPercent,
      }
    : null;

  const twelveFactors = evaluateAll12Factors(
    propertyInput,
    contextInput,
    projectData,
    midpointLakhs ?? 0
  );

  if (twelveFactors.riskGateTriggered) {
    if (options.lockToken) {
      const updateRes = await db.valuationRequest.updateMany({
        where: { id: requestId, processingLockToken: options.lockToken },
        data: {
          status: 'MANUAL_REVIEW',
          processingLockToken: null,
          rejectionReason: `Valuation blocked by risk gate: ${twelveFactors.blockingReasons.join('; ')}`,
        },
      });
      if (updateRes.count === 0) {
        throw new Error(
          `STALE_PROCESSING_LEASE: Failed to transition to MANUAL_REVIEW; lock token was revoked or expired for request: ${requestId}`
        );
      }
    } else {
      await db.valuationRequest.update({
        where: { id: requestId },
        data: {
          status: 'MANUAL_REVIEW',
          rejectionReason: `Valuation blocked by risk gate: ${twelveFactors.blockingReasons.join('; ')}`,
        },
      });
    }

    throw new Error(`VALUATION_RISK_GATE_BLOCKED: ${twelveFactors.blockingReasons.join('; ')}`);
  }

  const layeredArchitecture = {
    layerA_marketBaseline: {
      baselineRateSqFt: finalRatePerSqFt ?? 0,
      compsCount: eligibleRegistered.length,
      dispersionCoeff,
    },
    layerB_propertyAdjustments: {
      netAdjustmentPercent: twelveFactors.netDirectAdjustmentPercent,
    },
    layerC_locationContext: {
      locality: request.locality.name,
      district: request.locality.city,
    },
    layerD_riskGates: {
      gateTriggered: twelveFactors.riskGateTriggered,
      blockingReasons: twelveFactors.blockingReasons,
    },
    layerE_financialContext: twelveFactors.costSummary,
    layerF_confidence: {
      score: confidenceScore,
      level: confidenceLevel,
      rationale: confidenceRationale,
    },
  };

  // 12. Reference Codes & Result Payload Assembly (In-Memory, Zero DB Mutations)
  const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  const reportReference = `PVI-VAL-${new Date().getFullYear()}-${randomSuffix}`;
  const now = new Date();

  const resultPayload: ValuationEngineResult = {
    requestId: request.id,
    valuationId: '', // Populated inside transaction
    reportReference,
    reportStatus,
    methodologyVersion,
    propertySummary: {
      address: request.address,
      localityName: request.locality.name,
      projectName: request.project?.name,
      propertyType: request.propertyType,
      bhk: request.bhk,
      carpetAreaSqFt: request.carpetAreaSqFt,
      builtUpAreaSqFt: request.builtUpAreaSqFt ?? undefined,
      floor: request.floor ?? undefined,
      totalFloors: request.totalFloors ?? undefined,
      buildingAgeYears: request.propertyAgeYears ?? undefined,
      condition: request.condition ?? undefined,
      furnishingStatus: request.furnishingStatus ?? undefined,
      parkingSpaces: request.parkingSpaces,
    },
    valuation: {
      estimatedMidpointLakhs: midpointLakhs,
      estimatedValueMinLakhs: minLakhs,
      estimatedValueMaxLakhs: maxLakhs,
      estimatedPricePerSqFtCarpet: finalRatePerSqFt,
      jantriBenchmarkLakhs: jantriLakhs,
      grossRentalYieldPercent: yieldPct,
      indicativeMonthlyRentRupees: monthlyRentRupees,
      confidenceScore,
      confidenceLevel,
      confidenceRationale,
      eligibleCompsCount: eligibleRegistered.length + eligibleListings.length,
      dispersionCoefficientPercent: dispersionCoeff,
      calculatedAt: now,
    },
    methodEvaluations,
    missingEvidence,
    nextSteps,
    comparableEvidence: {
      registeredTransactions: matchedRegistered,
      askingListings: matchedListings,
    },
    twelveFactorResults: twelveFactors.factors,
    ownershipCostSummary: twelveFactors.costSummary,
    layeredArchitecture,
    askingPriceAssessment: askingAssessment,
    methodologyHighlights: {
      carpetAreaNormalisation: 'All valuation calculations normalise strictly on verified RERA Carpet Area. Built-up and super built-up loadings are excluded from base rate computation.',
      floorAdjustmentRule: 'Unvalidated heuristic (+0.35%/floor) was excluded from automated numerical valuation because no empirical locality regression calibration is established.',
      ageDepreciationRule: 'Unvalidated heuristic (-0.50%/year) was excluded from automated numerical valuation because no empirical locality depreciation curve is established.',
      askingPriceHaircutRule: 'Uncalibrated asking-listing haircut (-6.50%) was excluded; asking listings are kept strictly separate as supplementary market context with 0% weight in Market Value.',
      statutoryJantriReference: 'Government Jantri Rate indexed from Gujarat Revenue Department Gazette notifications for the relevant survey number (statutory floor only, not market value).',
    },
    disclaimers: [
      'This valuation report is an independent empirical statistical estimate based on registered deed instruments and observed verified market evidence.',
      'This report does NOT constitute a statutory valuation under the Wealth Tax Act or a legal title verification. Title search and encumbrance certificates must be independently verified through a qualified legal advocate.',
      'Valuation estimates reflect current market transaction conditions as of the generation date and are subject to micro-market economic fluctuations.',
    ],
  };

  // 13. Fully Fenced Atomic Persistence Transaction (Phase 6.8.5 Critical Defect B)
  // Zero database mutations occur unless processingLockToken ownership is verified under row-level lock
  await db.$transaction(async (tx) => {
    // A. Acquire row lock on ValuationRequest using FOR UPDATE and validate lock token
    if (typeof (tx as any).$queryRaw === 'function') {
      const lockedRequests = await (tx as any).$queryRaw<Array<{
        id: string;
        status: string;
        processingLockToken: string | null;
      }>>`SELECT id, status, "processingLockToken" FROM "ValuationRequest" WHERE id = ${requestId} FOR UPDATE`;

      if (options.lockToken && lockedRequests && lockedRequests.length > 0) {
        if (lockedRequests[0].processingLockToken !== options.lockToken) {
          throw new Error(
            `STALE_PROCESSING_LEASE: Failed to commit completion; lock token was revoked, expired or stolen for request: ${requestId}`
          );
        }
      }
    }

    // B. Fencing Token Check & Transition to COMPLETED
    if (options.lockToken) {
      const lockCheck = await tx.valuationRequest.updateMany({
        where: {
          id: requestId,
          processingLockToken: options.lockToken,
        },
        data: {
          status: 'COMPLETED',
          processingLockToken: null,
        },
      });

      if (lockCheck.count === 0) {
        throw new Error(
          `STALE_PROCESSING_LEASE: Failed to commit completion; lock token was revoked, expired or stolen for request: ${requestId}`
        );
      }
    } else {
      await tx.valuationRequest.update({
        where: { id: requestId },
        data: { status: 'COMPLETED' },
      });
    }

    // C. Persist Valuation Record within the same fenced transaction
    const dbMinLakhs = minLakhs ?? 0;
    const dbMaxLakhs = maxLakhs ?? 0;
    const dbMidLakhs = midpointLakhs ?? 0;
    const dbRateSqFt = finalRatePerSqFt ?? 0;

    const valuation = await tx.valuation.upsert({
      where: { requestId },
      update: {
        methodologyVersion,
        estimatedValueMinLakhs: dbMinLakhs,
        estimatedValueMaxLakhs: dbMaxLakhs,
        estimatedMidpointLakhs: dbMidLakhs,
        pricePerSqFtCarpet: dbRateSqFt,
        jantriBenchmarkLakhs: jantriLakhs,
        confidenceScore,
        confidenceLevel,
        confidenceRationale,
        eligibleCompsCount: eligibleRegistered.length + eligibleListings.length,
        calculatedAt: now,
        calculationDetailsJson: {
          reportStatus,
          ratesForDispersion,
          dispersionCoeff,
          spreadPercent,
          meanRate,
          weightsUsed: totalWeights,
          layeredArchitecture,
          twelveFactors: twelveFactors.factors,
          methodEvaluations,
          missingEvidence,
          nextSteps,
        } as any,
      },
      create: {
        requestId,
        methodologyVersion,
        estimatedValueMinLakhs: dbMinLakhs,
        estimatedValueMaxLakhs: dbMaxLakhs,
        estimatedMidpointLakhs: dbMidLakhs,
        pricePerSqFtCarpet: dbRateSqFt,
        jantriBenchmarkLakhs: jantriLakhs,
        confidenceScore,
        confidenceLevel,
        confidenceRationale,
        eligibleCompsCount: eligibleRegistered.length + eligibleListings.length,
        calculationDetailsJson: {
          ratesForDispersion,
          dispersionCoeff,
          spreadPercent,
          meanRate,
          weightsUsed: totalWeights,
          layeredArchitecture,
          twelveFactors: twelveFactors.factors,
        } as any,
      },
    });

    // D. Persist ValuationEvidence entries within the same fenced transaction
    await tx.valuationEvidence.deleteMany({ where: { valuationId: valuation.id } });
    for (const comp of eligibleRegistered) {
      await tx.valuationEvidence.create({
        data: {
          valuationId: valuation.id,
          evidenceType: 'REGISTERED_TRANSACTION',
          transactionId: comp.id,
          weight: comp.weight,
          baselineRateSqFt: comp.baselineRateSqFt,
          adjustedRateSqFt: comp.adjustedRateSqFt,
          adjustmentDetailsJson: comp.adjustments as any,
          notes: comp.selectionRationale,
        },
      });
    }

    for (const list of matchedListings) {
      await tx.valuationEvidence.create({
        data: {
          valuationId: valuation.id,
          evidenceType: 'ASKING_LISTING',
          listingId: list.id,
          weight: list.weight,
          baselineRateSqFt: list.baselineRateSqFt,
          adjustedRateSqFt: list.adjustedRateSqFt,
          adjustmentDetailsJson: list.adjustments as any,
          notes: list.selectionRationale,
        },
      });
    }

    // E. Persist ComparableMatch entries within the same fenced transaction
    await tx.comparableMatch.deleteMany({ where: { valuationId: valuation.id } });
    for (const comp of eligibleRegistered) {
      await tx.comparableMatch.create({
        data: {
          valuationId: valuation.id,
          transactionId: comp.id,
          matchScore: comp.matchScore,
          matchType: comp.matchTier,
          selectionRationale: comp.selectionRationale,
          carpetAreaDiffPercent: comp.adjustments.carpetAreaDiffPercent,
          floorAdjustmentPercent: comp.adjustments.floorAdjustmentPercent,
          ageAdjustmentPercent: comp.adjustments.ageAdjustmentPercent,
          netAdjustmentPercent: comp.adjustments.netAdjustmentPercent,
        },
      });
    }

    // F. Construct final report reference and persist ValuationReport within the same transaction
    resultPayload.valuationId = valuation.id;
    resultPayload.valuation.calculatedAt = valuation.calculatedAt;

    await tx.valuationReport.upsert({
      where: { requestId },
      update: {
        valuationId: valuation.id,
        reportReference,
        status: 'READY',
        reportDataJson: resultPayload as any,
        generatedAt: now,
      },
      create: {
        requestId,
        valuationId: valuation.id,
        reportReference,
        status: 'READY',
        reportDataJson: resultPayload as any,
        generatedAt: now,
      },
    });
  });

  return resultPayload;
}
