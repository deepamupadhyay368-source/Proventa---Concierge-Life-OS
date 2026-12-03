import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import { getClientIpFromHeaders } from '@/lib/real-estate-intelligence/rate-limit';
import { runTitleAndLandEngine } from '@/lib/risk-intelligence/engines/title-engine';
import {
  runLitigationEngine,
  type LitigationCaseInput,
  type LitigationFindingNature,
  type LitigationProceduralStatus,
} from '@/lib/risk-intelligence/engines/litigation-engine';
import { runReraComplianceEngine } from '@/lib/risk-intelligence/engines/rera-compliance-engine';
import { runFinancialAnomalyEngine } from '@/lib/risk-intelligence/engines/financial-anomaly-engine';
import {
  runPromoterIntegrityEngine,
  type PromoterEntityNode,
} from '@/lib/risk-intelligence/engines/promoter-engine';
import { analyzeConstructionDeliveryRisk } from '@/lib/risk-intelligence/engines/construction-delivery-engine';
import { analyzePlanningRegulatoryRisk } from '@/lib/risk-intelligence/engines/planning-regulatory-engine';
import { computeUnifiedRiskScore } from '@/lib/risk-intelligence/scoring-engine';
import {
  buildRiskToValuationPayloadFromSixDimensions,
  computeSixDimensionRiskAssessment,
} from '@/lib/risk-intelligence/six-dimension-scoring';
import { resolveCanonicalEntity } from '@/lib/shared-intelligence/entity-resolver';

