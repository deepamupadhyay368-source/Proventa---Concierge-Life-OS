import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import { getClientIpFromHeaders } from '@/lib/real-estate-intelligence/rate-limit';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; docId: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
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
      'Content-Type': doc.mimeType,
      'Content-Disposition': `attachment; filename="${doc.fileName.replace(/"/g, '')}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
}
