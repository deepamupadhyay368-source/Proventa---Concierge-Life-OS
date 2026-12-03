import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { checkRateLimitAsync } from '@/lib/real-estate-intelligence/rate-limit';
import { discoverSourcesByCategory } from '@/lib/data-intelligence/source-discovery-engine';
import { CONSTRUCTION_MATERIAL_CATALOG } from '@/lib/data-intelligence/construction-material-catalog';
import { runAutonomousResearchAgent } from '@/lib/data-intelligence/autonomous-research-agent';
import { getMalwareScannerReadiness } from '@/lib/security/malware-scanner-adapter';
import {
  STAGE4E_CONNECTORS,
  getStage4EOperationalTelemetry,
  type Stage4ECandidateRecord,
  type Stage4ETelemetrySnapshot,
} from '@/lib/data-intelligence/connectors';

function buildEmptyStage4ETelemetry(): Stage4ETelemetrySnapshot {
  return {
    connectors: Object.values(STAGE4E_CONNECTORS).map((def) => ({
      connectorId: def.connectorId,
      sourceCode: def.sourceCode,
      displayName: def.displayName,
      datasetClass: def.datasetClass,
      healthStatus: 'NOT_RUN_YET',
      lastCheckedAtIso: null,
      lastSuccessfulCollectionIso: null,
      blockerReason: null,
      documentsRetrieved: 0,
      humanReviewCount: 0,
      ingestedCount: 0,
      rejectedCount: 0,
      flaggedCount: 0,
      deadLetterCount: 0,
    })),
    funnel: {
      discovered: 0,
      retrieved: 0,
      parsed: 0,
      validated: 0,
      humanReview: 0,
      approved: 0,
      ingested: 0,
      rejected: 0,
      flaggedForCorrection: 0,
      deadLetter: 0,
    },
    recentDocuments: [],
    reviewQueue: [],
    deadLetters: [],
    recentAuditTrail: [],
  };
}

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const roles = ((session.user as { roles?: string[] }).roles || []).map((r) => r.toUpperCase());
  const role = String((session.user as { role?: string }).role || '').toUpperCase();
  const allowed = ['ADMIN', 'SUPER_ADMIN', 'FOUNDER', 'MODERATOR'];
  if (!allowed.includes(role) && !roles.some((r) => allowed.includes(r))) {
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
  let stage4e: Stage4ETelemetrySnapshot = buildEmptyStage4ETelemetry();
  let dbTelemetryNote = 'Live database counts retrieved.';

  try {
    const [allAvm, verReg, valCases, riskInvs, liveStage4e] = await Promise.all([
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
      getStage4EOperationalTelemetry(),
    ]);
    totalAvmRecords = allAvm;
    verifiedRegisteredTx = verReg.length;
    distinctLocalities = new Set(verReg.map((r) => r.localitySlug)).size;
    valuationCasesCount = valCases;
    riskInvestigationsCount = riskInvs;
    stage4e = liveStage4e;
  } catch {
    dbTelemetryNote = 'Database telemetry unavailable in current environment; zero counts reported honestly (no fabricated numbers).';
  }

  const ingestedCpwdDomains = new Set<string>();
  for (const item of stage4e.reviewQueue) {
    if (item.connectorId === 'CPWD' && item.reviewStatus === 'INGESTED') {
      const cat = String((item.observation as Partial<Stage4ECandidateRecord['observation']> & { category?: string })?.category || '');
      if (cat.includes('FOUNDATION')) ingestedCpwdDomains.add('STRUCTURAL_SYSTEMS');
      if (cat.includes('STRUCTURAL')) ingestedCpwdDomains.add('STRUCTURAL_SYSTEMS');
      if (cat.includes('CEMENT')) ingestedCpwdDomains.add('CEMENT_AND_CONCRETE');
      if (cat.includes('STEEL')) ingestedCpwdDomains.add('REINFORCEMENT_STEEL');
      if (cat.includes('MASONRY')) ingestedCpwdDomains.add('MASONRY_AND_BLOCKS');
      if (cat.includes('FLOORING')) ingestedCpwdDomains.add('FLOORING_AND_FINISHES');
      if (cat.includes('DOOR') || cat.includes('WINDOW')) ingestedCpwdDomains.add('DOORS_AND_WINDOWS');
      if (cat.includes('PLUMBING')) ingestedCpwdDomains.add('PLUMBING');
      if (cat.includes('ELECTRICAL')) ingestedCpwdDomains.add('ELECTRICAL_INSTALLATIONS');
      if (cat.includes('HVAC')) ingestedCpwdDomains.add('HVAC_AND_FIRE_SAFETY');
      if (cat.includes('WATERPROOFING') || cat.includes('ROOFING')) ingestedCpwdDomains.add('WATERPROOFING_AND_ENVELOPE');
    }
  }

  const latestRefreshIso = stage4e.connectors
    .map((c) => c.lastCheckedAtIso)
    .filter((v): v is string => Boolean(v))
    .sort()
    .pop() ?? null;

  const agentReport = runAutonomousResearchAgent({
    verifiedTransactionCount: verifiedRegisteredTx,
    distinctLocalitiesCount: distinctLocalities,
    temporalSpanDays: 0,
    constructionDomainsWithEvidence: Array.from(ingestedCpwdDomains),
    staleRecordCount: 0,
    conflictingObservationCount: stage4e.funnel.flaggedForCorrection,
    lastRefreshIso: latestRefreshIso,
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
        documentsCollected: stage4e.funnel.retrieved,
        extractionSuccessCount: stage4e.funnel.validated,
        extractionFailureCount: stage4e.funnel.deadLetter + stage4e.funnel.rejected,
        verifiedObservations: stage4e.funnel.ingested,
        totalAvmRecords,
        duplicateRecordsFlagged: 0,
        retryQueueLength: stage4e.funnel.deadLetter,
        valuationCasesCount,
        riskInvestigationsCount,
      },
      stage4e,
      constructionCatalog: {
        totalDomains: CONSTRUCTION_MATERIAL_CATALOG.length,
        domainsWithVerifiedLabData: 0,
        domainsWithPublishedCpwdSchedules: ingestedCpwdDomains.size,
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
