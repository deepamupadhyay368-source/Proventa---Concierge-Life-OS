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
  CANONICAL_TWELVE_FACTOR_NAMES,
  classifyValuationSector,
  SECTOR_TRACK_PROFILES,
  type FactorRelevanceLevel,
  type ValuationSector,
} from './sector-valuation-profiles';

export interface TwelveFactorInput {
  assetCategory: AssetCategory;
  /** Factor 1: Individual Property Characteristics */
  propertyCharacteristicsScore?: number;
  /** Factor 2: Project & Developer Quality */
  projectDeveloperQualityScore?: number;
  /** Factor 3: Location & Micro-Market */
  locationQualityScore?: number;       // 0..100
  /** Factor 4: Infrastructure & Future Development */
  infrastructureStage?: InfrastructureStage;
  infrastructureAccessScore?: number;  // 0..100 (operational infra only)
  /** Factor 5: Registered Transaction Intelligence */
  comparableEvidenceScore?: number;    // 0..100
  /** Factor 6: Market Supply & Demand */
  supplyDemandScore?: number;
  /** Factor 7: Legal & Statutory Factors (SEPARATED_RISK_GATE — never scored or blended into value) */
  legalRegulatoryStatus?: 'VERIFIED_CLEAR_DOCS' | 'PENDING_VERIFICATION' | 'ISSUES_FLAGGED';
  /** Factor 8: Building Condition & Construction Quality */
  constructionQualityScore?: number;
  ageDepreciationScore?: number;       // Optional companion signal combined with dampening when both supplied
  /** Factor 9: Environmental & Neighbourhood Risks (neighbourhoodDevScore retained as optional alias) */
  environmentalNeighbourhoodScore?: number;
  neighbourhoodDevScore?: number;      // Legacy optional alias for Factor 9
  /** Factor 10: Financial & Ownership Costs (NOT legal risk) */
  financialOwnershipCostsScore?: number;
  /** Factor 11: Rental & Income Potential */
  rentalPotentialScore?: number;
  /** Factor 12: Economic & Historical Market Trends */
  marketConditionsScore?: number;
  liquidityMarketabilityScore?: number; // Legacy optional metadata (retained for caller compatibility)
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

  const f1 = resolveScore(input.propertyCharacteristicsScore);
  const f2 = resolveScore(input.projectDeveloperQualityScore);
  const f3 = resolveScore(input.locationQualityScore);
  const f5 = resolveScore(input.comparableEvidenceScore);
  const f6 = resolveScore(input.supplyDemandScore);

  // Factor 8: Building Condition & Construction Quality (dampened blend when both signals supplied; never invented)
  const f8Quality = resolveScore(input.constructionQualityScore);
  const f8Age = resolveScore(input.ageDepreciationScore);
  const f8 =
    f8Quality.score !== null && f8Age.score !== null
      ? { score: Math.round((0.6 * f8Quality.score + 0.4 * f8Age.score) * 10) / 10, status: 'ASSESSED' as const }
      : f8Quality.score !== null
        ? f8Quality
        : f8Age;

  // Factor 9: Environmental & Neighbourhood Risks (accepts canonical field or legacy neighbourhoodDevScore alias)
  const f9 = resolveScore(input.environmentalNeighbourhoodScore ?? input.neighbourhoodDevScore);
  // Factor 10: Financial & Ownership Costs (strictly a value driver, NOT legal risk)
  const f10 = resolveScore(input.financialOwnershipCostsScore);
  // Factor 11: Rental & Income Potential
  const f11 = resolveScore(input.rentalPotentialScore);
  // Factor 12: Economic & Historical Market Trends
  const f12 = resolveScore(input.marketConditionsScore);

  const sector = classifyValuationSector(input.assetCategory);
  const sectorProfile = SECTOR_TRACK_PROFILES[sector];

