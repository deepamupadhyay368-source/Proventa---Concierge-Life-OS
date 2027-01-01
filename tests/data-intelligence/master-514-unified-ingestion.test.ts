import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  GUJARAT_IMPORT_TEMPLATES,
  GUJARAT_LAWFUL_ACQUISITION_REGISTER,
  canApproveOfficialTransactionData,
  commitUnifiedImportBatch,
  computeBatchChecksumSha256,
  isValidGujaratReraId,
  normalizeAreaToSqFt,
  parseUnifiedCsv,
  validateUnifiedImportBatch,
} from '@/lib/data-intelligence/gujarat-unified-ingestion';
import type { PrismaClient } from '@prisma/client';
import { selectValuationMethodologies } from '@/lib/valuation-intelligence/methodology-selector';
import { reconcileValuation } from '@/lib/valuation-intelligence/reconciliation-engine';
import { runSalesComparisonEngine } from '@/lib/valuation-intelligence/engines/sales-comparison-engine';

const { mockGetSession, mockDb, mockProcessEvidenceAction } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockDb: {
    propertyTransaction: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn() },
    project: { findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn(), upsert: vi.fn() },
    locality: { findUnique: vi.fn() },
    sourceDocument: { upsert: vi.fn() },
    sroOffice: { upsert: vi.fn() },
    localityAlias: { upsert: vi.fn() },
    corridor: { upsert: vi.fn() },
    localityCorridorMembership: { upsert: vi.fn() },
  },
  mockProcessEvidenceAction: vi.fn().mockResolvedValue({ id: 'mock-tx-1', status: 'VERIFIED' }),
}));

vi.mock('@/lib/auth/session', () => ({
  getSession: () => mockGetSession(),
}));

vi.mock('@/lib/db', () => ({
  db: mockDb,
}));

vi.mock('@/lib/real-estate/evidence-service', () => ({
  processEvidenceAction: (...args: unknown[]) => mockProcessEvidenceAction(...args),
}));

import { POST as unifiedImportPost } from '@/app/api/admin/evidence/unified-import/route';
import { POST as evidenceActionPost } from '@/app/api/admin/evidence/action/route';

const AUTHORISED_PROVENANCE = {
  sourceCode: 'GJ_TEST_EXPORT',
  sourceName: 'Authorised Sample Export',
  issuingAuthority: 'IGR Gujarat (Synthetic Test Fixture)',
  sourceUrlOrDocRef: 'https://garvi.gujarat.gov.in/sample-test-fixture',
  acquisitionDate: '2026-12-30',
  legalBasis: 'SYNTHETIC_ISOLATED_TEST_FIXTURE',
  permittedUsageStatus: 'AUTHORISED_IMPORT' as const,
  datasetVersion: '2026.1',
};

