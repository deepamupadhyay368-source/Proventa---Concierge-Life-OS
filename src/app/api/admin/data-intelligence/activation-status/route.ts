import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { checkRateLimitAsync } from '@/lib/real-estate-intelligence/rate-limit';
import { GUJARAT_APPROVED_SOURCES } from '@/lib/data-intelligence/gujarat-source-catalog';
import { GUJARAT_DATA_ONBOARDING_SPECS } from '@/lib/data-intelligence/gujarat-onboarding-spec';
import { GUJARAT_IGR_APPLICATION_PACKAGE } from '@/lib/data-intelligence/gujarat-igr-application-package';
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

  const rl = await checkRateLimitAsync(`admin:data-intel:activation:${session.user.id}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
  }

  const neonRecoveryDrillReady = Boolean(
    process.env.NEON_API_KEY && process.env.NEON_STAGING_PROJECT_ID
  );
  const malwareScanner = getMalwareScannerReadiness();

  return NextResponse.json(
    {
      stage: '4C',
      neonDisposableRecoveryDrill: {
        credentialsProvisioned: neonRecoveryDrillReady,
        status: neonRecoveryDrillReady ? 'READY_TO_EXECUTE' : 'BLOCKED_MISSING_SCOPED_NEON_CREDENTIALS',
      },
      malwareScanner,
      gujaratSourcesCount: GUJARAT_APPROVED_SOURCES.length,
      gujaratOnboardingSpecsCount: GUJARAT_DATA_ONBOARDING_SPECS.length,
      igrApplicationPackage: {
        version: GUJARAT_IGR_APPLICATION_PACKAGE.packageVersion,
        status: GUJARAT_IGR_APPLICATION_PACKAGE.applicationStatus,
      },
      avmEmpiricalGate: {
        mode: 'SHADOW_OR_ABSTAIN_ONLY',
        minVerifiedTransactions: 50,
        minDistinctLocalities: 3,
        minTemporalSpanDays: 90,
        autonomousPromotionBlocked: true,
      },
      generatedAtIso: new Date().toISOString(),
    },
    { status: 200 }
  );
}
