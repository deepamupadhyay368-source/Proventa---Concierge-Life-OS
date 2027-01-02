/**
 * PROVENTA — Master 7.0 Phase 1: Portfolio Column Mapping & Row Validation
 *
 * Reuses existing repository utilities directly (zero duplication):
 *  - `parseUnifiedCsv`, `neutralizeCsvFormula`, `computeBatchChecksumSha256` from `gujarat-unified-ingestion.ts`
 *  - `standardiseMeasurement` from `valuation-intelligence/unit-standardiser.ts`
 *  - `classifyValuationSector` from `valuation-intelligence/sector-valuation-profiles.ts`
 *
 * Hard Integrity Rule:
 *  - Uploaded rows ALWAYS remain `USER_PROVIDED_DOCUMENT` — never promoted to
 *    `VERIFIED_REGISTERED` or `OFFICIAL_VERIFIED_RECORD`.
 */

import crypto from 'node:crypto';
import {
  computeBatchChecksumSha256,
  neutralizeCsvFormula,
  parseUnifiedCsv,
} from '@/lib/data-intelligence/gujarat-unified-ingestion';
import {
  standardiseMeasurement,
  type BighaRegionalVariant,
} from '@/lib/valuation-intelligence/unit-standardiser';
import type { AreaDefinition, AssetCategory, MeasurementUnit } from '@/lib/valuation-intelligence/types';

export const MAX_PORTFOLIO_IMPORT_ROWS = 10_000;
export const MAX_PORTFOLIO_IMPORT_BYTES = 15 * 1024 * 1024; // 15 MiB
export const DEFAULT_PORTFOLIO_CHUNK_SIZE = 50;
export const MIN_PORTFOLIO_CHUNK_SIZE = 10;
export const MAX_PORTFOLIO_CHUNK_SIZE = 100;

export type CanonicalPortfolioField =
  | 'externalAssetId'
  | 'propertyTitle'
  | 'assetCategory'
  | 'city'
  | 'locality'
  | 'areaValue'
  | 'areaUnit'
  | 'areaDefinition'
  | 'regionalBighaVariant'
  | 'configuration'
  | 'floor'
  | 'buildingAgeYears'
  | 'condition'
  | 'constructionQuality'
  | 'frontageFt'
  | 'roadWidthMeters'
  | 'clearHeightFt'
  | 'monthlyRentRupees'
  | 'localCapRatePct'
  | 'askingPriceRupees'
  | 'landRatePerSqFtRupees'
  | 'surveyOrPlotNumber'
  | 'reraNumber'
  | 'promoter';

export type PortfolioColumnMapping = Partial<Record<CanonicalPortfolioField, string>>;

export interface PortfolioRowIssue {
  field: string;
  severity: 'ERROR' | 'WARNING' | 'DUPLICATE';
  code: string;
  message: string;
}

export interface NormalizedPortfolioAssetInput {
  externalAssetId: string | null;
  propertyTitle: string;
  assetCategory: AssetCategory;
  city: string;
  locality: string;
  rawAreaValue: number;
  rawAreaUnit: MeasurementUnit;
  areaDefinition: AreaDefinition;
  regionalBighaVariant: BighaRegionalVariant | null;
  standardisedSqFt: number;
  configuration: string | null;
  floor: number | null;
  buildingAgeYears: number | null;
  condition: 'EXCELLENT' | 'GOOD' | 'AVERAGE' | 'NEEDS_RENOVATION' | null;
  constructionQuality: 'ECONOMY' | 'STANDARD' | 'PREMIUM' | null;
  frontageFt: number | null;
  roadWidthMeters: number | null;
  clearHeightFt: number | null;
  monthlyRentRupees: number | null;
  localCapRatePct: number | null;
  askingPriceRupees: number | null;
  landRatePerSqFtRupees: number | null;
  surveyOrPlotNumber: string | null;
  reraNumber: string | null;
  promoter: string | null;
  evidenceClassification: 'USER_PROVIDED_DOCUMENT';
}

