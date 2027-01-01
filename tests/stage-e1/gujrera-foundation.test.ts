import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  findFirstProject: vi.fn(),
  findUniqueProject: vi.fn(),
  countProjects: vi.fn(),
  findFirstJantri: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  requireAdmin: mocks.requireAdmin,
  getSession: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/lib/db', () => ({
  db: {
    project: {
      findFirst: mocks.findFirstProject,
      findUnique: mocks.findUniqueProject,
      count: mocks.countProjects,
    },
    jantriBenchmark: {
      findFirst: mocks.findFirstJantri,
    },
    gujReraSourceRegistry: {
      upsert: vi.fn(),
      findUnique: vi.fn(),
    },
    gujReraImportBatch: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
    },
  },
}));

import {
  normalizeReraRegistrationNo,
  normalizePromoterName,
  buildProjectSlug,
  buildDeveloperSlug,
  computeImportItemDedupeKey,
} from '@/lib/data-intelligence/gujrera/gujrera-identity';
import { resolveGujReraGeography } from '@/lib/data-intelligence/gujrera/gujrera-geography';
import {
  evaluateImportPermission,
  GUJRERA_INITIAL_SOURCE_REGISTRY,
} from '@/lib/data-intelligence/gujrera/gujrera-rights';
import {
  parseCsvRows,
  buildFieldProvenance,
  gujReraImportRecordSchema,
} from '@/lib/data-intelligence/gujrera/gujrera-csv-parser';
import { buildGujReraProjectIndicators } from '@/lib/data-intelligence/gujrera/gujrera-indicators';
import { AVM_ELIGIBLE_TRANSACTION_WHERE } from '@/lib/data-intelligence/canonical-foundation';
import { GET as getAdminOverview } from '@/app/api/admin/gujrera/overview/route';
import { GET as getAdminSources, POST as postAdminSources } from '@/app/api/admin/gujrera/sources/route';
import { GET as getAdminImports, POST as postAdminImports } from '@/app/api/admin/gujrera/imports/route';
import { GET as getAdminReview, POST as postAdminReview } from '@/app/api/admin/gujrera/review/route';
import { GET as getProjectBySlug } from '@/app/api/projects/[slug]/route';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Stage E.1 — GujRERA Identity, Dedupe & Promoter Resolution', () => {
  it('1. normalizes GujRERA registration keys deterministically and rejects invalid strings', () => {
    expect(normalizeReraRegistrationNo(' pr/gj/ahmedabad/auda/raa00123/010124 ')).toBe(
      'PR/GJ/AHMEDABAD/AUDA/RAA00123/010124'
    );
    expect(normalizeReraRegistrationNo('PR\\GJ\\GANDHINAGAR\\001')).toBe('PR/GJ/GANDHINAGAR/001');
    expect(normalizeReraRegistrationNo('bad')).toBeNull();
    expect(normalizeReraRegistrationNo(null)).toBeNull();

    const k1 = computeImportItemDedupeKey({
      sourceCode: 'GUJRERA_ADMIN_DOCUMENT_IMPORT',
      normalizedRera: 'PR/GJ/AHMEDABAD/001',
      rowIndex: 0,
    });
    const k2 = computeImportItemDedupeKey({
      sourceCode: 'GUJRERA_ADMIN_DOCUMENT_IMPORT',
      normalizedRera: 'PR/GJ/AHMEDABAD/001',
      rowIndex: 5,
    });
    expect(k1).toBe(k2);
    expect(buildProjectSlug('Test Heights', 'PR/GJ/001')).toMatch(/^test-heights-[a-f0-9]{8}$/);
  });

  it('2. resolves promoter names consistently across legal entity suffixes', () => {
    const a = normalizePromoterName('Shree Infra Developers Pvt. Ltd.');
    const b = normalizePromoterName('Shree Buildcon LLP');
    expect(a).toBe('shree');
    expect(b).toBe('shree');
    expect(buildDeveloperSlug('Shree Infra Developers Pvt. Ltd.')).toBe(
      buildDeveloperSlug('Shree Buildcon LLP')
    );
  });
});

