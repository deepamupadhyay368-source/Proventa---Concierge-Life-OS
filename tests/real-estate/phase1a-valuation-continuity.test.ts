import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const { mockDb, mockSession } = vi.hoisted(() => ({
  mockDb: {
    valuationRequest: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    valuationMethodologyVersion: { findFirst: vi.fn() },
    propertyTransaction: { findMany: vi.fn() },
    propertyListing: { findMany: vi.fn() },
    rentalObservation: { findMany: vi.fn() },
    jantriBenchmark: { findFirst: vi.fn() },
    valuation: { upsert: vi.fn() },
    valuationEvidence: { deleteMany: vi.fn(), create: vi.fn() },
    comparableMatch: { deleteMany: vi.fn(), create: vi.fn() },
    valuationReport: { upsert: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(),
  },
  mockSession: vi.fn(),
}));

vi.mock('@/lib/db', () => ({ db: mockDb }));
vi.mock('@/lib/auth/session', () => ({ getSession: mockSession }));
vi.mock('@/lib/real-estate-intelligence/rate-limit', () => ({
  checkRateLimitAsync: vi.fn(async () => ({ allowed: true, remaining: 10, resetAt: Date.now() + 60_000 })),
  buildRateLimitHeaders: vi.fn(() => ({})),
}));

import { calculateValuationForRequest } from '@/lib/valuation/engine';
import { GET as getReportRoute, POST as postReportRoute } from '@/app/api/price/report/[id]/route';

function baseRequest(overrides: Record<string, unknown> = {}) {
  return {
    id: 'req-ambli-1',
    userId: 'user-owner-1',
    referenceNo: 'PVI-REQ-AMBLI-01',
    status: 'PENDING',
    localityId: 'loc-ambli',
    projectId: null,
    address: 'Ambli-Bopal Road, Ahmedabad',
    pincode: '380058',
    city: 'Ahmedabad',
    state: 'Gujarat',
    propertyType: 'APARTMENT',
    bhk: 3,
    carpetAreaSqFt: 1800,
    builtUpAreaSqFt: 2250,
    superBuiltUpAreaSqFt: null,
    floor: 4,
    totalFloors: 12,
    propertyAgeYears: 3,
    condition: 'GOOD',
    furnishingStatus: 'SEMI_FURNISHED',
    parkingSpaces: 1,
    askingPriceLakhs: null,
    targetOfferLakhs: null,
    payment: null,
    report: null,
    project: null,
    locality: {
      id: 'loc-ambli',
      name: 'Ambli',
      slug: 'ambli',
      city: 'Ahmedabad',
      jantriRateSqFt: null,
      grossRentalYield: null,
    },
    ...overrides,
  };
}

function makeTxn(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    deedId: `DEED-${id}`,
    localityId: 'loc-ambli',
    projectId: null,
    propertyType: 'APARTMENT',
    bhk: 3,
    carpetAreaSqFt: 1800,
    transactedPriceLakhs: 180,
    pricePerSqFtCarpet: 10000,
    floor: 4,
    registrationDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000), // 2 months ago
    verificationStatus: 'VERIFIED',
    flagReason: null,
    duplicateOfId: null,
    source: { name: 'Gujarat IGR Index-II' },
    locality: { id: 'loc-ambli', name: 'Ambli' },
    project: null,
    ...overrides,
  };
}

