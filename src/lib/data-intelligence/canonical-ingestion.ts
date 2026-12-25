import type { PrismaClient, RealEstateType } from '@prisma/client';
import {
  AVM_ELIGIBLE_TRANSACTION_WHERE,
  buildDeedIdentityKey,
  buildSourceDocumentRetrievalSignature,
  validateTransactionRevisionChain,
} from './canonical-foundation';

export interface IngestSourceDocumentInput {
  sourceId: string;
  title: string;
  fileUrl: string;
  fileName: string;
  checksumSha256?: string | null;
  mimeType?: string | null;
  fileSize?: string | null;
  localityId?: string | null;
  projectId?: string | null;
  retrievedAt?: Date;
  remarks?: string | null;
}

export async function ingestCanonicalSourceDocument(
  db: PrismaClient,
  input: IngestSourceDocumentInput
) {
  const retrievalSignature = buildSourceDocumentRetrievalSignature({
    sourceId: input.sourceId,
    fileUrl: input.fileUrl,
    checksumSha256: input.checksumSha256,
  });

  return db.sourceDocument.upsert({
    where: { retrievalSignature },
    update: {
      retrievedAt: input.retrievedAt ?? new Date(),
      title: input.title,
      mimeType: input.mimeType ?? undefined,
      fileSize: input.fileSize ?? undefined,
    },
    create: {
      sourceId: input.sourceId,
      title: input.title,
      fileUrl: input.fileUrl,
      fileName: input.fileName,
      checksumSha256: input.checksumSha256 ?? null,
      mimeType: input.mimeType ?? null,
      fileSize: input.fileSize ?? null,
      localityId: input.localityId ?? null,
      projectId: input.projectId ?? null,
      retrievedAt: input.retrievedAt ?? new Date(),
      retrievalSignature,
      remarks: input.remarks ?? null,
    },
  });
}

export interface IngestTransactionInput {
  localityId: string;
  sourceId: string;
  sourceDocumentId?: string | null;
  projectId?: string | null;
  sroNameOrCode?: string | null;
  deedNumber?: string | null;
  registrationDate: Date;
  propertyType?: RealEstateType;
  bhk: number;
  carpetAreaSqFt: number;
  builtUpAreaSqFt?: number | null;
  floor?: number | null;
  totalFloors?: number | null;
  transactedPriceLakhs: number;
  totalPriceRupees: number;
  pricePerSqFtCarpet: number;
  recordKind?: 'REGISTERED_DEED' | 'ASKING_LISTING' | 'RENTAL_OBSERVATION';
  isAmendment?: boolean;
  amendedFromId?: string | null;
  performedByUserId: string;
}

function isDeedIdentityUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const prismaErr = err as { code?: string; meta?: { target?: unknown } };
  if (prismaErr.code !== 'P2002') return false;
  const target = prismaErr.meta?.target;
  if (Array.isArray(target)) return target.includes('deedIdentityKey');
  if (typeof target === 'string') return target.includes('deedIdentityKey');
  return false;
}

async function createDuplicateWithAudit(
  db: PrismaClient,
  input: IngestTransactionInput,
  identity: ReturnType<typeof buildDeedIdentityKey>,
  canonicalId: string
) {
  return db.$transaction(async (tx) => {
    const dup = await tx.propertyTransaction.create({
      data: {
        deedId: identity.normalizedDeedNumber,
        sroCode: identity.sroCode,
        deedNumber: identity.normalizedDeedNumber,
        registrationYear: identity.registrationYear,
        deedIdentityKey: null,
        identityResolutionStatus: identity.resolutionStatus,
        recordKind: input.recordKind ?? 'REGISTERED_DEED',
        registrationDate: input.registrationDate,
        localityId: input.localityId,
        projectId: input.projectId ?? null,
        propertyType: input.propertyType ?? 'APARTMENT',
        bhk: input.bhk,
        carpetAreaSqFt: input.carpetAreaSqFt,
        builtUpAreaSqFt: input.builtUpAreaSqFt ?? null,
        floor: input.floor ?? null,
        totalFloors: input.totalFloors ?? null,
        transactedPriceLakhs: input.transactedPriceLakhs,
        totalPriceRupees: input.totalPriceRupees,
        pricePerSqFtCarpet: input.pricePerSqFtCarpet,
        derivedRateSqFt: input.pricePerSqFtCarpet,
        subRegistrarOffice: input.sroNameOrCode ?? null,
        sourceId: input.sourceId,
        sourceDocumentId: input.sourceDocumentId ?? null,
        duplicateOfId: canonicalId,
        verificationStatus: 'DUPLICATE',
      },
    });

    await tx.evidenceAuditLog.create({
      data: {
        entityType: 'TRANSACTION',
        entityId: dup.id,
        transactionId: dup.id,
        action: 'FLAG',
        changeSummary: `Marked duplicate of canonical transaction ${canonicalId} (${identity.deedIdentityKey})`,
        performedByUserId: input.performedByUserId,
      },
    });

    return dup;
  });
}

