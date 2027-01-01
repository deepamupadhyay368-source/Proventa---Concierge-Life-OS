/**
 * PROVENTA — Automatic Methodology Selection Service (Part D)
 *
 * Selects PRIMARY, SUPPORTING, INAPPLICABLE, or INSUFFICIENT_EVIDENCE
 * across all 11 asset categories based on property category, valuation purpose,
 * and actual available evidence. Never fabricates an output when evidence is missing.
 */

import type {
  AssetCategory,
  MethodSelectionStatus,
  ValuationMethodCode,
  ValuationPurpose,
} from './types';

export interface EvidenceAvailabilityProfile {
  verifiedComparableCount: number;
  listingComparableCount: number;
  hasRentalEvidence: boolean;
  hasLocalCapRateEvidence: boolean;
  hasLandValueEvidence: boolean;
  hasConstructionCostEvidence: boolean;
  hasVerifiedZoningAndFsi: boolean;
  hasDevelopmentBudgetInputs: boolean;
  hasDcfProjectionInputs: boolean;
}

export interface MethodSelectionDecision {
  method: ValuationMethodCode;
  status: MethodSelectionStatus;
  rationale: string;
}

const DEFAULT_PRIMARY_MAP: Record<AssetCategory, ValuationMethodCode[]> = {
  RESIDENTIAL_APARTMENT: ['SALES_COMPARISON'],
  VILLA_INDEPENDENT_HOUSE: ['SALES_COMPARISON', 'COST_APPROACH'],
  COMMERCIAL_OFFICE: ['INCOME_CAPITALISATION', 'SALES_COMPARISON'],
  RETAIL: ['INCOME_CAPITALISATION', 'SALES_COMPARISON'],
  INDUSTRIAL_BUILDING: ['COST_APPROACH', 'INCOME_CAPITALISATION'],
  WAREHOUSE_LOGISTICS: ['INCOME_CAPITALISATION', 'SALES_COMPARISON'],
  INDUSTRIAL_PLOT: ['SALES_COMPARISON'],
  VACANT_URBAN_LAND: ['SALES_COMPARISON', 'LAND_RESIDUAL'],
  AGRICULTURAL_LAND: ['SALES_COMPARISON'],
  DEVELOPMENT_LAND: ['LAND_RESIDUAL', 'SALES_COMPARISON'],
  SPECIALISED_ASSET: ['COST_APPROACH', 'INCOME_CAPITALISATION'],
};

const DEFAULT_SUPPORTING_MAP: Record<AssetCategory, ValuationMethodCode[]> = {
  RESIDENTIAL_APARTMENT: ['INCOME_CAPITALISATION', 'COST_APPROACH', 'DCF'],
  VILLA_INDEPENDENT_HOUSE: ['INCOME_CAPITALISATION', 'DCF'],
  COMMERCIAL_OFFICE: ['DCF', 'COST_APPROACH'],
  RETAIL: ['DCF', 'COST_APPROACH'],
  INDUSTRIAL_BUILDING: ['SALES_COMPARISON', 'DCF'],
  WAREHOUSE_LOGISTICS: ['DCF', 'COST_APPROACH'],
  INDUSTRIAL_PLOT: ['LAND_RESIDUAL', 'DCF'],
  VACANT_URBAN_LAND: ['DCF'],
  AGRICULTURAL_LAND: ['INCOME_CAPITALISATION'],
  DEVELOPMENT_LAND: ['DCF'],
  SPECIALISED_ASSET: ['DCF', 'SALES_COMPARISON'],
};

const ALL_METHODS: ValuationMethodCode[] = [
  'SALES_COMPARISON',
  'INCOME_CAPITALISATION',
  'COST_APPROACH',
  'LAND_RESIDUAL',
  'DCF',
];

