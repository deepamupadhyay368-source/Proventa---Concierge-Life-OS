/**
 * PROVENTA — Stage 4E: Live Extraction Persistence, Human-Review Queue &
 * Immutable Audit Workflow (Zero New DB Migrations — Physically Verified Staging Tables).
 *
 * Uses tables verified to exist physically in `proventa-staging` (ep-raspy-cake-bitrl3yd):
 *  - `system_settings` (`SystemSetting`) — deterministic provenance ledger for:
 *      - `stage4e:source:<connectorId>` (connector health, timestamps, blockerReason, DLQ)
 *      - `stage4e:doc:<sha256>` (retrieved document URL, HTTP status, MIME, byteLength, SHA-256)
 *      - `stage4e:candidate:<externalReferenceId>` (HUMAN_REVIEW -> INGESTED / REJECTED / FLAGGED_FOR_CORRECTION + versionHistory)
 *      - `stage4e:job:<jobId>` (collection funnel & dead-letter telemetry)
 *  - `val_audit_events` (`ValuationAuditEvent`) — immutable append-only audit log for every run & human decision
 *  - Domain destination tables on explicit Admin `APPROVE_AND_INGEST`:
 *      - `val_cost_benchmarks` (`ValuationCostBenchmark`) for CPWD construction cost references
 *      - `real_estate_infrastructure_assets` (`InfrastructureAsset`) for GMRC metro infrastructure milestones
 *      - Verified macro indicators (RBI/NHB) & planning records (AUDA) stay isolated from `avm_training_records`.
 */

import crypto from 'node:crypto';
import { db } from '@/lib/db';
import type { Prisma } from '@prisma/client';
import {
  STAGE4E_CONNECTORS,
  type AnyStage4EObservation,
  type ConnectorDeadLetterItem,
  type ConnectorExecutionReport,
  type Stage4EConnectorId,
} from './connector-framework';
import { runCpwdLiveConnector } from './cpwd-connector';
import { runRbiNhbLiveConnector } from './rbi-nhb-connector';
import { runAudaLiveConnector } from './auda-connector';
import { runGmrcLiveConnector } from './gmrc-connector';
import { runGujReraLiveConnector } from './gujrera-connector';
import { runGarviStatutoryLiveConnector } from './garvi-connector';
import { runGujaratInfraLiveConnector } from './gujarat-infra-connector';
import { buildSourceDocumentRetrievalSignature } from '../canonical-foundation';

export const STAGE4E_SOURCE_CODES = Object.values(STAGE4E_CONNECTORS).map((c) => c.sourceCode);

export type HumanReviewAction = 'APPROVE_AND_INGEST' | 'REJECT' | 'FLAG_FOR_CORRECTION';

export interface Stage4ESourceRecord {
  connectorId: Stage4EConnectorId;
  sourceCode: string;
  displayName: string;
  datasetClass: string;
  healthStatus: string;
  permissionStatus: string;
  lastCheckedAtIso: string;
  lastSuccessfulCollectionIso: string | null;
  blockerReason: string | null;
  deadLettersCount: number;
}

export interface Stage4EDocumentRecord {
  id: string;
  connectorId: Stage4EConnectorId;
  connectorCode: string;
  title: string;
  fileUrl: string;
  mimeType: string;
  fileSize: string;
  byteLength: number;
  checksumSha256: string;
  httpStatus: number;
  verifiedStatus: 'PENDING_VERIFICATION' | 'VERIFIED' | 'FLAGGED';
  retrievedAtIso: string;
  createdAtIso: string;
}

