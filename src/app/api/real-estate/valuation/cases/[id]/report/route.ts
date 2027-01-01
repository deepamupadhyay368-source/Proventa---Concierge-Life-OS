import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import {
  buildRateLimitHeaders,
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';
import { buildValuationIntelligencePdf } from '@/lib/valuation-intelligence/report-builder';
import { classifyValuationSector, type ValuationSector } from '@/lib/valuation-intelligence/sector-valuation-profiles';
import { VALUATION_STATUTORY_DISCLAIMER, type AssetCategory, type MethodResultSummary, type ValuationMethodCode, type MethodSelectionStatus } from '@/lib/valuation-intelligence/types';
import type { FullValuationOutputs } from '@/lib/valuation-intelligence/reconciliation-engine';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimitAsync(`val-report:${session.user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for report generation.' },
      { status: 429, headers: buildRateLimitHeaders(rl) }
    );
  }

  const { id } = await context.params;
  const valCase = await db.valuationCase.findUnique({
    where: { id },
    include: {
      areaSpecs: true,
      methodOutputs: true,
      reconciliations: { orderBy: { versionNumber: 'desc' }, take: 1 },
      reviewerAmendments: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  if (!valCase) {
    return NextResponse.json({ error: 'Valuation case not found.' }, { status: 404 });
  }
  if (valCase.ownerUserId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden: cross-tenant report generation denied.' }, { status: 403 });
  }

  const latestRec = valCase.reconciliations[0];
  if (!latestRec) {
    return NextResponse.json(
      { error: 'Please evaluate the valuation case before generating a PDF report.' },
      { status: 400 }
    );
  }

  const methodSummaries: MethodResultSummary[] = valCase.methodOutputs.map((m) => ({
    method: m.method as ValuationMethodCode,
    selectionStatus: m.selectionStatus as MethodSelectionStatus,
    selectionRationale: m.selectionRationale,
    indicatedValuePaise: m.indicatedValuePaise,
    rangeMinPaise: m.rangeMinPaise,
    rangeMaxPaise: m.rangeMaxPaise,
    unitRatePaise: m.unitRatePaise,
    unitRateBasis: m.unitRateBasis,
    evidenceScore: m.evidenceScore,
    assumptions: Array.isArray(m.assumptionsJson) ? (m.assumptionsJson as string[]) : [],
    limitations: Array.isArray(m.limitationsJson) ? (m.limitationsJson as string[]) : [],
    calculationTrace: (m.calculationTraceJson as Record<string, unknown>) ?? {},
  }));

  const parsePaise = (v: unknown): bigint | null => {
    if (v === null || v === undefined) return null;
    try {
      return BigInt(String(v));
    } catch {
      return null;
    }
  };

  const rawMarket = (latestRec.marketOutputJson ?? {}) as Record<string, unknown>;
  const rawRental = (latestRec.rentalOutputJson ?? {}) as Record<string, unknown>;
  const rawInv = (latestRec.investmentOutputJson ?? {}) as Record<string, unknown>;
  const rawRisk = (latestRec.riskAdjustedOutputJson ?? {}) as Record<string, unknown>;
  const rawConf = (latestRec.confidenceJson ?? {}) as Record<string, unknown>;
  const rawTwelve = (latestRec.twelveFactorJson ?? {}) as Record<string, unknown>;

  const outputs: FullValuationOutputs = {
    reconciliation: {
      weights: Array.isArray(latestRec.weightsJson)
        ? (latestRec.weightsJson as Array<Record<string, unknown>>).map((w) => ({
            method: w.method as ValuationMethodCode,
            weightPct: Number(w.weightPct ?? 0),
            indicatedValuePaise: parsePaise(w.indicatedValuePaise) ?? BigInt(0),
            evidenceScore: Number(w.evidenceScore ?? 0),
            rationale: String(w.rationale ?? ''),
          }))
        : [],
      singleApproachReliance: latestRec.singleApproachReliance,
      singleApproachNote: latestRec.singleApproachNote,
      interMethodVariancePct: latestRec.interMethodVariancePct,
      varianceWarning: latestRec.varianceWarning,
    },
    marketValueOutput: {
      estimatedMarketValuePaise: parsePaise(rawMarket.estimatedMarketValuePaise),
      rangeMinPaise: parsePaise(rawMarket.rangeMinPaise),
      rangeMaxPaise: parsePaise(rawMarket.rangeMaxPaise),
      unitRatePaise: parsePaise(rawMarket.unitRatePaise),
      unitRateBasis: String(rawMarket.unitRateBasis ?? 'INR per sq.ft'),
      applicableMethods: (rawMarket.applicableMethods as ValuationMethodCode[]) ?? [],
      jantriReferencePaise: parsePaise(rawMarket.jantriReferencePaise),
      jantriDisclaimer: String(rawMarket.jantriDisclaimer ?? ''),
      confidenceLabel: (valCase.confidenceLabel as FullValuationOutputs['evidenceConfidence']['label']) ?? 'INSUFFICIENT_EVIDENCE',
      limitations: (rawMarket.limitations as string[]) ?? [],
    },
    rentalValueOutput: {
      estimatedMonthlyRentPaise: parsePaise(rawRental.estimatedMonthlyRentPaise),
      annualRentalIncomePaise: parsePaise(rawRental.annualRentalIncomePaise),
      grossRentalYieldPct: (rawRental.grossRentalYieldPct as number | null) ?? null,
      netRentalYieldPct: (rawRental.netRentalYieldPct as number | null) ?? null,
      vacancyAssumptionPct: (rawRental.vacancyAssumptionPct as number | null) ?? null,
      rentEvidenceSource: String(rawRental.rentEvidenceSource ?? 'NOT_PROVIDED'),
      rentalConfidence: (rawRental.rentalConfidence as FullValuationOutputs['evidenceConfidence']['label']) ?? 'INSUFFICIENT_EVIDENCE',
      disclaimer: String(rawRental.disclaimer ?? ''),
    },
    investmentValueOutput: {
      label: 'INVESTOR_SPECIFIC_VALUE_NOT_UNIVERSAL_MARKET_VALUE',
      investorAcquisitionValuePaise: parsePaise(rawInv.investorAcquisitionValuePaise),
      baseNpvPaise: parsePaise(rawInv.baseNpvPaise),
      basePropertyIrrPct: (rawInv.basePropertyIrrPct as number | null) ?? null,
      baseLeveragedEquityIrrPct: (rawInv.baseLeveragedEquityIrrPct as number | null) ?? null,
      baseTerminalValuePaise: parsePaise(rawInv.baseTerminalValuePaise),
      holdingPeriodYears: (rawInv.holdingPeriodYears as number | null) ?? null,
      scenariosCount: Number(rawInv.scenariosCount ?? 0),
      disclaimer: String(rawInv.disclaimer ?? ''),
    },
    riskAdjustedOutput: {
      unadjustedMarketValuePaise: parsePaise(rawRisk.unadjustedMarketValuePaise),
      identifiedRiskIndicators: (rawRisk.identifiedRiskIndicators as FullValuationOutputs['riskAdjustedOutput']['identifiedRiskIndicators']) ?? [],
      criticalUnresolvedIssues: (rawRisk.criticalUnresolvedIssues as FullValuationOutputs['riskAdjustedOutput']['criticalUnresolvedIssues']) ?? [],
      quantifiedFinancialExposurePaise: parsePaise(rawRisk.quantifiedFinancialExposurePaise),
      quantifiedExposureBreakdown: Array.isArray(rawRisk.quantifiedExposureBreakdown)
        ? (rawRisk.quantifiedExposureBreakdown as FullValuationOutputs['riskAdjustedOutput']['quantifiedExposureBreakdown']).map((item) => ({
            ...item,
            amountPaise: parsePaise(item?.amountPaise) ?? BigInt(0),
          }))
        : [],
      riskAdjustedIndicativeScenarioPaise: parsePaise(rawRisk.riskAdjustedIndicativeScenarioPaise),
      qualitativeAssessmentSummary: String(rawRisk.qualitativeAssessmentSummary ?? ''),
      arbitraryDeductionApplied: false,
      evidenceConfidence: (valCase.confidenceLabel as FullValuationOutputs['evidenceConfidence']['label']) ?? 'INSUFFICIENT_EVIDENCE',
      requiredProfessionalVerification: (rawRisk.requiredProfessionalVerification as string[]) ?? [],
    },
    twelveFactorSummary: {
      sector:
        rawTwelve.sector === 'RESIDENTIAL' ||
        rawTwelve.sector === 'COMMERCIAL' ||
        rawTwelve.sector === 'INDUSTRIAL' ||
        rawTwelve.sector === 'LAND_OR_SPECIALISED'
          ? (rawTwelve.sector as ValuationSector)
          : classifyValuationSector(valCase.assetCategory as AssetCategory),
      factors: Array.isArray(rawTwelve.factors)
        ? (rawTwelve.factors as FullValuationOutputs['twelveFactorSummary']['factors'])
        : [],
      valueDriverCompositeScore:
        typeof rawTwelve.valueDriverCompositeScore === 'number'
          ? rawTwelve.valueDriverCompositeScore
          : null,
      sectorWeightedCompositeScore:
        typeof rawTwelve.sectorWeightedCompositeScore === 'number'
          ? rawTwelve.sectorWeightedCompositeScore
          : null,
      assessedDriversCount: Number(rawTwelve.assessedDriversCount ?? 0),
      totalValueDriversCount: Number(rawTwelve.totalValueDriversCount ?? 11),
      legalRiskStatus: String(rawTwelve.legalRiskStatus ?? 'PENDING_VERIFICATION'),
      infrastructureValuationGuardNote: String(rawTwelve.infrastructureValuationGuardNote ?? ''),
    },
    evidenceConfidence: {
      label: (valCase.confidenceLabel as FullValuationOutputs['evidenceConfidence']['label']) ?? 'INSUFFICIENT_EVIDENCE',
      compositeEvidenceScore: Number(rawConf.compositeEvidenceScore ?? 0),
      usableComparablesCount: Number(rawConf.usableComparablesCount ?? 0),
      verifiedTransactionsCount: Number(rawConf.verifiedTransactionsCount ?? 0),
      sourcesSearchedCount: Number(rawConf.sourcesSearchedCount ?? 0),
      sourcesUnavailableCount: Number(rawConf.sourcesUnavailableCount ?? 0),
      lastDataRefreshIso: String(rawConf.lastDataRefreshIso ?? new Date().toISOString()),
      missingInformation: (rawConf.missingInformation as string[]) ?? [],
      limitations: (rawConf.limitations as string[]) ?? [],
    },
  };

  const area = valCase.areaSpecs[0];
  const areaSummary = area
    ? `${area.originalValue} ${area.originalUnit} (${area.areaDefinition} = ${area.standardisedSqFt} sq.ft)`
    : 'Not Specified';

  const latestAmend = valCase.reviewerAmendments[0];
  const reviewerSummary = latestAmend
    ? `${latestAmend.action} by ${latestAmend.reviewerEmail || latestAmend.reviewerUserId} (${latestAmend.reviewerRole}): ${latestAmend.reason}`
    : null;

  const { pdfBase64, sha256, pageCount } = buildValuationIntelligencePdf({
    referenceCode: valCase.referenceCode,
    propertyTitle: valCase.propertyTitle,
    assetCategory: valCase.assetCategory,
    valuationPurpose: valCase.valuationPurpose,
    locality: valCase.locality,
    city: valCase.city,
    state: valCase.state,
    areaSummary,
    methodologyVersion: valCase.methodologyVersion,
    reportVersion: latestRec.versionNumber,
    reviewerSummary,
    methodResults: methodSummaries,
    outputs,
  });

  const reportRef = `${valCase.referenceCode}-RPT-V${latestRec.versionNumber}-${Math.floor(1000 + Math.random() * 9000)}`;
  const persisted = await db.realEstateReport.create({
    data: {
      reportReference: reportRef,
      ownerUserId: session.user.id,
      reportType: 'PROPERTY_VALUATION',
      subjectTitle: `Valuation Intelligence — ${valCase.propertyTitle}`,
      geography: `${valCase.locality}, ${valCase.city}, ${valCase.state}`,
      metricsJson: (latestRec.marketOutputJson ?? {}) as object,
      methodology: `PROVENTA Multi-Method Valuation Engine (${valCase.methodologyVersion})`,
      dataSources: ['PROVENTA Registry', 'Gujarat Jantri (Guidance Only)', 'GujRERA', 'CPWD/Gujarat SOR', 'User Evidence'],
      confidenceLevel: valCase.confidenceLabel,
      assumptions: ['Automated multi-method estimate; see full PDF for per-engine trace and reconciliation weights.'],
      limitations: ['Not a certified, statutory, or bank-approved valuation.'],
      nonCertifiedDisclaimer: VALUATION_STATUTORY_DISCLAIMER,
      pdfBase64,
      sha256Checksum: sha256,
      pageCount,
    },
  });

  await db.valuationAuditEvent.create({
    data: {
      caseId: valCase.id,
      actorUserId: session.user.id,
      action: 'REPORT_GENERATED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: { reportId: persisted.id, reportReference: reportRef, sha256, pageCount },
    },
  });

  return NextResponse.json(
    {
      reportId: persisted.id,
      reportReference: reportRef,
      sha256,
      pageCount,
      downloadUrl: `/api/real-estate/reports/${persisted.id}/download`,
    },
    { status: 201 }
  );
}
