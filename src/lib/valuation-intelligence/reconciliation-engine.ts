/**
 * PROVENTA — Valuation Reconciliation & Evidence Confidence Engine (Parts I, J, K)
 *
 * Rules:
 * - Dynamic evidence-weighted reconciliation (NO fixed weights across property categories).
 * - Never assigns a weight merely because an output exists if evidence is insufficient.
 * - Explicitly discloses single-approach reliance.
 * - Explicitly discloses material inter-method variance (>15%) without concealing conflicts.
 * - Produces all 4 distinct outputs: Market Value, Rental Value, Investor-Specific Investment Value, Risk-Adjusted Assessment.
 * - Separates Evidence Confidence (HIGH | MEDIUM | LOW | INSUFFICIENT_EVIDENCE) without claiming uncalibrated statistical probabilities.
 */

import {
  rupeesToPaise,
  type AreaDefinition,
  type ConfidenceLabel,
  type MethodResultSummary,
  type ValuationMethodCode,
} from './types';
import type { AdjustedComparableDetail } from './engines/sales-comparison-engine';
import type { DcfScenarioOutput } from './engines/dcf-engine';
import type { RiskAdjustedAssessmentOutput } from './risk-integration';
import type { TwelveFactorAnalysisSummary } from './twelve-factor-adapter';

export interface ReconciliationWeightEntry {
  method: ValuationMethodCode;
  weightPct: number;
  indicatedValuePaise: bigint;
  evidenceScore: number;
  rationale: string;
}

export interface FullValuationOutputs {
  reconciliation: {
    weights: ReconciliationWeightEntry[];
    singleApproachReliance: boolean;
    singleApproachNote: string | null;
    interMethodVariancePct: number | null;
    varianceWarning: string | null;
    humanReviewRequired?: boolean;
    humanReviewReasons?: string[];
  };
  marketValueOutput: {
    estimatedMarketValuePaise: bigint | null;
    rangeMinPaise: bigint | null;
    rangeMaxPaise: bigint | null;
    unitRatePaise: bigint | null;
    unitRateBasis: string;
    applicableMethods: ValuationMethodCode[];
    jantriReferencePaise: bigint | null;
    jantriDisclaimer: string;
    confidenceLabel: ConfidenceLabel;
    limitations: string[];
  };
  rentalValueOutput: {
    estimatedMonthlyRentPaise: bigint | null;
    annualRentalIncomePaise: bigint | null;
    grossRentalYieldPct: number | null;
    netRentalYieldPct: number | null;
    vacancyAssumptionPct: number | null;
    rentEvidenceSource: string;
    rentalConfidence: ConfidenceLabel;
    disclaimer: string;
  };
  investmentValueOutput: {
    label: 'INVESTOR_SPECIFIC_VALUE_NOT_UNIVERSAL_MARKET_VALUE';
    investorAcquisitionValuePaise: bigint | null;
    baseNpvPaise: bigint | null;
    basePropertyIrrPct: number | null;
    baseLeveragedEquityIrrPct: number | null;
    baseTerminalValuePaise: bigint | null;
    holdingPeriodYears: number | null;
    scenariosCount: number;
    disclaimer: string;
  };
  riskAdjustedOutput: RiskAdjustedAssessmentOutput;
  twelveFactorSummary: TwelveFactorAnalysisSummary;
  evidenceConfidence: {
    label: ConfidenceLabel;
    compositeEvidenceScore: number;
    usableComparablesCount: number;
    verifiedTransactionsCount: number;
    sourcesSearchedCount: number;
    sourcesUnavailableCount: number;
    lastDataRefreshIso: string;
    missingInformation: string[];
    limitations: string[];
  };
}

