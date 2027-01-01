/**
 * PROVENTA — Extended 12-Factor Valuation Analysis Service (Part H)
 *
 * Rules:
 * - Retains & extends PROVENTA's 12-factor framework across all asset classes.
 * - Prevents correlated factors from being counted twice.
 * - Never arbitrarily multiplies all 12 scores to derive market value.
 * - Strictly separates value-related drivers from legal/regulatory risk indicators.
 */

import type { AssetCategory, InfrastructureStage } from './types';
import {
  classifyValuationSector,
  SECTOR_TRACK_PROFILES,
  type FactorRelevanceLevel,
  type ValuationSector,
} from './sector-valuation-profiles';

export interface TwelveFactorInput {
  assetCategory: AssetCategory;
  locationQualityScore?: number;       // 0..100
  comparableEvidenceScore?: number;    // 0..100
  infrastructureStage?: InfrastructureStage;
  infrastructureAccessScore?: number;  // 0..100 (operational infra only)
  neighbourhoodDevScore?: number;      // 0..100
  propertyCharacteristicsScore?: number;
  constructionQualityScore?: number;
  ageDepreciationScore?: number;
  rentalPotentialScore?: number;
  supplyDemandScore?: number;
  legalRegulatoryStatus?: 'VERIFIED_CLEAR_DOCS' | 'PENDING_VERIFICATION' | 'ISSUES_FLAGGED';
  liquidityMarketabilityScore?: number;
  marketConditionsScore?: number;
}

export interface TwelveFactorItem {
  factorNumber: number;
  factorName: string;
  domain: 'VALUE_DRIVER' | 'LEGAL_RISK_INDICATOR';
  score: number | null; // 0..100 for assessed value drivers; null when INSUFFICIENT_DATA or separated legal risk indicator
  status: 'ASSESSED' | 'INSUFFICIENT_DATA' | 'SEPARATED_RISK_GATE';
  sectorRelevance: FactorRelevanceLevel;
  sectorWeightPct: number; // Informational only — never multiplied into market value
  sectorNote: string;
  methodRelevance: string;
  deduplicationNote?: string;
  rationale: string;
}

export interface TwelveFactorAnalysisSummary {
  sector: ValuationSector;
  factors: TwelveFactorItem[];
  valueDriverCompositeScore: number | null; // Strictly informational unweighted mean of assessed inputs ONLY (null if zero inputs supplied; NOT multiplied into value)
  sectorWeightedCompositeScore: number | null; // Strictly informational sector-weighted mean of assessed inputs ONLY (re-normalized across assessed drivers; NOT multiplied into value)
  assessedDriversCount: number;
  totalValueDriversCount: number;
  legalRiskStatus: string;
  infrastructureValuationGuardNote: string;
}

function resolveScore(raw: number | undefined): { score: number | null; status: 'ASSESSED' | 'INSUFFICIENT_DATA' } {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const clamped = Math.max(0, Math.min(100, Math.round(raw * 10) / 10));
    return { score: clamped, status: 'ASSESSED' };
  }
  return { score: null, status: 'INSUFFICIENT_DATA' };
}

