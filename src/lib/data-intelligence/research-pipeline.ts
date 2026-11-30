/**
 * PROVENTA — Stage 4 Workstream B: Auditable 9-Stage Autonomous Research &
 * Source Monitoring Pipeline.
 *
 * Exact auditable lifecycle:
 *   DISCOVERY -> ACCESS_VALIDATION -> COLLECTION -> EXTRACTION ->
 *   NORMALISATION -> DEDUPLICATION -> EVIDENCE_CLASSIFICATION ->
 *   REVIEW -> APPROVED_INGESTION
 *
 * Hard Governance Guarantees:
 *  - ZERO automatic ingestion of unverified claims into valuation ground truth.
 *  - ZERO fabricated source content.
 *  - ZERO silent overwriting of previously collected evidence (append-only lineage).
 *  - SSRF + approved-source access validation enforced before any collection.
 *  - Explicit human-review routing for uncertain, conflicting, or changed records.
 */

import crypto from 'node:crypto';
import {
  GUJARAT_APPROVED_SOURCES,
  validatePermittedSourceUrl,
} from './gujarat-source-catalog';
import type {
  EvidenceDataClass,
  SourceReliabilityTier,
  VerificationStatus,
} from '@/lib/shared-intelligence/evidence-registry';

export type ResearchPipelineStage =
  | 'DISCOVERY'
  | 'ACCESS_VALIDATION'
  | 'COLLECTION'
  | 'EXTRACTION'
  | 'NORMALISATION'
  | 'DEDUPLICATION'
  | 'EVIDENCE_CLASSIFICATION'
  | 'REVIEW'
  | 'APPROVED_INGESTION';

export interface ResearchStageLog {
  stage: ResearchPipelineStage;
  status: 'PASSED' | 'FLAGGED_FOR_REVIEW' | 'BLOCKED' | 'RETRY_SCHEDULED';
  timestampIso: string;
  detail: string;
}

export interface CollectedEvidenceCandidate {
  candidateId: string;
  sourceId: string;
  sourceUrl: string;
  retrievedAtIso: string;
  publicationDateIso: string | null;
  contentSha256: string;
  licenceStatus: string;
  dataClass: EvidenceDataClass;
  sourceReliability: SourceReliabilityTier;
  verificationStatus: VerificationStatus;
  extractedFields: Record<string, string | number | boolean | null>;
  normalizedFields: Record<string, string | number | boolean | null>;
  transformationHistory: string[];
  isDuplicate: boolean;
  hasConflictWithPrior: boolean;
  conflictDetails: string[];
  changeDetectedFromPrior: boolean;
  requiresHumanReview: boolean;
  reviewReason: string | null;
  approvedForGroundTruthIngestion: boolean; // Always false until explicit human reviewer approval!
}

export interface ResearchJobState {
  jobId: string;
  sourceId: string;
  targetUrl: string;
  attemptCount: number;
  maxAttempts: number;
  currentStage: ResearchPipelineStage;
  resumable: boolean;
  stageLogs: ResearchStageLog[];
  candidate: CollectedEvidenceCandidate | null;
  error: string | null;
}

export interface PriorEvidenceRecord {
  contentSha256: string;
  sourceUrl: string;
  retrievedAtIso: string;
  normalizedFields: Record<string, string | number | boolean | null>;
}

/**
 * Executes stages 1–8 of the auditable research pipeline deterministically
 * (stopping at REVIEW — NEVER auto-ingesting into valuation ground truth!).
 */
