/**
 * PROVENTA — Stage E.1: GujRERA Ingestion, Versioning & Governance Service
 *
 * Reuses existing canonical entities:
 *   Developer, Project, Locality, DataSource, SourceDocument,
 *   ProjectHistoricalSnapshot, ProjectRegulatoryEvent, EvidenceAuditLog.
 *
 * Guarantees:
 *  - Stable identity via normalizedReraKey
 *  - Promoter identity resolution via normalizedNameKey + GujReraDeveloperSnapshot
 *  - Idempotent batch imports (idempotencyKey + payloadSha256)
 *  - Fail-closed DataRightsClassification enforcement
 *  - Unknown/ambiguous geographies routed to AMBIGUOUS_GEO / UNMAPPED_STATEWIDE review queue
 *  - Historical preservation: NEVER silently overwrites prior disclosures or snapshots
 *  - Never sets VERIFIED status solely from file import (always PENDING_VERIFICATION until human review)
 */

import { db } from '@/lib/db';
import {
  GUJRERA_INITIAL_SOURCE_REGISTRY,
  evaluateImportPermission,
  type DataRightsClassification,
} from './gujrera-rights';
import { resolveGujReraGeography } from './gujrera-geography';
import {
  buildDeveloperSlug,
  buildProjectSlug,
  computeImportItemDedupeKey,
  computePayloadSha256,
  normalizePromoterName,
  normalizeReraRegistrationNo,
} from './gujrera-identity';
import {
  buildFieldProvenance,
  gujReraImportRecordSchema,
  parseCsvRows,
  parseSafeIsoDate,
  type GujReraImportRecord,
} from './gujrera-csv-parser';

async function ensureLegacyDataSource(sourceCode: string, officialName: string, sourceUrl: string) {
  return db.dataSource.upsert({
    where: { code: sourceCode },
    update: {},
    create: {
      name: officialName,
      code: sourceCode,
      sourceType: 'RERA_FILING',
      provenanceUrl: sourceUrl,
      isApproved: true,
      reliabilityScore: 1.0,
      accessMethod: 'ADMIN_IMPORT',
      usagePermissions: 'Stage E.1 GujRERA Source Registry linkage (manual/authorised import only).',
    },
  });
}

export async function ensureGujReraSourceRegistry() {
  const results = [];
  for (const src of GUJRERA_INITIAL_SOURCE_REGISTRY) {
    const row = await db.gujReraSourceRegistry.upsert({
      where: { sourceCode: src.sourceCode },
      update: {},
      create: {
        sourceCode: src.sourceCode,
        officialName: src.officialName,
        authority: src.authority,
        stateCode: src.stateCode,
        sourceUrl: src.sourceUrl,
        permittedAcquisitionMethod: src.permittedAcquisitionMethod,
        permittedReuseSummary: src.permittedReuseSummary,
        licensingRestrictions: src.licensingRestrictions,
        retrievalFrequencyPolicy: src.retrievalFrequencyPolicy,
        rightsClassification: src.rightsClassification,
        mlRightsStatus: src.mlRightsStatus,
        automationPermitted: src.automationPermitted,
        hasCaptchaOrAuthGate: src.hasCaptchaOrAuthGate,
        termsReviewNotes: src.termsReviewNotes,
        operationalStatus: src.operationalStatus,
      },
    });
    results.push(row);
  }
  return results;
}

export interface PreviewBatchInput {
  sourceCode: string;
  inputFormat: 'CSV' | 'JSON' | 'XLSX_CONVERTED_JSON' | 'DOCUMENT_METADATA' | 'AUTHORISED_API';
  rawContent: string | GujReraImportRecord[];
  idempotencyKey: string;
  districtScope?: string | null;
  importedByUserId: string;
}

