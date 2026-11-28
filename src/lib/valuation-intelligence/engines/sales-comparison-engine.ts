/**
 * PROVENTA — ENGINE 1: SALES COMPARISON APPROACH (Part C)
 *
 * - 8-factor comparable ranking (type, proximity, recency, area, config, age, condition, reliability).
 * - Transparent per-comparable adjustment ledger with anti-double-counting guards.
 * - NEVER equates public market asking listings to completed registered transactions.
 */

import {
  rupeesToPaise,
  type AreaDefinition,
  type AssetCategory,
  type EvidenceClassification,
  type MethodResultSummary,
  type MethodSelectionStatus,
} from '../types';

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
  configuration?: string | null; // e.g. '3 BHK', 'Grade-A Office', 'PEB Warehouse'
  floor?: number | null;
  buildingAgeYears?: number | null;
  constructionQuality?: 'ECONOMY' | 'STANDARD' | 'PREMIUM' | null;
  parkingSpaces?: number | null;
  amenitiesScore?: number | null; // 0..10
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
  originalRatePerSqFtRupees: number;
  adjustmentsPct: {
    areaScalePct: number;
    ageConditionNetPct: number; // Combined with anti-double-counting cap
    floorPct: number;
    qualityPct: number;
    askingNegotiationHaircutPct: number;
    totalNetAdjustmentPct: number;
  };
  adjustedRatePerSqFtRupees: number;
  relevanceScore: number; // 0..100
  reliabilityWeight: number; // 0..1
  finalContributionWeight: number; // normalized 0..1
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
  ASKING_LISTING: 0.4, // Explicitly discounted supplementary indicator
};

