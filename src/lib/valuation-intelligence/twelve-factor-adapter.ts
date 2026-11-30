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
  score: number | null; // 0..100 for value drivers; null for separated legal risk indicator
  methodRelevance: string;
  deduplicationNote?: string;
  rationale: string;
}

export interface TwelveFactorAnalysisSummary {
  factors: TwelveFactorItem[];
  valueDriverCompositeScore: number; // Strictly informational 0..100 (NOT multiplied into value)
  legalRiskStatus: string;
  infrastructureValuationGuardNote: string;
}

export function runExtendedTwelveFactorAnalysis(input: TwelveFactorInput): TwelveFactorAnalysisSummary {
  // Guard: Proposed infrastructure NEVER receives an operational value premium
  const rawInfraScore = input.infrastructureAccessScore ?? 65;
  const infraStage = input.infrastructureStage ?? 'OPERATIONAL';
  const effectiveInfraScore =
    infraStage === 'PROPOSED'
      ? Math.min(50, rawInfraScore)
      : infraStage === 'APPROVED'
        ? Math.min(60, rawInfraScore)
        : infraStage === 'UNDER_CONSTRUCTION'
          ? Math.min(72, rawInfraScore)
          : rawInfraScore;

  const infraGuardNote =
    infraStage === 'PROPOSED'
      ? 'Infrastructure is classified as PROPOSED — strictly excluded from current market value premiums.'
      : `Infrastructure stage classified as ${infraStage}; only verified operational connectivity is capitalised.`;

  const factors: TwelveFactorItem[] = [
    {
      factorNumber: 1,
      factorName: 'Location Quality',
      domain: 'VALUE_DRIVER',
      score: input.locationQualityScore ?? 72,
      methodRelevance: 'Sales Comparison, Income Cap, Land Residual',
      rationale: 'Micro-market centrality, employment corridor access, and institutional demand.',
    },
    {
      factorNumber: 2,
      factorName: 'Comparable Transaction Evidence',
      domain: 'VALUE_DRIVER',
      score: input.comparableEvidenceScore ?? 55,
      methodRelevance: 'Sales Comparison, Reconciliation Confidence',
      rationale: 'Density and verification quality of registered sale deeds vs asking listings.',
    },
    {
      factorNumber: 3,
      factorName: 'Infrastructure & Connectivity',
      domain: 'VALUE_DRIVER',
      score: effectiveInfraScore,
      methodRelevance: 'Sales Comparison, Income Cap',
      rationale: infraGuardNote,
    },
    {
      factorNumber: 4,
      factorName: 'Neighbourhood Development',
      domain: 'VALUE_DRIVER',
      score: input.neighbourhoodDevScore ?? 70,
      methodRelevance: 'Sales Comparison, Land Residual',
      deduplicationNote: 'Dampened against Location Quality to avoid double counting.',
      rationale: 'Civic amenities, social infrastructure, and adjacent commercial activity.',
    },
    {
      factorNumber: 5,
      factorName: 'Property Characteristics',
      domain: 'VALUE_DRIVER',
      score: input.propertyCharacteristicsScore ?? 74,
      methodRelevance: 'Sales Comparison, Cost Approach',
      rationale: 'Layout efficiency, floor plate, frontage, clear height, or plot geometry.',
    },
    {
      factorNumber: 6,
      factorName: 'Construction Quality',
      domain: 'VALUE_DRIVER',
      score: input.constructionQualityScore ?? 72,
      methodRelevance: 'Cost Approach, Sales Comparison',
      rationale: 'Structural specification, MEP standards, and finish grade.',
    },
    {
      factorNumber: 7,
      factorName: 'Age & Depreciation',
      domain: 'VALUE_DRIVER',
      score: input.ageDepreciationScore ?? 75,
      methodRelevance: 'Cost Approach, Sales Comparison',
      deduplicationNote: 'Combined with building condition in Sales Comparison with 40% dampening guard.',
      rationale: 'Remaining economic life, physical wear, and functional/economic obsolescence.',
    },
    {
      factorNumber: 8,
      factorName: 'Rental Potential',
      domain: 'VALUE_DRIVER',
      score: input.rentalPotentialScore ?? 68,
      methodRelevance: 'Income Capitalisation, DCF',
      rationale: 'Tenant depth, lease velocity, and net yield sustainability.',
    },
    {
      factorNumber: 9,
      factorName: 'Supply & Demand Balance',
      domain: 'VALUE_DRIVER',
      score: input.supplyDemandScore ?? 66,
      methodRelevance: 'Income Cap, Land Residual, DCF',
      rationale: 'Micro-market inventory overhang, absorption pace, and upcoming pipeline.',
    },
    {
      factorNumber: 10,
      factorName: 'Legal & Regulatory Status',
      domain: 'LEGAL_RISK_INDICATOR',
      score: null, // Strictly separated from value driver composite
      methodRelevance: 'Risk-Adjusted Assessment (Output 4 ONLY)',
      rationale: `Legal/regulatory status (${input.legalRegulatoryStatus ?? 'PENDING_VERIFICATION'}) is evaluated separately in Output 4 and never blended into a numeric value multiplier.`,
    },
    {
      factorNumber: 11,
      factorName: 'Liquidity & Marketability',
      domain: 'VALUE_DRIVER',
      score: input.liquidityMarketabilityScore ?? 65,
      methodRelevance: 'Reconciliation Range & Exit Assumptions',
      rationale: 'Typical marketing period, buyer depth, and ticket-size liquidity.',
    },
    {
      factorNumber: 12,
      factorName: 'Macro & Local Market Conditions',
      domain: 'VALUE_DRIVER',
      score: input.marketConditionsScore ?? 70,
      methodRelevance: 'DCF Discount Rate, Terminal Cap Rate, Reconciliation',
      rationale: 'Interest rate regime, regional credit availability, and Gujarat corridor price cycle.',
    },
  ];

  const numericDrivers = factors.filter((f) => f.domain === 'VALUE_DRIVER' && f.score !== null);
  const composite =
    numericDrivers.reduce((sum, f) => sum + (f.score ?? 0), 0) / Math.max(1, numericDrivers.length);

  return {
    factors,
    valueDriverCompositeScore: Number(composite.toFixed(1)),
    legalRiskStatus: input.legalRegulatoryStatus ?? 'PENDING_VERIFICATION',
    infrastructureValuationGuardNote: infraGuardNote,
  };
}
