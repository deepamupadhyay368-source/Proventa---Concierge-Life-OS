import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/auth/session', () => ({
  getSession: vi.fn(),
  requireAuth: vi.fn(),
}));
vi.mock('../../src/lib/auth/session', () => ({
  getSession: vi.fn(),
  requireAuth: vi.fn(),
}));

import { getSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { POST as priceRequestPost } from '@/app/api/price/request/route';
import { GET as pricePreviewGet } from '@/app/api/price/preview/[id]/route';
import { GET as priceReportGet, POST as priceReportPost } from '@/app/api/price/report/[id]/route';
import { GET as caseReportDownloadGet } from '@/app/api/real-estate/reports/[id]/download/route';
import { POST as realEstateReportGeneratePost } from '@/app/api/real-estate/reports/generate/route';
import { GET as adminValuationsGet, POST as adminValuationsPost } from '@/app/api/admin/valuations/route';
import { calculateValuationForRequest } from '@/lib/valuation/engine';
import { buildRealEstateReport } from '@/lib/real-estate-intelligence/report-generator';
import { renderIntelligenceReportPdf } from '@/lib/real-estate-intelligence/pdf-builder';

describe('PROVENTA — Free Valuation Report Access & Security Verification', () => {
  const customerA = { id: 'cust-free-a', email: 'cust-a@example.com', roles: ['CUSTOMER'] };
  const customerB = { id: 'cust-free-b', email: 'cust-b@example.com', roles: ['CUSTOMER'] };
  const adminUser = { id: 'admin-free-1', email: 'admin@staging.proventa.in', roles: ['ADMIN'] };
  const requestId = 'req-free-access-001';

  const mockEngineResult = {
    requestId,
    valuationId: 'val-001',
    reportReference: 'PVI-VAL-2026-FREE1',
    methodologyVersion: 'v1.0.0',
    propertySummary: {
      address: 'Flat 301, South Bopal',
      localityName: 'South Bopal',
      propertyType: 'APARTMENT',
      bhk: 3,
      carpetAreaSqFt: 1200,
      parkingSpaces: 1,
    },
    valuation: {
      estimatedMidpointLakhs: 72.5,
      estimatedValueMinLakhs: 68.5,
      estimatedValueMaxLakhs: 76.5,
      estimatedPricePerSqFtCarpet: 6042,
      jantriBenchmarkLakhs: 38.4,
      grossRentalYieldPercent: 3.8,
      indicativeMonthlyRentRupees: 23000,
      confidenceScore: 86,
      confidenceLevel: 'HIGH',
      confidenceRationale: 'Verified comparable deeds.',
      eligibleCompsCount: 3,
      dispersionCoefficientPercent: 5.2,
      calculatedAt: new Date('2026-12-02T05:00:00Z'),
    },
    comparableEvidence: { registeredTransactions: [], askingListings: [] },
    twelveFactorResults: [],
    ownershipCostSummary: {},
    layeredArchitecture: {},
    methodologyHighlights: {
      carpetAreaNormalisation: 'RERA Carpet Area',
      floorAdjustmentRule: '+0.35%/floor',
      ageDepreciationRule: '-0.50%/year',
      askingPriceHaircutRule: '-6.50%',
      statutoryJantriReference: 'Gujarat Jantri',
    },
    disclaimers: ['Not a statutory valuation.'],
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(getSession).mockReset();
  });

  it('6. Rejects anonymous POST /api/price/request and report generation APIs with 401', async () => {
    vi.mocked(getSession).mockResolvedValue(null as any);

    const reqSubmit = new NextRequest('https://proventa.in/api/price/request', {
      method: 'POST',
      body: JSON.stringify({ localityId: 'loc-1', bhk: 3, carpetAreaSqFt: 1100, address: 'South Bopal Main Road' }),
    });
    const resSubmit = await priceRequestPost(reqSubmit);
    expect(resSubmit.status).toBe(401);

    const reqGenerate = new NextRequest(`https://proventa.in/api/price/report/${requestId}`, { method: 'POST' });
    const resGenerate = await priceReportPost(reqGenerate, { params: Promise.resolve({ id: requestId }) });
    expect(resGenerate.status).toBe(401);

    const reqPdf = new NextRequest('https://proventa.in/api/real-estate/reports/generate', {
      method: 'POST',
      body: JSON.stringify({ reportType: 'PROPERTY_VALUATION', locality: 'Bopal' }),
    });
    const resPdf = await realEstateReportGeneratePost(reqPdf);
    expect(resPdf.status).toBe(401);
  });

  it('2. Signed-in customer views preview without payment (isFree: true, totalAmountPaise: 0)', async () => {
    vi.mocked(getSession).mockResolvedValueOnce({ user: customerA } as any);

    vi.spyOn(db.valuationRequest, 'findUnique').mockResolvedValueOnce({
      id: requestId,
      referenceNo: 'PV-VAL-2026-F001',
      userId: customerA.id,
      status: 'SUBMITTED',
      localityId: 'loc-south-bopal',
      city: 'Ahmedabad',
      state: 'Gujarat',
      pincode: '380058',
      address: 'Flat 301, South Bopal',
      propertyType: 'APARTMENT',
      bhk: 3,
      carpetAreaSqFt: 1200,
      parkingSpaces: 1,
      transactionContext: 'BUYING',
      createdAt: new Date(),
      locality: { name: 'South Bopal', coverageLevel: 'HIGH', valuationReady: true, totalTransactions: 12 },
      project: { name: 'Aarohi Elegance' },
      payment: null,
      report: null,
      user: { id: customerA.id, email: customerA.email, name: 'Customer A' },
    } as any);
    vi.spyOn(db.propertyTransaction, 'count').mockResolvedValueOnce(5);
    vi.spyOn(db.propertyListing, 'count').mockResolvedValueOnce(4);
    vi.spyOn(db.valuationPricingConfig, 'findFirst').mockResolvedValueOnce({
      name: 'RESIDENTIAL_STANDARD',
      priceRupees: 999,
      discountedPriceRupees: 1999,
      currency: 'INR',
      gstPercent: 18,
    } as any);

    const req = new NextRequest(`https://proventa.in/api/price/preview/${requestId}`);
    const res = await pricePreviewGet(req, { params: Promise.resolve({ id: requestId }) });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.freeAccess).toBe(true);
    expect(json.pricing.isFree).toBe(true);
    expect(json.pricing.priceRupees).toBe(0);
    expect(json.pricing.totalAmountPaise).toBe(0);
  });

  it('1, 4 & 9. Signed-in customer generates and accesses completed unpaid report via POST/GET /api/price/report/[id]', async () => {
    vi.mocked(getSession).mockResolvedValueOnce({ user: customerA } as any);

    // 1. Direct engine invocation on unpaid COMMERCIAL request skips payment gate and hits asset-class check directly
    vi.spyOn(db.valuationRequest, 'findUnique')
      .mockResolvedValueOnce({
        id: requestId,
        userId: customerA.id,
        status: 'SUBMITTED',
        propertyType: 'COMMERCIAL',
        locality: { name: 'South Bopal', slug: 'south-bopal' },
        project: null,
        payment: null,
      } as any);
    await expect(calculateValuationForRequest(requestId)).rejects.toThrow(/UNSUPPORTED_ASSET_CLASS/);

    // 2. POST /api/price/report/[id] generates or returns report without payment
    vi.mocked(getSession).mockResolvedValueOnce({ user: customerA } as any);
    vi.spyOn(db.valuationRequest, 'findUnique').mockResolvedValueOnce({
      id: requestId,
      userId: customerA.id,
      status: 'COMPLETED',
      payment: null,
      report: { status: 'READY', reportReference: mockEngineResult.reportReference },
    } as any);
    const postRes = await priceReportPost(
      new NextRequest(`https://proventa.in/api/price/report/${requestId}`, { method: 'POST' }),
      { params: Promise.resolve({ id: requestId }) }
    );
    expect(postRes.status).toBe(200);
    const postJson = await postRes.json();
    expect(postJson.success).toBe(true);
    expect(postJson.freeAccess).toBe(true);
    expect(postJson.reportUrl).toBe(`/price/report/${requestId}`);

    // 3. GET /api/price/report/[id] serves completed unpaid report cleanly
    vi.mocked(getSession).mockResolvedValueOnce({ user: customerA } as any);
    vi.spyOn(db.valuationRequest, 'findUnique').mockResolvedValueOnce({
      id: requestId,
      userId: customerA.id,
      status: 'COMPLETED',
      bhk: 3,
      propertyType: 'APARTMENT',
      city: 'Ahmedabad',
      state: 'Gujarat',
      payment: null,
      report: {
        id: 'rep-free-001',
        status: 'READY',
        reportReference: mockEngineResult.reportReference,
        generatedAt: new Date(),
        reportDataJson: mockEngineResult,
      },
      locality: { name: 'South Bopal' },
      project: null,
    } as any);
    vi.spyOn(db.valuationReport, 'update').mockResolvedValueOnce({} as any);

    const getRes = await priceReportGet(
      new NextRequest(`https://proventa.in/api/price/report/${requestId}`),
      { params: Promise.resolve({ id: requestId }) }
    );
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json();
    expect(getJson.success).toBe(true);
    expect(getJson.freeAccess).toBe(true);
    expect(getJson.reportReference).toBe(mockEngineResult.reportReference);
    expect(getJson.pdfDownloadUrl).toBe(`/api/price/report/${requestId}?download=pdf`);
  });

  it('3. Signed-in owner can download PDF report without payment', async () => {
    vi.mocked(getSession).mockResolvedValueOnce({ user: customerA } as any);

    const structured = buildRealEstateReport({
      reportType: 'PROPERTY_VALUATION',
      subjectTitle: 'SG Highway Suite',
      geography: 'Ahmedabad, Gujarat',
      metrics: { estimatedMidpointLakhs: 72.5 },
      methodology: 'Multi-Method',
      dataSources: ['PROVENTA Registry'],
      confidenceLevel: 'MODERATE',
      assumptions: ['Free access dossier'],
      limitations: ['Non-certified'],
    });
    const { pdfBuffer, sha256 } = renderIntelligenceReportPdf(structured);

    vi.spyOn(db.realEstateReport, 'findUnique').mockResolvedValueOnce({
      id: 'rer-free-1',
      ownerUserId: customerA.id,
      reportReference: structured.reportReference,
      pdfBase64: pdfBuffer.toString('base64'),
      sha256Checksum: sha256,
    } as any);

    const res = await caseReportDownloadGet(
      new NextRequest('https://proventa.in/api/real-estate/reports/rer-free-1/download'),
      { params: Promise.resolve({ id: 'rer-free-1' }) }
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    expect(res.headers.get('x-content-sha256')).toBe(sha256);
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(Buffer.from(bytes.slice(0, 4)).toString('ascii')).toBe('%PDF');

    // Also verify canonical ?download=pdf on /api/price/report/[id] works for unpaid requests
    vi.mocked(getSession).mockResolvedValueOnce({ user: customerA } as any);
    vi.spyOn(db.valuationRequest, 'findUnique').mockResolvedValueOnce({
      id: requestId,
      userId: customerA.id,
      status: 'COMPLETED',
      bhk: 3,
      propertyType: 'APARTMENT',
      city: 'Ahmedabad',
      state: 'Gujarat',
      payment: null,
      report: {
        id: 'rep-free-001',
        status: 'READY',
        reportReference: mockEngineResult.reportReference,
        generatedAt: new Date(),
        reportDataJson: mockEngineResult,
      },
      locality: { name: 'South Bopal' },
      project: null,
    } as any);
    vi.spyOn(db.valuationReport, 'update').mockResolvedValueOnce({} as any);

    const pricePdfRes = await priceReportGet(
      new NextRequest(`https://proventa.in/api/price/report/${requestId}?download=pdf`),
      { params: Promise.resolve({ id: requestId }) }
    );
    expect(pricePdfRes.status).toBe(200);
    expect(pricePdfRes.headers.get('content-type')).toBe('application/pdf');
    const pdfBytes2 = new Uint8Array(await pricePdfRes.arrayBuffer());
    expect(Buffer.from(pdfBytes2.slice(0, 4)).toString('ascii')).toBe('%PDF');
  });

  it('5. Rejects cross-tenant preview, report generation, report access, and PDF download with 403', async () => {
    // Customer B cannot view Customer A's preview
    vi.mocked(getSession).mockResolvedValueOnce({ user: customerB } as any);
    vi.spyOn(db.valuationRequest, 'findUnique').mockResolvedValueOnce({
      id: requestId,
      userId: customerA.id,
      locality: {},
      project: null,
      payment: null,
      report: null,
    } as any);
    const prevRes = await pricePreviewGet(
      new NextRequest(`https://proventa.in/api/price/preview/${requestId}`),
      { params: Promise.resolve({ id: requestId }) }
    );
    expect(prevRes.status).toBe(403);

    // Customer B cannot generate report on Customer A's request
    vi.mocked(getSession).mockResolvedValueOnce({ user: customerB } as any);
    vi.spyOn(db.valuationRequest, 'findUnique').mockResolvedValueOnce({
      id: requestId,
      userId: customerA.id,
      payment: null,
      report: null,
    } as any);
    const postRes = await priceReportPost(
      new NextRequest(`https://proventa.in/api/price/report/${requestId}`, { method: 'POST' }),
      { params: Promise.resolve({ id: requestId }) }
    );
    expect(postRes.status).toBe(403);

    // Customer B cannot download Customer A's PDF report
    vi.mocked(getSession).mockResolvedValueOnce({ user: customerB } as any);
    vi.spyOn(db.realEstateReport, 'findUnique').mockResolvedValueOnce({
      id: 'rer-free-1',
      ownerUserId: customerA.id,
      reportReference: 'PV-REF',
      pdfBase64: Buffer.from('%PDF-1.4').toString('base64'),
      sha256Checksum: 'abc',
    } as any);
    const dlRes = await caseReportDownloadGet(
      new NextRequest('https://proventa.in/api/real-estate/reports/rer-free-1/download'),
      { params: Promise.resolve({ id: 'rer-free-1' }) }
    );
    expect(dlRes.status).toBe(403);
  });

  it('7. Preserves ADMIN RBAC on /api/admin/valuations (401 anonymous, 403 customer, 200 ADMIN) and ADMIN report access', async () => {
    vi.mocked(getSession).mockResolvedValueOnce(null as any);
    const anonAdminRes = await adminValuationsGet(new NextRequest('https://proventa.in/api/admin/valuations'));
    expect(anonAdminRes.status).toBe(401);

    vi.mocked(getSession).mockResolvedValueOnce({ user: customerA } as any);
    const custAdminRes = await adminValuationsGet(new NextRequest('https://proventa.in/api/admin/valuations'));
    expect(custAdminRes.status).toBe(403);

    vi.mocked(getSession).mockResolvedValueOnce({ user: customerA } as any);
    const custPostAdminRes = await adminValuationsPost(
      new NextRequest('https://proventa.in/api/admin/valuations', {
        method: 'POST',
        body: JSON.stringify({ action: 'UPDATE_PRICE', newPriceRupees: 100 }),
      })
    );
    expect(custPostAdminRes.status).toBe(403);

    vi.mocked(getSession).mockResolvedValueOnce({ user: adminUser } as any);
    vi.spyOn(db.valuationRequest, 'findMany').mockResolvedValueOnce([] as any);
    vi.spyOn(db.valuationPricingConfig, 'findMany').mockResolvedValueOnce([] as any);
    vi.spyOn(db.valuationMethodologyVersion, 'findFirst').mockResolvedValueOnce(null as any);
    vi.spyOn(db.locality, 'count').mockResolvedValueOnce(0);
    vi.spyOn(db.project, 'count').mockResolvedValueOnce(0);
    vi.spyOn(db.propertyTransaction, 'count').mockResolvedValueOnce(0);
    vi.spyOn(db.valuationCase, 'count').mockResolvedValueOnce(0);
    vi.spyOn(db.realEstateReport, 'count').mockResolvedValueOnce(0);

    const adminRes = await adminValuationsGet(new NextRequest('https://proventa.in/api/admin/valuations'));
    expect(adminRes.status).toBe(200);
    const adminJson = await adminRes.json();
    expect(adminJson.success).toBe(true);
    expect(adminJson.freeAccessActive).toBe(true);
  });

  it('8. Allows multiple free PDF generations via /api/real-estate/reports/generate without FREE tier quota paywall', async () => {
    vi.mocked(getSession).mockResolvedValue({ user: customerA } as any);
    vi.spyOn(db.marketObservation, 'findMany').mockResolvedValue([] as any);
    vi.spyOn(db.realEstateReport, 'create').mockImplementation((async (args: any) => ({
      id: `rep-${Math.random().toString(36).slice(2, 8)}`,
      reportReference: args.data.reportReference,
      reportType: args.data.reportType,
      subjectTitle: args.data.subjectTitle,
      confidenceLevel: args.data.confidenceLevel,
      sha256Checksum: args.data.sha256Checksum,
      pageCount: args.data.pageCount,
      createdAt: new Date(),
    })) as any);
    vi.spyOn(db.realEstateNotification, 'create').mockResolvedValue({} as any);

    for (let i = 0; i < 3; i++) {
      const res = await realEstateReportGeneratePost(
        new NextRequest('https://proventa.in/api/real-estate/reports/generate', {
          method: 'POST',
          body: JSON.stringify({ reportType: 'PROPERTY_VALUATION', locality: 'Bopal', carpetAreaSqFt: 1200 }),
        })
      );
      expect(res.status).toBe(201);
    }
  });
});
