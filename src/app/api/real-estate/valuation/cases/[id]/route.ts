import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import {
  buildRateLimitHeaders,
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';
import { toJsonSafe } from '@/lib/valuation-intelligence/json-safe';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const rl = await checkRateLimitAsync(`val-case-item:${session.user.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429, headers: buildRateLimitHeaders(rl) });
  }

  const { id } = await context.params;
  const valCase = await db.valuationCase.findUnique({
    where: { id },
    include: {
      areaSpecs: true,
      methodOutputs: { orderBy: { createdAt: 'desc' } },
      dcfScenarios: { orderBy: { createdAt: 'desc' } },
      reconciliations: { orderBy: { versionNumber: 'desc' } },
      reviewerAmendments: { orderBy: { createdAt: 'desc' } },
      documents: {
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
        orderBy: { createdAt: 'desc' },
      },
      monitoringSubscriptions: true,
      auditEvents: { orderBy: { createdAt: 'desc' }, take: 30 },
    },
  });

  if (!valCase) {
    return NextResponse.json({ error: 'Valuation case not found.' }, { status: 404 });
  }
  if (valCase.ownerUserId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden: cross-tenant valuation access denied.' }, { status: 403 });
  }

  return NextResponse.json({ valuationCase: toJsonSafe(valCase) });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const rl = await checkRateLimitAsync(`val-case-item:${session.user.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429, headers: buildRateLimitHeaders(rl) });
  }

  const { id } = await context.params;
  const valCase = await db.valuationCase.findUnique({
    where: { id },
    select: { id: true, ownerUserId: true, referenceCode: true },
  });

  if (!valCase) {
    return NextResponse.json({ error: 'Valuation case not found.' }, { status: 404 });
  }
  if (valCase.ownerUserId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden: cross-tenant delete denied.' }, { status: 403 });
  }

  await db.valuationAuditEvent.create({
    data: {
      caseId: null,
      actorUserId: session.user.id,
      action: 'CASE_DELETED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: { deletedCaseId: valCase.id, referenceCode: valCase.referenceCode },
    },
  });

  await db.valuationCase.delete({ where: { id: valCase.id } });
  return NextResponse.json({ deleted: true, id: valCase.id });
}
