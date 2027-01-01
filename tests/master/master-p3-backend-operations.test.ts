import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { NextRequest } from 'next/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { AuthenticationError, AuthorizationError } from '@/lib/errors';

const mockGetSession = vi.fn();
vi.mock('@/lib/auth/session', () => ({
  getSession: async () => {
    const s = mockGetSession();
    return s ? { user: s } : null;
  },
  requireAuth: async () => {
    const s = mockGetSession();
    if (!s) throw new AuthenticationError();
    return s;
  },
  requireAdmin: async () => {
    const s = mockGetSession();
    if (!s) throw new AuthenticationError();
    if (!s.roles.includes('ADMIN') && !s.roles.includes('SUPER_ADMIN')) {
      throw new AuthorizationError();
    }
    return s;
  },
  requireAnyRole: async (roles: string[]) => {
    const s = mockGetSession();
    if (!s) throw new AuthenticationError();
    if (!roles.some((r) => s.roles.includes(r))) {
      throw new AuthorizationError();
    }
    return s;
  },
}));

import { db } from '@/lib/db';
import {
  claimNextJobs,
  completeJob,
  enqueueBackgroundJob,
  failJob,
  listJobsForOwner,
  recoverExpiredLeases,
  replayDeadLetterJob,
} from '@/lib/ops/job-queue';
import { OpsWorker, type JobHandler } from '@/lib/ops/worker';
import {
  CONFIRM_RETENTION_DELETE_TOKEN,
  evaluateBackupRetention,
  finalizeBackupRun,
  recordBackupRunStart,
  recoverInterruptedBackups,
  releaseBackupSchedulerLock,
  tryAcquireBackupSchedulerLock,
  verifyAndRecordBackupRun,
} from '@/lib/ops/backup-automation';
import {
  processPendingAlertDeliveries,
  raiseOperationalAlert,
  type AlertChannelAdapter,
} from '@/lib/ops/alerting';
import { detectMissedHeartbeats, recordOperationalHeartbeat } from '@/lib/ops/heartbeats';
import { computeBoundedBackoffMs, sanitizeOperationalText } from '@/lib/ops/sanitize';
import { GET as healthGet } from '@/app/api/health/route';
import { GET as healthLiveGet } from '@/app/api/health/live/route';
import { GET as healthReadyGet } from '@/app/api/health/ready/route';
import { GET as adminOpsGet, POST as adminOpsPost } from '@/app/api/admin/ops/route';

const RUN_PREFIX = `m3_${Date.now().toString(36)}`;
let tmpDir = '';
let adminUserId = '';

