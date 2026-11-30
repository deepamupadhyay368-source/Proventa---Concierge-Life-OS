import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireAnyRole } from '@/lib/auth/session';
import { buildRateLimitHeaders, checkRateLimitAsync } from '@/lib/real-estate-intelligence/rate-limit';
import { computeCanonicalPropertyHash, computeDataQualityScore } from '@/lib/avm/data-pipeline';
import type { AvmAssetCategory, AvmLicensingStatus, AvmPriceType, AvmVerificationStatus } from '@/lib/avm/types';

const ingestSchema = z.object({
  deedRegistrationNo: z.string().trim().optional().nullable(),
  reraId: z.string().trim().optional().nullable(),
  projectName: z.string().trim().optional().nullable(),
  developerName: z.string().trim().optional().nullable(),
  assetCategory: z.enum([
    'RESIDENTIAL_APARTMENT', 'VILLA_INDEPENDENT_HOUSE', 'COMMERCIAL_OFFICE', 'RETAIL',
    'INDUSTRIAL_BUILDING', 'WAREHOUSE_LOGISTICS', 'INDUSTRIAL_PLOT', 'VACANT_URBAN_LAND',
    'AGRICULTURAL_LAND', 'DEVELOPMENT_LAND', 'SPECIALISED_ASSET',
  ]),
  priceType: z.enum([
    'REGISTERED_TRANSACTION', 'ASKING_LISTING', 'GOVT_GUIDANCE_JANTRI', 'CONTRACTUAL_RENT', 'ASKING_RENT',
  ]),
  city: z.string().trim().default('Ahmedabad'),
  localitySlug: z.string().trim().min(2),
  originalAreaValue: z.number().positive(),
  originalAreaUnit: z.string().trim().default('SQ_FT'),
  areaDefinition: z.string().trim().default('CARPET'),
  carpetAreaSqFt: z.number().positive().optional().nullable(),
  bhk: z.number().positive().optional().nullable(),
  floorNo: z.number().int().optional().nullable(),
  totalFloors: z.number().int().optional().nullable(),
  propertyAgeYears: z.number().nonnegative().optional().nullable(),
  parkingCount: z.number().int().nonnegative().optional().nullable(),
  totalAmountRupees: z.number().positive(),
  jantriReferenceRupees: z.number().positive().optional().nullable(),
  sourceId: z.string().trim().min(2),
  effectiveDate: z.string(),
  dataClassification: z.string().trim().min(2),
  verificationStatus: z.enum(['VERIFIED', 'PENDING', 'UNVERIFIED', 'REJECTED']).default('UNVERIFIED'),
  licensingStatus: z.enum(['AUTHORISED_FOR_ML', 'DISPLAY_ONLY', 'RESTRICTED']).default('RESTRICTED'),
  mlTrainingConsent: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  let actor;
  try {
    actor = await requireAnyRole(['SUPER_ADMIN', 'FOUNDER', 'ADMIN']);
  } catch (err) {
    const status = err instanceof Error && err.name === 'AuthenticationError' ? 401 : 403;
    return NextResponse.json({ error: 'Admin authorization required.' }, { status });
  }

  const rl = await checkRateLimitAsync(`admin-avm-ingest:${actor.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429, headers: buildRateLimitHeaders(rl) });
  }

  const body = await req.json().catch(() => null);
  const parsed = ingestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid AVM record payload.', details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const d = parsed.data;
  const areaSqFt = d.carpetAreaSqFt ?? d.originalAreaValue;
  const totalPaise = BigInt(Math.round(d.totalAmountRupees * 100));
  const unitRatePaise = BigInt(Math.round((d.totalAmountRupees / areaSqFt) * 100));
  const jantriPaise = d.jantriReferenceRupees ? BigInt(Math.round(d.jantriReferenceRupees * 100)) : null;

  const hash = computeCanonicalPropertyHash({
    ...d,
    assetCategory: d.assetCategory as AvmAssetCategory,
    priceType: d.priceType as AvmPriceType,
    verificationStatus: d.verificationStatus as AvmVerificationStatus,
    licensingStatus: d.licensingStatus as AvmLicensingStatus,
  });

  const qualityScore = computeDataQualityScore({
    ...d,
    assetCategory: d.assetCategory as AvmAssetCategory,
    priceType: d.priceType as AvmPriceType,
    verificationStatus: d.verificationStatus as AvmVerificationStatus,
    licensingStatus: d.licensingStatus as AvmLicensingStatus,
  });

  const isSubJantriOutlier =
    d.priceType === 'REGISTERED_TRANSACTION' &&
    d.jantriReferenceRupees !== undefined &&
    d.jantriReferenceRupees !== null &&
    d.totalAmountRupees < d.jantriReferenceRupees * 0.4;

  const record = await db.avmTrainingRecord.upsert({
    where: { canonicalPropertyHash: hash },
    create: {
      canonicalPropertyHash: hash,
      deedRegistrationNo: d.deedRegistrationNo ?? null,
      reraId: d.reraId ?? null,
      projectName: d.projectName ?? null,
      developerName: d.developerName ?? null,
      assetCategory: d.assetCategory,
      priceType: d.priceType,
      city: d.city,
      localitySlug: d.localitySlug.toLowerCase(),
      carpetAreaSqFt: d.carpetAreaSqFt ?? null,
      originalAreaValue: d.originalAreaValue,
      originalAreaUnit: d.originalAreaUnit,
      areaDefinition: d.areaDefinition,
      bhk: d.bhk ?? null,
      floorNo: d.floorNo ?? null,
      totalFloors: d.totalFloors ?? null,
      propertyAgeYears: d.propertyAgeYears ?? null,
      parkingCount: d.parkingCount ?? null,
      totalAmountPaise: totalPaise,
      unitRatePaise,
      jantriReferencePaise: jantriPaise,
      sourceId: d.sourceId,
      effectiveDate: new Date(d.effectiveDate),
      dataClassification: d.dataClassification,
      verificationStatus: d.verificationStatus,
      licensingStatus: d.licensingStatus,
      mlTrainingConsent: d.mlTrainingConsent,
      dataQualityScore: qualityScore,
      isOutlier: isSubJantriOutlier,
      outlierReason: isSubJantriOutlier ? 'Below 40% of Jantri floor; quarantined for review.' : null,
    },
    update: {
      verificationStatus: d.verificationStatus,
      licensingStatus: d.licensingStatus,
      mlTrainingConsent: d.mlTrainingConsent,
      dataQualityScore: qualityScore,
    },
  });

  return NextResponse.json(
    {
      id: record.id,
      canonicalPropertyHash: record.canonicalPropertyHash,
      dataQualityScore: record.dataQualityScore,
      isOutlier: record.isOutlier,
    },
    { status: 201, headers: buildRateLimitHeaders(rl) }
  );
}
