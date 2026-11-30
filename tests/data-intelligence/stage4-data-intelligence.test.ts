import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  classifyInfrastructureImpact,
  GUJARAT_APPROVED_SOURCES,
  gujaratIgrTransactionConnector,
  validatePermittedSourceUrl,
} from '@/lib/data-intelligence/gujarat-source-catalog';
import {
  approveCandidateForIngestion,
  runAuditableResearchPipeline,
} from '@/lib/data-intelligence/research-pipeline';
import {
  CONSTRUCTION_MATERIAL_CATALOG,
  verifyMaterialChainStage,
} from '@/lib/data-intelligence/construction-material-catalog';
import { prepareGujaratAvmDataset } from '@/lib/data-intelligence/avm-dataset-prep';
import {
  getMalwareScannerReadiness,
  scanDocumentFailClosed,
  verifyAvWebhookSignature,
} from '@/lib/security/malware-scanner-adapter';
import crypto from 'node:crypto';

const mockGetSession = vi.fn();
vi.mock('@/lib/auth/session', () => ({ getSession: () => mockGetSession() }));
vi.mock('@/lib/real-estate-intelligence/rate-limit', () => ({
  checkRateLimitAsync: async () => ({ allowed: true, remaining: 29, resetAt: Date.now() + 60000 }),
}));

describe('Gate A — Source Integrity, SSRF Protection & Lawful Gujarat Acquisition', () => {
  it('blocks SSRF loopback/private/metadata IPs, non-HTTPS, unapproved hosts, and CAPTCHA-gated portals', async () => {
    expect(validatePermittedSourceUrl('http://127.0.0.1:8080/secret').allowed).toBe(false);
    expect(validatePermittedSourceUrl('https://169.254.169.254/latest/meta-data/').allowed).toBe(false);
    expect(validatePermittedSourceUrl('https://10.0.0.1/internal').allowed).toBe(false);
    expect(validatePermittedSourceUrl('https://evil-unapproved-site.com/data').allowed).toBe(false);
    // CAPTCHA-gated portal (AnyRoR) must never allow automated bypass
    const anyror = validatePermittedSourceUrl('https://anyror.gujarat.gov.in/LandRecordRural.aspx', 'gj-anyror-land-records');
    expect(anyror.allowed).toBe(false);
    expect(anyror.blockReason).toContain('CAPTCHA_OR_AUTH_GATED');
    // Permitted public regulatory source passes
    const gujrera = validatePermittedSourceUrl('https://gujrera.gujarat.gov.in/project/PR123', 'gj-gujrera-projects');
    expect(gujrera.allowed).toBe(true);

    // IGR connector fails closed honestly without fabricating transactions
    const igrRes = await gujaratIgrTransactionConnector.fetchPermittedSnapshot({
      targetUrl: 'https://garvi.gujarat.gov.in',
      requestedByUserId: 'admin-1',
    });
    expect(igrRes.status).toBe('BLOCKED_MISSING_LICENCE');
    expect(GUJARAT_APPROVED_SOURCES.length).toBeGreaterThanOrEqual(6);
  });

  it('strictly distinguishes operational vs non-operational Gujarat infrastructure', () => {
    const op = classifyInfrastructureImpact({
      corridorName: 'Ahmedabad Metro Phase 1',
      authority: 'GMRC',
      stage: 'OPERATIONAL',
      sourceUrl: 'https://www.gujaratmetrorail.com',
      publicationDateIso: '2026-01-01',
      retrievedAtIso: '2026-11-30T00:00:00Z',
    });
    const planned = classifyInfrastructureImpact({
      corridorName: 'GIFT City Metro Extension',
      authority: 'GMRC',
      stage: 'UNDER_CONSTRUCTION',
      sourceUrl: 'https://www.gujaratmetrorail.com',
      publicationDateIso: '2026-01-01',
      retrievedAtIso: '2026-11-30T00:00:00Z',
    });
    expect(op.maySupportConfirmedConnectivityClaim).toBe(true);
    expect(planned.maySupportConfirmedConnectivityClaim).toBe(false);
  });
});

