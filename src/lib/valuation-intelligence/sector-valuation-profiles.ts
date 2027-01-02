/**
 * PROVENTA — Master 5.15: Three-Sector Valuation Track Profiles
 *
 * Centralises Residential, Commercial, and Industrial classification,
 * sector-specific input descriptors, missing-information checklists,
 * and 12-factor relevance weights WITHOUT duplicating any existing engine
 * or introducing database schema changes.
 */

import type { AssetCategory } from './types';

export type ValuationSector =
  | 'RESIDENTIAL'
  | 'COMMERCIAL'
  | 'INDUSTRIAL'
  | 'LAND_OR_SPECIALISED';

export type FactorRelevanceLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'SEPARATED_GATE';

export const CANONICAL_TWELVE_FACTOR_NAMES: Readonly<Record<number, string>> = {
  1: 'Individual Property Characteristics',
  2: 'Project & Developer Quality',
  3: 'Location & Micro-Market',
  4: 'Infrastructure & Future Development',
  5: 'Registered Transaction Intelligence',
  6: 'Market Supply & Demand',
  7: 'Legal & Statutory Factors',
  8: 'Building Condition & Construction Quality',
  9: 'Environmental & Neighbourhood Risks',
  10: 'Financial & Ownership Costs',
  11: 'Rental & Income Potential',
  12: 'Economic & Historical Market Trends',
};

export interface SectorFactorWeight {
  factorNumber: number;
  relevance: FactorRelevanceLevel;
  /** Informational weight among the 11 value drivers (sums to 100 per sector; Factor 7 Legal & Statutory is always 0 / separated). */
  weightPct: number;
  sectorNote: string;
}

export interface SectorTrackProfile {
  sector: ValuationSector;
  label: string;
  assetCategories: AssetCategory[];
  keyPhysicalAttributes: string[];
  requiredEvidencePriorities: string[];
  factorWeights: Record<number, SectorFactorWeight>;
}

export function classifyValuationSector(assetCategory: AssetCategory): ValuationSector {
  switch (assetCategory) {
    case 'RESIDENTIAL_APARTMENT':
    case 'VILLA_INDEPENDENT_HOUSE':
      return 'RESIDENTIAL';
    case 'COMMERCIAL_OFFICE':
    case 'RETAIL':
      return 'COMMERCIAL';
    case 'INDUSTRIAL_BUILDING':
    case 'WAREHOUSE_LOGISTICS':
    case 'INDUSTRIAL_PLOT':
      return 'INDUSTRIAL';
    default:
      return 'LAND_OR_SPECIALISED';
  }
}

