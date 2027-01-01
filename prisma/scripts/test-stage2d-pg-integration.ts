import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import {
  checkRateLimitAsync,
  cleanupExpiredRateLimitBuckets,
} from '../../src/lib/real-estate-intelligence/rate-limit';

const prisma = new PrismaClient();

async function main() {
  const runId = crypto.randomBytes(4).toString('hex');
  const testKey = `stage2d-pg-rl-${runId}`;
  const expiredKey = `stage2d-pg-exp-${runId}`;

  console.log(`=== Stage 2D Prompt 1 PostgreSQL Integration Suite (runId=${runId}) ===`);

  try {
    // 1. Verify rate_limit_buckets table & idx_property_tx_avm_eligibility index exist
    const indexes = await prisma.$queryRawUnsafe<Array<{ indexname: string }>>(
      `SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname IN ('idx_property_tx_avm_eligibility', 'rate_limit_buckets_reset_at_ms_idx')`
    );
    assert.equal(indexes.length, 2, `Expected both Stage 2D indexes, got: ${JSON.stringify(indexes)}`);
    console.log('PASS [1/4]: rate_limit_buckets table & Stage 2D composite indexes verified in PostgreSQL');

    // 2. Concurrent burst test (6 parallel requests, limit = 3) -> exactly 3 allowed, 3 blocked
    const now = Date.now();
    const results = await Promise.all([
      checkRateLimitAsync(testKey, 3, 60_000, null, now, prisma),
      checkRateLimitAsync(testKey, 3, 60_000, null, now, prisma),
      checkRateLimitAsync(testKey, 3, 60_000, null, now, prisma),
      checkRateLimitAsync(testKey, 3, 60_000, null, now, prisma),
      checkRateLimitAsync(testKey, 3, 60_000, null, now, prisma),
      checkRateLimitAsync(testKey, 3, 60_000, null, now, prisma),
    ]);

    assert.ok(results.every((r) => r.backend === 'postgres'), 'All checks must use postgres backend');
    const allowedCount = results.filter((r) => r.allowed).length;
    const blockedCount = results.filter((r) => !r.allowed).length;
    assert.equal(allowedCount, 3, `Expected 3 allowed, got ${allowedCount}`);
    assert.equal(blockedCount, 3, `Expected 3 blocked, got ${blockedCount}`);
    console.log('PASS [2/4]: Atomic PostgreSQL distributed rate limiter (6 concurrent -> 3 allowed, 3 blocked)');

    // 3. Window expiry reset
    const afterExpiry = await checkRateLimitAsync(testKey, 3, 60_000, null, now + 61_000, prisma);
    assert.equal(afterExpiry.allowed, true);
    assert.equal(afterExpiry.remaining, 2);
    assert.equal(afterExpiry.backend, 'postgres');
    console.log('PASS [3/4]: Fixed-window expiry resets counter atomically in PostgreSQL');

    // 4. Expired bucket cleanup
    await checkRateLimitAsync(expiredKey, 5, 1_000, null, now - 10_000, prisma);
    const purged = await cleanupExpiredRateLimitBuckets(now, prisma);
    assert.ok(purged >= 1, `Expected >= 1 purged expired bucket, got ${purged}`);
    const leftover = await prisma.$queryRawUnsafe<Array<{ cnt: number }>>(
      `SELECT COUNT(*)::int AS cnt FROM "rate_limit_buckets" WHERE "bucket_key" = $1`,
      `proventa:rl:${expiredKey}`
    );
    assert.equal(leftover[0]?.cnt, 0, 'Expired test bucket must be deleted');
    console.log('PASS [4/4]: Expired rate_limit_buckets cleanup verified in PostgreSQL');

    console.log('=== ALL 4 STAGE 2D POSTGRESQL INTEGRATION TESTS PASSED ===');
  } finally {
    await prisma.$executeRawUnsafe(
      `DELETE FROM "rate_limit_buckets" WHERE "bucket_key" IN ($1, $2)`,
      `proventa:rl:${testKey}`,
      `proventa:rl:${expiredKey}`
    ).catch(() => undefined);
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
