import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import { getClientIpFromHeaders } from '@/lib/real-estate-intelligence/rate-limit';

const reviewSchema = z.object({
  reviewStatus: z.enum(['CONFIRMED', 'MODIFIED', 'DISMISSED']),
  reviewerNotes: z.string().trim().min(3).max(2000),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; findingId: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { id, findingId } = await context.params;
  const inv = await db.riskInvestigation.findUnique({
    where: { id },
    select: { id: true, ownerUserId: true },
  });
  if (!inv) {
    return NextResponse.json({ error: 'Investigation not found.' }, { status: 404 });
  }

  const roles = (session.user as { roles?: string[] }).roles || [];
  const isAdmin = roles.some((r) => ['SUPER_ADMIN', 'FOUNDER', 'ADMIN'].includes(r));
  if (inv.ownerUserId !== session.user.id && !isAdmin) {
    return NextResponse.json({ error: 'Forbidden: unauthorized finding review.' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid review payload.', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await db.riskFinding.findFirst({
    where: { id: findingId, investigationId: id },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Finding not found.' }, { status: 404 });
  }

  const updated = await db.riskFinding.update({
    where: { id: findingId },
    data: {
      reviewStatus: parsed.data.reviewStatus,
      reviewerNotes: parsed.data.reviewerNotes,
      reviewedByUserId: session.user.id,
      reviewedAt: new Date(),
    },
  });

  await db.riskAuditTrail.create({
    data: {
      investigationId: id,
      actorUserId: session.user.id,
      action: 'FINDING_REVIEWED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: {
        findingId,
        reviewStatus: parsed.data.reviewStatus,
      },
    },
  });

  return NextResponse.json({ finding: updated });
}