export function runAuditableResearchPipeline(params: {
  jobId: string;
  sourceId: string;
  targetUrl: string;
  rawPayloadText: string | null;
  publicationDateIso: string | null;
  extractedFields: Record<string, string | number | boolean | null>;
  priorRecords: PriorEvidenceRecord[];
  attemptCount?: number;
  maxAttempts?: number;
}): ResearchJobState {
  const nowIso = new Date().toISOString();
  const attemptCount = params.attemptCount ?? 1;
  const maxAttempts = params.maxAttempts ?? 3;
  const logs: ResearchStageLog[] = [];

  // Stage 1: DISCOVERY
  const source = GUJARAT_APPROVED_SOURCES.find((s) => s.sourceId === params.sourceId);
  if (!source) {
    logs.push({
      stage: 'DISCOVERY',
      status: 'BLOCKED',
      timestampIso: nowIso,
      detail: `Unknown or unapproved sourceId: ${params.sourceId}`,
    });
    return {
      jobId: params.jobId,
      sourceId: params.sourceId,
      targetUrl: params.targetUrl,
      attemptCount,
      maxAttempts,
      currentStage: 'DISCOVERY',
      resumable: false,
      stageLogs: logs,
      candidate: null,
      error: `Unapproved sourceId: ${params.sourceId}`,
    };
  }
  logs.push({
    stage: 'DISCOVERY',
    status: 'PASSED',
    timestampIso: nowIso,
    detail: `Resolved approved source "${source.officialName}" (${source.operationalStatus}).`,
  });

  // Stage 2: ACCESS_VALIDATION (SSRF + HTTPS + CAPTCHA/Auth gate check)
  const access = validatePermittedSourceUrl(params.targetUrl, source.sourceId);
  if (!access.allowed) {
    logs.push({
      stage: 'ACCESS_VALIDATION',
      status: 'BLOCKED',
      timestampIso: nowIso,
      detail: `Access denied: ${access.blockReason}`,
    });
    return {
      jobId: params.jobId,
      sourceId: params.sourceId,
      targetUrl: params.targetUrl,
      attemptCount,
      maxAttempts,
      currentStage: 'ACCESS_VALIDATION',
      resumable: false,
      stageLogs: logs,
      candidate: null,
      error: access.blockReason,
    };
  }
  logs.push({
    stage: 'ACCESS_VALIDATION',
    status: 'PASSED',
    timestampIso: nowIso,
    detail: `SSRF & allowlist verified for ${access.normalizedUrl} (rate limit ${source.rateLimitPerMinute}/min).`,
  });

  // Stage 3: COLLECTION (support retryable transient failure without fabricating content)
  if (!params.rawPayloadText || params.rawPayloadText.trim().length === 0) {
    const canRetry = attemptCount < maxAttempts;
    logs.push({
      stage: 'COLLECTION',
      status: canRetry ? 'RETRY_SCHEDULED' : 'BLOCKED',
      timestampIso: nowIso,
      detail: canRetry
        ? `Empty/unavailable response on attempt ${attemptCount}/${maxAttempts}; scheduled for retry.`
        : `Collection failed after ${attemptCount} attempt(s); no fabricated fallback allowed.`,
    });
    return {
      jobId: params.jobId,
      sourceId: params.sourceId,
      targetUrl: access.normalizedUrl!,
      attemptCount,
      maxAttempts,
      currentStage: 'COLLECTION',
      resumable: canRetry,
      stageLogs: logs,
      candidate: null,
      error: 'EMPTY_OR_UNAVAILABLE_SOURCE_PAYLOAD',
    };
  }
  const contentSha256 = crypto.createHash('sha256').update(params.rawPayloadText).digest('hex');
  logs.push({
    stage: 'COLLECTION',
    status: 'PASSED',
    timestampIso: nowIso,
    detail: `Collected ${params.rawPayloadText.length} bytes (SHA-256: ${contentSha256.slice(0, 16)}...).`,
  });

  // Stage 4: EXTRACTION
  const extractedKeys = Object.keys(params.extractedFields);
  const missingValues = extractedKeys.filter(
    (k) => params.extractedFields[k] === null || params.extractedFields[k] === ''
  );
  logs.push({
    stage: 'EXTRACTION',
    status: missingValues.length > 0 ? 'FLAGGED_FOR_REVIEW' : 'PASSED',
    timestampIso: nowIso,
    detail: `Extracted ${extractedKeys.length} fields (${missingValues.length} empty/missing).`,
  });

  // Stage 5: NORMALISATION
  const normalizedFields: Record<string, string | number | boolean | null> = {};
  const transformationHistory: string[] = [];
  for (const [k, v] of Object.entries(params.extractedFields)) {
    if (typeof v === 'string') {
      const trimmed = v.trim().replace(/\s+/g, ' ');
      normalizedFields[k] = trimmed;
      if (trimmed !== v) transformationHistory.push(`Trimmed/collapsed whitespace on ${k}`);
    } else {
      normalizedFields[k] = v;
    }
  }
  logs.push({
    stage: 'NORMALISATION',
    status: 'PASSED',
    timestampIso: nowIso,
    detail: `Normalized ${Object.keys(normalizedFields).length} fields (${transformationHistory.length} transformations).`,
  });

  // Stage 6: DEDUPLICATION, CHANGE DETECTION & CONFLICT CHECK (append-only — never silently overwrite!)
  const exactDuplicate = params.priorRecords.some((p) => p.contentSha256 === contentSha256);
  const priorSameUrl = params.priorRecords.filter((p) => p.sourceUrl === access.normalizedUrl);
  const latestPrior = priorSameUrl[priorSameUrl.length - 1] ?? null;

  const conflictDetails: string[] = [];
  let changeDetectedFromPrior = false;
  if (latestPrior && !exactDuplicate) {
    changeDetectedFromPrior = true;
    for (const [k, newVal] of Object.entries(normalizedFields)) {
      const oldVal = latestPrior.normalizedFields[k];
      if (oldVal !== undefined && oldVal !== newVal) {
        conflictDetails.push(`Field "${k}" changed from "${String(oldVal)}" to "${String(newVal)}"`);
      }
    }
  }
  const hasConflictWithPrior = conflictDetails.length > 0;
  logs.push({
    stage: 'DEDUPLICATION',
    status: hasConflictWithPrior ? 'FLAGGED_FOR_REVIEW' : 'PASSED',
    timestampIso: nowIso,
    detail: exactDuplicate
      ? 'Exact SHA-256 duplicate of prior retrieval; preserved without overwrite.'
      : hasConflictWithPrior
        ? `Change/conflict detected vs prior snapshot (${conflictDetails.length} field diff(s)).`
        : 'New unique evidence candidate.',
  });

  // Stage 7: EVIDENCE_CLASSIFICATION
  const verificationStatus: VerificationStatus = hasConflictWithPrior
    ? 'CONFLICTING'
    : missingValues.length > 0
      ? 'PARTIALLY_VERIFIED'
      : 'DECLARED_UNVERIFIED'; // Never auto-marked VERIFIED without human review!

  logs.push({
    stage: 'EVIDENCE_CLASSIFICATION',
    status: 'PASSED',
    timestampIso: nowIso,
    detail: `Classified as ${source.evidenceDataClass} / ${source.sourceReliability} (${verificationStatus}).`,
  });

  // Stage 8: REVIEW (Mandatory Human Review Gate before APPROVED_INGESTION)
  const reviewReasons: string[] = [];
  if (hasConflictWithPrior) reviewReasons.push('Conflicting values vs prior snapshot');
  if (missingValues.length > 0) reviewReasons.push(`Incomplete fields: ${missingValues.join(', ')}`);
  if (!params.publicationDateIso) reviewReasons.push('Missing source publication date');
  reviewReasons.push('Human reviewer sign-off mandatory prior to valuation/risk ground-truth ingestion');

  logs.push({
    stage: 'REVIEW',
    status: 'FLAGGED_FOR_REVIEW',
    timestampIso: nowIso,
    detail: `Routed to human review queue: ${reviewReasons.join('; ')}.`,
  });

  const candidate: CollectedEvidenceCandidate = {
    candidateId: `cand-${crypto.createHash('sha256').update(`${params.jobId}:${contentSha256}`).digest('hex').slice(0, 12)}`,
    sourceId: source.sourceId,
    sourceUrl: access.normalizedUrl!,
    retrievedAtIso: nowIso,
    publicationDateIso: params.publicationDateIso,
    contentSha256,
    licenceStatus: source.licenceOrPermissionRequirement,
    dataClass: source.evidenceDataClass,
    sourceReliability: source.sourceReliability,
    verificationStatus,
    extractedFields: params.extractedFields,
    normalizedFields,
    transformationHistory,
    isDuplicate: exactDuplicate,
    hasConflictWithPrior,
    conflictDetails,
    changeDetectedFromPrior,
    requiresHumanReview: true,
    reviewReason: reviewReasons.join('; '),
    approvedForGroundTruthIngestion: false,
  };

  return {
    jobId: params.jobId,
    sourceId: source.sourceId,
    targetUrl: access.normalizedUrl!,
    attemptCount,
    maxAttempts,
    currentStage: 'REVIEW',
    resumable: true,
    stageLogs: logs,
    candidate,
    error: null,
  };
}