export async function previewGujReraImportBatch(input: PreviewBatchInput) {
  await ensureGujReraSourceRegistry();

  const source = await db.gujReraSourceRegistry.findUnique({
    where: { sourceCode: input.sourceCode },
  });
  if (!source) {
    throw new Error(`Unknown GujRERA source code: ${input.sourceCode}`);
  }

  const mode = input.inputFormat === 'AUTHORISED_API' ? 'AUTOMATED' : 'ADMIN_IMPORT';
  const perm = evaluateImportPermission(source.rightsClassification as DataRightsClassification, mode);
  if (!perm.allowed) {
    const err = new Error(perm.reason) as Error & { statusCode?: number; code?: string };
    err.statusCode = 403;
    err.code = 'RIGHTS_POLICY_BLOCKED';
    throw err;
  }

  // Idempotent return if exact idempotencyKey already exists
  const existingBatch = await db.gujReraImportBatch.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: { items: { orderBy: { rowIndex: 'asc' } } },
  });
  if (existingBatch) {
    return { batch: existingBatch, idempotentReplay: true };
  }

  const serializedPayload =
    typeof input.rawContent === 'string' ? input.rawContent : JSON.stringify(input.rawContent);
  const payloadSha256 = computePayloadSha256(serializedPayload);

  let rawRows: Array<Record<string, unknown>> = [];
  if (typeof input.rawContent === 'string') {
    if (input.inputFormat === 'CSV') {
      rawRows = parseCsvRows(input.rawContent);
    } else {
      const parsed = JSON.parse(input.rawContent);
      rawRows = Array.isArray(parsed) ? parsed : [parsed];
    }
  } else {
    rawRows = input.rawContent as unknown as Array<Record<string, unknown>>;
  }

  if (rawRows.length === 0) {
    const err = new Error('No records found in import payload.') as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }

  // Batch lookup existing normalized RERA keys & promoter keys for duplicate detection
  const candidateReras = rawRows
    .map((r) => normalizeReraRegistrationNo(String(r.reraNumber ?? '')))
    .filter((v): v is string => Boolean(v));
  const candidatePromoters = rawRows
    .map((r) => normalizePromoterName(String(r.promoterName ?? '')))
    .filter((v): v is string => Boolean(v));

  const [existingProjects, existingDevs] = await Promise.all([
    candidateReras.length > 0
      ? db.project.findMany({
          where: {
            OR: [
              { normalizedReraKey: { in: candidateReras } },
              { reraNumber: { in: candidateReras } },
            ],
          },
          select: { id: true, reraNumber: true, normalizedReraKey: true, name: true },
        })
      : [],
    candidatePromoters.length > 0
      ? db.developer.findMany({
          where: { normalizedNameKey: { in: candidatePromoters } },
          select: { id: true, normalizedNameKey: true, name: true },
        })
      : [],
  ]);

  const projectByRera = new Map<string, string>();
  for (const p of existingProjects) {
    const k = p.normalizedReraKey || normalizeReraRegistrationNo(p.reraNumber);
    if (k) projectByRera.set(k, p.id);
  }
  const devByNorm = new Map<string, string>();
  for (const d of existingDevs) {
    if (d.normalizedNameKey) devByNorm.set(d.normalizedNameKey, d.id);
  }

  const seenInBatch = new Set<string>();
  let validRecords = 0;
  let duplicateRecords = 0;
  let ambiguousGeoRecords = 0;
  let failedRecords = 0;

  const preparedItems = rawRows.map((raw, idx) => {
    const parsed = gujReraImportRecordSchema.safeParse(raw);
    const normRera = normalizeReraRegistrationNo(
      typeof raw.reraNumber === 'string' ? raw.reraNumber : null
    );
    const dedupeKey = computeImportItemDedupeKey({
      sourceCode: input.sourceCode,
      normalizedRera: normRera,
      projectName: typeof raw.projectName === 'string' ? raw.projectName : null,
      district: typeof raw.district === 'string' ? raw.district : null,
      rowIndex: idx,
    });
    const provenance = buildFieldProvenance(raw, input.sourceCode);

    if (!parsed.success || !normRera) {
      failedRecords++;
      const errs = [
        ...(parsed.success ? [] : parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)),
        ...(!normRera ? ['reraNumber: Invalid or unrecognised GujRERA registration format'] : []),
      ];
      return {
        rowIndex: idx,
        externalDedupeKey: dedupeKey,
        rawReraNumber: typeof raw.reraNumber === 'string' ? raw.reraNumber : null,
        normalizedReraNumber: normRera,
        rawProjectName: typeof raw.projectName === 'string' ? raw.projectName : null,
        rawPromoterName: typeof raw.promoterName === 'string' ? raw.promoterName : null,
        rawDistrict: typeof raw.district === 'string' ? raw.district : null,
        rawTaluka: typeof raw.taluka === 'string' ? raw.taluka : null,
        rawCity: typeof raw.city === 'string' ? raw.city : null,
        rawLocality: typeof raw.locality === 'string' ? raw.locality : null,
        rawPinCode: typeof raw.pinCode === 'string' ? raw.pinCode : null,
        rawPayloadJson: raw as object,
        itemStatus: 'FAILED',
        validationErrorsJson: errs,
        fieldProvenanceJson: provenance as object,
        matchedProjectId: null,
        matchedDeveloperId: null,
      };
    }

    const d = parsed.data;
    const geo = resolveGujReraGeography({
      district: d.district,
      city: d.city,
      taluka: d.taluka,
      locality: d.locality,
      pinCode: d.pinCode,
    });

    const isIntraBatchDup = seenInBatch.has(dedupeKey);
    seenInBatch.add(dedupeKey);
    const matchedProjectId = projectByRera.get(normRera) ?? null;
    const normPromoter = normalizePromoterName(d.promoterName);
    const matchedDeveloperId = normPromoter ? (devByNorm.get(normPromoter) ?? null) : null;

    let itemStatus = 'PENDING_REVIEW';
    if (isIntraBatchDup || matchedProjectId) {
      itemStatus = 'DUPLICATE_DETECTED';
      duplicateRecords++;
    } else if (geo.reviewRequired) {
      itemStatus = 'AMBIGUOUS_GEO';
      ambiguousGeoRecords++;
    } else {
      validRecords++;
    }

    return {
      rowIndex: idx,
      externalDedupeKey: isIntraBatchDup ? `${dedupeKey}-dup-${idx}` : dedupeKey,
      rawReraNumber: d.reraNumber,
      normalizedReraNumber: normRera,
      rawProjectName: d.projectName,
      rawPromoterName: d.promoterName ?? null,
      rawDistrict: geo.district,
      rawTaluka: geo.taluka,
      rawCity: geo.city,
      rawLocality: geo.localityName ?? d.locality ?? null,
      rawPinCode: geo.pinCode,
      rawPayloadJson: { ...d, __geo: geo } as unknown as object,
      itemStatus,
      validationErrorsJson: geo.reviewRequired ? [geo.reason] : [],
      fieldProvenanceJson: provenance as object,
      matchedProjectId,
      matchedDeveloperId,
    };
  });

  const batchCode = `GJ-RERA-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${payloadSha256.slice(0, 8).toUpperCase()}`;

  const batch = await db.gujReraImportBatch.create({
    data: {
      batchCode,
      sourceCode: input.sourceCode,
      inputFormat: input.inputFormat,
      idempotencyKey: input.idempotencyKey,
      payloadSha256,
      stateCode: 'GJ',
      districtScope: input.districtScope ?? null,
      status: failedRecords === preparedItems.length ? 'FAILED' : 'PREVIEWED',
      totalRecords: preparedItems.length,
      validRecords,
      duplicateRecords,
      ambiguousGeoRecords,
      failedRecords,
      importedByUserId: input.importedByUserId,
      previewJson: {
        rightsClassification: source.rightsClassification,
        mlRightsStatus: source.mlRightsStatus,
        note: 'All imported records remain PENDING_VERIFICATION until explicit human approval. Never auto-marked VERIFIED.',
      },
      items: { create: preparedItems },
    },
    include: { items: { orderBy: { rowIndex: 'asc' } } },
  });

  await db.evidenceAuditLog.create({
    data: {
      entityType: 'PROJECT_CANDIDATE',
      entityId: batch.id,
      action: 'IMPORT',
      performedByUserId: input.importedByUserId,
      newStateJson: {
        event: 'GUJRERA_IMPORT_PREVIEWED',
        batchCode,
        sourceCode: input.sourceCode,
        totalRecords: preparedItems.length,
        validRecords,
        duplicateRecords,
        ambiguousGeoRecords,
        failedRecords,
        payloadSha256,
      },
    },
  });

  return { batch, idempotentReplay: false };
}