export interface Stage4ECandidateRecord {
  id: string; // matches `stage4e:candidate:<id>` key suffix (externalReferenceId)
  connectorId: Stage4EConnectorId;
  sourceCode: string;
  datasetClass: string;
  title: string;
  localityOrRegion: string | null;
  districtOrState: string | null;
  sourceDocumentUrl: string;
  documentSha256: string;
  retrievedAtIso: string;
  dedupeKey: string;
  reviewStatus: 'HUMAN_REVIEW' | 'INGESTED' | 'REJECTED' | 'FLAGGED_FOR_CORRECTION';
  reviewerNotes: string | null;
  reviewedByUserId: string | null;
  reviewedAtIso: string | null;
  ingestedTargetTable: string | null;
  ingestedTargetId: string | null;
  observation: AnyStage4EObservation;
  versionHistory: Array<{
    version: number;
    documentSha256: string;
    recordedAtIso: string;
    observation: AnyStage4EObservation;
  }>;
  reviewHistory: Array<{
    action: HumanReviewAction;
    performedByUserId: string;
    performedByEmail: string | null;
    reason: string;
    timestampIso: string;
  }>;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface Stage4EJobRecord {
  id: string;
  connectorId: Stage4EConnectorId;
  sourceCode: string;
  status: ConnectorExecutionReport['status'];
  blockerReason: string | null;
  funnelCounts: {
    discovered: number;
    retrieved: number;
    parsed: number;
    validated: number;
    queuedHumanReview: number;
    rejectedDuringParse: number;
  };
  deadLetters: ConnectorDeadLetterItem[];
  startedAtIso: string;
  completedAtIso: string;
}

export async function runSingleConnectorLive(
  connectorId: Stage4EConnectorId
): Promise<ConnectorExecutionReport<AnyStage4EObservation>> {
  switch (connectorId) {
    case 'CPWD':
      return runCpwdLiveConnector();
    case 'RBI_NHB':
      return runRbiNhbLiveConnector();
    case 'AUDA':
      return runAudaLiveConnector();
    case 'GMRC':
      return runGmrcLiveConnector();
    case 'GUJRERA':
      return runGujReraLiveConnector();
    case 'GARVI_STATUTORY':
      return runGarviStatutoryLiveConnector();
    case 'GUJARAT_INFRA':
      return runGujaratInfraLiveConnector();
  }
}

export interface PersistedConnectorRunResult {
  connectorId: Stage4EConnectorId;
  sourceKey: string;
  collectionJobId: string;
  report: ConnectorExecutionReport<AnyStage4EObservation>;
  persistedDocumentsCount: number;
  queuedForHumanReviewCount: number;
  existingDuplicatesSkipped: number;
  conflictVersionsPreserved: number;
  persistedCandidateIds: string[];
}

export async function executeAndPersistConnectorRun(params: {
  connectorId: Stage4EConnectorId;
  triggeredByUserId: string;
  triggeredByEmail?: string | null;
  reportOverride?: ConnectorExecutionReport<AnyStage4EObservation>;
}): Promise<PersistedConnectorRunResult> {
  const def = STAGE4E_CONNECTORS[params.connectorId];
  const report = params.reportOverride ?? (await runSingleConnectorLive(params.connectorId));
  const nowIso = new Date().toISOString();

  const healthStatus =
    report.status === 'EXTRACTED'
      ? 'HEALTHY'
      : report.status === 'BLOCKED_BY_ACCESS_CONTROL'
        ? 'BLOCKED_ACCESS_CONTROL'
        : report.status === 'PARTIAL_WITH_ERRORS'
          ? 'DEGRADED'
          : 'ERROR';

  // 1. Persist connector status in system_settings
  const sourceKey = `stage4e:source:${params.connectorId}`;
  const priorSourceSetting = await db.systemSetting.findUnique({ where: { key: sourceKey } });
  const priorSource = priorSourceSetting
    ? (JSON.parse(priorSourceSetting.value) as Partial<Stage4ESourceRecord>)
    : null;

  const sourcePayload: Stage4ESourceRecord = {
    connectorId: params.connectorId,
    sourceCode: def.sourceCode,
    displayName: def.displayName,
    datasetClass: def.datasetClass,
    healthStatus,
    permissionStatus: report.status === 'BLOCKED_BY_ACCESS_CONTROL' ? 'BLOCKED_ACCESS_CONTROL' : 'PERMITTED',
    lastCheckedAtIso: nowIso,
    lastSuccessfulCollectionIso:
      report.validatedRecords.length > 0 ? nowIso : priorSource?.lastSuccessfulCollectionIso ?? null,
    blockerReason: report.blockerReason || (report.deadLetters[0]?.errorMessage ?? null),
    deadLettersCount: report.deadLetters.length,
  };

  await db.systemSetting.upsert({
    where: { key: sourceKey },
    create: {
      key: sourceKey,
      value: JSON.stringify(sourcePayload),
      type: 'json',
      updatedBy: params.triggeredByUserId,
    },
    update: {
      value: JSON.stringify(sourcePayload),
      updatedBy: params.triggeredByUserId,
    },
  });

  // Stage 2B Dual-Write: normalized DataSource
  const normalizedDataSource = await db.dataSource.upsert({
    where: { code: params.connectorId },
    create: {
      code: params.connectorId,
      name: def.displayName,
      sourceType: 'RERA_FILING',
      healthStatus,
      lastCheckedAt: new Date(nowIso),
      lastSuccessfulCollection: report.validatedRecords.length > 0 ? new Date(nowIso) : null,
      collectionErrors: sourcePayload.blockerReason,
    },
    update: {
      healthStatus,
      lastCheckedAt: new Date(nowIso),
      ...(report.validatedRecords.length > 0 ? { lastSuccessfulCollection: new Date(nowIso) } : {}),
      collectionErrors: sourcePayload.blockerReason,
    },
  });

  // 2. Persist retrieved SourceDocument provenance (deduplicated by SHA-256)
  let persistedDocumentsCount = 0;
  for (const doc of report.retrievedDocuments) {
    const docKey = `stage4e:doc:${doc.sha256}`;
    const existingDoc = await db.systemSetting.findUnique({ where: { key: docKey } });
    if (existingDoc) continue;

    const docRecord: Stage4EDocumentRecord = {
      id: doc.sha256,
      connectorId: params.connectorId,
      connectorCode: def.sourceCode,
      title: doc.title.slice(0, 240),
      fileUrl: doc.finalUrl,
      mimeType: doc.contentType,
      fileSize: `${doc.byteLength} bytes`,
      byteLength: doc.byteLength,
      checksumSha256: doc.sha256,
      httpStatus: doc.httpStatus,
      verifiedStatus: 'PENDING_VERIFICATION',
      retrievedAtIso: doc.retrievedAtIso,
      createdAtIso: nowIso,
    };

    await db.systemSetting.create({
      data: {
        key: docKey,
        value: JSON.stringify(docRecord),
        type: 'json',
        updatedBy: params.triggeredByUserId,
      },
    });

    // Stage 2B Dual-Write: normalized SourceDocument keyed by retrievalSignature
    const retrievalSignature = buildSourceDocumentRetrievalSignature({
      sourceId: normalizedDataSource.id,
      fileUrl: doc.finalUrl,
      checksumSha256: doc.sha256,
    });
    await db.sourceDocument.upsert({
      where: { retrievalSignature },
      update: { retrievedAt: new Date(doc.retrievedAtIso) },
      create: {
        sourceId: normalizedDataSource.id,
        title: docRecord.title,
        fileUrl: doc.finalUrl,
        fileName: `${doc.sha256.slice(0, 16)}.bin`,
        fileSize: docRecord.fileSize,
        mimeType: doc.contentType,
        checksumSha256: doc.sha256,
        retrievedAt: new Date(doc.retrievedAtIso),
        retrievalSignature,
        legacySettingKey: docKey,
      },
    });
    persistedDocumentsCount++;
  }

  // 3. Persist validated observations strictly into HUMAN_REVIEW queue (NEVER auto-ingested)
  let queuedForHumanReviewCount = 0;
  let existingDuplicatesSkipped = 0;
  let conflictVersionsPreserved = 0;
  const persistedCandidateIds: string[] = [];

  for (const rec of report.validatedRecords) {
    const candidateId = rec.externalReferenceId;
    const candKey = `stage4e:candidate:${candidateId}`;
    const existingRow = await db.systemSetting.findUnique({ where: { key: candKey } });

    if (existingRow) {
      const existing = JSON.parse(existingRow.value) as Stage4ECandidateRecord;
      // Preserve prior verified/flagged/rejected review state when semantic dedupeKey is unchanged
      // (avoids resetting reviewed rows solely due to dynamic HTML __VIEWSTATE or timestamp nonces).
      if (existing.documentSha256 === rec.payload.documentSha256 || existing.dedupeKey === rec.dedupeKey) {
        existingDuplicatesSkipped++;
        persistedCandidateIds.push(candidateId);
        continue;
      }

      // Same entity updated in newer document -> preserve version history & re-route to HUMAN_REVIEW
      const nextVersionNum = (existing.versionHistory?.length ?? 0) + 1;
      const updatedCand: Stage4ECandidateRecord = {
        ...existing,
        sourceDocumentUrl: rec.payload.sourceDocumentUrl,
        documentSha256: rec.payload.documentSha256,
        retrievedAtIso: report.completedAtIso,
        reviewStatus: 'HUMAN_REVIEW',
        reviewerNotes: `Upstream document changed (v${nextVersionNum}); prior versions preserved for human review.`,
        observation: rec.payload,
        versionHistory: [
          ...(existing.versionHistory || []),
          {
            version: nextVersionNum,
            documentSha256: rec.payload.documentSha256,
            recordedAtIso: nowIso,
            observation: rec.payload,
          },
        ],
        updatedAtIso: nowIso,
      };

      await db.systemSetting.update({
        where: { key: candKey },
        data: { value: JSON.stringify(updatedCand), updatedBy: params.triggeredByUserId },
      });
      conflictVersionsPreserved++;
      persistedCandidateIds.push(candidateId);
      continue;
    }

    const newCand: Stage4ECandidateRecord = {
      id: candidateId,
      connectorId: params.connectorId,
      sourceCode: def.sourceCode,
      datasetClass: def.datasetClass,
      title: rec.displayTitle.slice(0, 240),
      localityOrRegion: rec.localityOrRegion,
      districtOrState: rec.districtOrState,
      sourceDocumentUrl: rec.payload.sourceDocumentUrl,
      documentSha256: rec.payload.documentSha256,
      retrievedAtIso: report.completedAtIso,
      dedupeKey: rec.dedupeKey,
      reviewStatus: 'HUMAN_REVIEW',
      reviewerNotes: null,
      reviewedByUserId: null,
      reviewedAtIso: null,
      ingestedTargetTable: null,
      ingestedTargetId: null,
      observation: rec.payload,
      versionHistory: [
        {
          version: 1,
          documentSha256: rec.payload.documentSha256,
          recordedAtIso: nowIso,
          observation: rec.payload,
        },
      ],
      reviewHistory: [],
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    await db.systemSetting.create({
      data: {
        key: candKey,
        value: JSON.stringify(newCand),
        type: 'json',
        updatedBy: params.triggeredByUserId,
      },
    });

    // Stage 2B Dual-Write: normalized ProjectCandidate
    await db.projectCandidate.upsert({
      where: { legacySettingKey: candKey },
      update: {
        rawDataJson: newCand as unknown as Prisma.InputJsonValue,
      },
      create: {
        sourceId: normalizedDataSource.id,
        externalReferenceId: candidateId,
        rawProjectName: newCand.title,
        rawDataJson: newCand as unknown as Prisma.InputJsonValue,
        reviewStatus: 'PENDING_REVIEW',
        legacySettingKey: candKey,
      },
    });
    queuedForHumanReviewCount++;
    persistedCandidateIds.push(candidateId);
  }

  // 4. Record CollectionJob run summary
  const jobId = `job-${params.connectorId.toLowerCase()}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const jobRecord: Stage4EJobRecord = {
    id: jobId,
    connectorId: params.connectorId,
    sourceCode: def.sourceCode,
    status: report.status,
    blockerReason: report.blockerReason,
    funnelCounts: {
      discovered: report.discoveredUrls.length,
      retrieved: report.retrievedDocuments.length,
      parsed: report.parsedCount,
      validated: report.validatedRecords.length,
      queuedHumanReview: queuedForHumanReviewCount,
      rejectedDuringParse: report.rejectedRecords.length,
    },
    deadLetters: report.deadLetters,
    startedAtIso: report.startedAtIso,
    completedAtIso: report.completedAtIso,
  };

  await db.systemSetting.create({
    data: {
      key: `stage4e:job:${jobId}`,
      value: JSON.stringify(jobRecord),
      type: 'json',
      updatedBy: params.triggeredByUserId,
    },
  });

  // Stage 2B Dual-Write: normalized CollectionJob
  await db.collectionJob.upsert({
    where: { legacySettingKey: `stage4e:job:${jobId}` },
    update: {},
    create: {
      jobType: 'DOCUMENT_EXTRACTION',
      sourceCode: def.sourceCode,
      status: report.status,
      totalItemsDiscovered: report.discoveredUrls.length,
      totalItemsIngested: queuedForHumanReviewCount,
      totalErrors: report.rejectedRecords.length + report.deadLetters.length,
      logs: jobRecord as unknown as Prisma.InputJsonValue,
      startedAt: new Date(report.startedAtIso),
      completedAt: new Date(report.completedAtIso),
      legacySettingKey: `stage4e:job:${jobId}`,
    },
  });

  // 5. Immutable audit entry in val_audit_events
  await db.valuationAuditEvent.create({
    data: {
      caseId: null,
      actorUserId: params.triggeredByUserId,
      action: 'STAGE4E_EXTRACTION_RUN',
      metadataJson: {
        jobId,
        connectorId: params.connectorId,
        sourceCode: def.sourceCode,
        status: report.status,
        blockerReason: report.blockerReason,
        discoveredUrlsCount: report.discoveredUrls.length,
        retrievedDocumentsCount: report.retrievedDocuments.length,
        validatedCount: report.validatedRecords.length,
        queuedForHumanReviewCount,
        deadLettersCount: report.deadLetters.length,
        performedByEmail: params.triggeredByEmail ?? null,
      } as unknown as Prisma.InputJsonValue,
    },
  });

  return {
    connectorId: params.connectorId,
    sourceKey,
    collectionJobId: jobId,
    report,
    persistedDocumentsCount,
    queuedForHumanReviewCount,
    existingDuplicatesSkipped,
    conflictVersionsPreserved,
    persistedCandidateIds,
  };
}

export interface HumanReviewDecisionResult {
  candidateId: string;
  previousStatus: string;
  newStatus: string;
  auditLogId: string;
  reviewedAtIso: string;
  sourceDocumentUpdated: boolean;
  ingestedTargetTable: string | null;
  ingestedTargetId: string | null;
}

/**
 * Executes an explicit Admin/Analyst human-review decision (`APPROVE_AND_INGEST`, `REJECT`,
 * or `FLAG_FOR_CORRECTION`) with append-only version history, target domain ingestion
 * into existing physical tables (`val_cost_benchmarks` / `real_estate_infrastructure_assets`),
 * and an immutable `val_audit_events` audit entry.
 */
export async function applyHumanReviewDecision(params: {
  candidateId: string;
  action: HumanReviewAction;
  reason: string;
  reviewerUserId: string;
  reviewerEmail?: string | null;
}): Promise<HumanReviewDecisionResult> {
  if (!params.reviewerUserId || params.reviewerUserId.toLowerCase().includes('agent')) {
    throw new Error('HUMAN_REVIEW_VIOLATION: Autonomous agents cannot approve or modify review items.');
  }
  const trimmedReason = params.reason.trim();
  if (trimmedReason.length < 3) {
    throw new Error('A clear human review reason (at least 3 characters) is required for auditability.');
  }

  const candKey = `stage4e:candidate:${params.candidateId}`;
  const candSetting = await db.systemSetting.findUnique({ where: { key: candKey } });
  if (!candSetting) {
    throw new Error(`Review candidate not found: ${params.candidateId}`);
  }

  const candidate = JSON.parse(candSetting.value) as Stage4ECandidateRecord;
  const now = new Date();
  const nowIso = now.toISOString();
  const previousStatus = candidate.reviewStatus;

  const newStatus: Stage4ECandidateRecord['reviewStatus'] =
    params.action === 'APPROVE_AND_INGEST'
      ? 'INGESTED'
      : params.action === 'REJECT'
        ? 'REJECTED'
        : 'FLAGGED_FOR_CORRECTION';

  // Persist into real physical domain tables ONLY on explicit Human Approval (`APPROVE_AND_INGEST`)
  let ingestedTargetTable: string | null = candidate.ingestedTargetTable ?? null;
  let ingestedTargetId: string | null = candidate.ingestedTargetId ?? null;

  if (params.action === 'APPROVE_AND_INGEST' && !ingestedTargetId) {
    const obs = candidate.observation;
    if (obs.datasetClass === 'CONSTRUCTION_COST_REFERENCE') {
      const isAreaBasedPlinthRate =
        (obs.unit === 'SQ_M' || obs.unit === 'SQ_FT') &&
        (obs.category === 'STRUCTURAL_SYSTEMS' || obs.category === 'STRUCTURAL_AND_CIVIL_BUILDING');
      const isAdditiveModifier = /^\s*add\s+(?:extra|for)\b/i.test(obs.itemDescription);
      if (isAreaBasedPlinthRate && !isAdditiveModifier) {
        const SQ_FT_PER_SQ_M = 10.7639104167;
        const rateInrPerSqM = obs.unit === 'SQ_M' ? obs.rateInr : obs.rateInr * SQ_FT_PER_SQ_M;
        const rateInrPerSqFt = obs.unit === 'SQ_FT' ? obs.rateInr : obs.rateInr / SQ_FT_PER_SQ_M;
        const sourceAuthTag = `${obs.scheduleEdition.slice(0, 60)}|SHA:${obs.documentSha256.slice(0, 12)}`;
        const existingBench =
          typeof db.valuationCostBenchmark?.findFirst === 'function'
            ? await db.valuationCostBenchmark.findFirst({
                where: {
                  assetCategory: `${obs.category}:${obs.itemCode}`,
                  sourceAuthority: sourceAuthTag,
                },
              })
            : null;
        const row =
          existingBench ??
          (await db.valuationCostBenchmark.create({
            data: {
              state: 'All-India',
              city: 'National Reference',
              assetCategory: `${obs.category}:${obs.itemCode}`,
              constructionGrade: obs.unit,
              ratePerSqFtPaise: BigInt(Math.round(rateInrPerSqFt * 100)),
              ratePerSqMPaise: BigInt(Math.round(rateInrPerSqM * 100)),
              sourceAuthority: sourceAuthTag,
              sourceUrl: obs.sourceDocumentUrl,
              effectiveDate: obs.publicationDateIso
                ? new Date(`${obs.publicationDateIso}T00:00:00.000Z`)
                : new Date(Date.UTC(obs.scheduleYear ?? 2012, 0, 1)),
            },
          }));
        ingestedTargetTable = 'val_cost_benchmarks';
        ingestedTargetId = row.id;
      } else if (
        obs.unit !== 'KVA' &&
        obs.unit !== 'TR' &&
        obs.unit !== 'HP' &&
        obs.unit !== 'KWP' &&
        !isAdditiveModifier &&
        typeof db.priceObservation?.create === 'function'
      ) {
        // Material & component schedule items (DSR bricks, marble, steel, bitumen, pipe fittings, doors)
        // ingest into `material_price_observations` tagged strictly as historical SPECIFIED schedule reference.
        const slugMap: Record<string, string> = {
          FOUNDATIONS_AND_PILING: 'foundations-and-piling',
          STRUCTURAL_SYSTEMS: 'structural-systems',
          CEMENT_AND_CONCRETE: 'cement-and-concrete',
          REINFORCEMENT_STEEL: 'reinforcement-steel',
          MASONRY_AND_BLOCKS: 'masonry-and-blocks',
          WATERPROOFING_AND_ENVELOPE: 'waterproofing-and-envelope',
          ROOFING_SYSTEMS: 'roofing-systems',
          FLOORING_AND_FINISHES: 'flooring-and-finishes',
          DOORS_AND_WINDOWS: 'doors-and-windows',
          ELECTRICAL_INSTALLATIONS: 'electrical-installations',
          PLUMBING: 'plumbing',
          HVAC_AND_FIRE_SAFETY: 'hvac-and-fire-safety',
          LIFTS_AND_SPECIAL_EQUIPMENT: 'lifts-and-special-equipment',
        };
        const slug = slugMap[obs.category] || 'general-cpwd-schedule';
        const supportingRef = `${obs.sourceDocumentUrl}#sha256=${obs.documentSha256}&code=${obs.itemCode}`;
        const existingObs =
          typeof db.priceObservation?.findFirst === 'function'
            ? await db.priceObservation.findFirst({
                where: { supportingDocumentRef: supportingRef, materialName: obs.itemDescription.slice(0, 180) },
              })
            : null;
        const unitPaise = BigInt(Math.round(obs.rateInr * 100));
        const obsDate = obs.publicationDateIso
          ? new Date(`${obs.publicationDateIso}T00:00:00.000Z`)
          : new Date(Date.UTC(obs.scheduleYear ?? 2014, 0, 1));
        const row =
          existingObs ??
          (await db.priceObservation.create({
            data: {
              organisationId: null,
              materialCategorySlug: slug,
              materialName: obs.itemDescription.slice(0, 180),
              brand: obs.scheduleEdition.slice(0, 80),
              grade: obs.itemCode,
              specificationsJson: {
                scheduleEdition: obs.scheduleEdition,
                scheduleYear: obs.scheduleYear,
                category: obs.category,
                itemCode: obs.itemCode,
                chainStage: 'SPECIFIED_SCHEDULE_BENCHMARK',
                isActualContractorQuote: false,
                provesInstalledQuality: false,
                isHistoricalScheduleReference: true,
              },
              unit: obs.unit,
              quantity: 1,
              supplierBusinessId: null,
              supplierName: 'CPWD Published Schedule Reference (Not Supplier Quote)',
              city: 'National Reference',
              locality: null,
              basePriceUnitPaise: unitPaise,
              gstRatePercent: 0,
              gstUnitPaise: BigInt(0),
              freightUnitPaise: BigInt(0),
              loadingUnloadingPaise: BigInt(0),
              otherChargesUnitPaise: BigInt(0),
              landedPriceUnitPaise: unitPaise,
              currency: 'INR',
              observationDate: obsDate,
              sourceType: 'PUBLIC_MARKET_REF',
              verificationStatus: 'VERIFIED',
              supportingDocumentRef: supportingRef,
              createdByUserId: params.reviewerUserId,
            },
          }));
        ingestedTargetTable = 'material_price_observations';
        ingestedTargetId = row.id;
      } else {
        // Non-area E&M capacity rates (KVA, TR, HP, KWP) or differential add-ons ("Add for...")
        ingestedTargetTable = 'system_settings (stage4e_verified_context)';
        ingestedTargetId = candidate.id;
      }
    } else if (obs.datasetClass === 'INFRASTRUCTURE_CONTEXT' || obs.datasetClass === 'OFFICIAL_INFRASTRUCTURE_RECORD') {
      const mappedStatus =
        obs.status === 'OPERATIONAL'
          ? 'OPERATIONAL'
          : obs.status === 'UNDER_CONSTRUCTION' || obs.status === 'TRIAL_RUN'
            ? 'UNDER_CONSTRUCTION'
            : 'PROPOSED';
      const assetName = ('milestoneOrStationName' in obs ? obs.milestoneOrStationName : obs.milestoneOrAssetName).slice(0, 180);
      const dateIso =
        'effectiveOrMilestoneDateIso' in obs ? obs.effectiveOrMilestoneDateIso : obs.publicationOrMilestoneDateIso;
      const existingInfra =
        typeof db.infrastructureAsset?.findFirst === 'function'
          ? await db.infrastructureAsset.findFirst({
              where: { name: assetName, city: obs.city },
            })
          : null;
      const row =
        existingInfra ??
        (await db.infrastructureAsset.create({
          data: {
            name: assetName,
            locality: candidate.localityOrRegion || obs.city,
            corridor: obs.corridorOrProjectName.slice(0, 180),
            city: obs.city,
            category: obs.authority === 'NHSRCL' ? 'HSR' : obs.authority === 'GIFT_CITY' ? 'COMMERCIAL_HUB' : 'METRO',
            status: mappedStatus,
            expectedCompletionYear:
              mappedStatus !== 'OPERATIONAL' && dateIso
                ? Number(dateIso.slice(0, 4))
                : null,
            sourceReference: `${obs.sourceDocumentUrl}#sha256=${obs.documentSha256}`,
            lastVerifiedAt: now,
          },
        }));
      ingestedTargetTable = 'real_estate_infrastructure_assets';
      ingestedTargetId = row.id;
    } else {
      // MACRO_MARKET_INDICATOR, OFFICIAL_MACRO_INDICATOR, PLANNING_AND_DEVELOPMENT_CONTEXT,
      // OFFICIAL_GUIDANCE_VALUE, PROJECT_SPECIFICATION remain strictly isolated from AVM transactions & plinth rates.
      ingestedTargetTable = 'system_settings (stage4e_verified_context)';
      ingestedTargetId = candidate.id;
    }
  }

  const nextReviewHistory = [
    ...(candidate.reviewHistory || []),
    {
      action: params.action,
      performedByUserId: params.reviewerUserId,
      performedByEmail: params.reviewerEmail ?? null,
      reason: trimmedReason,
      timestampIso: nowIso,
    },
  ];

  const updatedCandidate: Stage4ECandidateRecord = {
    ...candidate,
    reviewStatus: newStatus,
    reviewerNotes: trimmedReason,
    reviewedByUserId: params.reviewerUserId,
    reviewedAtIso: nowIso,
    ingestedTargetTable,
    ingestedTargetId,
    reviewHistory: nextReviewHistory,
    updatedAtIso: nowIso,
  };

  await db.systemSetting.update({
    where: { key: candKey },
    data: {
      value: JSON.stringify(updatedCandidate),
      updatedBy: params.reviewerUserId,
    },
  });

  // Update linked document verification status
  let sourceDocumentUpdated = false;
  const docKey = `stage4e:doc:${candidate.documentSha256}`;
  const docSetting = await db.systemSetting.findUnique({ where: { key: docKey } });
  if (docSetting) {
    const doc = JSON.parse(docSetting.value) as Stage4EDocumentRecord;
    doc.verifiedStatus =
      params.action === 'APPROVE_AND_INGEST'
        ? 'VERIFIED'
        : params.action === 'FLAG_FOR_CORRECTION'
          ? 'FLAGGED'
          : 'PENDING_VERIFICATION';
    await db.systemSetting.update({
      where: { key: docKey },
      data: { value: JSON.stringify(doc), updatedBy: params.reviewerUserId },
    });
    sourceDocumentUpdated = true;
  }

  // Immutable append-only audit log entry in val_audit_events
  const auditEntry = await db.valuationAuditEvent.create({
    data: {
      caseId: null,
      actorUserId: params.reviewerUserId,
      action: `STAGE4E_${params.action}`,
      metadataJson: {
        candidateId: candidate.id,
        connectorId: candidate.connectorId,
        previousStatus,
        newStatus,
        reason: trimmedReason,
        sourceDocumentUrl: candidate.sourceDocumentUrl,
        documentSha256: candidate.documentSha256,
        ingestedTargetTable,
        ingestedTargetId,
        reviewHistoryCount: nextReviewHistory.length,
        performedByEmail: params.reviewerEmail ?? null,
      } as unknown as Prisma.InputJsonValue,
    },
  });

  return {
    candidateId: candidate.id,
    previousStatus,
    newStatus,
    auditLogId: auditEntry.id,
    reviewedAtIso: nowIso,
    sourceDocumentUpdated,
    ingestedTargetTable,
    ingestedTargetId,
  };
}