export function runSalesComparisonEngine(params: {
  subject: SalesComparisonSubject;
  comparables: ComparablePropertyRecord[];
  selectionStatus: MethodSelectionStatus;
  selectionRationale: string;
}): MethodResultSummary & { adjustedComparables: AdjustedComparableDetail[] } {
  const { subject, comparables, selectionStatus, selectionRationale } = params;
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
    };
  }

  // Filter strictly matching area definitions (never silently mix carpet & super built-up)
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
      limitations: [
        `Available comparables used incompatible area definitions (subject requires ${subject.areaDefinition}).`,
      ],
      calculationTrace: { rejectedForAreaMismatch: comparables.length },
      adjustedComparables: [],
    };
  }

  const scored = matchingAreaComps.map((comp) => {
    const originalRate = comp.transactionValueRupees / comp.areaSqFt;
    const txDate = new Date(comp.transactionDate);
    const monthsAgo = Math.max(0, (asOf.getTime() - txDate.getTime()) / (1000 * 60 * 60 * 24 * 30.44));

    // 8-Factor Comparable Selection Score (0..100)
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

    // Transparent Adjustment Factors with Anti-Double-Counting Guards
    // 1. Area scale adjustment (larger units trade at slight per-sqft discount)
    const signedAreaDiff = (comp.areaSqFt - subject.areaSqFt) / subject.areaSqFt;
    const areaScalePct = Number(Math.max(-8, Math.min(8, signedAreaDiff * 6)).toFixed(2));

    // 2. Age & Condition correlated guard: cap combined age + condition adjustment at +/- 12%
    const rawAgePct = ((comp.buildingAgeYears ?? 5) - (subject.buildingAgeYears ?? 5)) * 0.6;
    const rawCondPct =
      ((CONDITION_RANK[subject.condition ?? 'GOOD'] ?? 2) - (CONDITION_RANK[comp.condition ?? 'GOOD'] ?? 2)) * 2.5;
    // If both move in same direction, dampen secondary by 40% to prevent double counting
    const combinedAgeCond =
      Math.sign(rawAgePct) === Math.sign(rawCondPct)
        ? rawAgePct + rawCondPct * 0.6
        : rawAgePct + rawCondPct;
    const ageConditionNetPct = Number(Math.max(-12, Math.min(12, combinedAgeCond)).toFixed(2));

    // 3. Floor adjustment (0.25% per floor difference, capped +/- 4%)
    const floorDiff = (subject.floor ?? 0) - (comp.floor ?? 0);
    const floorPct = Number(Math.max(-4, Math.min(4, floorDiff * 0.25)).toFixed(2));

    // 4. Construction quality adjustment
    const qualityDiff =
      (QUALITY_RANK[subject.constructionQuality ?? 'STANDARD'] ?? 1) -
      (QUALITY_RANK[comp.constructionQuality ?? 'STANDARD'] ?? 1);
    const qualityPct = Number((qualityDiff * 4).toFixed(2));

    // 5. Asking listing haircut: advertised asking prices carry explicit negotiation discount (-7%)
    const isAskingListing = comp.verificationStatus === 'ASKING_LISTING';
    const askingNegotiationHaircutPct = isAskingListing ? -7.0 : 0;

    const totalNetAdjustmentPct = Number(
      (areaScalePct + ageConditionNetPct + floorPct + qualityPct + askingNegotiationHaircutPct).toFixed(2)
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
        originalRatePerSqFtRupees: Number(originalRate.toFixed(2)),
        adjustmentsPct: {
          areaScalePct,
          ageConditionNetPct,
          floorPct,
          qualityPct,
          askingNegotiationHaircutPct,
          totalNetAdjustmentPct,
        },
        adjustedRatePerSqFtRupees: adjustedRate,
        relevanceScore,
        reliabilityWeight,
        finalContributionWeight: 0,
      } as AdjustedComparableDetail,
    };
  });

  const totalRawWeight = scored.reduce((sum, s) => sum + s.rawWeight, 0);
  let weightedRateRupees = 0;
  for (const s of scored) {
    const normWeight = s.rawWeight / totalRawWeight;
    s.detail.finalContributionWeight = Number(normWeight.toFixed(4));
    weightedRateRupees += s.detail.adjustedRatePerSqFtRupees * normWeight;
  }

  const verifiedCount = scored.filter((s) => !s.detail.isAskingListing).length;
  const listingCount = scored.length - verifiedCount;

  // Dispersion for value range
  const rates = scored.map((s) => s.detail.adjustedRatePerSqFtRupees);
  const meanRate = rates.reduce((a, b) => a + b, 0) / rates.length;
  const variance = rates.reduce((acc, r) => acc + Math.pow(r - meanRate, 2), 0) / rates.length;
  const cv = meanRate > 0 ? Math.sqrt(variance) / meanRate : 0.08;
  const halfBandPct = Math.max(0.04, Math.min(0.15, cv + (verifiedCount === 0 ? 0.04 : 0)));

  const indicatedRupees = weightedRateRupees * subject.areaSqFt;
  const indicatedValuePaise = rupeesToPaise(indicatedRupees);
  const rangeMinPaise = rupeesToPaise(indicatedRupees * (1 - halfBandPct));
  const rangeMaxPaise = rupeesToPaise(indicatedRupees * (1 + halfBandPct));
  const unitRatePaise = rupeesToPaise(weightedRateRupees);

  const avgRelevance = scored.reduce((a, s) => a + s.detail.relevanceScore, 0) / scored.length;
  const evidenceScore = Number(
    Math.min(100, avgRelevance * (verifiedCount >= 3 ? 1.0 : verifiedCount >= 1 ? 0.85 : 0.55)).toFixed(1)
  );

  const limitations: string[] = [];
  if (verifiedCount === 0) {
    limitations.push(
      'No verified registered sale transactions were available; indication relies exclusively on supplementary asking listings (discounted by 7% negotiation haircut) and carries reduced confidence.'
    );
  }
  if (scored.length < 3) {
    limitations.push(`Only ${scored.length} comparable(s) matched; at least 3 verified comparables are recommended.`);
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
    assumptions: [
      `Strict area-definition matching enforced (${subject.areaDefinition}).`,
      'Correlated age and condition adjustments combined with a 40% dampening guard and +/-12% cap to prevent double counting.',
      'Advertised asking listings receive an explicit -7% negotiation haircut and 0.40 reliability weight vs 1.00 for verified registered deeds.',
    ],
    limitations,
    calculationTrace: {
      totalComparablesEvaluated: scored.length,
      verifiedTransactionCount: verifiedCount,
      supplementaryListingCount: listingCount,
      weightedAdjustedRatePerSqFtRupees: Number(weightedRateRupees.toFixed(2)),
      coefficientOfVariationPct: Number((cv * 100).toFixed(2)),
      appliedHalfBandPct: Number((halfBandPct * 100).toFixed(2)),
    },
    adjustedComparables: scored.map((s) => s.detail).sort((a, b) => b.relevanceScore - a.relevanceScore),
  };
}