export interface ValidatedPortfolioRow {
  rowNumber: number; // 1-based data row index
  externalAssetId: string | null;
  dedupeKey: string;
  propertyTitle: string;
  assetCategory: string;
  city: string;
  locality: string;
  rawAreaValue: number | null;
  rawAreaUnit: string | null;
  areaDefinition: string;
  regionalBighaVariant: string | null;
  standardisedSqFt: number | null;
  rawInput: Record<string, string>;
  normalizedInput: NormalizedPortfolioAssetInput | null;
  validationStatus: 'VALID' | 'WARNING' | 'DUPLICATE' | 'ERROR';
  issues: PortfolioRowIssue[];
  evidenceClassification: 'USER_PROVIDED_DOCUMENT';
}

const HEADER_ALIASES: Record<CanonicalPortfolioField, string[]> = {
  externalAssetId: ['external_asset_id', 'asset_id', 'property_id', 'ref_id', 'client_ref', 'id'],
  propertyTitle: ['property_title', 'asset_name', 'property_name', 'title', 'name', 'address_label'],
  assetCategory: ['asset_category', 'property_type', 'asset_type', 'category', 'sector_type'],
  city: ['city', 'town', 'district'],
  locality: ['locality', 'micro_market', 'micromarket', 'area_name', 'neighbourhood', 'neighborhood', 'corridor'],
  areaValue: ['area_value', 'area', 'area_sqft', 'carpet_area', 'carpet_area_sqft', 'built_up_area', 'plot_area', 'size'],
  areaUnit: ['area_unit', 'unit', 'measurement_unit'],
  areaDefinition: ['area_definition', 'area_basis', 'basis'],
  regionalBighaVariant: ['regional_bigha_variant', 'bigha_variant', 'bigha_type'],
  configuration: ['configuration', 'bhk', 'unit_type'],
  floor: ['floor', 'floor_no', 'floor_number', 'level'],
  buildingAgeYears: ['building_age_years', 'age_years', 'building_age', 'age'],
  condition: ['condition', 'physical_condition'],
  constructionQuality: ['construction_quality', 'quality', 'quality_grade', 'finish_grade'],
  frontageFt: ['frontage_ft', 'frontage'],
  roadWidthMeters: ['road_width_meters', 'road_width_m', 'road_width'],
  clearHeightFt: ['clear_height_ft', 'clear_height'],
  monthlyRentRupees: ['monthly_rent_rupees', 'monthly_rent', 'rent_inr'],
  localCapRatePct: ['local_cap_rate_pct', 'cap_rate_pct', 'cap_rate'],
  askingPriceRupees: ['asking_price_rupees', 'asking_price', 'seller_asking_price'],
  landRatePerSqFtRupees: ['land_rate_per_sqft_rupees', 'land_rate_sqft', 'land_rate'],
  surveyOrPlotNumber: ['survey_or_plot_number', 'survey_no', 'fp_no', 'plot_no'],
  reraNumber: ['rera_number', 'rera_no', 'gujrera_no', 'rera_id'],
  promoter: ['promoter', 'developer', 'builder'],
};

