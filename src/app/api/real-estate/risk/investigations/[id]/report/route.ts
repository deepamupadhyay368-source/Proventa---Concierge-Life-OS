import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import { getClientIpFromHeaders } from '@/lib/real-estate-intelligence/rate-limit';
import { buildRiskDueDiligencePdf } from '@/lib/risk-intelligence/report-builder';
import { DEFAULT_RISK_WEIGHTS, RISK_LEGAL_DISCLAIMER } from '@/lib/risk-intelligence/types';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { id } = await context.params;
  const inv = await db.riskInvestigation.findUnique({
    where: { id },
    include: {
      documents: { orderBy: { createdAt: 'desc' } },
      findings: { orderBy: [{ isCriticalOverride: 'desc' }, { createdAt: 'desc' }] },
      scoreSnapshots: { orderBy: { version: 'desc' }, take: 1 },
    },
  });

  if (!inv) {
    return NextResponse.json({ error: 'Investigation not found.' }, { status: 404 });
  }
  if (inv.ownerUserId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden: cross-tenant report export denied.' }, { status: 403 });
  }

  const latestScore = inv.scoreSnapshots[0];
  const scoreResult = {
    weights: DEFAULT_RISK_WEIGHTS,
    categoryScores: {
      title: latestScore?.titleScore ?? null,
      litigation: latestScore?.litigationScore ?? null,
      reraCompliance: latestScore?.reraScore ?? null,
      financialAnomaly: latestScore?.financialScore ?? null,
      promoterIntegrity: latestScore?.promoterScore ?? null,
    },
    weightedScore: latestScore?.weightedScore ?? 0,
    finalScore: latestScore?.finalScore ?? 0,
    riskBand: (latestScore?.riskBand as any) || 'INSUFFICIENT_DATA',
    criticalOverrideTriggered: inv.criticalOverrideTriggered,
    criticalOverrideReasons: latestScore?.criticalOverrideReasons || [],
    evidenceStrength: (latestScore?.evidenceStrength as any) || 'INSUFFICIENT',
    dataCoveragePct: latestScore?.dataCoveragePct ?? 0,
    confidenceLevel: (inv.confidenceLevel as any) || 'INSUFFICIENT_DATA',
    missingDocuments: latestScore?.missingDocuments || [],
  };

  const version = (latestScore?.version || 1);
  const { pdfBase64, sha256, pageCount } = buildRiskDueDiligencePdf({
    referenceCode: inv.referenceCode,
    subjectName: inv.subjectName,
    reraNumber: inv.reraNumber,
    developerName: inv.developerName,
    promoterName: inv.promoterName,
    companyCin: inv.companyCin,
    locality: inv.locality,
    city: inv.city,
    state: inv.state,
    surveyNumbers: inv.surveyNumbers,
    score: scoreResult,
    findings: inv.findings.map((f) => ({
      engine: f.engine as any,
      classification: f.classification as any,
      severity: f.severity as any,
      isCriticalOverride: f.isCriticalOverride,
      title: f.title,
      description: f.description,
      evidenceDocumentId: f.evidenceDocumentId,
      evidencePageNumber: f.evidencePageNumber,
      evidenceExcerpt: f.evidenceExcerpt,
      sourceUrl: f.sourceUrl,
      confidence: f.confidence as any,
      requiredVerification: f.requiredVerification,
    })),
    documents: inv.documents.map((d) => ({
      title: d.title,
      documentCategory: d.documentCategory,
      sha256: d.sha256,
      createdAt: d.createdAt.toISOString(),
    })),
    reviewerEmail: session.user.email,
    reportVersion: version,
  });

  const reportRef = `${inv.referenceCode}-RPT-${Date.now().toString().slice(-5)}`;
  const persistedReport = await db.realEstateReport.create({
    data: {
      reportReference: reportRef,
      ownerUserId: session.user.id,
      reportType: 'RISK_DUE_DILIGENCE',
      subjectTitle: `Risk Due Diligence — ${inv.subjectName}`,
      geography: `${inv.locality}, ${inv.city}, ${inv.state}`,
      metricsJson: scoreResult as unknown as object,
      methodology: 'PROVENTA 5-Engine Gujarat Risk Intelligence (30/20/15/25/10 Weighted + Critical Overrides)',
      dataSources: ['GujRERA', 'User-Uploaded Statutory Documents', 'IBBI', 'Official Gujarat Source Registry'],
      confidenceLevel: inv.confidenceLevel,
      assumptions: ['Preliminary risk intelligence strictly limited to retrieved & uploaded records.'],
      limitations: ['Not a certified title opinion, legal opinion, statutory audit, or forensic audit.'],
      nonCertifiedDisclaimer: RISK_LEGAL_DISCLAIMER,
      pdfBase64,
      sha256Checksum: sha256,
      pageCount,
    },
  });

  await db.riskAuditTrail.create({
    data: {
      investigationId: inv.id,
      actorUserId: session.user.id,
      action: 'REPORT_GENERATED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: { reportId: persistedReport.id, reportReference: reportRef, sha256 },
    },
  });

  return NextResponse.json(
    {
      reportId: persistedReport.id,
      reportReference: reportRef,
      sha256,
      downloadUrl: `/api/real-estate/reports/${persistedReport.id}/download`,
    },
    { status: 201 }
  );
}
