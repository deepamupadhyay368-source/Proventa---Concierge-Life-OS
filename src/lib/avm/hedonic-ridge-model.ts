/**
 * PROVENTA — Interpretable Log-Linear Hedonic Ridge Regression + Comparable KNN + Split Conformal Intervals
 *
 * Pure TypeScript linear-algebra implementation (zero external binary dependencies):
 * - Fits w = (X^T X + lambda * I)^-1 X^T y on log(unitRatePerSqFtRupees) with explicit missingness indicators.
 * - Calibrates 80% and 90% uncertainty intervals via Split Conformal Prediction on temporal validation residuals.
 * - Computes exact additive log-space feature attributions for explainability.
 * - Enforces strict OOD & thin-market abstention (never invents confidence on unseen localities or extreme areas).
 */

import type { AvmCleanRecord } from './data-pipeline';
import { AVM_ASSET_READINESS_GATES, type AvmAssetCategory } from './types';

export interface HedonicRidgeArtifact {
  modelFamily: 'HEDONIC_RIDGE';
  assetCategory: AvmAssetCategory;
  lambda: number;
  featureNames: string[];
  weights: number[]; // [intercept, ...featureWeights]
  localityBaseRates: Record<string, number>;
  localityCounts: Record<string, number>;
  globalMedianLogRate: number;
  areaMinSqFt: number;
  areaMaxSqFt: number;
  conformalQ80AbsRelErr: number;
  conformalQ90AbsRelErr: number;
  minLocalityRecordsForInference: number;
}

export interface AvmPredictionResult {
  status: 'PREDICTED' | 'ABSTAINED';
  abstentionReason: string | null;
  predictedTotalRupees: number | null;
  predictedRatePerSqFtRupees: number | null;
  interval80MinRupees: number | null;
  interval80MaxRupees: number | null;
  interval90MinRupees: number | null;
  interval90MaxRupees: number | null;
  featureContributions: Array<{ feature: string; effectPct: number }>;
  nearestComparableIds: string[];
}

/** Solve A * x = b via Gaussian elimination with partial pivoting. */
function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[pivot][col])) pivot = row;
    }
    if (pivot !== col) {
      const tmp = M[col];
      M[col] = M[pivot];
      M[pivot] = tmp;
    }
    const diag = M[col][col];
    if (Math.abs(diag) < 1e-12) continue;

    for (let j = col; j <= n; j++) M[col][j] /= diag;
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = M[row][col];
      for (let j = col; j <= n; j++) M[row][j] -= factor * M[col][j];
    }
  }
  return M.map((row) => row[n]);
}

function buildFeatureVector(
  rec: {
    areaSqFt: number;
    propertyAgeYears: number | null;
    floorNo: number | null;
    parkingCount: number | null;
    localitySlug: string;
  },
  localityBaseRates: Record<string, number>,
  globalMedianLogRate: number
): number[] {
  const locLogRate = localityBaseRates[rec.localitySlug.toLowerCase()] ?? globalMedianLogRate;
  const logArea = Math.log(Math.max(100, rec.areaSqFt));
  const ageVal = rec.propertyAgeYears ?? 0;
  const ageMissing = rec.propertyAgeYears === null ? 1 : 0;
  const floorVal = rec.floorNo ?? 0;
  const floorMissing = rec.floorNo === null ? 1 : 0;
  const parkingVal = rec.parkingCount ?? 0;

  // [1 (intercept), locLogRate, logArea, age, ageMissing, floor, floorMissing, parking]
  return [1, locLogRate, logArea, ageVal, ageMissing, floorVal, floorMissing, parkingVal];
}

const FEATURE_NAMES = [
  'intercept',
  'locality_log_baseline',
  'log_area_sqft',
  'property_age_years',
  'is_age_missing',
  'floor_number',
  'is_floor_missing',
  'parking_spaces',
];

