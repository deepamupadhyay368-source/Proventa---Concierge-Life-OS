import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  requireAuth: vi.fn(),
  findFirstHomeSub: vi.fn(),
  findUniqueProfile: vi.fn(),
  findFirstPayment: vi.fn(),
  updatePayment: vi.fn(),
  upsertProfile: vi.fn(),
  createAuditLog: vi.fn(),
  verifyPaymentSignature: vi.fn(),
  findManyProjects: vi.fn(),
  findUniquePassport: vi.fn(),
  updatePassport: vi.fn(),
  findUniqueMaint: vi.fn(),
  updateMaint: vi.fn(),
  deleteMaint: vi.fn(),
  findUniqueTimeline: vi.fn(),
  deleteTimeline: vi.fn(),
  findManyPassports: vi.fn(),
  findManyValCases: vi.fn(),
  findManyObs: vi.fn(),
  findManyInfra: vi.fn(),
  findManyLocs: vi.fn(),
  groupByTx: vi.fn(),
  groupByJantri: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getSession: mocks.getSession,
  requireAuth: mocks.requireAuth,
  requireAdmin: vi.fn(),
}));

vi.mock('@/lib/audit', () => ({
  createAuditLog: mocks.createAuditLog,
}));

vi.mock('@/lib/payments/razorpay', () => ({
  verifyPaymentSignature: mocks.verifyPaymentSignature,
}));

vi.mock('@/lib/real-estate-intelligence/rate-limit', () => ({
  checkRateLimitAsync: vi.fn().mockResolvedValue({ allowed: true, remaining: 99, resetAtMs: Date.now() + 60000 }),
  buildRateLimitHeaders: vi.fn().mockReturnValue({}),
  getClientIpFromHeaders: vi.fn().mockReturnValue('127.0.0.1'),
}));

vi.mock('@/lib/db', () => ({
  db: {
    $transaction: async (fn: (tx: unknown) => unknown) =>
      fn({
        payment: { update: mocks.updatePayment },
        customerProfile: { upsert: mocks.upsertProfile },
      }),
    homeSubscription: { findFirst: mocks.findFirstHomeSub },
    customerProfile: {
      findUnique: mocks.findUniqueProfile,
      upsert: mocks.upsertProfile,
    },
    payment: {
      findFirst: mocks.findFirstPayment,
      update: mocks.updatePayment,
    },
    project: { findMany: mocks.findManyProjects },
    propertyPassport: {
      findUnique: mocks.findUniquePassport,
      findMany: mocks.findManyPassports,
      update: mocks.updatePassport,
      count: vi.fn().mockResolvedValue(0),
    },
    propertyMaintenance: {
      findUnique: mocks.findUniqueMaint,
      update: mocks.updateMaint,
      delete: mocks.deleteMaint,
    },
    propertyTimelineEvent: {
      findUnique: mocks.findUniqueTimeline,
      delete: mocks.deleteTimeline,
    },
    valuationCase: { findMany: mocks.findManyValCases },
    marketObservation: { findMany: mocks.findManyObs },
    infrastructureAsset: { findMany: mocks.findManyInfra },
    locality: { findMany: mocks.findManyLocs },
    propertyTransaction: { groupBy: mocks.groupByTx },
    jantriBenchmark: { groupBy: mocks.groupByJantri },
  },
}));