export interface Stage4ETelemetrySnapshot {
  connectors: Array<{
    connectorId: Stage4EConnectorId;
    sourceCode: string;
    displayName: string;
    datasetClass: string;
    healthStatus: string;
    lastCheckedAtIso: string | null;
    lastSuccessfulCollectionIso: string | null;
    blockerReason: string | null;
    documentsRetrieved: number;
    humanReviewCount: number;
    ingestedCount: number;
    rejectedCount: number;
    flaggedCount: number;
    deadLetterCount: number;
  }>;
  funnel: {
    discovered: number;
    retrieved: number;
    parsed: number;
    validated: number;
    humanReview: number;
    approved: number;
    ingested: number;
    rejected: number;
    flaggedForCorrection: number;
    deadLetter: number;
  };
  recentDocuments: Array<{
    id: string;
    connectorCode: string;
    title: string;
    fileUrl: string;
    mimeType: string | null;
    fileSize: string | null;
    checksumSha256: string | null;
    verifiedStatus: string;
    createdAtIso: string;
  }>;
  reviewQueue: Array<{
    id: string;
    connectorId: string;
    datasetClass: string;
    title: string;
    localityOrRegion: string | null;
    districtOrState: string | null;
    reviewStatus: string;
    reviewerNotes: string | null;
    reviewedByUserId: string | null;
    reviewedAtIso: string | null;
    sourceDocumentUrl: string | null;
    documentSha256: string | null;
    ingestedTargetTable: string | null;
    ingestedTargetId: string | null;
    versionCount: number;
    observation: Record<string, unknown> | null;
    createdAtIso: string;
  }>;
  deadLetters: Array<ConnectorDeadLetterItem & { connectorCode: string; jobId: string }>;
  recentAuditTrail: Array<{
    id: string;
    entityId: string;
    action: string;
    changeSummary: string | null;
    reason: string | null;
    performedByUserId: string;
    createdAtIso: string;
  }>;
}

