import { db } from '@/lib/db';
import { raiseOperationalAlert } from './alerting';
import {
  assertBoundedJsonPayload,
  computeBoundedBackoffMs,
  sanitizeOperationalText,
} from './sanitize';
import type { BackgroundJob, BackgroundJobStatus, Prisma } from '@prisma/client';

/**
 * PROVENTA — Durable PostgreSQL Background Job Engine
 *
 * DELIVERY GUARANTEE: AT-LEAST-ONCE (NOT exactly-once).
 * - Duplicate job creation is prevented by `UNIQUE(idempotency_key)`.
 * - Concurrent claiming is serialized safely via `SELECT ... FOR UPDATE SKIP LOCKED`.
 * - Every execution holds a unique fencing `lease_token` checked on state transitions,
 *   preventing stale workers from overwriting a recovered job's state.
 * - Job handlers MUST be idempotent for any external side effects.
 */

export const DEFAULT_QUEUE_NAME = 'default';
export const DEFAULT_LEASE_MS = 2 * 60 * 1000; // 2 minutes
export const MAX_ALLOWED_ATTEMPTS = 20;

const JOB_TYPE_REGEX = /^[a-z0-9][a-z0-9._-]{1,80}$/;
const QUEUE_NAME_REGEX = /^[a-z0-9][a-z0-9_-]{1,40}$/;

export interface EnqueueJobInput {
  jobType: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  queueName?: string;
  ownerUserId?: string | null;
  priority?: number;
  maxAttempts?: number;
  runAfter?: Date;
}

export interface ClaimedJob {
  id: string;
  jobType: string;
  queueName: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  ownerUserId: string | null;
  attempts: number;
  maxAttempts: number;
  leaseToken: string;
  leaseExpiresAt: Date;
}

/**
 * Durably enqueue a job. Returns `{ deduplicated: true }` if a job with the
 * same `idempotencyKey` already exists (no duplicate row created).
 */
export async function enqueueBackgroundJob(input: EnqueueJobInput): Promise<{
  job: BackgroundJob;
  deduplicated: boolean;
}> {
  if (!JOB_TYPE_REGEX.test(input.jobType)) {
    throw new Error(`Invalid jobType '${input.jobType}'`);
  }
  const queueName = input.queueName ?? DEFAULT_QUEUE_NAME;
  if (!QUEUE_NAME_REGEX.test(queueName)) {
    throw new Error(`Invalid queueName '${queueName}'`);
  }
  const idempotencyKey = input.idempotencyKey.trim();
  if (!idempotencyKey || idempotencyKey.length > 200) {
    throw new Error('idempotencyKey must be 1..200 characters');
  }

  const safePayload = assertBoundedJsonPayload(input.payload);
  const maxAttempts = Math.min(Math.max(input.maxAttempts ?? 5, 1), MAX_ALLOWED_ATTEMPTS);
  const priority = Math.min(Math.max(Math.trunc(input.priority ?? 100), 1), 1000);

  const existing = await db.backgroundJob.findUnique({
    where: { idempotencyKey },
  });
  if (existing) {
    return { job: existing, deduplicated: true };
  }

  try {
    const created = await db.backgroundJob.create({
      data: {
        jobType: input.jobType,
        queueName,
        status: 'PENDING',
        idempotencyKey,
        payload: safePayload as Prisma.InputJsonValue,
        ownerUserId: input.ownerUserId ?? null,
        priority,
        maxAttempts,
        runAfter: input.runAfter ?? new Date(),
      },
    });
    return { job: created, deduplicated: false };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'P2002') {
      const winner = await db.backgroundJob.findUnique({
        where: { idempotencyKey },
      });
      if (winner) {
        return { job: winner, deduplicated: true };
      }
    }
    throw err;
  }
}

/**
 * Atomically claim up to `limit` runnable jobs using `FOR UPDATE SKIP LOCKED`.
 * Safe across multiple concurrent worker processes.
 */
