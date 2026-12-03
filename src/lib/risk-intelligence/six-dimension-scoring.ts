/**
 * PROVENTA — 6-Dimension Independently Explainable Risk Scoring & Escrow Integrity Engine
 * (Workstream B — Requirements 3B, 3D & 4)
 *
 * Produces all 6 independently explainable risk dimensions:
 *   1. LEGAL_AND_TITLE
 *   2. RERA_COMPLIANCE
 *   3. ESCROW_AND_FINANCIAL_INTEGRITY
 *   4. CONSTRUCTION_AND_DELIVERY
 *   5. PROMOTER_AND_DEVELOPER
 *   6. PLANNING_AND_REGULATORY
 *
 * Every dimension explicitly records:
 *   - score (0-100 or null when evidence is unavailable; missing data NEVER = low risk)
 *   - severity, confidence, evidenceReferences, sourceReferences
 *   - dateLastCheckedIso
 *   - unresolvedQuestions, escalationReasons, humanReviewRequirements
 *
 * IRONCLAD ESCROW & VALUATION INVARIANTS:
 *   - Escrow anomalies NEVER assert proven diversion or fraud (`isProvenDiversion: false`).
 *   - Public RERA filings cannot independently establish live bank balances.
 *   - Risk findings NEVER apply unsupported percentage deductions to valuation.
 */

import { SEVERITY_POINTS, type GeneratedRiskFinding, type RiskBand, type RiskConfidence, type RiskSeverity } from './types';
import type {
  DocumentedRiskToValuationItem,
  RiskDimensionKey,
  RiskToValuationBridgePayload,
} from '@/lib/shared-intelligence/risk-valuation-bridge';

export interface DimensionRiskEvaluation {
  dimension: RiskDimensionKey;
  label: string;
  score: number | null;
  severity: RiskSeverity | 'INSUFFICIENT_DATA';
  confidence: RiskConfidence | 'INSUFFICIENT_DATA';
  findingCount: number;
  criticalOverrideTriggered: boolean;
  evidenceReferences: string[];
  sourceReferences: string[];
  dateLastCheckedIso: string;
  unresolvedQuestions: string[];
  escalationReasons: string[];
  humanReviewRequirements: string[];
}

export interface EscrowAnomalyDisclosure {
  anomalyDetected: boolean;
  isProvenDiversion: false; // Compile-time & runtime invariant
  publicFilingsCannotProveLiveBankBalance: true; // Compile-time & runtime invariant
  disclosureStatement: string;
}

export interface SixDimensionRiskAssessment {
  canonicalEntityKey: string;
  assessedAtIso: string;
  dimensions: Record<RiskDimensionKey, DimensionRiskEvaluation>;
  overallScore: number;
  overallRiskBand: RiskBand;
  criticalOverrideTriggered: boolean;
  criticalOverrideReasons: string[];
  dataCoveragePct: number;
  escrowIntegrityDisclosure: EscrowAnomalyDisclosure;
  titleClearanceDisclaimer: string;
}

const DIMENSION_LABELS: Record<RiskDimensionKey, string> = {
  LEGAL_AND_TITLE: 'Legal & Title Risk',
  RERA_COMPLIANCE: 'RERA Compliance Risk',
  ESCROW_AND_FINANCIAL_INTEGRITY: 'Escrow & Financial-Integrity Risk',
  CONSTRUCTION_AND_DELIVERY: 'Construction & Delivery Risk',
  PROMOTER_AND_DEVELOPER: 'Promoter & Developer Risk',
  PLANNING_AND_REGULATORY: 'Planning & Regulatory Risk',
};

const DIMENSION_WEIGHTS: Record<RiskDimensionKey, number> = {
  LEGAL_AND_TITLE: 0.25,
  RERA_COMPLIANCE: 0.15,
  ESCROW_AND_FINANCIAL_INTEGRITY: 0.20,
  CONSTRUCTION_AND_DELIVERY: 0.15,
  PROMOTER_AND_DEVELOPER: 0.10,
  PLANNING_AND_REGULATORY: 0.15,
};

function severityFromScore(score: number): RiskSeverity {
  if (score >= 80) return 'CRITICAL';
  if (score >= 60) return 'HIGH';
  if (score >= 40) return 'ELEVATED';
  if (score >= 20) return 'MODERATE';
  return 'LOW';
}

function bandFromScore(score: number): RiskBand {
  if (score >= 80) return 'CRITICAL';
  if (score >= 60) return 'HIGH';
  if (score >= 40) return 'ELEVATED';
  if (score >= 20) return 'MODERATE';
  return 'LOWER';
}

