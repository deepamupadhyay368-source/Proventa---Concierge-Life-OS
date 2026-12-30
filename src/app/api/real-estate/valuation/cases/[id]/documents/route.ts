import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import {
  buildRateLimitHeaders,
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';
import { validateAndScanValuationDocument } from '@/lib/valuation-intelligence/document-pipeline';
import { getMalwareScannerReadiness } from '@/lib/security/malware-scanner-adapter';

const uploadSchema = z.object({
  title: z.string().trim().min(2).max(180),
  documentCategory: z.enum([
    'SALE_DEED',
    'INDEX_II',
    'LEASE_DEED',
    'VF_7_12',
    'PROPERTY_CARD',
    'BOQ',
    'SANCTIONED_PLAN',
    'ZONING_CERT',
    'VALUATION_PRIOR',
    'OTHER',
  ]),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(3).max(120),
  contentBase64: z.string().min(4),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimitAsync(`val-doc-upload:${session.user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for document uploads.' },
      { status: 429, headers: buildRateLimitHeaders(rl) }
    );
  }

  // Explicit unified fail-closed AV configuration gate (matches Property OS, Risk, and Storage routes)
  const scannerReadiness = getMalwareScannerReadiness(process.env);
  if (process.env.VALUATION_UPLOADS_ENABLED !== 'true' || !scannerReadiness.scannerOperational) {
    return NextResponse.json(
      {
        error:
          'Document uploads are disabled pending explicit server-side AV configuration (VALUATION_UPLOADS_ENABLED=true, HTTPS scanner URL, and webhook secret).',
        code: 'DOCUMENT_UPLOADS_DISABLED_PENDING_AV_CONFIG',
      },
      { status: 503, headers: buildRateLimitHeaders(rl) }
    );
  }

  const { id } = await context.params;
  const valCase = await db.valuationCase.findUnique({
    where: { id },
    select: { id: true, ownerUserId: true },
  });
  if (!valCase) {
    return NextResponse.json({ error: 'Valuation case not found.' }, { status: 404 });
  }
  if (valCase.ownerUserId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden: cross-tenant document upload denied.' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = uploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid document payload.', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(parsed.data.contentBase64, 'base64');
  let scanned;
  try {
    scanned = await validateAndScanValuationDocument({
      fileName: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      buffer,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Document security validation failed.' },
      { status: 400 }
    );
  }

  const storageKey = `val-cases/${session.user.id}/${valCase.id}/${Date.now()}-${scanned.sanitizedFileName}`;
  const doc = await db.valuationDocument.create({
    data: {
      caseId: valCase.id,
      ownerUserId: session.user.id,
      title: parsed.data.title,
      documentCategory: parsed.data.documentCategory,
      fileName: scanned.sanitizedFileName,
      mimeType: parsed.data.mimeType,
      sizeBytes: scanned.sizeBytes,
      sha256: scanned.sha256,
      storageKey,
      contentBase64: scanned.accessible ? parsed.data.contentBase64 : '', // Do not expose quarantined payload
      malwareScanStatus: scanned.malwareScanStatus,
    },
    select: {
      id: true,
      title: true,
      documentCategory: true,
      fileName: true,
      mimeType: true,
      sizeBytes: true,
      sha256: true,
      malwareScanStatus: true,
      createdAt: true,
    },
  });

  await db.valuationAuditEvent.create({
    data: {
      caseId: valCase.id,
      actorUserId: session.user.id,
      action: scanned.accessible ? 'DOCUMENT_SCANNED_CLEAN' : 'DOCUMENT_QUARANTINED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: {
        documentId: doc.id,
        category: doc.documentCategory,
        sha256: doc.sha256,
        malwareScanStatus: scanned.malwareScanStatus,
        scannerEngine: scanned.scannerEngine,
        threatCode: scanned.threatCode,
      },
    },
  });

  if (!scanned.accessible) {
    const httpStatus = scanned.malwareScanStatus === 'QUARANTINED_THREAT_DETECTED' ? 422 : 503;
    return NextResponse.json(
      {
        error:
          scanned.malwareScanStatus === 'QUARANTINED_THREAT_DETECTED'
            ? 'Document failed malware/active-content scanning and has been quarantined.'
            : 'Malware scanning service unavailable; document quarantined fail-closed.',
        threatCode: scanned.threatCode,
        document: doc,
      },
      { status: httpStatus, headers: buildRateLimitHeaders(rl) }
    );
  }

  return NextResponse.json(
    { document: doc, scannerEngine: scanned.scannerEngine },
    { status: 201, headers: buildRateLimitHeaders(rl) }
  );
}