export function fitHedonicRidgeModel(params: {
  assetCategory: AvmAssetCategory;
  trainRecords: AvmCleanRecord[];
  valRecords: AvmCleanRecord[];
  lambda?: number;
  minLocalityRecordsOverride?: number;
}): HedonicRidgeArtifact {
  const lambda = params.lambda ?? 1.0;
  const { trainRecords, valRecords } = params;

  const logRates = trainRecords.map((r) => Math.log(Math.max(1, r.unitRatePerSqFtRupees)));
  const sortedLogs = [...logRates].sort((a, b) => a - b);
  const globalMedianLogRate =
    sortedLogs.length > 0 ? sortedLogs[Math.floor(sortedLogs.length / 2)] : Math.log(5000);

  const locBuckets = new Map<string, number[]>();
  for (const r of trainRecords) {
    const key = r.localitySlug.toLowerCase();
    const arr = locBuckets.get(key) ?? [];
    arr.push(Math.log(Math.max(1, r.unitRatePerSqFtRupees)));
    locBuckets.set(key, arr);
  }
  const localityBaseRates: Record<string, number> = {};
  const localityCounts: Record<string, number> = {};
  for (const [loc, vals] of Array.from(locBuckets.entries())) {
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    // Empirical Bayes shrinkage toward global median for small-N localities
    const shrinkWeight = vals.length / (vals.length + 5);
    localityBaseRates[loc] = shrinkWeight * avg + (1 - shrinkWeight) * globalMedianLogRate;
    localityCounts[loc] = vals.length;
  }

  const p = FEATURE_NAMES.length;
  const XtX: number[][] = Array.from({ length: p }, () => Array(p).fill(0));
  const Xty: number[] = Array(p).fill(0);

  for (let i = 0; i < trainRecords.length; i++) {
    const x = buildFeatureVector(trainRecords[i], localityBaseRates, globalMedianLogRate);
    const y = logRates[i];
    for (let r = 0; r < p; r++) {
      Xty[r] += x[r] * y;
      for (let c = 0; c < p; c++) {
        XtX[r][c] += x[r] * x[c];
      }
    }
  }
  // L2 Ridge regularisation (skip intercept at index 0)
  for (let j = 1; j < p; j++) {
    XtX[j][j] += lambda;
  }

  const weights = trainRecords.length >= p ? solveLinearSystem(XtX, Xty) : [globalMedianLogRate, 0, 0, 0, 0, 0, 0, 0];

  // Split Conformal Prediction calibration on temporal validation set
  const relErrors: number[] = [];
  for (const vr of valRecords) {
    const x = buildFeatureVector(vr, localityBaseRates, globalMedianLogRate);
    const predLog = x.reduce((s, v, idx) => s + v * weights[idx], 0);
    const predRate = Math.exp(predLog);
    const relErr = Math.abs(predRate - vr.unitRatePerSqFtRupees) / Math.max(1, vr.unitRatePerSqFtRupees);
    relErrors.push(relErr);
  }
  relErrors.sort((a, b) => a - b);
  const quantile = (q: number, fallback: number) => {
    if (relErrors.length === 0) return fallback;
    const idx = Math.min(relErrors.length - 1, Math.ceil((relErrors.length + 1) * q) - 1);
    return Number(Math.max(0.03, Math.min(0.4, relErrors[Math.max(0, idx)])).toFixed(4));
  };

  const areas = trainRecords.map((r) => r.areaSqFt);
  const gate = AVM_ASSET_READINESS_GATES[params.assetCategory];

  return {
    modelFamily: 'HEDONIC_RIDGE',
    assetCategory: params.assetCategory,
    lambda,
    featureNames: FEATURE_NAMES,
    weights: weights.map((w) => Number(w.toFixed(6))),
    localityBaseRates,
    localityCounts,
    globalMedianLogRate: Number(globalMedianLogRate.toFixed(6)),
    areaMinSqFt: areas.length ? Math.min(...areas) : 200,
    areaMaxSqFt: areas.length ? Math.max(...areas) : 10000,
    conformalQ80AbsRelErr: quantile(0.8, 0.12),
    conformalQ90AbsRelErr: quantile(0.9, 0.18),
    minLocalityRecordsForInference: params.minLocalityRecordsOverride ?? Math.max(3, Math.min(10, gate.minLocalityRecords)),
  };
}

