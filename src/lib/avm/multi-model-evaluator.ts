/**
 * PROVENTA — Multi-Model AVM Evaluation, Geographic & Temporal Holdout & Drift Engine
 * (Workstream A — Requirement 2D)
 *
 * Evaluates 4 model families on Ahmedabad residential apartments using strictly
 * verified registered-transaction labels (never asking listings, Jantri, or synthetic prices):
 *   1. HEDONIC_RIDGE — L2-regularized log-price hedonic regression
 *   2. RANDOM_FOREST — Deterministic bootstrapped regression tree ensemble
 *   3. GBDT_BOOSTED  — Stage-wise residual gradient boosted trees (XGBoost/CatBoost-style L2 shrinkage)
 *   4. COMP_SIMILARITY — Feature-distance weighted comparable-property similarity (k-NN)
 *
 * Validation & Governance Controls:
 *   - Strict separation of registered transactions vs. asking listings vs. Jantri vs. rental evidence.
 *   - Walk-forward temporal holdout (no future leakage).
 *   - Leave-locality-out geographic holdout (no spatial leakage).
 *   - Conformal 80% & 90% interval calibration + OOD abstention.
 *   - PSI & residual drift detection with retraining recommendation.
 *   - Autonomous promotion into production is strictly blocked (`autonomousPromotionBlocked: true`).
 */

import { filterEligibleGroundTruth, type AvmCleanRecord } from './data-pipeline';
import { fitHedonicRidgeModel, predictWithHedonicRidge } from './hedonic-ridge-model';

export type AvmModelFamily =
  | 'HEDONIC_RIDGE'
  | 'RANDOM_FOREST'
  | 'GBDT_BOOSTED'
  | 'COMP_SIMILARITY';

export interface MultiModelMetrics {
  modelFamily: AvmModelFamily;
  temporalHoldout: {
    trainCount: number;
    testCount: number;
    mdapePct: number | null;
    biasMpePct: number | null;
    within10Pct: number | null;
    within20Pct: number | null;
    coverage80Pct: number | null;
    coverage90Pct: number | null;
    abstainedCount: number;
  };
  geographicHoldout: {
    foldsEvaluated: number;
    heldOutRecords: number;
    mdapePct: number | null;
    biasMpePct: number | null;
    within10Pct: number | null;
    within20Pct: number | null;
  };
  segmentByLocality: Record<string, { count: number; mdapePct: number }>;
  segmentByPriceBand: Record<string, { count: number; mdapePct: number }>;
}

export interface AvmBenchmarkLeaderboard {
  city: string;
  assetCategory: 'RESIDENTIAL_APARTMENT';
  eligibleGroundTruthCount: number;
  excludedNonGroundTruthCount: number;
  models: MultiModelMetrics[];
  recommendedCandidate: AvmModelFamily | null;
  status: 'EVALUATED' | 'ABSTAINED_INSUFFICIENT_DATA';
  autonomousPromotionBlocked: true;
  governanceNote: string;
}

export interface AvmDriftReport {
  featurePsi: Record<string, number>;
  maxPsi: number;
  baselineMdapePct: number;
  recentMdapePct: number;
  mdapeDeltaPct: number;
  driftSeverity: 'NONE' | 'WATCH' | 'RETRAIN_RECOMMENDED' | 'CRITICAL_ABSTAIN';
  retrainingRecommended: boolean;
  autonomousRetrainOrPromoteBlocked: true;
  reasons: string[];
}

function median(vals: number[]): number {
  if (vals.length === 0) return 0;
  const s = [...vals].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[m - 1] + s[m]) / 2 : s[m];
}

function quantile(vals: number[], q: number): number {
  if (vals.length === 0) return 0;
  const s = [...vals].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.floor(q * (s.length - 1))));
  return s[idx];
}