const VALID_ASSET_CATEGORIES: Record<string, AssetCategory> = {
  RESIDENTIAL_APARTMENT: 'RESIDENTIAL_APARTMENT',
  APARTMENT: 'RESIDENTIAL_APARTMENT',
  FLAT: 'RESIDENTIAL_APARTMENT',
  RESIDENTIAL: 'RESIDENTIAL_APARTMENT',
  VILLA_INDEPENDENT_HOUSE: 'VILLA_INDEPENDENT_HOUSE',
  VILLA: 'VILLA_INDEPENDENT_HOUSE',
  BUNGALOW: 'VILLA_INDEPENDENT_HOUSE',
  INDEPENDENT_HOUSE: 'VILLA_INDEPENDENT_HOUSE',
  COMMERCIAL_OFFICE: 'COMMERCIAL_OFFICE',
  OFFICE: 'COMMERCIAL_OFFICE',
  COMMERCIAL: 'COMMERCIAL_OFFICE',
  RETAIL: 'RETAIL',
  SHOP: 'RETAIL',
  SHOWROOM: 'RETAIL',
  COMMERCIAL_SHOP: 'RETAIL',
  INDUSTRIAL_BUILDING: 'INDUSTRIAL_BUILDING',
  INDUSTRIAL: 'INDUSTRIAL_BUILDING',
  FACTORY: 'INDUSTRIAL_BUILDING',
  WAREHOUSE_LOGISTICS: 'WAREHOUSE_LOGISTICS',
  WAREHOUSE: 'WAREHOUSE_LOGISTICS',
  LOGISTICS: 'WAREHOUSE_LOGISTICS',
  INDUSTRIAL_PLOT: 'INDUSTRIAL_PLOT',
  VACANT_URBAN_LAND: 'VACANT_URBAN_LAND',
  PLOT: 'VACANT_URBAN_LAND',
  LAND: 'VACANT_URBAN_LAND',
  AGRICULTURAL_LAND: 'AGRICULTURAL_LAND',
  AGRICULTURAL: 'AGRICULTURAL_LAND',
  DEVELOPMENT_LAND: 'DEVELOPMENT_LAND',
  SPECIALISED_ASSET: 'SPECIALISED_ASSET',
};

const VALID_AREA_UNITS: Record<string, MeasurementUnit> = {
  SQ_FT: 'SQ_FT',
  SQFT: 'SQ_FT',
  FT2: 'SQ_FT',
  SQUARE_FEET: 'SQ_FT',
  SQ_M: 'SQ_M',
  SQM: 'SQ_M',
  M2: 'SQ_M',
  SQ_MTR: 'SQ_M',
  SQ_YD: 'SQ_YD',
  SQYD: 'SQ_YD',
  YD2: 'SQ_YD',
  VAR: 'SQ_YD',
  ACRE: 'ACRE',
  ACRES: 'ACRE',
  HECTARE: 'HECTARE',
  HECTARES: 'HECTARE',
  BIGHA: 'BIGHA',
};

const VALID_AREA_DEFINITIONS = new Set<AreaDefinition>([
  'CARPET',
  'BUILT_UP',
  'SUPER_BUILT_UP',
  'PLOT',
  'LAND_RECORD',
]);

const VALID_BIGHA_VARIANTS = new Set<BighaRegionalVariant>([
  'GUJARAT_STANDARD_BIGHA',
  'SAURASHTRA_BIGHA',
  'GUJARAT_PUCCA_BIGHA',
]);

const VALID_CONDITIONS = new Set(['EXCELLENT', 'GOOD', 'AVERAGE', 'NEEDS_RENOVATION']);
const VALID_QUALITIES = new Set(['ECONOMY', 'STANDARD', 'PREMIUM']);

function normalizeHeaderKey(header: string): string {
  return header.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export function autoDetectColumnMapping(headers: string[]): PortfolioColumnMapping {
  const mapping: PortfolioColumnMapping = {};
  const normalizedHeaders = headers.map((h) => ({ raw: h, norm: normalizeHeaderKey(h) }));

  for (const [field, aliases] of Object.entries(HEADER_ALIASES) as Array<[CanonicalPortfolioField, string[]]>) {
    for (const alias of aliases) {
      const match = normalizedHeaders.find((h) => h.norm === alias);
      if (match) {
        mapping[field] = match.raw;
        break;
      }
    }
  }
  return mapping;
}

export function resolveColumnMapping(
  headers: string[],
  explicitMapping?: PortfolioColumnMapping | null
): PortfolioColumnMapping {
  const auto = autoDetectColumnMapping(headers);
  if (!explicitMapping) return auto;
  const headerSet = new Set(headers);
  const merged: PortfolioColumnMapping = { ...auto };
  for (const [field, colName] of Object.entries(explicitMapping) as Array<[CanonicalPortfolioField, string | undefined]>) {
    if (colName && headerSet.has(colName)) {
      merged[field] = colName;
    }
  }
  return merged;
}

/**
 * Neutralize spreadsheet formula payloads for safe export or text display.
 */
export function sanitizeExportCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = typeof value === 'string' ? value : String(value);
  return neutralizeCsvFormula(str);
}

