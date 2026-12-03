import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetSession = vi.fn();
const mockRequireAuth = vi.fn();
const mockFindUniquePassport = vi.fn();
const mockCreatePropertyDoc = vi.fn();

vi.mock('@/lib/auth/session', () => ({
  getSession: () => mockGetSession(),
  requireAuth: () => mockRequireAuth(),
  hasAnyRole: () => false,
}));

vi.mock('@/lib/db', () => ({
  db: {
    propertyPassport: {
      findUnique: (...args: unknown[]) => mockFindUniquePassport(...args),
    },
    propertyDocument: {
      create: (...args: unknown[]) => mockCreatePropertyDoc(...args),
    },
  },
}));

describe('Phase 1 Closure — Upload Route Fail-Closed Malware Gate', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.PROVENTA_AV_SCANNER_URL;
    delete process.env.VALUATION_AV_WEBHOOK_URL;
    delete process.env.RISK_AV_WEBHOOK_URL;
    delete process.env.PROVENTA_AV_WEBHOOK_SECRET;
    mockGetSession.mockResolvedValue({ user: { id: 'user-owner-1' } });
    mockRequireAuth.mockResolvedValue({ id: 'user-owner-1' });
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('POST /api/real-estate/property-os/documents fails closed with HTTP 503 when external AV is unconfigured', async () => {
    const { POST } = await import('@/app/api/real-estate/property-os/documents/route');
    const req = new NextRequest('http://localhost/api/real-estate/property-os/documents', {
      method: 'POST',
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(503);
    expect(body.code).toBe('UPLOADS_DISABLED_PENDING_EXTERNAL_AV');
    expect(mockCreatePropertyDoc).not.toHaveBeenCalled();
  });

  it('POST /api/storage/upload-url fails closed with HTTP 503 when external AV is unconfigured', async () => {
    const { POST } = await import('@/app/api/storage/upload-url/route');
    const req = new NextRequest('http://localhost/api/storage/upload-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: 'deed.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
      }),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(503);
    expect(body.code).toBe('UPLOADS_DISABLED_PENDING_EXTERNAL_AV');
  });
});