beforeAll(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proventa-m3-'));
  const admin = await db.user.create({
    data: {
      email: `ops_admin_${RUN_PREFIX}@proventa.in`,
      name: 'Master 3.1 Ops Admin',
      status: 'ACTIVE',
      userRoles: { create: [{ role: 'SUPER_ADMIN' }] },
    },
  });
  adminUserId = admin.id;
});

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { resourceType: 'BACKGROUND_JOB_REPLAY' } });
  await db.alertDelivery.deleteMany({});
  await db.operationalAlert.deleteMany({});
  await db.backupRun.deleteMany({});
  await db.operationalHeartbeat.deleteMany({});
  await db.backgroundJob.deleteMany({});
  if (adminUserId) {
    await db.userRoleAssignment.deleteMany({ where: { userId: adminUserId } });
    await db.user.deleteMany({ where: { id: adminUserId } });
  }
  if (tmpDir && fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

describe('Master Prompt 3 — Durable Backend Operations (Live PostgreSQL 18)', { timeout: 30000 }, () => {
  it('1 & 3. durably enqueues jobs and prevents duplicates via idempotencyKey', async () => {
    const first = await enqueueBackgroundJob({
      jobType: 'ops.test_echo',
      idempotencyKey: `${RUN_PREFIX}:echo:1`,
      payload: { msg: 'hello' },
      queueName: 'q_basic',
      ownerUserId: 'user_a',
    });
    const dup = await enqueueBackgroundJob({
      jobType: 'ops.test_echo',
      idempotencyKey: `${RUN_PREFIX}:echo:1`,
      payload: { msg: 'duplicate' },
      queueName: 'q_basic',
      ownerUserId: 'user_a',
    });

    expect(first.deduplicated).toBe(false);
    expect(dup.deduplicated).toBe(true);
    expect(dup.job.id).toBe(first.job.id);

    await expect(
      enqueueBackgroundJob({
        jobType: 'ops.oversize',
        idempotencyKey: `${RUN_PREFIX}:big`,
        payload: { data: 'x'.repeat(70 * 1024) },
      })
    ).rejects.toThrow(/maximum allowed size/i);
  });

  it('2 & 5. executes jobs via OpsWorker and recovers pending jobs across worker restart', async () => {
    const executed: string[] = [];
    await enqueueBackgroundJob({
      jobType: 'ops.restart_job',
      idempotencyKey: `${RUN_PREFIX}:restart:1`,
      payload: { step: 1 },
      queueName: 'q_restart',
    });

    // Simulate process restart: fresh OpsWorker instance picks up persisted pending job
    const handlers = new Map<string, JobHandler>([
      [
        'ops.restart_job',
        async (job) => {
          executed.push(job.id);
          return { ok: true };
        },
      ],
    ]);
    const worker = new OpsWorker({ workerId: 'w-restart', queueName: 'q_restart', handlers });
    const tick = await worker.runOnce();

    expect(tick.claimed).toBe(1);
    expect(tick.completed).toBe(1);
    expect(executed).toHaveLength(1);
  });

  it('4. prevents duplicate claiming under concurrent workers (FOR UPDATE SKIP LOCKED)', async () => {
    for (let i = 0; i < 4; i++) {
      await enqueueBackgroundJob({
        jobType: 'ops.conc',
        idempotencyKey: `${RUN_PREFIX}:conc:${i}`,
        payload: { i },
        queueName: 'q_conc',
      });
    }

    const [a, b, c] = await Promise.all([
      claimNextJobs({ workerId: 'w1', queueName: 'q_conc', limit: 4 }),
      claimNextJobs({ workerId: 'w2', queueName: 'q_conc', limit: 4 }),
      claimNextJobs({ workerId: 'w3', queueName: 'q_conc', limit: 4 }),
    ]);

    const allIds = [...a, ...b, ...c].map((j) => j.id);
    expect(allIds.length).toBe(4);
    expect(new Set(allIds).size).toBe(4);
  });

  it('6. recovers expired leases and rejects stale leaseToken updates', async () => {
    const { job } = await enqueueBackgroundJob({
      jobType: 'ops.lease_test',
      idempotencyKey: `${RUN_PREFIX}:lease:1`,
      payload: { x: 1 },
      queueName: 'q_lease',
      maxAttempts: 3,
    });

    const [claimed] = await claimNextJobs({
      workerId: 'w-stale',
      queueName: 'q_lease',
      limit: 1,
      leaseMs: 10_000,
    });
    expect(claimed.id).toBe(job.id);

    // Expire lease artificially in DB
    await db.backgroundJob.update({
      where: { id: job.id },
      data: { leaseExpiresAt: new Date(Date.now() - 5_000) },
    });

    const rec = await recoverExpiredLeases({ now: new Date() });
    expect(rec.requeued).toBeGreaterThanOrEqual(1);

    // Stale worker MUST NOT overwrite recovered job
    const staleComplete = await completeJob(job.id, claimed.leaseToken, { forged: true });
    expect(staleComplete).toBe(false);
  });

  it('7, 8 & 9. enforces bounded exponential backoff, dead-letter transition, and safe admin replay', async () => {
    expect(computeBoundedBackoffMs(1, { baseMs: 1000, maxMs: 5000, jitterRatio: 0 })).toBe(1000);
    expect(computeBoundedBackoffMs(10, { baseMs: 1000, maxMs: 5000, jitterRatio: 0 })).toBe(5000);

    const { job } = await enqueueBackgroundJob({
      jobType: 'ops.flaky',
      idempotencyKey: `${RUN_PREFIX}:flaky:1`,
      payload: { fail: true },
      queueName: 'q_dlq',
      maxAttempts: 2,
    });

    const [first] = await claimNextJobs({ workerId: 'w-dlq', queueName: 'q_dlq', limit: 1 });
    const f1 = await failJob({
      jobId: first.id,
      leaseToken: first.leaseToken,
      attempts: first.attempts,
      maxAttempts: first.maxAttempts,
      error: 'transient timeout',
      baseBackoffMs: 50,
    });
    expect(f1.outcome).toBe('RETRY_SCHEDULED');

    // Make eligible again & exhaust maxAttempts
    await db.backgroundJob.update({ where: { id: job.id }, data: { runAfter: new Date(Date.now() - 1000) } });
    const [second] = await claimNextJobs({ workerId: 'w-dlq', queueName: 'q_dlq', limit: 1 });
    const f2 = await failJob({
      jobId: second.id,
      leaseToken: second.leaseToken,
      attempts: second.attempts,
      maxAttempts: second.maxAttempts,
      error: 'permanent error with bearer sk_live_secret123456',
    });
    expect(f2.outcome).toBe('DEAD_LETTERED');

    const dlqRow = await db.backgroundJob.findUniqueOrThrow({ where: { id: job.id } });
    expect(dlqRow.status).toBe('DEAD_LETTER');
    expect(dlqRow.lastError).not.toContain('sk_live_secret123456');

    // Negative test 1: non-admin role rejected
    await expect(
      replayDeadLetterJob({ jobId: job.id, actorUserId: adminUserId, actorRole: 'CUSTOMER' })
    ).rejects.toThrow(/not authorized/);

    // Negative test 2: missing users row triggers FK failure -> transaction MUST roll back!
    await expect(
      replayDeadLetterJob({
        jobId: job.id,
        actorUserId: 'non_existent_admin_id',
        actorRole: 'SUPER_ADMIN',
      })
    ).rejects.toThrow();

    const stillDlq = await db.backgroundJob.findUniqueOrThrow({ where: { id: job.id } });
    expect(stillDlq.status).toBe('DEAD_LETTER');
    expect(stillDlq.replayCount).toBe(0);

    // Positive + concurrent replay test with REAL seeded admin user
    const [r1, r2] = await Promise.allSettled([
      replayDeadLetterJob({ jobId: job.id, actorUserId: adminUserId, actorRole: 'SUPER_ADMIN' }),
      replayDeadLetterJob({ jobId: job.id, actorUserId: adminUserId, actorRole: 'SUPER_ADMIN' }),
    ]);
    const fulfilled = [r1, r2].filter((r) => r.status === 'fulfilled') as PromiseFulfilledResult<
      Awaited<ReturnType<typeof replayDeadLetterJob>>
    >[];
    const rejected = [r1, r2].filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const { job: replayed, auditLogId } = fulfilled[0].value;
    expect(replayed.status).toBe('PENDING');
    expect(replayed.attempts).toBe(0);
    expect(replayed.replayCount).toBe(1);

    // Verify durable audit record persisted in PostgreSQL
    const auditRow = await db.auditLog.findUnique({ where: { id: auditLogId } });
    expect(auditRow).not.toBeNull();
    expect(auditRow?.actorId).toBe(adminUserId);
    expect(auditRow?.resourceType).toBe('BACKGROUND_JOB_REPLAY');
    expect(auditRow?.resourceId).toBe(job.id);

    await expect(
      replayDeadLetterJob({ jobId: job.id, actorUserId: adminUserId, actorRole: 'SUPER_ADMIN' })
    ).rejects.toThrow(/Only DEAD_LETTER/);
  });

  it('10. shuts down OpsWorker gracefully and records STOPPED heartbeat', async () => {
    const worker = new OpsWorker({ workerId: 'w-grace', queueName: 'q_grace' });
    await worker.stop(2000);
    const hb = await db.operationalHeartbeat.findUnique({ where: { component: 'worker:q_grace' } });
    expect(hb?.status).toBe('STOPPED');
  });

  it('11. prevents overlapping backup schedulers via pg_try_advisory_lock', async () => {
    const otherClient = new PrismaClient();
    try {
      const firstLock = await tryAcquireBackupSchedulerLock();
      expect(firstLock).toBe(true);

      const secondRows = await otherClient.$queryRaw<Array<{ acquired: boolean }>>`
        SELECT pg_try_advisory_lock(9401827361) AS "acquired"
      `;
      expect(Boolean(secondRows[0]?.acquired)).toBe(false);
    } finally {
      await releaseBackupSchedulerLock();
      await otherClient.$disconnect();
    }
  });

  it('12, 13 & 14. handles interrupted backups, checksum failures, honest encrypted status, and fail-safe retention', async () => {
    // 12. Interrupted backup recovery
    const stale = await recordBackupRunStart({ runKey: `${RUN_PREFIX}:bk:stale`, lockHeldBy: 'sched-1' });
    await db.backupRun.update({
      where: { id: stale.id },
      data: { startedAt: new Date(Date.now() - 4 * 60 * 60 * 1000) },
    });
    expect(await recoverInterruptedBackups()).toBeGreaterThanOrEqual(1);
    expect((await db.backupRun.findUniqueOrThrow({ where: { id: stale.id } })).status).toBe('INTERRUPTED');

    // 13a. Tampered dump -> VERIFICATION_FAILED
    const badDump = path.join(tmpDir, 'bad.dump');
    fs.writeFileSync(badDump, 'corrupted-bytes');
    fs.writeFileSync(`${badDump}.sha256`, `${'a'.repeat(64)}  bad.dump\n`);
    const verifyRun = await recordBackupRunStart({ runKey: `${RUN_PREFIX}:bk:bad`, lockHeldBy: 'sched-1' });
    const badRes = await verifyAndRecordBackupRun({ runId: verifyRun.id, archivePath: badDump });
    expect(badRes.verification.verified).toBe(false);
    expect(badRes.run.status).toBe('VERIFICATION_FAILED');

    // 13b. Encrypted .age archive -> honest ENCRYPTED_CHECKSUM_ONLY (NEVER VERIFIED!)
    const agePath = path.join(tmpDir, 'enc.dump.age');
    const ageBytes = Buffer.from('fake-age-ciphertext');
    fs.writeFileSync(agePath, ageBytes);
    const ageSha = crypto.createHash('sha256').update(ageBytes).digest('hex');
    fs.writeFileSync(`${agePath}.sha256`, `${ageSha}  enc.dump.age\n`);
    const ageRun = await recordBackupRunStart({ runKey: `${RUN_PREFIX}:bk:age`, lockHeldBy: 'sched-1', encrypted: true });
    const ageRes = await verifyAndRecordBackupRun({ runId: ageRun.id, archivePath: agePath });
    expect(ageRes.verification.verificationStatus).toBe('ENCRYPTED_CHECKSUM_ONLY');
    expect(ageRes.run.status).not.toBe('VERIFIED');

    // 14. Retention safety: create 4 completed expired runs; protect 3 latest, require explicit confirm
    for (let i = 0; i < 4; i++) {
      const r = await recordBackupRunStart({ runKey: `${RUN_PREFIX}:bk:ret:${i}`, lockHeldBy: 'sched-1' });
      await finalizeBackupRun({ runId: r.id, status: 'COMPLETED' });
      await db.backupRun.update({
        where: { id: r.id },
        data: {
          startedAt: new Date(Date.now() - (40 + i) * 86_400_000),
          expiresAt: new Date(Date.now() - 86_400_000),
        },
      });
    }

    const dry = await evaluateBackupRetention({ dryRun: true, minKeepCount: 0 });
    expect(dry.dryRun).toBe(true);
    expect(dry.minKeepCount).toBe(3); // Floor cannot be bypassed below 3
    expect(dry.protectedRunIds.length).toBe(3);
    expect(dry.markedDeletedCount).toBe(0);

    await expect(
      evaluateBackupRetention({ dryRun: false, explicitConfirm: 'WRONG' })
    ).rejects.toThrow(/CONFIRM_RETENTION_DELETE/);
    const retAlert = await db.operationalAlert.findUnique({
      where: { fingerprint: 'backup-retention-unconfirmed' },
    });
    expect(retAlert).not.toBeNull();

    const applied = await evaluateBackupRetention({
      dryRun: false,
      explicitConfirm: CONFIRM_RETENTION_DELETE_TOKEN,
      minKeepCount: 3,
    });
    expect(applied.markedDeletedCount).toBeGreaterThanOrEqual(1);
    expect(applied.protectedRunIds.length).toBe(3);
  });

  it('15, 16 & 17. deduplicates/sanitizes alerts, retries delivery, and detects missed heartbeats', async () => {
    const cleaned = sanitizeOperationalText(
      'Fail postgres://user:pass@host/db user@example.com +919876543210 sk_live_1234567890'
    );
    expect(cleaned).not.toContain('pass@host');
    expect(cleaned).not.toContain('user@example.com');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('sk_live_1234567890');

    const a1 = await raiseOperationalAlert({
      fingerprint: `${RUN_PREFIX}:fp:1`,
      category: 'SYSTEM',
      severity: 'WARNING',
      title: 'Test alert',
      summary: 'Contact admin@proventa.in for details',
      source: 'unit-test',
      channels: ['LOG', 'SLACK'],
      suppressionWindowMs: 60_000,
    });
    const a2 = await raiseOperationalAlert({
      fingerprint: `${RUN_PREFIX}:fp:1`,
      category: 'SYSTEM',
      severity: 'WARNING',
      title: 'Test alert',
      summary: 'Second occurrence',
      source: 'unit-test',
    });
    expect(a1.deduplicated).toBe(false);
    expect(a2.deduplicated).toBe(true);
    expect(a2.suppressed).toBe(true);
    expect(a2.alert.occurrenceCount).toBe(2);
    expect(a1.alert.summary).not.toContain('admin@proventa.in');

    // Retryable adapter: fail once -> RETRYING -> succeed on second pass!
    let calls = 0;
    const flakyAdapter: AlertChannelAdapter = {
      channel: 'SLACK',
      isConfigured: () => true,
      async send() {
        calls++;
        if (calls === 1) throw new Error('temporary 503');
        return { status: 'DELIVERED', providerRef: 'mock-slack-1' };
      },
    };
    const p1 = await processPendingAlertDeliveries({ adapters: { SLACK: flakyAdapter } });
    expect(p1.delivered).toBeGreaterThanOrEqual(1); // LOG
    expect(p1.retrying).toBe(1); // SLACK

    const p2 = await processPendingAlertDeliveries({
      now: new Date(Date.now() + 120_000),
      adapters: { SLACK: flakyAdapter },
    });
    expect(p2.delivered).toBe(1);

    // Unconfigured adapter must stay honest SKIPPED_UNCONFIGURED
    await raiseOperationalAlert({
      fingerprint: `${RUN_PREFIX}:fp:unconf`,
      category: 'SYSTEM',
      severity: 'INFO',
      title: 'Email check',
      summary: 'Testing unconfigured channel',
      source: 'unit-test',
      channels: ['PAGERDUTY'],
    });
    const p3 = await processPendingAlertDeliveries({});
    expect(p3.skipped).toBeGreaterThanOrEqual(1);

    // Missed heartbeat detection
    await recordOperationalHeartbeat({
      component: 'scheduler:missed_test',
      componentType: 'SCHEDULER',
      instanceId: 's1',
      expectedIntervalMs: 10_000,
    });
    await db.operationalHeartbeat.update({
      where: { component: 'scheduler:missed_test' },
      data: { lastHeartbeatAt: new Date(Date.now() - 120_000) },
    });
    const missed = await detectMissedHeartbeats({ raiseAlerts: true });
    expect(missed.some((m) => m.component === 'scheduler:missed_test')).toBe(true);
  });

  it('18 & 19. exposes accurate health/liveness/readiness and enforces admin auth & tenant isolation', async () => {
    const live = await healthLiveGet();
    expect(live.status).toBe(200);
    expect((await live.json()).status).toBe('ALIVE');

    const ready = await healthReadyGet();
    expect(ready.status).toBe(200);
    expect((await ready.json()).status).toBe('READY');

    const health = await healthGet();
    expect(health.status).toBe(200);
    const body = await health.json();
    expect(body.liveness.status).toBe('ALIVE');
    expect(body.readiness.status).toBe('READY');
    expect(body.checks.queue.status).toBe('AVAILABLE');
    expect(JSON.stringify(body)).not.toContain('DATABASE_URL');

    // Tenant isolation on jobs
    await enqueueBackgroundJob({
      jobType: 'ops.owner_only',
      idempotencyKey: `${RUN_PREFIX}:owner:b`,
      payload: { secret: 'b' },
      ownerUserId: 'user_b',
    });
    const userAJobs = await listJobsForOwner('user_a');
    expect(userAJobs.every((j) => j.ownerUserId === 'user_a')).toBe(true);

    // Unauthenticated & non-admin rejected on /api/admin/ops
    mockGetSession.mockReturnValue(null);
    expect((await adminOpsGet()).status).toBe(401);
    expect(
      (
        await adminOpsPost(
          new NextRequest('http://localhost/api/admin/ops', {
            method: 'POST',
            body: JSON.stringify({ action: 'RUN_LEASE_RECOVERY' }),
          })
        )
      ).status
    ).toBe(401);

    mockGetSession.mockReturnValue({ id: 'cust_1', email: 'c@x.in', roles: ['CUSTOMER'] });
    expect((await adminOpsGet()).status).toBe(403);

    mockGetSession.mockReturnValue({ id: 'admin_1', email: 'a@x.in', roles: ['SUPER_ADMIN'] });
    expect((await adminOpsGet()).status).toBe(200);
    const dryRunRes = await adminOpsPost(
      new NextRequest('http://localhost/api/admin/ops', {
        method: 'POST',
        body: JSON.stringify({ action: 'RUN_RETENTION_DRY_RUN' }),
      })
    );
    expect(dryRunRes.status).toBe(200);
  });
});
