/**
 * PROVENTA — AVM Data Hygiene, Deduplication, Outlier Quarantine & Strict Ground-Truth Filter
 *
 * Rules:
 * - Strictly separates REGISTERED_TRANSACTION vs ASKING_LISTING vs GOVT_GUIDANCE_JANTRI vs CONTRACTUAL_RENT.
 * - Never allows asking prices, Jantri, unverified, unlicensed, or unconsented records into ground-truth training.
 * - Quarantines outliers via locality-stratified MAD and sub-40%-Jantri clerical/distressed-deed checks (never silently deletes).
 */

import crypto from 'node:crypto';
import type {
  AvmAssetCategory,
  AvmLicensingStatus,
  AvmPriceType,
  AvmVerificationStatus,
} from './types';

export interface AvmObservationInput {
  id?: string;
  deedRegistrationNo?: string | null;
  reraId?: string | null;
  projectName?: string | null;
  assetCategory: AvmAssetCategory;
  priceType: AvmPriceType;
  city: string;
  localitySlug: string;
  carpetAreaSqFt?: number | null;
  builtUpAreaSqFt?: number | null;
  plotAreaSqFt?: number | null;
  originalAreaValue: number;
  originalAreaUnit: string;
  areaDefinition: string;
  bhk?: number | null;
  floorNo?: number | null;
  totalFloors?: number | null;
  propertyAgeYears?: number | null;
  conditionGrade?: string | null;
  parkingCount?: number | null;
  totalAmountRupees: number;
  jantriReferenceRupees?: number | null;
  sourceId: string;
  effectiveDate: string; // ISO
  dataClassification: string;
  verificationStatus: AvmVerificationStatus;
  licensingStatus: AvmLicensingStatus;
  mlTrainingConsent: boolean;
}

export interface AvmCleanRecord {
  id: string;
  canonicalPropertyHash: string;
  assetCategory: AvmAssetCategory;
  priceType: AvmPriceType;
  city: string;
  localitySlug: string;
  areaSqFt: number;
  areaDefinition: string;
  bhk: number | null;
  floorNo: number | null;
  totalFloors: number | null;
  propertyAgeYears: number | null;
  parkingCount: number | null;
  totalAmountRupees: number;
  unitRatePerSqFtRupees: number;
  jantriReferenceRupees: number | null;
  effectiveDateIso: string;
  sourceId: string;
  verificationStatus: AvmVerificationStatus;
  licensingStatus: AvmLicensingStatus;
  mlTrainingConsent: boolean;
  dataQualityScore: number;
  isOutlier: boolean;
  outlierReason: string | null;
}

export function computeCanonicalPropertyHash(input: AvmObservationInput): string {
  const keyParts = input.deedRegistrationNo
    ? ['DEED', input.city.toLowerCase(), input.deedRegistrationNo.trim().toUpperCase()]
    : [
        'OBS',
        input.priceType,
        input.assetCategory,
        input.city.toLowerCase(),
        input.localitySlug.toLowerCase(),
        (input.projectName || 'NA').trim().toLowerCase(),
        String(Math.round(input.originalAreaValue)),
        input.effectiveDate.slice(0, 10),
        String(Math.round(input.totalAmountRupees)),
      ];
  return crypto.createHash('sha256').update(keyParts.join('|')).digest('hex');
}

export function computeDataQualityScore(input: AvmObservationInput): number {
  let score = 0;
  if (input.verificationStatus === 'VERIFIED') score += 35;
  else if (input.verificationStatus === 'PENDING') score += 15;

  if (input.licensingStatus === 'AUTHORISED_FOR_ML') score += 20;
  if (input.mlTrainingConsent) score += 10;
  if (input.deedRegistrationNo) score += 10;
  if (input.carpetAreaSqFt && input.carpetAreaSqFt > 0) score += 10;
  if (input.propertyAgeYears !== null && input.propertyAgeYears !== undefined) score += 5;
  if (input.floorNo !== null && input.floorNo !== undefined) score += 5;
  if (input.reraId || input.projectName) score += 5;
  return Math.min(100, score);
}

function median(vals: number[]): number {
  if (vals.length === 0) return 0;
  const s = [...vals].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[m - 1] + s[m]) / 2 : s[m];
}

/**
 * Deduplicates observations, computes unit rates & quality scores, and flags
 * clerical/distressed outliers via locality-stratified MAD + sub-40% Jantri check.
 */