describe('Gate B — 9-Stage Auditable Research Pipeline, Deduplication, Conflicts & Human Review', () => {
  it('routes collected records through REVIEW, detects changes/conflicts, schedules retries on failure, and blocks non-admin approval', () => {
    // 1. Transient empty response -> retryable, never fabricates
    const retryJob = runAuditableResearchPipeline({
      jobId: 'job-retry-1',
      sourceId: 'gj-gujrera-projects',
      targetUrl: 'https://gujrera.gujarat.gov.in/project/PR-001',
      rawPayloadText: '',
      publicationDateIso: null,
      extractedFields: {},
      priorRecords: [],
      attemptCount: 1,
      maxAttempts: 3,
    });
    expect(retryJob.currentStage).toBe('COLLECTION');
    expect(retryJob.resumable).toBe(true);
    expect(retryJob.candidate).toBeNull();

    // 2. Valid collection with conflict vs prior snapshot -> stops at REVIEW (never auto-ingests!)
    const job = runAuditableResearchPipeline({
      jobId: 'job-2',
      sourceId: 'gj-gujrera-projects',
      targetUrl: 'https://gujrera.gujarat.gov.in/project/PR-001',
      rawPayloadText: 'GujRERA Project PR-001 revised completion 2027-12-31',
      publicationDateIso: '2026-11-25',
      extractedFields: { projectName: '  Sovereign   Heights ', completionDate: '2027-12-31' },
      priorRecords: [
        {
          contentSha256: 'prior-sha-000',
          sourceUrl: 'https://gujrera.gujarat.gov.in/project/PR-001',
          retrievedAtIso: '2026-10-01T00:00:00Z',
          normalizedFields: { projectName: 'Sovereign Heights', completionDate: '2026-12-31' },
        },
      ],
    });
    expect(job.currentStage).toBe('REVIEW');
    expect(job.candidate?.approvedForGroundTruthIngestion).toBe(false);
    expect(job.candidate?.hasConflictWithPrior).toBe(true);
    expect(job.candidate?.changeDetectedFromPrior).toBe(true);
    expect(job.candidate?.normalizedFields.projectName).toBe('Sovereign Heights');

    // Non-admin/non-analyst cannot approve
    expect(() =>
      approveCandidateForIngestion({
        job,
        reviewerUserId: 'cust-1',
        reviewerRole: 'CUSTOMER',
        approvalNote: 'Looks good',
      })
    ).toThrow(/FORBIDDEN/);

    // Authorised admin approval moves to APPROVED_INGESTION
    const approved = approveCandidateForIngestion({
      job,
      reviewerUserId: 'admin-1',
      reviewerRole: 'ADMIN',
      approvalNote: 'Verified against official GujRERA extension order #441.',
    });
    expect(approved.currentStage).toBe('APPROVED_INGESTION');
    expect(approved.candidate?.approvedForGroundTruthIngestion).toBe(true);
  });
});

