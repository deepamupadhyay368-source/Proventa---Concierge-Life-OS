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
import { classifyValuationSector } from '../sector-valuation-profiles';

export interface AskingPriceCalibration {
  assetCategory: AssetCategory;
  locality: string;
  calibrationDate: string; // ISO date of negotiation study
  sampleSize: number;      // Minimum 3 paired asking-vs-closing observations required
  /** Observed median negotiation spread in percent (negative number, e.g. -4.5 means closing traded 4.5% below asking) */
  calibratedNegotiationSpreadPct: number;
  calibrationSource: string;
}

export const MIN_VERIFIED_COMPARABLES = 3;
export const MAX_TOTAL_NET_PHYSICAL_ADJUSTMENT_PCT = 25;

export interface ComparablePropertyRecord {
  id: string;
  label: string;
  deedId?: string | null;
  assetCategory: AssetCategory;
  locality: string;
  localityEntityKind?: 'LOCALITY' | 'INDUSTRIAL_BELT' | 'CITY_MACRO' | 'CORRIDOR' | null;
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
  frontageFt?: number | null;
  roadWidthMeters?: number | null;
  clearHeightFt?: number | null;
  condition?: 'EXCELLENT' | 'GOOD' | 'AVERAGE' | 'NEEDS_RENOVATION' | null;
  evidenceSource: string;
  evidenceClassification: EvidenceClassification;
  verificationStatus: 'VERIFIED_REGISTERED' | 'VERIFIED_PROFESSIONAL' | 'USER_DOCUMENT' | 'ASKING_LISTING';
  identityResolutionStatus?: 'RESOLVED' | 'NEEDS_HUMAN_REVIEW' | 'UNRESOLVED' | null;
  duplicateOfId?: string | null;
  amendedFromId?: string | null;
  supersededById?: string | null;
  isLatestVersion?: boolean | null;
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
  frontageFt?: number | null;
  roadWidthMeters?: number | null;
  clearHeightFt?: number | null;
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
  exclusionReason?: string | null;
  originalRatePerSqFtRupees: number;
  adjustmentsPct: {
    areaScalePct: number;
    ageConditionNetPct: number;
    floorPct: number;
    qualityPct: number;
    sectorAttributePct?: number;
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
      calculationTrace: {
        comparableCount: 0,
        verifiedTransactionCount: 0,
        excludedVerifiedCount: 0,
        supplementaryListingCount: 0,
        minimumVerifiedRequired: MIN_VERIFIED_COMPARABLES,
      },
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
  const seenVerifiedIds = new Set<string>();
  const seenDeedIds = new Set<string>();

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
    const ageDiff =
      subject.buildingAgeYears != null && comp.buildingAgeYears != null
        ? Math.abs(comp.buildingAgeYears - subject.buildingAgeYears)
        : 0;
    const ageScore =
      subject.buildingAgeYears != null && comp.buildingAgeYears != null
        ? Math.max(0, 7 - ageDiff * 0.6)
        : 3.5;
    const condDiff =
      subject.condition != null && comp.condition != null
        ? Math.abs((CONDITION_RANK[comp.condition] ?? 2) - (CONDITION_RANK[subject.condition] ?? 2))
        : 0;
    const conditionScore =
      subject.condition != null && comp.condition != null
        ? Math.max(0, 5 - condDiff * 1.5)
        : 2.5;
    const reliabilityWeight = RELIABILITY_BY_STATUS[comp.verificationStatus];
    const reliabilityScore = reliabilityWeight * 15;

    const relevanceScore = Number(
      Math.min(100, typeScore + proximityScore + recencyScore + areaScore + configScore + ageScore + conditionScore + reliabilityScore).toFixed(1)
    );

    const signedAreaDiff = (comp.areaSqFt - subject.areaSqFt) / subject.areaSqFt;
    const areaScalePct = Number(Math.max(-8, Math.min(8, signedAreaDiff * 6)).toFixed(2));

    // Only adjust age/condition/quality/floor when BOTH subject and comparable supply valid attributes (no silent defaults)
    const rawAgePct =
      subject.buildingAgeYears != null &&
      comp.buildingAgeYears != null &&
      Number.isFinite(subject.buildingAgeYears) &&
      Number.isFinite(comp.buildingAgeYears) &&
      subject.buildingAgeYears >= 0 &&
      comp.buildingAgeYears >= 0
        ? (comp.buildingAgeYears - subject.buildingAgeYears) * 0.6
        : 0;
    const rawCondPct =
      subject.condition != null &&
      comp.condition != null &&
      subject.condition in CONDITION_RANK &&
      comp.condition in CONDITION_RANK
        ? (CONDITION_RANK[subject.condition] - CONDITION_RANK[comp.condition]) * 2.5
        : 0;
    const combinedAgeCond =
      rawAgePct !== 0 && rawCondPct !== 0 && Math.sign(rawAgePct) === Math.sign(rawCondPct)
        ? rawAgePct + rawCondPct * 0.6
        : rawAgePct + rawCondPct;
    const ageConditionNetPct = Number(Math.max(-12, Math.min(12, combinedAgeCond)).toFixed(2));

    const sector = classifyValuationSector(subject.assetCategory);
    let floorPct = 0;
    if (
      subject.floor != null &&
      comp.floor != null &&
      Number.isFinite(subject.floor) &&
      Number.isFinite(comp.floor)
    ) {
      if (subject.assetCategory === 'RETAIL') {
        // Retail ground-floor usability premium vs upper floors
        const subjGround = subject.floor === 0 ? 1 : 0;
        const compGround = comp.floor === 0 ? 1 : 0;
        floorPct = Number(Math.max(-6, Math.min(6, (subjGround - compGround) * 6)).toFixed(2));
      } else if (sector === 'RESIDENTIAL' || subject.assetCategory === 'COMMERCIAL_OFFICE') {
        const floorDiff = subject.floor - comp.floor;
        floorPct = Number(Math.max(-4, Math.min(4, floorDiff * 0.25)).toFixed(2));
      }
      // INDUSTRIAL & LAND: floorPct remains 0 (not applicable)
    }

    const qualityDiff =
      subject.constructionQuality != null &&
      comp.constructionQuality != null &&
      subject.constructionQuality in QUALITY_RANK &&
      comp.constructionQuality in QUALITY_RANK
        ? QUALITY_RANK[subject.constructionQuality] - QUALITY_RANK[comp.constructionQuality]
        : 0;
    const qualityPct = Number((qualityDiff * 4).toFixed(2));

    // Sector-specific physical attribute adjustments (applied ONLY when both sides provide valid positive finite evidence)
    const isPos = (v: number | null | undefined): v is number =>
      typeof v === 'number' && Number.isFinite(v) && v > 0;
    let sectorAttrRaw = 0;
    if ((sector === 'COMMERCIAL' || sector === 'INDUSTRIAL') && isPos(subject.frontageFt) && isPos(comp.frontageFt)) {
      const frontageRatio = (subject.frontageFt - comp.frontageFt) / comp.frontageFt;
      sectorAttrRaw += Math.max(-5, Math.min(5, frontageRatio * 4));
    }
    if ((sector === 'INDUSTRIAL' || sector === 'LAND_OR_SPECIALISED') && isPos(subject.roadWidthMeters) && isPos(comp.roadWidthMeters)) {
      const roadDiff = subject.roadWidthMeters - comp.roadWidthMeters;
      sectorAttrRaw += Math.max(-4, Math.min(4, roadDiff * 0.25));
    }
    if (subject.assetCategory === 'WAREHOUSE_LOGISTICS' && isPos(subject.clearHeightFt) && isPos(comp.clearHeightFt)) {
      const heightDiff = subject.clearHeightFt - comp.clearHeightFt;
      sectorAttrRaw += Math.max(-5, Math.min(5, heightDiff * 0.5));
    }
    const sectorAttributePct = Number(Math.max(-8, Math.min(8, sectorAttrRaw)).toFixed(2));

    const isAskingListing =
      comp.verificationStatus === 'ASKING_LISTING' ||
      comp.evidenceClassification === 'PUBLIC_MARKET_LISTING';
    let askingNegotiationAdjustmentPct = 0;
    let askingCalibrationStatus: AdjustedComparableDetail['askingCalibrationStatus'] = 'NOT_APPLICABLE';
    let includedInVerifiedCalculation = false;
    let exclusionReason: string | null = null;

    if (isAskingListing) {
      // CORE INTEGRITY RULE: Asking prices NEVER enter the verified registered-deed calculation.
      // Even with a calibrated negotiation study, listings remain strictly separate asking-market context.
      includedInVerifiedCalculation = false;
      if (hasValidCal) {
        askingNegotiationAdjustmentPct = Number(askingCalibration!.calibratedNegotiationSpreadPct.toFixed(2));
        askingCalibrationStatus = 'EVIDENCE_CALIBRATED';
        exclusionReason = 'Asking listing kept strictly separate from verified registered-deed calculation (calibration applied to separate indicative benchmark only).';
      } else {
        askingNegotiationAdjustmentPct = 0;
        askingCalibrationStatus = 'UNCALIBRATED_INDICATIVE_ONLY';
        exclusionReason = 'Asking listing kept strictly separate from verified registered-deed calculation (0% weight; no arbitrary haircut applied).';
      }
    } else {
      const normId = comp.id.trim().toUpperCase();
      const normDeedId = comp.deedId ? comp.deedId.trim().toUpperCase() : null;
      if (comp.localityEntityKind === 'CITY_MACRO') {
        exclusionReason = 'CITY_MACRO entity excluded from neighborhood verified comparable pool.';
      } else if (comp.duplicateOfId) {
        exclusionReason = `Duplicate record (duplicateOfId=${comp.duplicateOfId}) excluded.`;
      } else if (comp.supersededById) {
        exclusionReason = `Superseded record (supersededById=${comp.supersededById}) excluded.`;
      } else if (comp.isLatestVersion === false) {
        exclusionReason = 'Superseded revision (isLatestVersion=false) excluded.';
      } else if (
        comp.identityResolutionStatus === 'NEEDS_HUMAN_REVIEW' ||
        comp.identityResolutionStatus === 'UNRESOLVED'
      ) {
        exclusionReason = `Unresolved deed identity (${comp.identityResolutionStatus}) excluded.`;
      } else if (
        comp.verificationStatus === 'VERIFIED_REGISTERED' &&
        (!comp.deedId || !comp.deedId.trim())
      ) {
        exclusionReason = 'Missing required deed identifier (deedId) for verified registered transaction; excluded fail-closed.';
      } else if (seenVerifiedIds.has(normId) || (normDeedId && seenDeedIds.has(normDeedId))) {
        exclusionReason = `Duplicate comparable identifier (${normDeedId ?? comp.id}) excluded.`;
      } else {
        seenVerifiedIds.add(normId);
        if (normDeedId) seenDeedIds.add(normDeedId);
        includedInVerifiedCalculation = true;
      }
    }

    const rawPhysicalSumPct = areaScalePct + ageConditionNetPct + floorPct + qualityPct + sectorAttributePct;
    const physicalCapApplied = Math.abs(rawPhysicalSumPct) > MAX_TOTAL_NET_PHYSICAL_ADJUSTMENT_PCT;
    const cappedPhysicalSumPct = Number(
      Math.max(-MAX_TOTAL_NET_PHYSICAL_ADJUSTMENT_PCT, Math.min(MAX_TOTAL_NET_PHYSICAL_ADJUSTMENT_PCT, rawPhysicalSumPct)).toFixed(2)
    );
    const totalNetAdjustmentPct = Number((cappedPhysicalSumPct + askingNegotiationAdjustmentPct).toFixed(2));
    const adjustedRate = Number((originalRate * (1 + totalNetAdjustmentPct / 100)).toFixed(2));
    const rawWeight = Math.max(0.05, (relevanceScore / 100) * reliabilityWeight);

    return {
      comp,
      rawWeight,
      physicalCapApplied,
      rawPhysicalSumPct: Number(rawPhysicalSumPct.toFixed(2)),
      detail: {
        id: comp.id,
        label: comp.label,
        evidenceSource: comp.evidenceSource,
        evidenceClassification: comp.evidenceClassification,
        verificationStatus: comp.verificationStatus,
        isAskingListing,
        askingCalibrationStatus,
        includedInVerifiedCalculation,
        exclusionReason,
        originalRatePerSqFtRupees: Number(originalRate.toFixed(2)),
        adjustmentsPct: {
          areaScalePct,
          ageConditionNetPct,
          floorPct,
          qualityPct,
          sectorAttributePct,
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
  const listingMatchingCount = listingItems.length;
  const indicativeAskingBenchmarkPaise =
    listingItems.length > 0
      ? rupeesToPaise(
          (listingItems.reduce((sum, s) => sum + s.detail.adjustedRatePerSqFtRupees, 0) / listingItems.length) *
            subject.areaSqFt
        )
      : null;

  // Verified registered-deed pool ONLY (asking listings & excluded records NEVER enter!)
  const activePool = scored.filter((s) => s.detail.includedInVerifiedCalculation);
  const eligibleVerifiedCount = activePool.length;
  const excludedVerifiedCount = scored.filter((s) => !s.detail.isAskingListing && !s.detail.includedInVerifiedCalculation).length;

  const askingAdjustmentBasis: 'EVIDENCE_CALIBRATED' | 'UNCALIBRATED_SEPARATED_INDICATIVE' | 'NO_LISTINGS_USED' =
    listingMatchingCount === 0
      ? 'NO_LISTINGS_USED'
      : hasValidCal
        ? 'EVIDENCE_CALIBRATED'
        : 'UNCALIBRATED_SEPARATED_INDICATIVE';

  const assumptions: string[] = [
    `Strict area-definition matching enforced (${subject.areaDefinition}).`,
    'Correlated age and condition adjustments combined with a 40% dampening guard and +/-12% cap to prevent double counting.',
    'Physical and sector-attribute adjustment factors (area scale, age, condition, floor/ground-level, quality, frontage, road width, clear height) are heuristic rule-based assumptions — NOT yet empirically calibrated against verified Gujarat deed samples.',
    'Asking listings are strictly separated as indicative asking-market context (0% weight in verified registered-deed calculations).',
  ];
  const limitations: string[] = [
    ...scored
      .filter((s) => !s.detail.isAskingListing && s.detail.exclusionReason)
      .map((s) => `Excluded ${s.detail.label}: ${s.detail.exclusionReason}`),
    ...scored
      .filter((s) => s.detail.includedInVerifiedCalculation && s.physicalCapApplied)
      .map(
        (s) =>
          `Adjustment cap applied on ${s.detail.label}: raw physical adjustment (${s.rawPhysicalSumPct}%) capped at ±${MAX_TOTAL_NET_PHYSICAL_ADJUSTMENT_PCT}% — review comparability manually.`
      ),
  ];

  if (listingMatchingCount > 0 && hasValidCal) {
    assumptions.push(
      `Asking-listing negotiation spread (${askingCalibration!.calibratedNegotiationSpreadPct}%) from evidence-calibrated study (${askingCalibration!.calibrationSource}, n=${askingCalibration!.sampleSize}, dated ${askingCalibration!.calibrationDate}) was applied ONLY to the separate indicative asking benchmark, never to the verified registered-deed pool.`
    );
  } else if (listingMatchingCount > 0) {
    assumptions.push(
      'Asking listings were kept strictly separate as an unadjusted indicative asking benchmark with 0% weight in the verified transaction calculation (no arbitrary haircut invented).'
    );
  }

  // Enforce unified Stage A minimum threshold: 3 eligible verified registered transactions
  if (eligibleVerifiedCount < MIN_VERIFIED_COMPARABLES) {
    limitations.push(
      `INSUFFICIENT_EVIDENCE: Only ${eligibleVerifiedCount} eligible verified registered transaction(s) found (minimum ${MIN_VERIFIED_COMPARABLES} required). Asking listings (${listingMatchingCount}) never substitute for registered transaction evidence.`
    );
    return {
      method: 'SALES_COMPARISON',
      selectionStatus: 'INSUFFICIENT_EVIDENCE',
      selectionRationale:
        eligibleVerifiedCount === 0
          ? `Zero eligible verified registered transactions available (minimum ${MIN_VERIFIED_COMPARABLES} required). Asking listings, if any, are reported solely as separate indicative asking-market context.`
          : `Only ${eligibleVerifiedCount} eligible verified registered transaction(s) available (minimum ${MIN_VERIFIED_COMPARABLES} required); Sales Comparison abstained.`,
      indicatedValuePaise: null,
      rangeMinPaise: null,
      rangeMaxPaise: null,
      unitRatePaise: null,
      unitRateBasis: `INR per sq.ft (${subject.areaDefinition})`,
      evidenceScore: 0,
      assumptions,
      limitations,
      calculationTrace: {
        totalComparablesEvaluated: scored.length,
        verifiedTransactionCount: eligibleVerifiedCount,
        excludedVerifiedCount,
        supplementaryListingCount: listingMatchingCount,
        minimumVerifiedRequired: MIN_VERIFIED_COMPARABLES,
        askingAdjustmentBasis,
        appliedCalibration: hasValidCal ? askingCalibration : null,
        indicativeAskingBenchmarkRupees:
          indicativeAskingBenchmarkPaise !== null ? Number(indicativeAskingBenchmarkPaise) / 100 : null,
      },
      adjustedComparables: scored.map((s) => s.detail).sort((a, b) => b.relevanceScore - a.relevanceScore),
      indicativeAskingBenchmarkPaise,
      askingAdjustmentBasis,
    };
  }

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
  const halfBandPct = Math.max(0.04, Math.min(0.15, cv));

  const indicatedRupees = weightedRateRupees * subject.areaSqFt;
  const indicatedValuePaise = rupeesToPaise(indicatedRupees);
  const rangeMinPaise = rupeesToPaise(indicatedRupees * (1 - halfBandPct));
  const rangeMaxPaise = rupeesToPaise(indicatedRupees * (1 + halfBandPct));
  const unitRatePaise = rupeesToPaise(weightedRateRupees);

  const avgRelevance = activePool.reduce((a, s) => a + s.detail.relevanceScore, 0) / Math.max(1, activePool.length);
  // Minimum 3 deeds scales at 0.90; >= 4 eligible verified deeds unlocks full 1.00 evidence multiplier
  const evidenceScore = Number(
    Math.min(100, avgRelevance * (eligibleVerifiedCount >= 4 ? 1.0 : 0.9)).toFixed(1)
  );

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
      verifiedTransactionCount: eligibleVerifiedCount,
      excludedVerifiedCount,
      supplementaryListingCount: listingMatchingCount,
      minimumVerifiedRequired: MIN_VERIFIED_COMPARABLES,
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
