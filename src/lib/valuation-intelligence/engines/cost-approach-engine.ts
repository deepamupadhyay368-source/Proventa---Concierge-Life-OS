/**
 * PROVENTA — ENGINE 3: COST APPROACH (Part C)
 *
 * Formula: Property Value = Land Value + Replacement Cost of Improvements - Depreciation
 * Separately accounts for:
 * - Land Value
 * - Replacement Cost New (RCN) using geography-, date-, and asset-class-configured SOR benchmarks
 * - Physical Deterioration, Functional Obsolescence, and Economic Obsolescence
 */

import {
  rupeesToPaise,
  type AssetCategory,
  type MethodResultSummary,
  type MethodSelectionStatus,
} from '../types';

export interface CostApproachInput {
  assetCategory: AssetCategory;
  city: string;
  landAreaSqFt: number;
  landRatePerSqFtRupees: number;
  landEvidenceSource: string;
  buildingBuiltUpAreaSqFt: number;
  constructionGrade: 'ECONOMY' | 'STANDARD' | 'PREMIUM' | 'GRADE_A_INDUSTRIAL' | 'COLD_STORAGE';
  replacementCostPerSqFtRupees?: number | null; // Optional override; defaults to versioned Gujarat SOR benchmark
  benchmarkSourceNote?: string | null;
  buildingAgeYears: number;
  economicLifeYears?: number | null;
  functionalObsolescencePct?: number | null; // 0..40
  economicObsolescencePct?: number | null;   // 0..40
  /** Optional industrial plant & machinery valuation — included ONLY when backed by documentary source AND confirmed separate from land/building/MEP. */
  plantAndMachineryValueRupees?: number | null;
  plantAndMachineryEvidenceSource?: string | null;
  plantAndMachineryExcludesBuildingAndLand?: boolean | null;
  plantAndMachineryIncludesEmbeddedMep?: boolean | null;
}

// Versioned Gujarat R&B SOR / CPWD 2025-26 Indicative Replacement Rates (INR / sq.ft built-up)
export const GUJARAT_COST_BENCHMARKS_2025: Record<
  CostApproachInput['constructionGrade'],
  { ratePerSqFtRupees: number; economicLifeYears: number; authority: string }
> = {
  ECONOMY: { ratePerSqFtRupees: 1650, economicLifeYears: 50, authority: 'Gujarat R&B SOR 2025-26 (Economy RCC)' },
  STANDARD: { ratePerSqFtRupees: 2250, economicLifeYears: 60, authority: 'CPWD PAR / Gujarat R&B SOR 2025-26 (Standard RCC)' },
  PREMIUM: { ratePerSqFtRupees: 3400, economicLifeYears: 65, authority: 'CPWD PAR / Gujarat R&B SOR 2025-26 (Premium Grade-A)' },
  GRADE_A_INDUSTRIAL: { ratePerSqFtRupees: 1950, economicLifeYears: 40, authority: 'Gujarat GIDC / PEB Grade-A Industrial Benchmark 2025-26' },
  COLD_STORAGE: { ratePerSqFtRupees: 3600, economicLifeYears: 30, authority: 'Specialised Cold-Storage / Controlled-Temp Cost Index 2025-26' },
};

