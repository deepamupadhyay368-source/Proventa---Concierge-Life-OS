import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

/**
 * Strict readiness probe: confirms PostgreSQL database reachability.
 * Does not leak credentials, DSNs, or internal exception messages.
 */
export async function GET() {
  const start = Date.now();
  try {
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('DB_TIMEOUT')), 3000)
    );
    await Promise.race([db.$queryRaw`SELECT 1`, timeoutPromise]);
    return NextResponse.json(
      {
        status: 'READY',
        database: 'CONNECTED',
        latencyMs: Date.now() - start,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        status: 'NOT_READY',
        database: 'UNREACHABLE',
        latencyMs: Date.now() - start,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
