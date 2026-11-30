/**
 * PROVENTA — Risk Integration Service (Output 4 — Risk-Adjusted Assessment, Part J)
 *
 * Rules:
 * - Integrates Legal, Title & RERA Risk Intelligence indicators.
 * - NEVER automatically subtracts an arbitrary percentage from market value merely because a risk flag exists.
 * - Where a quantified financial exposure is supported by documentary evidence (e.g. recorded mortgage balance,
 *   pending statutory NA conversion fee, or documented capex remediation), shows evidence, formula, and assumptions separately.
 * - Otherwise provides qualitative risk-adjusted assessment & scenario guidance without inventing a monetary deduction.
 */

import { rupeesToPaise, type ConfidenceLabel } from './types';

export interface RiskIndicatorInput {
  category:
    | 'TITLE_OWNERSHIP'
    | 'LITIGATION'
    | 'RERA_COMPLIANCE'
    | 'CONSTRUCTION_APPROVAL'
    | 'FINANCIAL_ANOMALY'
    | 'DEVELOPER_PROMOTER'
    | 'LIQUIDITY'
    | 'DOCUMENTATION_GAP';
  severity: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  title: string;
  description: string;
  evidenceReference?: string | null;
  /** ONLY populate when backed by verifiable documentary figures (e.g. registered mortgage amount, unpaid statutory charge) */
  quantifiedExposureRupees?: number | null;
  quantifiedFormulaNote?: string | null;
}

export interface RiskAdjustedAssessmentOutput {
  unadjustedMarketValuePaise: bigint | null;
  identifiedRiskIndicators: RiskIndicatorInput[];
  criticalUnresolvedIssues: RiskIndicatorInput[];
  quantifiedFinancialExposurePaise: bigint | null;
  quantifiedExposureBreakdown: Array<{
    title: string;
    amountPaise: bigint;
    evidenceReference: string;
    formulaNote: string;
  }>;
  riskAdjustedIndicativeScenarioPaise: bigint | null;
  qualitativeAssessmentSummary: string;
  arbitraryDeductionApplied: false; // Invariant guarantee
  evidenceConfidence: ConfidenceLabel;
  requiredProfessionalVerification: string[];
}

export function buildRiskAdjustedAssessment(params: {
  unadjustedMarketValuePaise: bigint | null;
  riskIndicators: RiskIndicatorInput[];
  evidenceConfidence: ConfidenceLabel;
}): RiskAdjustedAssessmentOutput {
  const { unadjustedMarketValuePaise, riskIndicators, evidenceConfidence } = params;

  const criticalIssues = riskIndicators.filter((r) => r.severity === 'CRITICAL');
  const quantifiedItems = riskIndicators
    .filter(
      (r) =>
        r.quantifiedExposureRupees !== undefined &&
        r.quantifiedExposureRupees !== null &&
        r.quantifiedExposureRupees > 0 &&
        r.evidenceReference &&
        r.quantifiedFormulaNote
    )
    .map((r) => ({
      title: r.title,
      amountPaise: rupeesToPaise(r.quantifiedExposureRupees!),
      evidenceReference: r.evidenceReference!,
      formulaNote: r.quantifiedFormulaNote!,
    }));

  const totalQuantifiedPaise =
    quantifiedItems.length > 0
      ? quantifiedItems.reduce((sum, item) => sum + item.amountPaise, BigInt(0))
      : null;

  const riskAdjustedScenarioPaise =
    unadjustedMarketValuePaise !== null && totalQuantifiedPaise !== null
      ? unadjustedMarketValuePaise > totalQuantifiedPaise
        ? unadjustedMarketValuePaise - totalQuantifiedPaise
        : BigInt(0)
      : null;

  const requiredVerification: string[] = [
    'Independent 30-year Title Search & certified Sub-Registrar Encumbrance Certificate (EC) by a qualified advocate.',
  ];
  if (riskIndicators.some((r) => r.category === 'RERA_COMPLIANCE' || r.category === 'FINANCIAL_ANOMALY')) {
    requiredVerification.push('Chartered Accountant reconciliation of GujRERA Form-3 & Form-5 escrow disclosures.');
  }
  if (riskIndicators.some((r) => r.category === 'CONSTRUCTION_APPROVAL')) {
    requiredVerification.push('Verification of sanctioned municipal building plan, NA order, and Building Use (BU) permission.');
  }
  if (criticalIssues.length > 0) {
    requiredVerification.unshift(
      `CRITICAL GATE: Resolve ${criticalIssues.length} critical legal/title/regulatory issue(s) prior to capital commitment or underwriting.`
    );
  }

  let qualitativeSummary: string;
  if (riskIndicators.length === 0) {
    qualitativeSummary =
      'No adverse risk flags were supplied in this assessment. Absence of an adverse online record does NOT establish clear or marketable title; independent legal verification remains mandatory.';
  } else if (totalQuantifiedPaise !== null) {
    qualitativeSummary = `${riskIndicators.length} risk indicator(s) identified (${criticalIssues.length} critical). Evidence-backed quantified financial exposure is disclosed separately; no arbitrary percentage penalty was deducted from unadjusted market value.`;
  } else {
    qualitativeSummary = `${riskIndicators.length} risk indicator(s) identified (${criticalIssues.length} critical). Because these risks lack verifiable documentary cost figures, PROVENTA provides a qualitative risk-adjusted assessment without inventing an arbitrary monetary deduction.`;
  }

  return {
    unadjustedMarketValuePaise,
    identifiedRiskIndicators: riskIndicators,
    criticalUnresolvedIssues: criticalIssues,
    quantifiedFinancialExposurePaise: totalQuantifiedPaise,
    quantifiedExposureBreakdown: quantifiedItems,
    riskAdjustedIndicativeScenarioPaise: riskAdjustedScenarioPaise,
    qualitativeAssessmentSummary: qualitativeSummary,
    arbitraryDeductionApplied: false,
    evidenceConfidence,
    requiredProfessionalVerification: requiredVerification,
  };
}