function isDangerousFormulaText(raw: string): boolean {
  return /^[=+\-@\t\r]/.test(raw.trimStart()) && !/^-\d+(\.\d+)?$/.test(raw.trim());
}

function parseOptionalNumber(
  raw: string,
  field: string,
  issues: PortfolioRowIssue[],
  opts: { positive?: boolean; nonNegative?: boolean; max?: number; integer?: boolean }
): number | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  if (isDangerousFormulaText(raw)) {
    issues.push({ field, severity: 'ERROR', code: 'FORMULA_INJECTION_BLOCKED', message: `Formula expression rejected in numeric field "${field}".` });
    return null;
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    issues.push({ field, severity: 'ERROR', code: 'INVALID_NUMBER', message: `Invalid numeric value "${raw}" in "${field}".` });
    return null;
  }
  if (opts.integer && !Number.isInteger(num)) {
    issues.push({ field, severity: 'ERROR', code: 'INVALID_INTEGER', message: `"${field}" must be a whole integer.` });
    return null;
  }
  if (opts.positive && num <= 0) {
    issues.push({ field, severity: 'ERROR', code: 'MUST_BE_POSITIVE', message: `"${field}" must be greater than 0.` });
    return null;
  }
  if (opts.nonNegative && num < 0) {
    issues.push({ field, severity: 'ERROR', code: 'MUST_BE_NON_NEGATIVE', message: `"${field}" cannot be negative.` });
    return null;
  }
  if (opts.max != null && num > opts.max) {
    issues.push({ field, severity: 'ERROR', code: 'OUT_OF_RANGE', message: `"${field}" exceeds maximum allowed value (${opts.max}).` });
    return null;
  }
  return num;
}

export function buildRowDedupeKey(parts: {
  externalAssetId?: string | null;
  city: string;
  locality: string;
  assetCategory: string;
  propertyTitle: string;
  standardisedSqFt?: number | null;
}): string {
  const basis = parts.externalAssetId?.trim()
    ? `EXT:${parts.externalAssetId.trim().toUpperCase()}`
    : `PROP:${parts.city.trim().toUpperCase()}|${parts.locality.trim().toUpperCase()}|${parts.assetCategory.trim().toUpperCase()}|${parts.propertyTitle.trim().toUpperCase()}|${parts.standardisedSqFt != null ? Math.round(parts.standardisedSqFt) : 'NA'}`;
  return crypto.createHash('sha256').update(basis, 'utf8').digest('hex').slice(0, 32);
}

export function parseAndValidatePortfolioCsv(params: {
  rawCsv: string;
  columnMapping?: PortfolioColumnMapping | null;
  existingDedupeKeys?: Set<string>;
  maxRows?: number;
}): {
  sha256: string;
  byteSize: number;
  headers: string[];
  resolvedMapping: PortfolioColumnMapping;
  rows: ValidatedPortfolioRow[];
} {
  const byteSize = Buffer.byteLength(params.rawCsv, 'utf8');
  if (byteSize === 0 || byteSize > MAX_PORTFOLIO_IMPORT_BYTES) {
    throw new Error(`CSV size must be between 1 byte and ${MAX_PORTFOLIO_IMPORT_BYTES} bytes.`);
  }
  const sha256 = computeBatchChecksumSha256(params.rawCsv);
  const rawObjects = parseUnifiedCsv(params.rawCsv);
  const maxRows = Math.min(Math.max(1, params.maxRows ?? MAX_PORTFOLIO_IMPORT_ROWS), MAX_PORTFOLIO_IMPORT_ROWS);
  if (rawObjects.length > maxRows) {
    throw new Error(`CSV exceeds maximum allowed data rows (${rawObjects.length} > ${maxRows}).`);
  }
  const headers = rawObjects.length > 0 ? Object.keys(rawObjects[0]) : [];
  const { resolvedMapping, rows } = validatePortfolioRows({
    headers,
    rawRows: rawObjects,
    columnMapping: params.columnMapping,
    existingDedupeKeys: params.existingDedupeKeys,
  });
  return { sha256, byteSize, headers, resolvedMapping, rows };
}