describe('Stage E.1 — CSV Parsing, Invalid Records & Field Provenance', () => {
  it('3 & 6. parses CSV safely preserving null for missing fields and rejects invalid records', () => {
    const csv = [
      'rera_number,project_name,promoter_name,district,locality,disclosed_progress_pct',
      '"PR/GJ/AHMEDABAD/001","Heights One","Alpha Realty LLP","Ahmedabad","Bopal",""',
      '"","Missing Rera","","",""',
    ].join('\n');
    const rows = parseCsvRows(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].disclosedProgressPct).toBeNull();
    const prov = buildFieldProvenance(rows[0], 'GUJRERA_ADMIN_DOCUMENT_IMPORT');
    expect(prov.projectName.status).toBe('SOURCE_SUPPLIED');
    expect(prov.disclosedProgressPct.status).toBe('MISSING_NOT_DISCLOSED');

    expect(gujReraImportRecordSchema.safeParse(rows[0]).success).toBe(true);
    expect(gujReraImportRecordSchema.safeParse(rows[1]).success).toBe(false);
  });
});

describe('Stage E.1 — Statewide Geographic Mapping (Never Default Unknown to Ahmedabad)', () => {
  it('7. resolves Wave 1 canonical locality, queues unknown locality, and supports statewide GJ districts', () => {
    const bopal = resolveGujReraGeography({ district: 'Ahmedabad', locality: 'Bopal', taluka: 'Daskroi', pinCode: '380058' });
    expect(bopal.status).toBe('RESOLVED');
    expect(bopal.localitySlug).toBe('bopal');
    expect(bopal.reviewRequired).toBe(false);

    const missing = resolveGujReraGeography({});
    expect(missing.status).toBe('AMBIGUOUS_GEO');
    expect(missing.district).toBeNull();
    expect(missing.reviewRequired).toBe(true);

    const conflict = resolveGujReraGeography({ district: 'Gandhinagar', locality: 'Bopal' });
    expect(conflict.status).toBe('AMBIGUOUS_GEO');
    expect(conflict.reviewRequired).toBe(true);

    const surat = resolveGujReraGeography({ district: 'Surat', locality: 'Vesu' });
    expect(surat.status).toBe('UNMAPPED_STATEWIDE');
    expect(surat.stateCode).toBe('GJ');
    expect(surat.district).toBe('Surat');
    expect(surat.reviewRequired).toBe(true);
  });
});

describe('Stage E.1 — Rights Classification & Source Registry Honesty', () => {
  it('8. blocks UNKNOWN and RESTRICTED rights and never assumes unverified rate limits', () => {
    expect(evaluateImportPermission('UNKNOWN', 'AUTOMATED').allowed).toBe(false);
    expect(evaluateImportPermission('UNKNOWN', 'ADMIN_IMPORT').allowed).toBe(false);
    expect(evaluateImportPermission('UNKNOWN', 'ML_TRAINING').allowed).toBe(false);
    expect(evaluateImportPermission('RESTRICTED', 'ADMIN_IMPORT').allowed).toBe(false);
    expect(evaluateImportPermission('PUBLIC_REFERENCE_ONLY', 'AUTOMATED').allowed).toBe(false);
    expect(evaluateImportPermission('PUBLIC_REFERENCE_ONLY', 'ML_TRAINING').allowed).toBe(false);
    expect(evaluateImportPermission('AUTHORISED_IMPORT', 'ADMIN_IMPORT').allowed).toBe(true);
    expect(evaluateImportPermission('AUTHORISED_IMPORT', 'ML_TRAINING').allowed).toBe(false);
    expect(evaluateImportPermission('AUTHORISED_FOR_ML', 'ML_TRAINING').allowed).toBe(true);

    const portal = GUJRERA_INITIAL_SOURCE_REGISTRY.find((s) => s.sourceCode === 'GUJRERA_PORTAL_PUBLIC');
    expect(portal?.automationPermitted).toBe(false);
    expect(portal?.retrievalFrequencyPolicy).toBe('UNVERIFIED_PENDING_PORTAL_TERMS_REVIEW');
    expect(portal?.mlRightsStatus).toBe('UNKNOWN');
  });
});