import { resolveUserRealEstatePlan } from '@/lib/real-estate-intelligence/entitlements';
import { POST as verifyMembership } from '@/app/api/membership/verify/route';
import { GET as compareProjects } from '@/app/api/real-estate/projects/compare/route';
import {
  GET as getPropertyOs,
  POST as postPropertyOs,
  PATCH as patchPropertyOs,
  DELETE as deletePropertyOs,
} from '@/app/api/real-estate/property-os/route';
import { GET as getMarket } from '@/app/api/real-estate/market/route';
import { evaluateFinancialOwnershipCosts } from '@/lib/valuation/factors/factor-11-financial-ownership-costs';
import { buildValuationIntelligencePdf } from '@/lib/valuation-intelligence/report-builder';
import { runExtendedTwelveFactorAnalysis } from '@/lib/valuation-intelligence/twelve-factor-adapter';
import { reconcileValuation } from '@/lib/valuation-intelligence/reconciliation-engine';
import { buildRiskAdjustedAssessment } from '@/lib/valuation-intelligence/risk-integration';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Stage D — Entitlements & Membership Verification Safety', () => {
  it('maps active non-expired CustomerProfile Family membership to INVESTOR tier', async () => {
    mocks.findFirstHomeSub.mockResolvedValue(null);
    mocks.findUniqueProfile.mockResolvedValue({
      membershipPlan: 'Family',
      membershipStatus: 'ACTIVE',
      membershipRenewsAt: new Date(Date.now() + 86_400_000),
    });
    const plan = await resolveUserRealEstatePlan('user-1', ['CUSTOMER']);
    expect(plan.tier).toBe('INVESTOR');
    expect(plan.maxPropertyPassports).toBe(35);
  });

  it('falls back to FREE tier when CustomerProfile membership is expired', async () => {
    mocks.findFirstHomeSub.mockResolvedValue(null);
    mocks.findUniqueProfile.mockResolvedValue({
      membershipPlan: 'Premium',
      membershipStatus: 'ACTIVE',
      membershipRenewsAt: new Date(Date.now() - 86_400_000),
    });
    const plan = await resolveUserRealEstatePlan('user-1', ['CUSTOMER']);
    expect(plan.tier).toBe('FREE');
  });

  it('rejects /api/membership/verify with 404 when order does not exist', async () => {
    mocks.requireAuth.mockResolvedValue({ id: 'user-a' });
    mocks.verifyPaymentSignature.mockReturnValue(true);
    mocks.findFirstPayment.mockResolvedValue(null);

    const res = await verifyMembership(
      new NextRequest('http://localhost/api/membership/verify', {
        method: 'POST',
        body: JSON.stringify({ orderId: 'ord_missing', paymentId: 'pay_1', signature: 'sig', planId: 'family' }),
      })
    );
    expect(res.status).toBe(404);
    expect(mocks.upsertProfile).not.toHaveBeenCalled();
  });

  it('rejects cross-user payment replay with 403', async () => {
    mocks.requireAuth.mockResolvedValue({ id: 'user-b' });
    mocks.verifyPaymentSignature.mockReturnValue(true);
    mocks.findFirstPayment.mockResolvedValue({
      id: 'p1',
      currency: 'INR',
      amount: 69900,
      status: 'PENDING',
      customer: { userId: 'user-a' },
    });

    const res = await verifyMembership(
      new NextRequest('http://localhost/api/membership/verify', {
        method: 'POST',
        body: JSON.stringify({ orderId: 'ord_a', paymentId: 'pay_a', signature: 'sig', planId: 'family' }),
      })
    );
    expect(res.status).toBe(403);
    expect(mocks.updatePayment).not.toHaveBeenCalled();
  });

  it('returns alreadyVerified=true idempotently for already CAPTURED payment', async () => {
    mocks.requireAuth.mockResolvedValue({ id: 'user-a' });
    mocks.verifyPaymentSignature.mockReturnValue(true);
    mocks.findFirstPayment.mockResolvedValue({
      id: 'p1',
      currency: 'INR',
      amount: 69900,
      status: 'CAPTURED',
      customer: { userId: 'user-a' },
    });
    mocks.findUniqueProfile.mockResolvedValue({
      membershipPlan: 'Family',
      membershipStatus: 'ACTIVE',
      membershipStartedAt: new Date('2026-12-01T00:00:00Z'),
      membershipRenewsAt: new Date('2026-12-31T00:00:00Z'),
    });

    const res = await verifyMembership(
      new NextRequest('http://localhost/api/membership/verify', {
        method: 'POST',
        body: JSON.stringify({ orderId: 'ord_a', paymentId: 'pay_a', signature: 'sig', planId: 'family' }),
      })
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.alreadyVerified).toBe(true);
    expect(mocks.upsertProfile).not.toHaveBeenCalled();
  });
});

