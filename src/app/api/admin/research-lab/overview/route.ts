import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { checkRateLimitAsync } from '@/lib/real-estate-intelligence/rate-limit';
import { discoverSourcesByCategory } from '@/lib/data-intelligence/source-discovery-engine';
import { CONSTRUCTION_MATERIAL_CATALOG } from '@/lib/data-intelligence/construction-material-catalog';
import { runAutonomousResearchAgent } from '@/lib/data-intelligence/autonomous-research-agent';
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

  const rl = await checkRateLimitAsync(`admin:research-lab:overview:${session.user.id}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
  }

  const discovery = discoverSourcesByCategory();

  // Query REAL counts only (never fabricate numbers or simulate live activity!)
  let totalAvmRecords = 0;
  let verifiedRegisteredTx = 0;
  let distinctLocalities = 0;
  let valuationCasesCount = 0;
  let riskInvestigationsCount = 0;
  let dbTelemetryNote = 'Live database counts retrieved.';

  try {
    const [allAvm, verReg, valCases, riskInvs] = await Promise.all([
      db.avmTrainingRecord.count(),
      db.avmTrainingRecord.findMany({
        where: {
          priceType: 'REGISTERED_TRANSACTION',
          verificationStatus: 'VERIFIED',
          licensingStatus: 'AUTHORISED_FOR_ML',
          mlTrainingConsent: true,
        },
        select: { localitySlug: true },
      }),
      db.valuationCase.count(),
      db.riskInvestigation.count(),
    ]);
    totalAvmRecords = allAvm;
    verifiedRegisteredTx = verReg.length;
    distinctLocalities = new Set(verReg.map((r) => r.localitySlug)).size;
    valuationCasesCount = valCases;
    riskInvestigationsCount = riskInvs;
  } catch {
    dbTelemetryNote = 'Database telemetry unavailable in current environment; zero counts reported honestly (no fabricated numbers).';
  }

  const agentReport = runAutonomousResearchAgent({
    verifiedTransactionCount: verifiedRegisteredTx,
    distinctLocalitiesCount: distinctLocalities,
    temporalSpanDays: 0,
    constructionDomainsWithEvidence: [],
    staleRecordCount: 0,
    conflictingObservationCount: 0,
    lastRefreshIso: null,
  });

  return NextResponse.json(
    {
      generatedAtIso: new Date().toISOString(),
      dbTelemetryNote,
      sourceMetrics: {
        sourcesDiscovered: discovery.totalDiscovered,
        sourcesPermittedForCollection: discovery.permittedForCollection.length,
        sourcesRequiringReview: discovery.reviewRequired.length,
        sourcesBlockedByAccessControl: discovery.blockedByAccessControl.length,
      },
      sources: discovery.sources,
      collectionMetrics: {
        documentsCollected: 0,
        extractionSuccessCount: 0,
        extractionFailureCount: 0,
        verifiedObservations: verifiedRegisteredTx,
        totalAvmRecords,
        duplicateRecordsFlagged: 0,
        retryQueueLength: 0,
        valuationCasesCount,
        riskInvestigationsCount,
      },
      constructionCatalog: {
        totalDomains: CONSTRUCTION_MATERIAL_CATALOG.length,
        domainsWithVerifiedLabData: 0,
      },
      avmReadiness: {
        mode: 'SHADOW_OR_ABSTAIN_ONLY',
        verifiedRegisteredTransactions: verifiedRegisteredTx,
        distinctLocalities,
        minimumRequiredTransactions: 50,
        minimumRequiredLocalities: 3,
        minimumRequiredSpanDays: 90,
        autonomousPromotionBlocked: true,
      },
      malwareScanner: getMalwareScannerReadiness(),
      researchAgent: agentReport,
    },
    { status: 200 }
  );
}