export const SECTOR_TRACK_PROFILES: Record<ValuationSector, SectorTrackProfile> = {
  RESIDENTIAL: {
    sector: 'RESIDENTIAL',
    label: 'Residential Property Valuation Track',
    assetCategories: ['RESIDENTIAL_APARTMENT', 'VILLA_INDEPENDENT_HOUSE'],
    keyPhysicalAttributes: [
      'areaDefinition (CARPET / BUILT_UP / SUPER_BUILT_UP)',
      'configuration (BHK)',
      'floor',
      'buildingAgeYears',
      'condition',
      'constructionQuality',
      'amenitiesScore',
    ],
    requiredEvidencePriorities: [
      'Minimum 3 verified registered sale deeds (IGR Index-II / GARVI) in matching locality and area definition',
      'Official Gujarat Jantri statutory floor reference (non-market benchmark)',
      'Authorised GujRERA project disclosures where applicable',
      'Verified residential rental comps for rental-yield context',
    ],
    factorWeights: {
      1: { factorNumber: 1, relevance: 'HIGH', weightPct: 12, sectorNote: 'Layout efficiency, carpet ratio, floor level, light/ventilation, and parking.' },
      2: { factorNumber: 2, relevance: 'MEDIUM', weightPct: 8, sectorNote: 'Developer track record, delivery reliability, and society governance standards.' },
      3: { factorNumber: 3, relevance: 'HIGH', weightPct: 16, sectorNote: 'Residential micro-market prestige, schools, and commute drive homebuyer pricing.' },
      4: { factorNumber: 4, relevance: 'MEDIUM', weightPct: 8, sectorNote: 'Operational metro, arterial roads, and civic utilities only (proposed infra capped).' },
      5: { factorNumber: 5, relevance: 'HIGH', weightPct: 16, sectorNote: 'Density of verified registered deeds anchors comparable sales pricing.' },
      6: { factorNumber: 6, relevance: 'MEDIUM', weightPct: 7, sectorNote: 'Unsold inventory overhang and local residential absorption pace.' },
      7: { factorNumber: 7, relevance: 'SEPARATED_GATE', weightPct: 0, sectorNote: 'Title/RERA/BU status is a strict legal gate — never blended into market value.' },
      8: { factorNumber: 8, relevance: 'MEDIUM', weightPct: 9, sectorNote: 'Structural specification, finishing grade, building age, and physical condition.' },
      9: { factorNumber: 9, relevance: 'MEDIUM', weightPct: 6, sectorNote: 'Green cover, flood/drainage risk, noise, air quality, and social amenities.' },
      10: { factorNumber: 10, relevance: 'MEDIUM', weightPct: 6, sectorNote: 'Stamp duty, registration, maintenance charges, property tax, and financing costs.' },
      11: { factorNumber: 11, relevance: 'LOW', weightPct: 5, sectorNote: 'Residential yields in India are typically secondary to capital-value liquidity.' },
      12: { factorNumber: 12, relevance: 'MEDIUM', weightPct: 7, sectorNote: 'Home-loan interest rates, affordability, and historical corridor price trends.' },
    },
  },
  COMMERCIAL: {
    sector: 'COMMERCIAL',
    label: 'Commercial Property Valuation Track',
    assetCategories: ['COMMERCIAL_OFFICE', 'RETAIL'],
    keyPhysicalAttributes: [
      'areaDefinition (CARPET / BUILT_UP / SUPER_BUILT_UP)',
      'frontageFt (critical for retail/showroom)',
      'floor & commercial usability (ground vs upper plate)',
      'occupancyRatePct',
      'remainingLeaseTermYears',
      'monthlyContractualRentRupees',
      'localCapRatePct',
    ],
    requiredEvidencePriorities: [
      'Verified contractual lease agreements or sourced market rental evidence',
      'Local market-supported commercial capitalisation rate evidence',
      'Minimum 3 verified registered commercial deeds for Sales Comparison',
      'Official Jantri commercial benchmark (statutory floor only)',
    ],
    factorWeights: {
      1: { factorNumber: 1, relevance: 'HIGH', weightPct: 10, sectorNote: 'Retail frontage, ceiling height, floor plate efficiency, and corner visibility.' },
      2: { factorNumber: 2, relevance: 'MEDIUM', weightPct: 6, sectorNote: 'Grade-A developer pedigree, institutional management, and tenant-care standards.' },
      3: { factorNumber: 3, relevance: 'HIGH', weightPct: 14, sectorNote: 'Catchment footfall, business-district centrality, and arterial visibility.' },
      4: { factorNumber: 4, relevance: 'HIGH', weightPct: 10, sectorNote: 'Verified transit, parking, and arterial accessibility driving tenant demand.' },
      5: { factorNumber: 5, relevance: 'HIGH', weightPct: 12, sectorNote: 'Verified commercial sale deeds and benchmark lease comparables.' },
      6: { factorNumber: 6, relevance: 'MEDIUM', weightPct: 7, sectorNote: 'Vacancy rates and upcoming Grade-A office/retail supply pipeline.' },
      7: { factorNumber: 7, relevance: 'SEPARATED_GATE', weightPct: 0, sectorNote: 'Commercial BU, fire NOC, and zoning compliance are separate legal gates.' },
      8: { factorNumber: 8, relevance: 'MEDIUM', weightPct: 6, sectorNote: 'Grade-A MEP, HVAC, fire safety, fit-out wear, and building obsolescence.' },
      9: { factorNumber: 9, relevance: 'MEDIUM', weightPct: 5, sectorNote: 'Flood/access resilience, traffic congestion, and adjacent ecosystem quality.' },
      10: { factorNumber: 10, relevance: 'MEDIUM', weightPct: 7, sectorNote: 'CAM recoveries, property tax, insurance, statutory dues, and debt-service costs.' },
      11: { factorNumber: 11, relevance: 'HIGH', weightPct: 16, sectorNote: 'Primary value driver: NOI durability, occupancy, lease term, and escalations.' },
      12: { factorNumber: 12, relevance: 'MEDIUM', weightPct: 7, sectorNote: 'Yield spreads, credit cost, and local commercial leasing trends.' },
    },
  },
  INDUSTRIAL: {
    sector: 'INDUSTRIAL',
    label: 'Industrial & Logistics Valuation Track',
    assetCategories: ['INDUSTRIAL_BUILDING', 'WAREHOUSE_LOGISTICS', 'INDUSTRIAL_PLOT'],
    keyPhysicalAttributes: [
      'landAreaSqFt',
      'zoningClassification & permissibleFsi',
      'roadWidthMeters (heavy-vehicle access)',
      'clearHeightFt (warehouse/PEB)',
      'hasPowerSupply / powerCapacityKva',
      'hasWaterSupply',
      'buildingBuiltUpAreaSqFt & optional documented plant/machinery value',
    ],
    requiredEvidencePriorities: [
      'Verified industrial land/GIDC/logistics deeds (minimum 3 for Sales Comparison)',
      'Verified zoning/DP/GIDC planning status and permissible FSI before Land Residual',
      'Sourced replacement construction cost benchmarks (PEB / Grade-A / Cold-Storage)',
      'Documented plant/machinery valuation ONLY where supported by independent evidence',
    ],
    factorWeights: {
      1: { factorNumber: 1, relevance: 'HIGH', weightPct: 14, sectorNote: 'Plot geometry, loading docks, clear height, truck turning radius, and FSI.' },
      2: { factorNumber: 2, relevance: 'LOW', weightPct: 5, sectorNote: 'Industrial park operator governance, GIDC estate management, and park grade.' },
      3: { factorNumber: 3, relevance: 'MEDIUM', weightPct: 10, sectorNote: 'Industrial belt ecosystem (e.g., Sanand / Changodar) and proximity to demand hubs.' },
      4: { factorNumber: 4, relevance: 'HIGH', weightPct: 15, sectorNote: 'Heavy-vehicle highway access, power load, water supply, and drainage.' },
      5: { factorNumber: 5, relevance: 'HIGH', weightPct: 12, sectorNote: 'Verified industrial land/shed registered deeds or GIDC allotment rates.' },
      6: { factorNumber: 6, relevance: 'MEDIUM', weightPct: 6, sectorNote: 'Industrial land absorption and competing park supply.' },
      7: { factorNumber: 7, relevance: 'SEPARATED_GATE', weightPct: 0, sectorNote: 'GIDC/NA order, pollution NOC, and zoning are strict non-discountable gates.' },
      8: { factorNumber: 8, relevance: 'HIGH', weightPct: 10, sectorNote: 'PEB span, floor-load capacity, roofing insulation, wear, and fire-suppression grade.' },
      9: { factorNumber: 9, relevance: 'MEDIUM', weightPct: 7, sectorNote: 'Effluent/environmental buffer, stormwater drainage, and surrounding industrial risk.' },
      10: { factorNumber: 10, relevance: 'MEDIUM', weightPct: 6, sectorNote: 'GIDC estate dues, power tariffs, maintenance reserves, property tax, and financing.' },
      11: { factorNumber: 11, relevance: 'MEDIUM', weightPct: 9, sectorNote: 'Warehouse/industrial lease yield, NNN terms, and 3PL/manufacturing tenant depth.' },
      12: { factorNumber: 12, relevance: 'LOW', weightPct: 6, sectorNote: 'Manufacturing capex, logistics growth, and financing rate cycle.' },
    },
  },
  LAND_OR_SPECIALISED: {
    sector: 'LAND_OR_SPECIALISED',
    label: 'Land & Specialised Asset Valuation Track',
    assetCategories: ['VACANT_URBAN_LAND', 'AGRICULTURAL_LAND', 'DEVELOPMENT_LAND', 'SPECIALISED_ASSET'],
    keyPhysicalAttributes: [
      'landAreaSqFt (original unit + explicit regional Bigha variant if applicable)',
      'zoningClassification & permissibleFsi',
      'roadWidthMeters & frontage',
      'utility access (power/water)',
      'development timeline & budget (only if Land Residual applies)',
    ],
    requiredEvidencePriorities: [
      'Verified registered land deeds (minimum 3 for Sales Comparison)',
      'Verified zoning/NA/DP approval and permissible FSI before any residual calculation',
      'Official Jantri statutory floor reference (non-market benchmark)',
    ],
    factorWeights: {
      1: { factorNumber: 1, relevance: 'HIGH', weightPct: 12, sectorNote: 'Plot shape, frontage-to-depth ratio, level/topography, and FSI potential.' },
      2: { factorNumber: 2, relevance: 'LOW', weightPct: 4, sectorNote: 'Minimal for vacant parcels; relevant for master-planned townships or specialised assets.' },
      3: { factorNumber: 3, relevance: 'HIGH', weightPct: 16, sectorNote: 'Macro corridor growth and strategic land location.' },
      4: { factorNumber: 4, relevance: 'HIGH', weightPct: 14, sectorNote: 'Existing road frontage, TP scheme progress, and operational utility availability.' },
      5: { factorNumber: 5, relevance: 'HIGH', weightPct: 14, sectorNote: 'Verified registered land deeds adjusted on identical unit/area basis.' },
      6: { factorNumber: 6, relevance: 'HIGH', weightPct: 10, sectorNote: 'Land-bank scarcity and absorption outlook.' },
      7: { factorNumber: 7, relevance: 'SEPARATED_GATE', weightPct: 0, sectorNote: 'NA status, title chain, land ceiling, and TP reservation are strict legal gates.' },
      8: { factorNumber: 8, relevance: 'LOW', weightPct: 2, sectorNote: 'Minimal relevance for vacant land; applicable only to existing/specialised structures.' },
      9: { factorNumber: 9, relevance: 'MEDIUM', weightPct: 8, sectorNote: 'Flood/soil constraints, ecological buffers, and surrounding neighbourhood use.' },
      10: { factorNumber: 10, relevance: 'MEDIUM', weightPct: 7, sectorNote: 'NA conversion/statutory fees, stamp duty, holding tax, and development finance cost.' },
      11: { factorNumber: 11, relevance: 'LOW', weightPct: 5, sectorNote: 'Interim agricultural/lease yield only where evidenced.' },
      12: { factorNumber: 12, relevance: 'MEDIUM', weightPct: 8, sectorNote: 'Development financing cost, liquidity trends, and real-estate cycle.' },
    },
  },
};

