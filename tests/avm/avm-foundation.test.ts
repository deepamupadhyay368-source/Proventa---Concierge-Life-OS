import { describe, it, expect } from 'vitest';
import {
  prepareAvmDataset,
  filterEligibleGroundTruth,
  type AvmObservationInput,
} from '../../src/lib/avm/data-pipeline';
import { fitHedonicRidgeModel, predictWithHedonicRidge } from '../../src/lib/avm/hedonic-ridge-model';
import { executeWalkForwardTrainingRun, computePsi } from '../../src/lib/avm/training-runner';
import { bridgeAvmToValuationEngine } from '../../src/lib/avm/valuation-bridge';

function makeSampleRecords(count: number): AvmObservationInput[] {
  const out: AvmObservationInput[] = [];
  for (let i = 0; i < count; i++) {
    const loc = i % 2 === 0 ? 'south-bopal' : 'shela';
    const baseRate = loc === 'south-bopal' ? 6800 : 5900;
    const area = 1000 + (i % 5) * 150;
    const age = i % 8;
    const rate = baseRate - age * 80 + (i % 3) * 100;
    const date = new Date(Date.UTC(2025, Math.floor(i / 4) % 12, 1 + (i % 25)));
    out.push({
      id: `rec-${i}`,
      deedRegistrationNo: `AHM/2025/${1000 + i}`,
      assetCategory: 'RESIDENTIAL_APARTMENT',
      priceType: 'REGISTERED_TRANSACTION',
      city: 'Ahmedabad',
      localitySlug: loc,
      carpetAreaSqFt: area,
      originalAreaValue: area,
      originalAreaUnit: 'SQ_FT',
      areaDefinition: 'CARPET',
      bhk: 3,
      floorNo: (i % 10) + 1,
      totalFloors: 14,
      propertyAgeYears: age,
      parkingCount: 1,
      totalAmountRupees: area * rate,
      jantriReferenceRupees: area * 3200,
      sourceId: 'licensed-igr-feed',
      effectiveDate: date.toISOString(),
      dataClassification: 'VERIFIED_TRANSACTION',
      verificationStatus: 'VERIFIED',
      licensingStatus: 'AUTHORISED_FOR_ML',
      mlTrainingConsent: true,
    });
  }
  return out;
}

