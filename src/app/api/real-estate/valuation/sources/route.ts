import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { VALUATION_DATA_SOURCE_REGISTRY } from '@/lib/valuation-intelligence/source-registry';
import { VALUATION_STATUTORY_DISCLAIMER } from '@/lib/valuation-intelligence/types';

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  return NextResponse.json({
    sources: VALUATION_DATA_SOURCE_REGISTRY,
    disclaimer: VALUATION_STATUTORY_DISCLAIMER,
  });
}
