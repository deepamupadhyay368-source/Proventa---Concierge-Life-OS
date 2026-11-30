import { renderIntelligenceReportPdf } from '@/lib/real-estate-intelligence/pdf-builder';
import { GUJARAT_OFFICIAL_SOURCE_REGISTRY } from './source-registry';
import { RISK_LEGAL_DISCLAIMER, type GeneratedRiskFinding } from './types';
import type { UnifiedRiskScoreResult } from './scoring-engine';

export interface RiskReportInput {
  referenceCode: string;
  subjectName: string;
  reraNumber?: string | null;
  developerName?: string | null;
  promoterName?: string | null;
  companyCin?: string | null;
  locality: string;
  city: string;
  state: string;
  surveyNumbers: string[];
  score: UnifiedRiskScoreResult;
  findings: GeneratedRiskFinding[];
  documents: Array<{ title: string; documentCategory: string; sha256: string; createdAt: string }>;
  reviewerEmail?: string | null;
  reportVersion?: number;
}

/**
 * Generates the 16-section institutional PDF report:
 * "PROVENTA — REAL ESTATE DUE DILIGENCE & RISK INTELLIGENCE REPORT"
 */
export function buildRiskDueDiligencePdf(input: RiskReportInput): {
  pdfBuffer: Buffer;
  pdfBase64: string;
  sha256: string;
  pageCount: number;
} {
  const criticalCount = input.findings.filter((f) => f.isCriticalOverride || f.severity === 'CRITICAL').length;

  const { pdfBuffer, sha256, pageCount } = renderIntelligenceReportPdf({
    reportReference: `${input.referenceCode}-V${input.reportVersion ?? 1}`,
    reportType: 'PROPERTY_INTELLIGENCE',
    subjectTitle: `PROVENTA — REAL ESTATE DUE DILIGENCE & RISK INTELLIGENCE REPORT (${input.subjectName})`,
    generatedAtIso: new Date().toISOString(),
    geography: `${input.locality}, ${input.city}, ${input.state}`,
    confidenceLevel:
      input.score.confidenceLevel === 'HIGH'
        ? 'HIGH'
        : input.score.confidenceLevel === 'MEDIUM'
          ? 'MODERATE'
          : input.score.confidenceLevel === 'LOW'
            ? 'LOW'
            : 'INSUFFICIENT_DATA',
    methodology:
      'PROVENTA 5-Engine Gujarat Risk Intelligence (Title 30%, Litigation 20%, RERA 15%, Financial 25%, Promoter 10%) with non-concealable Critical-Risk Overrides and strict evidence provenance.',
    dataSources: GUJARAT_OFFICIAL_SOURCE_REGISTRY.map(
      (s) => `${s.sourceName} [${s.accessClassification}] (${s.sourceUrl})`
    ),
    assumptions: [
      `Subject: ${input.subjectName} | GujRERA: ${input.reraNumber || 'Not Provided'} | CIN: ${input.companyCin || 'Not Provided'}`,
      `Land Identifiers: ${input.surveyNumbers.length ? input.surveyNumbers.join(', ') : 'Not Provided'}`,
      `Reviewer: ${input.reviewerEmail || 'Pending Human Review Sign-Off'} | Version: v${input.reportVersion ?? 1}`,
      ...input.findings.slice(0, 15).map(
        (f, i) => `Finding ${i + 1} [${f.engine}/${f.severity}/${f.classification}]: ${f.title} — ${f.description}`
      ),
    ],
    limitations: [
      `Uploaded Evidence Documents: ${input.documents.length}`,
      ...input.score.missingDocuments.map((m) => `Missing Document: ${m}`),
      'Verified facts, unadjudicated allegations, documentary inconsistencies, and financial anomalies are strictly separated.',
    ],
    nonCertifiedDisclaimer: RISK_LEGAL_DISCLAIMER,
    metrics: {
      'Overall Risk Score': `${input.score.finalScore} / 100 (${input.score.riskBand})`,
      'Weighted Score': `${input.score.weightedScore} / 100`,
      'Critical Overrides': input.score.criticalOverrideTriggered ? `YES (${criticalCount})` : 'NONE',
      'Data Coverage': `${input.score.dataCoveragePct}% (${input.score.evidenceStrength})`,
      'Title & Land (30%)': String(input.score.categoryScores.title ?? 'INSUFFICIENT_DATA'),
      'Litigation (20%)': String(input.score.categoryScores.litigation ?? 'INSUFFICIENT_DATA'),
      'RERA Compliance (15%)': String(input.score.categoryScores.reraCompliance ?? 'INSUFFICIENT_DATA'),
      'Financial Anomaly (25%)': String(input.score.categoryScores.financialAnomaly ?? 'INSUFFICIENT_DATA'),
      'Promoter Integrity (10%)': String(input.score.categoryScores.promoterIntegrity ?? 'INSUFFICIENT_DATA'),
    },
  });

  return {
    pdfBuffer,
    pdfBase64: pdfBuffer.toString('base64'),
    sha256,
    pageCount,
  };
}
