/**
 * PROVENTA — Master 6.0: Institutional Property & Portfolio Dossier PDF Builder
 *
 * Reuses PROVENTA's genuine spec-compliant PDF 1.4 binary engine (`renderIntelligenceReportPdf`).
 * Every demonstration report is unmistakably stamped `DEMONSTRATION`.
 * Real reports include zero invented sample values and explicitly flag missing evidence.
 */

import crypto from 'node:crypto';
import { renderIntelligenceReportPdf } from '@/lib/real-estate-intelligence/pdf-builder';
import { INSTITUTIONAL_LEGAL_DISCLAIMER } from './config';

export interface PortfolioDossierPropertyInput {
  id: string;
  title: string;
  locality: string;
  city: string;
  assetCategory: string;
  promoter?: string | null;
  projectName?: string | null;
  areaSqFt?: number | null;
  valuationMidLakhs?: number | null;
  valuationMinLakhs?: number | null;
  valuationMaxLakhs?: number | null;
  confidenceLabel: string;
  riskStatus: string;
  evidenceStatus: string;
  unresolvedIssues?: string[];
}

export function buildInstitutionalSamplePropertyDossierPdf(): {
  pdfBuffer: Buffer;
  sha256: string;
  pageCount: number;
  reportId: string;
} {
  const reportId = `PRV-DEMO-PROP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;
  const generatedAtIso = new Date().toISOString();

  const { pdfBuffer, sha256, pageCount } = renderIntelligenceReportPdf({
    reportReference: reportId,
    reportType: 'PROPERTY_VALUATION',
    subjectTitle: '[DEMONSTRATION] INSTITUTIONAL PROPERTY INTELLIGENCE DOSSIER — SAMPLE FORMAT ONLY',
    generatedAtIso,
    geography: 'West Ahmedabad Corridor, Ahmedabad, Gujarat (DEMONSTRATION)',
    confidenceLevel: 'INSUFFICIENT_DATA',
    methodology:
      'DEMONSTRATION TEMPLATE ONLY (PROVENTA Institutional Engine v6.0) — Illustrates five-method framework, 12-factor separation, Jantri statutory floor comparison, and 6-dimensional statutory risk matrix. ZERO real registered deeds or RERA records are represented here.',
    dataSources: [
      '[DEMONSTRATION] Synthetic placeholder format illustrating IGR Gujarat Index-II provenance block',
      '[SOURCE-REPORTED] Revenue Department, Govt. of Gujarat — Jantri ASR format slot (non-market statutory floor)',
      '[SOURCE_UNAVAILABLE] GujRERA Disclosures — Stage E.1 governance slot awaiting authorised export',
      '[NOT_LOCATED] Municipal BU / Occupancy & Encumbrance Certificate slot — manual advocate verification required',
    ],
    metrics: {
      'Document Classification': 'DEMONSTRATION — NOT REAL PROPERTY EVIDENCE',
      'Property Identity (Sample)': 'Sample Grade-A Commercial Office · 2,500 sq.ft CARPET',
      'Indicative Valuation Range': 'DEMONSTRATION PLACEHOLDER (Real dossiers require >= 3 verified deeds)',
      'Five-Method Coverage': 'Sales Comp | Income Cap | Cost | Land Residual | DCF',
      '12-Factor Analytical Status': '11 Value Drivers (unscored if absent) | Factor 10 Legal Gate Separated',
      'Statutory Risk Matrix': '6 Dimensions: Title | GujRERA | Escrow | BU/Construction | Promoter | Litigation',
      'Gujarat Jantri Benchmark': 'Format Slot — Statutory floor ONLY (never market value)',
      'Rental & Investment Slot': 'Contractual lease & DCF IRR separated from Market Value',
      'Human-Review Gate': 'MANDATORY prior to any credit, underwriting, or legal decision',
    },
    assumptions: [
      'DEMONSTRATION NOTICE: This PDF exists solely to show institutional teams the structure, provenance discipline, and disclaimer language of a PROVENTA dossier.',
      'Real Property Dossiers pull strictly from verified/authorised case data, preserve source retrieval timestamps, and abstain cleanly with INSUFFICIENT_DATA when verified records are missing.',
      'Methodology Version: PROVENTA Institutional v6.0 | Unique Report ID: ' + reportId,
      'Valuation Confidence is reported independently from Statutory Risk Status (high confidence does NOT imply clear title).',
    ],
    limitations: [
      'DEMONSTRATION: Contains zero live property transactions, real valuations, or legal findings.',
      'Missing evidence slots (Index-II, EC, BU/Occupancy, Litigation) MUST be verified independently before capital commitment.',
      'Transfer charges, stamp-duty concessions, and GST rules must be verified against current Gujarat notifications.',
      'Professional verification required: IBBI-Registered Valuer, qualified advocate (30-yr title search & EC), and structural engineer.',
    ],
    nonCertifiedDisclaimer: INSTITUTIONAL_LEGAL_DISCLAIMER,
  });

  return { pdfBuffer, sha256, pageCount, reportId };
}

export function buildInstitutionalPortfolioDossierPdf(params: {
  portfolioName: string;
  organisationName?: string | null;
  isDemonstration: boolean;
  properties: PortfolioDossierPropertyInput[];
}): {
  pdfBuffer: Buffer;
  sha256: string;
  pageCount: number;
  reportId: string;
} {
  const hashSuffix = crypto
    .createHash('sha256')
    .update(`${params.portfolioName}:${params.properties.length}:${new Date().toISOString().slice(0, 10)}`)
    .digest('hex')
    .slice(0, 8)
    .toUpperCase();
  const prefix = params.isDemonstration ? 'PRV-DEMO-PORT' : 'PRV-PORT';
  const reportId = `${prefix}-${hashSuffix}`;
  const generatedAtIso = new Date().toISOString();

  const valuedProps = params.properties.filter(
    (p) => typeof p.valuationMidLakhs === 'number' && p.valuationMidLakhs > 0
  );
  const sumMin = valuedProps.reduce((s, p) => s + (p.valuationMinLakhs ?? p.valuationMidLakhs ?? 0), 0);
  const sumMax = valuedProps.reduce((s, p) => s + (p.valuationMaxLakhs ?? p.valuationMidLakhs ?? 0), 0);

  const promoterCounts: Record<string, number> = {};
  const localityCounts: Record<string, number> = {};
  for (const p of params.properties) {
    if (p.promoter && p.promoter.trim()) {
      const k = p.promoter.trim();
      promoterCounts[k] = (promoterCounts[k] ?? 0) + 1;
    }
    const loc = `${p.locality}, ${p.city}`;
    localityCounts[loc] = (localityCounts[loc] ?? 0) + 1;
  }

  const sharedPromoters = Object.entries(promoterCounts)
    .filter(([, count]) => count > 1)
    .map(([name, count]) => `${name} (${count} assets)`);

  const confCounts = params.properties.reduce<Record<string, number>>((acc, p) => {
    acc[p.confidenceLabel] = (acc[p.confidenceLabel] ?? 0) + 1;
    return acc;
  }, {});

  const riskCounts = params.properties.reduce<Record<string, number>>((acc, p) => {
    acc[p.riskStatus] = (acc[p.riskStatus] ?? 0) + 1;
    return acc;
  }, {});

  const unresolvedTotal = params.properties.reduce((s, p) => s + (p.unresolvedIssues?.length ?? 0), 0);

  const titlePrefix = params.isDemonstration ? '[DEMONSTRATION] ' : '';

  const { pdfBuffer, sha256, pageCount } = renderIntelligenceReportPdf({
    reportReference: reportId,
    reportType: 'PROPERTY_VALUATION',
    subjectTitle: `${titlePrefix}PORTFOLIO EXECUTIVE DOSSIER — ${params.portfolioName}`,
    generatedAtIso,
    geography: Object.keys(localityCounts).slice(0, 4).join(' | ') || 'Gujarat, India',
    confidenceLevel:
      valuedProps.length === 0 ? 'INSUFFICIENT_DATA' : valuedProps.length < params.properties.length ? 'LOW' : 'MODERATE',
    methodology: `${titlePrefix}PROVENTA Institutional Portfolio Screening v6.0 — Aggregate valuation range, confidence vs statutory risk distribution, shared promoter/project exposure, and unresolved evidence ledger.`,
    dataSources: [
      params.isDemonstration
        ? '[DEMONSTRATION] Format-only sample entries; ZERO real market valuations asserted.'
        : '[USER-SUBMITTED / SOURCE-REPORTED] Portfolio inputs supplied inside authenticated PROVENTA workspace.',
      '[SOURCE-REPORTED] Published Gujarat project catalogue metadata (/api/projects)',
      '[INSUFFICIENT_DATA] Live verified registered deed depth < 3 per corridor in public registry',
    ],
    metrics: {
      'Document Status': params.isDemonstration ? 'DEMONSTRATION (Illustrative Only)' : 'ANALYTICAL PORTFOLIO SUMMARY (Non-Certified)',
      'Organisation / Portfolio': `${params.organisationName || 'Institutional Workspace'} — ${params.portfolioName}`,
      'Total Properties Screened': `${params.properties.length} asset(s)`,
      'Properties With Valuation Range': `${valuedProps.length} / ${params.properties.length}`,
      'Aggregate Indicative Range':
        valuedProps.length > 0
          ? `INR ${(sumMin / 100).toFixed(2)} Cr to INR ${(sumMax / 100).toFixed(2)} Cr`
          : 'INSUFFICIENT_DATA (No valued inputs supplied)',
      'Confidence Distribution': Object.entries(confCounts).map(([k, v]) => `${k}: ${v}`).join(' | ') || 'N/A',
      'Statutory Risk Distribution': Object.entries(riskCounts).map(([k, v]) => `${k}: ${v}`).join(' | ') || 'N/A',
      'Shared Promoter Exposure': sharedPromoters.length > 0 ? sharedPromoters.join('; ') : 'None detected in supplied set',
      'Material Unresolved Issues': `${unresolvedTotal} flagged item(s)`,
    },
    assumptions: [
      `Unique Report ID: ${reportId} | Methodology Version: PROVENTA Institutional v6.0 | Generated: ${generatedAtIso}`,
      ...params.properties.slice(0, 12).map(
        (p, idx) =>
          `${idx + 1}. ${p.title} [${p.evidenceStatus}] — ${p.locality}, ${p.city} | ${p.assetCategory} | Conf: ${p.confidenceLabel} | Risk: ${p.riskStatus}${
            typeof p.valuationMidLakhs === 'number' ? ` | Est: INR ${p.valuationMidLakhs} Lakhs` : ' | Est: INSUFFICIENT_DATA'
          }`
      ),
    ],
    limitations: [
      ...(params.isDemonstration
        ? ['DEMONSTRATION: This portfolio dossier uses illustrative entries to demonstrate layout and exposure calculations.']
        : []),
      'Valuation confidence and statutory risk status are strictly separated.',
      'Missing documentation, unlocated BU/occupancy records, or unavailable litigation feeds require independent human verification.',
      'Not a certified IBBI valuation, bank collateral certificate, or legal title opinion.',
    ],
    nonCertifiedDisclaimer: INSTITUTIONAL_LEGAL_DISCLAIMER,
  });

  return { pdfBuffer, sha256, pageCount, reportId };
}