describe('Phase 1A — Valuation Report Continuity & Security Regression Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.valuationMethodologyVersion.findFirst.mockResolvedValue(null);
    mockDb.propertyTransaction.findMany.mockResolvedValue([]);
    mockDb.propertyListing.findMany.mockResolvedValue([]);
    mockDb.rentalObservation.findMany.mockResolvedValue([]);
    mockDb.jantriBenchmark.findFirst.mockResolvedValue(null);
    mockDb.$transaction.mockImplementation(async (fn: (tx: typeof mockDb) => Promise<unknown>) => {
      mockDb.valuation.upsert.mockResolvedValue({ id: 'val-1', calculatedAt: new Date() });
      mockDb.valuationReport.upsert.mockResolvedValue({ id: 'rpt-1' });
      return fn(mockDb);
    });
  });

  it('1. 0 verified comparables (Ambli case) -> generates INSUFFICIENT_EVIDENCE report without crashing or inventing value', async () => {
    mockDb.valuationRequest.findUnique.mockResolvedValue(baseRequest());
    const res = await calculateValuationForRequest('req-ambli-1', { bypassPaymentCheck: true });
    expect(res.reportStatus).toBe('INSUFFICIENT_EVIDENCE');
    expect(res.valuation.estimatedMidpointLakhs).toBeNull();
    expect(res.valuation.estimatedValueMinLakhs).toBeNull();
    expect(res.valuation.estimatedValueMaxLakhs).toBeNull();
    expect(res.methodEvaluations).toHaveLength(5);
    expect(res.methodEvaluations[0].status).toBe('INSUFFICIENT_EVIDENCE');
    expect(mockDb.valuationReport.upsert).toHaveBeenCalledTimes(1);
  });

  it('2. 1 verified comparable -> Sales Comparison abstains (min 3 enforced) and produces INSUFFICIENT_EVIDENCE report', async () => {
    mockDb.valuationRequest.findUnique.mockResolvedValue(baseRequest());
    mockDb.propertyTransaction.findMany.mockResolvedValue([makeTxn('t1')]);
    const res = await calculateValuationForRequest('req-ambli-1', { bypassPaymentCheck: true });
    expect(res.reportStatus).toBe('INSUFFICIENT_EVIDENCE');
    expect(res.valuation.estimatedMidpointLakhs).toBeNull();
    expect(res.methodEvaluations[0].status).toBe('INSUFFICIENT_EVIDENCE');
  });

  it('3. 2 valid comparables -> Sales Comparison abstains under unified 3-deed policy', async () => {
    mockDb.valuationRequest.findUnique.mockResolvedValue(baseRequest());
    mockDb.propertyTransaction.findMany.mockResolvedValue([makeTxn('t1'), makeTxn('t2')]);
    const res = await calculateValuationForRequest('req-ambli-1', { bypassPaymentCheck: true });
    expect(res.reportStatus).toBe('INSUFFICIENT_EVIDENCE');
    expect(res.valuation.estimatedMidpointLakhs).toBeNull();
    expect(res.methodEvaluations[0].status).toBe('INSUFFICIENT_EVIDENCE');
  });

  it('3b. 3 valid comparables -> Sales Comparison permitted and produces COMPLETE report (MODERATE confidence)', async () => {
    mockDb.valuationRequest.findUnique.mockResolvedValue(baseRequest());
    mockDb.propertyTransaction.findMany.mockResolvedValue([makeTxn('t1'), makeTxn('t2'), makeTxn('t3')]);
    const res = await calculateValuationForRequest('req-ambli-1', { bypassPaymentCheck: true });
    expect(res.reportStatus).toBe('COMPLETE');
    expect(res.valuation.estimatedMidpointLakhs).toBeGreaterThan(0);
    expect(res.methodEvaluations[0].status).toBe('QUALIFIED');
    expect(res.valuation.confidenceLevel).toBe('MODERATE');
  });

  it('3c. 4 valid low-dispersion comparables -> HIGH confidence permitted', async () => {
    mockDb.valuationRequest.findUnique.mockResolvedValue(baseRequest());
    mockDb.propertyTransaction.findMany.mockResolvedValue([makeTxn('t1'), makeTxn('t2'), makeTxn('t3'), makeTxn('t4')]);
    const res = await calculateValuationForRequest('req-ambli-1', { bypassPaymentCheck: true });
    expect(res.reportStatus).toBe('COMPLETE');
    expect(res.valuation.confidenceLevel).toBe('HIGH');
  });

  it('4. 2 records with one stale (> 24 months old) -> rejects stale record and abstains Sales Comparison', async () => {
    mockDb.valuationRequest.findUnique.mockResolvedValue(baseRequest());
    mockDb.propertyTransaction.findMany.mockResolvedValue([
      makeTxn('t1'),
      makeTxn('t2-stale', { registrationDate: new Date(Date.now() - 36 * 30 * 24 * 60 * 60 * 1000) }),
    ]);
    const res = await calculateValuationForRequest('req-ambli-1', { bypassPaymentCheck: true });
    expect(res.reportStatus).toBe('INSUFFICIENT_EVIDENCE');
    expect(res.comparableEvidence.registeredTransactions.some((t) => t.id === 't2-stale' && t.excluded)).toBe(true);
  });

  it('5. 2 records with one incompatible property type -> rejects incompatible record and abstains Sales Comparison', async () => {
    mockDb.valuationRequest.findUnique.mockResolvedValue(baseRequest({ propertyType: 'APARTMENT' }));
    mockDb.propertyTransaction.findMany.mockResolvedValue([
      makeTxn('t1'),
      makeTxn('t2-villa', { propertyType: 'VILLA' }),
    ]);
    const res = await calculateValuationForRequest('req-ambli-1', { bypassPaymentCheck: true });
    expect(res.reportStatus).toBe('INSUFFICIENT_EVIDENCE');
    expect(res.comparableEvidence.registeredTransactions.some((t) => t.id === 't2-villa' && t.excluded)).toBe(true);
  });

  it('6. Asking-price listings only -> no registered-transaction claim and INSUFFICIENT_EVIDENCE report', async () => {
    mockDb.valuationRequest.findUnique.mockResolvedValue(baseRequest());
    mockDb.propertyListing.findMany.mockResolvedValue([
      {
        id: 'l1',
        localityId: 'loc-ambli',
        carpetAreaSqFt: 1800,
        bhk: 3,
        floor: 4,
        askingPriceLakhs: 200,
        pricePerSqFtCarpet: 11111,
        listingDate: new Date(),
        listingStatus: 'ACTIVE',
        source: { name: '99acres' },
        locality: { name: 'Ambli' },
        project: null,
      },
    ]);
    const res = await calculateValuationForRequest('req-ambli-1', { bypassPaymentCheck: true });
    expect(res.reportStatus).toBe('INSUFFICIENT_EVIDENCE');
    expect(res.valuation.estimatedMidpointLakhs).toBeNull();
    expect(res.comparableEvidence.askingListings).toHaveLength(1);
  });

  it('7. Sales Comparison unavailable, Cost Approach valid (INDEPENDENT_HOUSE + Jantri land rate) -> PARTIAL report', async () => {
    mockDb.valuationRequest.findUnique.mockResolvedValue(
      baseRequest({ propertyType: 'INDEPENDENT_HOUSE', builtUpAreaSqFt: 2400 })
    );
    mockDb.jantriBenchmark.findFirst.mockResolvedValue({
      id: 'jb-1',
      jantriEdition: '2025-GJ',
      residentialLandRateSqMeter: 65000,
      residentialApartmentRateSqFt: null,
    });
    const res = await calculateValuationForRequest('req-ambli-1', { bypassPaymentCheck: true });
    expect(res.reportStatus).toBe('PARTIAL');
    expect(res.valuation.estimatedMidpointLakhs).toBeGreaterThan(0);
    expect(res.methodEvaluations.find((m) => m.method === 'COST_APPROACH')?.status).toBe('QUALIFIED');
    expect(res.methodEvaluations.find((m) => m.method === 'SALES_COMPARISON')?.status).toBe('INSUFFICIENT_EVIDENCE');
  });

  it('8. Sales Comparison unavailable, Income Approach valid -> PARTIAL report', async () => {
    mockDb.valuationRequest.findUnique.mockResolvedValue(
      baseRequest({ locality: { id: 'loc-ambli', name: 'Ambli', slug: 'ambli', city: 'Ahmedabad', jantriRateSqFt: null, grossRentalYield: 3.8 } })
    );
    mockDb.rentalObservation.findMany.mockResolvedValue([
      { id: 'r1', carpetAreaSqFt: 1800, monthlyRentRupees: 55000 },
    ]);
    const res = await calculateValuationForRequest('req-ambli-1', { bypassPaymentCheck: true });
    expect(res.reportStatus).toBe('PARTIAL');
    expect(res.valuation.estimatedMidpointLakhs).toBeGreaterThan(0);
    expect(res.methodEvaluations.find((m) => m.method === 'INCOME_CAPITALISATION')?.status).toBe('QUALIFIED');
  });

  it('9 & 10. All 5 methods unavailable -> INSUFFICIENT_EVIDENCE PDF generated and retrieved by report owner', async () => {
    mockDb.valuationRequest.findUnique.mockResolvedValue(baseRequest());
    const reportPayload = await calculateValuationForRequest('req-ambli-1', { bypassPaymentCheck: true });
    expect(reportPayload.reportStatus).toBe('INSUFFICIENT_EVIDENCE');

    mockSession.mockResolvedValue({ user: { id: 'user-owner-1', roles: ['CUSTOMER'] } });
    mockDb.valuationRequest.findUnique.mockResolvedValue({
      ...baseRequest({ status: 'COMPLETED' }),
      report: {
        id: 'rpt-1',
        status: 'READY',
        reportReference: reportPayload.reportReference,
        generatedAt: new Date(),
        reportDataJson: reportPayload,
      },
    });
    mockDb.valuationReport.update.mockResolvedValue({});

    const req = new NextRequest('https://www.proventa.in/api/price/report/req-ambli-1?download=pdf');
    const resp = await getReportRoute(req, { params: Promise.resolve({ id: 'req-ambli-1' }) });
    expect(resp.status).toBe(200);
    expect(resp.headers.get('content-type')).toBe('application/pdf');
    const bytes = Buffer.from(await resp.arrayBuffer());
    expect(bytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it('11. Cross-tenant PDF retrieval -> HTTP 403', async () => {
    mockSession.mockResolvedValue({ user: { id: 'other-user-999', roles: ['CUSTOMER'] } });
    mockDb.valuationRequest.findUnique.mockResolvedValue({
      ...baseRequest({ status: 'COMPLETED' }),
      report: { id: 'rpt-1', status: 'READY', reportReference: 'PVI-VAL-TEST' },
    });
    const req = new NextRequest('https://www.proventa.in/api/price/report/req-ambli-1?download=pdf');
    const resp = await getReportRoute(req, { params: Promise.resolve({ id: 'req-ambli-1' }) });
    expect(resp.status).toBe(403);
  });

  it('12. Unauthenticated report retrieval -> HTTP 401', async () => {
    mockSession.mockResolvedValue(null);
    mockDb.valuationRequest.findUnique.mockResolvedValue({
      ...baseRequest({ status: 'COMPLETED' }),
      report: { id: 'rpt-1', status: 'READY', reportReference: 'PVI-VAL-TEST' },
    });
    const req = new NextRequest('https://www.proventa.in/api/price/report/req-ambli-1?download=pdf');
    const resp = await getReportRoute(req, { params: Promise.resolve({ id: 'req-ambli-1' }) });
    expect(resp.status).toBe(401);
  });

  it('13. Duplicate report-generation request -> idempotent (returns alreadyProcessed: true, no duplicate generation)', async () => {
    mockSession.mockResolvedValue({ user: { id: 'user-owner-1', roles: ['CUSTOMER'] } });
    mockDb.valuationRequest.findUnique.mockResolvedValue({
      ...baseRequest({ status: 'COMPLETED' }),
      report: { id: 'rpt-1', status: 'READY', reportReference: 'PVI-VAL-EXISTING' },
    });
    const req = new NextRequest('https://www.proventa.in/api/price/report/req-ambli-1', { method: 'POST' });
    const resp = await postReportRoute(req, { params: Promise.resolve({ id: 'req-ambli-1' }) });
    const json = await resp.json();
    expect(resp.status).toBe(200);
    expect(json.alreadyProcessed).toBe(true);
    expect(json.reportReference).toBe('PVI-VAL-EXISTING');
    expect(mockDb.$transaction).not.toHaveBeenCalled();
  });
});
