/**
 * PROVENTA — Stage B: Canonical DB-to-Valuation-Engine Comparable Mapper
 *
 * Maps Prisma PropertyTransaction and PropertyListing records into ComparablePropertyRecord
 * preserving ALL integrity metadata required by Stage A.1 safeguards:
 *   - deedId
 *   - identityResolutionStatus
 *   - duplicateOfId
 *   - amendedFromId
 *   - supersededById
 *   - isLatestVersion
 *   - localityEntityKind
 *   - verificationStatus & evidenceClassification
 *
 * Fail-closed rule: missing required metadata NEVER upgrades a record to verified status.
 */

import type { ComparablePropertyRecord } from './engines/sales-comparison-engine';
import type { AreaDefinition, AssetCategory } from './types';

export interface DbTransactionForComparable {
  id: string;
  deedId: string | null;
  deedIdentityKey?: string | null;
  identityResolutionStatus: string | null;
  recordKind: string | null;
  propertyType: string;
  registrationDate: Date | string;
  carpetAreaSqFt: number;
  transactedPriceLakhs: number;
  totalPriceRupees?: number | null;
  floor?: number | null;
  verificationStatus: string | null;
  duplicateOfId: string | null;
  amendedFromId?: string | null;
  supersededById?: string | null;
  isLatestVersion: boolean | null;
  source?: { name?: string | null } | null;
  locality: { name: string; entityKind?: string | null };
  project?: { name?: string | null; completionYear?: number | null } | null;
}

export interface DbListingForComparable {
  id: string;
  propertyType: string;
  listingDate: Date | string;
  carpetAreaSqFt: number;
  askingPriceLakhs: number;
  floor?: number | null;
  source?: { name?: string | null } | null;
  locality: { name: string; entityKind?: string | null };
  project?: { name?: string | null } | null;
}

function mapAssetCategory(rawType: string): AssetCategory {
  const up = rawType.trim().toUpperCase();
  if (up === 'VILLA' || up === 'INDEPENDENT_HOUSE' || up === 'BUNGALOW') {
    return 'VILLA_INDEPENDENT_HOUSE';
  }
  if (up === 'OFFICE' || up === 'COMMERCIAL_OFFICE' || up === 'COMMERCIAL_BUILDING') {
    return 'COMMERCIAL_OFFICE';
  }
  if (up === 'RETAIL' || up === 'SHOP' || up === 'COMMERCIAL_SHOP' || up === 'SHOWROOM') {
    return 'RETAIL';
  }
  if (up === 'WAREHOUSE' || up === 'WAREHOUSE_LOGISTICS' || up === 'LOGISTICS') {
    return 'WAREHOUSE_LOGISTICS';
  }
  if (up === 'INDUSTRIAL' || up === 'INDUSTRIAL_BUILDING' || up === 'FACTORY') {
    return 'INDUSTRIAL_BUILDING';
  }
  if (up === 'INDUSTRIAL_PLOT') {
    return 'INDUSTRIAL_PLOT';
  }
  if (up === 'AGRICULTURAL' || up === 'AGRICULTURAL_LAND') {
    return 'AGRICULTURAL_LAND';
  }
  if (up === 'DEVELOPMENT_LAND') {
    return 'DEVELOPMENT_LAND';
  }
  if (up === 'PLOT' || up === 'LAND' || up === 'VACANT_URBAN_LAND') {
    return 'VACANT_URBAN_LAND';
  }
  if (up === 'SPECIALISED_ASSET') {
    return 'SPECIALISED_ASSET';
  }
  return 'RESIDENTIAL_APARTMENT';
}

function toIsoDate(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? new Date(0).toISOString().split('T')[0] : d.toISOString().split('T')[0];
}

function mapLocalityKind(raw?: string | null): ComparablePropertyRecord['localityEntityKind'] {
  if (raw === 'LOCALITY' || raw === 'INDUSTRIAL_BELT' || raw === 'CITY_MACRO' || raw === 'CORRIDOR') {
    return raw;
  }
  return null;
}

function mapIdentityStatus(raw?: string | null): ComparablePropertyRecord['identityResolutionStatus'] {
  if (raw === 'RESOLVED' || raw === 'NEEDS_HUMAN_REVIEW' || raw === 'UNRESOLVED') {
    return raw;
  }
  // Fail-closed: missing identity status is never treated as RESOLVED
  return 'UNRESOLVED';
}