const analyzePayloadSchema = z
  .object({
    titleRecords: z
      .array(
        z.object({
          surveyNumber: z.string().optional().nullable(),
          blockNumber: z.string().optional().nullable(),
          citySurveyNumber: z.string().optional().nullable(),
          fpNumber: z.string().optional().nullable(),
          areaSqM: z.number().positive().optional().nullable(),
          recordedOwners: z.array(z.string()).default([]),
          encumbranceType: z.string().optional().nullable(),
          encumbranceDetails: z.string().optional().nullable(),
          recordDate: z.string().optional().nullable(),
        })
      )
      .optional(),
    litigationCases: z
      .array(
        z.object({
          caseNumber: z.string().min(2),
          courtOrTribunal: z.string().min(2),
          parties: z.array(z.string()).min(1),
          filingDate: z.string().optional().nullable(),
          category: z.enum([
            'LAND_OWNERSHIP',
            'TITLE_DISPUTE',
            'POSSESSION',
            'CONSTRUCTION',
            'RERA_COMPLIANCE',
            'INSOLVENCY',
            'RECOVERY',
            'CONSUMER',
            'ENVIRONMENTAL_PLANNING',
            'OTHER',
          ]),
          proceduralStatus: z.enum(['PENDING', 'DISPOSED', 'STAYED', 'APPEALED', 'FINAL', 'WITHDRAWN']).default('PENDING'),
          findingNature: z
            .enum(['ALLEGATION_UNADJUDICATED', 'INTERIM_ORDER', 'FINAL_JUDICIAL_FINDING', 'REGULATORY_ORDER'])
            .default('ALLEGATION_UNADJUDICATED'),
          latestOrderSummary: z.string().optional().nullable(),
          entityMatchConfidence: z.enum(['HIGH', 'MEDIUM', 'LOW', 'AMBIGUOUS']).default('MEDIUM'),
          entityMatchEvidence: z.string().min(3),
          sourceUrl: z.string().url().optional().nullable(),
        })
      )
      .optional(),
    reraCompliance: z
      .object({
        registrationValidUntil: z.string().optional().nullable(),
        originalCompletionDate: z.string().optional().nullable(),
        revisedCompletionDate: z.string().optional().nullable(),
        extensionCount: z.number().int().min(0).optional(),
        expectedQuartersCount: z.number().int().min(0).optional(),
        submittedQuartersCount: z.number().int().min(0).optional(),
        sanctionedAreaSqM: z.number().positive().optional().nullable(),
        disclosedAreaSqM: z.number().positive().optional().nullable(),
        hasCommencementCertificate: z.boolean().optional(),
        hasCompletionOrOccupancyCertificate: z.boolean().optional(),
        isMarkedCompleted: z.boolean().optional(),
        unresolvedRegulatoryOrdersCount: z.number().int().min(0).optional(),
      })
      .optional(),
    financialPeriods: z
      .array(
        z.object({
          reportingPeriod: z.string().min(2),
          asOfDate: z.string(),
          estimatedLandCostRupees: z.number().nonnegative().optional().nullable(),
          estimatedConstructionCostRupees: z.number().nonnegative().optional().nullable(),
          totalEstimatedCostRupees: z.number().nonnegative().optional().nullable(),
          collectionsReportedRupees: z.number().nonnegative().optional().nullable(),
          depositedIn70PctAccountRupees: z.number().nonnegative().optional().nullable(),
          withdrawnAmountRupees: z.number().nonnegative().optional().nullable(),
          expenditureReportedRupees: z.number().nonnegative().optional().nullable(),
          reportedPhysicalProgressPct: z.number().min(0).max(100).optional().nullable(),
          reportedFinancialProgressPct: z.number().min(0).max(100).optional().nullable(),
          form1Present: z.boolean().default(false),
          form2Present: z.boolean().default(false),
          form3Present: z.boolean().default(false),
          form5Present: z.boolean().default(false),
        })
      )
      .optional(),
    promoterProfile: z
      .object({
        mcaStatus: z.enum(['ACTIVE', 'STRIKE_OFF', 'UNDER_CIRP', 'DISSOLVED', 'UNKNOWN']).optional(),
        historicalProjectsCount: z.number().int().min(0).optional(),
        delayedProjectsCount: z.number().int().min(0).optional(),
        regulatoryPenaltiesCount: z.number().int().min(0).optional(),
      })
      .optional(),
    constructionDelivery: z
      .object({
        originalCompletionDateIso: z.string().optional().nullable(),
        revisedCompletionDateIso: z.string().optional().nullable(),
        extensionCount: z.number().int().min(0).optional().nullable(),
        reportedPhysicalProgressPct: z.number().min(0).max(100).optional().nullable(),
        expectedScheduleProgressPct: z.number().min(0).max(100).optional().nullable(),
        buOrOcStatus: z
          .enum(['GRANTED', 'PARTIAL', 'PENDING', 'NOT_APPLICABLE_UNDER_CONSTRUCTION', 'UNKNOWN'])
          .optional(),
        structuralAuditStatus: z.enum(['VERIFIED_PASS', 'REMEDIATION_REQUIRED', 'UNKNOWN']).optional(),
        sourceUrl: z.string().url().optional().nullable(),
      })
      .optional(),
    planningRegulatory: z
      .object({
        jurisdictionAuthority: z.string().min(2).max(40).default('AUDA'),
        naOrderStatus: z
          .enum(['VERIFIED_NA', 'AGRICULTURAL_PENDING_NA', 'RESTRICTED_NEW_TENURE', 'UNKNOWN'])
          .optional(),
        tpSchemeZoningStatus: z
          .enum(['CONFORMING_ZONE', 'MIXED_CONDITIONAL', 'NON_CONFORMING_OR_GREENBELT', 'UNKNOWN'])
          .optional(),
        sanctionedPlanStatus: z.enum(['VERIFIED_MATCH', 'DEVIATION_REPORTED', 'UNAVAILABLE']).optional(),
        landAcquisitionNoticePresent: z.boolean().optional(),
        acquisitionNoticeReference: z.string().max(180).optional().nullable(),
        sourceUrl: z.string().url().optional().nullable(),
      })
      .optional(),
  })
  .optional();