describe('Stage D — Projects Compare & Market Coverage Honesty', () => {
  it('uses UNSPECIFIED (never silent Ahmedabad) when locality and district are null', async () => {
    mocks.findManyProjects.mockResolvedValue([
      {
        slug: 'proj-a',
        name: 'Project A',
        developer: null,
        district: null,
        reraNumber: 'PR/GJ/1',
        possessionStatus: null,
        priceRangeMinLakhs: null,
        priceRangeMaxLakhs: null,
        carpetAreaRangeMin: null,
        carpetAreaRangeMax: null,
        verificationBadge: 'OFFICIALLY_VERIFIED',
        publicationStatus: 'PUBLISHED',
        totalUnits: 120,
        openSpaceRatioPercent: 45,
        locality: null,
      },
      {
        slug: 'proj-b',
        name: 'Project B',
        developer: 'Dev B',
        district: 'Gandhinagar',
        reraNumber: null,
        possessionStatus: 'UNDER_CONSTRUCTION',
        priceRangeMinLakhs: 90,
        priceRangeMaxLakhs: 110,
        carpetAreaRangeMin: 1000,
        carpetAreaRangeMax: 1200,
        verificationBadge: 'UNVERIFIED',
        publicationStatus: 'PUBLISHED',
        totalUnits: 60,
        openSpaceRatioPercent: null,
        locality: null,
      },
    ]);

    const res = await compareProjects(
      new NextRequest('http://localhost/api/real-estate/projects/compare?slugs=proj-a,proj-b')
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.projects[0].locality).toBe('UNSPECIFIED');
    expect(json.projects[0].totalUnits).toBe(120);
    expect(json.projects[1].locality).toBe('Gandhinagar');
    const whereArg = mocks.findManyProjects.mock.calls[0][0].where;
    expect(whereArg.isPubliclyVisible).toBe(true);
  });

  it('reports separated eligible transactionCoverage and jantriCoverage per corridor', async () => {
    mocks.findManyObs.mockResolvedValue([]);
    mocks.findManyInfra.mockResolvedValue([]);
    mocks.findManyLocs.mockResolvedValue([{ id: 'loc-bopal', slug: 'bopal', name: 'Bopal' }]);
    mocks.groupByTx.mockResolvedValue([{ localityId: 'loc-bopal', _count: { _all: 4 } }]);
    mocks.groupByJantri.mockResolvedValue([{ localityId: 'loc-bopal', _count: { _all: 2 } }]);

    const res = await getMarket(new NextRequest('http://localhost/api/real-estate/market?locality=bopal'));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.corridors[0].benchmark.status).toBe('INSUFFICIENT_DATA');
    expect(json.corridors[0].transactionCoverage).toEqual({
      eligibleRegisteredDeeds: 4,
      status: 'ELIGIBLE_MINIMUM_MET',
    });
    expect(json.corridors[0].jantriCoverage.activeStatutoryEntries).toBe(2);
    expect(json.corridors[0].jantriCoverage.separationNote).toMatch(/strictly separated/i);
  });
});

describe('Stage D — Property OS Lifecycle CRUD & Security', () => {
  it('returns valuationHistory alongside owner portfolio summary', async () => {
    mocks.getSession.mockResolvedValue({ user: { id: 'user-a' } });
    mocks.findManyPassports.mockResolvedValue([]);
    mocks.findManyValCases.mockResolvedValue([
      {
        id: 'vc-1',
        referenceCode: 'PV-VAL-001',
        propertyTitle: 'Test Unit',
        locality: 'Bopal',
        city: 'Ahmedabad',
        assetCategory: 'APARTMENT',
        status: 'EVALUATED',
        confidenceLabel: 'INSUFFICIENT_EVIDENCE',
        marketValueMidPaise: BigInt(750000000),
        lastEvaluatedAt: new Date('2026-12-29T00:00:00Z'),
      },
    ]);

    const res = await getPropertyOs();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.valuationHistory).toHaveLength(1);
    expect(json.valuationHistory[0].marketValueMidPaise).toBe('750000000');
  });

  it('rejects path-traversal documentKey on legacy ADD_DOCUMENT metadata action', async () => {
    mocks.getSession.mockResolvedValue({ user: { id: 'user-a' } });
    mocks.findUniquePassport.mockResolvedValue({ id: 'pp-1', ownerUserId: 'user-a', deletedAt: null });

    const res = await postPropertyOs(
      new NextRequest('http://localhost/api/real-estate/property-os', {
        method: 'POST',
        body: JSON.stringify({ action: 'ADD_DOCUMENT', passportId: 'pp-1', documentKey: '../secret/file.pdf' }),
      })
    );
    expect(res.status).toBe(400);
  });

  it('blocks cross-tenant UPDATE_MAINTENANCE and supports owner completion + soft-delete PASSPORT', async () => {
    mocks.getSession.mockResolvedValue({ user: { id: 'user-b' } });
    mocks.findUniqueMaint.mockResolvedValue({ id: 'm-1', ownerUserId: 'user-a', status: 'OPEN', completedDate: null });

    const denyRes = await patchPropertyOs(
      new NextRequest('http://localhost/api/real-estate/property-os', {
        method: 'PATCH',
        body: JSON.stringify({ action: 'UPDATE_MAINTENANCE', id: 'm-1', status: 'COMPLETED' }),
      })
    );
    expect(denyRes.status).toBe(403);

    mocks.getSession.mockResolvedValue({ user: { id: 'user-a' } });
    mocks.updateMaint.mockResolvedValue({
      id: 'm-1',
      status: 'COMPLETED',
      costPaise: BigInt(150000),
      completedDate: new Date(),
    });
    const okRes = await patchPropertyOs(
      new NextRequest('http://localhost/api/real-estate/property-os', {
        method: 'PATCH',
        body: JSON.stringify({ action: 'UPDATE_MAINTENANCE', id: 'm-1', status: 'COMPLETED', costRupees: 1500 }),
      })
    );
    expect(okRes.status).toBe(200);

    mocks.findUniquePassport.mockResolvedValue({ id: 'pp-1', ownerUserId: 'user-a', deletedAt: null });
    mocks.updatePassport.mockResolvedValue({ id: 'pp-1', deletedAt: new Date() });
    const delRes = await deletePropertyOs(
      new NextRequest('http://localhost/api/real-estate/property-os?type=PASSPORT&id=pp-1', {
        method: 'DELETE',
      })
    );
    const delJson = await delRes.json();
    expect(delRes.status).toBe(200);
    expect(delJson.softDeleted).toBe(true);
  });
});