export function reconcileValuation(params: {
  areaSqFt: number;
  areaDefinition: AreaDefinition;
  methodResults: MethodResultSummary[];
  adjustedComparables: AdjustedComparableDetail[];
  incomeDetails: {
    monthlyRentRupees?: number | null;
    vacancyPct?: number | null;
    rentEvidenceSource?: string | null;
    grossYieldPct?: number | null;
    noiAnnualPaise?: bigint | null;
  };
  dcfScenarios: DcfScenarioOutput[];
  jantriValueRupees?: number | null;
  riskAdjustedOutput: RiskAdjustedAssessmentOutput;
  twelveFactorSummary: TwelveFactorAnalysisSummary;
  missingInformation: string[];
  sourcesSearchedCount: number;
  sourcesUnavailableCount: number;
}): FullValuationOutputs {
  // Market-value-eligible methods (DCF is investor-specific Investment Value, NOT universal Market Value)
  const marketMethods = params.methodResults.filter(
    (m) =>
      m.method !== 'DCF' &&
      (m.selectionStatus === 'PRIMARY' || m.selectionStatus === 'SUPPORTING') &&
      m.indicatedValuePaise !== null &&
      m.indicatedValuePaise > BigInt(0) &&
      m.evidenceScore > 0
  );

  // Dynamic evidence- and role-based weights (PRIMARY gets 1.5x role multiplier over SUPPORTING)
  const rawWeights = marketMethods.map((m) => {
    const roleMult = m.selectionStatus === 'PRIMARY' ? 1.5 : 1.0;
    return {
      method: m,
      score: Math.max(1, m.evidenceScore * roleMult),
    };
  });
  const totalScore = rawWeights.reduce((s, r) => s + r.score, 0);

  const weights: ReconciliationWeightEntry[] = rawWeights.map((r) => {
    const pct = totalScore > 0 ? Number(((r.score / totalScore) * 100).toFixed(1)) : 0;
    return {
      method: r.method.method,
      weightPct: pct,
      indicatedValuePaise: r.method.indicatedValuePaise!,
      evidenceScore: r.method.evidenceScore,
      rationale: `${r.method.selectionStatus} approach weighted dynamically by evidence quality (${r.method.evidenceScore}/100).`,
    };
  });

  // Compute reconciled market value in integer paise
  let midPaise: bigint | null = null;
  let minPaise: bigint | null = null;
  let maxPaise: bigint | null = null;

  if (weights.length > 0) {
    let weightedMid = 0;
    let weightedMin = 0;
    let weightedMax = 0;
    for (const w of weights) {
      const m = marketMethods.find((x) => x.method === w.method)!;
      const share = w.weightPct / 100;
      weightedMid += (Number(m.indicatedValuePaise!) / 100) * share;
      weightedMin += (Number(m.rangeMinPaise ?? m.indicatedValuePaise!) / 100) * share;
      weightedMax += (Number(m.rangeMaxPaise ?? m.indicatedValuePaise!) / 100) * share;
    }
    midPaise = rupeesToPaise(weightedMid);
    minPaise = rupeesToPaise(weightedMin);
    maxPaise = rupeesToPaise(weightedMax);
  }

  const singleApproachReliance = weights.length === 1;
  const singleApproachNote = singleApproachReliance
    ? `This Market Value indication relies solely on a single approach (${weights[0].method.replace(/_/g, ' ')}) due to insufficient evidence for other approaches.`
    : null;

  let interMethodVariancePct: number | null = null;
  let varianceWarning: string | null = null;
  if (weights.length >= 2) {
    const vals = weights.map((w) => Number(w.indicatedValuePaise) / 100);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    if (minV > 0) {
      interMethodVariancePct = Number((((maxV - minV) / minV) * 100).toFixed(2));
      if (interMethodVariancePct > 15) {
        varianceWarning = `Material inter-method variance detected (${interMethodVariancePct}% spread between lowest and highest approaches). Conflicting indications are disclosed transparently and require professional review.`;
      }
    }
  }

  // Evidence Confidence Label (Part K)
  // Asking listings and excluded (duplicate/unresolved/superseded/CITY_MACRO) records NEVER count as verified comparables
  const verifiedTxCount = params.adjustedComparables.filter(
    (c) => !c.isAskingListing && c.includedInVerifiedCalculation
  ).length;
  const askingContextCount = params.adjustedComparables.filter((c) => c.isAskingListing).length;
  const usableCompsCount = verifiedTxCount;
  const avgEvidenceScore =
    weights.length > 0
      ? Number((weights.reduce((s, w) => s + w.evidenceScore, 0) / weights.length).toFixed(1))
      : 0;

  let confidenceLabel: ConfidenceLabel = 'INSUFFICIENT_EVIDENCE';
  if (weights.length === 0) {
    confidenceLabel = 'INSUFFICIENT_EVIDENCE';
  } else if (avgEvidenceScore >= 78 && (verifiedTxCount >= 4 || weights.length >= 2) && (interMethodVariancePct ?? 0) <= 20) {
    confidenceLabel = 'HIGH';
  } else if (avgEvidenceScore >= 58) {
    confidenceLabel = 'MEDIUM';
  } else {
    confidenceLabel = 'LOW';
  }

  // Output 2 — Rental Value
  const monthlyRentPaise =
    params.incomeDetails.monthlyRentRupees && params.incomeDetails.monthlyRentRupees > 0
      ? rupeesToPaise(params.incomeDetails.monthlyRentRupees)
      : null;
  const annualRentPaise = monthlyRentPaise !== null ? monthlyRentPaise * BigInt(12) : null;
  const marketRupees = midPaise !== null ? Number(midPaise) / 100 : 0;
  const grossYieldPct =
    annualRentPaise !== null && marketRupees > 0
      ? Number((((Number(annualRentPaise) / 100) / marketRupees) * 100).toFixed(2))
      : params.incomeDetails.grossYieldPct ?? null;
  const netYieldPct =
    params.incomeDetails.noiAnnualPaise !== null &&
    params.incomeDetails.noiAnnualPaise !== undefined &&
    marketRupees > 0
      ? Number((((Number(params.incomeDetails.noiAnnualPaise) / 100) / marketRupees) * 100).toFixed(2))
      : null;

  const rentalConfidence: ConfidenceLabel =
    monthlyRentPaise === null
      ? 'INSUFFICIENT_EVIDENCE'
      : params.incomeDetails.rentEvidenceSource === 'VERIFIED_LEASE'
        ? 'HIGH'
        : params.incomeDetails.rentEvidenceSource === 'MARKET_RENTAL_COMPS'
          ? 'MEDIUM'
          : 'LOW';

  // Output 3 — Investor-Specific Investment Value (strictly separated from Market Value)
  const baseDcf = params.dcfScenarios.find((s) => s.scenarioName === 'BASE') ?? null;

  const allLimitations = [
    ...params.methodResults.flatMap((m) => m.limitations),
    ...(askingContextCount > 0
      ? [`${askingContextCount} asking listing(s) reported separately as indicative asking-market context (excluded from verified comparable count and calculations).`]
      : []),
    'Confidence label reflects evidence completeness and consistency — NOT a statistical probability.',
    'No data is not equivalent to zero risk; no adverse record found is not proof of clear title.',
  ];

  // Attach reconciled unadjusted market value to risk output and recompute quantified scenario if needed
  const effectiveUnadjustedPaise = params.riskAdjustedOutput.unadjustedMarketValuePaise ?? midPaise;
  const totalQuantifiedPaise = params.riskAdjustedOutput.quantifiedFinancialExposurePaise;
  const recomputedScenarioPaise =
    effectiveUnadjustedPaise !== null && totalQuantifiedPaise !== null
      ? effectiveUnadjustedPaise > totalQuantifiedPaise
        ? effectiveUnadjustedPaise - totalQuantifiedPaise
        : BigInt(0)
      : params.riskAdjustedOutput.riskAdjustedIndicativeScenarioPaise;

  const finalRiskOutput: RiskAdjustedAssessmentOutput = {
    ...params.riskAdjustedOutput,
    unadjustedMarketValuePaise: effectiveUnadjustedPaise,
    riskAdjustedIndicativeScenarioPaise: recomputedScenarioPaise,
    evidenceConfidence: confidenceLabel,
  };

  const humanReviewReasons: string[] = [];
  if (params.riskAdjustedOutput.criticalUnresolvedIssues.length > 0) {
    humanReviewReasons.push(
      `${params.riskAdjustedOutput.criticalUnresolvedIssues.length} critical legal/title/regulatory issue(s) require specialist resolution (no arbitrary % discount applied).`
    );
  }
  if (confidenceLabel === 'INSUFFICIENT_EVIDENCE') {
    humanReviewReasons.push('Insufficient verified market evidence — manual valuer review required.');
  }
  if (singleApproachReliance) {
    humanReviewReasons.push('Valuation relies on a single methodology.');
  }
  if (interMethodVariancePct !== null && interMethodVariancePct > 15) {
    humanReviewReasons.push(`Material inter-method variance (${interMethodVariancePct}%) exceeds 15% tolerance.`);
  }

  return {
    reconciliation: {
      weights,
      singleApproachReliance,
      singleApproachNote,
      interMethodVariancePct,
      varianceWarning,
      humanReviewRequired: humanReviewReasons.length > 0,
      humanReviewReasons,
    },
    marketValueOutput: {
      estimatedMarketValuePaise: midPaise,
      rangeMinPaise: minPaise,
      rangeMaxPaise: maxPaise,
      unitRatePaise: midPaise !== null && params.areaSqFt > 0 ? rupeesToPaise((Number(midPaise) / 100) / params.areaSqFt) : null,
      unitRateBasis: `INR per sq.ft (${params.areaDefinition})`,
      applicableMethods: weights.map((w) => w.method),
      jantriReferencePaise: params.jantriValueRupees ? rupeesToPaise(params.jantriValueRupees) : null,
      jantriDisclaimer: 'Gujarat Jantri / ASR is a statutory stamp-duty floor reference and MUST NOT be treated as market value.',
      confidenceLabel,
      limitations: Array.from(new Set(allLimitations)),
    },
    rentalValueOutput: {
      estimatedMonthlyRentPaise: monthlyRentPaise,
      annualRentalIncomePaise: annualRentPaise,
      grossRentalYieldPct: grossYieldPct,
      netRentalYieldPct: netYieldPct,
      vacancyAssumptionPct: params.incomeDetails.vacancyPct ?? null,
      rentEvidenceSource: params.incomeDetails.rentEvidenceSource ?? 'NOT_PROVIDED',
      rentalConfidence,
      disclaimer: 'Actual contractual rental income cannot be inferred from advertised asking rents alone.',
    },
    investmentValueOutput: {
      label: 'INVESTOR_SPECIFIC_VALUE_NOT_UNIVERSAL_MARKET_VALUE',
      investorAcquisitionValuePaise: baseDcf ? baseDcf.indicatedPresentValuePaise : null,
      baseNpvPaise: baseDcf ? baseDcf.npvPaise : null,
      basePropertyIrrPct: baseDcf ? baseDcf.propertyIrrPct : null,
      baseLeveragedEquityIrrPct: baseDcf ? baseDcf.leveragedEquityIrrPct : null,
      baseTerminalValuePaise: baseDcf ? baseDcf.terminalValuePaise : null,
      holdingPeriodYears: baseDcf ? baseDcf.holdingPeriodYears : null,
      scenariosCount: params.dcfScenarios.length,
      disclaimer:
        'Investment Value reflects investor-specific discount rate, financing, and holding assumptions and is strictly distinct from universal Market Value.',
    },
    riskAdjustedOutput: finalRiskOutput,
    twelveFactorSummary: params.twelveFactorSummary,
    evidenceConfidence: {
      label: confidenceLabel,
      compositeEvidenceScore: avgEvidenceScore,
      usableComparablesCount: usableCompsCount,
      verifiedTransactionsCount: verifiedTxCount,
      sourcesSearchedCount: params.sourcesSearchedCount,
      sourcesUnavailableCount: params.sourcesUnavailableCount,
      lastDataRefreshIso: new Date().toISOString(),
      missingInformation: params.missingInformation,
      limitations: Array.from(new Set(allLimitations)),
    },
  };
}
