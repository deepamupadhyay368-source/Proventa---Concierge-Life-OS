/**
 * PROVENTA — Reproducible Walk-Forward Training, Holdout Evaluation & PSI Drift Engine
 */

import crypto from 'node:crypto';
import { filterEligibleGroundTruth, type AvmCleanRecord } from './data-pipeline';
import { fitHedonicRidgeModel, predictWithHedonicRidge, type HedonicRidgeArtifact } from './hedonic-ridge-model';
import { AVM_ASSET_READINESS_GATES, type AvmAssetCategory } from './types';

export interface AvmTrainingRunResult {
  status: 'COMPLETED' | 'ABSTAINED_INSUFFICIENT_DATA';
  assetCategory: AvmAssetCategory;
  city: string;
  modelFamily: 'HEDONIC_RIDGE';
  datasetSnapshotSha256: string;
  temporalCutoffDateIso: string;
  trainCount: number;
  valCount: number;
  testCount: number;
  mdapePct: number | null;
  mpePct: number | null;
  within10Pct: number | null;
  within20Pct: number | null;
  coverage80Pct: number | null;
  coverage90Pct: number | null;
  metricsByLocality: Record<string, { count: number; mdapePct: number }>;
  metricsByPriceBand: Record<string, { count: number; mdapePct: number }>;
  readinessPassed: boolean;
  readinessNotes: string;
  artifact: HedonicRidgeArtifact | null;
  artifactSha256: string | null;
}

function median(vals: number[]): number {
  if (vals.length === 0) return 0;
  const s = [...vals].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[m - 1] + s[m]) / 2 : s[m];
}