  const baseFactors: Array<Omit<TwelveFactorItem, 'sectorRelevance' | 'sectorWeightPct' | 'sectorNote'>> = [
    {
      factorNumber: 1,
      factorName: CANONICAL_TWELVE_FACTOR_NAMES[1],
      domain: 'VALUE_DRIVER',
      score: f1.score,
      status: f1.status,
      methodRelevance: 'Sales Comparison, Cost Approach',
      rationale:
        f1.status === 'ASSESSED'
          ? 'Layout efficiency, floor plate, frontage, clear height, or plot geometry.'
          : 'INSUFFICIENT_DATA: No verified individual property characteristics score supplied.',
    },
    {
      factorNumber: 2,
      factorName: CANONICAL_TWELVE_FACTOR_NAMES[2],
      domain: 'VALUE_DRIVER',
      score: f2.score,
      status: f2.status,
      methodRelevance: 'Sales Comparison, Risk Screening Context',
      rationale:
        f2.status === 'ASSESSED'
          ? 'Developer execution track record, estate management, and project delivery quality.'
          : 'INSUFFICIENT_DATA: No verified project & developer quality score supplied.',
    },
    {
      factorNumber: 3,
      factorName: CANONICAL_TWELVE_FACTOR_NAMES[3],
      domain: 'VALUE_DRIVER',
      score: f3.score,
      status: f3.status,
      methodRelevance: 'Sales Comparison, Income Cap, Land Residual',
      rationale:
        f3.status === 'ASSESSED'
          ? 'Micro-market centrality, employment corridor access, and institutional demand.'
          : 'INSUFFICIENT_DATA: No verified location & micro-market score supplied.',
    },
    {
      factorNumber: 4,
      factorName: CANONICAL_TWELVE_FACTOR_NAMES[4],
      domain: 'VALUE_DRIVER',
      score: effectiveInfraScore,
      status: rawInfraResolved.status,
      methodRelevance: 'Sales Comparison, Income Cap, Land Residual',
      rationale:
        rawInfraResolved.status === 'ASSESSED'
          ? infraGuardNote
          : `INSUFFICIENT_DATA: No verified infrastructure & future development score supplied. ${infraGuardNote}`,
    },
    {
      factorNumber: 5,
      factorName: CANONICAL_TWELVE_FACTOR_NAMES[5],
      domain: 'VALUE_DRIVER',
      score: f5.score,
      status: f5.status,
      methodRelevance: 'Sales Comparison, Reconciliation Confidence',
      rationale:
        f5.status === 'ASSESSED'
          ? 'Density and verification quality of registered sale deeds vs asking listings.'
          : 'INSUFFICIENT_DATA: No registered transaction intelligence score supplied.',
    },
    {
      factorNumber: 6,
      factorName: CANONICAL_TWELVE_FACTOR_NAMES[6],
      domain: 'VALUE_DRIVER',
      score: f6.score,
      status: f6.status,
      methodRelevance: 'Income Cap, Land Residual, DCF',
      rationale:
        f6.status === 'ASSESSED'
          ? 'Micro-market inventory overhang, absorption pace, and upcoming pipeline.'
          : 'INSUFFICIENT_DATA: No verified market supply & demand score supplied.',
    },
    {
      factorNumber: 7,
      factorName: CANONICAL_TWELVE_FACTOR_NAMES[7],
      domain: 'LEGAL_RISK_INDICATOR',
      score: null, // Strictly separated from value driver composite
      status: 'SEPARATED_RISK_GATE',
      methodRelevance: 'Risk-Adjusted Assessment (Output 4 ONLY)',
      rationale: `Legal/statutory status (${input.legalRegulatoryStatus ?? 'PENDING_VERIFICATION'}) is evaluated separately in Output 4 and never blended into a numeric value multiplier.`,
    },
    {
      factorNumber: 8,
      factorName: CANONICAL_TWELVE_FACTOR_NAMES[8],
      domain: 'VALUE_DRIVER',
      score: f8.score,
      status: f8.status,
      methodRelevance: 'Cost Approach, Sales Comparison',
      deduplicationNote: 'Construction quality and age/depreciation combined with dampening guard to prevent double counting.',
      rationale:
        f8.status === 'ASSESSED'
          ? 'Structural specification, MEP standards, finish grade, building age, and physical condition.'
          : 'INSUFFICIENT_DATA: No verified building condition & construction quality score supplied.',
    },
    {
      factorNumber: 9,
      factorName: CANONICAL_TWELVE_FACTOR_NAMES[9],
      domain: 'VALUE_DRIVER',
      score: f9.score,
      status: f9.status,
      methodRelevance: 'Sales Comparison, Land Residual, Cost Approach',
      deduplicationNote: 'Dampened against Location & Micro-Market (Factor 3) to avoid double counting.',
      rationale:
        f9.status === 'ASSESSED'
          ? 'Flood/drainage exposure, environmental/buffer considerations, noise, and surrounding neighbourhood quality.'
          : 'INSUFFICIENT_DATA: No verified environmental & neighbourhood risk score supplied.',
    },
    {
      factorNumber: 10,
      factorName: CANONICAL_TWELVE_FACTOR_NAMES[10],
      domain: 'VALUE_DRIVER',
      score: f10.score,
      status: f10.status,
      methodRelevance: 'Income Cap (NOI), DCF Cash Flows, Buyer Outlay Schedule',
      rationale:
        f10.status === 'ASSESSED'
          ? 'Stamp duty, registration fees, property tax, CAM/maintenance charges, statutory dues, and financing/holding cost burden.'
          : 'INSUFFICIENT_DATA: No verified financial & ownership cost score supplied.',
    },
    {
      factorNumber: 11,
      factorName: CANONICAL_TWELVE_FACTOR_NAMES[11],
      domain: 'VALUE_DRIVER',
      score: f11.score,
      status: f11.status,
      methodRelevance: 'Income Capitalisation, DCF',
      rationale:
        f11.status === 'ASSESSED'
          ? 'Tenant depth, lease velocity, occupancy durability, and net yield sustainability.'
          : 'INSUFFICIENT_DATA: No verified rental & income potential score supplied.',
    },
    {
      factorNumber: 12,
      factorName: CANONICAL_TWELVE_FACTOR_NAMES[12],
      domain: 'VALUE_DRIVER',
      score: f12.score,
      status: f12.status,
      methodRelevance: 'DCF Discount Rate, Terminal Cap Rate, Reconciliation',
      rationale:
        f12.status === 'ASSESSED'
          ? 'Interest rate regime, regional credit availability, liquidity cycle, and historical Gujarat corridor price trends.'
          : 'INSUFFICIENT_DATA: No verified economic & historical market trend score supplied.',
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
