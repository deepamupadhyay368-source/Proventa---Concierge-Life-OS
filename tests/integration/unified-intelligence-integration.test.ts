import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { resolveCanonicalEntity } from '@/lib/shared-intelligence/entity-resolver';
import { validateProvenanceRecord } from '@/lib/shared-intelligence/evidence-registry';
import {
  buildUnifiedPropertyIntelligenceReport,
  evaluateControlledRiskToValuation,
  SHARED_INTELLIGENCE_CONTRACT_VERSION,
  validateRiskToValuationPayload,
} from '@/lib/shared-intelligence/risk-valuation-bridge';
import { analyzeConstructionDeliveryRisk } from '@/lib/risk-intelligence/engines/construction-delivery-engine';
import { analyzePlanningRegulatoryRisk } from '@/lib/risk-intelligence/engines/planning-regulatory-engine';
import {
  buildRiskToValuationPayloadFromSixDimensions,
  computeSixDimensionRiskAssessment,
} from '@/lib/risk-intelligence/six-dimension-scoring';
import { evaluateConstructionQuality } from '@/lib/valuation-intelligence/construction-quality-engine';
import { evaluateAvmModelFamilies } from '@/lib/avm/multi-model-evaluator';
import type { AvmCleanRecord } from '@/lib/avm/data-pipeline';

// Mock session & DB for cross-tenant API isolation tests (two separate accounts: user-alpha vs user-beta)
const mockGetSession = vi.fn();
const mockDb = {
  valuationCase: { findUnique: vi.fn() },
  riskInvestigation: { findUnique: vi.fn() },
};

vi.mock('@/lib/auth/session', () => ({
  getSession: () => mockGetSession(),
}));

vi.mock('@/lib/db', () => ({
  db: mockDb,
}));

vi.mock('@/lib/real-estate-intelligence/rate-limit', () => ({
  checkRateLimitAsync: async () => ({ allowed: true, remaining: 29, resetAt: Date.now() + 60000 }),
  getClientIpFromHeaders: () => '127.0.0.1',
  buildRateLimitHeaders: () => ({}),
}));

function makeRecord(idx: number, overrides: Partial<AvmCleanRecord> = {}): AvmCleanRecord {
  const locs = ['bodakdev', 'sg-highway', 'shela', 'bopal'];
  const loc = locs[idx % locs.length];
  const base = loc === 'bodakdev' ? 9200 : loc === 'sg-highway' ? 8400 : loc === 'shela' ? 6200 : 5800;
  const area = 1150 + (idx % 5) * 160;
  const age = (idx % 9) + 1;
  const floor = (idx % 10) + 1;
  const rate = Math.round(base * (1 - age * 0.007) * (1 + floor * 0.004));
  const m = String((idx % 11) + 1).padStart(2, '0');
  const d = String((idx % 25) + 1).padStart(2, '0');
  const y = idx < 16 ? '2025' : '2026';

  return {
    id: `int-rec-${idx}`,
    canonicalPropertyHash: `int-hash-${idx}`,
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
    sourceId: 'gujarat-igr-official',
    effectiveDateIso: `${y}-${m}-${d}T00:00:00.000Z`,
    verificationStatus: 'VERIFIED',
    licensingStatus: 'AUTHORISED_FOR_ML',
    mlTrainingConsent: true,
    dataQualityScore: 0.96,
    isOutlier: false,
    outlierReason: null,
    ...overrides,
  };
}

