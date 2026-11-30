import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { checkRateLimitAsync } from '@/lib/real-estate-intelligence/rate-limit';
import { GUJARAT_APPROVED_SOURCES } from '@/lib/data-intelligence/gujarat-source-catalog';
import { CONSTRUCTION_MATERIAL_CATALOG } from '@/lib/data-intelligence/construction-material-catalog';
import { getMalwareScannerReadiness } from '@/lib/security/malware-scanner-adapter';

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const roles = ((session.user as { roles?: string[] }).roles || []).map((r) => r.toUpperCase());
  const role = String((session.user as { role?: string }).role || '').toUpperCase();
  if (role !== 'ADMIN' && role !== 'SUPER_ADMIN' && !roles.includes('ADMIN') && !roles.includes('SUPER_ADMIN')) {
    return NextResponse.json({ error: 'Forbidden: Admin access required.' }, { status: 403 });
  }

  const rl = await checkRateLimitAsync(`admin:data-intel:readiness:${session.user.id}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
  }

  return NextResponse.json(
    {
      gujaratSources: GUJARAT_APPROVED_SOURCES,
      constructionCatalogCount: CONSTRUCTION_MATERIAL_CATALOG.length,
      malwareScannerReadiness: getMalwareScannerReadiness(),
      avmMode: 'SHADOW_OR_ABSTAIN_ONLY',
      generatedAtIso: new Date().toISOString(),
    },
    { status: 200 }
  );
}