export async function claimNextJobs(options: {
  workerId: string;
  queueName?: string;
  limit?: number;
  leaseMs?: number;
  now?: Date;
}): Promise<ClaimedJob[]> {
  const now = options.now ?? new Date();
  const queueName = options.queueName ?? DEFAULT_QUEUE_NAME;
  const limit = Math.min(Math.max(Math.trunc(options.limit ?? 1), 1), 50);
  const leaseMs = Math.min(Math.max(options.leaseMs ?? DEFAULT_LEASE_MS, 10_000), 30 * 60_000);
  const leaseExpiresAt = new Date(now.getTime() + leaseMs);
  const claimed: ClaimedJob[] = [];

  for (let i = 0; i < limit; i++) {
    const leaseToken = globalThis.crypto.randomUUID();
    const rows = await db.$queryRaw<
      Array<{
        id: string;
        job_type: string;
        queue_name: string;
        idempotency_key: string;
        payload: Record<string, unknown>;
        owner_user_id: string | null;
        attempts: number;
        max_attempts: number;
        lease_token: string;
        lease_expires_at: Date;
      }>
    >`
      WITH candidate AS (
        SELECT "id"
        FROM "background_jobs"
        WHERE "queue_name" = ${queueName}
          AND "status" IN ('PENDING'::"BackgroundJobStatus", 'FAILED_RETRYABLE'::"BackgroundJobStatus")
          AND "run_after" <= ${now}
        ORDER BY "priority" ASC, "run_after" ASC, "created_at" ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      UPDATE "background_jobs" j
      SET
        "status" = 'CLAIMED'::"BackgroundJobStatus",
        "locked_at" = ${now},
        "locked_by" = ${options.workerId},
        "lease_token" = ${leaseToken},
        "lease_expires_at" = ${leaseExpiresAt},
        "attempts" = j."attempts" + 1,
        "updated_at" = ${now}
      FROM candidate
      WHERE j."id" = candidate."id"
      RETURNING
        j."id",
        j."job_type",
        j."queue_name",
        j."idempotency_key",
        j."payload",
        j."owner_user_id",
        j."attempts",
        j."max_attempts",
        j."lease_token",
        j."lease_expires_at"
    `;

    if (rows.length === 0) break;
    const row = rows[0];
    claimed.push({
      id: row.id,
      jobType: row.job_type,
      queueName: row.queue_name,
      idempotencyKey: row.idempotency_key,
      payload: (row.payload ?? {}) as Record<string, unknown>,
      ownerUserId: row.owner_user_id,
      attempts: row.attempts,
      maxAttempts: row.max_attempts,
      leaseToken: row.lease_token,
      leaseExpiresAt: new Date(row.lease_expires_at),
    });
  }

  return claimed;
}

export async function markJobRunning(jobId: string, leaseToken: string): Promise<boolean> {
  const res = await db.backgroundJob.updateMany({
    where: { id: jobId, leaseToken, status: 'CLAIMED' },
    data: { status: 'RUNNING', updatedAt: new Date() },
  });
  return res.count === 1;
}

export async function completeJob(
  jobId: string,
  leaseToken: string,
  result?: Record<string, unknown>
): Promise<boolean> {
  const safeResult = result ? assertBoundedJsonPayload(result, 64 * 1024) : undefined;
  const now = new Date();
  const res = await db.backgroundJob.updateMany({
    where: {
      id: jobId,
      leaseToken,
      status: { in: ['CLAIMED', 'RUNNING'] },
    },
    data: {
      status: 'COMPLETED',
      result: (safeResult ?? {}) as Prisma.InputJsonValue,
      completedAt: now,
      lockedAt: null,
      lockedBy: null,
      leaseToken: null,
      leaseExpiresAt: null,
      lastError: null,
      lastErrorCode: null,
      updatedAt: now,
    },
  });
  return res.count === 1;
}

/**
 * Record a job execution failure using its fencing `leaseToken`.
 * Transitions to `FAILED_RETRYABLE` with bounded exponential backoff OR `DEAD_LETTER`
 * when retry attempts are exhausted (raising a deduplicated operational alert).
 */
