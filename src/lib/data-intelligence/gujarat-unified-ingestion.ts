/**
 * PROVENTA — Master 5.14: Unified Gujarat Property Data Ingestion Engine
 *
 * Reuses existing canonical foundation, Prisma models, and Stage E.1 GujRERA
 * governance WITHOUT duplicating backend logic or requiring schema migrations.
 *
 * Covers all 6 import types:
 *   1. REGISTERED_DEEDS          (PropertyTransaction, GJ:SRO:year:deed)
 *   2. JANTRI_SCHEDULE           (JantriBenchmark, statutory floor only)
 *   3. GUJRERA_DISCLOSURES       (Stage E.1 GujRera* models)
 *   4. SRO_OFFICES               (SroOffice)
 *   5. LOCALITY_ALIASES_CORRIDORS (LocalityAlias, Corridor, LocalityCorridorMembership)
 *   6. PROJECT_CATALOGUE         (Project, never silently overwrites VERIFIED records)
 *
 * Hard Guarantees:
 *   - Mandatory provenance envelope on every batch.
 *   - Fail-closed source rights check (UNKNOWN / RESTRICTED blocked).
 *   - SHA-256 batch checksum + idempotent replay protection.
 *   - Never automatically sets VERIFIED status from an import file.
 *   - Never silently overwrites already-VERIFIED records.
 */

import crypto from 'node:crypto';
import type { PrismaClient, RealEstateType } from '@prisma/client';
import {
  buildDeedIdentityKey,
  CANONICAL_LOCALITIES,
  resolveAuthoritativeSro,
} from './canonical-foundation';
import {
  evaluateImportPermission,
  type DataRightsClassification,
} from './gujrera/gujrera-rights';
import { normalizeReraRegistrationNo } from './gujrera/gujrera-identity';
import { ingestCanonicalSourceDocument, ingestCanonicalTransaction } from './canonical-ingestion';
import { ingestGujaratJantriSchedule } from './gujarat-ingestion-pipeline';
import { previewGujReraImportBatch } from './gujrera/gujrera-ingestion-service';

export type UnifiedImportType =
  | 'REGISTERED_DEEDS'
  | 'JANTRI_SCHEDULE'
  | 'GUJRERA_DISCLOSURES'
  | 'SRO_OFFICES'
  | 'LOCALITY_ALIASES_CORRIDORS'
  | 'PROJECT_CATALOGUE';

export type ReviewDecisionStatus =
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED'
  | 'NEEDS_CORRECTION'
  | 'RESTRICTED_SOURCE';

export const AUTHORIZED_OFFICIAL_DATA_APPROVER_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'FOUNDER',
  'DATA_REVIEWER',
] as const;

export function canApproveOfficialTransactionData(roles: readonly string[]): boolean {
  return roles.some((r) =>
    (AUTHORIZED_OFFICIAL_DATA_APPROVER_ROLES as readonly string[]).includes(r)
  );
}

export interface SourceProvenanceEnvelope {
  sourceCode: string;
  sourceName: string;
  issuingAuthority: string;
  sourceUrlOrDocRef: string;
  acquisitionDate: string; // ISO date
  legalBasis: string;
  permittedUsageStatus: DataRightsClassification;
  datasetVersion: string;
  importBatchId: string;
  fileChecksumSha256: string;
  verificationStatus: 'PENDING_VERIFICATION';
}

export interface ValidationIssue {
  rowIndex: number;
  field: string;
  severity: 'ERROR' | 'WARNING' | 'CONFLICT' | 'DUPLICATE' | 'RESTRICTED';
  code: string;
  message: string;
}

export interface AreaNormalizationResult {
  valid: boolean;
  areaSqFt: number | null;
  sourceUnit: string;
  conversionFactor: number;
  error?: string;
}

const SQ_M_TO_SQ_FT = 10.7639104;
const SQ_YD_TO_SQ_FT = 9.0;

export function normalizeAreaToSqFt(
  value: number,
  rawUnit?: string | null
): AreaNormalizationResult {
  if (!Number.isFinite(value) || value <= 0) {
    return { valid: false, areaSqFt: null, sourceUnit: String(rawUnit ?? ''), conversionFactor: 1, error: 'INVALID_AREA_VALUE' };
  }
  const unit = (rawUnit || 'SQ_FT').trim().toUpperCase().replace(/[^A-Z_]/g, '');
  if (['SQFT', 'SQ_FT', 'FT2', 'SQUAREFEET', 'SQUARE_FEET'].includes(unit)) {
    return { valid: true, areaSqFt: Number(value.toFixed(2)), sourceUnit: 'SQ_FT', conversionFactor: 1 };
  }
  if (['SQM', 'SQ_M', 'M2', 'SQMTR', 'SQUAREMETER', 'SQUARE_METER', 'SQUAREMETRE'].includes(unit)) {
    return { valid: true, areaSqFt: Number((value * SQ_M_TO_SQ_FT).toFixed(2)), sourceUnit: 'SQ_M', conversionFactor: SQ_M_TO_SQ_FT };
  }
  if (['SQYD', 'SQ_YD', 'YD2', 'VAR', 'VARA', 'SQUAREYARD', 'SQUARE_YARD'].includes(unit)) {
    return { valid: true, areaSqFt: Number((value * SQ_YD_TO_SQ_FT).toFixed(2)), sourceUnit: 'SQ_YD', conversionFactor: SQ_YD_TO_SQ_FT };
  }
  return { valid: false, areaSqFt: null, sourceUnit: unit, conversionFactor: 0, error: `UNSUPPORTED_AREA_UNIT:${unit}` };
}

