/**
 * PROVENTA — ENGINE 1: SALES COMPARISON APPROACH (Part C — Condition 2 Remediated)
 *
 * - 8-factor comparable ranking (type, proximity, recency, area, config, age, condition, reliability).
 * - Transparent per-comparable adjustment ledger with anti-double-counting guards.
 * - NO fixed universal asking-price haircut (former -7% removed).
 * - Asking-price adjustment is configurable and evidence-calibrated by asset class, location,
 *   calibration date, and observed negotiation spread sample size.
 * - When sufficient calibration evidence is unavailable, asking listings are NEVER given an
 *   invented haircut and are kept strictly separated from verified registered transaction consideration
 *   as an indicative asking benchmark.
 */

import {
  rupeesToPaise,
  type AreaDefinition,
  type AssetCategory,
  type EvidenceClassification,
  type MethodResultSummary,
  type MethodSelectionStatus,
} from '../types';

export interface AskingPriceCalibration {
  assetCategory: AssetCategory;
  locality: string;
  calibrationDate: string; // ISO date of negotiation study
  sampleSize: number;      // Minimum 3 paired asking-vs-closing observations required
  /** Observed median negotiation spread in percent (negative number, e.g. -4.5 means closing traded 4.5% below asking) */
  calibratedNegotiationSpreadPct: number;
  calibrationSource: string;
}

export interface ComparablePropertyRecord {
  id: string;
  label: string;
  assetCategory: AssetCategory;
  locality: string;
  distanceKm?: number | null;
  transactionDate: string; // ISO date
  transactionValueRupees: number;
  areaSqFt: number;
  areaDefinition: AreaDefinition;
  configuration?: string | null;
  floor?: number | null;
  buildingAgeYears?: number | null;
  constructionQuality?: 'ECONOMY' | 'STANDARD' | 'PREMIUM' | null;
  parkingSpaces?: number | null;
  amenitiesScore?: number | null;
  condition?: 'EXCELLENT' | 'GOOD' | 'AVERAGE' | 'NEEDS_RENOVATION' | null;
  evidenceSource: string;
  evidenceClassification: EvidenceClassification;
  verificationStatus: 'VERIFIED_REGISTERED' | 'VERIFIED_PROFESSIONAL' | 'USER_DOCUMENT' | 'ASKING_LISTING';
}

export interface SalesComparisonSubject {
  assetCategory: AssetCategory;
  locality: string;
  areaSqFt: number;
  areaDefinition: AreaDefinition;
  configuration?: string | null;
  floor?: number | null;
  buildingAgeYears?: number | null;
  constructionQuality?: 'ECONOMY' | 'STANDARD' | 'PREMIUM' | null;
  condition?: 'EXCELLENT' | 'GOOD' | 'AVERAGE' | 'NEEDS_RENOVATION' | null;
  asOfDate?: Date;
}

export interface AdjustedComparableDetail {
  id: string;
  label: string;
  evidenceSource: string;
  evidenceClassification: EvidenceClassification;
  verificationStatus: ComparablePropertyRecord['verificationStatus'];
  isAskingListing: boolean;
  askingCalibrationStatus: 'NOT_APPLICABLE' | 'EVIDENCE_CALIBRATED' | 'UNCALIBRATED_INDICATIVE_ONLY';
  includedInVerifiedCalculation: boolean;
  originalRatePerSqFtRupees: number;
  adjustmentsPct: {
    areaScalePct: number;
    ageConditionNetPct: number;
    floorPct: number;
    qualityPct: number;
    askingNegotiationAdjustmentPct: number;
    totalNetAdjustmentPct: number;
  };
  adjustedRatePerSqFtRupees: number;
  relevanceScore: number;
  reliabilityWeight: number;
  finalContributionWeight: number;
}

const CONDITION_RANK: Record<string, number> = {
  EXCELLENT: 3,
  GOOD: 2,
  AVERAGE: 1,
  NEEDS_RENOVATION: 0,
};