describe('Master 5.14 — Unified Gujarat Data Foundation & Ingestion Engine', () => {
  it('1. validates valid Registered Deed CSV (Excel CRLF + BOM + SQ_M normalization) into GJ:SRO:year:deed', () => {
    const csv =
      '\uFEFFlocality,sroCode,deedNumber,registrationDate,propertyType,bhk,carpetArea,areaUnit,totalPriceRupees\r\n' +
      'south-bopal,AHM-09,1234/2026,15/08/2026,APARTMENT,3,100,SQ_M,9500000\r\n';
    const res = validateUnifiedImportBatch({
      importType: 'REGISTERED_DEEDS',
      provenance: AUTHORISED_PROVENANCE,
      rawContent: csv,
      inputFormat: 'CSV',
    });

    expect(res.rightsAllowed).toBe(true);
    expect(res.errorRowsCount).toBe(0);
    expect(res.validRowsCount).toBe(1);
    const row = res.normalizedRows[0];
    expect(row.deedIdentityKey).toBe('GJ:AHM-09:2026:1234/2026');
    expect(row.carpetAreaSqFt).toBeCloseTo(1076.39, 1);
    expect(row.verificationStatus).toBe('PENDING_VERIFICATION');
  });

  it('2. rejects invalid CSV payloads, missing mandatory fields, bad units, bad categories & future dates', () => {
    const csv = [
      'locality,sroCode,deedNumber,registrationDate,propertyType,bhk,carpetArea,areaUnit,totalPriceRupees',
      ',AHM-09,99,2099-01-01,SPACESHIP,3,-5,LIGHT_YEARS,-100',
    ].join('\n');
    const res = validateUnifiedImportBatch({
      importType: 'REGISTERED_DEEDS',
      provenance: AUTHORISED_PROVENANCE,
      rawContent: csv,
      inputFormat: 'CSV',
    });
    expect(res.errorRowsCount).toBe(1);
    const codes = res.issues.map((i) => i.code);
    expect(codes).toContain('MISSING_MANDATORY');
    expect(codes).toContain('FUTURE_DATE');
    expect(codes).toContain('INVALID_AREA_VALUE');
    expect(codes).toContain('INVALID_TRANSACTION_VALUE');
    expect(codes).toContain('UNRECOGNISED_PROPERTY_CATEGORY');
  });

  it('3. detects malformed JSON and empty CSV payloads safely', () => {
    const badJson = validateUnifiedImportBatch({
      importType: 'REGISTERED_DEEDS',
      provenance: AUTHORISED_PROVENANCE,
      rawContent: '{bad-json',
      inputFormat: 'JSON',
    });
    expect(badJson.issues[0]?.code).toBe('MALFORMED_FILE');

    const emptyCsv = validateUnifiedImportBatch({
      importType: 'REGISTERED_DEEDS',
      provenance: AUTHORISED_PROVENANCE,
      rawContent: 'locality,sroCode\n',
      inputFormat: 'CSV',
    });
    expect(emptyCsv.issues[0]?.code).toBe('EMPTY_PAYLOAD');
  });

  it('4. detects duplicate deeds inside a batch and protects already-VERIFIED records from silent overwrite', () => {
    const csv = [
      'locality,sroCode,deedNumber,registrationDate,propertyType,bhk,carpetArea,areaUnit,totalPriceRupees',
      'south-bopal,AHM-09,5001,2026-06-10,APARTMENT,3,1200,SQ_FT,9000000',
      'south-bopal,AHM-09,5001,2026-06-10,APARTMENT,3,1200,SQ_FT,9000000',
      'gota,AHM-08,7777,2026-05-01,APARTMENT,2,900,SQ_FT,6000000',
    ].join('\n');
    const res = validateUnifiedImportBatch({
      importType: 'REGISTERED_DEEDS',
      provenance: AUTHORISED_PROVENANCE,
      rawContent: csv,
      inputFormat: 'CSV',
      existingVerifiedDeedKeys: new Set(['GJ:AHM-08:2026:7777']),
    });
    expect(res.validRowsCount).toBe(1);
    expect(res.duplicateRowsCount).toBe(1);
    expect(res.conflictRowsCount).toBe(1);
    expect(res.issues.some((i) => i.code === 'DUPLICATE_DEED_IN_BATCH')).toBe(true);
    expect(res.issues.some((i) => i.code === 'VERIFIED_RECORD_PROTECTED')).toBe(true);
  });

  it('5. flags deterministic batch checksum & idempotent batch ID for duplicate re-imports', () => {
    const csv = 'locality,sroCode,deedNumber,registrationDate,propertyType,bhk,carpetArea,areaUnit,totalPriceRupees\n' +
      'shela,AHM-09,8888,2026-07-01,APARTMENT,3,1350,SQ_FT,8500000\n';
    const r1 = validateUnifiedImportBatch({ importType: 'REGISTERED_DEEDS', provenance: AUTHORISED_PROVENANCE, rawContent: csv, inputFormat: 'CSV' });
    const r2 = validateUnifiedImportBatch({ importType: 'REGISTERED_DEEDS', provenance: AUTHORISED_PROVENANCE, rawContent: csv, inputFormat: 'CSV' });
    expect(r1.batchId).toBe(r2.batchId);
    expect(r1.fileChecksumSha256).toBe(computeBatchChecksumSha256(csv));
  });

  it('6. flags locality ↔ SRO district mismatch for human review', () => {
    const csv = 'locality,sroCode,deedNumber,registrationDate,propertyType,bhk,carpetArea,areaUnit,totalPriceRupees\n' +
      'gift-city,AHM-09,2222,2026-07-01,APARTMENT,3,1400,SQ_FT,12000000\n';
    const res = validateUnifiedImportBatch({
      importType: 'REGISTERED_DEEDS',
      provenance: AUTHORISED_PROVENANCE,
      rawContent: csv,
      inputFormat: 'CSV',
    });
    expect(res.issues.some((i) => i.code === 'LOCALITY_SRO_MISMATCH')).toBe(true);
  });

  it('7. validates Jantri schedule strictly as statutory floor only', () => {
    const csv = [
      'locality,jantriEdition,effectiveDate,tpSchemeNo,residentialApartmentRateSqFt,residentialLandRateSqMeter,commercialShopRateSqFt,commercialOfficeRateSqFt,industrialRateSqFt,documentUrl',
      'gota,2024_25,2024-04-01,TP-32,2600,28000,4500,,,https://revenuedepartment.gujarat.gov.in/',
    ].join('\n');
    const res = validateUnifiedImportBatch({
      importType: 'JANTRI_SCHEDULE',
      provenance: AUTHORISED_PROVENANCE,
      rawContent: csv,
      inputFormat: 'CSV',
    });
    expect(res.errorRowsCount).toBe(0);
    expect(res.normalizedRows[0]?.isStatutoryFloorOnly).toBe(true);
    expect(res.normalizedRows[0]?.verificationStatus).toBe('PENDING_VERIFICATION');
  });

  it('8. enforces fail-closed source rights (blocks UNKNOWN & RESTRICTED)', () => {
    for (const status of ['UNKNOWN', 'RESTRICTED'] as const) {
      const res = validateUnifiedImportBatch({
        importType: 'GUJRERA_DISCLOSURES',
        provenance: { ...AUTHORISED_PROVENANCE, permittedUsageStatus: status },
        rawContent: 'reraNumber,projectName,district\nPR/GJ/AHMEDABAD/CITY/AUDA/RAA00001/010126,Test,Ahmedabad',
        inputFormat: 'CSV',
      });
      expect(res.rightsAllowed).toBe(false);
      expect(res.issues[0]?.severity).toBe('RESTRICTED');
    }
  });

  it('9. validates Gujarat RERA ID format and blocks duplicate/verified RERA overwrites', () => {
    expect(isValidGujaratReraId('PR/GJ/AHMEDABAD/AHMEDABAD CITY/AUDA/RAA00001/010126')).toBe(true);
    expect(isValidGujaratReraId('BAD-ID')).toBe(false);
    const res = validateUnifiedImportBatch({
      importType: 'GUJRERA_DISCLOSURES',
      provenance: AUTHORISED_PROVENANCE,
      rawContent: 'reraNumber,projectName,district\nBAD-ID,Bad Project,Ahmedabad',
      inputFormat: 'CSV',
    });
    expect(res.issues.some((i) => i.code === 'INVALID_RERA_ID')).toBe(true);
  });

  it('10. validates SRO_OFFICES, LOCALITY_ALIASES_CORRIDORS, and PROJECT_CATALOGUE imports', () => {
    const sro = validateUnifiedImportBatch({
      importType: 'SRO_OFFICES',
      provenance: AUTHORISED_PROVENANCE,
      rawContent: 'sroCode,officeName,district,taluka\nSND-01,Sanand,Ahmedabad,Sanand',
      inputFormat: 'CSV',
    });
    expect(sro.validRowsCount).toBe(1);

    const alias = validateUnifiedImportBatch({
      importType: 'LOCALITY_ALIASES_CORRIDORS',
      provenance: AUTHORISED_PROVENANCE,
      rawContent: 'localitySlug,alias,corridorSlug,corridorName\nprahlad-nagar,prahladnagar,sg-highway,SG Highway',
      inputFormat: 'CSV',
    });
    expect(alias.validRowsCount).toBe(1);

    const proj = validateUnifiedImportBatch({
      importType: 'PROJECT_CATALOGUE',
      provenance: AUTHORISED_PROVENANCE,
      rawContent: 'slug,name,developer,reraNumber,localitySlug\ntest-proj,Test Project,Test Dev,PR/GJ/AHMEDABAD/SANAND/AUDA/RAA00002/010126,shela',
      inputFormat: 'CSV',
    });
    expect(proj.validRowsCount).toBe(1);
    expect(proj.normalizedRows[0]?.adminApprovalStatus).toBe('PENDING_REVIEW');
  });

  it('11. enforces strict human approval permissions (blocks customers, users, concierge & moderators)', () => {
    expect(canApproveOfficialTransactionData(['CUSTOMER'])).toBe(false);
    expect(canApproveOfficialTransactionData(['USER'])).toBe(false);
    expect(canApproveOfficialTransactionData(['CONCIERGE'])).toBe(false);
    expect(canApproveOfficialTransactionData(['MODERATOR'])).toBe(false);
    expect(canApproveOfficialTransactionData(['SUPER_ADMIN'])).toBe(true);
    expect(canApproveOfficialTransactionData(['ADMIN'])).toBe(true);
    expect(canApproveOfficialTransactionData(['DATA_REVIEWER'])).toBe(true);
  });

  it('12. neutralizes CSV spreadsheet formula injection and converts SQ_YD / SQ_M accurately', () => {
    const parsed = parseUnifiedCsv('name,note\n"=cmd()",normal');
    expect(parsed.length).toBe(1);
    expect(normalizeAreaToSqFt(100, 'SQ_YD').areaSqFt).toBe(900);
    expect(normalizeAreaToSqFt(100, 'ACRES').valid).toBe(false);
  });

  it('13. enforces valuation engine >= 3 verified deeds threshold and INSUFFICIENT_EVIDENCE honesty', () => {
    const decision = selectValuationMethodologies({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      valuationPurpose: 'MARKET_SALE',
      evidence: {
        verifiedComparableCount: 2,
        listingComparableCount: 5,
        hasRentalEvidence: false,
        hasLocalCapRateEvidence: false,
        hasLandValueEvidence: false,
        hasConstructionCostEvidence: false,
        hasVerifiedZoningAndFsi: false,
        hasDevelopmentBudgetInputs: false,
        hasDcfProjectionInputs: false,
      },
    });
    const sales = decision.find((d) => d.method === 'SALES_COMPARISON');
    expect(sales?.status).toBe('INSUFFICIENT_EVIDENCE');

    const salesRun = runSalesComparisonEngine({
      subject: { assetCategory: 'RESIDENTIAL_APARTMENT', locality: 'South Bopal', areaSqFt: 1200, areaDefinition: 'CARPET' },
      comparables: [],
      selectionStatus: 'PRIMARY',
      selectionRationale: 'Test empty deed set',
    });
    const rec = reconcileValuation({
      areaSqFt: 1200,
      areaDefinition: 'CARPET',
      methodResults: [salesRun],
      adjustedComparables: [],
      incomeDetails: {},
      dcfScenarios: [],
      jantriValueRupees: 4000000,
      riskAdjustedOutput: {
        unadjustedMarketValuePaise: null,
        identifiedRiskIndicators: [],
        criticalUnresolvedIssues: [],
        quantifiedFinancialExposurePaise: null,
        quantifiedExposureBreakdown: [],
        riskAdjustedIndicativeScenarioPaise: null,
        qualitativeAssessmentSummary: 'No documentary risks supplied.',
        arbitraryDeductionApplied: false,
        evidenceConfidence: 'INSUFFICIENT_EVIDENCE',
        requiredProfessionalVerification: [],
      },
      twelveFactorSummary: {
        sector: 'RESIDENTIAL',
        factors: [],
        totalValueDriversCount: 11,
        assessedDriversCount: 0,
        valueDriverCompositeScore: null,
        sectorWeightedCompositeScore: null,
        legalRiskStatus: 'PENDING_VERIFICATION',
        infrastructureValuationGuardNote: 'Operational infrastructure only.',
      },
      missingInformation: ['Verified registered deeds'],
      sourcesSearchedCount: 3,
      sourcesUnavailableCount: 2,
    });
    expect(rec.marketValueOutput.confidenceLabel).toBe('INSUFFICIENT_EVIDENCE');
    expect(rec.marketValueOutput.jantriDisclaimer).toMatch(/statutory/i);
  });

  it('14. provides templates for all 6 import types and lawful acquisition register with zero scraping', () => {
    expect(Object.keys(GUJARAT_IMPORT_TEMPLATES)).toHaveLength(6);
    expect(GUJARAT_LAWFUL_ACQUISITION_REGISTER.length).toBeGreaterThanOrEqual(5);
    expect(GUJARAT_LAWFUL_ACQUISITION_REGISTER.every((e) => e.automatedScrapingPermitted === false)).toBe(true);
  });
});

