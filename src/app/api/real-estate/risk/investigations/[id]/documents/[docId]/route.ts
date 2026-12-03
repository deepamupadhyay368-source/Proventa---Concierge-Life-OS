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
  const doc = await db.riskDocument.findFirst({
    where: { id: docId, investigationId: id },
  });

  if (!doc) {
    return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
  }

  // Strict customer-level document isolation — never expose another customer's title deed
  if (doc.ownerUserId !== session.user.id) {
    return NextResponse.json(
      { error: 'Forbidden: you are not authorized to access this document.' },
      { status: 403 }
    );
  }

  if (doc.malwareScanStatus === 'QUARANTINED') {
    return NextResponse.json({ error: 'Document is quarantined by security scan.' }, { status: 403 });
  }

  await db.riskAuditTrail.create({
    data: {
      investigationId: id,
      actorUserId: session.user.id,
      action: 'DOCUMENT_ACCESSED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: { documentId: doc.id, fileName: doc.fileName },
    },
  });

  const buffer = doc.contentBase64 ? Buffer.from(doc.contentBase64, 'base64') : Buffer.alloc(0);
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': doc.mimeType,
      'Content-Disposition': `attachment; filename="${doc.fileName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
}
