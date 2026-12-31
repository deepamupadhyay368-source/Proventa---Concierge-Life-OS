import { logger } from '@/lib/logger';
import { processPendingAlertDeliveries, raiseOperationalAlert } from './alerting';
import { evaluateBackupRetention, recoverInterruptedBackups } from './backup-automation';
import { detectMissedHeartbeats, recordOperationalHeartbeat } from './heartbeats';
import {
  claimNextJobs,
  completeJob,
  DEFAULT_QUEUE_NAME,
  failJob,
  markJobRunning,
  recoverExpiredLeases,
  type ClaimedJob,
} from './job-queue';
import { sanitizeOperationalText } from './sanitize';

/**
 * PROVENTA — Durable Background Worker Runtime
 *
 * - Processes PostgreSQL-backed jobs (`background_jobs`) with explicit concurrency cap.
 * - Emits periodic heartbeats into `operational_heartbeats`.
 * - Runs lease recovery, missed-heartbeat detection, and alert-delivery retries.
 * - Gracefully drains active jobs on `stop()` / `SIGTERM` / `SIGINT` without dropping pending rows.
 */

export type JobHandler = (job: ClaimedJob) => Promise<Record<string, unknown> | void>;

export function createDefaultHandlers(): Map<string, JobHandler> {
  return new Map<string, JobHandler>([
    [
      'ops.heartbeat_check',
      async () => {
        const missed = await detectMissedHeartbeats({ raiseAlerts: true });
        return { missedCount: missed.length };
      },
    ],
    [
      'ops.alert_dispatch',
      async () => {
        return processPendingAlertDeliveries({ limit: 25 });
      },
    ],
    [
      'ops.backup_recovery_sweep',
      async () => {
        const recovered = await recoverInterruptedBackups();
        return { interruptedRecovered: recovered };
      },
    ],
    [
      'ops.retention_dry_run',
      async () => {
        const evalRes = await evaluateBackupRetention({ dryRun: true });
        return {
          dryRun: evalRes.dryRun,
          totalActiveRuns: evalRes.totalActiveRuns,
          eligibleCount: evalRes.eligibleForDeletionIds.length,
        };
      },
    ],
  ]);
}

export interface OpsWorkerOptions {
  workerId?: string;
  queueName?: string;
  concurrency?: number;
  pollIntervalMs?: number;
  heartbeatIntervalMs?: number;
  leaseMs?: number;
  handlers?: Map<string, JobHandler>;
}

export class OpsWorker {
  readonly workerId: string;
  readonly queueName: string;
  readonly concurrency: number;
  readonly pollIntervalMs: number;
  readonly heartbeatIntervalMs: number;
  readonly leaseMs: number;
  private readonly handlers: Map<string, JobHandler>;
  private running = false;
  private stopping = false;
  private readonly inFlight = new Set<Promise<void>>();
  private lastMaintenanceMs = 0;

  constructor(options: OpsWorkerOptions = {}) {
    this.workerId = options.workerId ?? `worker-${process.pid}-${globalThis.crypto.randomUUID().slice(0, 8)}`;
    this.queueName = options.queueName ?? DEFAULT_QUEUE_NAME;
    this.concurrency = Math.min(Math.max(Math.trunc(options.concurrency ?? 2), 1), 16);
    this.pollIntervalMs = Math.max(200, options.pollIntervalMs ?? 2_000);
    this.heartbeatIntervalMs = Math.max(5_000, options.heartbeatIntervalMs ?? 30_000);
    this.leaseMs = Math.max(10_000, options.leaseMs ?? 2 * 60 * 1000);
    this.handlers = options.handlers ?? createDefaultHandlers();
  }