export function selectValuationMethodologies(params: {
  assetCategory: AssetCategory;
  valuationPurpose: ValuationPurpose;
  evidence: EvidenceAvailabilityProfile;
}): MethodSelectionDecision[] {
  const { assetCategory, valuationPurpose, evidence } = params;
  const primarySet = new Set(DEFAULT_PRIMARY_MAP[assetCategory]);
  const supportingSet = new Set(DEFAULT_SUPPORTING_MAP[assetCategory]);

  // Purpose-driven elevation
  if (valuationPurpose === 'INVESTMENT_ANALYSIS' && evidence.hasDcfProjectionInputs) {
    primarySet.add('DCF');
  }
  if (valuationPurpose === 'RENTAL_ASSESSMENT' && evidence.hasRentalEvidence) {
    primarySet.add('INCOME_CAPITALISATION');
  }
  if (
    valuationPurpose === 'DEVELOPMENT_FEASIBILITY' &&
    (assetCategory === 'DEVELOPMENT_LAND' ||
      assetCategory === 'VACANT_URBAN_LAND' ||
      assetCategory === 'INDUSTRIAL_PLOT')
  ) {
    primarySet.add('LAND_RESIDUAL');
  }

  return ALL_METHODS.map((method): MethodSelectionDecision => {
    const isPrimary = primarySet.has(method);
    const isSupporting = supportingSet.has(method);

    if (!isPrimary && !isSupporting) {
      return {
        method,
        status: 'INAPPLICABLE',
        rationale: `${method.replace(/_/g, ' ')} is not a recognised primary or supporting approach for ${assetCategory.replace(/_/g, ' ')}.`,
      };
    }

    const baseRole: MethodSelectionStatus = isPrimary ? 'PRIMARY' : 'SUPPORTING';

    if (method === 'SALES_COMPARISON') {
      const MIN_VERIFIED_COMPARABLES = 3;
      if (evidence.verifiedComparableCount < MIN_VERIFIED_COMPARABLES) {
        return {
          method,
          status: 'INSUFFICIENT_EVIDENCE',
          rationale:
            evidence.verifiedComparableCount === 0
              ? `Sales Comparison requires at least ${MIN_VERIFIED_COMPARABLES} eligible verified registered transactions (0 found). ${evidence.listingComparableCount} asking listing(s) are retained strictly as supplementary market context and cannot substitute for registered deeds.`
              : `Sales Comparison requires at least ${MIN_VERIFIED_COMPARABLES} eligible verified registered transactions (${evidence.verifiedComparableCount} found). ${evidence.listingComparableCount} asking listing(s) cannot fill the evidence gap.`,
        };
      }
      return {
        method,
        status: baseRole,
        rationale: `Selected as ${baseRole} based strictly on ${evidence.verifiedComparableCount} eligible verified registered transaction(s). ${evidence.listingComparableCount} asking listing(s) tracked separately as non-weighted market context.`,
      };
    }

    if (method === 'INCOME_CAPITALISATION') {
      if (!evidence.hasRentalEvidence || !evidence.hasLocalCapRateEvidence) {
        return {
          method,
          status: 'INSUFFICIENT_EVIDENCE',
          rationale:
            'Income Capitalisation requires both market/contractual rental evidence and local market-supported capitalisation rate evidence.',
        };
      }
      return {
        method,
        status: baseRole,
        rationale: `Selected as ${baseRole} because local rental evidence and market-supported capitalisation rate data are available for ${assetCategory.replace(/_/g, ' ')}.`,
      };
    }

    if (method === 'COST_APPROACH') {
      if (!evidence.hasLandValueEvidence || !evidence.hasConstructionCostEvidence) {
        return {
          method,
          status: 'INSUFFICIENT_EVIDENCE',
          rationale:
            'Cost Approach requires both supported land value evidence and asset-specific replacement construction cost benchmarks.',
        };
      }
      return {
        method,
        status: baseRole,
        rationale: `Selected as ${baseRole} with land value evidence and geography/grade-specific replacement cost benchmarks.`,
      };
    }

    if (method === 'LAND_RESIDUAL') {
      if (!evidence.hasVerifiedZoningAndFsi || !evidence.hasDevelopmentBudgetInputs) {
        return {
          method,
          status: 'INSUFFICIENT_EVIDENCE',
          rationale:
            'Land Residual / Development Approach cannot assume permissible FSI or development rights without verified zoning/FSI and development budget inputs.',
        };
      }
      return {
        method,
        status: baseRole,
        rationale: `Selected as ${baseRole} with verified zoning/FSI parameters and development feasibility inputs.`,
      };
    }

    // DCF
    if (!evidence.hasDcfProjectionInputs) {
      return {
        method,
        status: 'INSUFFICIENT_EVIDENCE',
        rationale:
          'Discounted Cash Flow requires explicit holding period, income/growth, discount rate, and exit cap-rate assumptions.',
      };
    }
    return {
      method,
      status: baseRole,
      rationale: `Selected as ${baseRole} for multi-period cash-flow, NPV, Property IRR, and Leveraged Equity IRR evaluation.`,
    };
  });
}
