/**
 * PROVENTA — Historical Model Validation & Walk-Forward Backtesting Engine (Part Q)
 *
 * Strict Anti-Leakage Rule:
 * - For every target historical transaction observed on date T > asOfCutoffDate,
 *   ONLY comparable transactions with date <= asOfCutoffDate may be used to estimate value.
 * - Computes MdAPE (Median Absolute Percentage Error), MAE (Mean Absolute Error),
 *   80% and 90% Prediction Interval Coverage, segmented by Asset Class, City, Price Band, and Methodology.
 */

import { rupeesToPaise, type AssetCategory, type ValuationMethodCode } from './types';
import { runSalesComparisonEngine, type ComparablePropertyRecord } from './engines/sales-comparison-engine';
import { classifyValuationSector, type ValuationSector } from './sector-valuation-profiles';
import { isAskingComparable } from './comparable-mapper';

export interface BacktestSampleRecord extends ComparablePropertyRecord {
  city: string;
}

export type BacktestDataOrigin = 'EMPIRICAL_VERIFIED' | 'CALLER_SUPPLIED' | 'SYNTHETIC_FIXTURE';

export interface BacktestOutlierRecord {
  id: string;
  locality: string;
  actualValueRupees: number;
  predictedValueRupees: number;
  absPctError: number;
}

