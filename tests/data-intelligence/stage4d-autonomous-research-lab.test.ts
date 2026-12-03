import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  DISCOVERED_PUBLIC_SOURCES,
  discoverSourcesByCategory,
  evaluateSourceAccessPolicy,
} from '@/lib/data-intelligence/source-discovery-engine';
import {
  computeListingDuplicateGroupHash,
  constructionMaterialObservationSchema,
  infrastructureLocalitySchema,
  propertyListingSchema,
  propertyTransactionSchema,
} from '@/lib/data-intelligence/research-dataset-schemas';
import {
  computeExponentialBackoffMs,
  executeTwelveStageResearchRun,
} from '@/lib/data-intelligence/autonomous-lab-pipeline';
import {
  assertAgentActionPermitted,
  runAutonomousResearchAgent,
} from '@/lib/data-intelligence/autonomous-research-agent';

const mockGetSession = vi.fn();
vi.mock('@/lib/auth/session', () => ({ getSession: () => mockGetSession() }));
vi.mock('@/lib/real-estate-intelligence/rate-limit', () => ({
  checkRateLimitAsync: async () => ({ allowed: true, remaining: 29, resetAt: Date.now() + 60000 }),
}));
vi.mock('@/lib/db', () => ({
  db: {
    avmTrainingRecord: { count: async () => 0, findMany: async () => [] },
    valuationCase: { count: async () => 0 },
    riskInvestigation: { count: async () => 0 },
  },
}));

describe('Stage 4D — Independent Source Discovery, 7-Class Access Policy & SSRF Guard', () => {
  it('catalogues all 12 research categories and classifies permitted, REVIEW_REQUIRED, and blocked sources accurately', () => {
    const disc = discoverSourcesByCategory();
    expect(disc.totalDiscovered).toBe(12);
    expect(disc.permittedForCollection.length).toBeGreaterThanOrEqual(5);
    expect(disc.reviewRequired.length).toBeGreaterThanOrEqual(2);
    expect(disc.blockedByAccessControl.length).toBeGreaterThanOrEqual(4);

    // CAPTCHA-protected source (AnyRoR / gARVI / eCourts) MUST be blocked
    const anyror = DISCOVERED_PUBLIC_SOURCES.find((s) => s.sourceId === 'disc-gj-anyror')!;
    expect(evaluateSourceAccessPolicy(anyror).decision).toBe('BLOCKED_ACCESS_CONTROL');

    // Unclear commercial permission (listings) MUST be marked REVIEW_REQUIRED
    const listings = DISCOVERED_PUBLIC_SOURCES.find((s) => s.sourceId === 'disc-market-public-listings')!;
    expect(evaluateSourceAccessPolicy(listings).decision).toBe('REVIEW_REQUIRED');
    expect(evaluateSourceAccessPolicy(listings).automatedCollectionPermitted).toBe(false);

    // SSRF guard blocks loopback, private IPs, metadata IP, and non-HTTPS even on permitted source
    const gujrera = DISCOVERED_PUBLIC_SOURCES.find((s) => s.sourceId === 'disc-gj-gujrera')!;
    expect(evaluateSourceAccessPolicy(gujrera, 'http://127.0.0.1/admin').decision).toBe('BLOCKED_SSRF_OR_PROTOCOL');
    expect(evaluateSourceAccessPolicy(gujrera, 'https://169.254.169.254/latest/meta-data/').decision).toBe('BLOCKED_SSRF_OR_PROTOCOL');
    expect(evaluateSourceAccessPolicy(gujrera, 'https://10.0.0.15/internal').decision).toBe('BLOCKED_SSRF_OR_PROTOCOL');
    expect(evaluateSourceAccessPolicy(gujrera, 'https://evil-host.example/leak').decision).toBe('BLOCKED_SSRF_OR_PROTOCOL');
    expect(evaluateSourceAccessPolicy(gujrera, 'https://gujrera.gujarat.gov.in/project/123').decision).toBe('PERMITTED_COLLECTION');
  });
});