describe('Stage 2 — End-to-End Integrated Risk-to-Valuation Flow (8-Step Pipeline)', () => {
  it('executes full 8-step property -> canonical identity -> 6-dimension risk -> freshness/staleness -> Risk-Adjusted Assessment with auditable explanation', () => {
    // Step 1 & 2: Identify property & project -> resolve canonical identity
    const entity = resolveCanonicalEntity({
      propertyId: 'PV-PROP-AMD-2026-901',
      projectId: 'PV-PROJ-GJ-104',
      reraRegistrationNo: 'PR/GJ/AHMEDABAD/AHMEDABAD CITY/AUDA/RAA00901/010125',
      city: 'Ahmedabad',
      locality: 'Bodakdev',
      projectName: 'Sovereign Heights',
      unitNumber: 'B-1204',
    });
    expect(entity.canonicalEntityKey).toMatch(/^PV-ENT-GJ-/);
    expect(entity.matchConfidence).toBe('EXACT_REGISTRY_ID');

    // Step 3: Validate valuation provenance (asking price never treated as completed transaction)
    const askingCheck = validateProvenanceRecord({
      recordId: 'ask-1',
      sourceName: 'Broker Portal',
      sourceUrl: 'https://example.com',
      sourceReliability: 'TIER_5_MARKET_LISTING_ASKING',
      dataClass: 'ASKING_LISTING',
      collectionTimestampIso: '2026-11-29T10:00:00Z',
      sourceDocumentDateIso: '2026-11-28',
      originalValue: 11200,
      normalizedValue: 11200,
      geographicCoverage: 'Bodakdev, Ahmedabad',
      verificationStatus: 'DECLARED_UNVERIFIED',
      permittedUse: 'INTERNAL_ANALYTICS',
      treatedAsCompletedTransaction: true,
    });
    expect(askingCheck.valid).toBe(false);
    expect(askingCheck.record.treatedAsCompletedTransaction).toBe(false);

    // Step 4: Run Risk Intelligence engines (Construction/Delivery, Planning/Regulatory, Escrow, Title)
    const cd = analyzeConstructionDeliveryRisk({
      projectName: 'Sovereign Heights',
      extensionCount: 2,
      reportedPhysicalProgressPct: 60,
      expectedScheduleProgressPct: 85,
      buOrOcStatus: 'PENDING',
      sourceUrl: 'https://gujrera.gujarat.gov.in',
      retrievedAtIso: '2026-11-25T00:00:00Z',
    });
    const pr = analyzePlanningRegulatoryRisk({
      jurisdictionAuthority: 'AUDA',
      naOrderStatus: 'VERIFIED_NA',
      tpSchemeZoningStatus: 'CONFORMING_ZONE',
      sanctionedPlanStatus: 'DEVIATION_REPORTED',
      sourceUrl: 'https://auda.org.in',
      retrievedAtIso: '2026-04-01T00:00:00Z', // Intentionally STALE (> 90 days old!)
    });

    const riskBuckets = {
      LEGAL_AND_TITLE: {
        hasAnyData: true,
        findings: [
          {
            engine: 'TITLE' as const,
            classification: 'CONFIRMED_STATUTORY_NON_COMPLIANCE' as const,
            severity: 'HIGH' as const,
            isCriticalOverride: false,
            title: 'Undischarged Sub-Registrar Mortgage Charge',
            description: 'Certified Index-II / EC records an open charge of INR 15,00,000.',
            evidenceDocumentId: 'EC-INDEX-II-2026-441',
            sourceUrl: 'https://anyror.gujarat.gov.in',
            retrievedAt: '2026-11-20T00:00:00Z', // Fresh (10 days old)
            confidence: 'HIGH' as const,
            requiredVerification: 'Obtain bank NOC & registered release deed.',
          },
        ],
      },
      RERA_COMPLIANCE: { hasAnyData: false, findings: [] }, // Missing data -> MUST stay null!
      ESCROW_AND_FINANCIAL_INTEGRITY: {
        hasAnyData: true,
        findings: [
          {
            engine: 'FINANCIAL_ANOMALY' as const,
            classification: 'FINANCIAL_ANOMALY_REQUIRING_INVESTIGATION' as const,
            severity: 'HIGH' as const,
            isCriticalOverride: false,
            title: 'Form-3 Cost-vs-Progress Mismatch',
            description: 'Reported incurred cost (82%) exceeds physical progress (60%).',
            evidenceDocumentId: 'FORM3-Q3-2026',
            sourceUrl: 'https://gujrera.gujarat.gov.in',
            retrievedAt: '2026-11-22T00:00:00Z',
            confidence: 'HIGH' as const,
            requiredVerification: 'Independent CA audit of RERA escrow disclosures.',
          },
        ],
      },
      CONSTRUCTION_AND_DELIVERY: { hasAnyData: cd.hasAnyData, findings: cd.findings },
      PROMOTER_AND_DEVELOPER: { hasAnyData: false, findings: [] },
      PLANNING_AND_REGULATORY: { hasAnyData: pr.hasAnyData, findings: pr.findings },
    };

    const sixDim = computeSixDimensionRiskAssessment({
      canonicalEntityKey: entity.canonicalEntityKey,
      buckets: riskBuckets,
    });

    // Hard requirements check
    expect(sixDim.dimensions.RERA_COMPLIANCE.score).toBeNull(); // Missing != low risk
    expect(sixDim.escrowIntegrityDisclosure.isProvenDiversion).toBe(false); // Anomaly != proven diversion
    expect(sixDim.titleClearanceDisclaimer).toContain('NEVER establishes');

    // Step 5: Build & Zod-validate Risk-to-Valuation bridge payload
    const bridgePayload = buildRiskToValuationPayloadFromSixDimensions({
      assessment: sixDim,
      riskInvestigationId: 'inv-int-901',
      buckets: riskBuckets,
      documentedMonetaryExposures: {
        'Undischarged Sub-Registrar Mortgage Charge': {
          amountRupees: 1_500_000,
          relevanceToValue: 'Direct encumbrance payoff required for clear conveyance.',
          treatmentFormula: 'Market Value minus certified EC mortgage payoff (INR 15,00,000)',
        },
        'Reported Deviation from Municipal Sanctioned Building Plan': {
          amountRupees: 900_000, // Backed by STALE April 2026 evidence -> MUST be rejected from automatic deduction!
          relevanceToValue: 'Estimated GRUDA regularisation fee.',
          treatmentFormula: 'Estimated impact fee from stale April 2026 record',
        },
      },
    });

    const validation = validateRiskToValuationPayload(bridgePayload);
    expect(validation.valid).toBe(true);

    // Step 6, 7 & 8: Evaluate freshness, reliability, relevance -> Risk-Adjusted Assessment + Auditable Explanation
    const effect = evaluateControlledRiskToValuation({
      unadjustedMarketValueRupees: 25_000_000,
      payload: bridgePayload,
      referenceDateIso: '2026-11-30T00:00:00Z',
      maxEvidenceAgeDays: 90,
    });

    expect(effect.contractVersion).toBe(SHARED_INTELLIGENCE_CONTRACT_VERSION);
    expect(effect.arbitraryPercentageDeductionApplied).toBe(false);
    // ONLY the fresh INR 15,00,000 certified mortgage is deducted; stale INR 9,00,000 is blocked & flagged!
    expect(effect.totalDocumentedExposureRupees).toBe(1_500_000);
    expect(effect.riskAdjustedIndicativeValueRupees).toBe(23_500_000);
    expect(effect.staleEvidenceWarnings.length).toBeGreaterThanOrEqual(1);
    expect(effect.staleEvidenceWarnings[0].ageDays).toBeGreaterThan(90);
    expect(effect.auditExplanation.some((line) => line.startsWith('APPLIED'))).toBe(true);
    expect(effect.auditExplanation.some((line) => line.startsWith('QUALITATIVE_ONLY'))).toBe(true);

    // Construction Quality + Unified Report
    const cq = evaluateConstructionQuality([
      {
        id: 'cq1',
        system: 'CONCRETE_CEMENT_REINFORCEMENT',
        componentName: 'M35 Concrete',
        isStructuralCritical: true,
        specifiedMaterialOrGrade: 'M35',
        claimedInstalledMaterial: 'M35',
        evidenceClass: 'DOCUMENT_SUPPORTED',
        sourceArtifactKind: 'BOQ_OR_TENDER_SPEC',
        evidenceReference: 'BOQ-1',
        inspectionDateIso: '2026-11-01',
      },
    ]);
    expect(cq.installedStructuralProofEstablished).toBe(false);

    const unified = buildUnifiedPropertyIntelligenceReport({
      entity,
      valuationSummary: {
        marketValueRupees: 25_000_000,
        rentalValueMonthlyRupees: 68_000,
        investmentValueRupees: 24_200_000,
        avmBenchmarkRupees: 24_750_000,
      },
      constructionQualitySummary: {
        overallEvidenceCoveragePct: cq.overallEvidenceCoveragePct,
        installedStructuralProofEstablished: cq.installedStructuralProofEstablished,
        unverifiedClaimCount: cq.unverifiedStructuralClaims.length,
      },
      riskSummary: {
        overallRiskBand: sixDim.overallRiskBand === 'LOWER' ? 'LOW' : sixDim.overallRiskBand,
        criticalOverrideTriggered: sixDim.criticalOverrideTriggered,
        dimensionCountEvaluated: 6,
      },
      riskBridgePayload: bridgePayload,
      referenceDateIso: '2026-11-30T00:00:00Z',
    });
    expect(unified.valuationSummary.avmIndependentlyIdentified).toBe(true);
    expect(unified.riskAdjustedAssessment?.riskAdjustedIndicativeValueRupees).toBe(23_500_000);
  });
});