export function runCostApproachEngine(params: {
  input?: CostApproachInput | null;
  selectionStatus: MethodSelectionStatus;
  selectionRationale: string;
}): MethodResultSummary {
  const { input, selectionStatus, selectionRationale } = params;

  if (
    !input ||
    selectionStatus === 'INAPPLICABLE' ||
    selectionStatus === 'INSUFFICIENT_EVIDENCE' ||
    !Number.isFinite(input.landAreaSqFt) ||
    input.landAreaSqFt <= 0 ||
    !Number.isFinite(input.landRatePerSqFtRupees) ||
    input.landRatePerSqFtRupees <= 0 ||
    !Number.isFinite(input.buildingBuiltUpAreaSqFt) ||
    input.buildingBuiltUpAreaSqFt < 0 ||
    !Number.isFinite(input.buildingAgeYears) ||
    input.buildingAgeYears < 0 ||
    (input.replacementCostPerSqFtRupees != null &&
      (!Number.isFinite(input.replacementCostPerSqFtRupees) || input.replacementCostPerSqFtRupees <= 0))
  ) {
    return {
      method: 'COST_APPROACH',
      selectionStatus: !input ? 'INSUFFICIENT_EVIDENCE' : selectionStatus,
      selectionRationale,
      indicatedValuePaise: null,
      rangeMinPaise: null,
      rangeMaxPaise: null,
      unitRatePaise: null,
      unitRateBasis: 'INR per sq.ft',
      evidenceScore: 0,
      assumptions: [],
      limitations: ['Insufficient land-value or replacement construction-cost data for Cost Approach.'],
      calculationTrace: {},
    };
  }

  const benchmark = GUJARAT_COST_BENCHMARKS_2025[input.constructionGrade];
  const rcnRate = input.replacementCostPerSqFtRupees ?? benchmark.ratePerSqFtRupees;
  const economicLife = Math.max(10, input.economicLifeYears ?? benchmark.economicLifeYears);
  const benchmarkSource = input.benchmarkSourceNote || benchmark.authority;

  const landValueRupees = input.landAreaSqFt * input.landRatePerSqFtRupees;
  const replacementCostNewRupees = Math.max(0, input.buildingBuiltUpAreaSqFt) * rcnRate;

  // Physical deterioration (straight-line age-life with 10% salvage floor -> max 90% physical depreciation)
  const physicalDepRatio = Math.min(0.9, Math.max(0, input.buildingAgeYears / economicLife));
  const physicalDepRupees = replacementCostNewRupees * physicalDepRatio;

  const postPhysicalRupees = Math.max(0, replacementCostNewRupees - physicalDepRupees);
  const functionalObsRatio = Math.min(0.4, Math.max(0, (input.functionalObsolescencePct ?? 0) / 100));
  const functionalObsRupees = postPhysicalRupees * functionalObsRatio;

  const postFunctionalRupees = Math.max(0, postPhysicalRupees - functionalObsRupees);
  const economicObsRatio = Math.min(0.4, Math.max(0, (input.economicObsolescencePct ?? 0) / 100));
  const economicObsRupees = postFunctionalRupees * economicObsRatio;

  const totalDepreciationRupees = physicalDepRupees + functionalObsRupees + economicObsRupees;
  const depreciatedImprovementsRupees = Math.max(0, replacementCostNewRupees - totalDepreciationRupees);

  const realEstateOnlyValueRupees = landValueRupees + depreciatedImprovementsRupees;

  // Include industrial plant & machinery ONLY when backed by documentary source
  // AND explicitly confirmed to exclude land, building structure, and embedded MEP/building services.
  const hasPlantInput =
    input.plantAndMachineryValueRupees != null &&
    Number.isFinite(input.plantAndMachineryValueRupees) &&
    input.plantAndMachineryValueRupees > 0;
  const hasPlantSource = Boolean(
    input.plantAndMachineryEvidenceSource && input.plantAndMachineryEvidenceSource.trim().length >= 3
  );
  const plantSeparationConfirmed =
    input.plantAndMachineryExcludesBuildingAndLand === true &&
    input.plantAndMachineryIncludesEmbeddedMep === false;
  const hasSupportedPlantMachinery = hasPlantInput && hasPlantSource && plantSeparationConfirmed;

  const plantAndMachineryRupees = hasSupportedPlantMachinery ? input.plantAndMachineryValueRupees! : 0;
  const indicatedValueRupees = realEstateOnlyValueRupees + plantAndMachineryRupees;

  const denominatorArea = input.buildingBuiltUpAreaSqFt > 0 ? input.buildingBuiltUpAreaSqFt : input.landAreaSqFt;

  const plantAssumptions = hasSupportedPlantMachinery
    ? [
        `Plant & Machinery included separately: INR ${plantAndMachineryRupees.toLocaleString('en-IN')} (${input.plantAndMachineryEvidenceSource}; confirmed separate from land, building RCN & embedded MEP).`,
        `Real-estate-only value (excl. Plant & Machinery): INR ${Math.round(realEstateOnlyValueRupees).toLocaleString('en-IN')}.`,
      ]
    : [];
  const plantLimitations: string[] = [];
  if (hasPlantInput && !hasPlantSource) {
    plantLimitations.push('Plant & machinery figure was excluded because no documentary valuation source was provided.');
  } else if (hasPlantInput && hasPlantSource && !plantSeparationConfirmed) {
    plantLimitations.push(
      'Plant & machinery figure was excluded to prevent double-counting with land, building RCN, or embedded MEP/refrigeration services (requires explicit plantAndMachineryExcludesBuildingAndLand=true and plantAndMachineryIncludesEmbeddedMep=false).'
    );
  }
  if (hasSupportedPlantMachinery) {
    plantLimitations.push(
      'Unit rate (INR/sq.ft) is computed on the real-estate-only basis to avoid distorting building comparability with movable plant & machinery.'
    );
  }

  return {
    method: 'COST_APPROACH',
    selectionStatus,
    selectionRationale,
    indicatedValuePaise: rupeesToPaise(indicatedValueRupees),
    rangeMinPaise: rupeesToPaise(indicatedValueRupees * 0.92),
    rangeMaxPaise: rupeesToPaise(indicatedValueRupees * 1.08),
    unitRatePaise: rupeesToPaise(realEstateOnlyValueRupees / denominatorArea),
    unitRateBasis: input.buildingBuiltUpAreaSqFt > 0 ? 'INR per sq.ft (Built-up, Real Estate Only)' : 'INR per sq.ft (Land, Real Estate Only)',
    evidenceScore: input.replacementCostPerSqFtRupees ? 80 : 70,
    assumptions: [
      `Land value: ${input.landAreaSqFt.toLocaleString('en-IN')} sq.ft @ INR ${input.landRatePerSqFtRupees.toLocaleString('en-IN')}/sq.ft (${input.landEvidenceSource}).`,
      `Replacement Cost New (RCN): ${input.buildingBuiltUpAreaSqFt.toLocaleString('en-IN')} sq.ft @ INR ${rcnRate.toLocaleString('en-IN')}/sq.ft (${benchmarkSource}, City: ${input.city}).`,
      `Age-life physical depreciation: ${input.buildingAgeYears} / ${economicLife} yrs (${(physicalDepRatio * 100).toFixed(1)}%).`,
      `Functional obsolescence: ${(functionalObsRatio * 100).toFixed(1)}%; Economic obsolescence: ${(economicObsRatio * 100).toFixed(1)}%.`,
      ...plantAssumptions,
    ],
    limitations: [
      'Cost benchmark rates represent scheduled replacement indices and are not a site-specific quantity-surveyor BOQ.',
      ...plantLimitations,
    ],
    calculationTrace: {
      landValueRupees: Number(landValueRupees.toFixed(2)),
      replacementCostNewRupees: Number(replacementCostNewRupees.toFixed(2)),
      physicalDepreciationRupees: Number(physicalDepRupees.toFixed(2)),
      functionalObsolescenceRupees: Number(functionalObsRupees.toFixed(2)),
      economicObsolescenceRupees: Number(economicObsRupees.toFixed(2)),
      totalDepreciationRupees: Number(totalDepreciationRupees.toFixed(2)),
      depreciatedImprovementsRupees: Number(depreciatedImprovementsRupees.toFixed(2)),
      realEstateOnlyValueRupees: Number(realEstateOnlyValueRupees.toFixed(2)),
      plantAndMachineryIncludedRupees: Number(plantAndMachineryRupees.toFixed(2)),
      plantAndMachineryExcludedForSafety: hasPlantInput && !hasSupportedPlantMachinery,
      indicatedValueRupees: Number(indicatedValueRupees.toFixed(2)),
    },
  };
}
