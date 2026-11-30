import { describe, expect, it } from 'vitest';
import {
  evaluateConstructionQuality,
  type ConstructionItemInput,
} from '@/lib/valuation-intelligence/construction-quality-engine';
import {
  detectAvmModelDrift,
  evaluateAvmModelFamilies,
} from '@/lib/avm/multi-model-evaluator';
import type { AvmCleanRecord } from '@/lib/avm/data-pipeline';
import { resolveCanonicalEntity } from '@/lib/shared-intelligence/entity-resolver';
import { validateProvenanceRecord } from '@/lib/shared-intelligence/evidence-registry';
import {
  buildUnifiedPropertyIntelligenceReport,
  evaluateControlledRiskToValuation,
} from '@/lib/shared-intelligence/risk-valuation-bridge';

function makeAhmedabadAptRecord(idx: number, overrides: Partial<AvmCleanRecord> = {}): AvmCleanRecord {
  const localities = ['bodakdev', 'sg-highway', 'shela', 'bopal'];
  const loc = localities[idx % localities.length];
  const baseRate = loc === 'bodakdev' ? 9200 : loc === 'sg-highway' ? 8400 : loc === 'shela' ? 6200 : 5800;
  const area = 1100 + (idx % 6) * 180;
  const age = (idx % 10) + 1;
  const floor = (idx % 12) + 1;
  const rate = Math.round(baseRate * (1 - age * 0.008) * (1 + floor * 0.004));
  const month = String((idx % 11) + 1).padStart(2, '0');
  const day = String((idx % 26) + 1).padStart(2, '0');
  const year = idx < 18 ? '2025' : '2026';

  return {
    id: `rec-${idx}`,
    canonicalPropertyHash: `hash-${idx}`,
    assetCategory: 'RESIDENTIAL_APARTMENT',
    priceType: 'REGISTERED_TRANSACTION',
    city: 'Ahmedabad',
    localitySlug: loc,
    areaSqFt: area,
    areaDefinition: 'CARPET_AREA',
    bhk: 3,
    floorNo: floor,
    totalFloors: 14,
    propertyAgeYears: age,
    parkingCount: 1,
    totalAmountRupees: rate * area,
    unitRatePerSqFtRupees: rate,
    jantriReferenceRupees: Math.round(rate * area * 0.65),
    sourceId: 'gujarat-igr-verified',
    effectiveDateIso: `${year}-${month}-${day}T00:00:00.000Z`,
    verificationStatus: 'VERIFIED',
    licensingStatus: 'AUTHORISED_FOR_ML',
    mlTrainingConsent: true,
    dataQualityScore: 0.95,
    isOutlier: false,
    outlierReason: null,
    ...overrides,
  };
}

describe('Workstream A — Construction Quality & Material Intelligence (2E)', () => {
  it('enforces specified-vs-installed invariant: BOQ, invoice, or photograph alone NEVER proves installed structural quality', () => {
    const items: ConstructionItemInput[] = [
      {
        id: 'c1',
        system: 'CONCRETE_CEMENT_REINFORCEMENT',
        componentName: 'RCC Columns M35 Concrete & Fe550D TMT',
        isStructuralCritical: true,
        specifiedMaterialOrGrade: 'M35 Ready-Mix + Fe550D TMT',
        claimedInstalledMaterial: 'M35 Ready-Mix',
        evidenceClass: 'DOCUMENT_SUPPORTED',
        sourceArtifactKind: 'BOQ_OR_TENDER_SPEC',
        evidenceReference: 'BOQ-SEC-03',
        inspectionDateIso: '2026-10-01',
      },
      {
        id: 'c2',
        system: 'FOUNDATION_STRUCTURAL',
        componentName: 'Pile Foundation Raft',
        isStructuralCritical: true,
        specifiedMaterialOrGrade: 'M40 Pile Cap',
        claimedInstalledMaterial: 'M40 Pile Cap',
        evidenceClass: 'VISUALLY_OBSERVED',
        sourceArtifactKind: 'SITE_PHOTOGRAPH',
        evidenceReference: 'PHOTO-009',
        inspectionDateIso: '2026-10-02',
      },
      {
        id: 'c3',
        system: 'WATERPROOFING_MASONRY_FACADE',
        componentName: 'Terrace Crystalline Waterproofing',
        isStructuralCritical: false,
        specifiedMaterialOrGrade: '2-Coat Polymer Waterproofing',
        claimedInstalledMaterial: '2-Coat Polymer',
        evidenceClass: 'DEVELOPER_DECLARED',
        sourceArtifactKind: 'DEVELOPER_BROCHURE',
        evidenceReference: 'BROCHURE-P14',
        inspectionDateIso: null,
        documentedRemediationCostRupees: 450000,
        remediationBasisNote: 'Independent waterproofing consultant estimate for terrace re-treatment.',
      },
      {
        id: 'c4',
        system: 'FLOORING_FINISHES_FITTINGS',
        componentName: 'Living Room Vitrified Flooring',
        isStructuralCritical: false,
        specifiedMaterialOrGrade: '1200x1200mm Double-Charge Vitrified',
        claimedInstalledMaterial: '1200x1200mm Double-Charge Vitrified',
        evidenceClass: 'TRANSACTION_VERIFIED',
        sourceArtifactKind: 'REGISTERED_SPEC_ANNEXURE',
        evidenceReference: 'SALE-DEED-ANN-B',
        inspectionDateIso: '2026-10-10',
      },
      {
        id: 'c5',
        system: 'MEP_FIRE_LIFTS_HVAC',
        componentName: 'Fire Sprinkler & Hydrant System',
        isStructuralCritical: true,
        specifiedMaterialOrGrade: 'IS-15105 Compliant',
        claimedInstalledMaterial: 'IS-15105 Compliant',
        evidenceClass: 'INDEPENDENTLY_TESTED',
        sourceArtifactKind: 'NABL_LAB_TEST_REPORT',
        evidenceReference: 'NABL-FIRE-2026-88',
        inspectionDateIso: '2026-10-15',
      },
    ];

    const res = evaluateConstructionQuality(items);

    expect(res.items.find((i) => i.id === 'c1')?.proofOfInstalledQuality).toBe(false);
    expect(res.items.find((i) => i.id === 'c1')?.specifiedVsInstalledWarning).toContain('does NOT prove installed structural quality');
    expect(res.items.find((i) => i.id === 'c2')?.proofOfInstalledQuality).toBe(false);
    expect(res.items.find((i) => i.id === 'c5')?.proofOfInstalledQuality).toBe(true);
    expect(res.installedStructuralProofEstablished).toBe(false);
    expect(res.lifecycleCostImpact.arbitraryDiscountApplied).toBe(false);
    expect(res.lifecycleCostImpact.documentedImmediateRemediationRupees).toBe(450000);
    expect(res.systemSummaries).toHaveLength(5);
  });
});