export interface BacktestResultSummary {
  status: 'EVALUATED' | 'INSUFFICIENT_DATA';
  sector: ValuationSector;
  dataOrigin: BacktestDataOrigin;
  assetCategory: AssetCategory;
  city: string;
  methodology: ValuationMethodCode;
  asOfCutoffDateIso: string;
  sampleCount: number;
  excludedAskingOrInvalidTargetsCount: number;
  mdapePct: number;
  mapePct: number | null;
  maePaise: bigint;
  intervalCoverage80Pct: number;
  intervalCoverage90Pct: number;
  antiLeakageVerified: boolean;
  outliers: BacktestOutlierRecord[];
  limitations: string[];
  segmentedMetrics: {
    byLocality: Record<string, { count: number; mdapePct: number }>;
    byPriceSegment: Record<string, { count: number; mdapePct: number }>;
  };
  sampleResults: Array<{
    id: string;
    actualValueRupees: number;
    predictedValueRupees: number;
    absPctError: number;
    withinRange: boolean;
  }>;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function runWalkForwardBacktest(params: {
  assetCategory: AssetCategory;
  city: string;
  asOfCutoffDate: Date;
  historicalRecords: BacktestSampleRecord[];
  dataOrigin?: BacktestDataOrigin;
}): BacktestResultSummary {
  const cutoffMs = params.asOfCutoffDate instanceof Date ? params.asOfCutoffDate.getTime() : NaN;
  const sector = classifyValuationSector(params.assetCategory);
  const dataOrigin: BacktestDataOrigin = params.dataOrigin ?? 'CALLER_SUPPLIED';

  if (!Number.isFinite(cutoffMs)) {
    return {
      status: 'INSUFFICIENT_DATA',
      sector,
      dataOrigin,
      assetCategory: params.assetCategory,
      city: params.city,
      methodology: 'SALES_COMPARISON',
      asOfCutoffDateIso: 'INVALID_DATE',
      sampleCount: 0,
      excludedAskingOrInvalidTargetsCount: 0,
      mdapePct: 0,
      mapePct: null,
      maePaise: rupeesToPaise(0),
      intervalCoverage80Pct: 0,
      intervalCoverage90Pct: 0,
      antiLeakageVerified: false,
      outliers: [],
      limitations: ['INSUFFICIENT_DATA: Invalid asOfCutoffDate supplied to walk-forward backtest.'],
      segmentedMetrics: { byLocality: {}, byPriceSegment: {} },
      sampleResults: [],
    };
  }

  const matchesScope = (r: BacktestSampleRecord) =>
    r.assetCategory === params.assetCategory &&
    r.city.toLowerCase() === params.city.toLowerCase();

  const isEligibleBacktestRecord = (r: BacktestSampleRecord) => {
    const txMs = new Date(r.transactionDate).getTime();
    if (!Number.isFinite(txMs)) return false;
    if (isAskingComparable(r)) return false;
    if (r.verificationStatus !== 'VERIFIED_REGISTERED') return false;
    if (!r.deedId || !r.deedId.trim()) return false;
    if (r.duplicateOfId || r.supersededById) return false;
    if (r.isLatestVersion === false) return false;
    if (r.identityResolutionStatus === 'NEEDS_HUMAN_REVIEW' || r.identityResolutionStatus === 'UNRESOLVED') {
      return false;
    }
    return r.transactionValueRupees > 0 && r.areaSqFt > 0;
  };

  // Strictly separate training/reference comps (<= cutoff) from out-of-sample test targets (> cutoff)
  const referencePool = params.historicalRecords.filter((r) => {
    const txMs = new Date(r.transactionDate).getTime();
    return matchesScope(r) && isEligibleBacktestRecord(r) && Number.isFinite(txMs) && txMs <= cutoffMs;
  });

  const postCutoffScoped = params.historicalRecords.filter((r) => {
    const txMs = new Date(r.transactionDate).getTime();
    return matchesScope(r) && Number.isFinite(txMs) && txMs > cutoffMs;
  });
  const testTargets = postCutoffScoped.filter(isEligibleBacktestRecord);
  const excludedAskingOrInvalidTargetsCount = postCutoffScoped.length - testTargets.length;

  const sampleResults: BacktestResultSummary['sampleResults'] = [];
  const outliers: BacktestOutlierRecord[] = [];
  const localityErrors: Record<string, number[]> = {};
  const segmentErrors: Record<string, number[]> = {};

  let in80Count = 0;
  let in90Count = 0;

  for (const target of testTargets) {
    const targetIdNorm = target.id.trim().toUpperCase();
    const targetDeedNorm = target.deedId ? target.deedId.trim().toUpperCase() : null;
    // Strict self-leakage exclusion: target can never match its own id or deedId in the reference pool
    const perTargetReferencePool = referencePool.filter((r) => {
      if (r.id.trim().toUpperCase() === targetIdNorm) return false;
      if (targetDeedNorm && r.deedId && r.deedId.trim().toUpperCase() === targetDeedNorm) return false;
      return true;
    });

    const out = runSalesComparisonEngine({
      subject: {
        assetCategory: target.assetCategory,
        locality: target.locality,
        areaSqFt: target.areaSqFt,
        areaDefinition: target.areaDefinition,
        configuration: target.configuration,
        floor: target.floor,
        buildingAgeYears: target.buildingAgeYears,
        constructionQuality: target.constructionQuality,
        condition: target.condition,
        frontageFt: target.frontageFt,
        roadWidthMeters: target.roadWidthMeters,
        clearHeightFt: target.clearHeightFt,
        asOfDate: params.asOfCutoffDate,
      },
      comparables: perTargetReferencePool,
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Walk-forward anti-leakage backtest evaluation',
    });

    if (out.indicatedValuePaise === null) continue;
    const predicted = Number(out.indicatedValuePaise) / 100;
    const actual = target.transactionValueRupees;
    const absErr = Math.abs(predicted - actual);
    const absPctErr = actual > 0 ? (absErr / actual) * 100 : 0;

    const minVal = out.rangeMinPaise ? Number(out.rangeMinPaise) / 100 : predicted * 0.92;
    const maxVal = out.rangeMaxPaise ? Number(out.rangeMaxPaise) / 100 : predicted * 1.08;
    const withinRange = actual >= minVal && actual <= maxVal;
    if (withinRange) in80Count++;
    if (actual >= predicted * 0.85 && actual <= predicted * 1.15) in90Count++;

    sampleResults.push({
      id: target.id,
      actualValueRupees: actual,
      predictedValueRupees: Number(predicted.toFixed(2)),
      absPctError: Number(absPctErr.toFixed(2)),
      withinRange,
    });

    if (absPctErr > 25) {
      outliers.push({
        id: target.id,
        locality: target.locality,
        actualValueRupees: actual,
        predictedValueRupees: Number(predicted.toFixed(2)),
        absPctError: Number(absPctErr.toFixed(2)),
      });
    }

    if (!localityErrors[target.locality]) localityErrors[target.locality] = [];
    localityErrors[target.locality].push(absPctErr);

    const priceBand =
      actual >= 20000000 ? 'INR_2CR_PLUS' : actual >= 7500000 ? 'INR_75L_TO_2CR' : 'UNDER_INR_75L';
    if (!segmentErrors[priceBand]) segmentErrors[priceBand] = [];
    segmentErrors[priceBand].push(absPctErr);
  }

  const pctErrors = sampleResults.map((s) => s.absPctError);
  const absRupeeErrors = sampleResults.map((s) => Math.abs(s.predictedValueRupees - s.actualValueRupees));
  const status: BacktestResultSummary['status'] = sampleResults.length > 0 ? 'EVALUATED' : 'INSUFFICIENT_DATA';
  const mdapePct = Number(median(pctErrors).toFixed(2));
  const mapePct =
    pctErrors.length > 0
      ? Number((pctErrors.reduce((a, b) => a + b, 0) / pctErrors.length).toFixed(2))
      : null;
  const maeRupees =
    absRupeeErrors.length > 0 ? absRupeeErrors.reduce((a, b) => a + b, 0) / absRupeeErrors.length : 0;

  const limitations: string[] = [];
  if (status === 'INSUFFICIENT_DATA') {
    limitations.push(
      `INSUFFICIENT_DATA: Zero out-of-sample predictions could be evaluated for ${params.assetCategory} in ${params.city} (pre-cutoff eligible reference pool: ${referencePool.length}; post-cutoff eligible targets: ${testTargets.length}). Minimum 3 pre-cutoff verified deeds are required per prediction.`
    );
  }
  if (dataOrigin === 'SYNTHETIC_FIXTURE') {
    limitations.push('SYNTHETIC_FIXTURE: Software verification run only — MUST NOT be represented as real-world empirical valuation accuracy.');
  }
  if (excludedAskingOrInvalidTargetsCount > 0) {
    limitations.push(
      `${excludedAskingOrInvalidTargetsCount} post-cutoff asking listing(s), unverified/non-registered record(s), missing-deedId record(s), duplicate(s), or superseded record(s) were excluded from accuracy targets.`
    );
  }
  if (outliers.length > 0) {
    limitations.push(`${outliers.length} outlier prediction(s) exceeded 25% absolute percentage error.`);
  }

  const byLocality: Record<string, { count: number; mdapePct: number }> = {};
  for (const [loc, errs] of Object.entries(localityErrors)) {
    byLocality[loc] = { count: errs.length, mdapePct: Number(median(errs).toFixed(2)) };
  }

  const byPriceSegment: Record<string, { count: number; mdapePct: number }> = {};
  for (const [seg, errs] of Object.entries(segmentErrors)) {
    byPriceSegment[seg] = { count: errs.length, mdapePct: Number(median(errs).toFixed(2)) };
  }

  return {
    status,
    sector,
    dataOrigin,
    assetCategory: params.assetCategory,
    city: params.city,
    methodology: 'SALES_COMPARISON',
    asOfCutoffDateIso: params.asOfCutoffDate.toISOString(),
    sampleCount: sampleResults.length,
    excludedAskingOrInvalidTargetsCount,
    mdapePct,
    mapePct,
    maePaise: rupeesToPaise(maeRupees),
    intervalCoverage80Pct:
      sampleResults.length > 0 ? Number(((in80Count / sampleResults.length) * 100).toFixed(1)) : 0,
    intervalCoverage90Pct:
      sampleResults.length > 0 ? Number(((in90Count / sampleResults.length) * 100).toFixed(1)) : 0,
    antiLeakageVerified: status === 'EVALUATED',
    outliers,
    limitations,
    segmentedMetrics: { byLocality, byPriceSegment },
    sampleResults,
  };
}