const VALID_PROPERTY_CATEGORIES = new Set<string>([
  'APARTMENT',
  'VILLA',
  'PLOT',
  'PENTHOUSE',
  'COMMERCIAL_OFFICE',
  'COMMERCIAL_SHOP',
  'INDUSTRIAL',
  'WAREHOUSE',
  'AGRICULTURAL',
]);

const RERA_GJ_PATTERN = /^PR\/GJ\/[A-Z\s]+\/[A-Z\s0-9]+\/[A-Z0-9]+\/[A-Z0-9]+\/\d{6}$/i;

export function isValidGujaratReraId(raw: string | null | undefined): boolean {
  if (!raw || !raw.trim()) return false;
  const cleaned = raw.trim().toUpperCase();
  return RERA_GJ_PATTERN.test(cleaned) || /^PR\/GJ\/[A-Z0-9/\-]{10,60}$/i.test(cleaned);
}

export function computeBatchChecksumSha256(rawContent: string): string {
  return crypto.createHash('sha256').update(rawContent, 'utf8').digest('hex');
}

/**
 * RFC-4180 aware CSV parser handling UTF-8 BOM, Excel CRLF line endings,
 * quoted commas, and escaped quotes. Never executes spreadsheet formulas.
 */
export function parseUnifiedCsv(rawCsv: string): Array<Record<string, string>> {
  const cleaned = rawCsv.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let current: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      current.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      current.push(field.trim());
      if (current.some((c) => c.length > 0)) rows.push(current);
      current = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      current.push(field.trim());
      if (current.some((c) => c.length > 0)) rows.push(current);
      current = [];
      field = '';
    } else {
      field += ch;
    }
  }
  current.push(field.trim());
  if (current.some((c) => c.length > 0)) rows.push(current);

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((cols) => {
    const obj: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = cols[j] ?? '';
    }
    return obj;
  });
}

export function neutralizeCsvFormula(val: string): string {
  const trimmed = val.trim();
  if (/^[=+\-@\t\r]/.test(trimmed)) return `'${trimmed}`;
  return trimmed;
}

export interface UnifiedValidationReport {
  importType: UnifiedImportType;
  batchId: string;
  fileChecksumSha256: string;
  rightsAllowed: boolean;
  rightsReason: string;
  totalRows: number;
  validRowsCount: number;
  errorRowsCount: number;
  duplicateRowsCount: number;
  warningRowsCount: number;
  conflictRowsCount: number;
  issues: ValidationIssue[];
  normalizedRows: Array<Record<string, unknown>>;
}

function parseIsoOrIndianDate(raw: string | undefined): Date | null {
  if (!raw || !raw.trim()) return null;
  const s = raw.trim();
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = Number(dmy[2]);
    const y = Number(dmy[3]);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d) return dt;
    return null;
  }
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function checkLocalitySroMismatch(localitySlugOrName: string, sroCode: string | null): string | null {
  if (!sroCode) return null;
  const loc = CANONICAL_LOCALITIES.find(
    (l) =>
      l.slug.toLowerCase() === localitySlugOrName.toLowerCase() ||
      l.name.toLowerCase() === localitySlugOrName.toLowerCase()
  );
  if (!loc) return null;
  const sro = resolveAuthoritativeSro(sroCode);
  if (!sro) return null;
  if (loc.district.toLowerCase() !== sro.district.toLowerCase()) {
    return `LOCALITY_SRO_DISTRICT_MISMATCH: Locality '${loc.name}' (${loc.district}) does not match SRO '${sro.sroCode}' (${sro.district}).`;
  }
  return null;
}