describe('Workstream A — Multi-Model AVM, Geographic/Temporal Holdout & Drift (2D)', () => {
  it('evaluates all 4 model families, excludes asking/Jantri labels, and blocks autonomous promotion', () => {
    const verifiedRecords = Array.from({ length: 32 }, (_, i) => makeAhmedabadAptRecord(i));
    const askingRecords = Array.from({ length: 6 }, (_, i) =>
      makeAhmedabadAptRecord(100 + i, { priceType: 'ASKING_LISTING', unitRatePerSqFtRupees: 16500 })
    );
    const jantriRecords = Array.from({ length: 4 }, (_, i) =>
      makeAhmedabadAptRecord(200 + i, { priceType: 'GOVT_GUIDANCE_JANTRI', unitRatePerSqFtRupees: 3500 })
    );

    const board = evaluateAvmModelFamilies({
      city: 'Ahmedabad',
      records: [...verifiedRecords, ...askingRecords, ...jantriRecords],
    });

    expect(board.status).toBe('EVALUATED');
    expect(board.eligibleGroundTruthCount).toBe(32);
    expect(board.excludedNonGroundTruthCount).toBe(10);
    expect(board.models.map((m) => m.modelFamily)).toEqual([
      'HEDONIC_RIDGE',
      'RANDOM_FOREST',
      'GBDT_BOOSTED',
      'COMP_SIMILARITY',
    ]);
    expect(board.recommendedCandidate).not.toBeNull();
    expect(board.autonomousPromotionBlocked).toBe(true);

    for (const m of board.models) {
      expect(m.temporalHoldout.mdapePct).not.toBeNull();
      expect(m.geographicHoldout.foldsEvaluated).toBeGreaterThanOrEqual(2);
      expect(m.geographicHoldout.mdapePct).not.toBeNull();
    }
  });

  it('abstains when verified registered-transaction evidence is insufficient', () => {
    const sparse = Array.from({ length: 5 }, (_, i) => makeAhmedabadAptRecord(i));
    const board = evaluateAvmModelFamilies({ city: 'Ahmedabad', records: sparse });
    expect(board.status).toBe('ABSTAINED_INSUFFICIENT_DATA');
    expect(board.recommendedCandidate).toBeNull();
    expect(board.autonomousPromotionBlocked).toBe(true);
  });

  it('detects feature PSI and residual MdAPE drift and recommends human-reviewed retraining', () => {
    const baseline = Array.from({ length: 20 }, (_, i) => makeAhmedabadAptRecord(i));
    const drifted = Array.from({ length: 20 }, (_, i) =>
      makeAhmedabadAptRecord(i, {
        areaSqFt: 2800 + i * 50,
        unitRatePerSqFtRupees: 15500 + i * 100,
      })
    );

    const drift = detectAvmModelDrift({
      baselineRecords: baseline,
      recentRecords: drifted,
      baselineMdapePct: 7.5,
      recentMdapePct: 16.2,
    });

    expect(drift.retrainingRecommended).toBe(true);
    expect(drift.driftSeverity).toBe('CRITICAL_ABSTAIN');
    expect(drift.autonomousRetrainOrPromoteBlocked).toBe(true);
  });
});

