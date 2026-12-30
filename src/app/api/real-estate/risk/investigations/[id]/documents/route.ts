import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import { processUploadedRiskDocument } from '@/lib/risk-intelligence/document-pipeline';
import { getMalwareScannerReadiness } from '@/lib/security/malware-scanner-adapter';
import {
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';

const uploadDocSchema = z.object({
  title: z.string().trim().min(2).max(180),
  documentCategory: z.enum([
    'TITLE_DEED',
    'SALE_DEED',
    'INDEX_II',
    'EC',
    'VF_7_12',
    'VF_8A',
    'PROPERTY_CARD',
    'RERA_FORM_1',
    'RERA_FORM_2',
    'RERA_FORM_3',
    'RERA_FORM_5',
    'RERA_CERT',
    'SANCTIONED_PLAN',
    'COURT_ORDER',
    'MCA_FILING',
    'AUDIT_REPORT',
    'OTHER',
  ]),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(3).max(120),
  contentBase64: z.string().min(4),
  extractedTextOverride: z.string().max(50000).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimitAsync(`risk:docs:upload:${session.user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
  }

  // FAIL-CLOSED UPLOAD & EXTERNAL MALWARE SCANNER GATE (unified across all 4 upload routes)
  // Document uploads remain disabled unless RISK_UPLOADS_ENABLED === 'true' AND
  // an HTTPS external malware scanner + webhook secret (>=16 chars) are configured.
  const uploadsEnabled = process.env.RISK_UPLOADS_ENABLED === 'true';
  const scannerReadiness = getMalwareScannerReadiness(process.env);
  if (!uploadsEnabled || !scannerReadiness.scannerOperational) {
    return NextResponse.json(
      {
        error: 'Document uploads are disabled until external malware-scanning service is configured (HTTPS endpoint + webhook secret) and RISK_UPLOADS_ENABLED=true.',
        code: 'UPLOADS_DISABLED_PENDING_EXTERNAL_AV',
      },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  const inv = await db.riskInvestigation.findUnique({
    where: { id },
    select: { id: true, ownerUserId: true },
  });
  if (!inv) {
    return NextResponse.json({ error: 'Investigation not found.' }, { status: 404 });
  }
  if (inv.ownerUserId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden: cross-tenant document upload denied.' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = uploadDocSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid document payload.', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(parsed.data.contentBase64, 'base64');
  let processed;
  try {
    processed = processUploadedRiskDocument({
      filename: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      buffer,
      extractedTextOverride: parsed.data.extractedTextOverride,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Document security validation failed.' },
      { status: 400 }
    );
  }

  const storageKey = `risk-investigations/${session.user.id}/${inv.id}/${Date.now()}-${processed.sanitizedFilename}`;
  const doc = await db.riskDocument.create({
    data: {
      investigationId: inv.id,
      ownerUserId: session.user.id,
      title: parsed.data.title,
      documentCategory: parsed.data.documentCategory,
      storageKey,
      fileName: processed.sanitizedFilename,
      mimeType: parsed.data.mimeType,
      sizeBytes: buffer.length,
      sha256: processed.sha256,
      contentBase64: parsed.data.contentBase64,
      malwareScanStatus: processed.malwareScanStatus,
      ocrStatus: processed.ocrStatus,
      ocrConfidence: processed.ocrConfidence,
      extractedJson: processed as unknown as object,
    },
  });

  await db.riskAuditTrail.create({
    data: {
      investigationId: inv.id,
      actorUserId: session.user.id,
      action: 'DOCUMENT_UPLOADED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: {
        documentId: doc.id,
        category: doc.documentCategory,
        sha256: doc.sha256,
        requiresHumanReview: processed.requiresHumanReview,
      },
    },
  });

  return NextResponse.json(
    {
      document: { ...doc, contentBase64: undefined },
      extraction: processed,
    },
    { status: 201 }
  );
}