export function mapDbTransactionToComparable(
  tx: DbTransactionForComparable,
  options?: { asOfDate?: Date }
): ComparablePropertyRecord {
  const valueRupees =
    tx.totalPriceRupees && tx.totalPriceRupees > 0
      ? tx.totalPriceRupees
      : tx.transactedPriceLakhs * 100_000;

  const isAskingKind = tx.recordKind === 'ASKING_LISTING';
  const isVerifiedDeed =
    !isAskingKind &&
    tx.recordKind === 'REGISTERED_DEED' &&
    tx.verificationStatus === 'VERIFIED';

  const regDateObj = tx.registrationDate instanceof Date ? tx.registrationDate : new Date(tx.registrationDate);
  const referenceYear =
    options?.asOfDate && !Number.isNaN(options.asOfDate.getTime())
      ? options.asOfDate.getFullYear()
      : !Number.isNaN(regDateObj.getTime())
        ? regDateObj.getFullYear()
        : new Date().getFullYear();
  const buildingAgeYears =
    tx.project?.completionYear && tx.project.completionYear > 1900
      ? Math.max(0, referenceYear - tx.project.completionYear)
      : null;

  return {
    id: tx.id,
    deedId: tx.deedId,
    label: tx.project?.name ? `${tx.project.name} (${tx.deedId || tx.id})` : tx.deedId || `TX-${tx.id}`,
    assetCategory: mapAssetCategory(tx.propertyType),
    locality: tx.locality.name,
    localityEntityKind: mapLocalityKind(tx.locality.entityKind),
    transactionDate: toIsoDate(tx.registrationDate),
    transactionValueRupees: valueRupees,
    areaSqFt: tx.carpetAreaSqFt,
    areaDefinition: 'CARPET' as AreaDefinition,
    floor: tx.floor ?? null,
    buildingAgeYears,
    evidenceSource: tx.source?.name || 'UNATTRIBUTED_SOURCE',
    evidenceClassification: isAskingKind
      ? 'PUBLIC_MARKET_LISTING'
      : isVerifiedDeed
        ? 'VERIFIED_TRANSACTION'
        : 'USER_PROVIDED_DOCUMENT',
    verificationStatus: isAskingKind
      ? 'ASKING_LISTING'
      : isVerifiedDeed
        ? 'VERIFIED_REGISTERED'
        : 'USER_DOCUMENT',
    identityResolutionStatus: mapIdentityStatus(tx.identityResolutionStatus),
    duplicateOfId: tx.duplicateOfId,
    amendedFromId: tx.amendedFromId ?? null,
    supersededById: tx.supersededById ?? null,
    isLatestVersion: tx.isLatestVersion,
  };
}

export function isAskingComparable(
  c: Pick<ComparablePropertyRecord, 'verificationStatus' | 'evidenceClassification'>
): boolean {
  return (
    c.verificationStatus === 'ASKING_LISTING' ||
    c.evidenceClassification === 'PUBLIC_MARKET_LISTING'
  );
}

/**
 * Shared fail-closed eligibility predicate for verified comparable transactions.
 * Reused across API routes, Case Evaluation Engine, and integration tests so
 * eligibility logic never diverges between call sites.
 */
export function isEligibleVerifiedComparable(
  c: Pick<
    ComparablePropertyRecord,
    | 'deedId'
    | 'verificationStatus'
    | 'evidenceClassification'
    | 'localityEntityKind'
    | 'duplicateOfId'
    | 'supersededById'
    | 'isLatestVersion'
    | 'identityResolutionStatus'
  >
): boolean {
  if (isAskingComparable(c)) return false;
  if (c.localityEntityKind === 'CITY_MACRO') return false;
  if (c.duplicateOfId || c.supersededById) return false;
  if (c.isLatestVersion === false) return false;
  if (
    c.identityResolutionStatus === 'NEEDS_HUMAN_REVIEW' ||
    c.identityResolutionStatus === 'UNRESOLVED'
  ) {
    return false;
  }
  if (
    c.verificationStatus === 'VERIFIED_REGISTERED' &&
    (!c.deedId || !c.deedId.trim())
  ) {
    return false;
  }
  return true;
}

export function mapDbListingToComparable(listing: DbListingForComparable): ComparablePropertyRecord {
  return {
    id: listing.id,
    deedId: null,
    label: listing.project?.name ? `${listing.project.name} (Listing ${listing.id})` : `Listing-${listing.id}`,
    assetCategory: mapAssetCategory(listing.propertyType),
    locality: listing.locality.name,
    localityEntityKind: mapLocalityKind(listing.locality.entityKind),
    transactionDate: toIsoDate(listing.listingDate),
    transactionValueRupees: listing.askingPriceLakhs * 100_000,
    areaSqFt: listing.carpetAreaSqFt,
    areaDefinition: 'CARPET' as AreaDefinition,
    floor: listing.floor ?? null,
    evidenceSource: listing.source?.name || 'PUBLIC_PORTAL_LISTING',
    evidenceClassification: 'PUBLIC_MARKET_LISTING',
    verificationStatus: 'ASKING_LISTING',
    identityResolutionStatus: null,
    duplicateOfId: null,
    amendedFromId: null,
    supersededById: null,
    isLatestVersion: true,
  };
}
