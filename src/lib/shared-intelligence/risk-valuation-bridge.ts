/**
 * PROVENTA — Shared Intelligence Architecture: Controlled Risk-to-Valuation Bridge
 * & Unified Property Intelligence Report Builder (Canonical Contract v2.0.0).
 *
 * IRONCLAD INVARIANTS:
 * 1. A risk finding may influence a valuation monetary figure ONLY when its
 *    documentary evidence, relevance to value, confidence, freshness, and
 *    calculation treatment are explicitly documented.
 * 2. Unsupported percentage deductions are strictly prohibited (`arbitraryPercentageDeductionApplied: false`).
 * 3. Stale evidence (> maxEvidenceAgeDays, default 90 days) is explicitly flagged
 *    and NEVER silently applied as a current monetary deduction without re-verification.
 */

import { z } from 'zod';
import type { ResolvedCanonicalEntity } from './entity-resolver';
import type { SourceReliabilityTier } from './evidence-registry';

export const SHARED_INTELLIGENCE_CONTRACT_VERSION = '2.0.0' as const;
export const DEFAULT_MAX_EVIDENCE_AGE_DAYS = 90;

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
  contractVersion?: string;
  canonicalEntityKey: string;
  riskInvestigationId: string | null;
  overallRiskBand: 'LOW' | 'MODERATE' | 'ELEVATED' | 'HIGH' | 'CRITICAL' | 'INSUFFICIENT_DATA';
  criticalOverrideTriggered: boolean;
  items: DocumentedRiskToValuationItem[];
  generatedAtIso: string;
}

const riskItemSchema = z.object({
  findingId: z.string().min(1),
  dimension: z.enum([
    'LEGAL_AND_TITLE',
    'RERA_COMPLIANCE',
    'ESCROW_AND_FINANCIAL_INTEGRITY',
    'CONSTRUCTION_AND_DELIVERY',
    'PROMOTER_AND_DEVELOPER',
    'PLANNING_AND_REGULATORY',
  ]),
  severity: z.enum(['LOW', 'MODERATE', 'HIGH', 'CRITICAL']),
  confidence: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  title: z.string().min(2),
  summary: z.string().min(2),
  evidenceReference: z.string(),
  sourceReliability: z.enum([
    'TIER_1_OFFICIAL_REGISTRY',
    'TIER_2_AUDITED_DISCLOSURE',
    'TIER_3_INDEPENDENT_LAB_OR_INSPECTION',
    'TIER_4_DEVELOPER_DECLARED',
    'TIER_5_MARKET_LISTING_ASKING',
    'TIER_6_UNVERIFIED_OR_UNKNOWN',
  ]),
  relevanceToValue: z.string(),
  quantifiedExposureRupees: z.number().finite().nullable(),
  treatmentFormula: z.string().nullable(),
  dateLastCheckedIso: z.string().min(8),
  requiresHumanReview: z.boolean(),
});

export const riskToValuationPayloadSchema = z.object({
  contractVersion: z.string().optional(),
  canonicalEntityKey: z.string().min(4),
  riskInvestigationId: z.string().nullable(),
  overallRiskBand: z.enum(['LOW', 'MODERATE', 'ELEVATED', 'HIGH', 'CRITICAL', 'INSUFFICIENT_DATA']),
  criticalOverrideTriggered: z.boolean(),
  items: z.array(riskItemSchema),
  generatedAtIso: z.string().min(8),
});

export function validateRiskToValuationPayload(payload: unknown): {
  valid: boolean;
  data?: RiskToValuationBridgePayload;
  errors: string[];
} {
  const parsed = riskToValuationPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    };
  }
  return { valid: true, data: parsed.data, errors: [] };
}