function priceBand(pricePerSqFt: number): string {
  if (pricePerSqFt < 5000) return 'BUDGET_<5K';
  if (pricePerSqFt < 8500) return 'MID_5K_8.5K';
  if (pricePerSqFt < 13000) return 'UPPER_MID_8.5K_13K';
  return 'PREMIUM_13K+';
}

// Numeric feature vector for tree & similarity models (strictly leak-free!)
interface FeatureRow {
  x: number[];
  yLog: number;
  locality: string;
  pricePerSqFt: number;
}

function toFeatureRow(r: AvmCleanRecord, localityMeanMap: Map<string, number>, globalMeanLog: number): FeatureRow {
  const locPrior = localityMeanMap.get(r.localitySlug.toLowerCase()) ?? globalMeanLog;
  return {
    x: [
      Math.log(Math.max(r.areaSqFt, 150)),
      Math.min(Math.max(r.propertyAgeYears ?? 5, 0), 60),
      Math.min(Math.max(r.floorNo ?? 4, 0), 50),
      Math.min(Math.max(r.totalFloors ?? 12, 1), 60),
      locPrior,
    ],
    yLog: Math.log(Math.max(1, r.unitRatePerSqFtRupees)),
    locality: r.localitySlug,
    pricePerSqFt: r.unitRatePerSqFtRupees,
  };
}

function buildLocalityPriors(train: AvmCleanRecord[]): { map: Map<string, number>; globalMeanLog: number } {
  const globalMeanLog =
    train.reduce((acc, r) => acc + Math.log(Math.max(1, r.unitRatePerSqFtRupees)), 0) / Math.max(1, train.length);
  const grouped = new Map<string, number[]>();
  for (const r of train) {
    const key = r.localitySlug.toLowerCase();
    const list = grouped.get(key) || [];
    list.push(Math.log(Math.max(1, r.unitRatePerSqFtRupees)));
    grouped.set(key, list);
  }
  const map = new Map<string, number>();
  // Empirical Bayes smoothing prevents overfitting tiny localities
  const priorWeight = 3;
  for (const [k, vals] of grouped.entries()) {
    const sum = vals.reduce((a, b) => a + b, 0);
    map.set(k, (sum + priorWeight * globalMeanLog) / (vals.length + priorWeight));
  }
  return { map, globalMeanLog };
}

// Deterministic simple regression tree node
interface RegTreeNode {
  isLeaf: boolean;
  value?: number;
  featureIdx?: number;
  threshold?: number;
  left?: RegTreeNode;
  right?: RegTreeNode;
}

