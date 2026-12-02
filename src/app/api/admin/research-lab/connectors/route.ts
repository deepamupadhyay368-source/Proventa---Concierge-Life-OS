import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth/session';
import { checkRateLimitAsync } from '@/lib/real-estate-intelligence/rate-limit';
import {
  STAGE4E_CONNECTORS,
  executeAndPersistConnectorRun,
  getStage4EOperationalTelemetry,
} from '@/lib/data-intelligence/connectors';

function isAdminSession(session: Awaited<ReturnType<typeof getSession>>): boolean {
  if (!session?.user?.id) return false;
  const roles = ((session.user as { roles?: string[] }).roles || []).map((r) => r.toUpperCase());
  const role = String((session.user as { role?: string }).role || '').toUpperCase();
  const allowed = ['ADMIN', 'SUPER_ADMIN', 'FOUNDER', 'MODERATOR'];
  return allowed.includes(role) || roles.some((r) => allowed.includes(r));
}

const triggerSchema = z.object({
  connectorId: z.enum(['CPWD', 'RBI_NHB', 'AUDA', 'GMRC', 'GUJRERA', 'GARVI_STATUTORY', 'GUJARAT_INFRA']),
});

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!isAdminSession(session)) {
    return NextResponse.json({ error: 'Forbidden: Admin access required.' }, { status: 403 });
  }

  const rl = await checkRateLimitAsync(`admin:research-lab:connectors:get:${session.user.id}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
  }

  const telemetry = await getStage4EOperationalTelemetry();
  return NextResponse.json(
    {
      definitions: Object.values(STAGE4E_CONNECTORS),
      telemetry,
      generatedAtIso: new Date().toISOString(),
    },
    { status: 200 }
  );
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!isAdminSession(session)) {
    return NextResponse.json({ error: 'Forbidden: Admin access required.' }, { status: 403 });
  }

  const rl = await checkRateLimitAsync(`admin:research-lab:connectors:post:${session.user.id}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded. Try again in a minute.' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = triggerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid connectorId.', issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const result = await executeAndPersistConnectorRun({
      connectorId: parsed.data.connectorId,
      triggeredByUserId: session.user.id,
      triggeredByEmail: session.user.email ?? null,
    });
    return NextResponse.json(
      {
        ok: true,
        connectorId: result.connectorId,
        collectionJobId: result.collectionJobId,
        status: result.report.status,
        blockerReason: result.report.blockerReason,
        discoveredUrlsCount: result.report.discoveredUrls.length,
        retrievedDocumentsCount: result.report.retrievedDocuments.length,
        persistedDocumentsCount: result.persistedDocumentsCount,
        parsedCount: result.report.parsedCount,
        validatedCount: result.report.validatedRecords.length,
        queuedForHumanReviewCount: result.queuedForHumanReviewCount,
        existingDuplicatesSkipped: result.existingDuplicatesSkipped,
        deadLettersCount: result.report.deadLetters.length,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Connector execution failed.' },
      { status: 500 }
    );
  }
}