export interface ControlledRiskValuationEffect {
  contractVersion: typeof SHARED_INTELLIGENCE_CONTRACT_VERSION;
  canonicalEntityKey: string;
  referenceDateIso: string;
  maxEvidenceAgeDays: number;
  unadjustedMarketValueRupees: number | null;
  documentedQuantifiedExposures: Array<{
    findingId: string;
    dimension: RiskDimensionKey;
    title: string;
    amountRupees: number;
    evidenceReference: string;
    relevanceToValue: string;
    treatmentFormula: string;
    ageDays: number;
    isStale: false;
  }>;
  qualitativeOnlyFindings: Array<{
    findingId: string;
    dimension: RiskDimensionKey;
    severity: string;
    title: string;
    ageDays: number | null;
    isStale: boolean;
    reasonNotQuantified: string;
  }>;
  staleEvidenceWarnings: Array<{
    findingId: string;
    title: string;
    dateLastCheckedIso: string;
    ageDays: number;
    warning: string;
  }>;
  auditExplanation: string[];
  totalDocumentedExposureRupees: number | null;
  riskAdjustedIndicativeValueRupees: number | null;
  arbitraryPercentageDeductionApplied: false; // Compile-time & runtime invariant
  escalationRequired: boolean;
  humanReviewChecklist: string[];
}