describe('Stage 4D — Structured Property & Construction Dataset Schemas (4 Evidence Classes)', () => {
  it('enforces distinct evidence classes and rejects BOQ claiming installed structural quality', () => {
    const tx = propertyTransactionSchema.safeParse({
      evidenceClass: 'REGISTERED_TRANSACTION',
      transactionReference: 'SRO-AMD-2026-1001',
      registrationDateIso: '2026-10-15',
      city: 'Ahmedabad',
      locality: 'Bodakdev',
      propertyClassification: 'RESIDENTIAL_APARTMENT',
      recordedConsiderationInr: 18_500_000,
      areaValue: 1750,
      areaUnit: 'SQ_FT',
      areaDefinition: 'CARPET',
      sourceReference: 'gj-igr-verified',
      verificationStatus: 'VERIFIED',
    });
    expect(tx.success).toBe(true);

    const dupHash1 = computeListingDuplicateGroupHash({
      city: 'Ahmedabad',
      locality: 'Bodakdev',
      propertyType: '3BHK Apartment',
      advertisedAreaValue: 1752,
      askingPriceInr: 19_510_000,
    });
    const dupHash2 = computeListingDuplicateGroupHash({
      city: 'ahmedabad',
      locality: 'bodakdev',
      propertyType: '3bhk apartment',
      advertisedAreaValue: 1748,
      askingPriceInr: 19_490_000,
    });
    expect(dupHash1).toBe(dupHash2);

    const listing = propertyListingSchema.safeParse({
      evidenceClass: 'ASKING_LISTING',
      treatedAsRegisteredTransaction: false,
      askingPriceInr: 19_500_000,
      advertisedAreaValue: 1750,
      areaUnit: 'SQ_FT',
      city: 'Ahmedabad',
      locality: 'Bodakdev',
      propertyType: '3BHK Apartment',
      listingDateIso: '2026-11-28',
      sourceReference: 'public-portal-review',
      duplicateGroupHash: dupHash1,
      askingPriceClassification: 'SALE_ASKING',
    });
    expect(listing.success).toBe(true);

    // BOQ / DOCUMENT_SUPPORTED MUST NOT pass with provesInstalledConstructionQuality: true
    const badBoq = constructionMaterialObservationSchema.safeParse({
      materialCategory: 'CEMENT_AND_CONCRETE',
      brandOrManufacturer: 'UltraTech',
      productOrSpecification: 'M35 Ready-Mix Concrete',
      gradeAndStandard: 'IS 456 M35',
      publishedPriceInr: 5800,
      unit: 'CUBIC_METER',
      effectiveDateIso: '2026-11-01',
      sourceDocument: 'CPWD-SOR-2026',
      evidenceClassification: 'DOCUMENT_SUPPORTED',
      provesInstalledConstructionQuality: true,
    });
    expect(badBoq.success).toBe(false);

    const infra = infrastructureLocalitySchema.safeParse({
      projectName: 'Ahmedabad Metro Phase 2 GIFT City Link',
      city: 'Gandhinagar',
      localityOrCorridor: 'GIFT City',
      projectType: 'METRO_RAIL',
      status: 'UNDER_CONSTRUCTION',
      publicationDateIso: '2026-11-01',
      sourceReference: 'https://www.gujaratmetrorail.com/',
      verificationStatus: 'VERIFIED',
    });
    expect(infra.success).toBe(true);
  });
});

