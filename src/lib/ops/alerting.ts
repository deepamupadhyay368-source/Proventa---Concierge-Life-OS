import { db } from '@/lib/db';
import { logger } from '@/lib/logger';
import { computeBoundedBackoffMs, sanitizeOperationalText } from './sanitize';
import type {
  AlertDeliveryChannel,
  AlertDeliveryStatus,
  OperationalAlertCategory,
  OperationalAlertSeverity,
  Prisma,
} from '@prisma/client';

/**
 * PROVENTA — Provider-Neutral Operational Alerting & Delivery Engine
 *
 * - Persistent alerts stored in `operational_alerts` with deterministic
 *   `fingerprint` deduplication and time-window suppression.
 * - Retryable notification delivery tracked in `alert_deliveries`.
 * - External adapters (SLACK, EMAIL, PAGERDUTY, WEBHOOK) are intentionally
 *   unactivated and return honest `SKIPPED_UNCONFIGURED` status — never fake `DELIVERED`.
 */

export interface AlertDispatchResult {
  status: AlertDeliveryStatus;
  providerRef?: string;
  error?: string;
}

export interface AlertChannelAdapter {
  readonly channel: AlertDeliveryChannel;
  isConfigured(): boolean;
  send(alert: {
    id: string;
    fingerprint: string;
    category: OperationalAlertCategory;
    severity: OperationalAlertSeverity;
    title: string;
    summary: string;
    source: string;
    occurrenceCount: number;
  }): Promise<AlertDispatchResult>;
}

const defaultLogAdapter: AlertChannelAdapter = {
  channel: 'LOG',
  isConfigured: () => true,
  async send(alert) {
    const logPayload = {
      alertId: alert.id,
      fingerprint: alert.fingerprint,
      category: alert.category,
      severity: alert.severity,
      source: alert.source,
      occurrenceCount: alert.occurrenceCount,
    };
    if (alert.severity === 'CRITICAL' || alert.severity === 'ERROR') {
      logger.error(logPayload, `[OPS_ALERT] ${alert.title}: ${alert.summary}`);
    } else if (alert.severity === 'WARNING') {
      logger.warn(logPayload, `[OPS_ALERT] ${alert.title}: ${alert.summary}`);
    } else {
      logger.info(logPayload, `[OPS_ALERT] ${alert.title}: ${alert.summary}`);
    }
    return { status: 'DELIVERED', providerRef: `pino:${alert.id}` };
  },
};

function makeUnactivatedAdapter(channel: AlertDeliveryChannel): AlertChannelAdapter {
  return {
    channel,
    isConfigured: () => false,
    async send() {
      return {
        status: 'SKIPPED_UNCONFIGURED',
        error: `${channel} alert adapter is not activated in this environment`,
      };
    },
  };
}

const DEFAULT_ADAPTERS = new Map<AlertDeliveryChannel, AlertChannelAdapter>([
  ['LOG', defaultLogAdapter],
  ['EMAIL', makeUnactivatedAdapter('EMAIL')],
  ['SLACK', makeUnactivatedAdapter('SLACK')],
  ['PAGERDUTY', makeUnactivatedAdapter('PAGERDUTY')],
  ['WEBHOOK', makeUnactivatedAdapter('WEBHOOK')],
]);

export interface RaiseAlertInput {
  fingerprint: string;
  category: OperationalAlertCategory;
  severity: OperationalAlertSeverity;
  title: string;
  summary: string;
  source: string;
  channels?: AlertDeliveryChannel[];
  suppressionWindowMs?: number;
  metadata?: Record<string, unknown>;
}

/**
 * Raise or deduplicate a persistent operational alert.
 * If an alert with the same fingerprint is currently suppressed (`suppressedUntil > now`),
 * occurrenceCount increments without re-queueing duplicate notifications.
 */
export async function raiseOperationalAlert(input: RaiseAlertInput) {
  const now = new Date();
  const safeTitle = sanitizeOperationalText(input.title, 160);
  const safeSummary = sanitizeOperationalText(input.summary, 600);
  const safeSource = sanitizeOperationalText(input.source, 120);
  const fingerprint = input.fingerprint.trim().slice(0, 180);
  const channels: AlertDeliveryChannel[] = input.channels?.length ? input.channels : ['LOG'];
  const suppressedUntil =
    input.suppressionWindowMs && input.suppressionWindowMs > 0
      ? new Date(now.getTime() + input.suppressionWindowMs)
      : undefined;

  const existing = await db.operationalAlert.findUnique({
    where: { fingerprint },
  });

  if (existing) {
    const isSuppressed =
      existing.status === 'SUPPRESSED' ||
      (existing.suppressedUntil && existing.suppressedUntil.getTime() > now.getTime());

    const updated = await db.operationalAlert.update({
      where: { id: existing.id },
      data: {
        occurrenceCount: { increment: 1 },
        lastSeenAt: now,
        severity: input.severity,
        title: safeTitle,
        summary: safeSummary,
        ...(existing.status === 'RESOLVED' ? { status: 'OPEN', resolvedAt: null } : {}),
        ...(input.metadata ? { metadata: input.metadata as Prisma.InputJsonValue } : {}),
      },
    });

    return {
      alert: updated,
      deduplicated: true,
      suppressed: Boolean(isSuppressed),
      deliveriesQueued: 0,
    };
  }

  const created = await db.operationalAlert.create({
    data: {
      fingerprint,
      category: input.category,
      severity: input.severity,
      status: 'OPEN',
      title: safeTitle,
      summary: safeSummary,
      source: safeSource,
      firstSeenAt: now,
      lastSeenAt: now,
      suppressedUntil: suppressedUntil ?? null,
      metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      deliveries: {
        create: channels.map((channel) => ({
          channel,
          status: 'PENDING',
          attempts: 0,
          nextAttemptAt: now,
        })),
      },
    },
    include: { deliveries: true },
  });

  return {
    alert: created,
    deduplicated: false,
    suppressed: false,
    deliveriesQueued: created.deliveries.length,
  };
}

