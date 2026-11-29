import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { buildRateLimitHeaders, checkRateLimitAsync } from '@/lib/real-estate-intelligence/rate-limit';
import { VALUATION_DATA_SOURCE_REGISTRY } from '@/lib/valuation-intelligence/source-registry';
import { VALUATION_STATUTORY_DISCLAIMER } from '@/lib/valuation-intelligence/types';

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const rl = await checkRateLimitAsync(`val-sources:${session.user.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429, headers: buildRateLimitHeaders(rl) });
  }
  return NextResponse.json(
    {
      sources: VALUATION_DATA_SOURCE_REGISTRY,
      disclaimer: VALUATION_STATUTORY_DISCLAIMER,
    },
    { headers: buildRateLimitHeaders(rl) }
  );
}