export async function ingestCanonicalTransaction(
  db: PrismaClient,
  input: IngestTransactionInput
) {
  const regYear = input.registrationDate.getUTCFullYear();
  const identity = buildDeedIdentityKey({
    sroNameOrCode: input.sroNameOrCode,
    deedNumber: input.deedNumber,
    registrationYear: regYear,
  });

  // Amendment / revision chain handling with cycle guard
  if (input.isAmendment && input.amendedFromId) {
    const prior = await db.propertyTransaction.findUnique({
      where: { id: input.amendedFromId },
      select: { id: true, recordVersion: true, deedIdentityKey: true },
    });
    if (!prior) {
      throw new Error(`AMENDED_SOURCE_NOT_FOUND: ${input.amendedFromId}`);
    }

    const cycleCheck = await validateTransactionRevisionChain(
      'pending-new-tx',
      input.amendedFromId,
      async (id) => {
        const row = await db.propertyTransaction.findUnique({
          where: { id },
          select: { amendedFromId: true },
        });
        return row?.amendedFromId ?? null;
      }
    );

    if (!cycleCheck.valid) {
      throw new Error(`REVISION_CHAIN_INVALID: ${cycleCheck.reason}`);
    }

    return db.$transaction(async (tx) => {
      // Clear unique deedIdentityKey on superseded row if the new revision carries the canonical key,
      // or attach revision suffix if needed; keep isLatestVersion = false on prior.
      const created = await tx.propertyTransaction.create({
        data: {
          deedId: identity.normalizedDeedNumber,
          sroCode: identity.sroCode,
          deedNumber: identity.normalizedDeedNumber,
          registrationYear: identity.registrationYear,
          deedIdentityKey:
            identity.deedIdentityKey && prior.deedIdentityKey !== identity.deedIdentityKey
              ? identity.deedIdentityKey
              : identity.deedIdentityKey
                ? `${identity.deedIdentityKey}:REV-${prior.recordVersion + 1}`
                : null,
          identityResolutionStatus: identity.resolutionStatus,
          recordKind: input.recordKind ?? 'REGISTERED_DEED',
          registrationDate: input.registrationDate,
          localityId: input.localityId,
          projectId: input.projectId ?? null,
          propertyType: input.propertyType ?? 'APARTMENT',
          bhk: input.bhk,
          carpetAreaSqFt: input.carpetAreaSqFt,
          builtUpAreaSqFt: input.builtUpAreaSqFt ?? null,
          floor: input.floor ?? null,
          totalFloors: input.totalFloors ?? null,
          transactedPriceLakhs: input.transactedPriceLakhs,
          totalPriceRupees: input.totalPriceRupees,
          pricePerSqFtCarpet: input.pricePerSqFtCarpet,
          derivedRateSqFt: input.pricePerSqFtCarpet,
          subRegistrarOffice: input.sroNameOrCode ?? null,
          sourceId: input.sourceId,
          sourceDocumentId: input.sourceDocumentId ?? null,
          amendedFromId: prior.id,
          recordVersion: prior.recordVersion + 1,
          isLatestVersion: true,
          verificationStatus:
            identity.resolutionStatus === 'RESOLVED' ? 'PENDING_VERIFICATION' : 'PENDING_VERIFICATION',
        },
      });

      await tx.propertyTransaction.update({
        where: { id: prior.id },
        data: {
          isLatestVersion: false,
          supersededById: created.id,
        },
      });

      await tx.evidenceAuditLog.create({
        data: {
          entityType: 'TRANSACTION',
          entityId: created.id,
          transactionId: created.id,
          action: 'CORRECT',
          changeSummary: `Created revision v${created.recordVersion} superseding ${prior.id}`,
          performedByUserId: input.performedByUserId,
        },
      });

      return created;
    });
  }

  // Duplicate deed check when deedIdentityKey resolves
  if (identity.deedIdentityKey) {
    const existing = await db.propertyTransaction.findUnique({
      where: { deedIdentityKey: identity.deedIdentityKey },
      select: { id: true },
    });

    if (existing) {
      return createDuplicateWithAudit(db, input, identity, existing.id);
    }
  }

  // Fresh canonical or NEEDS_HUMAN_REVIEW transaction (atomic with EvidenceAuditLog + P2002 race recovery)
  try {
    return await db.$transaction(async (tx) => {
      const created = await tx.propertyTransaction.create({
        data: {
          deedId: identity.normalizedDeedNumber,
          sroCode: identity.sroCode,
          deedNumber: identity.normalizedDeedNumber,
          registrationYear: identity.registrationYear,
          deedIdentityKey: identity.deedIdentityKey,
          identityResolutionStatus: identity.resolutionStatus,
          recordKind: input.recordKind ?? 'REGISTERED_DEED',
          registrationDate: input.registrationDate,
          localityId: input.localityId,
          projectId: input.projectId ?? null,
          propertyType: input.propertyType ?? 'APARTMENT',
          bhk: input.bhk,
          carpetAreaSqFt: input.carpetAreaSqFt,
          builtUpAreaSqFt: input.builtUpAreaSqFt ?? null,
          floor: input.floor ?? null,
          totalFloors: input.totalFloors ?? null,
          transactedPriceLakhs: input.transactedPriceLakhs,
          totalPriceRupees: input.totalPriceRupees,
          pricePerSqFtCarpet: input.pricePerSqFtCarpet,
          derivedRateSqFt: input.pricePerSqFtCarpet,
          subRegistrarOffice: input.sroNameOrCode ?? null,
          sourceId: input.sourceId,
          sourceDocumentId: input.sourceDocumentId ?? null,
          verificationStatus: 'PENDING_VERIFICATION',
          remarks: identity.reason ? `Identity resolution: ${identity.reason}` : null,
        },
      });

      await tx.evidenceAuditLog.create({
        data: {
          entityType: 'TRANSACTION',
          entityId: created.id,
          transactionId: created.id,
          action: identity.resolutionStatus === 'RESOLVED' ? 'CREATE' : 'FLAG',
          changeSummary:
            identity.resolutionStatus === 'RESOLVED'
              ? `Ingested transaction ${identity.deedIdentityKey}`
              : `Queued unresolved identity for human review (${identity.reason})`,
          performedByUserId: input.performedByUserId,
        },
      });

      return created;
    });
  } catch (err) {
    if (identity.deedIdentityKey && isDeedIdentityUniqueViolation(err)) {
      const winner = await db.propertyTransaction.findUnique({
        where: { deedIdentityKey: identity.deedIdentityKey },
        select: { id: true },
      });
      if (winner) {
        return createDuplicateWithAudit(db, input, identity, winner.id);
      }
    }
    throw err;
  }
}

