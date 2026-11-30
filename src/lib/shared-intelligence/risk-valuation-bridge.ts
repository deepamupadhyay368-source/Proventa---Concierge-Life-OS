/**
 * PROVENTA — Shared Intelligence Architecture: Controlled Risk-to-Valuation Bridge
 * & Unified Property Intelligence Report Builder.
 *
 * IRONCLAD INVARIANT:
 * A risk finding may influence a valuation monetary figure ONLY when its
 * documentary evidence, relevance to value, confidence, and calculation treatment
 * are explicitly documented. Unsupported percentage deductions are strictly prohibited.
 */

import type { ResolvedCanonicalEntity } from './entity-resolver';
import type { SourceReliabilityTier } from './evidence-registry';

export type RiskDimensionKey =
  | 'LEGAL_AND_TITLE'
  | 'RERA_COMPLIANCE'
  | 'ESCROW_AND_FINANCIAL_INTEGRITY'
  | 'CONSTRUCTION_AND_DELIVERY'
  | 'PROMOTER_AND_DEVELOPER'
  | 'PLANNING_AND_REGULATORY';

export interface DocumentedRiskToValuationItem {
  findingId: string;
  dimension: RiskDimensionKey;
  severity: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  summary: string;
  evidenceReference: string;
  sourceReliability: SourceReliabilityTier;
  relevanceToValue: string;
  /** Populate ONLY when backed by documented monetary liability or verified remediation estimate */
  quantifiedExposureRupees: number | null;
  treatmentFormula: string | null;
  dateLastCheckedIso: string;
  requiresHumanReview: boolean;
}

export interface RiskToValuationBridgePayload {
  canonicalEntityKey: string;
  riskInvestigationId: string | null;
  overallRiskBand: 'LOW' | 'MODERATE' | 'ELEVATED' | 'HIGH' | 'CRITICAL' | 'INSUFFICIENT_DATA';
  criticalOverrideTriggered: boolean;
  items: DocumentedRiskToValuationItem[];
  generatedAtIso: string;
}

export interface ControlledRiskValuationEffect {
  canonicalEntityKey: string;
  unadjustedMarketValueRupees: number | null;
  documentedQuantifiedExposures: Array<{
    findingId: string;
    dimension: RiskDimensionKey;
    title: string;
    amountRupees: number;
    evidenceReference: string;
    relevanceToValue: string;
    treatmentFormula: string;
  }>;
  qualitativeOnlyFindings: Array<{
    findingId: string;
    dimension: RiskDimensionKey;
    severity: string;
    title: string;
    reasonNotQuantified: string;
  }>;
  totalDocumentedExposureRupees: number | null;
  riskAdjustedIndicativeValueRupees: number | null;
  arbitraryPercentageDeductionApplied: false; // Compile-time & runtime invariant
  escalationRequired: boolean;
  humanReviewChecklist: string[];
}