/**
 * Admin-approved transactional commit of a previewed batch into canonical tables.
 * Preserves historical snapshots on amendment, links SourceDocument with SHA-256,
 * and NEVER auto-marks newly imported records VERIFIED (stays PENDING_VERIFICATION / UNVERIFIED_DRAFT).
 */
export async function approveAndCommitGujReraBatch(params: {
  batchId: string;
  approvedByUserId: string;
  allowAmendExisting?: boolean;
}) {
  const batch = await db.gujReraImportBatch.findUnique({
    where: { id: params.batchId },
    include: {
      source: true,
      items: { orderBy: { rowIndex: 'asc' } },
    },
  });
  if (!batch) {
    throw new Error('Import batch not found.');
  }
  const perm = evaluateImportPermission(
    batch.source.rightsClassification as DataRightsClassification,
    'ADMIN_IMPORT'
  );
  if (!perm.allowed) {
    throw new Error(perm.reason);
  }

  const dataSource = await ensureLegacyDataSource(
    batch.sourceCode,
    batch.source.officialName,
    batch.source.sourceUrl
  );

  let committedNew = 0;
  let amendedExisting = 0;
  let skippedReview = 0;
  let failedCommit = 0;
  const failures: Array<{ itemId: string; error: string }> = [];

  for (const item of batch.items) {
    if (item.itemStatus === 'FAILED' || item.itemStatus === 'REJECTED') {
      skippedReview++;
      continue;
    }
    if (item.itemStatus === 'AMBIGUOUS_GEO') {
      // Never auto-commit ambiguous geographies into Ahmedabad!
      skippedReview++;
      continue;
    }
    if (item.itemStatus === 'APPROVED_IMPORTED' || item.itemStatus === 'AMENDED_EXISTING') {
      continue; // Idempotent
    }

    const payload = item.rawPayloadJson as Record<string, unknown>;
    const geo = (payload.__geo ?? {}) as {
      stateCode?: string;
      district?: string | null;
      city?: string | null;
      taluka?: string | null;
      localitySlug?: string | null;
      localityName?: string | null;
      status?: string;
    };

    if (!item.normalizedReraNumber || !item.rawProjectName) {
      failedCommit++;
      failures.push({ itemId: item.id, error: 'Missing normalizedReraNumber or projectName' });
      continue;
    }

    try {
      await db.$transaction(async (tx) => {
        // 1. Resolve or create Developer + historical snapshot on change
        let developerId = item.matchedDeveloperId;
        if (item.rawPromoterName) {
          const normProm = normalizePromoterName(item.rawPromoterName);
          const existingDev = developerId
            ? await tx.developer.findUnique({ where: { id: developerId } })
            : normProm
              ? await tx.developer.findFirst({ where: { normalizedNameKey: normProm } })
              : null;

          if (existingDev) {
            developerId = existingDev.id;
            const changed: string[] = [];
            if (typeof payload.promoterType === 'string' && payload.promoterType !== existingDev.promoterType) {
              changed.push('promoterType');
            }
            if (typeof payload.publicContactInfo === 'string' && payload.publicContactInfo !== existingDev.publicContactInfo) {
              changed.push('publicContactInfo');
            }
            if (changed.length > 0) {
              const updatedDev = await tx.developer.update({
                where: { id: existingDev.id },
                data: {
                  ...(changed.includes('promoterType') ? { promoterType: String(payload.promoterType) } : {}),
                  ...(changed.includes('publicContactInfo') ? { publicContactInfo: String(payload.publicContactInfo) } : {}),
                },
              });
              await tx.gujReraDeveloperSnapshot.create({
                data: {
                  developerId: existingDev.id,
                  sourceCode: batch.sourceCode,
                  batchId: batch.id,
                  changedFields: changed,
                  previousDataJson: {
                    promoterType: existingDev.promoterType,
                    publicContactInfo: existingDev.publicContactInfo,
                  },
                  newDataJson: {
                    promoterType: updatedDev.promoterType,
                    publicContactInfo: updatedDev.publicContactInfo,
                  },
                  reason: `Batch ${batch.batchCode} promoter update`,
                },
              });
            }
          } else {
            const devSlug = buildDeveloperSlug(item.rawPromoterName);
            const createdDev = await tx.developer.upsert({
              where: { slug: devSlug },
              update: {},
              create: {
                slug: devSlug,
                name: item.rawPromoterName,
                legalEntityName: item.rawPromoterName,
                normalizedNameKey: normProm,
                promoterType: typeof payload.promoterType === 'string' ? payload.promoterType : null,
                publicContactInfo: typeof payload.publicContactInfo === 'string' ? payload.publicContactInfo : null,
                stateCode: 'GJ',
                verificationStatus: 'PENDING_VERIFICATION',
              },
            });
            developerId = createdDev.id;
            await tx.gujReraDeveloperSnapshot.create({
              data: {
                developerId: createdDev.id,
                sourceCode: batch.sourceCode,
                batchId: batch.id,
                changedFields: ['INITIAL_DISCOVERY'],
                newDataJson: { name: createdDev.name, normalizedNameKey: normProm },
                reason: `Batch ${batch.batchCode} initial promoter record`,
              },
            });
          }
        }

        // 2. Resolve canonical Locality (must already exist; never silently default to Ahmedabad!)
        const locality = geo.localitySlug
          ? await tx.locality.findUnique({ where: { slug: geo.localitySlug } })
          : item.rawLocality
            ? await tx.locality.findFirst({
                where: { name: { equals: item.rawLocality, mode: 'insensitive' } },
              })
            : null;

        if (!locality) {
          throw new Error(
            `Canonical Locality "${geo.localitySlug ?? item.rawLocality ?? 'UNSPECIFIED'}" not provisioned; resolve geography before commit.`
          );
        }

        // 3. Existing Project check (exact normalizedReraKey)
        const existingProj = await tx.project.findFirst({
          where: {
            OR: [
              { normalizedReraKey: item.normalizedReraNumber },
              { reraNumber: item.normalizedReraNumber },
            ],
          },
        });

        let projectId: string;
        if (existingProj) {
          if (!params.allowAmendExisting) {
            await tx.gujReraImportItem.update({
              where: { id: item.id },
              data: { itemStatus: 'DUPLICATE_DETECTED', matchedProjectId: existingProj.id, matchedDeveloperId: developerId },
            });
            return;
          }
          const nextValid = parseSafeIsoDate(typeof payload.proposedCompletionDate === 'string' ? payload.proposedCompletionDate : null);
          const nextActual = parseSafeIsoDate(typeof payload.actualCompletionDate === 'string' ? payload.actualCompletionDate : null);
          const changedFields: string[] = [];
          if (typeof payload.possessionStatus === 'string' && payload.possessionStatus !== existingProj.possessionStatus) {
            changedFields.push('possessionStatus');
          }
          if (nextValid && (!existingProj.registrationValidityDate || nextValid.getTime() !== existingProj.registrationValidityDate.getTime())) {
            changedFields.push('registrationValidityDate');
          }
          if (nextActual && (!existingProj.actualCompletionDate || nextActual.getTime() !== existingProj.actualCompletionDate.getTime())) {
            changedFields.push('actualCompletionDate');
          }
          await tx.projectHistoricalSnapshot.create({
            data: {
              projectId: existingProj.id,
              sourceId: dataSource.id,
              changeType: changedFields.includes('registrationValidityDate') ? 'RERA_EXTENSION' : 'SPEC_UPDATE',
              changedFields: changedFields.length ? changedFields : ['DISCLOSURE_REFRESH'],
              previousDataJson: {
                possessionStatus: existingProj.possessionStatus,
                registrationValidityDate: existingProj.registrationValidityDate,
                actualCompletionDate: existingProj.actualCompletionDate,
              },
              newDataJson: {
                possessionStatus: payload.possessionStatus ?? existingProj.possessionStatus,
                registrationValidityDate: nextValid ?? existingProj.registrationValidityDate,
                actualCompletionDate: nextActual ?? existingProj.actualCompletionDate,
              },
              reason: `Batch ${batch.batchCode} amendment`,
            },
          });
          await tx.project.update({
            where: { id: existingProj.id },
            data: {
              normalizedReraKey: item.normalizedReraNumber,
              ...(nextValid ? { registrationValidityDate: nextValid } : {}),
              ...(nextActual ? { actualCompletionDate: nextActual } : {}),
              ...(typeof payload.possessionStatus === 'string' ? { possessionStatus: payload.possessionStatus } : {}),
              lastCheckedDate: new Date(),
            },
          });
          projectId = existingProj.id;
          amendedExisting++;
          await tx.gujReraImportItem.update({
            where: { id: item.id },
            data: {
              itemStatus: 'AMENDED_EXISTING',
              matchedProjectId: projectId,
              matchedDeveloperId: developerId,
              reviewedByUserId: params.approvedByUserId,
              reviewedAt: new Date(),
            },
          });
        } else {
          const slug = buildProjectSlug(item.rawProjectName!, item.normalizedReraNumber);
          const regDate = parseSafeIsoDate(typeof payload.registrationDate === 'string' ? payload.registrationDate : null);
          const propComp = parseSafeIsoDate(typeof payload.proposedCompletionDate === 'string' ? payload.proposedCompletionDate : null);
          const actComp = parseSafeIsoDate(typeof payload.actualCompletionDate === 'string' ? payload.actualCompletionDate : null);

          const created = await tx.project.create({
            data: {
              slug,
              name: item.rawProjectName!,
              registeredName: typeof payload.registeredName === 'string' ? payload.registeredName : item.rawProjectName,
              developer: item.rawPromoterName ?? null,
              developerId,
              localityId: locality.id,
              registeredAddress: typeof payload.registeredAddress === 'string' ? payload.registeredAddress : null,
              district: geo.district ?? locality.city,
              stateCode: geo.stateCode ?? 'GJ',
              taluka: geo.taluka ?? null,
              pincode: item.rawPinCode ?? null,
              surveyOrPlotRef: typeof payload.surveyOrPlotRef === 'string' ? payload.surveyOrPlotRef : null,
              projectPhase: typeof payload.projectPhase === 'string' ? payload.projectPhase : null,
              reraNumber: item.rawReraNumber ?? item.normalizedReraNumber,
              gujreraId: item.normalizedReraNumber,
              normalizedReraKey: item.normalizedReraNumber,
              reraApprovalDate: regDate,
              registrationValidityDate: propComp,
              actualCompletionDate: actComp,
              possessionStatus: typeof payload.possessionStatus === 'string' ? payload.possessionStatus : null,
              totalUnits: typeof payload.totalUnits === 'number' ? payload.totalUnits : null,
              totalTowers: typeof payload.totalTowers === 'number' ? payload.totalTowers : null,
              latitude: typeof payload.latitude === 'number' ? payload.latitude : null,
              longitude: typeof payload.longitude === 'number' ? payload.longitude : null,
              geoResolutionStatus: geo.status ?? 'RESOLVED',
              rightsClassification: batch.source.rightsClassification,
              // NEVER auto-verify or auto-publish from import!
              verificationBadge: 'PENDING_VERIFICATION',
              publicationStatus: 'UNVERIFIED_DRAFT',
              isPubliclyVisible: false,
              adminApprovalStatus: 'PENDING_APPROVAL',
              lastCheckedDate: new Date(),
            },
          });
          projectId = created.id;
          committedNew++;
          await tx.projectHistoricalSnapshot.create({
            data: {
              projectId,
              sourceId: dataSource.id,
              changeType: 'NEW_DISCOVERY',
              changedFields: ['INITIAL_IMPORT'],
              newDataJson: {
                reraNumber: created.reraNumber,
                name: created.name,
                district: created.district,
                rightsClassification: batch.source.rightsClassification,
              },
              reason: `Batch ${batch.batchCode} import (pending human verification)`,
            },
          });
          await tx.gujReraImportItem.update({
            where: { id: item.id },
            data: {
              itemStatus: 'APPROVED_IMPORTED',
              matchedProjectId: projectId,
              matchedDeveloperId: developerId,
              reviewedByUserId: params.approvedByUserId,
              reviewedAt: new Date(),
            },
          });
        }

        // 4. Optional SourceDocument metadata record (SHA-256 + rights)
        let sourceDocId: string | null = null;
        if (typeof payload.sourceDocumentUrl === 'string' || typeof payload.sourceDocumentSha256 === 'string') {
          const docChecksum =
            typeof payload.sourceDocumentSha256 === 'string'
              ? payload.sourceDocumentSha256.toLowerCase()
              : batch.payloadSha256;
          const retrievalSig = `${batch.sourceCode}|${projectId}|${docChecksum}|${item.rowIndex}`;
          const doc = await tx.sourceDocument.upsert({
            where: { retrievalSignature: retrievalSig },
            update: {},
            create: {
              title:
                typeof payload.sourceDocumentTitle === 'string'
                  ? payload.sourceDocumentTitle
                  : `GujRERA Disclosure — ${item.rawProjectName}`,
              documentType: 'RERA_APPROVAL_CERTIFICATE',
              fileUrl:
                typeof payload.sourceDocumentUrl === 'string'
                  ? payload.sourceDocumentUrl
                  : batch.source.sourceUrl,
              fileName: `gujrera-${String(item.normalizedReraNumber).replace(/[^A-Z0-9]+/g, '_')}.ref`,
              checksumSha256: docChecksum,
              retrievedAt: new Date(),
              retrievalSignature: retrievalSig,
              sourceId: dataSource.id,
              localityId: locality.id,
              projectId,
              rightsClassification: batch.source.rightsClassification,
              extractionStatus: 'EXTRACTED',
              verifiedStatus: 'PENDING_VERIFICATION',
              uploadedByUserId: params.approvedByUserId,
            },
          });
          sourceDocId = doc.id;
        }

        // 5. Versioned GujReraProjectDisclosure (with supersession chain!)
        const discType = typeof payload.disclosureType === 'string' ? payload.disclosureType : null;
        const progressPct = typeof payload.disclosedProgressPct === 'number' ? payload.disclosedProgressPct : null;
        if (discType || progressPct !== null) {
          const resolvedType = discType ?? 'QPR';
          const prevLatest = await tx.gujReraProjectDisclosure.findFirst({
            where: { projectId, disclosureType: resolvedType, isLatest: true },
            orderBy: { versionNumber: 'desc' },
          });
          if (prevLatest) {
            await tx.gujReraProjectDisclosure.update({
              where: { id: prevLatest.id },
              data: { isLatest: false },
            });
          }
          await tx.gujReraProjectDisclosure.create({
            data: {
              projectId,
              sourceDocumentId: sourceDocId,
              batchId: batch.id,
              disclosureType: resolvedType,
              reportingPeriod: typeof payload.reportingPeriod === 'string' ? payload.reportingPeriod : null,
              filingDate: parseSafeIsoDate(typeof payload.registrationDate === 'string' ? payload.registrationDate : null),
              disclosedProgressPct: progressPct,
              certifyingPartyName: typeof payload.certifyingPartyName === 'string' ? payload.certifyingPartyName : null,
              certifyingPartyRegNo: typeof payload.certifyingPartyRegNo === 'string' ? payload.certifyingPartyRegNo : null,
              proposedCompletionDate: parseSafeIsoDate(typeof payload.proposedCompletionDate === 'string' ? payload.proposedCompletionDate : null),
              actualCompletionDate: parseSafeIsoDate(typeof payload.actualCompletionDate === 'string' ? payload.actualCompletionDate : null),
              rightsClassification: batch.source.rightsClassification,
              verificationStatus: 'PENDING_VERIFICATION',
              versionNumber: (prevLatest?.versionNumber ?? 0) + 1,
              supersedesId: prevLatest?.id ?? null,
              isLatest: true,
            },
          });
        }
      });
    } catch (err) {
      failedCommit++;
      const msg = err instanceof Error ? err.message : String(err);
      failures.push({ itemId: item.id, error: msg });
      await db.gujReraImportItem.update({
        where: { id: item.id },
        data: { itemStatus: 'FAILED', validationErrorsJson: [msg] },
      });
    }
  }

  const finalStatus =
    failedCommit > 0 && committedNew + amendedExisting === 0
      ? 'FAILED'
      : failedCommit > 0
        ? 'PARTIAL_FAILURE'
        : 'COMPLETED';

  const updatedBatch = await db.gujReraImportBatch.update({
    where: { id: batch.id },
    data: {
      status: finalStatus,
      approvedByUserId: params.approvedByUserId,
      approvedAt: new Date(),
      failedRecords: failedCommit,
      failureReportJson: failures.length > 0 ? failures : undefined,
    },
  });

  await db.evidenceAuditLog.create({
    data: {
      entityType: 'PROJECT',
      entityId: batch.id,
      action: 'IMPORT',
      performedByUserId: params.approvedByUserId,
      newStateJson: {
        event: 'GUJRERA_BATCH_COMMITTED',
        status: finalStatus,
        committedNew,
        amendedExisting,
        skippedReview,
        failedCommit,
      },
    },
  });

  return { batch: updatedBatch, committedNew, amendedExisting, skippedReview, failedCommit, failures };
}
