import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Lightweight process liveness probe (no external DB/Redis dependency).
 */
export async function GET() {
  return NextResponse.json(
    {
      status: 'ALIVE',
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