export function executeWalkForwardTrainingRun(params: {
  assetCategory: AvmAssetCategory;
  city: string;
  records: AvmCleanRecord[];
  lambda?: number;
  minLocalityRecordsOverride?: number;
}): AvmTrainingRunResult {
  const gate = AVM_ASSET_READINESS_GATES[params.assetCategory];
  const snapshotHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(params.records.map((r) => r.canonicalPropertyHash).sort()))
    .digest('hex');

  if (!gate.mlSupported || gate.targetType === 'PERMANENT_ABSTENTION') {
    return {
      status: 'ABSTAINED_INSUFFICIENT_DATA',
      assetCategory: params.assetCategory,
      city: params.city,
      modelFamily: 'HEDONIC_RIDGE',
      datasetSnapshotSha256: snapshotHash,
      temporalCutoffDateIso: new Date().toISOString(),
      trainCount: 0,
      valCount: 0,
      testCount: 0,
      mdapePct: null,
      mpePct: null,
      within10Pct: null,
      within20Pct: null,
      coverage80Pct: null,
      coverage90Pct: null,
      metricsByLocality: {},
      metricsByPriceBand: {},
      readinessPassed: false,
      readinessNotes: `Asset category ${params.assetCategory} is in permanent ML abstention; use deterministic engines.`,
      artifact: null,
      artifactSha256: null,
    };
  }

  const cityRecords = params.records.filter(
    (r) => r.assetCategory === params.assetCategory && r.city.toLowerCase() === params.city.toLowerCase()
  );
  const { eligible } = filterEligibleGroundTruth(cityRecords, gate.targetType);

  // Strict chronological ordering for anti-leakage temporal split (70% train / 15% val / 15% out-of-time test)
  const sorted = [...eligible].sort(
    (a, b) => new Date(a.effectiveDateIso).getTime() - new Date(b.effectiveDateIso).getTime()
  );

  if (sorted.length < 15) {
    return {
      status: 'ABSTAINED_INSUFFICIENT_DATA',
      assetCategory: params.assetCategory,
      city: params.city,
      modelFamily: 'HEDONIC_RIDGE',
      datasetSnapshotSha256: snapshotHash,
      temporalCutoffDateIso: new Date().toISOString(),
      trainCount: sorted.length,
      valCount: 0,
      testCount: 0,
      mdapePct: null,
      mpePct: null,
      within10Pct: null,
      within20Pct: null,
      coverage80Pct: null,
      coverage90Pct: null,
      metricsByLocality: {},
      metricsByPriceBand: {},
      readinessPassed: false,
      readinessNotes: `Only ${sorted.length} eligible verified ground-truth record(s) available (minimum 15 for shadow run; ${gate.minVerifiedTrainRecords} for production promotion).`,
      artifact: null,
      artifactSha256: null,
    };
  }

  const trainEnd = Math.floor(sorted.length * 0.7);
  const valEnd = Math.floor(sorted.length * 0.85);
  const trainSet = sorted.slice(0, trainEnd);
  const valSet = sorted.slice(trainEnd, valEnd);
  const testSet = sorted.slice(valEnd);
  const cutoffIso = trainSet[trainSet.length - 1].effectiveDateIso;

  const artifact = fitHedonicRidgeModel({
    assetCategory: params.assetCategory,
    trainRecords: trainSet,
    valRecords: valSet,
    lambda: params.lambda ?? 1.0,
    minLocalityRecordsOverride: params.minLocalityRecordsOverride,
  });

  const absPctErrors: number[] = [];
  const signedPctErrors: number[] = [];
  let in10 = 0;
  let in20 = 0;
  let in80 = 0;
  let in90 = 0;
  const byLoc: Record<string, number[]> = {};
  const byBand: Record<string, number[]> = {};

  for (const t of testSet) {
    const pred = predictWithHedonicRidge({
      artifact,
      subject: {
        assetCategory: t.assetCategory,
        localitySlug: t.localitySlug,
        areaSqFt: t.areaSqFt,
        propertyAgeYears: t.propertyAgeYears,
        floorNo: t.floorNo,
        parkingCount: t.parkingCount,
      },
      referencePool: trainSet,
    });
    if (pred.status !== 'PREDICTED' || pred.predictedTotalRupees === null) continue;

    const actual = t.totalAmountRupees;
    const signedErr = ((pred.predictedTotalRupees - actual) / actual) * 100;
    const absErr = Math.abs(signedErr);
    absPctErrors.push(absErr);
    signedPctErrors.push(signedErr);
    if (absErr <= 10) in10++;
    if (absErr <= 20) in20++;
    if (pred.interval80MinRupees !== null && pred.interval80MaxRupees !== null && actual >= pred.interval80MinRupees && actual <= pred.interval80MaxRupees) {
      in80++;
    }
    if (pred.interval90MinRupees !== null && pred.interval90MaxRupees !== null && actual >= pred.interval90MinRupees && actual <= pred.interval90MaxRupees) {
      in90++;
    }

    if (!byLoc[t.localitySlug]) byLoc[t.localitySlug] = [];
    byLoc[t.localitySlug].push(absErr);

    const band = actual >= 20000000 ? 'OVER_2CR' : actual >= 7500000 ? '75L_TO_2CR' : 'UNDER_75L';
    if (!byBand[band]) byBand[band] = [];
    byBand[band].push(absErr);
  }

  const evalCount = absPctErrors.length;
  const mdapePct = evalCount > 0 ? Number(median(absPctErrors).toFixed(2)) : null;
  const mpePct = evalCount > 0 ? Number(median(signedPctErrors).toFixed(2)) : null;
  const within10Pct = evalCount > 0 ? Number(((in10 / evalCount) * 100).toFixed(1)) : null;
  const within20Pct = evalCount > 0 ? Number(((in20 / evalCount) * 100).toFixed(1)) : null;
  const coverage80Pct = evalCount > 0 ? Number(((in80 / evalCount) * 100).toFixed(1)) : null;
  const coverage90Pct = evalCount > 0 ? Number(((in90 / evalCount) * 100).toFixed(1)) : null;

  const metricsByLocality: Record<string, { count: number; mdapePct: number }> = {};
  for (const [k, v] of Object.entries(byLoc)) {
    metricsByLocality[k] = { count: v.length, mdapePct: Number(median(v).toFixed(2)) };
  }
  const metricsByPriceBand: Record<string, { count: number; mdapePct: number }> = {};
  for (const [k, v] of Object.entries(byBand)) {
    metricsByPriceBand[k] = { count: v.length, mdapePct: Number(median(v).toFixed(2)) };
  }

  // Production Promotion Readiness Gate (Section 6)
  const volumeMet = trainSet.length >= gate.minVerifiedTrainRecords && evalCount >= gate.minHoldoutRecords;
  const accuracyMet =
    mdapePct !== null &&
    within20Pct !== null &&
    mdapePct <= gate.maxAllowedMdapePct &&
    within20Pct >= gate.minWithin20Pct;
  const readinessPassed = volumeMet && accuracyMet;

  const readinessNotes = readinessPassed
    ? 'All empirical volume and out-of-time accuracy gates passed; eligible for Champion promotion.'
    : `SHADOW MODE ONLY: volume gate (${trainSet.length}/${gate.minVerifiedTrainRecords} train, ${evalCount}/${gate.minHoldoutRecords} holdout) or accuracy gate not yet satisfied.`;

  const artifactSha256 = crypto.createHash('sha256').update(JSON.stringify(artifact)).digest('hex');

  return {
    status: 'COMPLETED',
    assetCategory: params.assetCategory,
    city: params.city,
    modelFamily: 'HEDONIC_RIDGE',
    datasetSnapshotSha256: snapshotHash,
    temporalCutoffDateIso: cutoffIso,
    trainCount: trainSet.length,
    valCount: valSet.length,
    testCount: evalCount,
    mdapePct,
    mpePct,
    within10Pct,
    within20Pct,
    coverage80Pct,
    coverage90Pct,
    metricsByLocality,
    metricsByPriceBand,
    readinessPassed,
    readinessNotes,
    artifact,
    artifactSha256,
  };
}

/** Population Stability Index (PSI) for market & feature drift monitoring (PSI > 0.20 = significant drift). */
export function computePsi(baselineValues: number[], currentValues: number[], bins = 5): number {
  if (baselineValues.length < 5 || currentValues.length < 5) return 0;
  const sorted = [...baselineValues].sort((a, b) => a - b);
  const edges: number[] = [];
  for (let i = 1; i < bins; i++) {
    edges.push(sorted[Math.floor((i * sorted.length) / bins)]);
  }
  const bucket = (vals: number[]) => {
    const counts = Array(bins).fill(0);
    for (const v of vals) {
      let bIdx = edges.findIndex((e) => v <= e);
      if (bIdx === -1) bIdx = bins - 1;
      counts[bIdx]++;
    }
    return counts.map((c) => Math.max(0.0001, c / vals.length));
  };
  const p = bucket(baselineValues);
  const q = bucket(currentValues);
  let psi = 0;
  for (let i = 0; i < bins; i++) {
    psi += (q[i] - p[i]) * Math.log(q[i] / p[i]);
  }
  return Number(psi.toFixed(4));
}
