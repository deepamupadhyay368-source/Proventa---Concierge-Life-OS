/**
 * PROVENTA — Stage 4D: Structured Property & Construction Research Dataset Schemas
 *
 * Strictly separates 4 evidence domains with compile-time & Zod runtime invariants:
 *  1. PropertyTransactionObservation (REGISTERED_TRANSACTION only)
 *  2. PropertyListingObservation (ASKING_LISTING — NEVER treated as registered transaction)
 *  3. ConstructionMaterialObservation (BOQ/published price NEVER proves installed quality)
 *  4. InfrastructureLocalityObservation (ANNOUNCED / UNDER_CONSTRUCTION / OPERATIONAL separated)
 */

import { z } from 'zod';
import crypto from 'node:crypto';

export const propertyTransactionSchema = z.object({
  evidenceClass: z.literal('REGISTERED_TRANSACTION'),
  transactionReference: z.string().min(3).max(160),
  registrationDateIso: z.string().min(8),
  city: z.string().min(2),
  locality: z.string().min(2),
  propertyClassification: z.enum([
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
  ]),
  recordedConsiderationInr: z.number().positive(),
  areaValue: z.number().positive(),
  areaUnit: z.enum(['SQ_FT', 'SQ_M', 'SQ_YD', 'ACRE', 'HECTARE', 'BIGHA']),
  areaDefinition: z.enum(['CARPET', 'BUILT_UP', 'SUPER_BUILT_UP', 'PLOT', 'LAND_RECORD']),
  sourceReference: z.string().min(3),
  verificationStatus: z.enum(['VERIFIED', 'PENDING_HUMAN_REVIEW', 'CONFLICTING']),
});

export type PropertyTransactionObservation = z.infer<typeof propertyTransactionSchema>;

export const propertyListingSchema = z.object({
  evidenceClass: z.literal('ASKING_LISTING'),
  treatedAsRegisteredTransaction: z.literal(false),
  askingPriceInr: z.number().positive(),
  advertisedAreaValue: z.number().positive(),
  areaUnit: z.enum(['SQ_FT', 'SQ_M', 'SQ_YD', 'ACRE', 'HECTARE', 'BIGHA']),
  city: z.string().min(2),
  locality: z.string().min(2),
  propertyType: z.string().min(2),
  listingDateIso: z.string().min(8),
  sourceReference: z.string().min(3),
  duplicateGroupHash: z.string().min(8),
  askingPriceClassification: z.enum(['SALE_ASKING', 'RENTAL_ASKING']),
});

export type PropertyListingObservation = z.infer<typeof propertyListingSchema>;

export const constructionMaterialObservationSchema = z.object({
  materialCategory: z.enum([
    'STRUCTURAL_SYSTEMS',
    'CEMENT_AND_CONCRETE',
    'REINFORCEMENT_STEEL',
    'MASONRY_AND_BLOCKS',
    'FLOORING_AND_FINISHES',
    'DOORS_AND_WINDOWS',
    'PLUMBING',
    'ELECTRICAL_INSTALLATIONS',
    'HVAC_AND_FIRE_SAFETY',
    'WATERPROOFING_AND_ENVELOPE',
  ]),
  brandOrManufacturer: z.string().min(1).max(160),
  productOrSpecification: z.string().min(2).max(240),
  gradeAndStandard: z.string().min(2).max(160),
  publishedPriceInr: z.number().positive().nullable(),
  unit: z.string().min(1).max(40),
  effectiveDateIso: z.string().min(8),
  sourceDocument: z.string().min(3),
  evidenceClassification: z.enum([
    'INDEPENDENTLY_TESTED',
    'TRANSACTION_VERIFIED',
    'DOCUMENT_SUPPORTED',
    'DEVELOPER_DECLARED',
    'VISUALLY_OBSERVED',
    'UNKNOWN',
  ]),
  provesInstalledConstructionQuality: z.boolean(),
}).refine(
  (d) =>
    !(
      d.provesInstalledConstructionQuality &&
      d.evidenceClassification !== 'INDEPENDENTLY_TESTED'
    ),
  {
    message:
      'INVARIANT_VIOLATION: Only INDEPENDENTLY_TESTED evidence may set provesInstalledConstructionQuality=true; published BOQ/price schedules never prove installed quality.',
  }
);

export type ConstructionMaterialObservation = z.infer<typeof constructionMaterialObservationSchema>;

export const infrastructureLocalitySchema = z.object({
  projectName: z.string().min(2).max(200),
  city: z.string().min(2),
  localityOrCorridor: z.string().min(2),
  projectType: z.enum(['METRO_RAIL', 'EXPRESSWAY_HIGHWAY', 'INDUSTRIAL_ESTATE', 'AIRPORT_LOGISTICS', 'FINANCIAL_DISTRICT', 'WATER_UTILITY']),
  status: z.enum(['ANNOUNCED', 'APPROVED', 'UNDER_CONSTRUCTION', 'OPERATIONAL']),
  publicationDateIso: z.string().min(8),
  sourceReference: z.string().min(3),
  verificationStatus: z.enum(['VERIFIED', 'PENDING_HUMAN_REVIEW', 'UNVERIFIED']),
});

export type InfrastructureLocalityObservation = z.infer<typeof infrastructureLocalitySchema>;

export function computeListingDuplicateGroupHash(params: {
  city: string;
  locality: string;
  propertyType: string;
  advertisedAreaValue: number;
  askingPriceInr: number;
}): string {
  // Bucket area to nearest 25 sq.ft & price to nearest 1% to catch cross-portal duplicate listings
  const areaBucket = Math.round(params.advertisedAreaValue / 25) * 25;
  const priceBucket = Math.round(params.askingPriceInr / 100000) * 100000;
  const key = [
    params.city.trim().toLowerCase(),
    params.locality.trim().toLowerCase(),
    params.propertyType.trim().toLowerCase(),
    areaBucket,
    priceBucket,
  ].join('|');
  return crypto.createHash('sha256').update(key).digest('hex').slice(0, 16);
}
