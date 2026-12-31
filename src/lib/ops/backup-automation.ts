import { db } from '@/lib/db';
import { raiseOperationalAlert } from './alerting';
import { recordOperationalHeartbeat } from './heartbeats';
import { sanitizeOperationalText } from './sanitize';
import { verifyBackupArchive, type VerifyArchiveOptions } from '../../../scripts/verify-backup';
import type { BackupRun, Prisma } from '@prisma/client';

/**
 * PROVENTA — Backup Scheduling, History, Verification & Fail-Safe Retention
 *
 * - Uses PostgreSQL advisory lock (`pg_try_advisory_lock`) to prevent overlapping
 *   scheduled backup runs across processes.
 * - Reuses `scripts/verify-backup.ts` so encrypted archives remain honestly labeled
 *   `ENCRYPTED_CHECKSUM_ONLY` (never falsely reported as full plaintext TOC verified).
 * - Retention evaluation defaults to `dryRun: true` and refuses deletion without
 *   explicit confirmation AND minimum kept verified backups (`minKeepCount >= 3`).
 * - Zero cloud/R2 activation in local mode.
 */

const BACKUP_SCHEDULER_ADVISORY_LOCK_ID = BigInt('9401827361');
export const DEFAULT_MIN_KEEP_VERIFIED = 3;
export const CONFIRM_RETENTION_DELETE_TOKEN = 'CONFIRM_RETENTION_DELETE';

export async function tryAcquireBackupSchedulerLock(): Promise<boolean> {
  const rows = await db.$queryRaw<Array<{ acquired: boolean }>>`
    SELECT pg_try_advisory_lock(${BACKUP_SCHEDULER_ADVISORY_LOCK_ID}) AS "acquired"
  `;
  return Boolean(rows[0]?.acquired);
}

export async function releaseBackupSchedulerLock(): Promise<void> {
  await db.$queryRaw`SELECT pg_advisory_unlock(${BACKUP_SCHEDULER_ADVISORY_LOCK_ID})`;
}

export interface RecordBackupStartInput {
  runKey: string;
  lockHeldBy: string;
  encrypted?: boolean;
  retentionDays?: number;
  metadata?: Record<string, unknown>;
}

export async function recordBackupRunStart(input: RecordBackupStartInput): Promise<BackupRun> {
  const now = new Date();
  const retentionDays = Math.min(Math.max(input.retentionDays ?? 30, 1), 3650);
  const expiresAt = new Date(now.getTime() + retentionDays * 24 * 60 * 60 * 1000);

  return db.backupRun.create({
    data: {
      runKey: input.runKey.slice(0, 160),
      status: 'STARTED',
      encrypted: input.encrypted ?? true,
      startedAt: now,
      retentionDays,
      expiresAt,
      lockHeldBy: input.lockHeldBy.slice(0, 120),
      metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
    },
  });
}

export async function finalizeBackupRun(params: {
  runId: string;
  status: 'COMPLETED' | 'FAILED' | 'INTERRUPTED';
  archiveName?: string;
  sizeBytes?: bigint | number;
  sha256Checksum?: string;
  error?: unknown;
  now?: Date;
}): Promise<BackupRun> {
  const now = params.now ?? new Date();
  const existing = await db.backupRun.findUniqueOrThrow({ where: { id: params.runId } });
  const durationMs = Math.max(0, now.getTime() - existing.startedAt.getTime());
  const safeError = params.error ? sanitizeOperationalText(params.error, 500) : null;

  const updated = await db.backupRun.update({
    where: { id: params.runId },
    data: {
      status: params.status,
      archiveName: params.archiveName ?? existing.archiveName,
      sizeBytes: params.sizeBytes !== undefined ? BigInt(params.sizeBytes) : existing.sizeBytes,
      sha256Checksum: params.sha256Checksum ?? existing.sha256Checksum,
      completedAt: now,
      durationMs,
      error: safeError,
    },
  });

  if (params.status === 'FAILED' || params.status === 'INTERRUPTED') {
    await raiseOperationalAlert({
      fingerprint: `backup-failed:${updated.runKey}`,
      category: 'BACKUP_FAILURE',
      severity: 'CRITICAL',
      title: `Backup run ${params.status.toLowerCase()}`,
      summary: `Backup ${updated.runKey} ended as ${params.status}: ${safeError ?? 'unknown error'}.`,
      source: 'scheduler:backup',
    });
  }

  await recordOperationalHeartbeat({
    component: 'scheduler:backup',
    componentType: 'SCHEDULER',
    instanceId: existing.lockHeldBy ?? 'local-scheduler',
    status: params.status === 'COMPLETED' ? 'HEALTHY' : 'DEGRADED',
    expectedIntervalMs: 24 * 60 * 60 * 1000,
    succeeded: params.status === 'COMPLETED',
    failed: params.status !== 'COMPLETED',
    error: safeError ?? undefined,
  });

  return updated;
}

/**
 * Mark stale `STARTED` backups (older than `staleAfterMs`, default 2h) as `INTERRUPTED`
 * and raise a critical operational alert.
 */
export async function recoverInterruptedBackups(options?: {
  staleAfterMs?: number;
  now?: Date;
}): Promise<number> {
  const now = options?.now ?? new Date();
  const staleAfterMs = Math.max(60_000, options?.staleAfterMs ?? 2 * 60 * 60 * 1000);
  const cutoff = new Date(now.getTime() - staleAfterMs);

  const stale = await db.backupRun.findMany({
    where: { status: 'STARTED', startedAt: { lt: cutoff } },
  });

  for (const run of stale) {
    await finalizeBackupRun({
      runId: run.id,
      status: 'INTERRUPTED',
      error: `Backup run remained STARTED beyond ${Math.round(staleAfterMs / 1000)}s threshold`,
      now,
    });
  }

  return stale.length;
}