export function predictWithHedonicRidge(params: {
  artifact: HedonicRidgeArtifact;
  subject: {
    assetCategory: AvmAssetCategory;
    localitySlug: string;
    areaSqFt: number;
    propertyAgeYears: number | null;
    floorNo: number | null;
    parkingCount: number | null;
  };
  referencePool?: AvmCleanRecord[];
}): AvmPredictionResult {
  const { artifact, subject, referencePool = [] } = params;
  const gate = AVM_ASSET_READINESS_GATES[subject.assetCategory];

  // 1. Permanent ML Abstention guard (Agricultural / Development / Specialised)
  if (!gate.mlSupported) {
    return {
      status: 'ABSTAINED',
      abstentionReason: `Permanent ML abstention for ${subject.assetCategory}: use deterministic valuation engines.`,
      predictedTotalRupees: null,
      predictedRatePerSqFtRupees: null,
      interval80MinRupees: null,
      interval80MaxRupees: null,
      interval90MinRupees: null,
      interval90MaxRupees: null,
      featureContributions: [],
      nearestComparableIds: [],
    };
  }

  // 2. Locality Coverage OOD guard
  const locKey = subject.localitySlug.toLowerCase();
  const locCount = artifact.localityCounts[locKey] ?? 0;
  if (locCount < artifact.minLocalityRecordsForInference) {
    return {
      status: 'ABSTAINED',
      abstentionReason: `Out-of-distribution locality "${subject.localitySlug}": only ${locCount} verified training record(s) (minimum ${artifact.minLocalityRecordsForInference} required).`,
      predictedTotalRupees: null,
      predictedRatePerSqFtRupees: null,
      interval80MinRupees: null,
      interval80MaxRupees: null,
      interval90MinRupees: null,
      interval90MaxRupees: null,
      featureContributions: [],
      nearestComparableIds: [],
    };
  }

  // 3. Area Range OOD guard (refuse extrapolation beyond 1.5x observed training bounds)
  if (subject.areaSqFt < artifact.areaMinSqFt * 0.5 || subject.areaSqFt > artifact.areaMaxSqFt * 1.5) {
    return {
      status: 'ABSTAINED',
      abstentionReason: `Out-of-distribution area (${subject.areaSqFt} sq.ft outside calibrated training envelope ${Math.round(artifact.areaMinSqFt * 0.5)}–${Math.round(artifact.areaMaxSqFt * 1.5)} sq.ft).`,
      predictedTotalRupees: null,
      predictedRatePerSqFtRupees: null,
      interval80MinRupees: null,
      interval80MaxRupees: null,
      interval90MinRupees: null,
      interval90MaxRupees: null,
      featureContributions: [],
      nearestComparableIds: [],
    };
  }

  const x = buildFeatureVector(subject, artifact.localityBaseRates, artifact.globalMedianLogRate);
  const predLog = x.reduce((s, v, idx) => s + v * artifact.weights[idx], 0);
  const predRate = Math.exp(predLog);
  const predTotal = predRate * subject.areaSqFt;

  // Explainable multiplicative feature contributions (excluding intercept)
  const contributions = artifact.featureNames
    .map((name, idx) => ({
      feature: name,
      effectPct: Number(((Math.exp(x[idx] * artifact.weights[idx]) - 1) * 100).toFixed(2)),
    }))
    .slice(1)
    .sort((a, b) => Math.abs(b.effectPct) - Math.abs(a.effectPct));

  // Nearest comparable retrieval (KNN by locality + area similarity)
  const nearestComparableIds = referencePool
    .filter((r) => r.localitySlug.toLowerCase() === locKey)
    .map((r) => ({
      id: r.id,
      dist: Math.abs(r.areaSqFt - subject.areaSqFt) / Math.max(1, subject.areaSqFt),
    }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 5)
    .map((c) => c.id);

  return {
    status: 'PREDICTED',
    abstentionReason: null,
    predictedTotalRupees: Number(predTotal.toFixed(2)),
    predictedRatePerSqFtRupees: Number(predRate.toFixed(2)),
    interval80MinRupees: Number((predTotal * Math.max(0.5, 1 - artifact.conformalQ80AbsRelErr)).toFixed(2)),
    interval80MaxRupees: Number((predTotal * (1 + artifact.conformalQ80AbsRelErr)).toFixed(2)),
    interval90MinRupees: Number((predTotal * Math.max(0.4, 1 - artifact.conformalQ90AbsRelErr)).toFixed(2)),
    interval90MaxRupees: Number((predTotal * (1 + artifact.conformalQ90AbsRelErr)).toFixed(2)),
    featureContributions: contributions,
    nearestComparableIds,
  };
}