export interface IngestJantriInput {
  localityId: string;
  sourceId: string;
  sourceDocumentId?: string | null;
  jantriEdition: string;
  effectiveDate: Date;
  tpSchemeNo?: string | null;
  finalPlotNo?: string | null;
  surveyNumber?: string | null;
  subDistrict?: string | null;
  villageName?: string | null;
  zone?: string | null;
  landUseCategory?: 'RESIDENTIAL' | 'COMMERCIAL' | 'INDUSTRIAL' | 'AGRICULTURAL' | 'MIXED';
  rateUnit?: string;
  residentialLandRateSqMeter?: number | null;
  residentialApartmentRateSqFt: number;
  commercialShopRateSqFt?: number | null;
  commercialOfficeRateSqFt?: number | null;
  industrialRateSqFt?: number | null;
  sourceReference?: string | null;
}

export async function ingestCanonicalJantriBenchmark(
  db: PrismaClient,
  input: IngestJantriInput
) {
  const landUse = input.landUseCategory ?? 'RESIDENTIAL';
  const priorExpiry = new Date(input.effectiveDate.getTime() - 24 * 60 * 60 * 1000);

  return db.$transaction(async (tx) => {
    // Close active prior editions for the same parcel/locality/land-use without overwriting history
    await tx.jantriBenchmark.updateMany({
      where: {
        localityId: input.localityId,
        tpSchemeNo: input.tpSchemeNo ?? null,
        surveyNumber: input.surveyNumber ?? null,
        landUseCategory: landUse,
        expiryDate: null,
        effectiveDate: { lt: input.effectiveDate },
      },
      data: { expiryDate: priorExpiry },
    });

    return tx.jantriBenchmark.create({
      data: {
        localityId: input.localityId,
        sourceId: input.sourceId,
        sourceDocumentId: input.sourceDocumentId ?? null,
        jantriEdition: input.jantriEdition,
        effectiveDate: input.effectiveDate,
        tpSchemeNo: input.tpSchemeNo ?? null,
        finalPlotNo: input.finalPlotNo ?? null,
        surveyNumber: input.surveyNumber ?? null,
        subDistrict: input.subDistrict ?? 'Ahmedabad',
        villageName: input.villageName ?? null,
        zone: input.zone ?? null,
        landUseCategory: landUse,
        isStatutoryFloorOnly: true,
        rateUnit: input.rateUnit ?? 'SQ_M',
        residentialLandRateSqMeter: input.residentialLandRateSqMeter ?? null,
        residentialApartmentRateSqFt: input.residentialApartmentRateSqFt,
        commercialShopRateSqFt: input.commercialShopRateSqFt ?? null,
        commercialOfficeRateSqFt: input.commercialOfficeRateSqFt ?? null,
        industrialRateSqFt: input.industrialRateSqFt ?? null,
        sourceReference: input.sourceReference ?? null,
      },
    });
  });
}