describe('Stage 4 — Shared Intelligence Identity, Provenance & Risk-Valuation Bridge', () => {
  it('resolves Gujarat entity canonically and rejects asking listings treated as completed transactions', () => {
    const ent = resolveCanonicalEntity({
      propertyId: 'PV-PROP-AMD-001',
      city: 'Ahmedabad',
      locality: 'Bodakdev',
      reraRegistrationNo: 'PR/GJ/AHMEDABAD/AHMEDABAD CITY/AUDA/RAA00001/010125',
    });
    expect(ent.canonicalEntityKey).toContain('PV-ENT-GJ-');
    expect(ent.jurisdiction.stateCode).toBe('GJ');
    expect(ent.matchConfidence).toBe('EXACT_REGISTRY_ID');

    const badProv = validateProvenanceRecord({
      recordId: 'p1',
      sourceName: 'Public Listing Portal',
      sourceUrl: 'https://example.com',
      sourceReliability: 'TIER_5_MARKET_LISTING_ASKING',
      dataClass: 'ASKING_LISTING',
      collectionTimestampIso: '2026-11-30T00:00:00Z',
      sourceDocumentDateIso: '2026-11-29',
      originalValue: 9500,
      normalizedValue: 9500,
      geographicCoverage: 'Bodakdev, Ahmedabad',
      verificationStatus: 'DECLARED_UNVERIFIED',
      permittedUse: 'INTERNAL_ANALYTICS',
      treatedAsCompletedTransaction: true,
    });
    expect(badProv.valid).toBe(false);
    expect(badProv.record.treatedAsCompletedTransaction).toBe(false);
  });

  it('applies ONLY documented monetary exposures in Risk-Adjusted Assessment with zero arbitrary percentage deductions', () => {
    const ent = resolveCanonicalEntity({ city: 'Ahmedabad', locality: 'Shela', projectName: 'Horizon Crest' });
    const effect = evaluateControlledRiskToValuation({
      unadjustedMarketValueRupees: 15_000_000,
      payload: {
        canonicalEntityKey: ent.canonicalEntityKey,
        riskInvestigationId: 'inv-101',
        overallRiskBand: 'HIGH',
        criticalOverrideTriggered: false,
        generatedAtIso: '2026-11-30T00:00:00Z',
        items: [
          {
            findingId: 'f1',
            dimension: 'LEGAL_AND_TITLE',
            severity: 'HIGH',
            confidence: 'HIGH',
            title: 'Recorded Sub-Registrar Mortgage Charge',
            summary: 'Undischarged bank charge on parcel.',
            evidenceReference: 'EC-INDEX-II-2024-882',
            sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
            relevanceToValue: 'Direct payoff required for clean conveyance.',
            quantifiedExposureRupees: 1_200_000,
            treatmentFormula: 'Unadjusted Market Value minus verified payoff liability (INR 12,00,000)',
            dateLastCheckedIso: '2026-11-30T00:00:00Z',
            requiresHumanReview: true,
          },
          {
            findingId: 'f2',
            dimension: 'ESCROW_AND_FINANCIAL_INTEGRITY',
            severity: 'HIGH',
            confidence: 'MEDIUM',
            title: 'Form-3 Cost-vs-Progress Divergence Anomaly',
            summary: 'Reported cost incurred exceeds reported physical progress.',
            evidenceReference: 'GUJRERA-Q3-FORM3',
            sourceReliability: 'TIER_2_AUDITED_DISCLOSURE',
            relevanceToValue: 'Delivery delay & completion uncertainty.',
            quantifiedExposureRupees: null,
            treatmentFormula: null,
            dateLastCheckedIso: '2026-11-30T00:00:00Z',
            requiresHumanReview: true,
          },
        ],
      },
    });

    expect(effect.arbitraryPercentageDeductionApplied).toBe(false);
    expect(effect.totalDocumentedExposureRupees).toBe(1_200_000);
    expect(effect.riskAdjustedIndicativeValueRupees).toBe(13_800_000);
    expect(effect.qualitativeOnlyFindings).toHaveLength(1);

    const unified = buildUnifiedPropertyIntelligenceReport({
      entity: ent,
      valuationSummary: {
        marketValueRupees: 15_000_000,
        rentalValueMonthlyRupees: 42_000,
        investmentValueRupees: 14_400_000,
        avmBenchmarkRupees: 14_850_000,
      },
      constructionQualitySummary: {
        overallEvidenceCoveragePct: 80,
        installedStructuralProofEstablished: false,
        unverifiedClaimCount: 2,
      },
      riskSummary: {
        overallRiskBand: 'HIGH',
        criticalOverrideTriggered: false,
        dimensionCountEvaluated: 6,
      },
      riskBridgePayload: null,
    });
    expect(unified.valuationSummary.avmIndependentlyIdentified).toBe(true);
  });
});