export function evaluateControlledRiskToValuation(params: {
  unadjustedMarketValueRupees: number | null;
  payload: RiskToValuationBridgePayload;
  referenceDateIso?: string;
  maxEvidenceAgeDays?: number;
}): ControlledRiskValuationEffect {
  const { unadjustedMarketValueRupees, payload } = params;
  const referenceDateIso = params.referenceDateIso || new Date().toISOString();
  const refMs = Date.parse(referenceDateIso);
  const maxEvidenceAgeDays = params.maxEvidenceAgeDays ?? DEFAULT_MAX_EVIDENCE_AGE_DAYS;

  const documentedQuantifiedExposures: ControlledRiskValuationEffect['documentedQuantifiedExposures'] = [];
  const qualitativeOnlyFindings: ControlledRiskValuationEffect['qualitativeOnlyFindings'] = [];
  const staleEvidenceWarnings: ControlledRiskValuationEffect['staleEvidenceWarnings'] = [];
  const auditExplanation: string[] = [];
  const checklist = new Set<string>();

  for (const item of payload.items) {
    const checkedMs = Date.parse(item.dateLastCheckedIso);
    const ageDays = Number.isNaN(checkedMs) || Number.isNaN(refMs)
      ? null
      : Math.max(0, Math.floor((refMs - checkedMs) / (1000 * 60 * 60 * 24)));
    const isStale = ageDays === null || ageDays > maxEvidenceAgeDays;

    if (isStale) {
      staleEvidenceWarnings.push({
        findingId: item.findingId,
        title: item.title,
        dateLastCheckedIso: item.dateLastCheckedIso,
        ageDays: ageDays ?? -1,
        warning:
          ageDays === null
            ? `Invalid or unparseable evidence check date (${item.dateLastCheckedIso}); re-verification required.`
            : `Evidence is stale (${ageDays} days old > ${maxEvidenceAgeDays}-day freshness threshold); excluded from automatic monetary deduction until refreshed.`,
      });
    }

    const isReliableSource =
      item.sourceReliability === 'TIER_1_OFFICIAL_REGISTRY' ||
      item.sourceReliability === 'TIER_2_AUDITED_DISCLOSURE' ||
      item.sourceReliability === 'TIER_3_INDEPENDENT_LAB_OR_INSPECTION';

    const hasCompleteDocumentaryTreatment =
      !isStale &&
      isReliableSource &&
      item.quantifiedExposureRupees !== null &&
      Number.isFinite(item.quantifiedExposureRupees) &&
      item.quantifiedExposureRupees > 0 &&
      item.evidenceReference.trim().length > 0 &&
      item.relevanceToValue.trim().length > 0 &&
      Boolean(item.treatmentFormula && item.treatmentFormula.trim().length > 0) &&
      item.confidence !== 'LOW';

    if (hasCompleteDocumentaryTreatment) {
      const amountRupees = Math.round(item.quantifiedExposureRupees!);
      documentedQuantifiedExposures.push({
        findingId: item.findingId,
        dimension: item.dimension,
        title: item.title,
        amountRupees,
        evidenceReference: item.evidenceReference,
        relevanceToValue: item.relevanceToValue,
        treatmentFormula: item.treatmentFormula!,
        ageDays: ageDays!,
        isStale: false,
      });
      auditExplanation.push(
        `APPLIED [${item.findingId}/${item.dimension}]: Deducted documented INR ${amountRupees.toLocaleString('en-IN')} based on ${item.evidenceReference} (${item.sourceReliability}, ${ageDays}d old). Formula: ${item.treatmentFormula}.`
      );
    } else {
      let reason: string;
      if (isStale && item.quantifiedExposureRupees) {
        reason = `Evidence is stale (${ageDays ?? 'unknown'} days old > ${maxEvidenceAgeDays}d limit); retained as qualitative warning until refreshed.`;
      } else if (!isReliableSource && item.quantifiedExposureRupees) {
        reason = `Source reliability (${item.sourceReliability}) is insufficient for monetary adjustment; retained qualitatively.`;
      } else if (item.quantifiedExposureRupees && item.confidence === 'LOW') {
        reason = 'Confidence is LOW; retained as qualitative warning rather than deducting from value.';
      } else {
        reason = 'No verified documentary monetary exposure formula supplied; arbitrary percentage deduction prohibited.';
      }

      qualitativeOnlyFindings.push({
        findingId: item.findingId,
        dimension: item.dimension,
        severity: item.severity,
        title: item.title,
        ageDays,
        isStale,
        reasonNotQuantified: reason,
      });
      auditExplanation.push(`QUALITATIVE_ONLY [${item.findingId}/${item.dimension}]: ${reason}`);
    }

    if (item.requiresHumanReview || isStale || item.severity === 'CRITICAL' || item.severity === 'HIGH') {
      checklist.add(
        `[${item.dimension}] Verify ${item.title} (Evidence: ${item.evidenceReference || 'Pending'}${isStale ? ', STALE' : ''}).`
      );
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
    contractVersion: SHARED_INTELLIGENCE_CONTRACT_VERSION,
    canonicalEntityKey: payload.canonicalEntityKey,
    referenceDateIso,
    maxEvidenceAgeDays,
    unadjustedMarketValueRupees,
    documentedQuantifiedExposures,
    qualitativeOnlyFindings,
    staleEvidenceWarnings,
    auditExplanation,
    totalDocumentedExposureRupees,
    riskAdjustedIndicativeValueRupees,
    arbitraryPercentageDeductionApplied: false,
    escalationRequired:
      payload.criticalOverrideTriggered ||
      payload.overallRiskBand === 'CRITICAL' ||
      payload.items.some((i) => i.severity === 'CRITICAL') ||
      staleEvidenceWarnings.length > 0,
    humanReviewChecklist: Array.from(checklist),
  };
}

export interface UnifiedPropertyIntelligenceReport {
  reportVersion: string;
  contractVersion: typeof SHARED_INTELLIGENCE_CONTRACT_VERSION;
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
  referenceDateIso?: string;
}): UnifiedPropertyIntelligenceReport {
  const riskAdjustedAssessment = params.riskBridgePayload
    ? evaluateControlledRiskToValuation({
        unadjustedMarketValueRupees: params.valuationSummary.marketValueRupees,
        payload: params.riskBridgePayload,
        referenceDateIso: params.referenceDateIso,
      })
    : null;

  return {
    reportVersion: 'PROVENTA-UNIFIED-INTEL-2.0',
    contractVersion: SHARED_INTELLIGENCE_CONTRACT_VERSION,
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
      'Risk findings influence monetary valuation figures only where fresh, reliable, verified documentary exposure, relevance, and formula are explicitly recorded.',
      'Absence of adverse public records does not establish legally clear title; independent legal title search and site verification remain mandatory.',
    ],
  };
}