export interface DimensionInputBucket {
  findings: GeneratedRiskFinding[];
  hasAnyData: boolean;
  unresolvedQuestions?: string[];
  dateLastCheckedIso?: string;
}

export function computeSixDimensionRiskAssessment(params: {
  canonicalEntityKey: string;
  buckets: Record<RiskDimensionKey, DimensionInputBucket>;
}): SixDimensionRiskAssessment {
  const nowIso = new Date().toISOString();
  const dimensions = {} as Record<RiskDimensionKey, DimensionRiskEvaluation>;
  const allKeys = Object.keys(DIMENSION_LABELS) as RiskDimensionKey[];

  let coveredWeight = 0;
  let weightedSum = 0;
  const criticalOverrideReasons: string[] = [];

  for (const key of allKeys) {
    const bucket = params.buckets[key];
    const substantive = bucket.findings.filter(
      (f) => f.classification !== 'INSUFFICIENT_INFORMATION'
    );
    const unresolved = [...(bucket.unresolvedQuestions || [])];
    const evidenceRefs = Array.from(
      new Set(
        bucket.findings
          .map((f) => f.evidenceDocumentId || f.evidenceExcerpt)
          .filter((v): v is string => Boolean(v && v.trim().length > 0))
      )
    );
    const sourceRefs = Array.from(
      new Set(
        bucket.findings
          .map((f) => f.sourceUrl)
          .filter((v): v is string => Boolean(v && v.trim().length > 0))
      )
    );
    const humanRevs = Array.from(
      new Set(bucket.findings.map((f) => f.requiredVerification).filter(Boolean))
    );
    const criticals = bucket.findings.filter((f) => f.isCriticalOverride);
    const escalationReasons = bucket.findings
      .filter((f) => f.isCriticalOverride || f.severity === 'CRITICAL' || f.severity === 'HIGH')
      .map((f) => `[${f.severity}] ${f.title}`);

    for (const c of criticals) {
      criticalOverrideReasons.push(`[${key}] ${c.title}`);
    }

    if (!bucket.hasAnyData && substantive.length === 0) {
      if (unresolved.length === 0) {
        unresolved.push(`No verified public or documentary records inspected for ${DIMENSION_LABELS[key]}.`);
      }
      if (humanRevs.length === 0) {
        humanRevs.push(`Obtain primary statutory records for ${DIMENSION_LABELS[key]} before reliance.`);
      }
      dimensions[key] = {
        dimension: key,
        label: DIMENSION_LABELS[key],
        score: null,
        severity: 'INSUFFICIENT_DATA',
        confidence: 'INSUFFICIENT_DATA',
        findingCount: 0,
        criticalOverrideTriggered: false,
        evidenceReferences: evidenceRefs,
        sourceReferences: sourceRefs,
        dateLastCheckedIso: bucket.dateLastCheckedIso || nowIso,
        unresolvedQuestions: unresolved,
        escalationReasons: [],
        humanReviewRequirements: humanRevs,
      };
      continue;
    }

    let raw = 0;
    for (const f of substantive) {
      const confMult = f.confidence === 'HIGH' ? 1.0 : f.confidence === 'MEDIUM' ? 0.8 : 0.5;
      raw += SEVERITY_POINTS[f.severity] * confMult;
    }
    const score = Math.min(100, Math.round(raw * 10) / 10);
    const dimScore = criticals.length > 0 ? Math.max(score, 82) : score;

    const highConfCount = substantive.filter((f) => f.confidence === 'HIGH').length;
    const confidence: RiskConfidence =
      substantive.length === 0
        ? 'MEDIUM'
        : highConfCount / substantive.length >= 0.6
          ? 'HIGH'
          : 'MEDIUM';

    coveredWeight += DIMENSION_WEIGHTS[key];
    weightedSum += dimScore * DIMENSION_WEIGHTS[key];

    dimensions[key] = {
      dimension: key,
      label: DIMENSION_LABELS[key],
      score: dimScore,
      severity: severityFromScore(dimScore),
      confidence,
      findingCount: substantive.length,
      criticalOverrideTriggered: criticals.length > 0,
      evidenceReferences: evidenceRefs,
      sourceReferences: sourceRefs,
      dateLastCheckedIso: bucket.dateLastCheckedIso || nowIso,
      unresolvedQuestions: unresolved,
      escalationReasons,
      humanReviewRequirements:
        humanRevs.length > 0
          ? humanRevs
          : [`Independent professional confirmation recommended for ${DIMENSION_LABELS[key]}.`],
    };
  }

  const criticalOverrideTriggered = criticalOverrideReasons.length > 0;
  const dataCoveragePct = Math.round(coveredWeight * 100);
  const overallScore =
    coveredWeight === 0 && !criticalOverrideTriggered
      ? 0
      : criticalOverrideTriggered
        ? Math.max(82, Math.round((weightedSum / Math.max(0.01, coveredWeight)) * 10) / 10)
        : Math.round((weightedSum / coveredWeight) * 10) / 10;

  const overallRiskBand: RiskBand =
    coveredWeight === 0 && !criticalOverrideTriggered
      ? 'INSUFFICIENT_DATA'
      : criticalOverrideTriggered
        ? 'CRITICAL'
        : bandFromScore(overallScore);

  const escrowFindings = params.buckets.ESCROW_AND_FINANCIAL_INTEGRITY.findings.filter(
    (f) => f.classification !== 'INSUFFICIENT_INFORMATION'
  );

  return {
    canonicalEntityKey: params.canonicalEntityKey,
    assessedAtIso: nowIso,
    dimensions,
    overallScore,
    overallRiskBand,
    criticalOverrideTriggered,
    criticalOverrideReasons,
    dataCoveragePct,
    escrowIntegrityDisclosure: {
      anomalyDetected: escrowFindings.length > 0,
      isProvenDiversion: false,
      publicFilingsCannotProveLiveBankBalance: true,
      disclosureStatement:
        escrowFindings.length > 0
          ? `${escrowFindings.length} financial/escrow anomaly indicator(s) detected requiring CA audit verification. Detected anomalies do NOT prove misuse, diversion of funds, or fraud; public RERA filings cannot independently establish live bank balances.`
          : 'No financial disclosure anomalies detected in supplied filings. Public RERA disclosures cannot independently establish live RERA escrow bank balances.',
    },
    titleClearanceDisclaimer:
      'Absence of an adverse public or online record NEVER establishes that a property title is legally clear or marketable. Independent 30-year Sub-Registrar title search by a qualified advocate remains mandatory.',
  };
}

