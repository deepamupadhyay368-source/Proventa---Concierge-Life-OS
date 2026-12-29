/**
 * PROVENTA — Atomic Distributed Rate Limiter (Stage 2D)
 *
 * Resolution hierarchy (zero paid services required):
 * 1. Atomic PostgreSQL UPSERT on `rate_limit_buckets` (`backend: 'postgres'`) —
 *    single-statement atomic conflict resolution (`INSERT ... ON CONFLICT DO UPDATE`),
 *    eliminating read-modify-write races across concurrent serverless Vercel instances.
 * 2. Optional atomic Redis Lua script (`backend: 'redis'`) when `REDIS_URL` is configured
 *    or injected via `redisOverride`.
 * 3. Explicit process-local fallback (`backend: 'memory-fallback'`) ONLY when neither
 *    PostgreSQL nor Redis is reachable (never claiming distributed guarantees).
 */

import crypto from 'node:crypto';
import { getRedisClient } from '@/lib/redis';
import { db } from '@/lib/db';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetInMs: number;
  retryAfterSeconds: number;
  backend: 'postgres' | 'redis' | 'memory-fallback';
}

export interface RedisEvalLike {
  eval(script: string, numkeys: number, ...args: (string | number)[]): Promise<unknown>;
}

export interface PgRateLimitQueryExecutor {
  $queryRawUnsafe<T = unknown>(query: string, ...values: unknown[]): Promise<T>;
}

const SLIDING_WINDOW_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]

redis.call('ZREMRANGEBYSCORE', key, '-inf', now - window)
local count = redis.call('ZCARD', key)
if count >= limit then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  local resetMs = window
  if oldest and #oldest >= 2 then
    resetMs = math.max(1000, tonumber(oldest[2]) + window - now)
  end
  return {0, 0, resetMs}
end

redis.call('ZADD', key, now, member)
redis.call('PEXPIRE', key, window)
return {1, limit - count - 1, window}
`;

const PG_ATOMIC_UPSERT_SQL = `
INSERT INTO "rate_limit_buckets" ("bucket_key", "count", "reset_at_ms", "updated_at")
VALUES ($1, 1, $2::bigint, NOW())
ON CONFLICT ("bucket_key") DO UPDATE SET
  "count" = CASE
    WHEN "rate_limit_buckets"."reset_at_ms" <= $3::bigint THEN 1
    ELSE "rate_limit_buckets"."count" + 1
  END,
  "reset_at_ms" = CASE
    WHEN "rate_limit_buckets"."reset_at_ms" <= $3::bigint THEN $2::bigint
    ELSE "rate_limit_buckets"."reset_at_ms"
  END,
  "updated_at" = NOW()
