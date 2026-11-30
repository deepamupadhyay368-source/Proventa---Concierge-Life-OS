/**
 * PROVENTA — Stage 4 Workstream D: AVM Training Data Preparation,
 * Geospatial Consistency, Dataset Lineage Versioning & Readiness Reporting.
 *
 * Prepares the existing AVM architecture for genuine Gujarat registered
 * transaction data without EVER fabricating transactions or claiming
 * empirical predictive accuracy from synthetic fixtures, asking prices,
 * or Jantri guidance rates.
 */

import crypto from 'node:crypto';
import type { AvmCleanRecord } from '@/lib/avm/data-pipeline';

export interface AvmDatasetPreparationResult {
  datasetVersionId: string;
  datasetLineageSha256: string;
  preparedAtIso: string;
  city: string;
  totalInputCount: number;
  eligibleRegisteredCount: number;
  rejectedNonGroundTruthCount: number;
  duplicateCount: number;
  geospatialOutOfBoundsCount: number;
  outlierQuarantinedCount: number;
  cleanReadyRecords: AvmCleanRecord[];
  distinctLocalitiesCount: number;
  temporalSpanDays: number;
  readyForTraining: boolean;
  recommendedModelDeploymentMode: 'SHADOW_OR_ABSTAIN_ONLY';
  autonomousPromotionBlocked: true;
  readinessBlockers: string[];
}

// Ahmedabad / Gandhinagar / GIFT City geographic envelope
const AHMEDABAD_GEO_BOUNDS = {
  minLat: 22.85,
  maxLat: 23.35,
  minLng: 72.35,
  maxLng: 72.85,
};

function median(vals: number[]): number {
  if (vals.length === 0) return 0;
  const s = [...vals].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[m - 1] + s[m]) / 2 : s[m];
}

export interface AvmPrepCandidateRecord extends AvmCleanRecord {
  latitude?: number | null;
  longitude?: number | null;
}

export function prepareGujaratAvmDataset(params: {
  city: string;
  records: AvmPrepCandidateRecord[];
  minTotalRecords?: number;
  minDistinctLocalities?: number;
  minTemporalSpanDays?: number;
}): AvmDatasetPreparationResult {
  const minTotal = params.minTotalRecords ?? 50;
  const minLocs = params.minDistinctLocalities ?? 3;
  const minSpan = params.minTemporalSpanDays ?? 90;

  let rejectedNonGroundTruthCount = 0;
  let duplicateCount = 0;
  let geospatialOutOfBoundsCount = 0;
  let outlierQuarantinedCount = 0;

  const seenHashes = new Set<string>();
  const prelimEligible: AvmPrepCandidateRecord[] = [];

  for (const r of params.records) {
    // 1. Strict registered-transaction ground-truth eligibility check
    const isEligible =
      r.priceType === 'REGISTERED_TRANSACTION' &&
      r.verificationStatus === 'VERIFIED' &&
      r.licensingStatus === 'AUTHORISED_FOR_ML' &&
      r.mlTrainingConsent === true &&
      r.city.toLowerCase() === params.city.toLowerCase() &&
      r.areaSqFt >= 150 &&
      r.unitRatePerSqFtRupees >= 500;

    if (!isEligible) {
      rejectedNonGroundTruthCount += 1;
      continue;
    }

    // 2. Duplicate transaction detection
    if (seenHashes.has(r.canonicalPropertyHash)) {
      duplicateCount += 1;
      continue;
    }
    seenHashes.add(r.canonicalPropertyHash);

    // 3. Geospatial bounding-box consistency check (Ahmedabad / Gandhinagar)
    if (
      r.latitude !== undefined &&
      r.latitude !== null &&
      r.longitude !== undefined &&
      r.longitude !== null &&
      params.city.toLowerCase() === 'ahmedabad'
    ) {
      const inBounds =
        r.latitude >= AHMEDABAD_GEO_BOUNDS.minLat &&
        r.latitude <= AHMEDABAD_GEO_BOUNDS.maxLat &&
        r.longitude >= AHMEDABAD_GEO_BOUNDS.minLng &&
        r.longitude <= AHMEDABAD_GEO_BOUNDS.maxLng;
      if (!inBounds) {
        geospatialOutOfBoundsCount += 1;
        continue;
      }
    }

    prelimEligible.push(r);
  }

  // 4. Locality-stratified MAD outlier quarantine (quarantine > 3.5 * MAD, never silently delete source)
  const byLoc = new Map<string, number[]>();
  for (const r of prelimEligible) {
    const arr = byLoc.get(r.localitySlug) || [];
    arr.push(r.unitRatePerSqFtRupees);
    byLoc.set(r.localitySlug, arr);
  }

  const cleanReadyRecords: AvmCleanRecord[] = [];
  for (const r of prelimEligible) {
    const rates = byLoc.get(r.localitySlug) || [];
    if (rates.length >= 4) {
      const med = median(rates);
      const mad = median(rates.map((v) => Math.abs(v - med)));
      if (mad > 0 && Math.abs(r.unitRatePerSqFtRupees - med) > 3.5 * mad) {
        outlierQuarantinedCount += 1;
        continue;
      }
    }
    cleanReadyRecords.push(r);
  }

  const distinctLocalitiesCount = new Set(cleanReadyRecords.map((r) => r.localitySlug)).size;
  const timestamps = cleanReadyRecords
    .map((r) => Date.parse(r.effectiveDateIso))
    .filter((t) => !Number.isNaN(t))
    .sort((a, b) => a - b);
  const temporalSpanDays =
    timestamps.length >= 2
      ? Math.round((timestamps[timestamps.length - 1] - timestamps[0]) / (1000 * 60 * 60 * 24))
      : 0;

  const lineageSha256 = crypto
    .createHash('sha256')
    .update(
      JSON.stringify(
        cleanReadyRecords
          .map((r) => ({ h: r.canonicalPropertyHash, d: r.effectiveDateIso, p: r.unitRatePerSqFtRupees }))
          .sort((a, b) => a.h.localeCompare(b.h))
      )
    )
    .digest('hex');

  const blockers: string[] = [];
  if (cleanReadyRecords.length < minTotal) {
    blockers.push(
      `Insufficient verified registered transactions (${cleanReadyRecords.length} available < ${minTotal} minimum required).`
    );
  }
  if (distinctLocalitiesCount < minLocs) {
    blockers.push(
      `Insufficient locality diversity for Leave-Locality-Out geographic holdout (${distinctLocalitiesCount} localities < ${minLocs} minimum).`
    );
  }
  if (temporalSpanDays < minSpan) {
    blockers.push(
      `Insufficient temporal coverage for leak-free walk-forward holdout (${temporalSpanDays} days < ${minSpan} days minimum).`
    );
  }

  return {
    datasetVersionId: `avm-ds-${params.city.toLowerCase()}-${lineageSha256.slice(0, 12)}`,
    datasetLineageSha256: lineageSha256,
    preparedAtIso: new Date().toISOString(),
    city: params.city,
    totalInputCount: params.records.length,
    eligibleRegisteredCount: prelimEligible.length,
    rejectedNonGroundTruthCount,
    duplicateCount,
    geospatialOutOfBoundsCount,
    outlierQuarantinedCount,
    cleanReadyRecords,
    distinctLocalitiesCount,
    temporalSpanDays,
    readyForTraining: blockers.length === 0,
    recommendedModelDeploymentMode: 'SHADOW_OR_ABSTAIN_ONLY',
    autonomousPromotionBlocked: true,
    readinessBlockers: blockers,
  };
}