export function prepareAvmDataset(rawInputs: AvmObservationInput[]): AvmCleanRecord[] {
  const seen = new Set<string>();
  const records: AvmCleanRecord[] = [];

  for (const inp of rawInputs) {
    const areaSqFt = inp.carpetAreaSqFt || inp.builtUpAreaSqFt || inp.plotAreaSqFt || inp.originalAreaValue;
    if (!Number.isFinite(areaSqFt) || areaSqFt <= 0 || !Number.isFinite(inp.totalAmountRupees) || inp.totalAmountRupees <= 0) {
      continue;
    }
    const hash = computeCanonicalPropertyHash(inp);
    if (seen.has(hash)) continue;
    seen.add(hash);

    const unitRate = inp.totalAmountRupees / areaSqFt;
    let isOutlier = false;
    let outlierReason: string | null = null;

    // Clerical / distressed family-transfer check: registered consideration < 40% of Jantri floor
    if (
      inp.priceType === 'REGISTERED_TRANSACTION' &&
      inp.jantriReferenceRupees &&
      inp.jantriReferenceRupees > 0 &&
      inp.totalAmountRupees < inp.jantriReferenceRupees * 0.4
    ) {
      isOutlier = true;
      outlierReason = 'Consideration below 40% of Gujarat Jantri floor (suspected clerical error or non-arms-length family transfer).';
    }

    records.push({
      id: inp.id || hash.slice(0, 16),
      canonicalPropertyHash: hash,
      assetCategory: inp.assetCategory,
      priceType: inp.priceType,
      city: inp.city,
      localitySlug: inp.localitySlug.toLowerCase(),
      areaSqFt,
      areaDefinition: inp.areaDefinition,
      bhk: inp.bhk ?? null,
      floorNo: inp.floorNo ?? null,
      totalFloors: inp.totalFloors ?? null,
      propertyAgeYears: inp.propertyAgeYears ?? null,
      parkingCount: inp.parkingCount ?? null,
      totalAmountRupees: inp.totalAmountRupees,
      unitRatePerSqFtRupees: Number(unitRate.toFixed(2)),
      jantriReferenceRupees: inp.jantriReferenceRupees ?? null,
      effectiveDateIso: inp.effectiveDate,
      sourceId: inp.sourceId,
      verificationStatus: inp.verificationStatus,
      licensingStatus: inp.licensingStatus,
      mlTrainingConsent: inp.mlTrainingConsent,
      dataQualityScore: computeDataQualityScore(inp),
      isOutlier,
      outlierReason,
    });
  }

  // Locality-stratified MAD outlier quarantine (modified Z-score > 3.5)
  const byLocality = new Map<string, AvmCleanRecord[]>();
  for (const r of records) {
    const key = `${r.assetCategory}|${r.priceType}|${r.localitySlug}`;
    const arr = byLocality.get(key) ?? [];
    arr.push(r);
    byLocality.set(key, arr);
  }

  for (const group of Array.from(byLocality.values())) {
    if (group.length < 5) continue;
    const rates = group.map((g) => g.unitRatePerSqFtRupees);
    const med = median(rates);
    const mad = median(rates.map((r) => Math.abs(r - med)));
    if (mad <= 0) continue;
    for (const rec of group) {
      const modZ = (0.6745 * Math.abs(rec.unitRatePerSqFtRupees - med)) / mad;
      if (modZ > 3.5 && !rec.isOutlier) {
        rec.isOutlier = true;
        rec.outlierReason = `Locality-stratified MAD outlier (modified Z=${modZ.toFixed(2)} vs median INR ${Math.round(med)}/sq.ft).`;
      }
    }
  }

  return records;
}

/**
 * Strict Ground-Truth Eligibility Filter:
 * - Sale models accept ONLY REGISTERED_TRANSACTION (NEVER ASKING_LISTING or GOVT_GUIDANCE_JANTRI).
 * - Rental models accept ONLY CONTRACTUAL_RENT (NEVER ASKING_RENT).
 * - Requires VERIFIED + AUTHORISED_FOR_ML + mlTrainingConsent + non-outlier.
 */
export function filterEligibleGroundTruth(
  records: AvmCleanRecord[],
  targetType: 'SALE_PRICE' | 'RENTAL_RATE'
): { eligible: AvmCleanRecord[]; rejectedReasons: Record<string, number> } {
  const requiredPriceType: AvmPriceType =
    targetType === 'SALE_PRICE' ? 'REGISTERED_TRANSACTION' : 'CONTRACTUAL_RENT';
  const eligible: AvmCleanRecord[] = [];
  const rejectedReasons: Record<string, number> = {};

  const bump = (reason: string) => {
    rejectedReasons[reason] = (rejectedReasons[reason] ?? 0) + 1;
  };

  for (const r of records) {
    if (r.priceType !== requiredPriceType) {
      bump(`DISALLOWED_PRICE_TYPE:${r.priceType}`);
      continue;
    }
    if (r.verificationStatus !== 'VERIFIED') {
      bump(`UNVERIFIED:${r.verificationStatus}`);
      continue;
    }
    if (r.licensingStatus !== 'AUTHORISED_FOR_ML') {
      bump(`UNLICENSED:${r.licensingStatus}`);
      continue;
    }
    if (!r.mlTrainingConsent) {
      bump('MISSING_ML_CONSENT');
      continue;
    }
    if (r.isOutlier) {
      bump('QUARANTINED_OUTLIER');
      continue;
    }
    eligible.push(r);
  }

  return { eligible, rejectedReasons };
}