/**
 * Deliver or retry due `PENDING` / `RETRYING` alert notifications.
 * Accepts optional adapter overrides for isolated local testing.
 */
export async function processPendingAlertDeliveries(options?: {
  limit?: number;
  now?: Date;
  adapters?: Partial<Record<AlertDeliveryChannel, AlertChannelAdapter>>;
}): Promise<{ processed: number; delivered: number; retrying: number; failed: number; skipped: number }> {
  const now = options?.now ?? new Date();
  const limit = Math.min(Math.max(options?.limit ?? 25, 1), 100);

  const due = await db.alertDelivery.findMany({
    where: {
      status: { in: ['PENDING', 'RETRYING'] },
      nextAttemptAt: { lte: now },
    },
    include: { alert: true },
    orderBy: { nextAttemptAt: 'asc' },
    take: limit,
  });

  let delivered = 0;
  let retrying = 0;
  let failed = 0;
  let skipped = 0;

  for (const delivery of due) {
    const adapter =
      options?.adapters?.[delivery.channel] ?? DEFAULT_ADAPTERS.get(delivery.channel);

    if (!adapter || !adapter.isConfigured()) {
      await db.alertDelivery.update({
        where: { id: delivery.id },
        data: {
          status: 'SKIPPED_UNCONFIGURED',
          lastError: `${delivery.channel} channel is not configured`,
        },
      });
      skipped++;
      continue;
    }

    const nextAttempt = delivery.attempts + 1;
    try {
      const outcome = await adapter.send({
        id: delivery.alert.id,
        fingerprint: delivery.alert.fingerprint,
        category: delivery.alert.category,
        severity: delivery.alert.severity,
        title: delivery.alert.title,
        summary: delivery.alert.summary,
        source: delivery.alert.source,
        occurrenceCount: delivery.alert.occurrenceCount,
      });

      if (outcome.status === 'DELIVERED') {
        await db.alertDelivery.update({
          where: { id: delivery.id },
          data: {
            status: 'DELIVERED',
            attempts: nextAttempt,
            providerRef: outcome.providerRef ?? null,
            deliveredAt: new Date(),
            lastError: null,
          },
        });
        delivered++;
      } else if (outcome.status === 'SKIPPED_UNCONFIGURED') {
        await db.alertDelivery.update({
          where: { id: delivery.id },
          data: {
            status: 'SKIPPED_UNCONFIGURED',
            attempts: nextAttempt,
            lastError: sanitizeOperationalText(outcome.error ?? 'Channel unconfigured'),
          },
        });
        skipped++;
      } else {
        throw new Error(outcome.error || 'Adapter returned non-delivered status');
      }
    } catch (err) {
      const safeErr = sanitizeOperationalText(err, 400);
      if (nextAttempt >= delivery.maxAttempts) {
        await db.alertDelivery.update({
          where: { id: delivery.id },
          data: {
            status: 'FAILED',
            attempts: nextAttempt,
            lastError: safeErr,
          },
        });
        failed++;
      } else {
        const delayMs = computeBoundedBackoffMs(nextAttempt, { baseMs: 2_000, maxMs: 60_000 });
        await db.alertDelivery.update({
          where: { id: delivery.id },
          data: {
            status: 'RETRYING',
            attempts: nextAttempt,
            lastError: safeErr,
            nextAttemptAt: new Date(now.getTime() + delayMs),
          },
        });
        retrying++;
      }
    }
  }

  return { processed: due.length, delivered, retrying, failed, skipped };
}

export async function acknowledgeAlert(alertId: string, actorUserId: string) {
  return db.operationalAlert.update({
    where: { id: alertId },
    data: {
      status: 'ACKNOWLEDGED',
      acknowledgedBy: actorUserId,
      acknowledgedAt: new Date(),
    },
  });
}

export async function resolveAlert(alertId: string) {
  return db.operationalAlert.update({
    where: { id: alertId },
    data: {
      status: 'RESOLVED',
      resolvedAt: new Date(),
    },
  });
}

export async function getAlertSummary() {
  const [openBySeverity, deliveryCounts] = await Promise.all([
    db.operationalAlert.groupBy({
      by: ['severity'],
      where: { status: 'OPEN' },
      _count: { _all: true },
    }),
    db.alertDelivery.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
  ]);

  return {
    openAlerts: Object.fromEntries(openBySeverity.map((r) => [r.severity, r._count._all])),
    deliveries: Object.fromEntries(deliveryCounts.map((r) => [r.status, r._count._all])),
  };
}
