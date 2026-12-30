import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthenticationError } from '@/lib/errors';

const mocks = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  getSession: vi.fn(),
  checkRateLimitAsync: vi.fn(),
  userUpdate: vi.fn(),
  customerProfileUpsert: vi.fn(),
  customerProfileFindUnique: vi.fn(),
  auditLogCreate: vi.fn(),
  securityEventCreate: vi.fn(),
  sessionDeleteMany: vi.fn(),
  transaction: vi.fn(),
  createAuditLog: vi.fn(),
  valuationCaseFindUnique: vi.fn(),
  riskInvestigationFindUnique: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  requireAuth: mocks.requireAuth,
  getSession: mocks.getSession,
  hasAnyRole: () => false,
}));

vi.mock('@/lib/audit', () => ({
  createAuditLog: mocks.createAuditLog,
}));

vi.mock('@/lib/analytics', () => ({
  trackEvent: vi.fn(),
}));

vi.mock('@/lib/real-estate-intelligence/rate-limit', () => ({
  checkRateLimitAsync: mocks.checkRateLimitAsync,
  buildRateLimitHeaders: () => ({}),
  getClientIpFromHeaders: () => '127.0.0.1',
}));

vi.mock('@/lib/db', () => ({
  db: {
    user: { update: mocks.userUpdate },
    customerProfile: {
      upsert: mocks.customerProfileUpsert,
      findUnique: mocks.customerProfileFindUnique,
    },
    auditLog: { create: mocks.auditLogCreate },
    securityEvent: { create: mocks.securityEventCreate },
    session: { deleteMany: mocks.sessionDeleteMany },
    $transaction: mocks.transaction,
    valuationCase: { findUnique: mocks.valuationCaseFindUnique },
    riskInvestigation: { findUnique: mocks.riskInvestigationFindUnique },
  },
}));

