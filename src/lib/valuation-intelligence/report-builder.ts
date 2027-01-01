/**
 * PROVENTA — Institutional Multi-Method Valuation PDF Report Builder (Part L)
 * Reuses PROVENTA's genuine spec-compliant PDF 1.4 binary generator (`renderIntelligenceReportPdf`).
 */

import { renderIntelligenceReportPdf } from '@/lib/real-estate-intelligence/pdf-builder';
import { VALUATION_DATA_SOURCE_REGISTRY } from './source-registry';
import { formatPaiseInr, VALUATION_STATUTORY_DISCLAIMER, type MethodResultSummary } from './types';
import type { FullValuationOutputs } from './reconciliation-engine';

export interface ValuationPdfReportInput {
  referenceCode: string;
  propertyTitle: string;
  assetCategory: string;
  valuationPurpose: string;
  locality: string;
  city: string;
  state: string;
  areaSummary: string;
  methodologyVersion: string;
  reportVersion: number;
  reviewerSummary?: string | null;
  methodResults: MethodResultSummary[];
  outputs: FullValuationOutputs;
}

export function buildValuationIntelligencePdf(input: ValuationPdfReportInput): {
  pdfBuffer: Buffer;
  pdfBase64: string;
  sha256: string;
  pageCount: number;
} {
  const { outputs } = input;
  const conf = outputs.evidenceConfidence.label;

  const { pdfBuffer, sha256, pageCount } = renderIntelligenceReportPdf({
    reportReference: `${input.referenceCode}-V${input.reportVersion}`,
    reportType: 'PROPERTY_VALUATION',
    subjectTitle: `PROVENTA VALUATION INTELLIGENCE REPORT — ${input.propertyTitle}`,
    generatedAtIso: new Date().toISOString(),
    geography: `${input.locality}, ${input.city}, ${input.state}`,
    confidenceLevel:
      conf === 'HIGH'
        ? 'HIGH'
        : conf === 'MEDIUM'
          ? 'MODERATE'
          : conf === 'LOW'
            ? 'LOW'
            : 'INSUFFICIENT_DATA',
    methodology: `PROVENTA Multi-Method Valuation Engine (${input.methodologyVersion}) — Asset: ${input.assetCategory} | Purpose: ${input.valuationPurpose} | Area: ${input.areaSummary}.`,
    dataSources: VALUATION_DATA_SOURCE_REGISTRY.map(
      (s) => `${s.sourceName} [${s.evidenceClassification} / ${s.availability}] (${s.sourceUrl})`
    ),
    metrics: {
      'Output 1 — Market Value (Midpoint)': formatPaiseInr(outputs.marketValueOutput.estimatedMarketValuePaise),
      'Market Value Range': `${formatPaiseInr(outputs.marketValueOutput.rangeMinPaise)} to ${formatPaiseInr(outputs.marketValueOutput.rangeMaxPaise)}`,
      'Unit Rate Basis': `${formatPaiseInr(outputs.marketValueOutput.unitRatePaise)} / ${outputs.marketValueOutput.unitRateBasis}`,
      'Gujarat Jantri Reference (Non-Market)': formatPaiseInr(outputs.marketValueOutput.jantriReferencePaise),
      'Output 2 — Indicative Monthly Rent': formatPaiseInr(outputs.rentalValueOutput.estimatedMonthlyRentPaise),
      'Gross / Net Rental Yield': `${outputs.rentalValueOutput.grossRentalYieldPct ?? 'N/A'}% / ${outputs.rentalValueOutput.netRentalYieldPct ?? 'N/A'}%`,
      'Output 3 — Investor-Specific Value (DCF)': formatPaiseInr(outputs.investmentValueOutput.investorAcquisitionValuePaise),
      'DCF Property IRR / Equity IRR': `${outputs.investmentValueOutput.basePropertyIrrPct ?? 'N/A'}% / ${outputs.investmentValueOutput.baseLeveragedEquityIrrPct ?? 'N/A'}%`,
      'Output 4 — Risk Indicators / Critical': `${outputs.riskAdjustedOutput.identifiedRiskIndicators.length} total / ${outputs.riskAdjustedOutput.criticalUnresolvedIssues.length} critical`,
      '12-Factor Value Driver Composite':
      outputs.twelveFactorSummary.valueDriverCompositeScore !== null
        ? `${outputs.twelveFactorSummary.valueDriverCompositeScore} / 100 (${outputs.twelveFactorSummary.assessedDriversCount}/${outputs.twelveFactorSummary.totalValueDriversCount} assessed; Legal Risk Separated)`
        : 'INSUFFICIENT_DATA (No assessed driver inputs; Legal Risk Separated)',
      '12-Factor Sector & Weighted Index':
        outputs.twelveFactorSummary.sectorWeightedCompositeScore !== null
          ? `${outputs.twelveFactorSummary.sector} — ${outputs.twelveFactorSummary.sectorWeightedCompositeScore} / 100 (informational only)`
          : `${outputs.twelveFactorSummary.sector} — INSUFFICIENT_DATA`,
      'Human-Review Gate': outputs.reconciliation.humanReviewRequired
        ? `REQUIRED (${(outputs.reconciliation.humanReviewReasons ?? []).length} trigger(s))`
        : 'NOT_TRIGGERED (Standard disclaimer still applies)',
      'Evidence Confidence': `${conf} (${outputs.evidenceConfidence.compositeEvidenceScore}/100)`,
      'Verified Registered Deeds Used': `${outputs.evidenceConfidence.verifiedTransactionsCount} deed(s) (eligible, resolved, non-duplicate)`,
      'Asking Listings (Context Only)': (() => {
        const sales = input.methodResults.find((m) => m.method === 'SALES_COMPARISON');
        const listCount = Number(sales?.calculationTrace?.supplementaryListingCount ?? 0);
        const askInr = sales?.calculationTrace?.indicativeAskingBenchmarkRupees;
        return listCount > 0
          ? `${listCount} listing(s) — NOT verified deeds${typeof askInr === 'number' ? ` (indicative asking: INR ${Math.round(askInr).toLocaleString('en-IN')})` : ''}`
          : '0 listings';
      })(),
      'Reconciliation Variance': outputs.reconciliation.interMethodVariancePct !== null ? `${outputs.reconciliation.interMethodVariancePct}%` : 'Single Approach',
    },
    assumptions: [
      `Reviewer / Version: ${input.reviewerSummary || 'Automated Run (Pending Professional Sign-Off)'} | Version v${input.reportVersion}`,
      ...input.methodResults.map(
        (m) => `${m.method} [${m.selectionStatus}]: ${formatPaiseInr(m.indicatedValuePaise)} — ${m.selectionRationale}`
      ),
      ...outputs.reconciliation.weights.map(
        (w) => `Reconciliation Weight — ${w.method}: ${w.weightPct}% (${w.rationale})`
      ),
      ...(outputs.twelveFactorSummary.factors.length > 0
        ? outputs.twelveFactorSummary.factors.map((f) =>
            f.status === 'SEPARATED_RISK_GATE'
              ? `Factor ${f.factorNumber} (${f.factorName}) [SEPARATED_RISK_GATE]: ${f.rationale}`
              : `Factor ${f.factorNumber} (${f.factorName}) [${f.status}]: ${f.score !== null ? `${f.score}/100` : 'N/A'} — ${f.rationale}`
          )
        : []),
      ...(outputs.marketValueOutput.jantriDisclaimer
        ? [`Gujarat Jantri Note: ${outputs.marketValueOutput.jantriDisclaimer}`]
        : []),
    ],
    limitations: [
      ...(outputs.reconciliation.singleApproachNote ? [outputs.reconciliation.singleApproachNote] : []),
      ...(outputs.reconciliation.varianceWarning ? [outputs.reconciliation.varianceWarning] : []),
      ...((outputs.reconciliation.humanReviewReasons ?? []).map((r) => `Human-Review Gate: ${r}`)),
      outputs.riskAdjustedOutput.qualitativeAssessmentSummary,
      ...outputs.riskAdjustedOutput.identifiedRiskIndicators
        .slice(0, 6)
        .map(
          (r) =>
            `Risk [${r.severity} / ${r.category}]: ${r.title}${r.evidenceReference ? ` (Ref: ${r.evidenceReference})` : ''}`
        ),
      ...outputs.riskAdjustedOutput.requiredProfessionalVerification
        .slice(0, 4)
        .map((v) => `Professional Review Required: ${v}`),
      ...outputs.evidenceConfidence.missingInformation.map((m) => `Missing Evidence: ${m}`),
      ...outputs.evidenceConfidence.limitations.slice(0, 6),
    ],
    nonCertifiedDisclaimer: VALUATION_STATUTORY_DISCLAIMER,
  });

  return {
    pdfBuffer,
    pdfBase64: pdfBuffer.toString('base64'),
    sha256,
    pageCount,
  };
}
