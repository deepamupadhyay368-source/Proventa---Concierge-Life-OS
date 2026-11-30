import {
  DEFAULT_RISK_WEIGHTS,
  SEVERITY_POINTS,
  type GeneratedRiskFinding,
  type RiskBand,
  type RiskEngineType,
  type RiskWeights,
} from './types';

export interface UnifiedRiskScoreResult {
  weights: RiskWeights;
  categoryScores: {
    title: number | null;
    litigation: number | null;
    reraCompliance: number | null;
    financialAnomaly: number | null;
    promoterIntegrity: number | null;
  };
  weightedScore: number;
  finalScore: number;
  riskBand: RiskBand;
  criticalOverrideTriggered: boolean;
  criticalOverrideReasons: string[];
  evidenceStrength: 'STRONG' | 'MODERATE' | 'LIMITED' | 'INSUFFICIENT';
  dataCoveragePct: number;
  confidenceLevel: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA';
  missingDocuments: string[];
}

function bandFromScore(score: number): RiskBand {
  if (score <= 20) return 'LOWER';
  if (score <= 40) return 'MODERATE';
  if (score <= 60) return 'ELEVATED';
  if (score <= 80) return 'HIGH';
  return 'CRITICAL';
}

function computeCategoryScore(findings: GeneratedRiskFinding[], hasAnyRealData: boolean): number | null {
  const substantive = findings.filter((f) => f.classification !== 'INSUFFICIENT_INFORMATION');
  if (!hasAnyRealData && substantive.length === 0) {
    return null; // Never treat missing records as 0 risk / compliant!
  }
  let total = 0;
  for (const f of substantive) {
    const confFactor = f.confidence === 'HIGH' ? 1.0 : f.confidence === 'MEDIUM' ? 0.8 : 0.5;
    total += SEVERITY_POINTS[f.severity] * confFactor;
  }
  return Math.min(100, Math.round(total * 10) / 10);
}

/**
 * UNIFIED RISK SCORING ENGINE
 * - Transparent configurable weights (default: Title 30%, Litigation 20%, RERA 15%, Financial 25%, Promoter 10%)
 * - Critical-Risk Overrides prevent severe unresolved title/insolvency/RERA defects from being
 *   concealed by a low aggregate average.
 * - Missing records never count as proof of compliance.
 */
export function computeUnifiedRiskScore(params: {
  findings: GeneratedRiskFinding[];
  categoryDataPresence: {
    title: boolean;
    litigation: boolean;
    reraCompliance: boolean;
    financialAnomaly: boolean;
    promoterIntegrity: boolean;
  };
  missingDocuments: string[];
  weights?: RiskWeights;
}): UnifiedRiskScoreResult {
  const weights = params.weights || DEFAULT_RISK_WEIGHTS;

  const byEngine = (engine: RiskEngineType) => params.findings.filter((f) => f.engine === engine);

  const titleScore = computeCategoryScore(byEngine('TITLE'), params.categoryDataPresence.title);
  const litigationScore = computeCategoryScore(byEngine('LITIGATION'), params.categoryDataPresence.litigation);
  const reraScore = computeCategoryScore(byEngine('RERA_COMPLIANCE'), params.categoryDataPresence.reraCompliance);
  const financialScore = computeCategoryScore(byEngine('FINANCIAL_ANOMALY'), params.categoryDataPresence.financialAnomaly);
  const promoterScore = computeCategoryScore(byEngine('PROMOTER_INTEGRITY'), params.categoryDataPresence.promoterIntegrity);

  const scoredPairs: Array<{ score: number; weight: number }> = [];
  if (titleScore !== null) scoredPairs.push({ score: titleScore, weight: weights.title });
  if (litigationScore !== null) scoredPairs.push({ score: litigationScore, weight: weights.litigation });
  if (reraScore !== null) scoredPairs.push({ score: reraScore, weight: weights.reraCompliance });
  if (financialScore !== null) scoredPairs.push({ score: financialScore, weight: weights.financialAnomaly });
  if (promoterScore !== null) scoredPairs.push({ score: promoterScore, weight: weights.promoterIntegrity });

  const totalCoveredWeight = scoredPairs.reduce((acc, p) => acc + p.weight, 0);
  const dataCoveragePct = Math.round(totalCoveredWeight * 100);

  const criticalOverrides = params.findings.filter((f) => f.isCriticalOverride);
  const criticalOverrideTriggered = criticalOverrides.length > 0;
  const criticalOverrideReasons = criticalOverrides.map((f) => `[${f.engine}] ${f.title}`);

  // If zero categories have verified data and no critical overrides exist -> INSUFFICIENT_DATA
  if (scoredPairs.length === 0 && !criticalOverrideTriggered) {
    return {
      weights,
      categoryScores: {
        title: null,
        litigation: null,
        reraCompliance: null,
        financialAnomaly: null,
        promoterIntegrity: null,
      },
      weightedScore: 0,
      finalScore: 0,
      riskBand: 'INSUFFICIENT_DATA',
      criticalOverrideTriggered: false,
      criticalOverrideReasons: [],
      evidenceStrength: 'INSUFFICIENT',
      dataCoveragePct: 0,
      confidenceLevel: 'INSUFFICIENT_DATA',
      missingDocuments: params.missingDocuments,
    };
  }

  const normalizedWeighted =
    totalCoveredWeight > 0
      ? scoredPairs.reduce((acc, p) => acc + p.score * (p.weight / totalCoveredWeight), 0)
      : 0;
  const weightedScore = Math.round(normalizedWeighted * 10) / 10;

  // Non-concealable Critical-Risk Override floor (>= 82 -> CRITICAL band)
  const finalScore = criticalOverrideTriggered ? Math.max(weightedScore, 82) : weightedScore;
  const riskBand = criticalOverrideTriggered ? 'CRITICAL' : bandFromScore(finalScore);

  const evidenceStrength =
    dataCoveragePct >= 80
      ? 'STRONG'
      : dataCoveragePct >= 50
        ? 'MODERATE'
        : dataCoveragePct > 0
          ? 'LIMITED'
          : 'INSUFFICIENT';

  const confidenceLevel =
    dataCoveragePct >= 75
      ? 'HIGH'
      : dataCoveragePct >= 40
        ? 'MEDIUM'
        : dataCoveragePct > 0
          ? 'LOW'
          : 'INSUFFICIENT_DATA';

  return {
    weights,
    categoryScores: {
      title: titleScore,
      litigation: litigationScore,
      reraCompliance: reraScore,
      financialAnomaly: financialScore,
      promoterIntegrity: promoterScore,
    },
    weightedScore,
    finalScore,
    riskBand,
    criticalOverrideTriggered,
    criticalOverrideReasons,
    evidenceStrength,
    dataCoveragePct,
    confidenceLevel,
    missingDocuments: params.missingDocuments,
  };
}
