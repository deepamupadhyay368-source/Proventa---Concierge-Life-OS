import { db } from '@/lib/db';
import { raiseOperationalAlert } from './alerting';
import { sanitizeOperationalText } from './sanitize';
import type {
  OperationalComponentType,
  OperationalHeartbeatStatus,
  Prisma,
} from '@prisma/client';

/**
 * PROVENTA — Worker & Scheduler Heartbeat + Missed-Run Detection
 */

export interface RecordHeartbeatInput {
  component: string;
  componentType: OperationalComponentType;
  instanceId: string;
  status?: OperationalHeartbeatStatus;
  expectedIntervalMs?: number;
  succeeded?: boolean;
  failed?: boolean;
  error?: unknown;
  metadata?: Record<string, unknown>;
}

export async function recordOperationalHeartbeat(input: RecordHeartbeatInput) {
  const now = new Date();
  const safeError = input.error ? sanitizeOperationalText(input.error, 400) : null;

  return db.operationalHeartbeat.upsert({
    where: { component: input.component },
    create: {
      component: input.component,
      componentType: input.componentType,
      instanceId: input.instanceId.slice(0, 120),
      status: input.status ?? 'HEALTHY',
      expectedIntervalMs: Math.max(5_000, input.expectedIntervalMs ?? 60_000),
      lastHeartbeatAt: now,
      lastSuccessAt: input.succeeded ? now : null,
      lastFailureAt: input.failed ? now : null,
      lastError: safeError,
      metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
    },
    update: {
      instanceId: input.instanceId.slice(0, 120),
      status: input.status ?? 'HEALTHY',
      ...(input.expectedIntervalMs
        ? { expectedIntervalMs: Math.max(5_000, input.expectedIntervalMs) }
        : {}),
      lastHeartbeatAt: now,
      ...(input.succeeded ? { lastSuccessAt: now } : {}),
      ...(input.failed ? { lastFailureAt: now } : {}),
      ...(safeError !== null ? { lastError: safeError } : {}),
      ...(input.metadata ? { metadata: input.metadata as Prisma.InputJsonValue } : {}),
    },
  });
}

export interface MissedHeartbeatFinding {
  component: string;
  componentType: OperationalComponentType;
  overdueByMs: number;
  lastHeartbeatAt: Date;
  expectedIntervalMs: number;
}

/**
 * Detects workers or schedulers whose heartbeat is older than `graceMultiplier * expectedIntervalMs`
 * (default 2x) and raises deduplicated `HEARTBEAT_MISSED` alerts.
 */
export async function detectMissedHeartbeats(options?: {
  now?: Date;
  graceMultiplier?: number;
  raiseAlerts?: boolean;
}): Promise<MissedHeartbeatFinding[]> {
  const now = options?.now ?? new Date();
  const graceMultiplier = Math.max(1.5, options?.graceMultiplier ?? 2);
  const rows = await db.operationalHeartbeat.findMany({
    where: { status: { not: 'STOPPED' } },
  });

  const missed: MissedHeartbeatFinding[] = [];
  for (const row of rows) {
    const thresholdMs = Math.ceil(row.expectedIntervalMs * graceMultiplier);
    const ageMs = now.getTime() - row.lastHeartbeatAt.getTime();
    if (ageMs > thresholdMs) {
      missed.push({
        component: row.component,
        componentType: row.componentType,
        overdueByMs: ageMs - thresholdMs,
        lastHeartbeatAt: row.lastHeartbeatAt,
        expectedIntervalMs: row.expectedIntervalMs,
      });

      if (options?.raiseAlerts !== false) {
        await raiseOperationalAlert({
          fingerprint: `heartbeat-missed:${row.component}`,
          category: 'HEARTBEAT_MISSED',
          severity: row.componentType === 'SCHEDULER' ? 'ERROR' : 'WARNING',
          title: `Missed heartbeat: ${row.component}`,
          summary: `${row.componentType} heartbeat overdue by ${Math.round((ageMs - thresholdMs) / 1000)}s (expected every ${Math.round(row.expectedIntervalMs / 1000)}s).`,
          source: row.component,
          suppressionWindowMs: 10 * 60 * 1000,
        });
      }
    }
  }

  return missed;
}