const QUALITY_RANK: Record<string, number> = {
  PREMIUM: 2,
  STANDARD: 1,
  ECONOMY: 0,
};

const RELIABILITY_BY_STATUS: Record<ComparablePropertyRecord['verificationStatus'], number> = {
  VERIFIED_REGISTERED: 1.0,
  VERIFIED_PROFESSIONAL: 0.85,
  USER_DOCUMENT: 0.75,
  ASKING_LISTING: 0.4,
};

function isValidCalibration(
  cal: AskingPriceCalibration | null | undefined,
  subject: SalesComparisonSubject
): cal is AskingPriceCalibration {
  if (!cal) return false;
  if (cal.sampleSize < 3) return false;
  if (!Number.isFinite(cal.calibratedNegotiationSpreadPct)) return false;
  if (cal.calibratedNegotiationSpreadPct > 0 || cal.calibratedNegotiationSpreadPct < -35) return false;
  if (cal.assetCategory !== subject.assetCategory) return false;
  if (cal.locality.trim().toLowerCase() !== subject.locality.trim().toLowerCase()) return false;
  return true;
}

export function runSalesComparisonEngine(params: {
  subject: SalesComparisonSubject;
  comparables: ComparablePropertyRecord[];
  askingCalibration?: AskingPriceCalibration | null;
  selectionStatus: MethodSelectionStatus;
  selectionRationale: string;
}): MethodResultSummary & {
  adjustedComparables: AdjustedComparableDetail[];
  indicativeAskingBenchmarkPaise: bigint | null;
  askingAdjustmentBasis: 'EVIDENCE_CALIBRATED' | 'UNCALIBRATED_SEPARATED_INDICATIVE' | 'NO_LISTINGS_USED';
} {
  const { subject, comparables, askingCalibration, selectionStatus, selectionRationale } = params;
  const asOf = subject.asOfDate ?? new Date();

  if (
    selectionStatus === 'INAPPLICABLE' ||
    selectionStatus === 'INSUFFICIENT_EVIDENCE' ||
    comparables.length === 0 ||
    subject.areaSqFt <= 0
  ) {
    return {
      method: 'SALES_COMPARISON',
      selectionStatus: comparables.length === 0 ? 'INSUFFICIENT_EVIDENCE' : selectionStatus,
      selectionRationale,
      indicatedValuePaise: null,
      rangeMinPaise: null,
      rangeMaxPaise: null,
      unitRatePaise: null,
      unitRateBasis: `INR per sq.ft (${subject.areaDefinition})`,
      evidenceScore: 0,
      assumptions: [],
      limitations: ['Insufficient comparable transaction evidence to produce a reliable Sales Comparison indication.'],
      calculationTrace: { comparableCount: 0 },
      adjustedComparables: [],
      indicativeAskingBenchmarkPaise: null,
      askingAdjustmentBasis: 'NO_LISTINGS_USED',
    };
  }

  const matchingAreaComps = comparables.filter(
    (c) => c.areaDefinition === subject.areaDefinition && c.areaSqFt > 0 && c.transactionValueRupees > 0
  );

  if (matchingAreaComps.length === 0) {
    return {
      method: 'SALES_COMPARISON',
      selectionStatus: 'INSUFFICIENT_EVIDENCE',
      selectionRationale: `No comparables matched subject area definition (${subject.areaDefinition}); PROVENTA never mixes incompatible area definitions without explicit conversion.`,
      indicatedValuePaise: null,
      rangeMinPaise: null,
      rangeMaxPaise: null,
      unitRatePaise: null,
      unitRateBasis: `INR per sq.ft (${subject.areaDefinition})`,
      evidenceScore: 0,
      assumptions: [],
      limitations: [`Available comparables used incompatible area definitions (subject requires ${subject.areaDefinition}).`],
      calculationTrace: { rejectedForAreaMismatch: comparables.length },
      adjustedComparables: [],
      indicativeAskingBenchmarkPaise: null,
      askingAdjustmentBasis: 'NO_LISTINGS_USED',
    };
  }

  const hasValidCal = isValidCalibration(askingCalibration, subject);
  const verifiedMatchingCount = matchingAreaComps.filter((c) => c.verificationStatus !== 'ASKING_LISTING').length;
  const listingMatchingCount = matchingAreaComps.length - verifiedMatchingCount;

  const scored = matchingAreaComps.map((comp) => {
    const originalRate = comp.transactionValueRupees / comp.areaSqFt;
    const txDate = new Date(comp.transactionDate);
    const monthsAgo = Math.max(0, (asOf.getTime() - txDate.getTime()) / (1000 * 60 * 60 * 24 * 30.44));

    const typeScore = comp.assetCategory === subject.assetCategory ? 20 : 4;
    const distKm = comp.distanceKm ?? (comp.locality.toLowerCase() === subject.locality.toLowerCase() ? 0.5 : 3.5);
    const proximityScore = Math.max(0, 18 - distKm * 3.5);
    const recencyScore = Math.max(0, 15 - monthsAgo * 0.8);
    const areaDiffRatio = Math.abs(comp.areaSqFt - subject.areaSqFt) / Math.max(subject.areaSqFt, 1);
    const areaScore = Math.max(0, 12 - areaDiffRatio * 20);
    const configScore =
      subject.configuration && comp.configuration && subject.configuration.toLowerCase() === comp.configuration.toLowerCase()
        ? 8
        : 4;
    const ageDiff = Math.abs((comp.buildingAgeYears ?? 5) - (subject.buildingAgeYears ?? 5));
    const ageScore = Math.max(0, 7 - ageDiff * 0.6);
    const condDiff = Math.abs(
      (CONDITION_RANK[comp.condition ?? 'GOOD'] ?? 2) - (CONDITION_RANK[subject.condition ?? 'GOOD'] ?? 2)
    );
    const conditionScore = Math.max(0, 5 - condDiff * 1.5);
    const reliabilityWeight = RELIABILITY_BY_STATUS[comp.verificationStatus];
    const reliabilityScore = reliabilityWeight * 15;

    const relevanceScore = Number(
      Math.min(100, typeScore + proximityScore + recencyScore + areaScore + configScore + ageScore + conditionScore + reliabilityScore).toFixed(1)
    );

    const signedAreaDiff = (comp.areaSqFt - subject.areaSqFt) / subject.areaSqFt;
    const areaScalePct = Number(Math.max(-8, Math.min(8, signedAreaDiff * 6)).toFixed(2));

    const rawAgePct = ((comp.buildingAgeYears ?? 5) - (subject.buildingAgeYears ?? 5)) * 0.6;
    const rawCondPct =
      ((CONDITION_RANK[subject.condition ?? 'GOOD'] ?? 2) - (CONDITION_RANK[comp.condition ?? 'GOOD'] ?? 2)) * 2.5;
    const combinedAgeCond =
      Math.sign(rawAgePct) === Math.sign(rawCondPct) ? rawAgePct + rawCondPct * 0.6 : rawAgePct + rawCondPct;
    const ageConditionNetPct = Number(Math.max(-12, Math.min(12, combinedAgeCond)).toFixed(2));

    const floorDiff = (subject.floor ?? 0) - (comp.floor ?? 0);
    const floorPct = Number(Math.max(-4, Math.min(4, floorDiff * 0.25)).toFixed(2));

    const qualityDiff =
      (QUALITY_RANK[subject.constructionQuality ?? 'STANDARD'] ?? 1) -
      (QUALITY_RANK[comp.constructionQuality ?? 'STANDARD'] ?? 1);
    const qualityPct = Number((qualityDiff * 4).toFixed(2));

    const isAskingListing = comp.verificationStatus === 'ASKING_LISTING';
    let askingNegotiationAdjustmentPct = 0;
    let askingCalibrationStatus: AdjustedComparableDetail['askingCalibrationStatus'] = 'NOT_APPLICABLE';
    let includedInVerifiedCalculation = true;

    if (isAskingListing) {
      if (hasValidCal) {
        askingNegotiationAdjustmentPct = Number(askingCalibration!.calibratedNegotiationSpreadPct.toFixed(2));
        askingCalibrationStatus = 'EVIDENCE_CALIBRATED';
        includedInVerifiedCalculation = true;
      } else {
        // NO arbitrary fixed haircut! Keep strictly separated from verified registered consideration.
        askingNegotiationAdjustmentPct = 0;
        askingCalibrationStatus = 'UNCALIBRATED_INDICATIVE_ONLY';
        includedInVerifiedCalculation = verifiedMatchingCount === 0;
      }
    }

    const totalNetAdjustmentPct = Number(
      (areaScalePct + ageConditionNetPct + floorPct + qualityPct + askingNegotiationAdjustmentPct).toFixed(2)
    );
    const adjustedRate = Number((originalRate * (1 + totalNetAdjustmentPct / 100)).toFixed(2));
    const rawWeight = Math.max(0.05, (relevanceScore / 100) * reliabilityWeight);

    return {
      comp,
      rawWeight,
      detail: {
        id: comp.id,
        label: comp.label,
        evidenceSource: comp.evidenceSource,
        evidenceClassification: comp.evidenceClassification,
        verificationStatus: comp.verificationStatus,
        isAskingListing,
        askingCalibrationStatus,
        includedInVerifiedCalculation,
        originalRatePerSqFtRupees: Number(originalRate.toFixed(2)),
        adjustmentsPct: {
          areaScalePct,
          ageConditionNetPct,
          floorPct,
          qualityPct,
          askingNegotiationAdjustmentPct,
          totalNetAdjustmentPct,
        },
        adjustedRatePerSqFtRupees: adjustedRate,
        relevanceScore,
        reliabilityWeight,
        finalContributionWeight: 0,
      } as AdjustedComparableDetail,
    };
  });

  // Compute separate indicative asking benchmark whenever asking listings are present
  const listingItems = scored.filter((s) => s.detail.isAskingListing);
  const indicativeAskingBenchmarkPaise =
    listingItems.length > 0
      ? rupeesToPaise(
          (listingItems.reduce((sum, s) => sum + s.detail.adjustedRatePerSqFtRupees, 0) / listingItems.length) *
            subject.areaSqFt
        )
      : null;

  // Primary valuation pool: strictly excludes uncalibrated asking listings whenever verified transactions exist!
  const activePool = scored.filter((s) => s.detail.includedInVerifiedCalculation);
  const totalRawWeight = activePool.reduce((sum, s) => sum + s.rawWeight, 0);
  let weightedRateRupees = 0;
  for (const s of activePool) {
    const normWeight = s.rawWeight / totalRawWeight;
    s.detail.finalContributionWeight = Number(normWeight.toFixed(4));
    weightedRateRupees += s.detail.adjustedRatePerSqFtRupees * normWeight;
  }

  const rates = activePool.map((s) => s.detail.adjustedRatePerSqFtRupees);
  const meanRate = rates.reduce((a, b) => a + b, 0) / Math.max(1, rates.length);
  const variance = rates.reduce((acc, r) => acc + Math.pow(r - meanRate, 2), 0) / Math.max(1, rates.length);
  const cv = meanRate > 0 ? Math.sqrt(variance) / meanRate : 0.08;
  const halfBandPct = Math.max(0.04, Math.min(0.15, cv + (verifiedMatchingCount === 0 ? 0.05 : 0)));

  const indicatedRupees = weightedRateRupees * subject.areaSqFt;
  const indicatedValuePaise = rupeesToPaise(indicatedRupees);
  const rangeMinPaise = rupeesToPaise(indicatedRupees * (1 - halfBandPct));
  const rangeMaxPaise = rupeesToPaise(indicatedRupees * (1 + halfBandPct));
  const unitRatePaise = rupeesToPaise(weightedRateRupees);

  const avgRelevance = activePool.reduce((a, s) => a + s.detail.relevanceScore, 0) / Math.max(1, activePool.length);
  const evidenceScore = Number(
    Math.min(
      100,
      avgRelevance * (verifiedMatchingCount >= 3 ? 1.0 : verifiedMatchingCount >= 1 ? 0.85 : hasValidCal ? 0.6 : 0.45)
    ).toFixed(1)
  );

  const askingAdjustmentBasis: 'EVIDENCE_CALIBRATED' | 'UNCALIBRATED_SEPARATED_INDICATIVE' | 'NO_LISTINGS_USED' =
    listingMatchingCount === 0
      ? 'NO_LISTINGS_USED'
      : hasValidCal
        ? 'EVIDENCE_CALIBRATED'
        : 'UNCALIBRATED_SEPARATED_INDICATIVE';

  const assumptions: string[] = [
    `Strict area-definition matching enforced (${subject.areaDefinition}).`,
    'Correlated age and condition adjustments combined with a 40% dampening guard and +/-12% cap to prevent double counting.',
  ];
  const limitations: string[] = [];

  if (listingMatchingCount > 0 && hasValidCal) {
    assumptions.push(
      `Asking-listing negotiation adjustment of ${askingCalibration!.calibratedNegotiationSpreadPct}% applied from evidence-calibrated study (${askingCalibration!.calibrationSource}, n=${askingCalibration!.sampleSize}, dated ${askingCalibration!.calibrationDate}) for ${subject.assetCategory} in ${subject.locality}.`
    );
  } else if (listingMatchingCount > 0 && verifiedMatchingCount > 0) {
    assumptions.push(
      'No locality/asset-class negotiation calibration study was supplied; uncalibrated asking listings were kept strictly separate as an indicative asking benchmark and assigned 0% weight in the verified transaction calculation (no arbitrary haircut invented).'
    );
  } else if (listingMatchingCount > 0 && verifiedMatchingCount === 0) {
    limitations.push(
      'INDICATIVE ASKING BENCHMARK ONLY: Zero verified registered transactions and zero negotiation calibration evidence were available. Asking prices are reported as unadjusted indicative asking levels with reduced confidence and do NOT represent completed registered consideration.'
    );
  }

  if (verifiedMatchingCount > 0 && verifiedMatchingCount < 3) {
    limitations.push(`Only ${verifiedMatchingCount} verified registered comparable(s) matched; at least 3 verified comparables are recommended.`);
  }

  return {
    method: 'SALES_COMPARISON',
    selectionStatus,
    selectionRationale,
    indicatedValuePaise,
    rangeMinPaise,
    rangeMaxPaise,
    unitRatePaise,
    unitRateBasis: `INR per sq.ft (${subject.areaDefinition})`,
    evidenceScore,
    assumptions,
    limitations,
    calculationTrace: {
      totalComparablesEvaluated: scored.length,
      verifiedTransactionCount: verifiedMatchingCount,
      supplementaryListingCount: listingMatchingCount,
      askingAdjustmentBasis,
      appliedCalibration: hasValidCal ? askingCalibration : null,
      indicativeAskingBenchmarkRupees:
        indicativeAskingBenchmarkPaise !== null ? Number(indicativeAskingBenchmarkPaise) / 100 : null,
      weightedAdjustedRatePerSqFtRupees: Number(weightedRateRupees.toFixed(2)),
      coefficientOfVariationPct: Number((cv * 100).toFixed(2)),
      appliedHalfBandPct: Number((halfBandPct * 100).toFixed(2)),
    },
    adjustedComparables: scored.map((s) => s.detail).sort((a, b) => b.relevanceScore - a.relevanceScore),
    indicativeAskingBenchmarkPaise,
    askingAdjustmentBasis,
  };
}