export interface SectorInputCheckInput {
  assetCategory: AssetCategory;
  areaDefinition?: string | null;
  configuration?: string | null;
  floor?: number | null;
  buildingAgeYears?: number | null;
  condition?: string | null;
  constructionQuality?: string | null;
  frontageFt?: number | null;
  occupancyRatePct?: number | null;
  remainingLeaseTermYears?: number | null;
  monthlyRentRupees?: number | null;
  localCapRatePct?: number | null;
  landAreaSqFt?: number | null;
  zoningAndFsiVerified?: boolean | null;
  roadWidthMeters?: number | null;
  clearHeightFt?: number | null;
  powerCapacityKva?: number | null;
  hasWaterSupply?: boolean | null;
}

/**
 * Returns transparent, non-fabricated missing-input notes tailored to the asset's sector.
 */
export function identifyMissingSectorInputs(input: SectorInputCheckInput): string[] {
  const sector = classifyValuationSector(input.assetCategory);
  const missing: string[] = [];

  if (sector === 'RESIDENTIAL') {
    if (input.assetCategory === 'RESIDENTIAL_APARTMENT' && !input.configuration) {
      missing.push('Residential BHK configuration not provided.');
    }
    if (input.assetCategory === 'RESIDENTIAL_APARTMENT' && input.floor == null) {
      missing.push('Floor level not provided (no floor adjustment applied).');
    }
    if (input.buildingAgeYears == null) missing.push('Building age not provided (no age adjustment applied).');
    if (!input.condition) missing.push('Physical condition not provided (no condition adjustment applied).');
    if (!input.constructionQuality) missing.push('Construction quality grade not provided.');
  } else if (sector === 'COMMERCIAL') {
    if (input.assetCategory === 'RETAIL' && input.frontageFt == null) {
      missing.push('Retail frontage (ft) not provided (no frontage adjustment applied).');
    }
    if (input.floor == null) missing.push('Floor / ground-level usability not provided.');
    if (input.occupancyRatePct == null) missing.push('Occupancy rate not provided.');
    if (input.remainingLeaseTermYears == null) missing.push('Remaining lease term not provided.');
    if (input.monthlyRentRupees == null) missing.push('Contractual or market rental evidence not provided.');
    if (input.localCapRatePct == null) missing.push('Local market-supported commercial cap rate not provided.');
  } else if (sector === 'INDUSTRIAL') {
    if (input.landAreaSqFt == null) missing.push('Land area (sq.ft) not provided.');
    if (input.zoningAndFsiVerified !== true) missing.push('Verified industrial zoning/DP/GIDC FSI confirmation not provided.');
    if (input.roadWidthMeters == null) missing.push('Approach road width (meters) not provided.');
    if (input.assetCategory === 'WAREHOUSE_LOGISTICS' && input.clearHeightFt == null) {
      missing.push('Warehouse clear height (ft) not provided.');
    }
    if (input.powerCapacityKva == null) missing.push('Power availability / sanctioned load (kVA) not provided.');
    if (input.hasWaterSupply == null) missing.push('Industrial water-supply confirmation not provided.');
  } else {
    if (input.landAreaSqFt == null) missing.push('Verified land area not provided.');
    if (input.zoningAndFsiVerified !== true) missing.push('Verified zoning / NA / permissible FSI confirmation not provided.');
    if (input.roadWidthMeters == null) missing.push('Approach road access width not provided.');
  }

  return missing;
}