describe('Stage 2 — Cross-Tenant Isolation, Auth & Fail-Closed AV Upload Security (Two Accounts)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.VALUATION_UPLOADS_ENABLED;
    delete process.env.VALUATION_AV_WEBHOOK_URL;
    delete process.env.RISK_UPLOADS_ENABLED;
    delete process.env.RISK_AV_WEBHOOK_URL;
  });

  it('rejects unauthenticated (401) and cross-tenant (403) access between user-alpha and user-beta on Valuation & Risk APIs', async () => {
    const valCaseRoute = await import('@/app/api/real-estate/valuation/cases/[id]/route');
    const riskInvRoute = await import('@/app/api/real-estate/risk/investigations/[id]/route');

    // 1. Unauthenticated -> 401
    mockGetSession.mockResolvedValueOnce(null);
    const unauthVal = await valCaseRoute.GET(
      new NextRequest('http://localhost/api/real-estate/valuation/cases/case-alpha'),
      { params: Promise.resolve({ id: 'case-alpha' }) }
    );
    expect(unauthVal.status).toBe(401);

    mockGetSession.mockResolvedValueOnce(null);
    const unauthRisk = await riskInvRoute.GET(
      new NextRequest('http://localhost/api/real-estate/risk/investigations/inv-alpha'),
      { params: Promise.resolve({ id: 'inv-alpha' }) }
    );
    expect(unauthRisk.status).toBe(401);

    // 2. Cross-tenant: user-beta attempting to read user-alpha's Valuation Case & Risk Investigation -> 403
    mockGetSession.mockResolvedValue({ user: { id: 'user-beta', role: 'CUSTOMER' } });
    mockDb.valuationCase.findUnique.mockResolvedValueOnce({
      id: 'case-alpha',
      ownerUserId: 'user-alpha',
    });
    const crossVal = await valCaseRoute.GET(
      new NextRequest('http://localhost/api/real-estate/valuation/cases/case-alpha'),
      { params: Promise.resolve({ id: 'case-alpha' }) }
    );
    expect(crossVal.status).toBe(403);

    mockDb.riskInvestigation.findUnique.mockResolvedValueOnce({
      id: 'inv-alpha',
      ownerUserId: 'user-alpha',
    });
    const crossRisk = await riskInvRoute.GET(
      new NextRequest('http://localhost/api/real-estate/risk/investigations/inv-alpha'),
      { params: Promise.resolve({ id: 'inv-alpha' }) }
    );
    expect(crossRisk.status).toBe(403);
  });

  it('enforces fail-closed document uploads disabled by default (HTTP 503) on BOTH Valuation and Risk document APIs', async () => {
    const valDocRoute = await import('@/app/api/real-estate/valuation/cases/[id]/documents/route');
    const riskDocRoute = await import('@/app/api/real-estate/risk/investigations/[id]/documents/route');

    mockGetSession.mockResolvedValue({ user: { id: 'user-alpha', role: 'CUSTOMER' } });

    const valRes = await valDocRoute.POST(
      new NextRequest('http://localhost/api/real-estate/valuation/cases/case-alpha/documents', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: 'case-alpha' }) }
    );
    expect(valRes.status).toBe(503);

    const riskRes = await riskDocRoute.POST(
      new NextRequest('http://localhost/api/real-estate/risk/investigations/inv-alpha/documents', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: 'inv-alpha' }) }
    );
    expect(riskRes.status).toBe(503);
  });
});

describe('Stage 2 — Integrated AVM 4-Model Reproducibility Verification', () => {
  it('produces identical deterministic outputs across repeated runs on all 4 model families', () => {
    const data = Array.from({ length: 28 }, (_, i) => makeRecord(i));
    const run1 = evaluateAvmModelFamilies({ city: 'Ahmedabad', records: data });
    const run2 = evaluateAvmModelFamilies({ city: 'Ahmedabad', records: data });
    expect(run1.status).toBe('EVALUATED');
    expect(run1.models).toEqual(run2.models);
    expect(run1.autonomousPromotionBlocked).toBe(true);
  });
});