/**
 * Stage 9: APPROVED_INGESTION — Only reachable via explicit human reviewer action.
 */
export function approveCandidateForIngestion(params: {
  job: ResearchJobState;
  reviewerUserId: string;
  reviewerRole: 'ADMIN' | 'ANALYST' | 'CUSTOMER';
  approvalNote: string;
}): ResearchJobState {
  if (params.reviewerRole !== 'ADMIN' && params.reviewerRole !== 'ANALYST') {
    throw new Error('FORBIDDEN: Only authorised ADMIN or ANALYST reviewers may approve evidence ingestion.');
  }
  if (!params.job.candidate) {
    throw new Error('INVALID_STATE: No evidence candidate available to approve.');
  }
  if (!params.approvalNote || params.approvalNote.trim().length < 5) {
    throw new Error('INVALID_STATE: Explicit human approval rationale is required.');
  }

  const nowIso = new Date().toISOString();
  return {
    ...params.job,
    currentStage: 'APPROVED_INGESTION',
    resumable: false,
    stageLogs: [
      ...params.job.stageLogs,
      {
        stage: 'APPROVED_INGESTION',
        status: 'PASSED',
        timestampIso: nowIso,
        detail: `Approved by ${params.reviewerRole} (${params.reviewerUserId}): ${params.approvalNote.trim()}`,
      },
    ],
    candidate: {
      ...params.job.candidate,
      verificationStatus: 'VERIFIED',
      requiresHumanReview: false,
      approvedForGroundTruthIngestion: true,
    },
  };
}