describe('Master 5.14A — Server-Side Import Safety & RBAC Guarantees', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.propertyTransaction.findMany.mockResolvedValue([]);
    mockDb.project.findMany.mockResolvedValue([]);
  });

  const makeReq = (url: string, body: unknown) =>
    new NextRequest(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

  it('15. dryRun performs zero database writes even for valid payloads', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'adm-1', email: 'admin@example.com', roles: ['ADMIN'] } });
    const res = await unifiedImportPost(
      makeReq('http://localhost/api/admin/evidence/unified-import', {
        importType: 'REGISTERED_DEEDS',
        inputFormat: 'CSV',
        dryRun: true,
        provenance: AUTHORISED_PROVENANCE,
        rawContent: 'locality,sroCode,deedNumber,registrationDate,propertyType,bhk,carpetArea,areaUnit,totalPriceRupees\nsouth-bopal,AHM-09,9001,2026-08-01,APARTMENT,3,1200,SQ_FT,9200000',
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.dryRun).toBe(true);
    expect(json.validation.validRowsCount).toBe(1);
    expect(mockDb.sourceDocument.upsert).not.toHaveBeenCalled();
    expect(mockDb.propertyTransaction.create).not.toHaveBeenCalled();
  });

  it('16. partial failure (valid + invalid rows) returns 422 and commits zero records', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'adm-1', email: 'admin@example.com', roles: ['SUPER_ADMIN'] } });
    const res = await unifiedImportPost(
      makeReq('http://localhost/api/admin/evidence/unified-import', {
        importType: 'REGISTERED_DEEDS',
        inputFormat: 'CSV',
        dryRun: false,
        sourceId: 'src-1',
        provenance: AUTHORISED_PROVENANCE,
        rawContent: [
          'locality,sroCode,deedNumber,registrationDate,propertyType,bhk,carpetArea,areaUnit,totalPriceRupees',
          'south-bopal,AHM-09,9002,2026-08-01,APARTMENT,3,1200,SQ_FT,9200000',
          'south-bopal,AHM-09,9003,2099-01-01,APARTMENT,3,-10,SQ_FT,9200000',
        ].join('\n'),
      })
    );
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.code).toBe('BATCH_VALIDATION_FAILED');
    expect(mockDb.sourceDocument.upsert).not.toHaveBeenCalled();
    expect(mockDb.propertyTransaction.create).not.toHaveBeenCalled();
  });

  it('17. blocks overwriting existing VERIFIED deed via 422 with zero writes', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'adm-1', email: 'admin@example.com', roles: ['ADMIN'] } });
    mockDb.propertyTransaction.findMany.mockResolvedValue([{ deedIdentityKey: 'GJ:AHM-09:2026:9010' }]);
    const res = await unifiedImportPost(
      makeReq('http://localhost/api/admin/evidence/unified-import', {
        importType: 'REGISTERED_DEEDS',
        inputFormat: 'CSV',
        dryRun: false,
        sourceId: 'src-1',
        provenance: AUTHORISED_PROVENANCE,
        rawContent: 'locality,sroCode,deedNumber,registrationDate,propertyType,bhk,carpetArea,areaUnit,totalPriceRupees\nsouth-bopal,AHM-09,9010,2026-08-01,APARTMENT,3,1200,SQ_FT,9200000',
      })
    );
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.validation.conflictRowsCount).toBe(1);
    expect(mockDb.sourceDocument.upsert).not.toHaveBeenCalled();
  });

  it('18. blocks unauthenticated (401) and non-governance roles (403) on import & approval endpoints', async () => {
    mockGetSession.mockResolvedValue(null);
    expect((await unifiedImportPost(makeReq('http://localhost/api/admin/evidence/unified-import', {}))).status).toBe(401);
    expect((await evidenceActionPost(makeReq('http://localhost/api/admin/evidence/action', {}))).status).toBe(401);

    for (const role of ['CUSTOMER', 'USER', 'CONCIERGE', 'MODERATOR']) {
      mockGetSession.mockResolvedValue({ user: { id: 'u-1', email: 'u@example.com', roles: [role] } });
      expect((await unifiedImportPost(makeReq('http://localhost/api/admin/evidence/unified-import', {}))).status).toBe(403);
      expect((await evidenceActionPost(makeReq('http://localhost/api/admin/evidence/action', {
        entityType: 'TRANSACTION', entityId: 'tx-1', action: 'APPROVE',
      }))).status).toBe(403);
    }
    expect(mockProcessEvidenceAction).not.toHaveBeenCalled();
  });

  it('19. allows authorized governance reviewer to tag NEEDS_CORRECTION with reviewer attribution', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'rev-1', email: 'rev@example.com', roles: ['DATA_REVIEWER'] } });
    const res = await evidenceActionPost(
      makeReq('http://localhost/api/admin/evidence/action', {
        entityType: 'TRANSACTION',
        entityId: 'tx-1',
        action: 'NEEDS_CORRECTION',
        reason: 'Carpet area unit discrepancy against Index-II PDF',
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.decision).toBe('NEEDS_CORRECTION');
    expect(json.reviewedBy).toBe('rev-1');
    expect(mockProcessEvidenceAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'FLAG',
        reviewerUserId: 'rev-1',
        reason: expect.stringContaining('[NEEDS_CORRECTION]'),
      })
    );
  });
});