/**
 * Fetches 100% REAL database telemetry for the Stage 4E Research Lab dashboard.
 * Returns genuine 0 counts whenever no runs have occurred — NEVER fabricates numbers.
 */
export async function getStage4EOperationalTelemetry(): Promise<Stage4ETelemetrySnapshot> {
  const [settingsRows, auditRows] = await Promise.all([
    db.systemSetting.findMany({
      where: { key: { startsWith: 'stage4e:' } },
      orderBy: { updatedAt: 'desc' },
    }),
    db.valuationAuditEvent.findMany({
      where: { action: { startsWith: 'STAGE4E_' } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
  ]);

  const sourcesById = new Map<Stage4EConnectorId, Stage4ESourceRecord>();
  const docs: Stage4EDocumentRecord[] = [];
  const candidates: Stage4ECandidateRecord[] = [];
  const jobs: Stage4EJobRecord[] = [];

  for (const row of settingsRows) {
    try {
      const parsed = JSON.parse(row.value);
      if (row.key.startsWith('stage4e:source:')) {
        sourcesById.set(parsed.connectorId, parsed);
      } else if (row.key.startsWith('stage4e:doc:')) {
        docs.push(parsed);
      } else if (row.key.startsWith('stage4e:candidate:')) {
        candidates.push(parsed);
      } else if (row.key.startsWith('stage4e:job:')) {
        jobs.push(parsed);
      }
    } catch {
      // Skip malformed legacy rows safely
    }
  }

  // Latest job per connector
  jobs.sort((a, b) => b.completedAtIso.localeCompare(a.completedAtIso));
  const latestJobByConnector = new Map<Stage4EConnectorId, Stage4EJobRecord>();
  const deadLetters: Array<ConnectorDeadLetterItem & { connectorCode: string; jobId: string }> = [];

  for (const j of jobs) {
    if (!latestJobByConnector.has(j.connectorId)) {
      latestJobByConnector.set(j.connectorId, j);
    }
    for (const dl of j.deadLetters || []) {
      if (deadLetters.length < 25) {
        deadLetters.push({ ...dl, connectorCode: j.sourceCode, jobId: j.id });
      }
    }
  }

  let totalDiscovered = 0;
  let totalParsed = 0;

  const connectors = (Object.keys(STAGE4E_CONNECTORS) as Stage4EConnectorId[]).map((connectorId) => {
    const def = STAGE4E_CONNECTORS[connectorId];
    const src = sourcesById.get(connectorId);
    const latestJob = latestJobByConnector.get(connectorId);

    totalDiscovered += latestJob?.funnelCounts.discovered ?? 0;
    totalParsed += latestJob?.funnelCounts.parsed ?? 0;

    const connectorDocs = docs.filter((d) => d.connectorId === connectorId);
    const connectorCands = candidates.filter((c) => c.connectorId === connectorId);

    return {
      connectorId,
      sourceCode: def.sourceCode,
      displayName: def.displayName,
      datasetClass: def.datasetClass,
      healthStatus: src?.healthStatus ?? 'NOT_RUN_YET',
      lastCheckedAtIso: src?.lastCheckedAtIso ?? null,
      lastSuccessfulCollectionIso: src?.lastSuccessfulCollectionIso ?? null,
      blockerReason: src?.blockerReason ?? null,
      documentsRetrieved: connectorDocs.length,
      humanReviewCount: connectorCands.filter((c) => c.reviewStatus === 'HUMAN_REVIEW').length,
      ingestedCount: connectorCands.filter((c) => c.reviewStatus === 'INGESTED').length,
      rejectedCount: connectorCands.filter((c) => c.reviewStatus === 'REJECTED').length,
      flaggedCount: connectorCands.filter((c) => c.reviewStatus === 'FLAGGED_FOR_CORRECTION').length,
      deadLetterCount: latestJob?.deadLetters?.length ?? 0,
    };
  });

  const humanReviewTotal = candidates.filter((c) => c.reviewStatus === 'HUMAN_REVIEW').length;
  const ingestedTotal = candidates.filter((c) => c.reviewStatus === 'INGESTED').length;
  const rejectedTotal = candidates.filter((c) => c.reviewStatus === 'REJECTED').length;
  const flaggedTotal = candidates.filter((c) => c.reviewStatus === 'FLAGGED_FOR_CORRECTION').length;

  docs.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  candidates.sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));

  return {
    connectors,
    funnel: {
      discovered: totalDiscovered,
      retrieved: docs.length,
      parsed: totalParsed,
      validated: candidates.length,
      humanReview: humanReviewTotal,
      approved: ingestedTotal,
      ingested: ingestedTotal,
      rejected: rejectedTotal,
      flaggedForCorrection: flaggedTotal,
      deadLetter: deadLetters.length,
    },
    recentDocuments: docs.slice(0, 40).map((d) => ({
      id: d.id,
      connectorCode: d.connectorCode,
      title: d.title,
      fileUrl: d.fileUrl,
      mimeType: d.mimeType,
      fileSize: d.fileSize,
      checksumSha256: d.checksumSha256,
      verifiedStatus: d.verifiedStatus,
      createdAtIso: d.createdAtIso,
    })),
    reviewQueue: candidates.slice(0, 140).map((c) => ({
      id: c.id,
      connectorId: c.connectorId,
      datasetClass: c.datasetClass,
      title: c.title,
      localityOrRegion: c.localityOrRegion,
      districtOrState: c.districtOrState,
      reviewStatus: c.reviewStatus,
      reviewerNotes: c.reviewerNotes,
      reviewedByUserId: c.reviewedByUserId,
      reviewedAtIso: c.reviewedAtIso,
      sourceDocumentUrl: c.sourceDocumentUrl,
      documentSha256: c.documentSha256,
      ingestedTargetTable: c.ingestedTargetTable,
      ingestedTargetId: c.ingestedTargetId,
      versionCount: c.versionHistory?.length ?? 1,
      observation: c.observation as unknown as Record<string, unknown>,
      createdAtIso: c.createdAtIso,
    })),
    deadLetters,
    recentAuditTrail: auditRows.map((a) => {
      const meta = (a.metadataJson || {}) as Record<string, unknown>;
      return {
        id: a.id,
        entityId: String(meta.candidateId || meta.jobId || a.id),
        action: a.action,
        changeSummary: meta.newStatus
          ? `[${meta.connectorId}] ${meta.previousStatus} -> ${meta.newStatus}${meta.ingestedTargetTable ? ` (${meta.ingestedTargetTable})` : ''}`
          : `[${meta.connectorId}] status=${meta.status}, docs=${meta.retrievedDocumentsCount}, validated=${meta.validatedCount}`,
        reason: (meta.reason as string | undefined) ?? (meta.blockerReason as string | undefined) ?? null,
        performedByUserId: a.actorUserId,
        createdAtIso: a.createdAt.toISOString(),
      };
    }),
  };
}