export function validatePortfolioRows(params: {
  headers: string[];
  rawRows: Array<Record<string, string>>;
  columnMapping?: PortfolioColumnMapping | null;
  existingDedupeKeys?: Set<string>;
}): {
  resolvedMapping: PortfolioColumnMapping;
  rows: ValidatedPortfolioRow[];
} {
  if (params.rawRows.length > MAX_PORTFOLIO_IMPORT_ROWS) {
    throw new Error(`Import exceeds maximum allowed data rows (${params.rawRows.length} > ${MAX_PORTFOLIO_IMPORT_ROWS}).`);
  }
  const resolvedMapping = resolveColumnMapping(params.headers, params.columnMapping);
  const seenKeys = new Set<string>(params.existingDedupeKeys ?? []);
  const validated: ValidatedPortfolioRow[] = [];

  for (let i = 0; i < params.rawRows.length; i++) {
    const raw = params.rawRows[i];
    const rowNumber = i + 1;
    const issues: PortfolioRowIssue[] = [];

    const read = (field: CanonicalPortfolioField): string => {
      const col = resolvedMapping[field];
      if (!col) return '';
      return String(raw[col] ?? '').trim();
    };

    const rawTitle = read('propertyTitle');
    const rawCat = read('assetCategory');
    const rawCity = read('city');
    const rawLocality = read('locality');
    const rawExtId = read('externalAssetId') || null;
    const rawArea = read('areaValue');
    const rawUnit = read('areaUnit') || 'SQ_FT';
    const rawAreaDef = read('areaDefinition') || 'CARPET';
    const rawBighaVariant = read('regionalBighaVariant');

    // Flag formula-like payloads in text fields as WARNING + neutralize on export (never executed)
    for (const [f, v] of [
      ['propertyTitle', rawTitle],
      ['city', rawCity],
      ['locality', rawLocality],
      ['promoter', read('promoter')],
    ] as const) {
      if (v && isDangerousFormulaText(v)) {
        issues.push({
          field: f,
          severity: 'WARNING',
          code: 'FORMULA_PREFIX_NEUTRALIZED',
          message: `Leading spreadsheet formula character detected in "${f}"; value will be neutralized on export.`,
        });
      }
    }

    if (!rawTitle) {
      issues.push({ field: 'propertyTitle', severity: 'ERROR', code: 'REQUIRED_FIELD', message: 'Property title is required.' });
    }
    if (!rawCity) {
      issues.push({ field: 'city', severity: 'ERROR', code: 'REQUIRED_FIELD', message: 'City is required.' });
    }
    if (!rawLocality) {
      issues.push({ field: 'locality', severity: 'ERROR', code: 'REQUIRED_FIELD', message: 'Locality is required.' });
    }

    const mappedCategory = VALID_ASSET_CATEGORIES[normalizeHeaderKey(rawCat).toUpperCase()];
    if (!mappedCategory) {
      issues.push({
        field: 'assetCategory',
        severity: 'ERROR',
        code: 'INVALID_ASSET_CATEGORY',
        message: rawCat
          ? `Unsupported assetCategory "${rawCat}".`
          : 'Asset category is required.',
      });
    }

    const unitNorm = VALID_AREA_UNITS[normalizeHeaderKey(rawUnit).toUpperCase()];
    if (!unitNorm) {
      issues.push({
        field: 'areaUnit',
        severity: 'ERROR',
        code: 'INVALID_AREA_UNIT',
        message: `Unsupported areaUnit "${rawUnit}".`,
      });
    }

    const areaDefNorm = normalizeHeaderKey(rawAreaDef).toUpperCase() as AreaDefinition;
    const effectiveAreaDef: AreaDefinition = VALID_AREA_DEFINITIONS.has(areaDefNorm)
      ? areaDefNorm
      : 'CARPET';
    if (rawAreaDef && !VALID_AREA_DEFINITIONS.has(areaDefNorm)) {
      issues.push({
        field: 'areaDefinition',
        severity: 'ERROR',
        code: 'INVALID_AREA_DEFINITION',
        message: `Unsupported areaDefinition "${rawAreaDef}".`,
      });
    }

    const areaValue = parseOptionalNumber(rawArea, 'areaValue', issues, { positive: true });
    if (areaValue === null && !issues.some((x) => x.field === 'areaValue')) {
      issues.push({ field: 'areaValue', severity: 'ERROR', code: 'REQUIRED_FIELD', message: 'Area value is required.' });
    }

    const bighaNorm = rawBighaVariant
      ? (normalizeHeaderKey(rawBighaVariant).toUpperCase() as BighaRegionalVariant)
      : null;
    if (bighaNorm && !VALID_BIGHA_VARIANTS.has(bighaNorm)) {
      issues.push({
        field: 'regionalBighaVariant',
        severity: 'ERROR',
        code: 'INVALID_BIGHA_VARIANT',
        message: `Unsupported regionalBighaVariant "${rawBighaVariant}".`,
      });
    }

    let standardisedSqFt: number | null = null;
    if (areaValue !== null && unitNorm) {
      try {
        const std = standardiseMeasurement({
          value: areaValue,
          unit: unitNorm,
          areaDefinition: effectiveAreaDef,
          regionalVariant: bighaNorm,
        });
        standardisedSqFt = std.standardisedSqFt;
      } catch (err: unknown) {
        issues.push({
          field: unitNorm === 'BIGHA' ? 'regionalBighaVariant' : 'areaValue',
          severity: 'ERROR',
          code: 'AREA_STANDARDISATION_FAILED',
          message: err instanceof Error ? err.message : 'Unable to standardise area measurement.',
        });
      }
    }

    // Warn (never trust!) if caller tries to supply a verification claim column in CSV
    for (const [k, v] of Object.entries(raw)) {
      if (/verif/i.test(k) && /verified/i.test(v)) {
        issues.push({
          field: k,
          severity: 'WARNING',
          code: 'VERIFICATION_CLAIM_DOWNGRADED',
          message: 'Uploaded verification claims are ignored; imported rows remain USER_PROVIDED_DOCUMENT pending independent verification.',
        });
        break;
      }
    }

    const floor = parseOptionalNumber(read('floor'), 'floor', issues, { integer: true });
    const buildingAgeYears = parseOptionalNumber(read('buildingAgeYears'), 'buildingAgeYears', issues, { nonNegative: true, max: 250 });
    const frontageFt = parseOptionalNumber(read('frontageFt'), 'frontageFt', issues, { positive: true });
    const roadWidthMeters = parseOptionalNumber(read('roadWidthMeters'), 'roadWidthMeters', issues, { positive: true });
    const clearHeightFt = parseOptionalNumber(read('clearHeightFt'), 'clearHeightFt', issues, { positive: true });
    const monthlyRentRupees = parseOptionalNumber(read('monthlyRentRupees'), 'monthlyRentRupees', issues, { positive: true });
    const localCapRatePct = parseOptionalNumber(read('localCapRatePct'), 'localCapRatePct', issues, { positive: true, max: 100 });
    const askingPriceRupees = parseOptionalNumber(read('askingPriceRupees'), 'askingPriceRupees', issues, { positive: true });
    const landRatePerSqFtRupees = parseOptionalNumber(read('landRatePerSqFtRupees'), 'landRatePerSqFtRupees', issues, { positive: true });

    const condRaw = read('condition').toUpperCase().replace(/\s+/g, '_');
    const condition = condRaw && VALID_CONDITIONS.has(condRaw)
      ? (condRaw as NormalizedPortfolioAssetInput['condition'])
      : null;
    if (condRaw && !condition) {
      issues.push({ field: 'condition', severity: 'WARNING', code: 'UNKNOWN_CONDITION', message: `Ignored unrecognised condition "${condRaw}".` });
    }

    const qualRaw = read('constructionQuality').toUpperCase().replace(/\s+/g, '_');
    const constructionQuality = qualRaw && VALID_QUALITIES.has(qualRaw)
      ? (qualRaw as NormalizedPortfolioAssetInput['constructionQuality'])
      : null;
    if (qualRaw && !constructionQuality) {
      issues.push({ field: 'constructionQuality', severity: 'WARNING', code: 'UNKNOWN_QUALITY', message: `Ignored unrecognised constructionQuality "${qualRaw}".` });
    }

    const dedupeKey = buildRowDedupeKey({
      externalAssetId: rawExtId,
      city: rawCity,
      locality: rawLocality,
      assetCategory: mappedCategory ?? rawCat,
      propertyTitle: rawTitle,
      standardisedSqFt,
    });

    const isDuplicate = seenKeys.has(dedupeKey);
    if (isDuplicate) {
      issues.push({
        field: rawExtId ? 'externalAssetId' : 'propertyTitle',
        severity: 'DUPLICATE',
        code: 'DUPLICATE_ASSET_ROW',
        message: 'Duplicate asset detected within this batch or existing portfolio records.',
      });
    } else {
      seenKeys.add(dedupeKey);
    }

    const hasError = issues.some((x) => x.severity === 'ERROR');
    const hasWarning = issues.some((x) => x.severity === 'WARNING');
    const validationStatus: ValidatedPortfolioRow['validationStatus'] = hasError
      ? 'ERROR'
      : isDuplicate
        ? 'DUPLICATE'
        : hasWarning
          ? 'WARNING'
          : 'VALID';

    const normalizedInput: NormalizedPortfolioAssetInput | null =
      !hasError && mappedCategory && unitNorm && areaValue !== null && standardisedSqFt !== null
        ? {
            externalAssetId: rawExtId,
            propertyTitle: rawTitle,
            assetCategory: mappedCategory,
            city: rawCity,
            locality: rawLocality,
            rawAreaValue: areaValue,
            rawAreaUnit: unitNorm,
            areaDefinition: effectiveAreaDef,
            regionalBighaVariant: bighaNorm,
            standardisedSqFt,
            configuration: read('configuration') || null,
            floor,
            buildingAgeYears,
            condition,
            constructionQuality,
            frontageFt,
            roadWidthMeters,
            clearHeightFt,
            monthlyRentRupees,
            localCapRatePct,
            askingPriceRupees,
            landRatePerSqFtRupees,
            surveyOrPlotNumber: read('surveyOrPlotNumber') || null,
            reraNumber: read('reraNumber') || null,
            promoter: read('promoter') || null,
            evidenceClassification: 'USER_PROVIDED_DOCUMENT',
          }
        : null;

    validated.push({
      rowNumber,
      externalAssetId: rawExtId,
      dedupeKey,
      propertyTitle: rawTitle || `Row ${rowNumber}`,
      assetCategory: mappedCategory ?? rawCat ?? 'UNKNOWN',
      city: rawCity,
      locality: rawLocality,
      rawAreaValue: areaValue,
      rawAreaUnit: unitNorm ?? rawUnit,
      areaDefinition: effectiveAreaDef,
      regionalBighaVariant: bighaNorm,
      standardisedSqFt,
      rawInput: raw,
      normalizedInput,
      validationStatus,
      issues,
      evidenceClassification: 'USER_PROVIDED_DOCUMENT',
    });
  }

  return { resolvedMapping, rows: validated };
}