/**
 * Verify a local backup archive using `scripts/verify-backup.ts` and record the
 * honest `verificationStatus` on the `BackupRun` row.
 * NEVER labels `ENCRYPTED_CHECKSUM_ONLY` or `TOOL_UNAVAILABLE` as `VERIFIED`.
 */
export async function verifyAndRecordBackupRun(params: {
  runId: string;
  archivePath: string;
  options?: VerifyArchiveOptions;
}) {
  const result = verifyBackupArchive(params.archivePath, params.options);
  const nextStatus = result.verified ? 'VERIFIED' : 'VERIFICATION_FAILED';

  const updated = await db.backupRun.update({
    where: { id: params.runId },
    data: {
      status:
        result.verificationStatus === 'ENCRYPTED_CHECKSUM_ONLY'
          ? 'COMPLETED'
          : nextStatus,
      verificationStatus: result.verificationStatus,
      tocEntryCount: result.tocEntryCount,
      sizeBytes: BigInt(result.sizeBytes),
      sha256Checksum: result.computedSha256 || null,
      error: result.errors.length > 0 ? sanitizeOperationalText(result.errors.join('; '), 500) : null,
    },
  });

  if (result.verificationStatus === 'FAILED') {
    await raiseOperationalAlert({
      fingerprint: `backup-verify-failed:${updated.runKey}`,
      category: 'BACKUP_FAILURE',
      severity: 'CRITICAL',
      title: 'Backup checksum or archive verification failed',
      summary: `Backup ${updated.runKey} failed verification (${result.errors.join('; ')}).`,
      source: 'backup-verifier',
    });
  }

  return { run: updated, verification: result };
}

export interface RetentionEvaluationResult {
  dryRun: boolean;
  totalActiveRuns: number;
  minKeepCount: number;
  protectedRunIds: string[];
  eligibleForDeletionIds: string[];
  markedDeletedCount: number;
}

/**
 * Fail-safe backup retention evaluator.
 * - Defaults strictly to `dryRun: true`.
 * - Never marks any record deleted unless `dryRun === false` AND
 *   `explicitConfirm === 'CONFIRM_RETENTION_DELETE'`.
 * - Always protects at least `minKeepCount` (floor: 3) most recent healthy/verified runs.
 */
export async function evaluateBackupRetention(options?: {
  dryRun?: boolean;
  explicitConfirm?: string;
  minKeepCount?: number;
  now?: Date;
}): Promise<RetentionEvaluationResult> {
  const now = options?.now ?? new Date();
  const dryRun = options?.dryRun !== false;
  const minKeepCount = Math.max(DEFAULT_MIN_KEEP_VERIFIED, options?.minKeepCount ?? DEFAULT_MIN_KEEP_VERIFIED);

  const activeRuns = await db.backupRun.findMany({
    where: { deletedAt: null },
    orderBy: { startedAt: 'desc' },
  });

  const healthyOrVerified = activeRuns.filter(
    (r) => r.status === 'VERIFIED' || r.status === 'COMPLETED'
  );
  const protectedIds = new Set(healthyOrVerified.slice(0, minKeepCount).map((r) => r.id));

  const eligible = activeRuns.filter(
    (r) =>
      !protectedIds.has(r.id) &&
      r.expiresAt !== null &&
      r.expiresAt.getTime() <= now.getTime()
  );

  let markedDeletedCount = 0;
  if (!dryRun) {
    if (options?.explicitConfirm !== CONFIRM_RETENTION_DELETE_TOKEN) {
      await raiseOperationalAlert({
        fingerprint: 'backup-retention-unconfirmed',
        category: 'BACKUP_FAILURE',
        severity: 'WARNING',
        title: 'Backup retention deletion rejected (missing confirmation)',
        summary: `Retention deletion refused fail-closed without explicit confirmation token.`,
        source: 'backup-retention',
        suppressionWindowMs: 10 * 60 * 1000,
      }).catch(() => undefined);
      throw new Error(
        `FAIL-CLOSED: Retention deletion requires explicitConfirm="${CONFIRM_RETENTION_DELETE_TOKEN}"`
      );
    }
    if (eligible.length > 0) {
      const res = await db.backupRun.updateMany({
        where: { id: { in: eligible.map((r) => r.id) }, deletedAt: null },
        data: { deletedAt: now },
      });
      markedDeletedCount = res.count;
    }
  }

  return {
    dryRun,
    totalActiveRuns: activeRuns.length,
    minKeepCount,
    protectedRunIds: Array.from(protectedIds),
    eligibleForDeletionIds: eligible.map((r) => r.id),
    markedDeletedCount,
  };
}

export async function getBackupFreshnessSummary(maxFreshnessMs = 36 * 60 * 60 * 1000) {
  const latest = await db.backupRun.findFirst({
    where: { status: { in: ['VERIFIED', 'COMPLETED'] }, deletedAt: null },
    orderBy: { startedAt: 'desc' },
    select: {
      id: true,
      runKey: true,
      status: true,
      verificationStatus: true,
      encrypted: true,
      startedAt: true,
      completedAt: true,
      durationMs: true,
    },
  });

  if (!latest) {
    return {
      status: 'NO_BACKUP_RECORDED' as const,
      latestRun: null,
      ageMs: null,
      isFresh: false,
    };
  }

  const ageMs = Math.max(0, Date.now() - latest.startedAt.getTime());
  return {
    status: ageMs <= maxFreshnessMs ? ('FRESH' as const) : ('STALE' as const),
    latestRun: latest,
    ageMs,
    isFresh: ageMs <= maxFreshnessMs,
  };
}
