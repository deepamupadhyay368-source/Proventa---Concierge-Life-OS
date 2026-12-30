import crypto from 'node:crypto';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  findFirstPayment: vi.fn(),
  updatePayment: vi.fn(),
  updateManyProfile: vi.fn(),
  queryRaw: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  requireAuth: mocks.requireAuth,
  hasAnyRole: vi.fn().mockReturnValue(false),
}));

vi.mock('@/lib/storage', () => ({
  validateUploadMetadata: vi.fn(),
  generateCustomerObjectKey: vi.fn(),
  generatePresignedUploadUrl: vi.fn(),
}));

vi.mock('@/lib/redis', () => ({
  pingRedis: vi.fn().mockResolvedValue({ healthy: false, latencyMs: 0, error: null }),
}));

vi.mock('@/lib/db', () => ({
  db: {
    payment: {
      findFirst: mocks.findFirstPayment,
      update: mocks.updatePayment,
    },
    valuationPayment: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
    customerProfile: {
      updateMany: mocks.updateManyProfile,
    },
    $queryRaw: mocks.queryRaw,
  },
}));

import { POST as uploadUrlPost } from '@/app/api/storage/upload-url/route';
import { POST as razorpayWebhookPost } from '@/app/api/webhooks/razorpay/route';
import { GET as healthGet } from '@/app/api/health/route';
import { escapeHtml } from '@/lib/email/sender';
import { generatePresignedUploadUrl } from '@/lib/storage';

beforeEach(() => {
  vi.clearAllMocks();
});

function signWebhook(body: string, secret = 'proventa_webhook_secret_dev'): string {
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

describe('Master Phase 3 & 4 — Fail-Closed Presigned R2 Upload Gate', () => {
  it('blocks POST /api/storage/upload-url with HTTP 503 when external AV is unprovisioned', async () => {
    mocks.requireAuth.mockResolvedValue({ id: 'u1', roles: ['CUSTOMER'] });
    const res = await uploadUrlPost(
      new NextRequest('http://localhost/api/storage/upload-url', {
        method: 'POST',
        body: JSON.stringify({ filename: 'deed.pdf', mimeType: 'application/pdf', sizeBytes: 100 }),
      })
    );
    const json = await res.json();
    expect(res.status).toBe(503);
    expect(json.code).toBe('UPLOADS_DISABLED_PENDING_EXTERNAL_AV');
    expect(generatePresignedUploadUrl).not.toHaveBeenCalled();
  });
});

describe('Master Phase 3 & 4 — Razorpay Webhook Hardening & Replay Protection', () => {
  it('rejects tampered webhook HMAC signature with HTTP 400', async () => {
    const body = JSON.stringify({ event: 'payment.captured', payload: {} });
    const res = await razorpayWebhookPost(
      new NextRequest('http://localhost/api/webhooks/razorpay', {
        method: 'POST',
        headers: { 'x-razorpay-signature': '0'.repeat(64) },
        body,
      })
    );
    expect(res.status).toBe(400);
  });

  it('rejects membership payment.captured on amount mismatch with HTTP 400', async () => {
    mocks.findFirstPayment.mockResolvedValue({
      id: 'p1',
      amount: 69900,
      status: 'PENDING',
    });
    const body = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_1',
            order_id: 'ord_1',
            amount: 100, // tampered amount
            notes: { type: 'MEMBERSHIP_SUBSCRIPTION', planName: 'Family', userId: 'u1' },
          },
        },
      },
    });
    const res = await razorpayWebhookPost(
      new NextRequest('http://localhost/api/webhooks/razorpay', {
        method: 'POST',
        headers: { 'x-razorpay-signature': signWebhook(body) },
        body,
      })
    );
    expect(res.status).toBe(400);
    expect(mocks.updatePayment).not.toHaveBeenCalled();
    expect(mocks.updateManyProfile).not.toHaveBeenCalled();
  });

  it('does NOT double-extend membership renewal on duplicate CAPTURED webhook', async () => {
    mocks.findFirstPayment.mockResolvedValue({
      id: 'p1',
      amount: 69900,
      status: 'CAPTURED',
    });
    const body = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_1',
            order_id: 'ord_1',
            amount: 69900,
            notes: { type: 'MEMBERSHIP_SUBSCRIPTION', planName: 'Family', userId: 'u1' },
          },
        },
      },
    });
    const res = await razorpayWebhookPost(
      new NextRequest('http://localhost/api/webhooks/razorpay', {
        method: 'POST',
        headers: { 'x-razorpay-signature': signWebhook(body) },
        body,
      })
    );
    expect(res.status).toBe(200);
    expect(mocks.updatePayment).not.toHaveBeenCalled();
    expect(mocks.updateManyProfile).not.toHaveBeenCalled();
  });

  it('handles duplicate refund.processed idempotently and rejects conflicting refund (409)', async () => {
    mocks.findFirstPayment.mockResolvedValueOnce({
      id: 'p1',
      status: 'REFUNDED',
      refundRef: 'rfd_same',
    });
    const dupBody = JSON.stringify({
      event: 'refund.processed',
      payload: { refund: { entity: { id: 'rfd_same', payment_id: 'pay_1', amount: 69900, currency: 'INR' } } },
    });
    const dupRes = await razorpayWebhookPost(
      new NextRequest('http://localhost/api/webhooks/razorpay', {
        method: 'POST',
        headers: { 'x-razorpay-signature': signWebhook(dupBody) },
        body: dupBody,
      })
    );
    const dupJson = await dupRes.json();
    expect(dupRes.status).toBe(200);
    expect(dupJson.alreadyProcessed).toBe(true);

    mocks.findFirstPayment.mockResolvedValueOnce({
      id: 'p1',
      status: 'REFUNDED',
      refundRef: 'rfd_other',
    });
    const confRes = await razorpayWebhookPost(
      new NextRequest('http://localhost/api/webhooks/razorpay', {
        method: 'POST',
        headers: { 'x-razorpay-signature': signWebhook(dupBody) },
        body: dupBody,
      })
    );
    expect(confRes.status).toBe(409);
  });
});

describe('Master Phase 3 & 5 — Email XSS Escaping & Health Degradation', () => {
  it('escapes HTML special chars safely against email template XSS', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
    expect(escapeHtml("O'Brien & Co.")).toBe('O&#39;Brien &amp; Co.');
  });

  it('reports non-secret readiness flags and degrades to 503 when DB is unreachable', async () => {
    mocks.queryRaw.mockResolvedValueOnce([{ '?column?': 1 }]);
    const okRes = await healthGet();
    const okJson = await okRes.json();
    expect(okRes.status).toBe(200);
    expect(okJson.checks.malwareScanner.status).toBe('FAIL_CLOSED_DISABLED');
    expect(okJson.checks.objectStorageR2.provider).toBe('r2');
    expect(okJson.checks.email.status).toBe('NOT_CONFIGURED');

    mocks.queryRaw.mockRejectedValueOnce(new Error('DB connection refused'));
    const degRes = await healthGet();
    const degJson = await degRes.json();
    expect(degRes.status).toBe(503);
    expect(degJson.status).toBe('DEGRADED');
    expect(degJson.checks.database.status).toBe('UNREACHABLE');
  });
});
