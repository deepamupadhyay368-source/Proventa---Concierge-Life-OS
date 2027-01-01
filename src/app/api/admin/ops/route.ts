import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/session';
import { isAppError } from '@/lib/errors';
import { acknowledgeAlert, getAlertSummary, resolveAlert } from '@/lib/ops/alerting';
import { evaluateBackupRetention, getBackupFreshnessSummary } from '@/lib/ops/backup-automation';
import { getJobQueueSummary, recoverExpiredLeases, replayDeadLetterJob } from '@/lib/ops/job-queue';

export const dynamic = 'force-dynamic';

const adminOpsActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('REPLAY_DEAD_LETTER'),
    jobId: z.string().min(1).max(120),
  }),
  z.object({
    action: z.literal('ACKNOWLEDGE_ALERT'),
    alertId: z.string().min(1).max(120),
  }),
  z.object({
    action: z.literal('RESOLVE_ALERT'),
    alertId: z.string().min(1).max(120),
  }),
  z.object({
    action: z.literal('RUN_LEASE_RECOVERY'),
  }),
  z.object({
    action: z.literal('RUN_RETENTION_DRY_RUN'),
    minKeepCount: z.number().int().min(3).max(365).optional(),
  }),
]);

export async function GET() {
  try {
    await requireAdmin();

    const [queue, heartbeats, backupFreshness, backupRuns, alerts, deadLetters] =
      await Promise.all([
        getJobQueueSummary(),
        db.operationalHeartbeat.findMany({ orderBy: { component: 'asc' }, take: 50 }),
        getBackupFreshnessSummary(),
        db.backupRun.findMany({
          orderBy: { startedAt: 'desc' },
          take: 25,
          select: {
            id: true,
            runKey: true,
            status: true,
            archiveName: true,
            sizeBytes: true,
            encrypted: true,
            verificationStatus: true,
            tocEntryCount: true,
            startedAt: true,
            completedAt: true,
            durationMs: true,
            expiresAt: true,
            deletedAt: true,
            error: true,
          },
        }),
        getAlertSummary(),
        db.backgroundJob.findMany({
          where: { status: 'DEAD_LETTER' },
          orderBy: { deadLetteredAt: 'desc' },
          take: 25,
          select: {
            id: true,
            jobType: true,
            queueName: true,
            attempts: true,
            maxAttempts: true,
            lastErrorCode: true,
            lastError: true,
            deadLetteredAt: true,
            replayCount: true,
          },
        }),
      ]);

    return NextResponse.json({
      queue,
      deadLetters,
      heartbeats,
      backupFreshness,
      backupRuns: backupRuns.map((r) => ({
        ...r,
        sizeBytes: r.sizeBytes !== null ? r.sizeBytes.toString() : null,
      })),
      alerts,
    });
  } catch (err) {
    if (isAppError(err)) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    return NextResponse.json({ error: 'Failed to load operational status' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const raw = await req.json();
    const parsed = adminOpsActionSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid operational action payload' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (input.action === 'REPLAY_DEAD_LETTER') {
      const { job: replayed, auditLogId } = await replayDeadLetterJob({
        jobId: input.jobId,
        actorUserId: admin.id,
        actorRole: admin.roles[0] ?? 'ADMIN',
      });
      return NextResponse.json({
        success: true,
        job: { id: replayed.id, status: replayed.status, replayCount: replayed.replayCount },
        auditLogId,
      });
    }

    if (input.action === 'ACKNOWLEDGE_ALERT') {
      const updated = await acknowledgeAlert(input.alertId, admin.id);
      return NextResponse.json({ success: true, alert: { id: updated.id, status: updated.status } });
    }

    if (input.action === 'RESOLVE_ALERT') {
      const updated = await resolveAlert(input.alertId);
      return NextResponse.json({ success: true, alert: { id: updated.id, status: updated.status } });
    }

    if (input.action === 'RUN_LEASE_RECOVERY') {
      const result = await recoverExpiredLeases();
      return NextResponse.json({ success: true, result });
    }

    if (input.action === 'RUN_RETENTION_DRY_RUN') {
      const result = await evaluateBackupRetention({
        dryRun: true,
        minKeepCount: input.minKeepCount,
      });
      return NextResponse.json({ success: true, result });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (err) {
    if (isAppError(err)) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('Only DEAD_LETTER')) {
      return NextResponse.json({ error: msg }, { status: 409 });
    }
    if (msg.includes('not found')) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Operational action failed' }, { status: 500 });
  }
}
