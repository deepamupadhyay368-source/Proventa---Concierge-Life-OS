import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import {
  buildRateLimitHeaders,
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';
import { toJsonSafe } from '@/lib/valuation-intelligence/json-safe';

const monitorSchema = z.object({
  alertFrequency: z.enum(['WEEKLY', 'MONTHLY', 'QUARTERLY']).default('MONTHLY'),
  materialChangePct: z.number().min(1).max(50).default(5.0),
  isActive: z.boolean().default(true),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const rl = await checkRateLimitAsync(`val-monitor:${session.user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429, headers: buildRateLimitHeaders(rl) });
  }

  const { id } = await context.params;
  const valCase = await db.valuationCase.findUnique({
    where: { id },
    select: { id: true, ownerUserId: true, marketValueMidPaise: true },
  });
  if (!valCase) {
    return NextResponse.json({ error: 'Valuation case not found.' }, { status: 404 });
  }
  if (valCase.ownerUserId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = monitorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid monitoring payload.' }, { status: 400 });
  }

  const existing = await db.valuationMonitoringSubscription.findFirst({
    where: { caseId: valCase.id, ownerUserId: session.user.id },
  });

  const subscription = existing
    ? await db.valuationMonitoringSubscription.update({
        where: { id: existing.id },
        data: {
          alertFrequency: parsed.data.alertFrequency,
          materialChangePct: parsed.data.materialChangePct,
          isActive: parsed.data.isActive,
          lastSourceRefreshDate: new Date(),
          lastSnapshotMidPaise: valCase.marketValueMidPaise,
        },
      })
    : await db.valuationMonitoringSubscription.create({
        data: {
          caseId: valCase.id,
          ownerUserId: session.user.id,
          alertFrequency: parsed.data.alertFrequency,
          materialChangePct: parsed.data.materialChangePct,
          isActive: parsed.data.isActive,
          lastSourceRefreshDate: new Date(),
          lastSnapshotMidPaise: valCase.marketValueMidPaise,
        },
      });

  await db.valuationAuditEvent.create({
    data: {
      caseId: valCase.id,
      actorUserId: session.user.id,
      action: 'MONITORING_UPDATED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: { alertFrequency: parsed.data.alertFrequency, materialChangePct: parsed.data.materialChangePct, isActive: parsed.data.isActive },
    },
  });

  return NextResponse.json({
    subscription: toJsonSafe(subscription),
    cadenceNotice: 'Sources refresh periodically (not continuous real-time). Last verified refresh timestamp is recorded.',
  });
}
