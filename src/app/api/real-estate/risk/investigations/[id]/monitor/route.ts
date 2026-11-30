import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import { getClientIpFromHeaders } from '@/lib/real-estate-intelligence/rate-limit';

const monitorSchema = z.object({
  alertFrequency: z.enum(['IMMEDIATE', 'DAILY', 'WEEKLY']).default('WEEKLY'),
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

  const { id } = await context.params;
  const inv = await db.riskInvestigation.findUnique({
    where: { id },
    select: { id: true, ownerUserId: true, subjectName: true, reraNumber: true },
  });
  if (!inv) {
    return NextResponse.json({ error: 'Investigation not found.' }, { status: 404 });
  }
  if (inv.ownerUserId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = monitorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid monitoring payload.' }, { status: 400 });
  }

  const existing = await db.riskMonitoringSubscription.findFirst({
    where: { investigationId: inv.id, ownerUserId: session.user.id },
  });

  const subscription = existing
    ? await db.riskMonitoringSubscription.update({
        where: { id: existing.id },
        data: { alertFrequency: parsed.data.alertFrequency, isActive: parsed.data.isActive },
      })
    : await db.riskMonitoringSubscription.create({
        data: {
          investigationId: inv.id,
          ownerUserId: session.user.id,
          reraNumber: inv.reraNumber,
          projectName: inv.subjectName,
          alertFrequency: parsed.data.alertFrequency,
          isActive: parsed.data.isActive,
        },
      });

  await db.riskAuditTrail.create({
    data: {
      investigationId: inv.id,
      actorUserId: session.user.id,
      action: 'MONITOR_ENABLED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: { alertFrequency: subscription.alertFrequency, isActive: subscription.isActive },
    },
  });

  return NextResponse.json({ subscription });
}