RETURNING "count", "reset_at_ms"
`;

interface BucketEntry {
  timestamps: number[];
}
const memoryBuckets = new Map<string, BucketEntry>();

export function checkRateLimit(
  key: string,
  limit = 60,
  windowMs = 60_000,
  now = Date.now()
): RateLimitResult {
  const cutoff = now - windowMs;
  const entry = memoryBuckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

  if (entry.timestamps.length >= limit) {
    const oldest = entry.timestamps[0] ?? now;
    const resetInMs = Math.max(1000, oldest + windowMs - now);
    return {
      allowed: false,
      remaining: 0,
      resetInMs,
      retryAfterSeconds: Math.ceil(resetInMs / 1000),
      backend: 'memory-fallback',
    };
  }

  entry.timestamps.push(now);
  memoryBuckets.set(key, entry);

  if (memoryBuckets.size > 5000) {
    const firstKey = memoryBuckets.keys().next().value;
    if (firstKey) memoryBuckets.delete(firstKey);
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - entry.timestamps.length),
    resetInMs: windowMs,
    retryAfterSeconds: 0,
    backend: 'memory-fallback',
  };
}

/**
 * Atomic PostgreSQL fixed-window distributed rate limit check.
 */
export async function checkPostgresRateLimit(
  key: string,
  limit = 60,
  windowMs = 60_000,
  now = Date.now(),
  pgExecutor: PgRateLimitQueryExecutor = db
): Promise<RateLimitResult | null> {
  try {
    const bucketKey = `proventa:rl:${key}`;
    const nextResetAtMs = now + windowMs;
    const rows = await pgExecutor.$queryRawUnsafe<Array<{ count: number | bigint; reset_at_ms: number | bigint | string }>>(
      PG_ATOMIC_UPSERT_SQL,
      bucketKey,
      nextResetAtMs,
      now
    );

    if (!Array.isArray(rows) || rows.length === 0) {
      return null;
    }

    const count = Number(rows[0].count);
    const resetAtMs = Number(rows[0].reset_at_ms);
    const resetInMs = Math.max(1000, resetAtMs - now);
    const allowed = count <= limit;

    return {
      allowed,
      remaining: Math.max(0, limit - count),
      resetInMs,
      retryAfterSeconds: allowed ? 0 : Math.ceil(resetInMs / 1000),
      backend: 'postgres',
    };
  } catch {
    return null;
  }
}

/**
 * Atomic distributed rate limiter.
 * - Uses Redis when explicitly configured or injected via `redisOverride`.
 * - Otherwise uses atomic PostgreSQL `rate_limit_buckets` (`backend: 'postgres'`).
 * - Falls back to process-local memory only if both distributed stores are unavailable.
 */
export async function checkRateLimitAsync(
  key: string,
  limit = 60,
  windowMs = 60_000,
  redisOverride?: RedisEvalLike | null,
  now = Date.now(),
  pgOverride?: PgRateLimitQueryExecutor | null
): Promise<RateLimitResult> {
  const client = redisOverride !== undefined ? redisOverride : getRedisClient();

  if (client) {
    try {
      const member = `${now}-${crypto.randomBytes(4).toString('hex')}`;
      const res = (await client.eval(
        SLIDING_WINDOW_LUA,
        1,
        `proventa:rl:${key}`,
        now,
        windowMs,
        limit,
        member
      )) as [number, number, number];

      if (Array.isArray(res) && res.length === 3) {
        const allowed = Number(res[0]) === 1;
        const remaining = Math.max(0, Number(res[1]));
        const resetInMs = Math.max(1000, Number(res[2]));
        return {
          allowed,
          remaining,
          resetInMs,
          retryAfterSeconds: allowed ? 0 : Math.ceil(resetInMs / 1000),
          backend: 'redis',
        };
      }
    } catch {
      // Redis degraded or unavailable: proceed to atomic PostgreSQL store
    }
  }

  if (pgOverride !== null && (pgOverride !== undefined || process.env.DATABASE_URL)) {
    const pgResult = await checkPostgresRateLimit(key, limit, windowMs, now, pgOverride ?? db);
    if (pgResult) {
      return pgResult;
    }
  }

  return checkRateLimit(key, limit, windowMs, now);
}

/**
 * Purges expired rows from `rate_limit_buckets` (bounded batch).
 */
export async function cleanupExpiredRateLimitBuckets(
  now = Date.now(),
  pgExecutor: PgRateLimitQueryExecutor = db
): Promise<number> {
  try {
    const rows = await pgExecutor.$queryRawUnsafe<Array<{ deleted_count: number | bigint }>>(
      `WITH deleted AS (
         DELETE FROM "rate_limit_buckets"
         WHERE "bucket_key" IN (
           SELECT "bucket_key" FROM "rate_limit_buckets" WHERE "reset_at_ms" <= $1::bigint LIMIT 500
         )
         RETURNING 1
       ) SELECT COUNT(*)::int AS deleted_count FROM deleted`,
      now
    );
    return Number(rows?.[0]?.deleted_count ?? 0);
  } catch {
    return 0;
  }
}

export function getClientIpFromHeaders(headers: Headers): string {
  const fwd = headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return headers.get('x-real-ip')?.trim() || 'unknown';
}

export function buildRateLimitHeaders(rl: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Remaining': String(rl.remaining),
    'X-RateLimit-Backend': rl.backend,
  };
  if (!rl.allowed) {
    headers['Retry-After'] = String(Math.max(1, rl.retryAfterSeconds));
  }
  return headers;
}