export function validateUnifiedImportBatch(params: {
  importType: UnifiedImportType;
  provenance: Omit<SourceProvenanceEnvelope, 'importBatchId' | 'fileChecksumSha256' | 'verificationStatus'>;
  rawContent: string;
  inputFormat: 'CSV' | 'JSON';
  existingVerifiedDeedKeys?: ReadonlySet<string>;
  existingVerifiedReraKeys?: ReadonlySet<string>;
  existingApprovedProjectSlugs?: ReadonlySet<string>;
}): UnifiedValidationReport {
  const fileChecksumSha256 = computeBatchChecksumSha256(params.rawContent);
  const batchId = `GJ-BATCH-${params.importType.slice(0, 4)}-${fileChecksumSha256.slice(0, 12).toUpperCase()}`;

  const rights = evaluateImportPermission(params.provenance.permittedUsageStatus, 'ADMIN_IMPORT');
  if (!rights.allowed) {
    return {
      importType: params.importType,
      batchId,
      fileChecksumSha256,
      rightsAllowed: false,
      rightsReason: rights.reason,
      totalRows: 0,
      validRowsCount: 0,
      errorRowsCount: 1,
      duplicateRowsCount: 0,
      warningRowsCount: 0,
      conflictRowsCount: 0,
      issues: [{
        rowIndex: 0,
        field: 'permittedUsageStatus',
        severity: 'RESTRICTED',
        code: 'RIGHTS_POLICY_BLOCKED',
        message: rights.reason,
      }],
      normalizedRows: [],
    };
  }

  let rows: Array<Record<string, unknown>> = [];
  try {
    if (params.inputFormat === 'CSV') {
      rows = parseUnifiedCsv(params.rawContent);
    } else {
      const parsed = JSON.parse(params.rawContent);
      rows = Array.isArray(parsed) ? parsed : [parsed];
    }
  } catch (e) {
    return {
      importType: params.importType,
      batchId,
      fileChecksumSha256,
      rightsAllowed: true,
      rightsReason: rights.reason,
      totalRows: 0,
      errorRowsCount: 1,
      validRowsCount: 0,
      duplicateRowsCount: 0,
      warningRowsCount: 0,
      conflictRowsCount: 0,
      issues: [{
        rowIndex: 0,
        field: 'rawContent',
        severity: 'ERROR',
        code: 'MALFORMED_FILE',
        message: e instanceof Error ? e.message : 'Unable to parse import payload',
      }],
      normalizedRows: [],
    };
  }

  if (rows.length === 0) {
    return {
      importType: params.importType,
      batchId,
      fileChecksumSha256,
      rightsAllowed: true,
      rightsReason: rights.reason,
      totalRows: 0,
      validRowsCount: 0,
      errorRowsCount: 1,
      duplicateRowsCount: 0,
      warningRowsCount: 0,
      conflictRowsCount: 0,
      issues: [{
        rowIndex: 0,
        field: 'rawContent',
        severity: 'ERROR',
        code: 'EMPTY_PAYLOAD',
        message: 'Import file contains zero data rows.',
      }],
      normalizedRows: [],
    };
  }

  const issues: ValidationIssue[] = [];
  const normalizedRows: Array<Record<string, unknown>> = [];
  const seenDeeds = new Set<string>();
  const seenReras = new Set<string>();
  const seenJantriKeys = new Set<string>();
  const seenSroCodes = new Set<string>();
  const seenAliasKeys = new Set<string>();

  let validRowsCount = 0;
  let errorRowsCount = 0;
  let duplicateRowsCount = 0;
  let warningRowsCount = 0;
  let conflictRowsCount = 0;

  for (let idx = 0; idx < rows.length; idx++) {
    const r = rows[idx];
    const rowNo = idx + 1;
    let rowHasError = false;
    let rowIsDuplicate = false;
    let rowHasConflict = false;

    const str = (k: string) => (r[k] === undefined || r[k] === null ? '' : neutralizeCsvFormula(String(r[k])));
    const num = (k: string) => {
      const raw = String(r[k] ?? '').replace(/,/g, '').trim();
      if (!raw) return NaN;
      return Number(raw);
    };

    if (params.importType === 'REGISTERED_DEEDS') {
      const locality = str('locality') || str('localityId');
      const sro = str('sroCode') || str('sroNameOrCode');
      const deedNo = str('deedNumber');
      const regDate = parseIsoOrIndianDate(str('registrationDate'));
      const rawArea = num('carpetArea') || num('carpetAreaSqFt');
      const areaUnit = str('areaUnit') || 'SQ_FT';
      const totalPriceRupees = num('totalPriceRupees');
      const propertyType = (str('propertyType') || 'APARTMENT').toUpperCase();
      const bhk = num('bhk');

      if (!locality) {
        issues.push({ rowIndex: rowNo, field: 'locality', severity: 'ERROR', code: 'MISSING_MANDATORY', message: 'Locality or localityId is required.' });
        rowHasError = true;
      }
      if (!regDate) {
        issues.push({ rowIndex: rowNo, field: 'registrationDate', severity: 'ERROR', code: 'INVALID_DATE', message: 'Invalid or missing registrationDate.' });
        rowHasError = true;
      } else if (regDate.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
        issues.push({ rowIndex: rowNo, field: 'registrationDate', severity: 'ERROR', code: 'FUTURE_DATE', message: 'Registration date cannot be in the future.' });
        rowHasError = true;
      }
      const normArea = normalizeAreaToSqFt(rawArea, areaUnit);
      if (!normArea.valid || !normArea.areaSqFt) {
        issues.push({ rowIndex: rowNo, field: 'areaUnit', severity: 'ERROR', code: normArea.error || 'INVALID_AREA', message: `Invalid area or unit (${rawArea} ${areaUnit}).` });
        rowHasError = true;
      }
      if (!Number.isFinite(totalPriceRupees) || totalPriceRupees <= 0) {
        issues.push({ rowIndex: rowNo, field: 'totalPriceRupees', severity: 'ERROR', code: 'INVALID_TRANSACTION_VALUE', message: 'Transaction value must be a positive INR amount.' });
        rowHasError = true;
      }
      if (!VALID_PROPERTY_CATEGORIES.has(propertyType)) {
        issues.push({ rowIndex: rowNo, field: 'propertyType', severity: 'ERROR', code: 'UNRECOGNISED_PROPERTY_CATEGORY', message: `Unrecognised propertyType '${propertyType}'.` });
        rowHasError = true;
      }

      const identity = buildDeedIdentityKey({
        sroNameOrCode: sro,
        deedNumber: deedNo,
        registrationYear: regDate?.getUTCFullYear() ?? null,
      });

      if (identity.resolutionStatus === 'NEEDS_HUMAN_REVIEW') {
        issues.push({ rowIndex: rowNo, field: 'deedIdentityKey', severity: 'WARNING', code: identity.reason || 'NEEDS_HUMAN_REVIEW', message: `Deed routed to human review (${identity.reason}).` });
        warningRowsCount++;
      } else if (identity.deedIdentityKey) {
        if (seenDeeds.has(identity.deedIdentityKey)) {
          issues.push({ rowIndex: rowNo, field: 'deedIdentityKey', severity: 'DUPLICATE', code: 'DUPLICATE_DEED_IN_BATCH', message: `Duplicate deed identity ${identity.deedIdentityKey} inside batch.` });
          rowIsDuplicate = true;
        } else if (params.existingVerifiedDeedKeys?.has(identity.deedIdentityKey)) {
          issues.push({ rowIndex: rowNo, field: 'deedIdentityKey', severity: 'CONFLICT', code: 'VERIFIED_RECORD_PROTECTED', message: `Existing VERIFIED deed ${identity.deedIdentityKey} cannot be overwritten silently.` });
          rowHasConflict = true;
        } else {
          seenDeeds.add(identity.deedIdentityKey);
        }
      }

      const mismatch = checkLocalitySroMismatch(locality, identity.sroCode);
      if (mismatch) {
        issues.push({ rowIndex: rowNo, field: 'sroCode', severity: 'WARNING', code: 'LOCALITY_SRO_MISMATCH', message: mismatch });
        warningRowsCount++;
      }

      if (!rowHasError && !rowIsDuplicate && !rowHasConflict && normArea.areaSqFt && regDate) {
        normalizedRows.push({
          locality,
          sroNameOrCode: identity.sroCode ?? sro,
          deedNumber: identity.normalizedDeedNumber ?? deedNo,
          deedIdentityKey: identity.deedIdentityKey,
          identityResolutionStatus: identity.resolutionStatus,
          registrationDate: regDate.toISOString(),
          propertyType: propertyType as RealEstateType,
          bhk: Number.isFinite(bhk) && bhk >= 0 ? bhk : 0,
          carpetAreaSqFt: normArea.areaSqFt,
          originalAreaUnit: normArea.sourceUnit,
          totalPriceRupees,
          transactedPriceLakhs: Number((totalPriceRupees / 100000).toFixed(4)),
          pricePerSqFtCarpet: Math.round(totalPriceRupees / normArea.areaSqFt),
          verificationStatus: 'PENDING_VERIFICATION',
        });
      }
    } else if (params.importType === 'JANTRI_SCHEDULE') {
      const locality = str('locality') || str('localityId');
      const edition = str('jantriEdition');
      const effDate = parseIsoOrIndianDate(str('effectiveDate'));
      const aptRate = num('residentialApartmentRateSqFt');
      const landRate = num('residentialLandRateSqMeter');
      const shopRate = num('commercialShopRateSqFt');
      const officeRate = num('commercialOfficeRateSqFt');
      const indRate = num('industrialRateSqFt');
      const docUrl = str('documentUrl');

      if (!locality || !edition || !effDate || !docUrl) {
        issues.push({ rowIndex: rowNo, field: 'mandatory', severity: 'ERROR', code: 'MISSING_MANDATORY', message: 'locality, jantriEdition, effectiveDate, and documentUrl are required.' });
        rowHasError = true;
      }
      if (!Number.isFinite(aptRate) || aptRate <= 0) {
        issues.push({ rowIndex: rowNo, field: 'residentialApartmentRateSqFt', severity: 'ERROR', code: 'INVALID_RATE', message: 'Positive residentialApartmentRateSqFt is required.' });
        rowHasError = true;
      }
      const jKey = `${locality.toLowerCase()}::${edition.toUpperCase()}::${str('tpSchemeNo').toUpperCase()}`;
      if (seenJantriKeys.has(jKey)) {
        issues.push({ rowIndex: rowNo, field: 'jantriEdition', severity: 'DUPLICATE', code: 'DUPLICATE_JANTRI_IN_BATCH', message: `Duplicate Jantri entry ${jKey}.` });
        rowIsDuplicate = true;
      } else {
        seenJantriKeys.add(jKey);
      }

      if (!rowHasError && !rowIsDuplicate && effDate) {
        normalizedRows.push({
          locality,
          jantriEdition: edition,
          effectiveDate: effDate.toISOString(),
          tpSchemeNo: str('tpSchemeNo') || null,
          residentialApartmentRateSqFt: aptRate,
          residentialLandRateSqMeter: Number.isFinite(landRate) && landRate > 0 ? landRate : null,
          commercialShopRateSqFt: Number.isFinite(shopRate) && shopRate > 0 ? shopRate : null,
          commercialOfficeRateSqFt: Number.isFinite(officeRate) && officeRate > 0 ? officeRate : null,
          industrialRateSqFt: Number.isFinite(indRate) && indRate > 0 ? indRate : null,
          isStatutoryFloorOnly: true,
          documentUrl: docUrl,
          verificationStatus: 'PENDING_VERIFICATION',
        });
      }
    } else if (params.importType === 'GUJRERA_DISCLOSURES') {
      const rera = str('reraNumber');
      const projectName = str('projectName');
      const promoterName = str('promoterName');
      const district = str('district');
      const normRera = normalizeReraRegistrationNo(rera);
      if (!projectName || !district) {
        issues.push({ rowIndex: rowNo, field: 'mandatory', severity: 'ERROR', code: 'MISSING_MANDATORY', message: 'projectName and district are required.' });
        rowHasError = true;
      }
      if (!rera || !isValidGujaratReraId(rera)) {
        issues.push({ rowIndex: rowNo, field: 'reraNumber', severity: 'ERROR', code: 'INVALID_RERA_ID', message: `Invalid Gujarat RERA ID '${rera}'.` });
        rowHasError = true;
      } else if (normRera) {
        if (seenReras.has(normRera)) {
          issues.push({ rowIndex: rowNo, field: 'reraNumber', severity: 'DUPLICATE', code: 'DUPLICATE_RERA_IN_BATCH', message: `Duplicate RERA ${normRera} in batch.` });
          rowIsDuplicate = true;
        } else if (params.existingVerifiedReraKeys?.has(normRera)) {
          issues.push({ rowIndex: rowNo, field: 'reraNumber', severity: 'CONFLICT', code: 'VERIFIED_RECORD_PROTECTED', message: `Existing VERIFIED RERA project ${normRera} cannot be overwritten silently.` });
          rowHasConflict = true;
        } else {
          seenReras.add(normRera);
        }
      }
      if (!rowHasError && !rowIsDuplicate && !rowHasConflict) {
        normalizedRows.push({
          reraNumber: normRera ?? rera,
          projectName,
          promoterName: promoterName || null,
          district,
          taluka: str('taluka') || null,
          localityName: str('localityName') || null,
          verificationStatus: 'PENDING_VERIFICATION',
        });
      }
    } else if (params.importType === 'SRO_OFFICES') {
      const sroCode = str('sroCode').toUpperCase();
      const officeName = str('officeName');
      const district = str('district');
      const taluka = str('taluka');
      if (!sroCode || !officeName || !district) {
        issues.push({ rowIndex: rowNo, field: 'mandatory', severity: 'ERROR', code: 'MISSING_MANDATORY', message: 'sroCode, officeName, and district are required.' });
        rowHasError = true;
      }
      if (seenSroCodes.has(sroCode)) {
        issues.push({ rowIndex: rowNo, field: 'sroCode', severity: 'DUPLICATE', code: 'DUPLICATE_SRO_IN_BATCH', message: `Duplicate SRO code ${sroCode}.` });
        rowIsDuplicate = true;
      } else {
        seenSroCodes.add(sroCode);
      }
      if (!rowHasError && !rowIsDuplicate) {
        normalizedRows.push({ sroCode, officeName, normalizedName: officeName.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), district, taluka: taluka || null });
      }
    } else if (params.importType === 'LOCALITY_ALIASES_CORRIDORS') {
      const localitySlug = str('localitySlug');
      const alias = str('alias');
      const corridorSlug = str('corridorSlug');
      const corridorName = str('corridorName');
      if (!localitySlug || (!alias && !corridorSlug)) {
        issues.push({ rowIndex: rowNo, field: 'mandatory', severity: 'ERROR', code: 'MISSING_MANDATORY', message: 'localitySlug and at least one of alias or corridorSlug are required.' });
        rowHasError = true;
      }
      const key = `${localitySlug}::${alias.toLowerCase()}::${corridorSlug}`;
      if (seenAliasKeys.has(key)) {
        issues.push({ rowIndex: rowNo, field: 'alias', severity: 'DUPLICATE', code: 'DUPLICATE_MAPPING_IN_BATCH', message: `Duplicate mapping ${key}.` });
        rowIsDuplicate = true;
      } else {
        seenAliasKeys.add(key);
      }
      if (!rowHasError && !rowIsDuplicate) {
        normalizedRows.push({ localitySlug, alias: alias || null, corridorSlug: corridorSlug || null, corridorName: corridorName || corridorSlug || null });
      }
    } else if (params.importType === 'PROJECT_CATALOGUE') {
      const name = str('name');
      const slug = str('slug');
      const developer = str('developer');
      const reraNumber = str('reraNumber');
      if (!name || !slug) {
        issues.push({ rowIndex: rowNo, field: 'mandatory', severity: 'ERROR', code: 'MISSING_MANDATORY', message: 'name and slug are required for project catalogue update.' });
        rowHasError = true;
      }
      if (reraNumber && !isValidGujaratReraId(reraNumber)) {
        issues.push({ rowIndex: rowNo, field: 'reraNumber', severity: 'ERROR', code: 'INVALID_RERA_ID', message: `Invalid RERA ID '${reraNumber}'.` });
        rowHasError = true;
      }
      if (!rowHasError) {
        const normalizedSlug = slug.trim().toLowerCase();
        const normRera = reraNumber ? normalizeReraRegistrationNo(reraNumber) : null;
        if (params.existingApprovedProjectSlugs?.has(normalizedSlug)) {
          issues.push({ rowIndex: rowNo, field: 'slug', severity: 'CONFLICT', code: 'VERIFIED_RECORD_PROTECTED', message: `Existing APPROVED project '${slug}' cannot be overwritten silently.` });
          rowHasConflict = true;
        } else if (normRera && params.existingVerifiedReraKeys?.has(normRera)) {
          issues.push({ rowIndex: rowNo, field: 'reraNumber', severity: 'CONFLICT', code: 'VERIFIED_RECORD_PROTECTED', message: `Existing APPROVED RERA project ${normRera} cannot be overwritten silently.` });
          rowHasConflict = true;
        }
      }
      if (!rowHasError && !rowIsDuplicate && !rowHasConflict) {
        normalizedRows.push({ name, slug, developer: developer || null, reraNumber: reraNumber || null, localitySlug: str('localitySlug') || null, adminApprovalStatus: 'PENDING_REVIEW' });
      }
    }

    if (rowHasError) errorRowsCount++;
    else if (rowIsDuplicate) duplicateRowsCount++;
    else if (rowHasConflict) conflictRowsCount++;
    else validRowsCount++;
  }

  return {
    importType: params.importType,
    batchId,
    fileChecksumSha256,
    rightsAllowed: true,
    rightsReason: rights.reason,
    totalRows: rows.length,
    validRowsCount,
    errorRowsCount,
    duplicateRowsCount,
    warningRowsCount,
    conflictRowsCount,
    issues,
    normalizedRows,
  };
}

