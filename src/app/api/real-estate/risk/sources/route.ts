import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { GUJARAT_OFFICIAL_SOURCE_REGISTRY } from '@/lib/risk-intelligence/source-registry';

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  return NextResponse.json({
    sources: GUJARAT_OFFICIAL_SOURCE_REGISTRY,
    total: GUJARAT_OFFICIAL_SOURCE_REGISTRY.length,
  });
}
