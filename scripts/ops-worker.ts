/**
 * PROVENTA — Standalone Durable Operations Worker Entrypoint
 *
 * Run locally or on a dedicated container host (no paid queue/AWS required):
 *   npx tsx scripts/ops-worker.ts
 *
 * Handles SIGTERM/SIGINT gracefully, draining active jobs before exit.
 */

import { OpsWorker } from '../src/lib/ops/worker';

async function main() {
  const worker = new OpsWorker({
    queueName: process.env.OPS_QUEUE_NAME || 'default',
    concurrency: Number(process.env.OPS_WORKER_CONCURRENCY || '2'),
    pollIntervalMs: Number(process.env.OPS_POLL_INTERVAL_MS || '2000'),
    heartbeatIntervalMs: Number(process.env.OPS_HEARTBEAT_INTERVAL_MS || '30000'),
  });

  const shutdown = async (signal: string) => {
    console.log(`[ops-worker] Received ${signal}; draining active jobs...`);
    await worker.stop(15_000);
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  await worker.start();
}

main().catch((err) => {
  console.error('[ops-worker] Fatal startup error:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