/**
 * Commit a validated batch to an isolated/staging Prisma database.
 * NEVER bypasses human review — every imported transaction/disclosure starts PENDING_VERIFICATION.
 */
export async function commitUnifiedImportBatch(params: {
  db: PrismaClient;
  report: UnifiedValidationReport;
  provenance: Omit<SourceProvenanceEnvelope, 'importBatchId' | 'fileChecksumSha256' | 'verificationStatus'>;
  performedByUserId: string;
  sourceId: string;
  localityIdMap?: Record<string, string>;
}): Promise<{ committed: number; skippedDuplicates: number; idempotentReplay: boolean; sourceDocumentId: string }> {
  const { db, report, provenance, performedByUserId, sourceId } = params;
  if (!report.rightsAllowed) {
    throw new Error(`RIGHTS_POLICY_BLOCKED: ${report.rightsReason}`);
  }

  // Idempotent batch check via SourceDocument retrieval signature
  const doc = await ingestCanonicalSourceDocument(db, {
    sourceId,
    title: `${provenance.sourceName} [${report.batchId}]`,
    fileUrl: provenance.sourceUrlOrDocRef,
    fileName: `${report.importType.toLowerCase()}-${report.batchId}.csv`,
    checksumSha256: report.fileChecksumSha256,
    remarks: `Batch ${report.batchId} | Authority: ${provenance.issuingAuthority} | Licence: ${provenance.legalBasis} | Version: ${provenance.datasetVersion}`,
  });

  if (report.importType === 'SRO_OFFICES') {
    let committed = 0;
    for (const row of report.normalizedRows) {
      await db.sroOffice.upsert({
        where: { sroCode: String(row.sroCode) },
        update: {
          officeName: String(row.officeName),
          normalizedName: String(row.normalizedName),
          district: String(row.district),
          taluka: row.taluka ? String(row.taluka) : null,
          sourceReference: provenance.sourceUrlOrDocRef,
        },
        create: {
          sroCode: String(row.sroCode),
          officeName: String(row.officeName),
          normalizedName: String(row.normalizedName),
          district: String(row.district),
          taluka: row.taluka ? String(row.taluka) : null,
          sourceReference: provenance.sourceUrlOrDocRef,
        },
      });
      committed++;
    }
    return { committed, skippedDuplicates: report.duplicateRowsCount, idempotentReplay: false, sourceDocumentId: doc.id };
  }

  if (report.importType === 'LOCALITY_ALIASES_CORRIDORS') {
    let committed = 0;
    for (const row of report.normalizedRows) {
      const loc = await db.locality.findUnique({ where: { slug: String(row.localitySlug) } });
      if (!loc) continue;
      if (row.alias) {
        const aliasSlug = String(row.alias)
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        if (aliasSlug) {
          await db.localityAlias.upsert({
            where: { aliasSlug },
            update: { aliasName: String(row.alias), localityId: loc.id },
            create: {
              localityId: loc.id,
              aliasSlug,
              aliasName: String(row.alias),
              sourceSystem: provenance.sourceCode,
            },
          });
        }
      }
      if (row.corridorSlug) {
        const cor = await db.corridor.upsert({
          where: { slug: String(row.corridorSlug) },
          update: {},
          create: {
            slug: String(row.corridorSlug),
            name: String(row.corridorName || row.corridorSlug),
            corridorType: 'ARTERIAL',
            city: loc.city,
          },
        });
        await db.localityCorridorMembership.upsert({
          where: { localityId_corridorId: { localityId: loc.id, corridorId: cor.id } },
          update: {},
          create: { localityId: loc.id, corridorId: cor.id, isPrimaryCorridor: false },
        });
      }
      committed++;
    }
    return { committed, skippedDuplicates: report.duplicateRowsCount, idempotentReplay: false, sourceDocumentId: doc.id };
  }

  if (report.importType === 'REGISTERED_DEEDS') {
    let committed = 0;
    let skipped = report.duplicateRowsCount;
    for (const row of report.normalizedRows) {
      const locId = params.localityIdMap?.[String(row.locality)] ?? String(row.locality);
      const res = await ingestCanonicalTransaction(db, {
        localityId: locId,
        sourceId,
        sourceDocumentId: doc.id,
        sroNameOrCode: String(row.sroNameOrCode ?? ''),
        deedNumber: String(row.deedNumber ?? ''),
        registrationDate: new Date(String(row.registrationDate)),
        propertyType: row.propertyType as RealEstateType,
        bhk: Number(row.bhk || 0),
        carpetAreaSqFt: Number(row.carpetAreaSqFt),
        transactedPriceLakhs: Number(row.transactedPriceLakhs),
        totalPriceRupees: Number(row.totalPriceRupees),
        pricePerSqFtCarpet: Number(row.pricePerSqFtCarpet),
        performedByUserId,
      });
      if (res.duplicateOfId) skipped++;
      else committed++;
    }
    return { committed, skippedDuplicates: skipped, idempotentReplay: false, sourceDocumentId: doc.id };
  }

  if (report.importType === 'JANTRI_SCHEDULE') {
    const res = await ingestGujaratJantriSchedule(
      db,
      report.normalizedRows.map((row) => ({
        localityId: params.localityIdMap?.[String(row.locality)] ?? String(row.locality),
        sourceId,
        jantriEdition: String(row.jantriEdition),
        effectiveDate: new Date(String(row.effectiveDate)),
        tpSchemeNo: row.tpSchemeNo ? String(row.tpSchemeNo) : null,
        residentialApartmentRateSqFt: Number(row.residentialApartmentRateSqFt),
        residentialLandRateSqMeter: row.residentialLandRateSqMeter ? Number(row.residentialLandRateSqMeter) : null,
        commercialShopRateSqFt: row.commercialShopRateSqFt ? Number(row.commercialShopRateSqFt) : null,
        commercialOfficeRateSqFt: row.commercialOfficeRateSqFt ? Number(row.commercialOfficeRateSqFt) : null,
        industrialRateSqFt: row.industrialRateSqFt ? Number(row.industrialRateSqFt) : null,
        sourceReference: provenance.sourceUrlOrDocRef,
        documentTitle: `${provenance.sourceName} ${String(row.jantriEdition)}`,
        documentUrl: String(row.documentUrl),
        documentSha256: report.fileChecksumSha256,
      }))
    );
    return { committed: res.ingestedCount, skippedDuplicates: report.duplicateRowsCount, idempotentReplay: false, sourceDocumentId: doc.id };
  }

  if (report.importType === 'GUJRERA_DISCLOSURES') {
    const preview = await previewGujReraImportBatch({
      sourceCode: provenance.sourceCode,
      inputFormat: 'JSON',
      rawContent: report.normalizedRows as unknown as Parameters<typeof previewGujReraImportBatch>[0]['rawContent'],
      idempotencyKey: report.batchId,
      importedByUserId: performedByUserId,
    });
    return {
      committed: preview.idempotentReplay ? 0 : preview.batch.validRecords,
      skippedDuplicates: preview.batch.duplicateRecords,
      idempotentReplay: preview.idempotentReplay,
      sourceDocumentId: doc.id,
    };
  }

  // PROJECT_CATALOGUE — safe upsert, never overwrites already-approved projects
  let committed = 0;
  for (const row of report.normalizedRows) {
    const existing = await db.project.findUnique({ where: { slug: String(row.slug) }, select: { id: true, adminApprovalStatus: true } });
    if (existing?.adminApprovalStatus === 'APPROVED') continue;
    const locSlug = row.localitySlug ? String(row.localitySlug) : null;
    const loc = locSlug
      ? await db.locality.findUnique({ where: { slug: locSlug }, select: { id: true } })
      : null;
    if (!existing && !loc) continue;
    await db.project.upsert({
      where: { slug: String(row.slug) },
      update: {
        name: String(row.name),
        developer: row.developer ? String(row.developer) : undefined,
        reraNumber: row.reraNumber ? String(row.reraNumber) : undefined,
        adminApprovalStatus: 'PENDING_REVIEW',
      },
      create: {
        slug: String(row.slug),
        name: String(row.name),
        localityId: loc!.id,
        developer: row.developer ? String(row.developer) : null,
        reraNumber: row.reraNumber ? String(row.reraNumber) : null,
        adminApprovalStatus: 'PENDING_REVIEW',
      },
    });
    committed++;
  }
  return { committed, skippedDuplicates: report.duplicateRowsCount, idempotentReplay: false, sourceDocumentId: doc.id };
}