describe('Stage 4D — 12-Stage Autonomous Pipeline, Backoff, Conflict History & Bounded Agent', () => {
  it('handles exponential backoff retries, dead-lettering, SHA-256 deduplication, and append-only conflict preservation', () => {
    expect(computeExponentialBackoffMs(1)).toBe(2000);
    expect(computeExponentialBackoffMs(2)).toBe(4000);
    expect(computeExponentialBackoffMs(3)).toBe(8000);

    // Retry scheduled on attempt 1 empty response
    const retryRes = executeTwelveStageResearchRun({
      runId: 'run-retry',
      sourceId: 'disc-gj-gujrera',
      rawDocumentText: '',
      extractedPayload: null,
      attempt: 1,
      maxAttempts: 3,
    });
    expect(retryRes.currentStage).toBe('COLLECTION');
    expect(retryRes.failedExtractionQueueItem?.deadLettered).toBe(false);
    expect(retryRes.failedExtractionQueueItem?.nextRetryBackoffMs).toBe(2000);

    // Dead-lettered when max attempts exhausted
    const dlqRes = executeTwelveStageResearchRun({
      runId: 'run-dlq',
      sourceId: 'disc-gj-gujrera',
      rawDocumentText: '',
      extractedPayload: null,
      attempt: 3,
      maxAttempts: 3,
    });
    expect(dlqRes.failedExtractionQueueItem?.deadLettered).toBe(true);

    // First valid run -> stops at HUMAN_REVIEW (never auto-ingests)
    const run1 = executeTwelveStageResearchRun({
      runId: 'run-v1',
      sourceId: 'disc-gj-gujrera',
      rawDocumentText: 'GujRERA PR-101 Completion 2026-12-31',
      extractedPayload: { projectName: '  Horizon   Tower ', completionDate: '2026-12-31' },
      extractionConfidence: 0.9,
    });
    expect(run1.currentStage).toBe('HUMAN_REVIEW');
    expect(run1.approvedForIngestion).toBe(false);
    expect(run1.documentSha256).toHaveLength(64);
    expect(run1.conflictPreservedHistory).toHaveLength(1);

    // Second run with conflicting completion date preserves v1 & v2 without silent overwrite
    const run2 = executeTwelveStageResearchRun({
      runId: 'run-v2',
      sourceId: 'disc-gj-gujrera',
      rawDocumentText: 'GujRERA PR-101 Completion Revised 2027-06-30',
      extractedPayload: { projectName: 'Horizon Tower', completionDate: '2027-06-30' },
      extractionConfidence: 0.9,
      priorVersions: run1.conflictPreservedHistory,
    });
    expect(run2.conflictPreservedHistory).toHaveLength(2);
    expect(run2.conflictsDetected.length).toBeGreaterThan(0);
    expect(run2.requiresHumanReview).toBe(true);
  });

  it('enforces bounded Research Agent permissions and Admin RBAC on /api/admin/research-lab/overview', async () => {
    const report = runAutonomousResearchAgent({
      verifiedTransactionCount: 0,
      distinctLocalitiesCount: 0,
      temporalSpanDays: 0,
      constructionDomainsWithEvidence: [],
      staleRecordCount: 2,
      conflictingObservationCount: 1,
      lastRefreshIso: null,
    });
    expect(report.permissionBoundaries.canSelfGrantSourcePermission).toBe(false);
    expect(report.permissionBoundaries.canSelfApproveUncertainEvidence).toBe(false);
    expect(report.permissionBoundaries.canTriggerGovernmentCorrespondence).toBe(false);
    expect(report.permissionBoundaries.canPromoteAvmModel).toBe(false);
    expect(report.identifiedKnowledgeGaps.length).toBeGreaterThanOrEqual(3);
    expect(report.connectorProposals.every((p) => p.requiresHumanPolicyApproval)).toBe(true);

    expect(assertAgentActionPermitted('GRANT_SOURCE_PERMISSION').permitted).toBe(false);
    expect(assertAgentActionPermitted('SELF_APPROVE_EVIDENCE').permitted).toBe(false);
    expect(assertAgentActionPermitted('PROMOTE_AVM_MODEL').permitted).toBe(false);
    expect(assertAgentActionPermitted('ANALYSE_GAPS').permitted).toBe(true);

    // Admin RBAC on /api/admin/research-lab/overview
    const route = await import('@/app/api/admin/research-lab/overview/route');
    mockGetSession.mockResolvedValueOnce(null);
    expect((await route.GET()).status).toBe(401);

    mockGetSession.mockResolvedValueOnce({ user: { id: 'cust', role: 'CUSTOMER', roles: ['CUSTOMER'] } });
    expect((await route.GET()).status).toBe(403);

    mockGetSession.mockResolvedValueOnce({ user: { id: 'adm', role: 'ADMIN', roles: ['ADMIN'] } });
    const okRes = await route.GET();
    expect(okRes.status).toBe(200);
    const json = await okRes.json();
    expect(json.sourceMetrics.sourcesDiscovered).toBe(12);
    expect(json.avmReadiness.mode).toBe('SHADOW_OR_ABSTAIN_ONLY');
    expect(json.collectionMetrics.verifiedObservations).toBe(0);
  });
});