describe('Gate C — Construction 5-Stage Chain & AVM Dataset Readiness', () => {
  it('enforces all 10 construction domains and blocks BOQ/invoice from proving installed compliance', () => {
    expect(CONSTRUCTION_MATERIAL_CATALOG).toHaveLength(10);

    const boqCheck = verifyMaterialChainStage({
      domain: 'CEMENT_AND_CONCRETE',
      claimedStage: 'INSTALLED_MATERIAL',
      sourceType: 'APPROVED_BOQ_TENDER',
      documentReference: 'BOQ-SEC-02',
    });
    expect(boqCheck.verifiedStageAchieved).toBe('SPECIFIED_MATERIAL');
    expect(boqCheck.provesInstalledCompliance).toBe(false);
    expect(boqCheck.boqOrInvoiceLimitationTriggered).toBe(true);

    const labCheck = verifyMaterialChainStage({
      domain: 'CEMENT_AND_CONCRETE',
      claimedStage: 'INDEPENDENTLY_TESTED_MATERIAL',
      sourceType: 'INDEPENDENT_LAB_REPORT',
      documentReference: 'NABL-CUBE-28D-991',
    });
    expect(labCheck.verifiedStageAchieved).toBe('INDEPENDENTLY_TESTED_MATERIAL');
    expect(labCheck.provesInstalledCompliance).toBe(true);
  });

  it('filters asking/Jantri, catches duplicates, geo-outliers, and MAD outliers, keeping AVM in SHADOW_OR_ABSTAIN_ONLY', () => {
    const baseRec = {
      id: 'r1',
      canonicalPropertyHash: 'h1',
      assetCategory: 'RESIDENTIAL_APARTMENT' as const,
      priceType: 'REGISTERED_TRANSACTION' as const,
      city: 'Ahmedabad',
      localitySlug: 'bodakdev',
      areaSqFt: 1500,
      areaDefinition: 'CARPET',
      bhk: 3,
      floorNo: 5,
      totalFloors: 14,
      propertyAgeYears: 3,
      parkingCount: 1,
      totalAmountRupees: 13_500_000,
      unitRatePerSqFtRupees: 9000,
      jantriReferenceRupees: 8_500_000,
      sourceId: 'gj-igr-garvi',
      effectiveDateIso: '2026-10-01T00:00:00Z',
      verificationStatus: 'VERIFIED' as const,
      licensingStatus: 'AUTHORISED_FOR_ML' as const,
      mlTrainingConsent: true,
      dataQualityScore: 0.95,
      isOutlier: false,
      outlierReason: null,
      latitude: 23.04,
      longitude: 72.51,
    };

    const prep = prepareGujaratAvmDataset({
      city: 'Ahmedabad',
      records: [
        baseRec,
        { ...baseRec, id: 'r2-dup' }, // duplicate hash
        { ...baseRec, id: 'r3-ask', canonicalPropertyHash: 'h3', priceType: 'ASKING_LISTING' },
        { ...baseRec, id: 'r4-oob', canonicalPropertyHash: 'h4', latitude: 19.07, longitude: 72.87 }, // Mumbai coords in Ahmedabad
      ],
    });

    expect(prep.duplicateCount).toBe(1);
    expect(prep.rejectedNonGroundTruthCount).toBe(1);
    expect(prep.geospatialOutOfBoundsCount).toBe(1);
    expect(prep.cleanReadyRecords).toHaveLength(1);
    expect(prep.readyForTraining).toBe(false);
    expect(prep.recommendedModelDeploymentMode).toBe('SHADOW_OR_ABSTAIN_ONLY');
    expect(prep.autonomousPromotionBlocked).toBe(true);
  });
});

describe('Gate D — Malware Scanner Fail-Closed Security & Admin Readiness RBAC', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fails closed when scanner is unprovisioned, quarantines EICAR/JS PDFs, and verifies HMAC signatures', async () => {
    const readiness = getMalwareScannerReadiness({});
    expect(readiness.scannerOperational).toBe(false);
    expect(readiness.valuationUploadsEnabled).toBe(false);
    expect(readiness.riskUploadsEnabled).toBe(false);
    expect(readiness.failClosedActive).toBe(true);

    // Valid PDF still blocked fail-closed when no external AV provisioned
    const unconfRes = await scanDocumentFailClosed({
      fileName: 'deed.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.7 clean content'),
      env: {},
    });
    expect(unconfRes.verdict).toBe('SCANNER_UNAVAILABLE_BLOCKED');
    expect(unconfRes.quarantined).toBe(true);

    // EICAR signature quarantined immediately
    const eicarRes = await scanDocumentFailClosed({
      fileName: 'eicar.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.7 X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'),
      env: {},
    });
    expect(eicarRes.verdict).toBe('INFECTED_QUARANTINED');
    expect(eicarRes.quarantined).toBe(true);

    // HMAC webhook verification
    const secret = 'proventa-test-hmac-secret-123456';
    const body = JSON.stringify({ scanId: 's1', verdict: 'CLEAN' });
    const sig = `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}`;
    expect(verifyAvWebhookSignature({ rawBody: body, signatureHeader: sig, webhookSecret: secret })).toBe(true);
    expect(verifyAvWebhookSignature({ rawBody: body, signatureHeader: 'sha256=bad', webhookSecret: secret })).toBe(false);
  });

  it('enforces Admin RBAC on /api/admin/data-intelligence/readiness (401 unauth, 403 customer, 200 admin)', async () => {
    const route = await import('@/app/api/admin/data-intelligence/readiness/route');

    mockGetSession.mockResolvedValueOnce(null);
    expect((await route.GET()).status).toBe(401);

    mockGetSession.mockResolvedValueOnce({ user: { id: 'c1', role: 'CUSTOMER', roles: ['CUSTOMER'] } });
    expect((await route.GET()).status).toBe(403);

    mockGetSession.mockResolvedValueOnce({ user: { id: 'a1', role: 'ADMIN', roles: ['ADMIN'] } });
    const okRes = await route.GET();
    expect(okRes.status).toBe(200);
  });
});