describe('PROVENTA AVM Training Architecture — Phase A Foundation Suite', () => {
  it('1. Strictly rejects asking listings, Jantri, unverified, unlicensed, unconsented, and outlier records from sale ground truth', () => {
    const base = makeSampleRecords(6);
    const polluted: AvmObservationInput[] = [
      ...base,
      { ...base[0], deedRegistrationNo: 'ASK-1', priceType: 'ASKING_LISTING' },
      { ...base[0], deedRegistrationNo: 'JAN-1', priceType: 'GOVT_GUIDANCE_JANTRI' },
      { ...base[0], deedRegistrationNo: 'UNV-1', verificationStatus: 'UNVERIFIED' },
      { ...base[0], deedRegistrationNo: 'UNL-1', licensingStatus: 'DISPLAY_ONLY' },
      { ...base[0], deedRegistrationNo: 'NOC-1', mlTrainingConsent: false },
      { ...base[0], deedRegistrationNo: 'OUT-1', totalAmountRupees: 500000 }, // < 40% of Jantri floor -> quarantined outlier!
    ];

    const cleaned = prepareAvmDataset(polluted);
    const { eligible, rejectedReasons } = filterEligibleGroundTruth(cleaned, 'SALE_PRICE');
    expect(eligible).toHaveLength(6);
    expect(rejectedReasons['DISALLOWED_PRICE_TYPE:ASKING_LISTING']).toBe(1);
    expect(rejectedReasons['DISALLOWED_PRICE_TYPE:GOVT_GUIDANCE_JANTRI']).toBe(1);
    expect(rejectedReasons['UNVERIFIED:UNVERIFIED']).toBe(1);
    expect(rejectedReasons['UNLICENSED:DISPLAY_ONLY']).toBe(1);
    expect(rejectedReasons['MISSING_ML_CONSENT']).toBe(1);
    expect(rejectedReasons['QUARANTINED_OUTLIER']).toBe(1);
  });

  it('2. Deduplicates identical deed registrations deterministically', () => {
    const sample = makeSampleRecords(3);
    const withDupes = [...sample, sample[0], sample[1]];
    const cleaned = prepareAvmDataset(withDupes);
    expect(cleaned).toHaveLength(3);
  });

  it('3. Fits genuine Hedonic Ridge model with conformal intervals and enforces OOD & permanent asset abstention', () => {
    const cleaned = prepareAvmDataset(makeSampleRecords(30));
    const artifact = fitHedonicRidgeModel({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      trainRecords: cleaned.slice(0, 22),
      valRecords: cleaned.slice(22),
      minLocalityRecordsOverride: 3,
    });

    const pred = predictWithHedonicRidge({
      artifact,
      subject: {
        assetCategory: 'RESIDENTIAL_APARTMENT',
        localitySlug: 'south-bopal',
        areaSqFt: 1200,
        propertyAgeYears: 3,
        floorNo: 5,
        parkingCount: 1,
      },
      referencePool: cleaned.slice(0, 22),
    });
    expect(pred.status).toBe('PREDICTED');
    expect(pred.predictedTotalRupees).toBeGreaterThan(5000000);
    expect(pred.interval80MinRupees!).toBeLessThan(pred.predictedTotalRupees!);
    expect(pred.interval80MaxRupees!).toBeGreaterThan(pred.predictedTotalRupees!);
    expect(pred.featureContributions.length).toBeGreaterThan(0);

    // Unseen locality -> OOD ABSTAINED
    const oodLoc = predictWithHedonicRidge({
      artifact,
      subject: {
        assetCategory: 'RESIDENTIAL_APARTMENT',
        localitySlug: 'unseen-micro-market',
        areaSqFt: 1200,
        propertyAgeYears: 3,
        floorNo: 5,
        parkingCount: 1,
      },
    });
    expect(oodLoc.status).toBe('ABSTAINED');
    expect(oodLoc.abstentionReason).toMatch(/Out-of-distribution locality/i);

    // Permanent ML abstention for Agricultural Land
    const agri = predictWithHedonicRidge({
      artifact,
      subject: {
        assetCategory: 'AGRICULTURAL_LAND',
        localitySlug: 'south-bopal',
        areaSqFt: 1200,
        propertyAgeYears: 0,
        floorNo: null,
        parkingCount: null,
      },
    });
    expect(agri.status).toBe('ABSTAINED');
    expect(agri.abstentionReason).toMatch(/Permanent ML abstention/i);
  });

  it('4. Walk-forward training enforces temporal split, readiness gate (SHADOW on small N), and PSI drift detection', () => {
    const cleaned = prepareAvmDataset(makeSampleRecords(36));
    const run = executeWalkForwardTrainingRun({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      city: 'Ahmedabad',
      records: cleaned,
      minLocalityRecordsOverride: 3,
    });
    expect(run.status).toBe('COMPLETED');
    expect(run.mdapePct).not.toBeNull();
    expect(run.within20Pct).not.toBeNull();
    // 36 records < 2,500 production readiness gate -> MUST NOT pass readiness!
    expect(run.readinessPassed).toBe(false);
    expect(run.readinessNotes).toMatch(/SHADOW MODE ONLY/i);

    // PSI drift: identical distributions -> ~0; shifted distribution -> > 0.20
    const baseDist = Array.from({ length: 50 }, (_, i) => 5000 + i * 20);
    const shiftedDist = Array.from({ length: 50 }, (_, i) => 9500 + i * 20);
    expect(computePsi(baseDist, baseDist)).toBeLessThan(0.05);
    expect(computePsi(baseDist, shiftedDist)).toBeGreaterThan(0.2);
  });

  it('5. Valuation Engine integration bridge enforces <= 25% weight cap, 0% on SHADOW/ABSTAINED, and comp deduplication', () => {
    const samplePred = {
      status: 'PREDICTED' as const,
      abstentionReason: null,
      predictedTotalRupees: 8500000,
      predictedRatePerSqFtRupees: 7083,
      interval80MinRupees: 7800000,
      interval80MaxRupees: 9200000,
      interval90MinRupees: 7400000,
      interval90MaxRupees: 9600000,
      featureContributions: [{ feature: 'locality_log_baseline', effectPct: 12.5 }],
      nearestComparableIds: ['rec-1', 'rec-2', 'rec-3'],
    };

    const shadow = bridgeAvmToValuationEngine({
      modelStatus: 'SHADOW',
      prediction: samplePred,
      requestedWeightPct: 40,
      engine1ComparableIds: ['rec-1'],
    });
    expect(shadow.appliedReconciliationWeightPct).toBe(0);
    expect(shadow.mode).toBe('SHADOW_ZERO_WEIGHT');
    expect(shadow.deduplicatedComparableIds).toEqual(['rec-2', 'rec-3']);

    const active = bridgeAvmToValuationEngine({
      modelStatus: 'ACTIVE',
      prediction: samplePred,
      requestedWeightPct: 60, // Requested 60% MUST be capped at 25%
      engine1ComparableIds: ['rec-1'],
    });
    expect(active.appliedReconciliationWeightPct).toBe(25);
    expect(active.mode).toBe('ACTIVE_SUPPORTING');
  });
});