export function evaluateControlledRiskToValuation(params: {
  unadjustedMarketValueRupees: number | null;
  payload: RiskToValuationBridgePayload;
}): ControlledRiskValuationEffect {
  const { unadjustedMarketValueRupees, payload } = params;

  const documentedQuantifiedExposures: ControlledRiskValuationEffect['documentedQuantifiedExposures'] = [];
  const qualitativeOnlyFindings: ControlledRiskValuationEffect['qualitativeOnlyFindings'] = [];
  const checklist = new Set<string>();

  for (const item of payload.items) {
    const hasCompleteDocumentaryTreatment =
      item.quantifiedExposureRupees !== null &&
      Number.isFinite(item.quantifiedExposureRupees) &&
      item.quantifiedExposureRupees > 0 &&
      item.evidenceReference.trim().length > 0 &&
      item.relevanceToValue.trim().length > 0 &&
      Boolean(item.treatmentFormula && item.treatmentFormula.trim().length > 0) &&
      item.confidence !== 'LOW';

    if (hasCompleteDocumentaryTreatment) {
      documentedQuantifiedExposures.push({
        findingId: item.findingId,
        dimension: item.dimension,
        title: item.title,
        amountRupees: Math.round(item.quantifiedExposureRupees!),
        evidenceReference: item.evidenceReference,
        relevanceToValue: item.relevanceToValue,
        treatmentFormula: item.treatmentFormula!,
      });
    } else {
      qualitativeOnlyFindings.push({
        findingId: item.findingId,
        dimension: item.dimension,
        severity: item.severity,
        title: item.title,
        reasonNotQuantified:
          item.quantifiedExposureRupees && item.confidence === 'LOW'
            ? 'Confidence is LOW; retained as qualitative warning rather than deducting from value.'
            : 'No verified documentary monetary exposure formula supplied; arbitrary percentage deduction prohibited.',
      });
    }

    if (item.requiresHumanReview || item.severity === 'CRITICAL' || item.severity === 'HIGH') {
      checklist.add(`[${item.dimension}] Verify ${item.title} (Evidence: ${item.evidenceReference || 'Pending'}).`);
    }
  }

  const totalDocumentedExposureRupees =
    documentedQuantifiedExposures.length > 0
      ? documentedQuantifiedExposures.reduce((sum, x) => sum + x.amountRupees, 0)
      : null;

  const riskAdjustedIndicativeValueRupees =
    unadjustedMarketValueRupees !== null && totalDocumentedExposureRupees !== null
      ? Math.max(0, Math.round(unadjustedMarketValueRupees - totalDocumentedExposureRupees))
      : null;

  return {
    canonicalEntityKey: payload.canonicalEntityKey,
    unadjustedMarketValueRupees,
    documentedQuantifiedExposures,
    qualitativeOnlyFindings,
    totalDocumentedExposureRupees,
    riskAdjustedIndicativeValueRupees,
    arbitraryPercentageDeductionApplied: false,
    escalationRequired:
      payload.criticalOverrideTriggered ||
      payload.overallRiskBand === 'CRITICAL' ||
      payload.items.some((i) => i.severity === 'CRITICAL'),
    humanReviewChecklist: Array.from(checklist),
  };
}

export interface UnifiedPropertyIntelligenceReport {
  reportVersion: string;
  generatedAtIso: string;
  entity: ResolvedCanonicalEntity;
  valuationSummary: {
    marketValueRupees: number | null;
    rentalValueMonthlyRupees: number | null;
    investmentValueRupees: number | null;
    avmBenchmarkRupees: number | null;
    avmIndependentlyIdentified: true;
  };
  constructionQualitySummary: {
    overallEvidenceCoveragePct: number;
    installedStructuralProofEstablished: boolean;
    unverifiedClaimCount: number;
  } | null;
  riskSummary: {
    overallRiskBand: RiskToValuationBridgePayload['overallRiskBand'];
    criticalOverrideTriggered: boolean;
    dimensionCountEvaluated: number;
  } | null;
  riskAdjustedAssessment: ControlledRiskValuationEffect | null;
  disclaimers: string[];
}

export function buildUnifiedPropertyIntelligenceReport(params: {
  entity: ResolvedCanonicalEntity;
  valuationSummary: Omit<UnifiedPropertyIntelligenceReport['valuationSummary'], 'avmIndependentlyIdentified'>;
  constructionQualitySummary: UnifiedPropertyIntelligenceReport['constructionQualitySummary'];
  riskSummary: UnifiedPropertyIntelligenceReport['riskSummary'];
  riskBridgePayload: RiskToValuationBridgePayload | null;
}): UnifiedPropertyIntelligenceReport {
  const riskAdjustedAssessment = params.riskBridgePayload
    ? evaluateControlledRiskToValuation({
        unadjustedMarketValueRupees: params.valuationSummary.marketValueRupees,
        payload: params.riskBridgePayload,
      })
    : null;

  return {
    reportVersion: 'PROVENTA-UNIFIED-INTEL-2.0',
    generatedAtIso: new Date().toISOString(),
    entity: params.entity,
    valuationSummary: {
      ...params.valuationSummary,
      avmBenchmarkRupees: params.valuationSummary.avmBenchmarkRupees,
      avmIndependentlyIdentified: true,
    },
    constructionQualitySummary: params.constructionQualitySummary,
    riskSummary: params.riskSummary,
    riskAdjustedAssessment,
    disclaimers: [
      'AVM predictions (where available) are independently identified and never silently replace deterministic valuation methodologies.',
      'Risk findings influence monetary valuation figures only where verified documentary exposure, relevance, and formula are explicitly recorded.',
      'Absence of adverse public records does not establish legally clear title; independent legal title search and site verification remain mandatory.',
    ],
  };
}
