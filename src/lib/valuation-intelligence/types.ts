/**
 * PROVENTA — Valuation Intelligence Engine (Multi-Method, All Asset Classes)
 * Core domain types, decimal/paise-safe helpers, and statutory limitations.
 */

export type AssetCategory =
  | 'RESIDENTIAL_APARTMENT'
  | 'VILLA_INDEPENDENT_HOUSE'
  | 'COMMERCIAL_OFFICE'
  | 'RETAIL'
  | 'INDUSTRIAL_BUILDING'
  | 'WAREHOUSE_LOGISTICS'
  | 'INDUSTRIAL_PLOT'
  | 'VACANT_URBAN_LAND'
  | 'AGRICULTURAL_LAND'
  | 'DEVELOPMENT_LAND'
  | 'SPECIALISED_ASSET';

export const ALL_ASSET_CATEGORIES: AssetCategory[] = [
  'RESIDENTIAL_APARTMENT',
  'VILLA_INDEPENDENT_HOUSE',
  'COMMERCIAL_OFFICE',
  'RETAIL',
  'INDUSTRIAL_BUILDING',
  'WAREHOUSE_LOGISTICS',
  'INDUSTRIAL_PLOT',
  'VACANT_URBAN_LAND',
  'AGRICULTURAL_LAND',
  'DEVELOPMENT_LAND',
  'SPECIALISED_ASSET',
];

export type ValuationPurpose =
  | 'MARKET_SALE'
  | 'PURCHASE_DECISION'
  | 'RENTAL_ASSESSMENT'
  | 'INVESTMENT_ANALYSIS'
  | 'DEVELOPMENT_FEASIBILITY'
  | 'PORTFOLIO_REVIEW'
  | 'INTERNAL_UNDERWRITING';

export type MeasurementUnit = 'SQ_FT' | 'SQ_M' | 'SQ_YD' | 'ACRE' | 'HECTARE' | 'BIGHA';

export type AreaDefinition =
  | 'CARPET'
  | 'BUILT_UP'
  | 'SUPER_BUILT_UP'
  | 'PLOT'
  | 'LAND_RECORD';

export type ValuationMethodCode =
  | 'SALES_COMPARISON'
  | 'INCOME_CAPITALISATION'
  | 'COST_APPROACH'
  | 'LAND_RESIDUAL'
  | 'DCF';

export type MethodSelectionStatus =
  | 'PRIMARY'
  | 'SUPPORTING'
  | 'INAPPLICABLE'
  | 'INSUFFICIENT_EVIDENCE';

export type EvidenceClassification =
  | 'OFFICIAL_VERIFIED_RECORD'
  | 'OFFICIAL_GUIDANCE_DATA'
  | 'VERIFIED_TRANSACTION'
  | 'LICENSED_THIRD_PARTY_DATA'
  | 'PUBLIC_MARKET_LISTING'
  | 'USER_PROVIDED_DOCUMENT'
  | 'ESTIMATED_MODEL_DERIVED';

export type ConfidenceLabel =
  | 'HIGH'
  | 'MEDIUM'
  | 'LOW'
  | 'INSUFFICIENT_EVIDENCE';

export type InfrastructureStage =
  | 'OPERATIONAL'
  | 'APPROVED'
  | 'UNDER_CONSTRUCTION'
  | 'PROPOSED';

export const VALUATION_STATUTORY_DISCLAIMER =
  'AUTOMATED VALUATION INTELLIGENCE DISCLAIMER: This PROVENTA Valuation Intelligence output is an automated, evidence-based estimate generated for informational and analytical decision support. It is NOT a certified valuation, statutory valuation, bank-approved valuation, Registered Valuer opinion under Indian law (IBBI / Companies Act / Wealth Tax Act), or formal legal title opinion. Government guidance values (such as Gujarat Jantri) are statutory stamp-duty benchmarks and do NOT represent market value. Advertised listing prices and asking rents are supplementary market indicators and do NOT represent completed registered consideration or contractual rent. For regulated, lending, statutory, or legal use, engage a qualified Registered Valuer and advocate.';

/** Convert INR rupees to integer paise safely using BigInt. */
export function rupeesToPaise(rupees: number): bigint {
  if (!Number.isFinite(rupees)) return BigInt(0);
  return BigInt(Math.round(rupees * 100));
}

/** Convert integer paise back to INR rupees (2-decimal exact). */
export function paiseToRupees(paise: bigint): number {
  return Number(paise) / 100;
}

/** Format integer paise to institutional INR Cr / Lakhs string. */
export function formatPaiseInr(paise: bigint | null | undefined): string {
  if (paise === null || paise === undefined) return 'Insufficient Evidence';
  const rupees = Number(paise) / 100;
  const abs = Math.abs(rupees);
  const sign = rupees < 0 ? '-' : '';
  if (abs >= 10000000) {
    return `${sign}INR ${(abs / 10000000).toFixed(2)} Cr`;
  }
  if (abs >= 100000) {
    return `${sign}INR ${(abs / 100000).toFixed(2)} Lakhs`;
  }
  return `${sign}INR ${Math.round(abs).toLocaleString('en-IN')}`;
}

export interface MethodResultSummary {
  method: ValuationMethodCode;
  selectionStatus: MethodSelectionStatus;
  selectionRationale: string;
  indicatedValuePaise: bigint | null;
  rangeMinPaise: bigint | null;
  rangeMaxPaise: bigint | null;
  unitRatePaise: bigint | null;
  unitRateBasis: string | null;
  evidenceScore: number; // 0..100
  assumptions: string[];
  limitations: string[];
  calculationTrace: Record<string, unknown>;
}