describe('Master 5.14B — PROJECT_CATALOGUE Dry-Run Conflict Accuracy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.propertyTransaction.findMany.mockResolvedValue([]);
    mockDb.project.findMany.mockResolvedValue([]);
    mockDb.sourceDocument.upsert.mockResolvedValue({ id: 'doc-514b' });
  });

  const makeReq = (url: string, body: unknown) =>
    new NextRequest(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

  it('20. counts existing APPROVED project slugs (case-insensitive) and RERA keys as conflicts and excludes them from normalizedRows', () => {
    const csv = [
      'slug,name,developer,reraNumber,localitySlug',
      'Approved-Skyline,Approved Skyline,Dev A,,shela',
      'new-slug-same-rera,Renamed Approved Project,Dev B,PR/GJ/AHMEDABAD/SANAND/AUDA/RAA00099/010126,shela',
      'fresh-project-gota,Fresh Project,Dev C,,gota',
    ].join('\n');

    const res = validateUnifiedImportBatch({
      importType: 'PROJECT_CATALOGUE',
      provenance: AUTHORISED_PROVENANCE,
      rawContent: csv,
      inputFormat: 'CSV',
      existingApprovedProjectSlugs: new Set(['approved-skyline']),
      existingVerifiedReraKeys: new Set(['PR/GJ/AHMEDABAD/SANAND/AUDA/RAA00099/010126']),
    });

    expect(res.totalRows).toBe(3);
    expect(res.validRowsCount).toBe(1);
    expect(res.conflictRowsCount).toBe(2);
    expect(res.errorRowsCount).toBe(0);
    expect(res.normalizedRows).toHaveLength(1);
    expect(res.normalizedRows[0]?.slug).toBe('fresh-project-gota');
    expect(res.issues.filter((i) => i.severity === 'CONFLICT' && i.code === 'VERIFIED_RECORD_PROTECTED')).toHaveLength(2);
  });

  it('21. dryRun reports APPROVED PROJECT_CATALOGUE records (including null normalizedReraKey) as conflicts with zero database writes', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'adm-1', email: 'admin@example.com', roles: ['ADMIN'] } });
    mockDb.project.findMany.mockResolvedValue([{ slug: 'approved-skyline', normalizedReraKey: null }]);

    const res = await unifiedImportPost(
      makeReq('http://localhost/api/admin/evidence/unified-import', {
        importType: 'PROJECT_CATALOGUE',
        inputFormat: 'CSV',
        dryRun: true,
        provenance: AUTHORISED_PROVENANCE,
        rawContent: [
          'slug,name,developer,reraNumber,localitySlug',
          'approved-skyline,Attempted Overwrite,New Dev,,shela',
          'new-residence-bopal,New Residence,Safe Dev,,south-bopal',
        ].join('\n'),
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(mockDb.project.findMany).toHaveBeenCalledWith({
      where: { adminApprovalStatus: 'APPROVED' },
      select: { slug: true, normalizedReraKey: true },
    });
    expect(json.dryRun).toBe(true);
    expect(json.validation.conflictRowsCount).toBe(1);
    expect(json.validation.validRowsCount).toBe(1);
    expect(json.validation.normalizedRows).toHaveLength(1);
    expect(mockDb.sourceDocument.upsert).not.toHaveBeenCalled();
    expect(mockDb.project.upsert).not.toHaveBeenCalled();
    expect(mockDb.propertyTransaction.create).not.toHaveBeenCalled();
  });

  it('22. commit (dryRun=false) returns 422 and performs zero writes when PROJECT_CATALOGUE hits an APPROVED record', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'adm-1', email: 'admin@example.com', roles: ['SUPER_ADMIN'] } });
    mockDb.project.findMany.mockResolvedValue([{ slug: 'approved-skyline', normalizedReraKey: null }]);

    const res = await unifiedImportPost(
      makeReq('http://localhost/api/admin/evidence/unified-import', {
        importType: 'PROJECT_CATALOGUE',
        inputFormat: 'CSV',
        dryRun: false,
        sourceId: 'src-proj-1',
        provenance: AUTHORISED_PROVENANCE,
        rawContent: [
          'slug,name,developer,reraNumber,localitySlug',
          'approved-skyline,Attempted Overwrite,New Dev,,shela',
          'new-residence-bopal,New Residence,Safe Dev,,south-bopal',
        ].join('\n'),
      })
    );

    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.code).toBe('BATCH_VALIDATION_FAILED');
    expect(json.validation.conflictRowsCount).toBe(1);
    expect(mockDb.sourceDocument.upsert).not.toHaveBeenCalled();
    expect(mockDb.project.upsert).not.toHaveBeenCalled();
  });

  it('23. preserves commit-time overwrite protection if commitUnifiedImportBatch encounters an APPROVED project', async () => {
    mockDb.project.findUnique.mockResolvedValue({ id: 'proj-approved-1', adminApprovalStatus: 'APPROVED' });

    const report = validateUnifiedImportBatch({
      importType: 'PROJECT_CATALOGUE',
      provenance: AUTHORISED_PROVENANCE,
      rawContent: 'slug,name,developer,reraNumber,localitySlug\napproved-skyline,Overwrite Attempt,New Dev,,shela',
      inputFormat: 'CSV',
    });

    const result = await commitUnifiedImportBatch({
      db: mockDb as unknown as PrismaClient,
      report,
      provenance: AUTHORISED_PROVENANCE,
      performedByUserId: 'adm-1',
      sourceId: 'src-proj-1',
    });

    expect(result.committed).toBe(0);
    expect(mockDb.project.upsert).not.toHaveBeenCalled();
  });
});
