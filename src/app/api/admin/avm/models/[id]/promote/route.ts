import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireAnyRole } from '@/lib/auth/session';
import { buildRateLimitHeaders, checkRateLimitAsync } from '@/lib/real-estate-intelligence/rate-limit';

const actionSchema = z.object({
  action: z.enum(['PROMOTE_CHAMPION', 'ROLLBACK']),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  let actor;
  try {
    actor = await requireAnyRole(['SUPER_ADMIN', 'FOUNDER', 'ADMIN']);
  } catch (err) {
    const status = err instanceof Error && err.name === 'AuthenticationError' ? 401 : 403;
    return NextResponse.json({ error: 'Admin authorization required.' }, { status });
  }

  const rl = await checkRateLimitAsync(`admin-avm-promote:${actor.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429, headers: buildRateLimitHeaders(rl) });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid model registry action.' }, { status: 400 });
  }

  const target = await db.avmModelVersion.findUnique({
    where: { id },
    include: { trainingRun: true },
  });
  if (!target) {
    return NextResponse.json({ error: 'Model version not found.' }, { status: 404 });
  }

  if (parsed.data.action === 'PROMOTE_CHAMPION') {
    if (!target.trainingRun.readinessPassed) {
      return NextResponse.json(
        {
          error: 'Promotion blocked: model version has not passed empirical volume & out-of-time accuracy readiness gates.',
          readinessNotes: target.trainingRun.readinessNotes,
        },
        { status: 422 }
      );
    }

    await db.avmModelVersion.updateMany({
      where: { assetCategory: target.assetCategory, city: target.city, isChampion: true },
      data: { isChampion: false, status: 'ROLLED_BACK' },
    });

    const promoted = await db.avmModelVersion.update({
      where: { id: target.id },
      data: { isChampion: true, status: 'ACTIVE', promotedByUserId: actor.id, promotedAt: new Date() },
    });

    return NextResponse.json({ modelVersion: promoted }, { headers: buildRateLimitHeaders(rl) });
  }

  // Rollback: demote current champion back to SHADOW/ROLLED_BACK
  const demoted = await db.avmModelVersion.update({
    where: { id: target.id },
    data: { isChampion: false, status: 'ROLLED_BACK' },
  });
  return NextResponse.json({ modelVersion: demoted }, { headers: buildRateLimitHeaders(rl) });
}