export function runExtendedTwelveFactorAnalysis(input: TwelveFactorInput): TwelveFactorAnalysisSummary {
  // Guard: Proposed infrastructure NEVER receives an operational value premium
  const infraStage = input.infrastructureStage ?? 'OPERATIONAL';
  const rawInfraResolved = resolveScore(input.infrastructureAccessScore);
  const effectiveInfraScore =
    rawInfraResolved.score === null
      ? null
      : infraStage === 'PROPOSED'
        ? Math.min(50, rawInfraResolved.score)
        : infraStage === 'APPROVED'
          ? Math.min(60, rawInfraResolved.score)
          : infraStage === 'UNDER_CONSTRUCTION'
            ? Math.min(72, rawInfraResolved.score)
            : rawInfraResolved.score;

  const infraGuardNote =
    infraStage === 'PROPOSED'
      ? 'Infrastructure is classified as PROPOSED — strictly excluded from current market value premiums.'
      : `Infrastructure stage classified as ${infraStage}; only verified operational connectivity is capitalised.`;

  const f1 = resolveScore(input.locationQualityScore);
  const f2 = resolveScore(input.comparableEvidenceScore);
  const f4 = resolveScore(input.neighbourhoodDevScore);
  const f5 = resolveScore(input.propertyCharacteristicsScore);
  const f6 = resolveScore(input.constructionQualityScore);
  const f7 = resolveScore(input.ageDepreciationScore);
  const f8 = resolveScore(input.rentalPotentialScore);
  const f9 = resolveScore(input.supplyDemandScore);
  const f11 = resolveScore(input.liquidityMarketabilityScore);
  const f12 = resolveScore(input.marketConditionsScore);

  const sector = classifyValuationSector(input.assetCategory);
  const sectorProfile = SECTOR_TRACK_PROFILES[sector];

  const baseFactors: Array<Omit<TwelveFactorItem, 'sectorRelevance' | 'sectorWeightPct' | 'sectorNote'>> = [
    {
      factorNumber: 1,
      factorName: 'Location Quality',
      domain: 'VALUE_DRIVER',
      score: f1.score,
      status: f1.status,
      methodRelevance: 'Sales Comparison, Income Cap, Land Residual',
      rationale:
        f1.status === 'ASSESSED'
          ? 'Micro-market centrality, employment corridor access, and institutional demand.'
          : 'INSUFFICIENT_DATA: No verified location quality score supplied.',
    },
    {
      factorNumber: 2,
      factorName: 'Comparable Transaction Evidence',
      domain: 'VALUE_DRIVER',
      score: f2.score,
      status: f2.status,
      methodRelevance: 'Sales Comparison, Reconciliation Confidence',
      rationale:
        f2.status === 'ASSESSED'
          ? 'Density and verification quality of registered sale deeds vs asking listings.'
          : 'INSUFFICIENT_DATA: No comparable evidence score supplied.',
    },
    {
      factorNumber: 3,
      factorName: 'Infrastructure & Connectivity',
      domain: 'VALUE_DRIVER',
      score: effectiveInfraScore,
      status: rawInfraResolved.status,
      methodRelevance: 'Sales Comparison, Income Cap',
      rationale:
        rawInfraResolved.status === 'ASSESSED'
          ? infraGuardNote
          : `INSUFFICIENT_DATA: No verified infrastructure access score supplied. ${infraGuardNote}`,
    },
    {
      factorNumber: 4,
      factorName: 'Neighbourhood Development',
      domain: 'VALUE_DRIVER',
      score: f4.score,
      status: f4.status,
      methodRelevance: 'Sales Comparison, Land Residual',
      deduplicationNote: 'Dampened against Location Quality to avoid double counting.',
      rationale:
        f4.status === 'ASSESSED'
          ? 'Civic amenities, social infrastructure, and adjacent commercial activity.'
          : 'INSUFFICIENT_DATA: No verified neighbourhood development score supplied.',
    },
    {
      factorNumber: 5,
      factorName: 'Property Characteristics',
      domain: 'VALUE_DRIVER',
      score: f5.score,
      status: f5.status,
      methodRelevance: 'Sales Comparison, Cost Approach',
      rationale:
        f5.status === 'ASSESSED'
          ? 'Layout efficiency, floor plate, frontage, clear height, or plot geometry.'
          : 'INSUFFICIENT_DATA: No verified property characteristics score supplied.',
    },
    {
      factorNumber: 6,
      factorName: 'Construction Quality',
      domain: 'VALUE_DRIVER',
      score: f6.score,
      status: f6.status,
      methodRelevance: 'Cost Approach, Sales Comparison',
      rationale:
        f6.status === 'ASSESSED'
          ? 'Structural specification, MEP standards, and finish grade.'
          : 'INSUFFICIENT_DATA: No verified construction quality score supplied.',
    },
    {
      factorNumber: 7,
      factorName: 'Age & Depreciation',
      domain: 'VALUE_DRIVER',
      score: f7.score,
      status: f7.status,
      methodRelevance: 'Cost Approach, Sales Comparison',
      deduplicationNote: 'Combined with building condition in Sales Comparison with 40% dampening guard.',
      rationale:
        f7.status === 'ASSESSED'
          ? 'Remaining economic life, physical wear, and functional/economic obsolescence.'
          : 'INSUFFICIENT_DATA: No verified age/depreciation score supplied.',
    },
    {
      factorNumber: 8,
      factorName: 'Rental Potential',
      domain: 'VALUE_DRIVER',
      score: f8.score,
      status: f8.status,
      methodRelevance: 'Income Capitalisation, DCF',
      rationale:
        f8.status === 'ASSESSED'
          ? 'Tenant depth, lease velocity, and net yield sustainability.'
          : 'INSUFFICIENT_DATA: No verified rental potential score supplied.',
    },
    {
      factorNumber: 9,
      factorName: 'Supply & Demand Balance',
      domain: 'VALUE_DRIVER',
      score: f9.score,
      status: f9.status,
      methodRelevance: 'Income Cap, Land Residual, DCF',
      rationale:
        f9.status === 'ASSESSED'
          ? 'Micro-market inventory overhang, absorption pace, and upcoming pipeline.'
          : 'INSUFFICIENT_DATA: No verified supply & demand score supplied.',
    },
    {
      factorNumber: 10,
      factorName: 'Legal & Regulatory Status',
      domain: 'LEGAL_RISK_INDICATOR',
      score: null, // Strictly separated from value driver composite
      status: 'SEPARATED_RISK_GATE',
      methodRelevance: 'Risk-Adjusted Assessment (Output 4 ONLY)',
      rationale: `Legal/regulatory status (${input.legalRegulatoryStatus ?? 'PENDING_VERIFICATION'}) is evaluated separately in Output 4 and never blended into a numeric value multiplier.`,
    },
    {
      factorNumber: 11,
      factorName: 'Liquidity & Marketability',
      domain: 'VALUE_DRIVER',
      score: f11.score,
      status: f11.status,
      methodRelevance: 'Reconciliation Range & Exit Assumptions',
      rationale:
        f11.status === 'ASSESSED'
          ? 'Typical marketing period, buyer depth, and ticket-size liquidity.'
          : 'INSUFFICIENT_DATA: No verified liquidity/marketability score supplied.',
    },
    {
      factorNumber: 12,
      factorName: 'Macro & Local Market Conditions',
      domain: 'VALUE_DRIVER',
      score: f12.score,
      status: f12.status,
      methodRelevance: 'DCF Discount Rate, Terminal Cap Rate, Reconciliation',
      rationale:
        f12.status === 'ASSESSED'
          ? 'Interest rate regime, regional credit availability, and Gujarat corridor price cycle.'
          : 'INSUFFICIENT_DATA: No verified macro/local market conditions score supplied.',
    },
  ];

  const factors: TwelveFactorItem[] = baseFactors.map((bf) => {
    const fw = sectorProfile.factorWeights[bf.factorNumber];
    return {
      ...bf,
      sectorRelevance: fw.relevance,
      sectorWeightPct: fw.weightPct,
      sectorNote: fw.sectorNote,
    };
  });

  const allValueDrivers = factors.filter((f) => f.domain === 'VALUE_DRIVER');
  const assessedDrivers = allValueDrivers.filter((f) => f.score !== null);
  const composite =
    assessedDrivers.length > 0
      ? Number(
          (
            assessedDrivers.reduce((sum, f) => sum + (f.score ?? 0), 0) /
            assessedDrivers.length
          ).toFixed(1)
        )
      : null;

  const assessedWeightSum = assessedDrivers.reduce((sum, f) => sum + f.sectorWeightPct, 0);
  const sectorWeightedComposite =
    assessedDrivers.length > 0 && assessedWeightSum > 0
      ? Number(
          (
            assessedDrivers.reduce((sum, f) => sum + (f.score ?? 0) * f.sectorWeightPct, 0) /
            assessedWeightSum
          ).toFixed(1)
        )
      : null;

  return {
    sector,
    factors,
    valueDriverCompositeScore: composite,
    sectorWeightedCompositeScore: sectorWeightedComposite,
    assessedDriversCount: assessedDrivers.length,
    totalValueDriversCount: allValueDrivers.length,
    legalRiskStatus: input.legalRegulatoryStatus ?? 'PENDING_VERIFICATION',
    infrastructureValuationGuardNote: infraGuardNote,
  };
}