/**
 * Controlled Risk-to-Valuation bridge exporter.
 * Emits structured RiskToValuationBridgePayload without ever applying arbitrary percentage deductions.
 */
export function buildRiskToValuationPayloadFromSixDimensions(params: {
  assessment: SixDimensionRiskAssessment;
  riskInvestigationId: string | null;
  buckets: Record<RiskDimensionKey, DimensionInputBucket>;
  documentedMonetaryExposures?: Record<string, { amountRupees: number; relevanceToValue: string; treatmentFormula: string }>;
}): RiskToValuationBridgePayload {
  const items: DocumentedRiskToValuationItem[] = [];
  const allKeys = Object.keys(params.buckets) as RiskDimensionKey[];
  let seq = 1;

  for (const dim of allKeys) {
    const bucket = params.buckets[dim];
    for (const f of bucket.findings) {
      if (f.classification === 'INSUFFICIENT_INFORMATION') continue;
      const exposure = params.documentedMonetaryExposures?.[f.title];
      items.push({
        findingId: `rf-${seq++}`,
        dimension: dim,
        severity: f.severity === 'ELEVATED' ? 'MODERATE' : f.severity,
        confidence: f.confidence,
        title: f.title,
        summary: f.description,
        evidenceReference: f.evidenceDocumentId || f.sourceUrl || 'PUBLIC_DISCLOSURE_RECORD',
        sourceReliability: f.sourceUrl ? 'TIER_1_OFFICIAL_REGISTRY' : 'TIER_2_AUDITED_DISCLOSURE',
        relevanceToValue: exposure?.relevanceToValue || `Affects underwriting & marketability under ${dim}.`,
        quantifiedExposureRupees: exposure ? exposure.amountRupees : null,
        treatmentFormula: exposure ? exposure.treatmentFormula : null,
        dateLastCheckedIso: f.retrievedAt || params.assessment.assessedAtIso,
        requiresHumanReview: true,
      });
    }
  }

  return {
    canonicalEntityKey: params.assessment.canonicalEntityKey,
    riskInvestigationId: params.riskInvestigationId,
    overallRiskBand:
      params.assessment.overallRiskBand === 'LOWER' ? 'LOW' : params.assessment.overallRiskBand,
    criticalOverrideTriggered: params.assessment.criticalOverrideTriggered,
    items,
    generatedAtIso: new Date().toISOString(),
  };
}