describe('Stage E.1 — Admin RBAC & Public Visibility Filtering', () => {
  it('9 & 11. rejects non-admin callers with 403 across all 4 GujRERA admin routes', async () => {
    mocks.requireAdmin.mockRejectedValue(new Error('Forbidden'));
    const statuses = await Promise.all([
      getAdminOverview().then((r) => r.status),
      getAdminSources().then((r) => r.status),
      postAdminSources(new NextRequest('http://localhost/api/admin/gujrera/sources', { method: 'POST', body: '{}' })).then((r) => r.status),
      getAdminImports().then((r) => r.status),
      postAdminImports(new NextRequest('http://localhost/api/admin/gujrera/imports', { method: 'POST', body: '{}' })).then((r) => r.status),
      getAdminReview(new NextRequest('http://localhost/api/admin/gujrera/review')).then((r) => r.status),
      postAdminReview(new NextRequest('http://localhost/api/admin/gujrera/review', { method: 'POST', body: '{}' })).then((r) => r.status),
    ]);
    expect(statuses).toEqual([403, 403, 403, 403, 403, 403, 403]);
  });

  it('10 & 12. hides UNVERIFIED_DRAFT projects (404) and returns gujreraIntelligence for PUBLISHED projects', async () => {
    mocks.findFirstProject.mockResolvedValueOnce({
      id: 'p-draft',
      slug: 'draft-proj',
      canonicalProjectId: null,
      isPubliclyVisible: false,
      publicationStatus: 'UNVERIFIED_DRAFT',
      gujreraDisclosures: [],
      regulatoryEvents: [],
      historicalSnapshots: [],
    });
    const draftRes = await getProjectBySlug(
      new NextRequest('http://localhost/api/projects/draft-proj'),
      { params: Promise.resolve({ slug: 'draft-proj' }) }
    );
    expect(draftRes.status).toBe(404);

    mocks.findFirstProject.mockResolvedValueOnce({
      id: 'p-pub',
      slug: 'pub-proj',
      localityId: 'loc-1',
      developerId: 'dev-1',
      reraNumber: 'PR/GJ/AHMEDABAD/001',
      possessionStatus: 'UNDER_CONSTRUCTION',
      registrationValidityDate: new Date('2028-12-31'),
      actualCompletionDate: null,
      canonicalProjectId: null,
      isPubliclyVisible: true,
      publicationStatus: 'PUBLISHED',
      gujreraDisclosures: [
        {
          disclosureType: 'QPR',
          filingDate: new Date('2026-10-01'),
          disclosedProgressPct: 62,
          proposedCompletionDate: new Date('2027-12-31'),
          revisedCompletionDate: new Date('2028-12-31'),
          isLatest: true,
          verificationStatus: 'VERIFIED',
        },
      ],
      regulatoryEvents: [{ eventType: 'COMPLAINT_DISPOSED', eventDate: new Date('2026-06-01'), orderNumber: 'CMP-1', appealStatus: null }],
      historicalSnapshots: [{ id: 's1' }],
    });
    mocks.findFirstJantri.mockResolvedValue(null);
    mocks.countProjects.mockResolvedValue(3);

    const pubRes = await getProjectBySlug(
      new NextRequest('http://localhost/api/projects/pub-proj'),
      { params: Promise.resolve({ slug: 'pub-proj' }) }
    );
    const json = await pubRes.json();
    expect(pubRes.status).toBe(200);
    expect(json.data.gujreraIntelligence.neverInfersFraudOrDistress).toBe(true);
    expect(json.data.gujreraIntelligence.neverReplacesRegisteredSaleDeeds).toBe(true);
    expect(json.data.gujreraIntelligence.indicators).toHaveLength(7);
  });
});

describe('Stage E.1 — Indicators & Existing Valuation Eligibility Preservation', () => {
  it('12 & 13. flags missing/stale disclosures honestly and keeps AVM_ELIGIBLE_TRANSACTION_WHERE intact', () => {
    const out = buildGujReraProjectIndicators({
      reraNumber: null,
      possessionStatus: null,
      registrationValidityDate: null,
      actualCompletionDate: null,
      disclosures: [],
      regulatoryEvents: [],
      historicalSnapshotsCount: 0,
      promoterAssociatedProjectsCount: 0,
    });
    expect(out.indicators.find((i) => i.key === 'REGISTRATION_STATUS')?.status).toBe('MISSING_DISCLOSURE');
    expect(out.indicators.find((i) => i.key === 'DISCLOSURE_FRESHNESS')?.status).toBe('MISSING_DISCLOSURE');
    expect(out.neverInfersFraudOrDistress).toBe(true);
    expect(out.neverReplacesRegisteredSaleDeeds).toBe(true);

    // Existing registered-deed eligibility policy strictly unchanged
    expect(AVM_ELIGIBLE_TRANSACTION_WHERE.recordKind).toBe('REGISTERED_DEED');
    expect(AVM_ELIGIBLE_TRANSACTION_WHERE.verificationStatus).toBe('VERIFIED');
    expect(AVM_ELIGIBLE_TRANSACTION_WHERE.identityResolutionStatus).toBe('RESOLVED');
    expect(AVM_ELIGIBLE_TRANSACTION_WHERE.supersededById).toBeNull();
    expect(AVM_ELIGIBLE_TRANSACTION_WHERE.duplicateOfId).toBeNull();
  });
});