export async function failJob(params: {
  jobId: string;
  leaseToken: string;
  attempts: number;
  maxAttempts: number;
  error: unknown;
  errorCode?: string;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
  now?: Date;
}): Promise<{ outcome: 'RETRY_SCHEDULED' | 'DEAD_LETTERED' | 'LEASE_LOST'; nextRunAt?: Date }> {
  const now = params.now ?? new Date();
  const safeError = sanitizeOperationalText(params.error, 500);
  const safeCode = params.errorCode ? sanitizeOperationalText(params.errorCode, 80) : 'JOB_ERROR';

  if (params.attempts >= params.maxAttempts) {
    const res = await db.backgroundJob.updateMany({
      where: {
        id: params.jobId,
        leaseToken: params.leaseToken,
        status: { in: ['CLAIMED', 'RUNNING'] },
      },
      data: {
        status: 'DEAD_LETTER',
        deadLetteredAt: now,
        lockedAt: null,
        lockedBy: null,
        leaseToken: null,
        leaseExpiresAt: null,
        lastError: safeError,
        lastErrorCode: safeCode,
        updatedAt: now,
      },
    });
    if (res.count !== 1) return { outcome: 'LEASE_LOST' };

    await raiseOperationalAlert({
      fingerprint: `dlq:${params.jobId}`,
      category: 'DEAD_LETTER',
      severity: 'ERROR',
      title: 'Background job moved to dead-letter queue',
      summary: `Job ${params.jobId} exhausted ${params.attempts}/${params.maxAttempts} attempts (${safeCode}).`,
      source: 'job-queue',
      suppressionWindowMs: 5 * 60 * 1000,
    });

    return { outcome: 'DEAD_LETTERED' };
  }

  const delayMs = computeBoundedBackoffMs(params.attempts, {
    baseMs: params.baseBackoffMs ?? 1_000,
    maxMs: params.maxBackoffMs ?? 5 * 60 * 1000,
  });
  const nextRunAt = new Date(now.getTime() + delayMs);

  const res = await db.backgroundJob.updateMany({
    where: {
      id: params.jobId,
      leaseToken: params.leaseToken,
      status: { in: ['CLAIMED', 'RUNNING'] },
    },
    data: {
      status: 'FAILED_RETRYABLE',
      runAfter: nextRunAt,
      lockedAt: null,
      lockedBy: null,
      leaseToken: null,
      leaseExpiresAt: null,
      lastError: safeError,
      lastErrorCode: safeCode,
      updatedAt: now,
    },
  });

  if (res.count !== 1) return { outcome: 'LEASE_LOST' };
  return { outcome: 'RETRY_SCHEDULED', nextRunAt };
}

/**
 * Recover abandoned `CLAIMED`/`RUNNING` jobs whose lease expired (e.g. worker crash/restart).
 * Jobs that still have attempt budget return to `FAILED_RETRYABLE`; exhausted ones go to `DEAD_LETTER`.
 */
export async function recoverExpiredLeases(options?: {
  now?: Date;
  limit?: number;
}): Promise<{ recovered: number; requeued: number; deadLettered: number }> {
  const now = options?.now ?? new Date();
  const limit = Math.min(Math.max(options?.limit ?? 50, 1), 200);

  const expired = await db.backgroundJob.findMany({
    where: {
      status: { in: ['CLAIMED', 'RUNNING'] },
      leaseExpiresAt: { lt: now },
    },
    take: limit,
    orderBy: { leaseExpiresAt: 'asc' },
  });

  let requeued = 0;
  let deadLettered = 0;

  for (const job of expired) {
    if (!job.leaseToken) continue;
    const outcome = await failJob({
      jobId: job.id,
      leaseToken: job.leaseToken,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      error: 'Worker lease expired before job completed (recovered automatically)',
      errorCode: 'LEASE_EXPIRED',
      baseBackoffMs: 500,
      maxBackoffMs: 30_000,
      now,
    });
    if (outcome.outcome === 'RETRY_SCHEDULED') requeued++;
    if (outcome.outcome === 'DEAD_LETTERED') deadLettered++;
  }

  return { recovered: requeued + deadLettered, requeued, deadLettered };
}

const ALLOWED_REPLAY_ROLES = new Set(['SUPER_ADMIN', 'FOUNDER', 'ADMIN', 'MODERATOR']);

