import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import {
  buildRateLimitHeaders,
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; docId: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimitAsync(`val-doc-download:${session.user.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded.' },
      { status: 429, headers: buildRateLimitHeaders(rl) }
    );
  }

  const { id, docId } = await context.params;
  const doc = await db.valuationDocument.findFirst({
    where: { id: docId, caseId: id },
  });

  if (!doc) {
    return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
  }
  if (doc.ownerUserId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden: cross-tenant document download denied.' }, { status: 403 });
  }

  // Fail-closed: NEVER serve unscanned or quarantined files
  if (doc.malwareScanStatus !== 'SCAN_CLEAN') {
    return NextResponse.json(
      {
        error: 'Document is quarantined or has not passed malware scanning and cannot be accessed.',
        malwareScanStatus: doc.malwareScanStatus,
      },
      { status: 423 }
    );
  }

  await db.valuationAuditEvent.create({
    data: {
      caseId: id,
      actorUserId: session.user.id,
      action: 'DOCUMENT_DOWNLOADED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: { documentId: doc.id, sha256: doc.sha256 },
    },
  });

  const bytes = Buffer.from(doc.contentBase64, 'base64');
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      ...buildRateLimitHeaders(rl),
      'Content-Type': doc.mimeType,
      'Content-Disposition': `attachment; filename="${doc.fileName.replace(/"/g, '')}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string; docId: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const rl = await checkRateLimitAsync(`val-doc-delete:${session.user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429, headers: buildRateLimitHeaders(rl) });
  }

  const { id, docId } = await context.params;
  const doc = await db.valuationDocument.findFirst({
    where: { id: docId, caseId: id },
    select: { id: true, ownerUserId: true, sha256: true, fileName: true },
  });

  if (!doc) {
    return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
  }
  if (doc.ownerUserId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden: cross-tenant document deletion denied.' }, { status: 403 });
  }

  await db.valuationDocument.delete({ where: { id: doc.id } });

  await db.valuationAuditEvent.create({
    data: {
      caseId: id,
      actorUserId: session.user.id,
      action: 'DOCUMENT_DELETED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: { deletedDocumentId: doc.id, sha256: doc.sha256, fileName: doc.fileName },
    },
  });

  return NextResponse.json({ deleted: true, documentId: doc.id });
}