export const GUJARAT_IMPORT_TEMPLATES: Record<UnifiedImportType, { headers: string[]; sampleRow: string[]; notes: string }> = {
  REGISTERED_DEEDS: {
    headers: ['locality', 'sroCode', 'deedNumber', 'registrationDate', 'propertyType', 'bhk', 'carpetArea', 'areaUnit', 'totalPriceRupees'],
    sampleRow: ['south-bopal', 'AHM-09', '1234/2026', '2026-08-15', 'APARTMENT', '3', '125.5', 'SQ_M', '9500000'],
    notes: 'Area accepts SQ_FT, SQ_M, or SQ_YD and normalizes to SQ_FT. Produces deed identity GJ:SRO:year:deed. Always enters PENDING_VERIFICATION.',
  },
  JANTRI_SCHEDULE: {
    headers: ['locality', 'jantriEdition', 'effectiveDate', 'tpSchemeNo', 'residentialApartmentRateSqFt', 'residentialLandRateSqMeter', 'commercialShopRateSqFt', 'commercialOfficeRateSqFt', 'industrialRateSqFt', 'documentUrl'],
    sampleRow: ['gota', '2024_25', '2024-04-01', 'TP-32', '2600', '28000', '4500', '', '', 'https://revenuedepartment.gujarat.gov.in/'],
    notes: 'Marked isStatutoryFloorOnly=true automatically. NEVER treated as market value.',
  },
  GUJRERA_DISCLOSURES: {
    headers: ['reraNumber', 'projectName', 'promoterName', 'district', 'taluka', 'localityName'],
    sampleRow: ['PR/GJ/AHMEDABAD/AHMEDABAD CITY/AUDA/RAA00001/010126', 'Sample Registered Project', 'Sample Developers LLP', 'Ahmedabad', 'Daskroi', 'Shela'],
    notes: 'Reuses Stage E.1 GujRERA pipeline. Rights check enforced fail-closed; UNKNOWN/RESTRICTED blocked.',
  },
  SRO_OFFICES: {
    headers: ['sroCode', 'officeName', 'district', 'taluka'],
    sampleRow: ['AHM-09', 'Ahmedabad-9 (Bopal)', 'Ahmedabad', 'Daskroi'],
    notes: 'Standardizes Sub-Registrar Office registry for deed identity normalization.',
  },
  LOCALITY_ALIASES_CORRIDORS: {
    headers: ['localitySlug', 'alias', 'corridorSlug', 'corridorName'],
    sampleRow: ['prahlad-nagar', 'prahladnagar', 'sg-highway', 'SG Highway'],
    notes: 'Maps alternate spellings and arterial corridors without creating duplicate Locality records.',
  },
  PROJECT_CATALOGUE: {
    headers: ['slug', 'name', 'developer', 'reraNumber', 'localitySlug'],
    sampleRow: ['sample-residence-shela', 'Sample Residence', 'Sample Group', 'PR/GJ/AHMEDABAD/SANAND/AUDA/RAA00002/010126', 'shela'],
    notes: 'Creates/updates unapproved project catalogue records. Never overwrites APPROVED projects silently.',
  },
};

