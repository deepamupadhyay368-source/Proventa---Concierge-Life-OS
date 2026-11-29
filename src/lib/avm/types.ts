/**
 * PROVENTA — AVM Training Architecture (Phase A Foundation)
 * Strict asset-class readiness gates, label separation, and abstention policies.
 */

export type AvmAssetCategory =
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

export type AvmPriceType =
  | 'REGISTERED_TRANSACTION'
  | 'ASKING_LISTING'
  | 'GOVT_GUIDANCE_JANTRI'
  | 'CONTRACTUAL_RENT'
  | 'ASKING_RENT';

export type AvmVerificationStatus = 'VERIFIED' | 'PENDING' | 'UNVERIFIED' | 'REJECTED';
export type AvmLicensingStatus = 'AUTHORISED_FOR_ML' | 'DISPLAY_ONLY' | 'RESTRICTED';

export interface AssetReadinessGate {
  assetCategory: AvmAssetCategory;
  mlSupported: boolean;
  targetType: 'SALE_PRICE' | 'RENTAL_RATE' | 'PERMANENT_ABSTENTION';
  minVerifiedTrainRecords: number;
  minHoldoutRecords: number;
  minLocalityRecords: number;
  maxAllowedMdapePct: number;
  minWithin20Pct: number;
  recommendedModelFamily: string;
}

export const AVM_ASSET_READINESS_GATES: Record<AvmAssetCategory, AssetReadinessGate> = {
  RESIDENTIAL_APARTMENT: {
    assetCategory: 'RESIDENTIAL_APARTMENT',
    mlSupported: true,
    targetType: 'SALE_PRICE',
    minVerifiedTrainRecords: 2500,
    minHoldoutRecords: 400,
    minLocalityRecords: 40,
    maxAllowedMdapePct: 10,
    minWithin20Pct: 85,
    recommendedModelFamily: 'HEDONIC_KNN_ENSEMBLE / CATBOOST_QUANTILE',
  },
  VILLA_INDEPENDENT_HOUSE: {
    assetCategory: 'VILLA_INDEPENDENT_HOUSE',
    mlSupported: true,
    targetType: 'SALE_PRICE',
    minVerifiedTrainRecords: 800,
    minHoldoutRecords: 150,
    minLocalityRecords: 20,
    maxAllowedMdapePct: 15,
    minWithin20Pct: 75,
    recommendedModelFamily: 'HEDONIC_RIDGE',
  },
  COMMERCIAL_OFFICE: {
    assetCategory: 'COMMERCIAL_OFFICE',
    mlSupported: true,
    targetType: 'RENTAL_RATE',
    minVerifiedTrainRecords: 600,
    minHoldoutRecords: 100,
    minLocalityRecords: 15,
    maxAllowedMdapePct: 12,
    minWithin20Pct: 80,
    recommendedModelFamily: 'RENTAL_HEDONIC_RIDGE',
  },
  RETAIL: {
    assetCategory: 'RETAIL',
    mlSupported: true,
    targetType: 'RENTAL_RATE',
    minVerifiedTrainRecords: 600,
    minHoldoutRecords: 100,
    minLocalityRecords: 15,
    maxAllowedMdapePct: 12,
    minWithin20Pct: 80,
    recommendedModelFamily: 'RENTAL_HEDONIC_RIDGE',
  },
  INDUSTRIAL_BUILDING: {
    assetCategory: 'INDUSTRIAL_BUILDING',
    mlSupported: true,
    targetType: 'RENTAL_RATE',
    minVerifiedTrainRecords: 400,
    minHoldoutRecords: 75,
    minLocalityRecords: 10,
    maxAllowedMdapePct: 15,
    minWithin20Pct: 75,
    recommendedModelFamily: 'RENTAL_HEDONIC_RIDGE',
  },
  WAREHOUSE_LOGISTICS: {
    assetCategory: 'WAREHOUSE_LOGISTICS',
    mlSupported: true,
    targetType: 'RENTAL_RATE',
    minVerifiedTrainRecords: 400,
    minHoldoutRecords: 75,
    minLocalityRecords: 10,
    maxAllowedMdapePct: 15,
    minWithin20Pct: 75,
    recommendedModelFamily: 'RENTAL_HEDONIC_RIDGE',
  },
  INDUSTRIAL_PLOT: {
    assetCategory: 'INDUSTRIAL_PLOT',
    mlSupported: true,
    targetType: 'SALE_PRICE',
    minVerifiedTrainRecords: 400,
    minHoldoutRecords: 75,
    minLocalityRecords: 10,
    maxAllowedMdapePct: 18,
    minWithin20Pct: 70,
    recommendedModelFamily: 'SPATIAL_HEDONIC_RIDGE',
  },
  VACANT_URBAN_LAND: {
    assetCategory: 'VACANT_URBAN_LAND',
    mlSupported: true,
    targetType: 'SALE_PRICE',
    minVerifiedTrainRecords: 500,
    minHoldoutRecords: 100,
    minLocalityRecords: 15,
    maxAllowedMdapePct: 18,
    minWithin20Pct: 70,
    recommendedModelFamily: 'SPATIAL_HEDONIC_RIDGE',
  },
  AGRICULTURAL_LAND: {
    assetCategory: 'AGRICULTURAL_LAND',
    mlSupported: false,
    targetType: 'PERMANENT_ABSTENTION',
    minVerifiedTrainRecords: 0,
    minHoldoutRecords: 0,
    minLocalityRecords: 0,
    maxAllowedMdapePct: 0,
    minWithin20Pct: 0,
    recommendedModelFamily: 'DETERMINISTIC_ONLY (ML ABSTENTION)',
  },
  DEVELOPMENT_LAND: {
    assetCategory: 'DEVELOPMENT_LAND',
    mlSupported: false,
    targetType: 'PERMANENT_ABSTENTION',
    minVerifiedTrainRecords: 0,
    minHoldoutRecords: 0,
    minLocalityRecords: 0,
    maxAllowedMdapePct: 0,
    minWithin20Pct: 0,
    recommendedModelFamily: 'DETERMINISTIC_RESIDUAL_ONLY (ML ABSTENTION)',
  },
  SPECIALISED_ASSET: {
    assetCategory: 'SPECIALISED_ASSET',
    mlSupported: false,
    targetType: 'PERMANENT_ABSTENTION',
    minVerifiedTrainRecords: 0,
    minHoldoutRecords: 0,
    minLocalityRecords: 0,
    maxAllowedMdapePct: 0,
    minWithin20Pct: 0,
    recommendedModelFamily: 'DETERMINISTIC_COST_ONLY (ML ABSTENTION)',
  },
};

export const AVM_GOVERNANCE_NOTICE =
  'PROVENTA AVM GOVERNANCE: No synthetic or AI-generated prices are permitted as ground-truth training labels. Asking listings and Gujarat Jantri guidance values are strictly separated from verified registered transactions. Accuracy metrics are reported exclusively from independently held-out temporal test sets; models abstain when data is insufficient or out-of-distribution.';
