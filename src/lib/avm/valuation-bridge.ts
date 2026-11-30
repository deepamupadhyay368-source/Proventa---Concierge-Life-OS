/**
 * PROVENTA — AVM-to-Valuation-Engine Integration Bridge (Section 5)
 *
 * Guarantees:
 * - AVM is strictly a supporting signal (capped <= 25% weight) and NEVER replaces the 5 valuation methods.
 * - SHADOW or ABSTAINED AVM models always receive 0% reconciliation weight.
 * - Deduplicates AVM comparables against Engine 1 comparables to prevent double counting.
 */

import type { AvmPredictionResult } from './hedonic-ridge-model';

export interface AvmValuationBridgeOutput {
  appliedReconciliationWeightPct: number; // Strictly 0..25
  mode: 'ACTIVE_SUPPORTING' | 'SHADOW_ZERO_WEIGHT' | 'ABSTAINED';
  deduplicatedComparableIds: string[];
  indicatedValueRupees: number | null;
  uncertaintyRange80: { min: number; max: number } | null;
  topPriceDrivers: Array<{ feature: string; effectPct: number }>;
  governanceNote: string;
}

export function bridgeAvmToValuationEngine(params: {
  modelStatus: 'ACTIVE' | 'SHADOW' | 'ROLLED_BACK' | 'ABSTAIN_ONLY';
  prediction: AvmPredictionResult;
  requestedWeightPct?: number;
  engine1ComparableIds?: string[];
}): AvmValuationBridgeOutput {
  const existingIds = new Set(params.engine1ComparableIds ?? []);
  const dedupedComps = params.prediction.nearestComparableIds.filter((id) => !existingIds.has(id));

  if (params.prediction.status === 'ABSTAINED' || params.prediction.predictedTotalRupees === null) {
    return {
      appliedReconciliationWeightPct: 0,
      mode: 'ABSTAINED',
      deduplicatedComparableIds: [],
      indicatedValueRupees: null,
      uncertaintyRange80: null,
      topPriceDrivers: [],
      governanceNote: params.prediction.abstentionReason || 'AVM abstained; deterministic 5-method valuation applies.',
    };
  }

  if (params.modelStatus !== 'ACTIVE') {
    return {
      appliedReconciliationWeightPct: 0,
      mode: 'SHADOW_ZERO_WEIGHT',
      deduplicatedComparableIds: dedupedComps,
      indicatedValueRupees: params.prediction.predictedTotalRupees,
      uncertaintyRange80:
        params.prediction.interval80MinRupees !== null && params.prediction.interval80MaxRupees !== null
          ? { min: params.prediction.interval80MinRupees, max: params.prediction.interval80MaxRupees }
          : null,
      topPriceDrivers: params.prediction.featureContributions.slice(0, 5),
      governanceNote: `AVM is in ${params.modelStatus} mode (0% reconciliation weight) pending empirical readiness promotion.`,
    };
  }

  // Strictly enforce <= 25% supporting weight cap
  const cappedWeight = Math.max(0, Math.min(25, params.requestedWeightPct ?? 20));
  return {
    appliedReconciliationWeightPct: cappedWeight,
    mode: 'ACTIVE_SUPPORTING',
    deduplicatedComparableIds: dedupedComps,
    indicatedValueRupees: params.prediction.predictedTotalRupees,
    uncertaintyRange80:
      params.prediction.interval80MinRupees !== null && params.prediction.interval80MaxRupees !== null
        ? { min: params.prediction.interval80MinRupees, max: params.prediction.interval80MaxRupees }
        : null,
    topPriceDrivers: params.prediction.featureContributions.slice(0, 5),
    governanceNote: `Active supporting AVM signal capped at ${cappedWeight}% weight; 12-Factor adjustments not stacked on AVM output.`,
  };
}
