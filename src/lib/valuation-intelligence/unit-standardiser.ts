/**
 * PROVENTA — Measurement Unit Standardisation & Area Definition Guard
 *
 * Rules (Part F):
 * - Supports SQ_FT, SQ_M, SQ_YD, ACRE, HECTARE, BIGHA (with explicit Gujarat regional variants).
 * - Retains original land-record unit and explicit conversion factor.
 * - NEVER silently mixes CARPET, BUILT_UP, and SUPER_BUILT_UP areas without a documented conversion factor.
 */

import type { AreaDefinition, MeasurementUnit } from './types';

export type BighaRegionalVariant =
  | 'GUJARAT_STANDARD_BIGHA' // 1,618.742569 sq.m (17,424 sq.ft / 0.4 acre)
  | 'SAURASHTRA_BIGHA'       // 1,618.742569 sq.m (commonly 16 Guntha)
  | 'GUJARAT_PUCCA_BIGHA';   // 2,529.285264 sq.m (27,225 sq.ft / 0.625 acre)

const SQ_M_PER_SQ_FT = 0.09290304;
const SQ_FT_PER_SQ_M = 1 / SQ_M_PER_SQ_FT; // 10.763910416709722

const UNIT_TO_SQ_M: Record<Exclude<MeasurementUnit, 'BIGHA'>, number> = {
  SQ_FT: SQ_M_PER_SQ_FT,
  SQ_M: 1,
  SQ_YD: 0.83612736,
  ACRE: 4046.8564224,
  HECTARE: 10000,
};

const BIGHA_TO_SQ_M: Record<BighaRegionalVariant, number> = {
  GUJARAT_STANDARD_BIGHA: 1618.742569,
  SAURASHTRA_BIGHA: 1618.742569,
  GUJARAT_PUCCA_BIGHA: 2529.285264,
};

export interface StandardisedArea {
  areaDefinition: AreaDefinition;
  originalValue: number;
  originalUnit: MeasurementUnit;
  regionalVariant: BighaRegionalVariant | null;
  conversionFactorSqM: number;
  standardisedSqM: number;
  standardisedSqFt: number;
  conversionNotes: string;
}

export function standardiseMeasurement(params: {
  value: number;
  unit: MeasurementUnit;
  areaDefinition: AreaDefinition;
  regionalVariant?: BighaRegionalVariant | null;
}): StandardisedArea {
  if (!Number.isFinite(params.value) || params.value <= 0) {
    throw new Error('Area measurement must be a positive finite number.');
  }

  let factorSqM: number;
  let variantUsed: BighaRegionalVariant | null = null;
  let notes: string;

  if (params.unit === 'BIGHA') {
    if (!params.regionalVariant || !(params.regionalVariant in BIGHA_TO_SQ_M)) {
      throw new Error(
        'BIGHA conversion requires an explicit Gujarat regionalVariant (GUJARAT_STANDARD_BIGHA, SAURASHTRA_BIGHA, or GUJARAT_PUCCA_BIGHA); do not assume one universal Bigha.'
      );
    }
    variantUsed = params.regionalVariant;
    factorSqM = BIGHA_TO_SQ_M[variantUsed];
    notes = `Converted ${params.value} Bigha using explicit ${variantUsed} factor (${factorSqM.toFixed(4)} sq.m/Bigha). Original land-record unit preserved.`;
  } else {
    factorSqM = UNIT_TO_SQ_M[params.unit];
    notes = `Converted ${params.value} ${params.unit} using exact SI factor (${factorSqM.toFixed(6)} sq.m/${params.unit}).`;
  }

  const standardisedSqM = Number((params.value * factorSqM).toFixed(4));
  const standardisedSqFt = Number((standardisedSqM * SQ_FT_PER_SQ_M).toFixed(2));

  return {
    areaDefinition: params.areaDefinition,
    originalValue: params.value,
    originalUnit: params.unit,
    regionalVariant: variantUsed,
    conversionFactorSqM: factorSqM,
    standardisedSqM,
    standardisedSqFt,
    conversionNotes: notes,
  };
}

export interface AreaDefinitionConversionResult {
  convertedSqFt: number;
  fromDefinition: AreaDefinition;
  toDefinition: AreaDefinition;
  appliedRatio: number;
  documentationNote: string;
}

/**
 * Strictly guards against silent mixing of CARPET, BUILT_UP, and SUPER_BUILT_UP areas.
 * Caller MUST supply an explicit documented conversionRatio when definitions differ.
 */
export function convertAreaDefinition(params: {
  areaSqFt: number;
  fromDefinition: AreaDefinition;
  toDefinition: AreaDefinition;
  documentedRatio?: number | null;
}): AreaDefinitionConversionResult {
  if (params.fromDefinition === params.toDefinition) {
    return {
      convertedSqFt: params.areaSqFt,
      fromDefinition: params.fromDefinition,
      toDefinition: params.toDefinition,
      appliedRatio: 1,
      documentationNote: `Area definitions match (${params.fromDefinition}); no loading adjustment required.`,
    };
  }

  if (
    params.documentedRatio === undefined ||
    params.documentedRatio === null ||
    !Number.isFinite(params.documentedRatio) ||
    params.documentedRatio <= 0
  ) {
    throw new Error(
      `Cannot silently convert ${params.fromDefinition} to ${params.toDefinition} without an explicit documented conversion ratio.`
    );
  }

  const convertedSqFt = Number((params.areaSqFt * params.documentedRatio).toFixed(2));
  return {
    convertedSqFt,
    fromDefinition: params.fromDefinition,
    toDefinition: params.toDefinition,
    appliedRatio: params.documentedRatio,
    documentationNote: `Explicitly converted ${params.areaSqFt} sq.ft (${params.fromDefinition}) to ${convertedSqFt} sq.ft (${params.toDefinition}) using documented ratio ${params.documentedRatio}.`,
  };
}
