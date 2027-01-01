import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { UniversalWebhookDispatcher } from '@/lib/webhooks/universal-webhook';
import { logger } from '@/lib/logger';

const PROVIDER_KEY_REGEX = /^[a-z0-9_-]{2,40}$/;

function resolveWebhookSecret(providerKey: string): string | null {
  const envSuffix = providerKey.toUpperCase().replace(/[^A-Z0-9]/g, '_');
  const providerSecret = process.env[`WEBHOOK_SECRET_${envSuffix}`];
  const globalSecret = process.env.UNIVERSAL_WEBHOOK_SECRET;
  const secret = providerSecret || globalSecret;
  if (secret && secret.trim().length > 0) return secret.trim();
  return null;
}

function verifyHmacSignature(rawBody: string, headerValue: string | null, secret: string): boolean {
  if (!headerValue) return false;
  const normalizedSig = headerValue.startsWith('sha256=')
    ? headerValue.slice(7).trim()
    : headerValue.trim();
  if (!/^[a-fA-F0-9]{64}$/.test(normalizedSig)) return false;

  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('hex');

  const sigBuf = Buffer.from(normalizedSig.toLowerCase(), 'utf8');
  const expBuf = Buffer.from(expectedHex.toLowerCase(), 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> | { provider: string } }
) {
  const resolvedParams = await Promise.resolve(context.params);
  const providerKey = String(resolvedParams.provider || '').trim().toLowerCase();

  if (!PROVIDER_KEY_REGEX.test(providerKey)) {
    return NextResponse.json({ error: 'Invalid webhook provider' }, { status: 400 });
  }

  // FAIL-CLOSED: Every universal webhook MUST be cryptographically signed.
  const secret = resolveWebhookSecret(providerKey);
  if (!secret) {
    logger.error({ providerKey }, '[UniversalWebhook] Secret not configured; rejecting fail-closed');
    return NextResponse.json(
      { error: 'Webhook endpoint is not configured for this provider' },
      { status: 503 }
    );
  }

  try {
    const rawText = await req.text();
    const signature =
      req.headers.get('x-webhook-signature') ||
      req.headers.get('x-proventa-signature') ||
      req.headers.get('x-hub-signature-256');

    if (!verifyHmacSignature(rawText, signature, secret)) {
      logger.warn({ providerKey }, '[UniversalWebhook] Invalid or missing HMAC signature');
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    const rawBody = JSON.parse(rawText);
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return NextResponse.json({ error: 'Invalid webhook payload' }, { status: 400 });
    }

    const eventType = String(rawBody.event || rawBody.eventType || rawBody.type || 'generic_event').slice(0, 100);
    const reference =
      rawBody.referenceId ||
      rawBody.orderId ||
      rawBody.bookingId ||
      rawBody.pnr ||
      rawBody.transactionId ||
      rawBody.data?.id;

    logger.info({ providerKey, eventType, hasReference: Boolean(reference) }, 'Universal webhook received');

    const result = await UniversalWebhookDispatcher.handleEvent({
      providerKey,
      eventType,
      transactionReference: typeof reference === 'string' ? reference : undefined,
      payload: rawBody,
    });

    if (!result.success) {
      return NextResponse.json({ error: 'Webhook processing failed' }, { status: 400 });
    }

    return NextResponse.json({ received: true, logId: result.logId }, { status: 200 });
  } catch (err: any) {
    logger.error({ err: err?.message, providerKey }, 'Failed to parse webhook payload');
    return NextResponse.json({ error: 'Invalid webhook payload' }, { status: 400 });
  }
}