  /**
   * Execute one bounded claim/process/maintenance tick. Ideal for tests and cron invocations.
   */
  async runOnce(): Promise<{ claimed: number; completed: number; failed: number }> {
    const nowMs = Date.now();
    let completed = 0;
    let failed = 0;

    if (nowMs - this.lastMaintenanceMs >= this.heartbeatIntervalMs) {
      this.lastMaintenanceMs = nowMs;
      await recoverExpiredLeases();
      await processPendingAlertDeliveries({ limit: 20 });
      await recordOperationalHeartbeat({
        component: `worker:${this.queueName}`,
        componentType: 'WORKER',
        instanceId: this.workerId,
        status: this.stopping ? 'STOPPING' : 'HEALTHY',
        expectedIntervalMs: this.heartbeatIntervalMs,
      });
    }

    const availableSlots = Math.max(0, this.concurrency - this.inFlight.size);
    if (availableSlots === 0 || this.stopping) {
      return { claimed: 0, completed: 0, failed: 0 };
    }

    const jobs = await claimNextJobs({
      workerId: this.workerId,
      queueName: this.queueName,
      limit: availableSlots,
      leaseMs: this.leaseMs,
    });

    await Promise.all(
      jobs.map(async (job) => {
        const task = this.executeJob(job).then((ok) => {
          if (ok) completed++;
          else failed++;
        });
        this.inFlight.add(task);
        try {
          await task;
        } finally {
          this.inFlight.delete(task);
        }
      })
    );

    return { claimed: jobs.length, completed, failed };
  }

  private async executeJob(job: ClaimedJob): Promise<boolean> {
    const handler = this.handlers.get(job.jobType);
    if (!handler) {
      await failJob({
        jobId: job.id,
        leaseToken: job.leaseToken,
        attempts: job.maxAttempts, // unknown job type is non-retryable -> dead-letter immediately
        maxAttempts: job.maxAttempts,
        error: `No registered handler for jobType '${job.jobType}'`,
        errorCode: 'UNKNOWN_JOB_TYPE',
      });
      return false;
    }

    const started = await markJobRunning(job.id, job.leaseToken);
    if (!started) {
      return false; // lease lost before start
    }

    try {
      const result = await handler(job);
      await completeJob(job.id, job.leaseToken, (result ?? {}) as Record<string, unknown>);
      logger.info(
        { workerId: this.workerId, jobId: job.id, jobType: job.jobType, attempts: job.attempts },
        '[OpsWorker] Job completed'
      );
      return true;
    } catch (err) {
      const safeErr = sanitizeOperationalText(err, 400);
      const outcome = await failJob({
        jobId: job.id,
        leaseToken: job.leaseToken,
        attempts: job.attempts,
        maxAttempts: job.maxAttempts,
        error: safeErr,
      });
      logger.warn(
        { workerId: this.workerId, jobId: job.id, jobType: job.jobType, outcome: outcome.outcome },
        '[OpsWorker] Job failed'
      );
      if (outcome.outcome === 'DEAD_LETTERED') {
        await raiseOperationalAlert({
          fingerprint: `worker-job-dlq:${job.jobType}`,
          category: 'WORKER_FAILURE',
          severity: 'ERROR',
          title: `Worker failure on ${job.jobType}`,
          summary: `Job ${job.id} transitioned to DEAD_LETTER after ${job.attempts} attempts.`,
          source: this.workerId,
          suppressionWindowMs: 5 * 60 * 1000,
        });
      }
      return false;
    }
  }

  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;
    this.stopping = false;
    logger.info({ workerId: this.workerId, queueName: this.queueName }, '[OpsWorker] Starting');

    while (!this.stopping) {
      try {
        await this.runOnce();
      } catch (err) {
        logger.error(
          { workerId: this.workerId, error: sanitizeOperationalText(err) },
          '[OpsWorker] Poll iteration failed'
        );
      }
      if (!this.stopping) {
        await new Promise((res) => setTimeout(res, this.pollIntervalMs));
      }
    }

    await this.drain();
    this.running = false;
  }

  async stop(drainTimeoutMs = 15_000): Promise<void> {
    this.stopping = true;
    await recordOperationalHeartbeat({
      component: `worker:${this.queueName}`,
      componentType: 'WORKER',
      instanceId: this.workerId,
      status: 'STOPPING',
      expectedIntervalMs: this.heartbeatIntervalMs,
    }).catch(() => undefined);
    await this.drain(drainTimeoutMs);
    await recordOperationalHeartbeat({
      component: `worker:${this.queueName}`,
      componentType: 'WORKER',
      instanceId: this.workerId,
      status: 'STOPPED',
      expectedIntervalMs: this.heartbeatIntervalMs,
    }).catch(() => undefined);
  }

  private async drain(timeoutMs = 15_000): Promise<void> {
    if (this.inFlight.size === 0) return;
    await Promise.race([
      Promise.allSettled(Array.from(this.inFlight)),
      new Promise((res) => setTimeout(res, timeoutMs)),
    ]);
  }
}
