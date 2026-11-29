import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import {
  buildRateLimitHeaders,
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';
import { rupeesToPaise } from '@/lib/valuation-intelligence/types';
import { toJsonSafe } from '@/lib/valuation-intelligence/json-safe';

const amendSchema = z.object({
  action: z.enum(['APPROVED', 'AMENDED', 'REJECTED']),
  reason: z.string().trim().min(5).max(1000),
  amendedMarketValueMidRupees: z.number().positive().optional().nullable(),
  amendedConfidenceLabel: z.enum(['HIGH', 'MEDIUM', 'LOW', 'INSUFFICIENT_EVIDENCE']).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimitAsync(`val-amend:${session.user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded.' },
      { status: 429, headers: buildRateLimitHeaders(rl) }
    );
  }

  const { id } = await context.params;
  const valCase = await db.valuationCase.findUnique({
    where: { id },
    include: { reviewerAmendments: { orderBy: { versionNumber: 'desc' }, take: 1 } },
  });

  if (!valCase) {
    return NextResponse.json({ error: 'Valuation case not found.' }, { status: 404 });
  }

  const userRoles = ((session.user as { roles?: string[] }).roles ?? []).map((r) => r.toUpperCase());
  const isPrivilegedReviewer =
    userRoles.includes('ADMIN') ||
    userRoles.includes('SUPER_ADMIN') ||
    userRoles.includes('FOUNDER') ||
    userRoles.includes('CONCIERGE');

  if (valCase.ownerUserId !== session.user.id && !isPrivilegedReviewer) {
    return NextResponse.json({ error: 'Forbidden: unauthorized reviewer action.' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = amendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid reviewer amendment payload.', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const originalSnapshot = {
    status: valCase.status,
    marketValueMidPaise: valCase.marketValueMidPaise?.toString() ?? null,
    confidenceLabel: valCase.confidenceLabel,
  };

  const newMidPaise = parsed.data.amendedMarketValueMidRupees
    ? rupeesToPaise(parsed.data.amendedMarketValueMidRupees)
    : valCase.marketValueMidPaise;
  const newConfidence = parsed.data.amendedConfidenceLabel ?? valCase.confidenceLabel;
  const newStatus = parsed.data.action === 'APPROVED' ? 'APPROVED' : parsed.data.action === 'AMENDED' ? 'AMENDED' : 'IN_REVIEW';

  const amendedSnapshot = {
    status: newStatus,
    marketValueMidPaise: newMidPaise?.toString() ?? null,
    confidenceLabel: newConfidence,
  };

  const nextVersion = (valCase.reviewerAmendments[0]?.versionNumber ?? 0) + 1;

  const amendment = await db.valuationReviewerAmendment.create({
    data: {
      caseId: valCase.id,
      authorUserId: valCase.ownerUserId,
      reviewerUserId: session.user.id,
      reviewerEmail: session.user.email ?? null,
      reviewerRole: isPrivilegedReviewer ? userRoles[0] || 'ADMIN' : 'OWNER_REVIEWER',
      action: parsed.data.action,
      reason: parsed.data.reason,
      originalSnapshotJson: originalSnapshot,
      amendedSnapshotJson: amendedSnapshot,
      versionNumber: nextVersion,
    },
  });

  await db.valuationCase.update({
    where: { id: valCase.id },
    data: {
      status: newStatus,
      marketValueMidPaise: newMidPaise,
      confidenceLabel: newConfidence,
    },
  });

  await db.valuationAuditEvent.create({
    data: {
      caseId: valCase.id,
      actorUserId: session.user.id,
      action: 'REVIEWER_AMENDED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: {
        amendmentId: amendment.id,
        action: parsed.data.action,
        versionNumber: nextVersion,
        reason: parsed.data.reason,
      },
    },
  });

  return NextResponse.json({ amendment: toJsonSafe(amendment) }, { status: 200 });
}