describe('Master Backend Closure — Entitlement, Auth Status, Erasure Atomicity & Unified AV Gates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAuth.mockResolvedValue({ id: 'user-a', roles: ['USER'] });
    mocks.getSession.mockResolvedValue({ user: { id: 'user-a', roles: ['USER'] } });
    mocks.checkRateLimitAsync.mockResolvedValue({ allowed: true, remaining: 10, resetAt: Date.now() + 60_000 });
    mocks.transaction.mockResolvedValue([]);
    mocks.userUpdate.mockResolvedValue({ id: 'user-a', name: 'Updated', email: 'a@example.com', phone: null, status: 'ACTIVE' });
    mocks.customerProfileUpsert.mockResolvedValue({ id: 'cp-a', city: 'Ahmedabad', preferredComm: 'EMAIL', membershipPlan: 'SELECT', membershipStatus: 'PENDING' });
    mocks.customerProfileFindUnique.mockResolvedValue({ id: 'cp-a' });
  });

  it('rejects self-upgrade of membershipPlan on PATCH /api/customer/profile (422 strict schema)', async () => {
    const { PATCH } = await import('@/app/api/customer/profile/route');
    const req = new NextRequest('http://localhost/api/customer/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Attacker', membershipPlan: 'RESERVE' }),
    });
    const res = await PATCH(req);
    expect(res.status).toBe(422);
    expect(mocks.customerProfileUpsert).not.toHaveBeenCalled();
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it('creates profile on PATCH /api/customer/profile with PENDING status, never ACTIVE', async () => {
    const { PATCH } = await import('@/app/api/customer/profile/route');
    const req = new NextRequest('http://localhost/api/customer/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Valid User', city: 'Gandhinagar' }),
    });
    const res = await PATCH(req);
    expect(res.status).toBe(200);
    expect(mocks.customerProfileUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          membershipPlan: 'SELECT',
          membershipStatus: 'PENDING',
        }),
      })
    );
  });

  it('returns 401 (not 500) on unauthenticated customer endpoints', async () => {
    mocks.requireAuth.mockRejectedValue(new AuthenticationError());

    const { POST: deletePost } = await import('@/app/api/customer/delete/route');
    const { GET: dataExportGet } = await import('@/app/api/customer/data-export/route');
    const { GET: exportGet } = await import('@/app/api/customer/export/route');
    const { GET: paymentsGet } = await import('@/app/api/customer/payments/route');
    const { POST: supportPost } = await import('@/app/api/customer/support/route');
    const { POST: prefPost, DELETE: prefDelete } = await import('@/app/api/customer/preferences/route');

    const dummyPost = () =>
      new NextRequest('http://localhost/api/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
    const dummyGet = () => new NextRequest('http://localhost/api/test');

    expect((await deletePost(dummyPost())).status).toBe(401);
    expect((await dataExportGet(dummyGet())).status).toBe(401);
    expect((await exportGet(dummyGet())).status).toBe(401);
    expect((await paymentsGet(dummyGet())).status).toBe(401);
    expect((await supportPost(dummyPost())).status).toBe(401);
    expect((await prefPost(dummyPost())).status).toBe(401);
    expect((await prefDelete(dummyPost())).status).toBe(401);
  });

  it('executes DPDP erasure mutations atomically via db.$transaction', async () => {
    const { POST } = await import('@/app/api/customer/delete/route');
    const req = new NextRequest('http://localhost/api/customer/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmation: 'DELETE_MY_ACCOUNT' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    const ops = mocks.transaction.mock.calls[0][0];
    expect(Array.isArray(ops)).toBe(true);
    expect(ops).toHaveLength(4);
  });

  it('keeps Valuation document uploads fail-closed (503) even when feature flag is true without AV scanner', async () => {
    const prevFlag = process.env.VALUATION_UPLOADS_ENABLED;
    const prevUrl = process.env.PROVENTA_AV_SCANNER_URL;
    const prevSecret = process.env.PROVENTA_AV_WEBHOOK_SECRET;
    try {
      process.env.VALUATION_UPLOADS_ENABLED = 'true';
      delete process.env.PROVENTA_AV_SCANNER_URL;
      delete process.env.PROVENTA_AV_WEBHOOK_SECRET;

      const { POST } = await import('@/app/api/real-estate/valuation/cases/[id]/documents/route');
      const req = new NextRequest('http://localhost/api/real-estate/valuation/cases/case-1/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      const res = await POST(req, { params: Promise.resolve({ id: 'case-1' }) });
      expect(res.status).toBe(503);
      expect(mocks.valuationCaseFindUnique).not.toHaveBeenCalled();
    } finally {
      if (prevFlag === undefined) delete process.env.VALUATION_UPLOADS_ENABLED;
      else process.env.VALUATION_UPLOADS_ENABLED = prevFlag;
      if (prevUrl === undefined) delete process.env.PROVENTA_AV_SCANNER_URL;
      else process.env.PROVENTA_AV_SCANNER_URL = prevUrl;
      if (prevSecret === undefined) delete process.env.PROVENTA_AV_WEBHOOK_SECRET;
      else process.env.PROVENTA_AV_WEBHOOK_SECRET = prevSecret;
    }
  });

  it('keeps Risk document uploads fail-closed (503) when RISK_AV_WEBHOOK_URL is HTTP or missing secret', async () => {
    const prevFlag = process.env.RISK_UPLOADS_ENABLED;
    const prevUrl = process.env.RISK_AV_WEBHOOK_URL;
    const prevSecret = process.env.PROVENTA_AV_WEBHOOK_SECRET;
    try {
      process.env.RISK_UPLOADS_ENABLED = 'true';
      process.env.RISK_AV_WEBHOOK_URL = 'http://insecure.example.com/scan';
      delete process.env.PROVENTA_AV_WEBHOOK_SECRET;

      const { POST } = await import('@/app/api/real-estate/risk/investigations/[id]/documents/route');
      const req = new NextRequest('http://localhost/api/real-estate/risk/investigations/inv-1/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      const res = await POST(req, { params: Promise.resolve({ id: 'inv-1' }) });
      expect(res.status).toBe(503);
      expect(mocks.riskInvestigationFindUnique).not.toHaveBeenCalled();
    } finally {
      if (prevFlag === undefined) delete process.env.RISK_UPLOADS_ENABLED;
      else process.env.RISK_UPLOADS_ENABLED = prevFlag;
      if (prevUrl === undefined) delete process.env.RISK_AV_WEBHOOK_URL;
      else process.env.RISK_AV_WEBHOOK_URL = prevUrl;
      if (prevSecret === undefined) delete process.env.PROVENTA_AV_WEBHOOK_SECRET;
      else process.env.PROVENTA_AV_WEBHOOK_SECRET = prevSecret;
    }
  });
});
