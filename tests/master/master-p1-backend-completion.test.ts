import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalDevStorageAdapter } from '@/lib/storage/local-adapter';
import { DirectCommunicationsDispatcher } from '@/lib/integrations/communications';

const mocks = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  createAuditLog: vi.fn(),
  userFindUnique: vi.fn(),
  customerProfileFindUnique: vi.fn(),
  taskFindMany: vi.fn(),
  policyAcceptanceFindMany: vi.fn(),
  privacyRequestFindMany: vi.fn(),
  propertyPassportFindMany: vi.fn(),
  valuationCaseFindMany: vi.fn(),
  realEstateReportFindMany: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({ requireAuth: mocks.requireAuth }));
vi.mock('@/lib/audit', () => ({ createAuditLog: mocks.createAuditLog }));
vi.mock('@/lib/db', () => ({
  db: {
    user: { findUnique: mocks.userFindUnique },
    customerProfile: { findUnique: mocks.customerProfileFindUnique },
    task: { findMany: mocks.taskFindMany },
    policyAcceptance: { findMany: mocks.policyAcceptanceFindMany },
    privacyRequest: { findMany: mocks.privacyRequestFindMany },
    propertyPassport: { findMany: mocks.propertyPassportFindMany },
    valuationCase: { findMany: mocks.valuationCaseFindMany },
    realEstateReport: { findMany: mocks.realEstateReportFindMany },
  },
}));

const tempDirs: string[] = [];

afterEach(() => {
  for (const d of tempDirs.splice(0)) {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe('Master Prompt 1 — Communications Honesty, DPDP Export & Local Storage Adapter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAuth.mockResolvedValue({ id: 'usr-1', roles: ['USER'] });
    mocks.userFindUnique.mockResolvedValue({ id: 'usr-1', email: 'u1@example.com', name: 'Test', status: 'ACTIVE' });
    mocks.customerProfileFindUnique.mockResolvedValue(null);
    mocks.taskFindMany.mockResolvedValue([]);
    mocks.policyAcceptanceFindMany.mockResolvedValue([]);
    mocks.privacyRequestFindMany.mockResolvedValue([]);
    mocks.propertyPassportFindMany.mockResolvedValue([
      { id: 'pp-1', passportCode: 'PV-OS-1', nickname: 'Bopal Flat', purchasePricePaise: BigInt(1000000), currentEstimatedPaise: BigInt(1250000) },
    ]);
    mocks.valuationCaseFindMany.mockResolvedValue([
      { id: 'vc-1', referenceCode: 'PV-1', marketValueMinPaise: BigInt(100), marketValueMidPaise: BigInt(200), marketValueMaxPaise: BigInt(300) },
    ]);
    mocks.realEstateReportFindMany.mockResolvedValue([
      { id: 'rep-1', reportReference: 'PV-REP-1', reportType: 'PROPERTY_VALUATION', subjectTitle: 'Report 1' },
    ]);
  });

  it('never reports fake DELIVERED on unconfigured email/WhatsApp/SMS/IN_APP channels', async () => {
    const emailRes = await DirectCommunicationsDispatcher.dispatchMessage({
      recipient: 'test@example.com',
      channel: 'EMAIL',
      subject: '<script>x</script>',
      content: '<b>test</b>',
    });
    expect(emailRes.success).toBe(false);
    expect(emailRes.status).toBe('NOT_CONFIGURED');

    for (const ch of ['WHATSAPP', 'SMS', 'IN_APP'] as const) {
      const r = await DirectCommunicationsDispatcher.dispatchMessage({
        recipient: 'test',
        channel: ch,
        content: 'hello',
      });
      expect(r.success).toBe(false);
      expect(r.status).toBe('NOT_CONFIGURED');
    }
  });

  it('removes legacy branding and escapes XSS in communications & email templates', () => {
    const commSrc = fs.readFileSync(path.join(process.cwd(), 'src/lib/integrations/communications.ts'), 'utf8');
    const senderSrc = fs.readFileSync(path.join(process.cwd(), 'src/lib/email/sender.ts'), 'utf8');
    const exportSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/api/customer/export/route.ts'), 'utf8');

    expect(commSrc).not.toContain('Industrial Procurement Platform');
    expect(commSrc).toContain('escapeHtml(content)');
    expect(commSrc).toContain('escapeHtml(safeSubject)');
    expect(senderSrc).not.toContain('lifestyle arrangement');
    expect(senderSrc).toContain('safeActionUrl(params.actionUrl)');
    expect(exportSrc).not.toContain('Concierge Life OS');
  });

  it('includes Property OS, ValuationCase (BigInt serialized), and RealEstateReport in DPDP data export', async () => {
    const { GET } = await import('@/app/api/customer/data-export/route');
    const res = await GET(new NextRequest('http://localhost/api/customer/data-export'));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.propertyPassports).toHaveLength(1);
    expect(json.propertyPassports[0].purchasePricePaise).toBe('1000000');
    expect(json.valuationCases[0].marketValueMidPaise).toBe('200');
    expect(json.realEstateReports).toHaveLength(1);
  });

  it('LocalDevStorageAdapter supports CRUD with integrity, owner isolation, traversal guard & prod block', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-local-store-'));
    tempDirs.push(root);
    const adapter = new LocalDevStorageAdapter(root);

    const key = 'customers/cust-a/doc.pdf';
    const data = Buffer.from('%PDF-1.4\nsynthetic');
    const meta = adapter.putObject({
      key,
      ownerCustomerId: 'cust-a',
      filename: 'doc.pdf',
      contentType: 'application/pdf',
      data,
    });
    expect(meta.sizeBytes).toBe(data.length);
    expect(adapter.headObject(key, 'cust-a')?.sha256).toBe(meta.sha256);

    const got = adapter.getObject(key, 'cust-a');
    expect(got.data.equals(data)).toBe(true);

    // Cross-owner denied
    expect(() => adapter.getObject(key, 'cust-b')).toThrow();
    // Path traversal denied
    expect(() => adapter.getObject('customers/cust-a/../../etc/passwd', 'cust-a')).toThrow();

    // Tampered file detected
    fs.writeFileSync(path.join(root, key), Buffer.from('corrupted'));
    expect(() => adapter.getObject(key, 'cust-a')).toThrow(/integrity checksum mismatch/i);

    // Delete works
    expect(adapter.deleteObject(key, 'cust-a')).toBe(true);
    expect(adapter.headObject(key, 'cust-a')).toBeNull();

    // Forbidden in production
    const prevEnv = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    try {
      expect(() => new LocalDevStorageAdapter(root)).toThrow(/strictly disabled in production/i);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
    }
  });
});