function fitRegTree(
  rows: Array<{ x: number[]; target: number }>,
  depth: number,
  maxDepth: number,
  minLeaf: number,
  featureSubset: number[],
  l2Reg = 0.0
): RegTreeNode {
  const n = rows.length;
  const meanVal = rows.reduce((s, r) => s + r.target, 0) / Math.max(1, n + l2Reg);
  if (depth >= maxDepth || n < minLeaf * 2) {
    return { isLeaf: true, value: meanVal };
  }

  let bestGain = 0;
  let bestFeature = -1;
  let bestThresh = 0;
  let bestLeft: Array<{ x: number[]; target: number }> = [];
  let bestRight: Array<{ x: number[]; target: number }> = [];

  const totalVar = rows.reduce((s, r) => s + (r.target - meanVal) ** 2, 0);

  for (const fIdx of featureSubset) {
    const vals = Array.from(new Set(rows.map((r) => r.x[fIdx]))).sort((a, b) => a - b);
    if (vals.length < 2) continue;
    // Evaluate up to 6 quantile split points for deterministic speed
    const step = Math.max(1, Math.floor(vals.length / 6));
    for (let i = 0; i < vals.length - 1; i += step) {
      const thresh = (vals[i] + vals[i + 1]) / 2;
      const left = rows.filter((r) => r.x[fIdx] <= thresh);
      const right = rows.filter((r) => r.x[fIdx] > thresh);
      if (left.length < minLeaf || right.length < minLeaf) continue;

      const lMean = left.reduce((s, r) => s + r.target, 0) / left.length;
      const rMean = right.reduce((s, r) => s + r.target, 0) / right.length;
      const lVar = left.reduce((s, r) => s + (r.target - lMean) ** 2, 0);
      const rVar = right.reduce((s, r) => s + (r.target - rMean) ** 2, 0);
      const gain = totalVar - (lVar + rVar);
      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = fIdx;
        bestThresh = thresh;
        bestLeft = left;
        bestRight = right;
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 1e-9) {
    return { isLeaf: true, value: meanVal };
  }

  return {
    isLeaf: false,
    featureIdx: bestFeature,
    threshold: bestThresh,
    left: fitRegTree(bestLeft, depth + 1, maxDepth, minLeaf, featureSubset, l2Reg),
    right: fitRegTree(bestRight, depth + 1, maxDepth, minLeaf, featureSubset, l2Reg),
  };
}

function predictRegTree(node: RegTreeNode, x: number[]): number {
  if (node.isLeaf || node.featureIdx === undefined || node.threshold === undefined) {
    return node.value ?? 0;
  }
  return x[node.featureIdx] <= node.threshold
    ? predictRegTree(node.left!, x)
    : predictRegTree(node.right!, x);
}

// Deterministic pseudo-random generator (LCG) for reproducible Random Forest bootstrapping
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function fitPredictFamily(
  family: AvmModelFamily,
  train: AvmCleanRecord[],
  val: AvmCleanRecord[],
  test: AvmCleanRecord[]
): {
  preds: Array<{ actual: number; predicted: number | null; low80: number | null; high80: number | null; low90: number | null; high90: number | null; locality: string }>;
} {
  if (family === 'HEDONIC_RIDGE') {
    const artifact = fitHedonicRidgeModel({
      trainRecords: train,
      valRecords: val.length >= 2 ? val : train.slice(-Math.max(2, Math.floor(train.length * 0.2))),
      assetCategory: 'RESIDENTIAL_APARTMENT',
      lambda: 1.5,
      minLocalityRecordsOverride: 0,
    });
    return {
      preds: test.map((r) => {
        const p = predictWithHedonicRidge({
          artifact,
          subject: {
            assetCategory: 'RESIDENTIAL_APARTMENT',
            localitySlug: r.localitySlug,
            areaSqFt: r.areaSqFt,
            propertyAgeYears: r.propertyAgeYears,
            floorNo: r.floorNo,
            parkingCount: r.parkingCount,
          },
          referencePool: train,
        });
        const area = Math.max(1, r.areaSqFt);
        return {
          actual: r.unitRatePerSqFtRupees,
          predicted: p.status === 'PREDICTED' ? p.predictedRatePerSqFtRupees : null,
          low80: p.interval80MinRupees !== null ? Math.round(p.interval80MinRupees / area) : null,
          high80: p.interval80MaxRupees !== null ? Math.round(p.interval80MaxRupees / area) : null,
          low90: p.interval90MinRupees !== null ? Math.round(p.interval90MinRupees / area) : null,
          high90: p.interval90MaxRupees !== null ? Math.round(p.interval90MaxRupees / area) : null,
          locality: r.localitySlug,
        };
      }),
    };
  }

  const { map: locMap, globalMeanLog } = buildLocalityPriors(train);
  const trainRows = train.map((r) => toFeatureRow(r, locMap, globalMeanLog));
  const valRows = (val.length >= 2 ? val : train.slice(-Math.max(2, Math.floor(train.length * 0.2)))).map((r) =>
    toFeatureRow(r, locMap, globalMeanLog)
  );
  const testRows = test.map((r) => toFeatureRow(r, locMap, globalMeanLog));

  let predictLog: (x: number[]) => number;

  if (family === 'RANDOM_FOREST') {
    const rng = seededRandom(42);
    const trees: RegTreeNode[] = [];
    const numTrees = 15;
    for (let t = 0; t < numTrees; t++) {
      const sample: Array<{ x: number[]; target: number }> = [];
      for (let i = 0; i < trainRows.length; i++) {
        const pick = trainRows[Math.floor(rng() * trainRows.length)];
        sample.push({ x: pick.x, target: pick.yLog });
      }
      // Deterministic feature subsampling (4 of 5 features)
      const dropIdx = t % 5;
      const subset = [0, 1, 2, 3, 4].filter((idx) => idx !== dropIdx);
      trees.push(fitRegTree(sample, 0, 4, 2, subset, 0.2));
    }
    predictLog = (x) => trees.reduce((s, tr) => s + predictRegTree(tr, x), 0) / trees.length;
  } else if (family === 'GBDT_BOOSTED') {
    const basePred = globalMeanLog;
    const learningRate = 0.2;
    const nRounds = 18;
    const residuals = trainRows.map((r) => r.yLog - basePred);
    const boostedTrees: RegTreeNode[] = [];
    for (let round = 0; round < nRounds; round++) {
      const roundRows = trainRows.map((r, i) => ({ x: r.x, target: residuals[i] }));
      const tree = fitRegTree(roundRows, 0, 3, 2, [0, 1, 2, 3, 4], 1.0);
      boostedTrees.push(tree);
      for (let i = 0; i < trainRows.length; i++) {
        residuals[i] -= learningRate * predictRegTree(tree, trainRows[i].x);
      }
    }
    predictLog = (x) =>
      basePred + boostedTrees.reduce((s, tr) => s + learningRate * predictRegTree(tr, x), 0);
  } else {
    // COMP_SIMILARITY (feature-distance weighted k-NN, k = min(6, train.length))
    const scales = [0.45, 10, 8, 12, 0.18];
    const k = Math.min(6, Math.max(1, trainRows.length));
    predictLog = (x) => {
      const scored = trainRows.map((tr) => {
        let distSq = 0;
        for (let j = 0; j < x.length; j++) {
          const d = (x[j] - tr.x[j]) / scales[j];
          distSq += d * d;
        }
        return { dist: Math.sqrt(distSq), yLog: tr.yLog };
      });
      scored.sort((a, b) => a.dist - b.dist);
      const topK = scored.slice(0, k);
      let wSum = 0;
      let ySum = 0;
      for (const item of topK) {
        const w = 1 / (item.dist + 0.08);
        wSum += w;
        ySum += w * item.yLog;
      }
      return ySum / Math.max(1e-9, wSum);
    };
  }

  // Conformal calibration on validation residuals
  const valAbsLogErrors = valRows.map((vr) => Math.abs(vr.yLog - predictLog(vr.x)));
  const q80 = Math.max(0.05, quantile(valAbsLogErrors, 0.8));
  const q90 = Math.max(0.08, quantile(valAbsLogErrors, 0.9));

  return {
    preds: testRows.map((tr) => {
      const yHat = predictLog(tr.x);
      return {
        actual: tr.pricePerSqFt,
        predicted: Math.round(Math.exp(yHat)),
        low80: Math.round(Math.exp(yHat - q80)),
        high80: Math.round(Math.exp(yHat + q80)),
        low90: Math.round(Math.exp(yHat - q90)),
        high90: Math.round(Math.exp(yHat + q90)),
        locality: tr.locality,
      };
    }),
  };
}

function summarizeErrors(
  preds: Array<{ actual: number; predicted: number | null; low80: number | null; high80: number | null; low90: number | null; high90: number | null; locality: string }>
) {
  const valid = preds.filter((p) => p.predicted !== null && p.actual > 0);
  const abstainedCount = preds.length - valid.length;
  if (valid.length === 0) {
    return {
      mdapePct: null,
      biasMpePct: null,
      within10Pct: null,
      within20Pct: null,
      coverage80Pct: null,
      coverage90Pct: null,
      abstainedCount,
      segmentByLocality: {} as Record<string, { count: number; mdapePct: number }>,
      segmentByPriceBand: {} as Record<string, { count: number; mdapePct: number }>,
    };
  }

  const apes = valid.map((v) => (Math.abs(v.predicted! - v.actual) / v.actual) * 100);
  const mpes = valid.map((v) => ((v.predicted! - v.actual) / v.actual) * 100);
  const within10 = (apes.filter((e) => e <= 10).length / valid.length) * 100;
  const within20 = (apes.filter((e) => e <= 20).length / valid.length) * 100;
  const cov80 =
    (valid.filter((v) => v.low80 !== null && v.high80 !== null && v.actual >= v.low80 && v.actual <= v.high80).length /
      valid.length) *
    100;
  const cov90 =
    (valid.filter((v) => v.low90 !== null && v.high90 !== null && v.actual >= v.low90 && v.actual <= v.high90).length /
      valid.length) *
    100;

  const byLoc = new Map<string, number[]>();
  const byBand = new Map<string, number[]>();
  valid.forEach((v, idx) => {
    const locList = byLoc.get(v.locality) || [];
    locList.push(apes[idx]);
    byLoc.set(v.locality, locList);

    const b = priceBand(v.actual);
    const bandList = byBand.get(b) || [];
    bandList.push(apes[idx]);
    byBand.set(b, bandList);
  });

  const segmentByLocality: Record<string, { count: number; mdapePct: number }> = {};
  for (const [k, list] of byLoc.entries()) {
    segmentByLocality[k] = { count: list.length, mdapePct: Math.round(median(list) * 100) / 100 };
  }

  const segmentByPriceBand: Record<string, { count: number; mdapePct: number }> = {};
  for (const [k, list] of byBand.entries()) {
    segmentByPriceBand[k] = { count: list.length, mdapePct: Math.round(median(list) * 100) / 100 };
  }

  return {
    mdapePct: Math.round(median(apes) * 100) / 100,
    biasMpePct: Math.round((mpes.reduce((a, b) => a + b, 0) / mpes.length) * 100) / 100,
    within10Pct: Math.round(within10 * 100) / 100,
    within20Pct: Math.round(within20 * 100) / 100,
    coverage80Pct: Math.round(cov80 * 100) / 100,
    coverage90Pct: Math.round(cov90 * 100) / 100,
    abstainedCount,
    segmentByLocality,
    segmentByPriceBand,
  };
}

/**
 * Evaluates all 4 AVM model families with BOTH:
 *  - Walk-forward temporal holdout (strictly chronological train -> val -> test)
 *  - Leave-locality-out geographic holdout (strictly preventing spatial leakage)
 */
export function evaluateAvmModelFamilies(params: {
  city: string;
  records: AvmCleanRecord[];
  minRecords?: number;
}): AvmBenchmarkLeaderboard {
  const cityFiltered = params.records.filter(
    (r) =>
      r.assetCategory === 'RESIDENTIAL_APARTMENT' &&
      r.city.toLowerCase() === params.city.toLowerCase()
  );

  // Strict ground-truth separation: ONLY verified registered transactions may train/evaluate AVM
  const { eligible } = filterEligibleGroundTruth(cityFiltered, 'SALE_PRICE');
  const excludedCount = cityFiltered.length - eligible.length;
  const minRequired = params.minRecords ?? 16;

  if (eligible.length < minRequired) {
    return {
      city: params.city,
      assetCategory: 'RESIDENTIAL_APARTMENT',
      eligibleGroundTruthCount: eligible.length,
      excludedNonGroundTruthCount: excludedCount,
      models: [],
      recommendedCandidate: null,
      status: 'ABSTAINED_INSUFFICIENT_DATA',
      autonomousPromotionBlocked: true,
      governanceNote: `Abstained: ${eligible.length} verified registered transactions available (< ${minRequired} minimum). Asking listings and Jantri rates were strictly excluded from ground-truth training.`,
    };
  }

  // Chronological walk-forward split (65% train / 15% val / 20% test — zero temporal leakage)
  const chrono = [...eligible].sort(
    (a, b) => Date.parse(a.effectiveDateIso) - Date.parse(b.effectiveDateIso)
  );
  const trainEnd = Math.floor(chrono.length * 0.65);
  const valEnd = Math.floor(chrono.length * 0.8);
  const trainSet = chrono.slice(0, trainEnd);
  const valSet = chrono.slice(trainEnd, valEnd);
  const testSet = chrono.slice(valEnd);

  // Distinct localities for Leave-Locality-Out geographic holdout
  const localities = Array.from(new Set(eligible.map((r) => r.localitySlug)));
  const families: AvmModelFamily[] = [
    'HEDONIC_RIDGE',
    'RANDOM_FOREST',
    'GBDT_BOOSTED',
    'COMP_SIMILARITY',
  ];

  const models: MultiModelMetrics[] = families.map((family) => {
    const tempOut = fitPredictFamily(family, trainSet, valSet, testSet);
    const tempMetrics = summarizeErrors(tempOut.preds);

    // Geographic holdout (Leave-Locality-Out CV across localities with >= 2 records)
    const geoPreds: typeof tempOut.preds = [];
    let foldsEvaluated = 0;
    if (localities.length >= 2) {
      for (const heldLoc of localities) {
        const geoTest = eligible.filter((r) => r.localitySlug === heldLoc);
        const geoTrain = eligible.filter((r) => r.localitySlug !== heldLoc);
        if (geoTest.length === 0 || geoTrain.length < 6) continue;
        foldsEvaluated += 1;
        const geoOut = fitPredictFamily(family, geoTrain, geoTrain.slice(-3), geoTest);
        geoPreds.push(...geoOut.preds);
      }
    }
    const geoMetrics = summarizeErrors(geoPreds);

    return {
      modelFamily: family,
      temporalHoldout: {
        trainCount: trainSet.length,
        testCount: testSet.length,
        mdapePct: tempMetrics.mdapePct,
        biasMpePct: tempMetrics.biasMpePct,
        within10Pct: tempMetrics.within10Pct,
        within20Pct: tempMetrics.within20Pct,
        coverage80Pct: tempMetrics.coverage80Pct,
        coverage90Pct: tempMetrics.coverage90Pct,
        abstainedCount: tempMetrics.abstainedCount,
      },
      geographicHoldout: {
        foldsEvaluated,
        heldOutRecords: geoPreds.length,
        mdapePct: geoMetrics.mdapePct,
        biasMpePct: geoMetrics.biasMpePct,
        within10Pct: geoMetrics.within10Pct,
        within20Pct: geoMetrics.within20Pct,
      },
      segmentByLocality: tempMetrics.segmentByLocality,
      segmentByPriceBand: tempMetrics.segmentByPriceBand,
    };
  });

  // Select best candidate by temporal holdout MdAPE (human admin review still required before any release)
  const ranked = [...models]
    .filter((m) => m.temporalHoldout.mdapePct !== null)
    .sort((a, b) => (a.temporalHoldout.mdapePct ?? 999) - (b.temporalHoldout.mdapePct ?? 999));

  return {
    city: params.city,
    assetCategory: 'RESIDENTIAL_APARTMENT',
    eligibleGroundTruthCount: eligible.length,
    excludedNonGroundTruthCount: excludedCount,
    models,
    recommendedCandidate: ranked[0]?.modelFamily ?? null,
    status: 'EVALUATED',
    autonomousPromotionBlocked: true,
    governanceNote:
      'Evaluation complete across 4 model families using leak-free temporal and geographic holdouts. Model promotion requires explicit admin approval; autonomous promotion is permanently disabled.',
  };
}

/**
 * Population Stability Index (PSI) + Residual MdAPE Drift Detector.
 */
function computePsi(baseline: number[], recent: number[], bins = 5): number {
  if (baseline.length < 4 || recent.length < 4) return 0;
  const minVal = Math.min(...baseline);
  const maxVal = Math.max(...baseline);
  if (maxVal <= minVal) return 0;

  const width = (maxVal - minVal) / bins;
  let psi = 0;
  for (let b = 0; b < bins; b++) {
    const lo = minVal + b * width;
    const hi = b === bins - 1 ? maxVal + 1e-6 : lo + width;
    const basePct = Math.max(
      0.001,
      baseline.filter((v) => v >= lo && v < hi).length / baseline.length
    );
    const recPct = Math.max(
      0.001,
      recent.filter((v) => v >= lo && v < hi).length / recent.length
    );
    psi += (recPct - basePct) * Math.log(recPct / basePct);
  }
  return Math.round(psi * 1000) / 1000;
}

export function detectAvmModelDrift(params: {
  baselineRecords: AvmCleanRecord[];
  recentRecords: AvmCleanRecord[];
  baselineMdapePct: number;
  recentMdapePct: number;
}): AvmDriftReport {
  const featurePsi: Record<string, number> = {
    areaSqFt: computePsi(
      params.baselineRecords.map((r) => r.areaSqFt),
      params.recentRecords.map((r) => r.areaSqFt)
    ),
    unitRatePerSqFtRupees: computePsi(
      params.baselineRecords.map((r) => r.unitRatePerSqFtRupees),
      params.recentRecords.map((r) => r.unitRatePerSqFtRupees)
    ),
    propertyAgeYears: computePsi(
      params.baselineRecords.map((r) => r.propertyAgeYears ?? 5),
      params.recentRecords.map((r) => r.propertyAgeYears ?? 5)
    ),
  };

  const maxPsi = Math.max(...Object.values(featurePsi), 0);
  const mdapeDeltaPct = Math.round((params.recentMdapePct - params.baselineMdapePct) * 100) / 100;
  const reasons: string[] = [];

  let driftSeverity: AvmDriftReport['driftSeverity'] = 'NONE';
  if (maxPsi >= 0.35 || mdapeDeltaPct >= 6.0 || params.recentMdapePct >= 22.0) {
    driftSeverity = 'CRITICAL_ABSTAIN';
    reasons.push(`Critical drift detected (maxPSI=${maxPsi}, recentMdAPE=${params.recentMdapePct}%, delta=+${mdapeDeltaPct}%). Recommend immediate abstention & human-reviewed retraining.`);
  } else if (maxPsi >= 0.25 || mdapeDeltaPct >= 3.0) {
    driftSeverity = 'RETRAIN_RECOMMENDED';
    reasons.push(`Significant distribution or accuracy drift (maxPSI=${maxPsi}, mdAPE delta=+${mdapeDeltaPct}%). Retraining recommended.`);
  } else if (maxPsi >= 0.1 || mdapeDeltaPct >= 1.5) {
    driftSeverity = 'WATCH';
    reasons.push(`Moderate drift observed (maxPSI=${maxPsi}, mdAPE delta=+${mdapeDeltaPct}%). Monitor closely.`);
  } else {
    reasons.push('Feature distributions and holdout error remain stable within tolerance.');
  }

  return {
    featurePsi,
    maxPsi,
    baselineMdapePct: params.baselineMdapePct,
    recentMdapePct: params.recentMdapePct,
    mdapeDeltaPct,
    driftSeverity,
    retrainingRecommended: driftSeverity === 'RETRAIN_RECOMMENDED' || driftSeverity === 'CRITICAL_ABSTAIN',
    autonomousRetrainOrPromoteBlocked: true,
    reasons,
  };
}
