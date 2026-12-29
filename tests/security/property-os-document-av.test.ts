import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

const { mockDb, mockSession, mockScanDocumentFailClosed, mockGetMalwareScannerReadiness } = vi.hoisted(() => ({
  mockDb: {
    propertyPassport: { findUnique: vi.fn() },
    propertyDocument: { create: vi.fn(), findUnique: vi.fn(), delete: vi.fn() },
  },
  mockSession: vi.fn(),
  mockScanDocumentFailClosed: vi.fn(),
  mockGetMalwareScannerReadiness: vi.fn(),
}));

vi.mock('@/lib/db', () => ({ db: mockDb }));
vi.mock('@/lib/auth/session', () => ({ getSession: mockSession }));
vi.mock('@/lib/security/malware-scanner-adapter', () => ({
  getMalwareScannerReadiness: mockGetMalwareScannerReadiness,
  scanDocumentFailClosed: mockScanDocumentFailClosed,
}));

import { POST as uploadDocument } from '@/app/api/real-estate/property-os/documents/route';
import { GET as downloadDocument } from '@/app/api/real-estate/property-os/documents/[id]/route';

function buildUploadRequest(fileName = 'deed.pdf', mimeType = 'application/pdf', bytes = '%PDF-1.4\n%%EOF') {
  const fd = new FormData();
  fd.append('passportId', 'pp-owner-a');
  fd.append('file', new File([Buffer.from(bytes)], fileName, { type: mimeType }));
  return new NextRequest('http://localhost:3000/api/real-estate/property-os/documents', {
    method: 'POST',
    body: fd,
  });
}

describe('Property OS Document Upload — Fail-Closed Malware Scanner Enforcement', () => {
  const prevFlag = process.env.PROPERTY_OS_UPLOADS_ENABLED;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.PROPERTY_OS_UPLOADS_ENABLED = 'true';
    mockSession.mockResolvedValue({ user: { id: 'user-a' } });
    mockDb.propertyPassport.findUnique.mockResolvedValue({
      id: 'pp-owner-a',
      ownerUserId: 'user-a',
      deletedAt: null,
    });
    mockGetMalwareScannerReadiness.mockReturnValue({
      provider: 'CLAMAV_BRIDGE',
      endpointConfigured: true,
      webhookSecretConfigured: true,
      valuationUploadsEnabled: false,
      riskUploadsEnabled: false,
      scannerOperational: true,
      failClosedActive: true,
      readinessSummary: 'Configured',
    });
  });

  afterEach(() => {
    if (prevFlag === undefined) delete process.env.PROPERTY_OS_UPLOADS_ENABLED;
    else process.env.PROPERTY_OS_UPLOADS_ENABLED = prevFlag;
  });

  it('1. returns HTTP 503 and persists nothing when scanner is unconfigured', async () => {
    mockGetMalwareScannerReadiness.mockReturnValue({
      provider: 'UNCONFIGURED',
      endpointConfigured: false,
      webhookSecretConfigured: false,
      valuationUploadsEnabled: false,
      riskUploadsEnabled: false,
      scannerOperational: false,
      failClosedActive: true,
      readinessSummary: 'FAIL-CLOSED',
    });
    const res = await uploadDocument(buildUploadRequest());
    expect(res.status).toBe(503);
    expect(mockDb.propertyDocument.create).not.toHaveBeenCalled();
  });

  it('2. returns HTTP 503 and persists nothing when PROPERTY_OS_UPLOADS_ENABLED is not true', async () => {
    process.env.PROPERTY_OS_UPLOADS_ENABLED = 'false';
    const res = await uploadDocument(buildUploadRequest());
    expect(res.status).toBe(503);
    expect(mockDb.propertyDocument.create).not.toHaveBeenCalled();
  });

  it('3. rejects upload (503) and persists nothing when scanner is unavailable / times out', async () => {
    mockScanDocumentFailClosed.mockResolvedValue({
      scanId: 'scan-timeout',
      verdict: 'SCAN_TIMEOUT_QUARANTINED',
      quarantined: true,
      sha256: 'abc',
      reason: 'timeout',
    });
    const res = await uploadDocument(buildUploadRequest());
    expect(res.status).toBe(503);
    expect(mockDb.propertyDocument.create).not.toHaveBeenCalled();
  });

  it('4. rejects upload (422) and persists nothing when malware is detected', async () => {
    mockScanDocumentFailClosed.mockResolvedValue({
      scanId: 'scan-infected',
      verdict: 'INFECTED_QUARANTINED',
      quarantined: true,
      sha256: 'def',
      reason: 'EICAR signature detected',
    });
    const res = await uploadDocument(buildUploadRequest());
    expect(res.status).toBe(422);
    expect(mockDb.propertyDocument.create).not.toHaveBeenCalled();
  });

  it('5. accepts clean file (201) with SHA-256 integrity when operational scanner returns CLEAN', async () => {
    mockScanDocumentFailClosed.mockResolvedValue({
      scanId: 'scan-clean-1',
      verdict: 'CLEAN',
      quarantined: false,
      sha256: 'deadbeef'.repeat(8),
      reason: 'CLEAN',
    });
    mockDb.propertyDocument.create.mockResolvedValue({
      id: 'doc-1',
      passportId: 'pp-owner-a',
      fileName: 'deed.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 14,
      storageProvider: 'DATABASE_PRIVATE',
      sha256Checksum: 'deadbeef'.repeat(8),
      createdAt: new Date(),
    });
    const res = await uploadDocument(buildUploadRequest());
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.document.scanVerdict).toBe('CLEAN');
    expect(mockDb.propertyDocument.create).toHaveBeenCalledTimes(1);
  });

  it('6. enforces cross-tenant isolation: User B cannot upload to or download User A document', async () => {
    mockSession.mockResolvedValue({ user: { id: 'user-b' } });
    const upRes = await uploadDocument(buildUploadRequest());
    expect(upRes.status).toBe(403);
    expect(mockScanDocumentFailClosed).not.toHaveBeenCalled();
    expect(mockDb.propertyDocument.create).not.toHaveBeenCalled();

    mockDb.propertyDocument.findUnique.mockResolvedValue({
      id: 'doc-1',
      ownerUserId: 'user-a',
      fileName: 'deed.pdf',
      mimeType: 'application/pdf',
      sha256Checksum: 'abc',
      contentBase64: Buffer.from('%PDF-1.4').toString('base64'),
    });
    const dlRes = await downloadDocument(new NextRequest('http://localhost:3000/api/real-estate/property-os/documents/doc-1'), {
      params: Promise.resolve({ id: 'doc-1' }),
    });
    expect(dlRes.status).toBe(403);
  });
});