/**
 * Safely replay a single `DEAD_LETTER` job (admin-only action).
 *
 * ATOMIC AUDIT GUARANTEE:
 * Job transition (`DEAD_LETTER` -> `PENDING`) and the mandatory `audit_logs` row
 * execute inside ONE database transaction. If the actor does not exist in `users`
 * (FK violation `P2003`) or audit persistence fails for any reason, the entire
 * transaction rolls back and the job remains safely in `DEAD_LETTER`.
 */
export async function replayDeadLetterJob(params: {
  jobId: string;
  actorUserId: string;
  actorRole: string;
}): Promise<{ job: BackgroundJob; auditLogId: string }> {
  if (!params.actorUserId || !params.actorUserId.trim()) {
    throw new Error('Authenticated administrator actorUserId is required for replay');
  }
  if (!ALLOWED_REPLAY_ROLES.has(params.actorRole)) {
    throw new Error(`Role '${params.actorRole}' is not authorized to replay dead-letter jobs`);
  }

  const now = new Date();
  const existing = await db.backgroundJob.findUnique({ where: { id: params.jobId } });
  if (!existing) {
    throw new Error('Job not found');
  }
  if (existing.status !== 'DEAD_LETTER') {
    throw new Error(`Only DEAD_LETTER jobs can be replayed (current status: ${existing.status})`);
  }

  return db.$transaction(async (tx) => {
    const claimed = await tx.backgroundJob.updateMany({
      where: { id: params.jobId, status: 'DEAD_LETTER' },
      data: {
        status: 'PENDING',
        attempts: 0,
        runAfter: now,
        lockedAt: null,
        lockedBy: null,
        leaseToken: null,
        leaseExpiresAt: null,
        deadLetteredAt: null,
        replayedFromJobId: existing.id,
        replayCount: { increment: 1 },
        updatedAt: now,
      },
    });
    if (claimed.count !== 1) {
      throw new Error('Job state changed concurrently; replay aborted');
    }

    const updated = await tx.backgroundJob.findUniqueOrThrow({ where: { id: params.jobId } });

    // Mandatory audit record inside the same transaction (never silently swallowed).
    const auditRecord = await tx.auditLog.create({
      data: {
        actorId: params.actorUserId,
        actorRole: params.actorRole,
        action: 'ADMIN_ACTION',
        resourceType: 'BACKGROUND_JOB_REPLAY',
        resourceId: updated.id,
        before: {
          status: existing.status,
          attempts: existing.attempts,
          replayCount: existing.replayCount,
          lastErrorCode: existing.lastErrorCode,
        },
        after: {
          status: updated.status,
          jobType: updated.jobType,
          attempts: updated.attempts,
          replayCount: updated.replayCount,
        },
      },
      select: { id: true },
    });

    return { job: updated, auditLogId: auditRecord.id };
  });
}

/**
 * Tenant-isolated job listing for authenticated customers (strictly own jobs only).
 */
export async function listJobsForOwner(ownerUserId: string, limit = 50): Promise<BackgroundJob[]> {
  return db.backgroundJob.findMany({
    where: { ownerUserId },
    orderBy: { createdAt: 'desc' },
    take: Math.min(Math.max(limit, 1), 100),
  });
}

export async function getJobQueueSummary() {
  const grouped = await db.backgroundJob.groupBy({
    by: ['status'],
    _count: { _all: true },
  });
  const counts: Partial<Record<BackgroundJobStatus, number>> = {};
  for (const row of grouped) {
    counts[row.status] = row._count._all;
  }
  const oldestPending = await db.backgroundJob.findFirst({
    where: { status: { in: ['PENDING', 'FAILED_RETRYABLE'] } },
    orderBy: { runAfter: 'asc' },
    select: { runAfter: true },
  });

  return {
    counts,
    backlogCount: (counts.PENDING ?? 0) + (counts.FAILED_RETRYABLE ?? 0),
    activeCount: (counts.CLAIMED ?? 0) + (counts.RUNNING ?? 0),
    deadLetterCount: counts.DEAD_LETTER ?? 0,
    oldestPendingAgeMs: oldestPending
      ? Math.max(0, Date.now() - oldestPending.runAfter.getTime())
      : 0,
  };
}