describe('Stage D — 12-Factor Honesty & PDF Report Enrichment', () => {
  it('marks Factor 11 statutory schedules as indicative/unverified pending IGR confirmation', () => {
    const out = evaluateFinancialOwnershipCosts(
      { carpetAreaSqFt: 1200, bhk: 3, propertyType: 'APARTMENT', ageYears: 2, floor: 5, totalFloors: 14 } as never,
      { locality: 'Bopal', city: 'Ahmedabad' } as never,
      80
    );
    expect(out.sourceReferences.every((s) => s.verified === false)).toBe(true);
    expect(out.limitations.join(' ')).toMatch(/official IGR Gujarat/i);
  });

  it('embeds hydrated 12-factor breakdown, risk indicators, and Jantri note in valid PDF', () => {
    const tf = runExtendedTwelveFactorAnalysis({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      locationQualityScore: 78,
      comparableEvidenceScore: 55,
      infrastructureStage: 'PROPOSED',
      infrastructureAccessScore: 90,
      legalRegulatoryStatus: 'ISSUES_FLAGGED',
    });
    const risk = buildRiskAdjustedAssessment({
      unadjustedMarketValuePaise: null,
      riskIndicators: [
        {
          category: 'TITLE_OWNERSHIP',
          severity: 'HIGH',
          title: 'Pending title chain verification',
          description: 'Prior deed copy awaiting inspection.',
          evidenceReference: 'DOC-REF-1',
        },
      ],
      evidenceConfidence: 'LOW',
    });
    const outputs = reconcileValuation({
      areaSqFt: 1200,
      areaDefinition: 'CARPET',
      methodResults: [],
      adjustedComparables: [],
      incomeDetails: { monthlyRentRupees: null, vacancyPct: null, rentEvidenceSource: null, grossYieldPct: null, noiAnnualPaise: null },
      dcfScenarios: [],
      jantriValueRupees: 4000000,
      riskAdjustedOutput: risk,
      twelveFactorSummary: tf,
      missingInformation: ['Verified registered sale deeds'],
      sourcesSearchedCount: 5,
      sourcesUnavailableCount: 2,
    });
    const { pdfBuffer, sha256, pageCount } = buildValuationIntelligencePdf({
      referenceCode: 'PV-STAGED-001',
      propertyTitle: 'Stage D Test Residence',
      assetCategory: 'APARTMENT',
      valuationPurpose: 'MARKET_VALUATION',
      locality: 'Bopal',
      city: 'Ahmedabad',
      state: 'Gujarat',
      areaSummary: '1200 SQ_FT (CARPET)',
      methodologyVersion: 'v2.0',
      reportVersion: 1,
      methodResults: [],
      outputs,
    });
    expect(pdfBuffer.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(sha256).toHaveLength(64);
    expect(pageCount).toBeGreaterThanOrEqual(1);
    expect(tf.factors.find((f) => f.factorNumber === 3)?.score).toBe(50);
    expect(tf.factors.find((f) => f.factorNumber === 10)?.status).toBe('SEPARATED_RISK_GATE');
    expect(tf.factors.find((f) => f.factorNumber === 12)?.score).toBeNull();
  });
});