/**
 * Fetch AVM-eligible registered deed transactions for a canonical locality or corridor.
 * - Rejects CITY_MACRO entries (e.g. 'gandhinagar') from direct neighborhood comp pools.
 * - Resolves CORRIDOR slugs (e.g. 'sg-highway') via LocalityCorridorMembership.
 */
export async function fetchAvmEligibleTransactions(
  db: PrismaClient,
  params: { slug: string; minRegistrationDate?: Date; take?: number }
) {
  const normSlug = params.slug.trim().toLowerCase();

  const corridor = await db.corridor.findUnique({
    where: { slug: normSlug },
    include: { memberships: { select: { localityId: true } } },
  });

  let localityIds: string[] = [];
  if (corridor) {
    localityIds = corridor.memberships.map((m) => m.localityId);
  } else {
    const loc = await db.locality.findUnique({
      where: { slug: normSlug },
      select: { id: true, entityKind: true },
    });
    if (!loc || loc.entityKind === 'CITY_MACRO') {
      return [];
    }
    localityIds = [loc.id];
  }

  if (localityIds.length === 0) return [];

  return db.propertyTransaction.findMany({
    where: {
      ...AVM_ELIGIBLE_TRANSACTION_WHERE,
      localityId: { in: localityIds },
      ...(params.minRegistrationDate ? { registrationDate: { gte: params.minRegistrationDate } } : {}),
    },
    orderBy: { registrationDate: 'desc' },
    take: params.take ?? 100,
  });
}