export interface LawfulAcquisitionRegisterEntry {
  id: string;
  dataset: string;
  authority: string;
  officialPortal: string;
  currentStatus: 'ADMIN_IMPORT_READY' | 'MANUAL_REFERENCE_ONLY' | 'AWAITING_FORMAL_REQUEST' | 'AWAITING_COMMERCIAL_LICENCE';
  accessConstraint: string;
  lawfulAcquisitionRoute: string;
  automatedScrapingPermitted: false;
  estimatedCost: string;
}

export const GUJARAT_LAWFUL_ACQUISITION_REGISTER: readonly LawfulAcquisitionRegisterEntry[] = [
  {
    id: 'gj-igr-index2-garvi',
    dataset: 'Registered Sale Deeds (Index-II / GARVI)',
    authority: 'Inspector General of Registration (IGR), Gujarat',
    officialPortal: 'https://garvi.gujarat.gov.in/',
    currentStatus: 'AWAITING_FORMAL_REQUEST',
    accessConstraint: 'Public Index-II lookup is OTP/CAPTCHA-gated with no open bulk API.',
    lawfulAcquisitionRoute: 'Submit formal institutional data-access application / RTI or execute a licensed aggregator agreement; ingest authorised CSV/Excel extracts through REGISTERED_DEEDS.',
    automatedScrapingPermitted: false,
    estimatedCost: 'Official application fee or vendor quote (owner approval required)',
  },
  {
    id: 'gj-revenue-jantri',
    dataset: 'Official Jantri / Annual Statement of Rates (ASR)',
    authority: 'Revenue Department, Government of Gujarat',
    officialPortal: 'https://revenuedepartment.gujarat.gov.in/',
    currentStatus: 'ADMIN_IMPORT_READY',
    accessConstraint: 'Published as official gazette PDFs / circle schedules; statutory floor only.',
    lawfulAcquisitionRoute: 'Download official gazette/ASR schedules for Ahmedabad, Gandhinagar, Sanand & Changodar and import via JANTRI_SCHEDULE with source PDF SHA-256.',
    automatedScrapingPermitted: false,
    estimatedCost: '₹0 (official public gazette download)',
  },
  {
    id: 'gj-gujrera-disclosures',
    dataset: 'GujRERA Project & Promoter Disclosures (Form 1/2/3/5, QPRs)',
    authority: 'Gujarat Real Estate Regulatory Authority (GujRERA)',
    officialPortal: 'https://gujrera.gujarat.gov.in/',
    currentStatus: 'MANUAL_REFERENCE_ONLY',
    accessConstraint: 'Angular client-only SPA shell with no documented public bulk open-data API.',
    lawfulAcquisitionRoute: 'Manual/admin-supplied official downloads imported via GUJRERA_DISCLOSURES (Stage E.1) or formal bulk-data authorisation request to GujRERA.',
    automatedScrapingPermitted: false,
    estimatedCost: '₹0 for manual public reference; quote if licensed feed pursued',
  },
  {
    id: 'gj-sro-jurisdictions',
    dataset: 'Sub-Registrar Office (SRO) Jurisdictions & Circle Codes',
    authority: 'IGR Gujarat / Revenue Department',
    officialPortal: 'https://garvi.gujarat.gov.in/',
    currentStatus: 'ADMIN_IMPORT_READY',
    accessConstraint: '17 baseline SRO codes pre-mapped in canonical-foundation.ts; full statewide villages/wards require official jurisdiction matrix.',
    lawfulAcquisitionRoute: 'Sync canonical 17 SROs via syncAuthoritativeGujaratSros() and expand via SRO_OFFICES CSV imports verified against official notifications.',
    automatedScrapingPermitted: false,
    estimatedCost: '₹0',
  },
  {
    id: 'gj-licensed-supplementary',
    dataset: 'Supplementary Market / Rental / Transaction Datasets',
    authority: 'Authorised Commercial Data Providers',
    officialPortal: 'Not provisioned (requires executed contract)',
    currentStatus: 'AWAITING_COMMERCIAL_LICENCE',
    accessConstraint: 'No third-party licence executed yet; ML/analytics sub-licensing must be explicitly granted in writing.',
    lawfulAcquisitionRoute: 'Obtain written quotation and legal licence review specifying analytics/ML reuse rights before owner approval.',
    automatedScrapingPermitted: false,
    estimatedCost: 'Pending vendor quote (owner approval required)',
  },
];
