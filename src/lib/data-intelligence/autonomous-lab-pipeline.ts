/**
 * PROVENTA — Stage 4D: 12-Stage Autonomous Public Data Research Pipeline
 *
 * Complete auditable lifecycle:
 *  1. DISCOVERY
 *  2. SOURCE_CLASSIFICATION
 *  3. ACCESS_POLICY_VALIDATION
 *  4. COLLECTION
 *  5. DOCUMENT_EXTRACTION
 *  6. NORMALISATION
 *  7. DEDUPLICATION
 *  8. EVIDENCE_CLASSIFICATION
 *  9. QUALITY_VALIDATION
 * 10. HUMAN_REVIEW
 * 11. APPROVED_INGESTION
 * 12. MONITORING_AND_REFRESH
 *
 * Guarantees:
 *  - Exponential backoff retry & dead-letter failed-extraction queue.
 *  - SHA-256 document provenance & append-only version history (never silently overwrites conflicts).
 *  - Mandatory human reviewer gate for uncertain, conflicting, or restricted evidence.
 */

import crypto from 'node:crypto';
import {
  DISCOVERED_PUBLIC_SOURCES,
  evaluateSourceAccessPolicy,
  type DiscoveredPublicSource,
} from './source-discovery-engine';

export type TwelveStageName =
  | 'DISCOVERY'
  | 'SOURCE_CLASSIFICATION'
  | 'ACCESS_POLICY_VALIDATION'
  | 'COLLECTION'
  | 'DOCUMENT_EXTRACTION'
  | 'NORMALISATION'
  | 'DEDUPLICATION'
  | 'EVIDENCE_CLASSIFICATION'
  | 'QUALITY_VALIDATION'
  | 'HUMAN_REVIEW'
  | 'APPROVED_INGESTION'
  | 'MONITORING_AND_REFRESH';

export interface StageAuditEntry {
  stage: TwelveStageName;
  outcome: 'PASSED' | 'QUEUED_FOR_REVIEW' | 'RETRY_SCHEDULED' | 'DEAD_LETTERED' | 'BLOCKED';
  timestampIso: string;
  note: string;
}

export interface DocumentVersionRecord {
  version: number;
  sha256: string;
  retrievedAtIso: string;
  normalizedPayload: Record<string, string | number | boolean | null>;
}

export interface AutonomousPipelineResult {
  runId: string;
  sourceId: string;
  targetUrl: string;
  currentStage: TwelveStageName;
  documentSha256: string | null;
  extractionConfidence: number;
  isDuplicate: boolean;
  conflictPreservedHistory: DocumentVersionRecord[];
  conflictsDetected: string[];
  failedExtractionQueueItem: {
    runId: string;
    reason: string;
    attempt: number;
    nextRetryBackoffMs: number | null;
    deadLettered: boolean;
  } | null;
  requiresHumanReview: boolean;
  approvedForIngestion: boolean;
  nextRefreshAtIso: string | null;
  auditTrail: StageAuditEntry[];
}

export function computeExponentialBackoffMs(attempt: number, baseMs = 2000, maxMs = 60000): number {
  const safeAttempt = Math.max(1, Math.floor(attempt));
  return Math.min(maxMs, baseMs * 2 ** (safeAttempt - 1));
}