function toPaise(rupees?: number | null): bigint | null {
  if (rupees === null || rupees === undefined || !Number.isFinite(rupees)) return null;
  return BigInt(Math.round(rupees * 100));
}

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
      documents: true,
      entityLinks: true,
      titleRecords: true,
      litigationCases: true,
      financialPeriods: true,
      scoreSnapshots: { orderBy: { version: 'desc' }, take: 1 },
    },
  });

  if (!inv) {
    return NextResponse.json({ error: 'Investigation not found.' }, { status: 404 });
  }
  if (inv.ownerUserId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden: cross-tenant analysis denied.' }, { status: 403 });
  }

  const rawBody = await req.json().catch(() => ({}));
  const parsed = analyzePayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid analysis input.', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
  const payload = parsed.data || {};

  // Persist only non-duplicate newly supplied structured evidence records
  if (payload.titleRecords?.length) {
    const existingTitleKeys = new Set(
      inv.titleRecords.map(
        (r) => `${(r.surveyNumber || '').toUpperCase()}|${(r.citySurveyNumber || '').toUpperCase()}|${(r.fpNumber || '').toUpperCase()}|${(r.encumbranceType || '').toUpperCase()}`
      )
    );
    const newTitles = payload.titleRecords.filter((r) => {
      const k = `${(r.surveyNumber || '').toUpperCase()}|${(r.citySurveyNumber || '').toUpperCase()}|${(r.fpNumber || '').toUpperCase()}|${(r.encumbranceType || '').toUpperCase()}`;
      if (existingTitleKeys.has(k)) return false;
      existingTitleKeys.add(k);
      return true;
    });
    if (newTitles.length > 0) {
      await db.riskTitleRecord.createMany({
        data: newTitles.map((r) => ({
          investigationId: inv.id,
          surveyNumber: r.surveyNumber || null,
          blockNumber: r.blockNumber || null,
          citySurveyNumber: r.citySurveyNumber || null,
          fpNumber: r.fpNumber || null,
          areaSqM: r.areaSqM ?? null,
          recordedOwners: r.recordedOwners,
          encumbranceType: r.encumbranceType || null,
          encumbranceDetails: r.encumbranceDetails || null,
          recordDate: r.recordDate ? new Date(r.recordDate) : null,
        })),
      });
    }
  }

  if (payload.litigationCases?.length) {
    const existingLitKeys = new Set(
      inv.litigationCases.map(
        (c) => `${c.caseNumber.trim().toUpperCase()}|${c.courtOrTribunal.trim().toUpperCase()}`
      )
    );
    const newCases = payload.litigationCases.filter((c) => {
      const k = `${c.caseNumber.trim().toUpperCase()}|${c.courtOrTribunal.trim().toUpperCase()}`;
      if (existingLitKeys.has(k)) return false;
      existingLitKeys.add(k);
      return true;
    });
    if (newCases.length > 0) {
      await db.riskLitigationCase.createMany({
        data: newCases.map((c) => ({
          investigationId: inv.id,
          caseNumber: c.caseNumber,
          courtOrTribunal: c.courtOrTribunal,
          partiesJson: c.parties,
          filingDate: c.filingDate ? new Date(c.filingDate) : null,
          category: c.category,
          proceduralStatus: c.proceduralStatus,
          findingNature: c.findingNature,
          latestOrderSummary: c.latestOrderSummary || null,
          entityMatchConfidence: c.entityMatchConfidence,
          entityMatchEvidence: c.entityMatchEvidence,
          sourceUrl: c.sourceUrl || null,
        })),
      });
    }
  }

  if (payload.financialPeriods?.length) {
    const existingPeriods = new Set(
      inv.financialPeriods.map((p) => p.reportingPeriod.trim().toUpperCase())
    );
    const newPeriods = payload.financialPeriods.filter((p) => {
      const k = p.reportingPeriod.trim().toUpperCase();
      if (existingPeriods.has(k)) return false;
      existingPeriods.add(k);
      return true;
    });
    if (newPeriods.length > 0) {
      await db.riskReraFinancialPeriod.createMany({
        data: newPeriods.map((p) => ({
          investigationId: inv.id,
          reraNumber: inv.reraNumber || 'UNSPECIFIED',
          reportingPeriod: p.reportingPeriod,
          asOfDate: new Date(p.asOfDate),
          estimatedLandCostPaise: toPaise(p.estimatedLandCostRupees),
          estimatedConstructionCostPaise: toPaise(p.estimatedConstructionCostRupees),
          totalEstimatedCostPaise: toPaise(p.totalEstimatedCostRupees),
          collectionsReportedPaise: toPaise(p.collectionsReportedRupees),
          depositedIn70PctAccountPaise: toPaise(p.depositedIn70PctAccountRupees),
          withdrawnAmountPaise: toPaise(p.withdrawnAmountRupees),
          expenditureReportedPaise: toPaise(p.expenditureReportedRupees),
          reportedPhysicalProgressPct: p.reportedPhysicalProgressPct ?? null,
          reportedFinancialProgressPct: p.reportedFinancialProgressPct ?? null,
          form1Present: p.form1Present,
          form2Present: p.form2Present,
          form3Present: p.form3Present,
          form5Present: p.form5Present,
        })),
      });
    }
  }

  // Reload complete evidence set from DB
  const [allTitleRecords, allLitCases, allFinPeriods] = await Promise.all([
    db.riskTitleRecord.findMany({ where: { investigationId: inv.id } }),
    db.riskLitigationCase.findMany({ where: { investigationId: inv.id } }),
    db.riskReraFinancialPeriod.findMany({ where: { investigationId: inv.id }, orderBy: { asOfDate: 'asc' } }),
  ]);

  // Execute all 5 deterministic engines
  const titleOut = runTitleAndLandEngine({
    subjectName: inv.subjectName,
    expectedSurveyNumbers: inv.surveyNumbers,
    records: allTitleRecords,
    uploadedDocumentCategories: inv.documents.map((d) => d.documentCategory),
  });

  const litigationFindings = runLitigationEngine({
    cases: allLitCases.map((c) => ({
      id: c.id,
      caseNumber: c.caseNumber,
      courtOrTribunal: c.courtOrTribunal,
      parties: Array.isArray(c.partiesJson) ? (c.partiesJson as string[]) : [],
      filingDate: c.filingDate,
      category: c.category as LitigationCaseInput['category'],
      proceduralStatus: c.proceduralStatus as LitigationProceduralStatus,
      findingNature: c.findingNature as LitigationFindingNature,
      latestOrderSummary: c.latestOrderSummary,
      nextHearingDate: c.nextHearingDate,
      entityMatchConfidence: c.entityMatchConfidence as LitigationCaseInput['entityMatchConfidence'],
      entityMatchEvidence: c.entityMatchEvidence,
      sourceUrl: c.sourceUrl,
      riskDocumentId: c.riskDocumentId,
    })),
    automatedEcourtsAvailable: false,
  });

  const reraFindings = runReraComplianceEngine({
    reraNumber: inv.reraNumber,
    ...(payload.reraCompliance || {}),
  });

  const financialFindings = runFinancialAnomalyEngine(allFinPeriods);

  const promoterFindings = runPromoterIntegrityEngine({
    developerName: inv.developerName,
    promoterName: inv.promoterName,
    companyCin: inv.companyCin,
    mcaStatus: payload.promoterProfile?.mcaStatus || 'UNKNOWN',
    historicalProjectsCount: payload.promoterProfile?.historicalProjectsCount,
    delayedProjectsCount: payload.promoterProfile?.delayedProjectsCount,
    regulatoryPenaltiesCount: payload.promoterProfile?.regulatoryPenaltiesCount,
    entityGraph: inv.entityLinks.map((e) => ({
      id: e.id,
      entityType: e.entityType as PromoterEntityNode['entityType'],
      displayName: e.displayName,
      identifierType: e.identifierType,
      identifierValue: e.identifierValue,
      relationshipType: e.relationshipType,
      parentLinkId: e.parentLinkId,
      matchBasis: e.matchBasis,
      matchConfidence: e.matchConfidence as PromoterEntityNode['matchConfidence'],
    })),
  });

  const constructionDeliveryOut = analyzeConstructionDeliveryRisk({
    projectName: inv.subjectName,
    reraRegistrationNo: inv.reraNumber,
    ...(payload.constructionDelivery || {}),
  });

  const planningRegulatoryOut = analyzePlanningRegulatoryRisk({
    jurisdictionAuthority: payload.planningRegulatory?.jurisdictionAuthority || 'AUDA',
    ...(payload.planningRegulatory || {}),
  });

  const allFindings = [
    ...titleOut.findings,
    ...litigationFindings,
    ...reraFindings,
    ...financialFindings,
    ...promoterFindings,
    ...constructionDeliveryOut.findings,
    ...planningRegulatoryOut.findings,
  ];

  const score = computeUnifiedRiskScore({
    findings: allFindings,
    categoryDataPresence: {
      title: allTitleRecords.length > 0,
      litigation: allLitCases.length > 0,
      reraCompliance: Boolean(inv.reraNumber),
      financialAnomaly: allFinPeriods.length > 0,
      promoterIntegrity: Boolean(inv.companyCin || inv.developerName || inv.promoterName),
    },
    missingDocuments: titleOut.missingDocuments,
  });

  const canonicalEntity = resolveCanonicalEntity({
    propertyId: inv.id,
    projectName: inv.subjectName,
    reraRegistrationNo: inv.reraNumber ?? undefined,
    locality: inv.locality,
    city: inv.city,
    surveyOrFpNumber: inv.surveyNumbers[0] ?? undefined,
  });

  const sixDimensionBuckets = {
    LEGAL_AND_TITLE: {
      findings: [...titleOut.findings, ...litigationFindings],
      hasAnyData: allTitleRecords.length > 0 || allLitCases.length > 0,
    },
    RERA_COMPLIANCE: {
      findings: reraFindings,
      hasAnyData: Boolean(inv.reraNumber),
    },
    ESCROW_AND_FINANCIAL_INTEGRITY: {
      findings: financialFindings,
      hasAnyData: allFinPeriods.length > 0,
    },
    CONSTRUCTION_AND_DELIVERY: {
      findings: constructionDeliveryOut.findings,
      hasAnyData: constructionDeliveryOut.hasAnyData,
      unresolvedQuestions: constructionDeliveryOut.unresolvedQuestions,
    },
    PROMOTER_AND_DEVELOPER: {
      findings: promoterFindings,
      hasAnyData: Boolean(inv.companyCin || inv.developerName || inv.promoterName),
    },
    PLANNING_AND_REGULATORY: {
      findings: planningRegulatoryOut.findings,
      hasAnyData: planningRegulatoryOut.hasAnyData,
      unresolvedQuestions: planningRegulatoryOut.unresolvedQuestions,
    },
  };

  const sixDimensionAssessment = computeSixDimensionRiskAssessment({
    canonicalEntityKey: canonicalEntity.canonicalEntityKey,
    buckets: sixDimensionBuckets,
  });

  const riskToValuationPayload = buildRiskToValuationPayloadFromSixDimensions({
    assessment: sixDimensionAssessment,
    riskInvestigationId: inv.id,
    buckets: sixDimensionBuckets,
  });

  // Replace pending findings from prior runs while preserving human-reviewed findings
  await db.riskFinding.deleteMany({
    where: { investigationId: inv.id, reviewStatus: 'PENDING_REVIEW' },
  });

  await db.riskFinding.createMany({
    data: allFindings.map((f) => ({
      investigationId: inv.id,
      engine: f.engine,
      classification: f.classification,
      severity: f.severity,
      isCriticalOverride: f.isCriticalOverride,
      title: f.title,
      description: f.description,
      calculationJson: f.calculation ? (f.calculation as unknown as object) : undefined,
      evidenceDocumentId: f.evidenceDocumentId || null,
      evidencePageNumber: f.evidencePageNumber ?? null,
      evidenceExcerpt: f.evidenceExcerpt || null,
      sourceUrl: f.sourceUrl || null,
      retrievedAt: new Date(),
      confidence: f.confidence,
      requiredVerification: f.requiredVerification,
    })),
  });

  const nextVersion = (inv.scoreSnapshots[0]?.version || 0) + 1;
  const snapshot = await db.riskScoreSnapshot.create({
    data: {
      investigationId: inv.id,
      version: nextVersion,
      weightsJson: score.weights as unknown as object,
      titleScore: score.categoryScores.title,
      litigationScore: score.categoryScores.litigation,
      reraScore: score.categoryScores.reraCompliance,
      financialScore: score.categoryScores.financialAnomaly,
      promoterScore: score.categoryScores.promoterIntegrity,
      weightedScore: score.weightedScore,
      finalScore: score.finalScore,
      riskBand: score.riskBand,
      criticalOverrideReasons: score.criticalOverrideReasons,
      evidenceStrength: score.evidenceStrength,
      dataCoveragePct: score.dataCoveragePct,
      missingDocuments: score.missingDocuments,
    },
  });

  await db.riskInvestigation.update({
    where: { id: inv.id },
    data: {
      status: 'IN_REVIEW',
      overallRiskScore: score.finalScore,
      riskBand: score.riskBand,
      criticalOverrideTriggered: score.criticalOverrideTriggered,
      dataCoveragePct: score.dataCoveragePct,
      confidenceLevel: score.confidenceLevel,
      lastAnalyzedAt: new Date(),
    },
  });

  await db.riskAuditTrail.create({
    data: {
      investigationId: inv.id,
      actorUserId: session.user.id,
      action: 'ENGINES_RUN',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: {
        scoreVersion: nextVersion,
        finalScore: score.finalScore,
        riskBand: score.riskBand,
        findingsCount: allFindings.length,
        criticalOverrideTriggered: score.criticalOverrideTriggered,
      },
    },
  });

  return NextResponse.json({
    score,
    sixDimensionAssessment,
    riskToValuationPayload,
    snapshot,
    findingsCount: allFindings.length,
    titleClearanceDisclaimer: titleOut.titleClearanceDisclaimer,
  });
}
