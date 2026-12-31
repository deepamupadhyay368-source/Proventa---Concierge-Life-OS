import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ALL_13_SPECIALISTS } from '@/lib/agents/specialists/all-specialists';
import { ModularToolRegistry } from '@/lib/agents/registry/real-tools';
import { pingRedis } from '@/lib/redis';
import { getMalwareScannerReadiness } from '@/lib/security/malware-scanner-adapter';
import { getStorageConfig } from '@/lib/storage/r2';
import { getAlertSummary } from '@/lib/ops/alerting';
import { getBackupFreshnessSummary } from '@/lib/ops/backup-automation';
import { getJobQueueSummary } from '@/lib/ops/job-queue';

function classifyHeartbeat(
  row: { status: string; lastHeartbeatAt: Date; expectedIntervalMs: number } | undefined
): 'ACTIVE' | 'STALE' | 'STOPPED' | 'NOT_REPORTED' {
  if (!row) return 'NOT_REPORTED';
  if (row.status === 'STOPPED' || row.status === 'STOPPING') return 'STOPPED';
  const ageMs = Date.now() - row.lastHeartbeatAt.getTime();
  return ageMs <= row.expectedIntervalMs * 2 ? 'ACTIVE' : 'STALE';
}

export async function GET() {
  const startTime = Date.now();

  // 1. Check PostgreSQL Database connection
  let dbHealthy = false;
  let dbLatencyMs = 0;
  let dbError: string | null = null;
  try {
    const dbStart = Date.now();
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Database probe timeout (3000ms)')), 3000)
    );
    await Promise.race([db.$queryRaw`SELECT 1`, timeoutPromise]);
    dbLatencyMs = Date.now() - dbStart;
    dbHealthy = true;
  } catch {
    dbError = 'DATABASE_CONNECTION_ERROR';
  }

  // 2. Check Redis connection where configured
  const redisResult = await pingRedis();
  const redisConfigured = Boolean(process.env.REDIS_URL);

  // 3. Check AI Agent Platform Registration
  ModularToolRegistry.init();
  const toolsCount = ModularToolRegistry.getAllTools().length;
  const agentsCount = Object.keys(ALL_13_SPECIALISTS).length;

  // 4. Non-secret integration readiness flags (Master Phase 3G)
  const avReadiness = getMalwareScannerReadiness();
  const storageConfig = getStorageConfig();
  const emailConfigured = Boolean(
    (process.env.SMTP_USER && process.env.SMTP_PASS) || process.env.RESEND_API_KEY
  );
  const razorpayConfigured = Boolean(
    process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET &&
      !process.env.RAZORPAY_KEY_ID.includes('rzp_test_proventa_dev')
  );

  // 5. Durable backend operations telemetry (honest reporting; never fake OPERATIONAL)
  let opsStatus: {
    worker: { status: 'ACTIVE' | 'STALE' | 'STOPPED' | 'NOT_REPORTED' | 'UNAVAILABLE' };
    scheduler: { status: 'ACTIVE' | 'STALE' | 'STOPPED' | 'NOT_REPORTED' | 'UNAVAILABLE' };
    queue: { status: string; backlogCount: number | null; activeCount: number | null; oldestPendingAgeMs: number | null };
    deadLetter: { status: string; count: number | null };
    backups: { status: string; isFresh: boolean; ageMs: number | null; verificationStatus: string | null };
    alerts: { status: string; openAlerts: Record<string, number>; deliveries: Record<string, number> };
  } = {
    worker: { status: 'UNAVAILABLE' },
    scheduler: { status: 'UNAVAILABLE' },
    queue: { status: 'UNAVAILABLE', backlogCount: null, activeCount: null, oldestPendingAgeMs: null },
    deadLetter: { status: 'UNAVAILABLE', count: null },
    backups: { status: 'UNAVAILABLE', isFresh: false, ageMs: null, verificationStatus: null },
    alerts: { status: 'UNAVAILABLE', openAlerts: {}, deliveries: {} },
  };

  if (dbHealthy) {
    try {
      const [heartbeats, queueSummary, backupSummary, alertSummary] = await Promise.all([
        db.operationalHeartbeat.findMany({
          select: {
            component: true,
            componentType: true,
            status: true,
            lastHeartbeatAt: true,
            expectedIntervalMs: true,
          },
        }),
        getJobQueueSummary(),
        getBackupFreshnessSummary(),
        getAlertSummary(),
      ]);

      const workerHb = heartbeats.find((h) => h.componentType === 'WORKER');
      const schedulerHb = heartbeats.find((h) => h.componentType === 'SCHEDULER');

      opsStatus = {
        worker: { status: classifyHeartbeat(workerHb) },
        scheduler: { status: classifyHeartbeat(schedulerHb) },
        queue: {
          status: 'AVAILABLE',
          backlogCount: queueSummary.backlogCount,
          activeCount: queueSummary.activeCount,
          oldestPendingAgeMs: queueSummary.oldestPendingAgeMs,
        },
        deadLetter: {
          status: queueSummary.deadLetterCount > 0 ? 'ATTENTION_REQUIRED' : 'CLEAR',
          count: queueSummary.deadLetterCount,
        },
        backups: {
          status: backupSummary.status,
          isFresh: backupSummary.isFresh,
          ageMs: backupSummary.ageMs,
          verificationStatus: backupSummary.latestRun?.verificationStatus ?? null,
        },
        alerts: {
          status: Object.keys(alertSummary.openAlerts).length > 0 ? 'OPEN_ALERTS' : 'CLEAR',
          openAlerts: alertSummary.openAlerts as Record<string, number>,
          deliveries: alertSummary.deliveries as Record<string, number>,
        },
      };
    } catch {
      // Schema not yet migrated on this DB target or transient ops query failure; stay honestly UNAVAILABLE.
    }
  }

  const isHealthy = dbHealthy && toolsCount >= 14 && agentsCount >= 13;

  return NextResponse.json(
    {
      status: isHealthy ? 'HEALTHY' : 'DEGRADED',
      liveness: { status: 'ALIVE' },
      readiness: {
        status: isHealthy ? 'READY' : 'NOT_READY',
        databaseReady: dbHealthy,
        agentPlatformReady: toolsCount >= 14 && agentsCount >= 13,
      },
      environment: process.env.NODE_ENV || 'production',
      timestamp: new Date().toISOString(),
      latencyMs: Date.now() - startTime,
      checks: {
        database: {
          status: dbHealthy ? 'CONNECTED' : 'UNREACHABLE',
          latencyMs: dbLatencyMs,
          error: dbError ? 'DATABASE_CONNECTION_ERROR' : null,
          configured: Boolean(process.env.DATABASE_URL),
        },
        redis: {
          status: !redisConfigured
            ? 'NOT_CONFIGURED'
            : redisResult.healthy
              ? 'CONNECTED'
              : 'UNREACHABLE',
          latencyMs: redisResult.latencyMs,
          error: redisResult.error ? 'REDIS_CONNECTION_ERROR' : null,
        },
        worker: opsStatus.worker,
        scheduler: opsStatus.scheduler,
        queue: opsStatus.queue,
        deadLetter: opsStatus.deadLetter,
        backups: opsStatus.backups,
        alerts: opsStatus.alerts,
        objectStorageR2: {
          provider: storageConfig.provider,
          status: storageConfig.isConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED',
        },
        malwareScanner: {
          status: avReadiness.scannerOperational ? 'OPERATIONAL' : 'FAIL_CLOSED_DISABLED',
          provider: avReadiness.provider,
        },
        email: {
          status: emailConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED',
        },
        payments: {
          status: razorpayConfigured ? 'CONFIGURED' : 'TEST_MODE_ONLY',
        },
        agentPlatform: {
          status: agentsCount >= 13 ? 'ACTIVE' : 'INCOMPLETE',
          registeredSpecialists: agentsCount,
          authoritativeTools: toolsCount,
        },
        cohort: {
          activeCity: 'Ahmedabad',
          cohortId: 'Cohort 1',
          zeroFabricationPolicy: 'STRICT_ENFORCED',
        },
      },
    },
    { status: isHealthy ? 200 : 503 }
  );
}