export function executeTwelveStageResearchRun(params: {
  runId: string;
  sourceId: string;
  targetUrl?: string;
  rawDocumentText: string | null;
  extractedPayload: Record<string, string | number | boolean | null> | null;
  extractionConfidence?: number;
  priorVersions?: DocumentVersionRecord[];
  attempt?: number;
  maxAttempts?: number;
  sourceOverride?: DiscoveredPublicSource;
}): AutonomousPipelineResult {
  const now = new Date();
  const nowIso = now.toISOString();
  const attempt = params.attempt ?? 1;
  const maxAttempts = params.maxAttempts ?? 3;
  const priorVersions = params.priorVersions ?? [];
  const audit: StageAuditEntry[] = [];

  // 1. DISCOVERY
  const source =
    params.sourceOverride || DISCOVERED_PUBLIC_SOURCES.find((s) => s.sourceId === params.sourceId);
  if (!source) {
    audit.push({ stage: 'DISCOVERY', outcome: 'BLOCKED', timestampIso: nowIso, note: `Unknown source ${params.sourceId}` });
    return {
      runId: params.runId,
      sourceId: params.sourceId,
      targetUrl: params.targetUrl || '',
      currentStage: 'DISCOVERY',
      documentSha256: null,
      extractionConfidence: 0,
      isDuplicate: false,
      conflictPreservedHistory: priorVersions,
      conflictsDetected: [],
      failedExtractionQueueItem: null,
      requiresHumanReview: true,
      approvedForIngestion: false,
      nextRefreshAtIso: null,
      auditTrail: audit,
    };
  }
  const targetUrl = params.targetUrl || source.url;
  audit.push({ stage: 'DISCOVERY', outcome: 'PASSED', timestampIso: nowIso, note: `Discovered ${source.name}` });

  // 2. SOURCE_CLASSIFICATION
  audit.push({
    stage: 'SOURCE_CLASSIFICATION',
    outcome: 'PASSED',
    timestampIso: nowIso,
    note: `Category=${source.category}, AccessClass=${source.accessClass}, Reliability=${source.sourceReliability}`,
  });

  // 3. ACCESS_POLICY_VALIDATION
  const policy = evaluateSourceAccessPolicy(source, targetUrl);
  if (!policy.automatedCollectionPermitted) {
    audit.push({
      stage: 'ACCESS_POLICY_VALIDATION',
      outcome: policy.decision === 'REVIEW_REQUIRED' ? 'QUEUED_FOR_REVIEW' : 'BLOCKED',
      timestampIso: nowIso,
      note: `${policy.decision}: ${policy.reason}`,
    });
    return {
      runId: params.runId,
      sourceId: source.sourceId,
      targetUrl,
      currentStage: 'ACCESS_POLICY_VALIDATION',
      documentSha256: null,
      extractionConfidence: 0,
      isDuplicate: false,
      conflictPreservedHistory: priorVersions,
      conflictsDetected: [],
      failedExtractionQueueItem: null,
      requiresHumanReview: true,
      approvedForIngestion: false,
      nextRefreshAtIso: null,
      auditTrail: audit,
    };
  }
  audit.push({ stage: 'ACCESS_POLICY_VALIDATION', outcome: 'PASSED', timestampIso: nowIso, note: policy.reason });

  // 4. COLLECTION
  if (!params.rawDocumentText || params.rawDocumentText.trim().length === 0) {
    const canRetry = attempt < maxAttempts;
    const backoff = canRetry ? computeExponentialBackoffMs(attempt) : null;
    audit.push({
      stage: 'COLLECTION',
      outcome: canRetry ? 'RETRY_SCHEDULED' : 'DEAD_LETTERED',
      timestampIso: nowIso,
      note: canRetry
        ? `Collection empty on attempt ${attempt}/${maxAttempts}; retry in ${backoff}ms.`
        : `Collection exhausted after ${attempt} attempts; moved to failed-extraction queue.`,
    });
    return {
      runId: params.runId,
      sourceId: source.sourceId,
      targetUrl,
      currentStage: 'COLLECTION',
      documentSha256: null,
      extractionConfidence: 0,
      isDuplicate: false,
      conflictPreservedHistory: priorVersions,
      conflictsDetected: [],
      failedExtractionQueueItem: {
        runId: params.runId,
        reason: 'COLLECTION_EMPTY_OR_TIMEOUT',
        attempt,
        nextRetryBackoffMs: backoff,
        deadLettered: !canRetry,
      },
      requiresHumanReview: !canRetry,
      approvedForIngestion: false,
      nextRefreshAtIso: null,
      auditTrail: audit,
    };
  }
  const sha256 = crypto.createHash('sha256').update(params.rawDocumentText).digest('hex');
  audit.push({
    stage: 'COLLECTION',
    outcome: 'PASSED',
    timestampIso: nowIso,
    note: `Collected ${params.rawDocumentText.length} bytes (SHA-256: ${sha256.slice(0, 16)}...)`,
  });

  // 5. DOCUMENT_EXTRACTION
  const confidence = params.extractionConfidence ?? (params.extractedPayload ? 0.85 : 0);
  if (!params.extractedPayload || Object.keys(params.extractedPayload).length === 0) {
    audit.push({
      stage: 'DOCUMENT_EXTRACTION',
      outcome: 'DEAD_LETTERED',
      timestampIso: nowIso,
      note: 'Extraction yielded zero structured fields; routed to failed-extraction queue.',
    });
    return {
      runId: params.runId,
      sourceId: source.sourceId,
      targetUrl,
      currentStage: 'DOCUMENT_EXTRACTION',
      documentSha256: sha256,
      extractionConfidence: 0,
      isDuplicate: false,
      conflictPreservedHistory: priorVersions,
      conflictsDetected: [],
      failedExtractionQueueItem: {
        runId: params.runId,
        reason: 'EXTRACTION_ZERO_FIELDS',
        attempt,
        nextRetryBackoffMs: null,
        deadLettered: true,
      },
      requiresHumanReview: true,
      approvedForIngestion: false,
      nextRefreshAtIso: null,
      auditTrail: audit,
    };
  }
  audit.push({
    stage: 'DOCUMENT_EXTRACTION',
    outcome: 'PASSED',
    timestampIso: nowIso,
    note: `Extracted ${Object.keys(params.extractedPayload).length} fields (confidence=${confidence}).`,
  });

  // 6. NORMALISATION
  const normalized: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(params.extractedPayload)) {
    normalized[k] = typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : v;
  }
  audit.push({ stage: 'NORMALISATION', outcome: 'PASSED', timestampIso: nowIso, note: 'Whitespace & canonical field normalisation completed.' });

  // 7. DEDUPLICATION & VERSION-PRESERVING CONFLICT DETECTION (zero silent overwrites!)
  const isDuplicate = priorVersions.some((v) => v.sha256 === sha256);
  const latestPrior = priorVersions[priorVersions.length - 1] ?? null;
  const conflictsDetected: string[] = [];
  if (latestPrior && !isDuplicate) {
    for (const [k, v] of Object.entries(normalized)) {
      const oldV = latestPrior.normalizedPayload[k];
      if (oldV !== undefined && oldV !== v) {
        conflictsDetected.push(`Field "${k}" changed from "${String(oldV)}" to "${String(v)}"`);
      }
    }
  }
  const updatedHistory: DocumentVersionRecord[] = isDuplicate
    ? priorVersions
    : [
        ...priorVersions,
        {
          version: priorVersions.length + 1,
          sha256,
          retrievedAtIso: nowIso,
          normalizedPayload: normalized,
        },
      ];
  audit.push({
    stage: 'DEDUPLICATION',
    outcome: conflictsDetected.length > 0 ? 'QUEUED_FOR_REVIEW' : 'PASSED',
    timestampIso: nowIso,
    note: isDuplicate
      ? 'Exact SHA-256 duplicate detected; preserved existing version.'
      : conflictsDetected.length > 0
        ? `Preserved version v${updatedHistory.length} alongside prior v${latestPrior?.version}; ${conflictsDetected.length} conflict(s) flagged.`
        : `Appended new version v${updatedHistory.length}.`,
  });

  // 8. EVIDENCE_CLASSIFICATION
  audit.push({
    stage: 'EVIDENCE_CLASSIFICATION',
    outcome: 'PASSED',
    timestampIso: nowIso,
    note: `Assigned ${source.evidenceDataClass} / ${source.sourceReliability}.`,
  });

  // 9. QUALITY_VALIDATION
  const lowConfidence = confidence < 0.75;
  const hasNulls = Object.values(normalized).some((v) => v === null || v === '');
  audit.push({
    stage: 'QUALITY_VALIDATION',
    outcome: lowConfidence || hasNulls ? 'QUEUED_FOR_REVIEW' : 'PASSED',
    timestampIso: nowIso,
    note: `Confidence=${confidence}, missingValues=${hasNulls}, conflicts=${conflictsDetected.length}.`,
  });

  // 10. HUMAN_REVIEW (Mandatory gate before Stage 11 APPROVED_INGESTION)
  const nextRefresh = new Date(now.getTime() + source.refreshIntervalHours * 3600 * 1000).toISOString();
  audit.push({
    stage: 'HUMAN_REVIEW',
    outcome: 'QUEUED_FOR_REVIEW',
    timestampIso: nowIso,
    note: 'Awaiting authorised ADMIN/ANALYST approval prior to ground-truth ingestion.',
  });

  return {
    runId: params.runId,
    sourceId: source.sourceId,
    targetUrl,
    currentStage: 'HUMAN_REVIEW',
    documentSha256: sha256,
    extractionConfidence: confidence,
    isDuplicate,
    conflictPreservedHistory: updatedHistory,
    conflictsDetected,
    failedExtractionQueueItem: null,
    requiresHumanReview: true,
    approvedForIngestion: false,
    nextRefreshAtIso: nextRefresh,
    auditTrail: audit,
  };
}
