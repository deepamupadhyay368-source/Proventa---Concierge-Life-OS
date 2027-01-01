'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  ExternalLink,
  FileSearch,
  Flag,
  Layers,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  ExecutiveBanner,
  InstitutionalCard,
  InstitutionalCardContent,
  InstitutionalCardHeader,
  MetricDisplay,
  StatusBadge,
} from '@/components/ui/institutional';

interface Stage4EConnectorCard {
  connectorId:
    | 'CPWD'
    | 'RBI_NHB'
    | 'AUDA'
    | 'GMRC'
    | 'GUJRERA'
    | 'GARVI_STATUTORY'
    | 'GUJARAT_INFRA';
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
}

interface Stage4EReviewItem {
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
  versionCount: number;
  observation: Record<string, unknown> | null;
  createdAtIso: string;
}

interface Stage4ETelemetry {
  connectors: Stage4EConnectorCard[];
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
  reviewQueue: Stage4EReviewItem[];
  deadLetters: Array<{
    url: string;
    errorCode: string;
    errorMessage: string;
    attemptsUsed: number;
    timestampIso: string;
    connectorCode: string;
    jobId: string;
  }>;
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

interface ResearchLabOverview {
  generatedAtIso: string;
  dbTelemetryNote: string;
  sourceMetrics: {
    sourcesDiscovered: number;
    sourcesPermittedForCollection: number;
    sourcesRequiringReview: number;
    sourcesBlockedByAccessControl: number;
  };
  sources: Array<{
    sourceId: string;
    name: string;
    category: string;
    accessClass: string;
    geographicScope: string;
    policy: {
      decision: string;
      automatedCollectionPermitted: boolean;
      reason: string;
    };
  }>;
  collectionMetrics: {
    documentsCollected: number;
    extractionSuccessCount: number;
    extractionFailureCount: number;
    verifiedObservations: number;
    totalAvmRecords: number;
    duplicateRecordsFlagged: number;
    retryQueueLength: number;
  };
  stage4e?: Stage4ETelemetry;
  constructionCatalog: {
    totalDomains: number;
    domainsWithVerifiedLabData: number;
    domainsWithPublishedCpwdSchedules?: number;
  };
  avmReadiness: {
    mode: string;
    verifiedRegisteredTransactions: number;
    distinctLocalities: number;
    minimumRequiredTransactions: number;
    minimumRequiredLocalities: number;
    minimumRequiredSpanDays: number;
    autonomousPromotionBlocked: boolean;
  };
  malwareScanner: {
    scannerOperational: boolean;
    valuationUploadsEnabled: boolean;
    riskUploadsEnabled: boolean;
    readinessSummary: string;
  };
  researchAgent: {
    agentVersion: string;
    traceableSummary: string;
    identifiedKnowledgeGaps: string[];
    outdatedDataFlags: string[];
    conflictFlags: string[];
    connectorProposals: Array<{
      proposalId: string;
      title: string;
      category: string;
      status: string;
    }>;
  };
}

function statusPillClass(status: string): string {
  switch (status) {
    case 'HEALTHY':
    case 'INGESTED':
    case 'VERIFIED':
      return 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]';
    case 'BLOCKED_ACCESS_CONTROL':
    case 'REJECTED':
    case 'ERROR':
      return 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]';
    case 'HUMAN_REVIEW':
    case 'PENDING_VERIFICATION':
    case 'FLAGGED_FOR_CORRECTION':
    case 'DEGRADED':
      return 'bg-amber-950/35 border-[#C8A96E]/40 text-amber-300';
    default:
      return 'bg-[#0D131D] border-[#1E2736] text-[#C4BCB0]';
  }
}

function boundaryWarningPill(item: Stage4EReviewItem): string {
  const obs = item.observation || {};
  if (item.connectorId === 'CPWD') {
    const desc = String(obs.itemDescription || '');
    return /^\s*add\s+(?:extra|for)\b/i.test(desc)
      ? 'ADD-ON MODIFIER · SCHEDULE REF ONLY · NOT CONTRACTOR QUOTE'
      : 'COST SCHEDULE REF ONLY · NOT QUOTE · NOT QUALITY PROOF';
  }
  if (item.connectorId === 'RBI_NHB') {
    return `${String(obs.geographicLevel || 'MACRO')} INDEX ONLY · NOT INDIVIDUAL TRANSACTION`;
  }
  if (item.connectorId === 'AUDA') {
    const st = String(obs.statutoryStatus || 'UNKNOWN');
    return st === 'APPROVED_EFFECTIVE'
      ? 'APPROVED EFFECTIVE PLANNING CONTEXT'
      : `${st} · NON-EFFECTIVE · NOT STATUTORY PERMISSION`;
  }
  if (item.connectorId === 'GMRC') {
    const st = String(obs.status || 'ANNOUNCED');
    return st === 'OPERATIONAL'
      ? 'OPERATIONAL CONNECTIVITY VERIFIED'
      : `${st} · NON-OPERATIONAL · NO CONFIRMED CONNECTIVITY`;
  }
  if (item.connectorId === 'GUJRERA') {
    return 'PUBLIC DISCLOSURE · NOT TITLE/ESCROW PROOF';
  }
  if (item.connectorId === 'GARVI_STATUTORY') {
    const sub = String(obs.recordSubtype || '');
    return sub === 'REGISTRATION_PERFORMANCE_STATS'
      ? 'AGGREGATE STATS ONLY · NOT INDIVIDUAL TRANSACTION'
      : 'STATUTORY JANTRI/SRO REF · NEVER PROPERTY TRANSACTION';
  }
  if (item.connectorId === 'GUJARAT_INFRA') {
    const st = String(obs.status || 'UNDER_CONSTRUCTION');
    if (st === 'SPECIFICATION_GUIDELINE') return 'R&B GUIDELINE REF · NOT INSTALLED PROOF';
    return st === 'OPERATIONAL'
      ? 'OPERATIONAL ZONE/CORRIDOR VERIFIED'
      : `${st} · NON-OPERATIONAL · NO CONFIRMED CONNECTIVITY`;
  }
  return item.datasetClass;
}

export default function AdminResearchLabPage() {
  const [data, setData] = useState<ResearchLabOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [runningConnector, setRunningConnector] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [reviewNotesById, setReviewNotesById] = useState<Record<string, string>>({});

  async function loadOverview() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/research-lab/overview');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load Research Lab overview.');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Research Lab overview.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  async function handleRunConnector(connectorId: Stage4EConnectorCard['connectorId']) {
    setRunningConnector(connectorId);
    setActionMessage(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/research-lab/connectors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectorId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `Failed to run ${connectorId} connector.`);
      setActionMessage(
        `${connectorId}: status=${json.status}, retrieved=${json.retrievedDocumentsCount} doc(s), validated=${json.validatedCount}, queued=${json.queuedForHumanReviewCount}${json.blockerReason ? ` (${json.blockerReason})` : ''}`
      );
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to run ${connectorId}.`);
    } finally {
      setRunningConnector(null);
    }
  }

  async function handleReviewDecision(
    candidateId: string,
    action: 'APPROVE_AND_INGEST' | 'REJECT' | 'FLAG_FOR_CORRECTION'
  ) {
    setReviewingId(candidateId);
    setActionMessage(null);
    setError(null);
    const customNote = (reviewNotesById[candidateId] || '').trim();
    const defaultReason =
      customNote.length >= 3
        ? customNote
        : action === 'APPROVE_AND_INGEST'
          ? 'Verified against official public source document & SHA-256 hash; approved for staging context ingestion.'
          : action === 'REJECT'
            ? 'Rejected during Admin provenance verification.'
            : 'Flagged for human verification / correction before ingestion.';
    try {
      const res = await fetch('/api/admin/research-lab/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidateId, action, reason: defaultReason }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Review decision failed.');
      setActionMessage(
        `Decision recorded: ${json.decision.previousStatus} -> ${json.decision.newStatus} (Audit ID: ${json.decision.auditLogId})`
      );
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to apply review decision.');
    } finally {
      setReviewingId(null);
    }
  }

  const stage4e = data?.stage4e;
  const filteredQueue = (stage4e?.reviewQueue || []).filter((item) =>
    statusFilter === 'ALL' ? true : item.reviewStatus === statusFilter
  );

  return (
    <div className="space-y-6">
      <ExecutiveBanner
        eyebrow="PROVENTA · Stage 4E/5 Live Public Data Extraction & Research Lab"
        title="Operational Research, Live Connector & Human-Review Governance"
        description="Displays genuine live retrieval metrics, SHA-256 document provenance, and immutable Admin review state. Zero fabricated numbers or silent auto-ingestion."
        badges={<StatusBadge tone="accent">Evidence Gated</StatusBadge>}
        actions={
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111722] hover:bg-[#161E2B] text-[#C8A96E] text-xs font-semibold uppercase tracking-wider rounded-[3px] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Telemetry</span>
          </button>
        }
      />

      {error && (
        <div className="bg-[#B44343]/10 border border-[#B44343]/30 rounded-[4px] text-rose-300 p-4 text-xs font-medium">
          {error}
        </div>
      )}

      {actionMessage && (
        <div className="bg-[#28734D]/10 border border-[#28734D]/30 rounded-[4px] text-emerald-300 p-4 text-xs font-medium">
          {actionMessage}
        </div>
      )}

      {data && (
        <>
          {/* Top KPI Strip — Strictly Real Database Counts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricDisplay
              label="Retrieved Public Docs"
              value={stage4e?.funnel.retrieved ?? 0}
              subtext={`${stage4e?.funnel.validated ?? 0} validated · ${stage4e?.funnel.ingested ?? 0} approved/ingested`}
              accent="forest"
              badge={<FileSearch className="w-4 h-4 text-[#C8A96E]" />}
            />
            <MetricDisplay
              label="Verified Transactions (AVM)"
              value={`${data.avmReadiness.verifiedRegisteredTransactions} / ${data.avmReadiness.minimumRequiredTransactions}`}
              subtext={`AVM Mode: ${data.avmReadiness.mode}`}
              accent="brass"
              badge={<Database className="w-4 h-4 text-[#C8A96E]" />}
            />
            <MetricDisplay
              label="Construction Benchmarks"
              value={`${data.constructionCatalog.domainsWithPublishedCpwdSchedules ?? 0} / ${data.constructionCatalog.totalDomains}`}
              subtext={`CPWD schedules ingested · ${data.constructionCatalog.domainsWithVerifiedLabData} lab-tested`}
              accent="success"
              badge={<Layers className="w-4 h-4 text-emerald-300" />}
            />
            <MetricDisplay
              label="Malware Scanner & Uploads"
              value={data.malwareScanner.scannerOperational ? 'OPERATIONAL' : 'FAIL-CLOSED'}
              subtext={`Valuation=${String(data.malwareScanner.valuationUploadsEnabled)}, Risk=${String(data.malwareScanner.riskUploadsEnabled)}`}
              accent={data.malwareScanner.scannerOperational ? 'success' : 'warning'}
              badge={
                data.malwareScanner.scannerOperational ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-300" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-300" />
                )
              }
            />
          </div>

          {/* 7-Stage Extraction & Review Funnel */}
          {stage4e && (
            <InstitutionalCard className="overflow-hidden border-t-2 border-t-[#C8A96E]">
              <InstitutionalCardHeader className="bg-[#0A0E14]/70">
                <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-[#F4EFE6]">
                  Live 7-Stage Extraction &amp; Human-Review Funnel
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                  <StatusBadge tone="danger">Rejected: {stage4e.funnel.rejected}</StatusBadge>
                  <StatusBadge tone="warning">Flagged: {stage4e.funnel.flaggedForCorrection}</StatusBadge>
                  <StatusBadge tone="neutral">DLQ: {stage4e.funnel.deadLetter}</StatusBadge>
                </div>
              </InstitutionalCardHeader>
              <InstitutionalCardContent>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                  {[
                    { label: '1. Discovered', value: stage4e.funnel.discovered },
                    { label: '2. Retrieved', value: stage4e.funnel.retrieved },
                    { label: '3. Parsed', value: stage4e.funnel.parsed },
                    { label: '4. Validated', value: stage4e.funnel.validated },
                    { label: '5. Human Review', value: stage4e.funnel.humanReview },
                    { label: '6. Approved', value: stage4e.funnel.approved },
                    { label: '7. Ingested', value: stage4e.funnel.ingested },
                  ].map((step) => (
                    <div
                      key={step.label}
                      className="bg-[#0A0E14] border border-[#1E2736] border-t-2 border-t-[#C8A96E] rounded-[3px] p-3"
                    >
                      <p className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#C4BCB0]">
                        {step.label}
                      </p>
                      <p className="text-xl font-bold font-mono text-[#F4EFE6] mt-1 tabular-nums">
                        {step.value}
                      </p>
                    </div>
                  ))}
                </div>
              </InstitutionalCardContent>
            </InstitutionalCard>
          )}

          {/* Stage 4E/5 Public Connectors Health & Trigger Panel */}
          {stage4e && (
            <InstitutionalCard className="overflow-hidden">
              <InstitutionalCardHeader className="bg-[#0A0E14]/70">
                <div>
                  <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-[#F4EFE6]">
                    Stage 4E/5 Live Public Extraction Connectors ({stage4e.connectors.length} Categories)
                  </h2>
                  <p className="text-[11px] text-[#C4BCB0] mt-0.5">
                    SSRF + Redirect Allowlist + SHA-256 Enforced
                  </p>
                </div>
              </InstitutionalCardHeader>
              <InstitutionalCardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {stage4e.connectors.map((c) => (
                    <div
                      key={c.connectorId}
                      className="border border-[#1E2736] border-l-2 border-l-[#C8A96E] bg-[#0A0E14] rounded-[4px] p-4 flex flex-col justify-between gap-3 overflow-hidden"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-mono font-bold text-[#F4EFE6]">
                            {c.connectorId}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 border rounded-[2px] shrink-0 ${statusPillClass(
                              c.healthStatus,
                            )}`}
                          >
                            {c.healthStatus}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-[#F4EFE6] leading-snug">
                          {c.displayName}
                        </p>
                        <p className="text-[10px] font-mono text-[#C4BCB0] break-words">
                          {c.datasetClass}
                        </p>
                        <div className="grid grid-cols-4 gap-1.5 text-[10px] font-mono text-[#C4BCB0] pt-2 border-t border-[#1E2736]">
                          <div>
                            Docs: <strong className="text-[#F4EFE6]">{c.documentsRetrieved}</strong>
                          </div>
                          <div>
                            Review: <strong className="text-[#F4EFE6]">{c.humanReviewCount}</strong>
                          </div>
                          <div>
                            Ingested: <strong className="text-emerald-300">{c.ingestedCount}</strong>
                          </div>
                          <div>
                            DLQ: <strong className="text-[#F4EFE6]">{c.deadLetterCount}</strong>
                          </div>
                        </div>
                        {c.blockerReason && (
                          <div className="text-[10px] font-mono text-rose-300 bg-[#B44343]/10 border border-[#B44343]/25 rounded-[3px] p-2 leading-relaxed break-words overflow-hidden">
                            {c.blockerReason}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRunConnector(c.connectorId)}
                        disabled={runningConnector !== null}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#C8A96E] text-[#0A0E14] text-[11px] font-semibold uppercase tracking-wider rounded-[3px] hover:bg-[#D9BC84] disabled:opacity-50 cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        <span>{runningConnector === c.connectorId ? 'Running...' : 'Run Live'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </InstitutionalCardContent>
            </InstitutionalCard>
          )}

          {/* Human-Review & Ingested Observations Queue */}
          {stage4e && (
            <div className="bg-[#111722] border border-[#1E2736] overflow-x-auto">
              <div className="p-4 border-b border-[#1E2736] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#F4EFE6]">
                    Human-Review &amp; Ingested Observations Queue ({filteredQueue.length})
                  </h2>
                  <p className="text-[11px] text-[#C4BCB0]">
                    Every extracted record enters HUMAN_REVIEW first. Admin approval creates an immutable audit trail.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-[11px]">
                  {['ALL', 'HUMAN_REVIEW', 'INGESTED', 'FLAGGED_FOR_CORRECTION', 'REJECTED'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-2.5 py-1 border font-mono text-[10px] ${
                        statusFilter === st
                          ? 'bg-[#C8A96E] text-[#0A0E14] border-[#C8A96E]'
                          : 'bg-[#0A0E14] text-[#C4BCB0] border-[#1E2736]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
              {filteredQueue.length === 0 ? (
                <p className="p-6 text-xs text-[#C4BCB0]">
                  No observations currently in this queue state (genuine count: 0).
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0A0E14] text-[#C4BCB0] uppercase text-[10px] tracking-wider border-b border-[#1E2736]">
                    <tr>
                      <th className="py-2.5 px-4">Connector</th>
                      <th className="py-2.5 px-4">Extracted Observation</th>
                      <th className="py-2.5 px-4">Provenance &amp; SHA-256</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Admin Review Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2736]">
                    {filteredQueue.map((item) => (
                      <React.Fragment key={item.id}>
                        <tr className="hover:bg-[#161E2B]">
                          <td className="py-2.5 px-4 font-mono text-[11px] font-semibold text-[#C8A96E]">
                            {item.connectorId}
                            <div className="text-[10px] font-normal text-[#C4BCB0]">v{item.versionCount}</div>
                          </td>
                          <td className="py-2.5 px-4">
                            <button
                              type="button"
                              onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                              className="text-left font-semibold text-[#F4EFE6] hover:underline"
                            >
                              {item.title}
                            </button>
                            <div className="text-[11px] text-[#C4BCB0]">
                              {item.localityOrRegion || '—'} · {item.districtOrState || '—'}
                            </div>
                            <span className="inline-block mt-1 font-mono text-[9px] px-1.5 py-0.5 bg-[#0D131D] border border-[#1E2736] text-[#C8A96E]">
                              {boundaryWarningPill(item)}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[10px] text-[#C4BCB0]">
                            {item.documentSha256 ? `${item.documentSha256.slice(0, 16)}...` : '—'}
                            {item.sourceDocumentUrl && (
                              <div>
                                <a
                                  href={item.sourceDocumentUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[#C8A96E] hover:underline"
                                >
                                  <span>Source</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className={`inline-block font-mono text-[10px] px-2 py-0.5 border ${statusPillClass(item.reviewStatus)}`}>
                              {item.reviewStatus}
                            </span>
                            {item.reviewerNotes && (
                              <p className="text-[10px] text-[#C4BCB0] mt-1 max-w-[200px] truncate">{item.reviewerNotes}</p>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="space-y-1.5">
                              <input
                                type="text"
                                value={reviewNotesById[item.id] ?? ''}
                                onChange={(e) =>
                                  setReviewNotesById((prev) => ({ ...prev, [item.id]: e.target.value }))
                                }
                                placeholder="Reviewer rationale (optional)..."
                                className="w-full min-w-[160px] px-2 py-1 text-[10px] border border-[#1E2736] bg-[#111722] text-[#F4EFE6]"
                              />
                              <div className="flex flex-wrap items-center gap-1.5">
                              {item.reviewStatus !== 'INGESTED' && (
                                <button
                                  type="button"
                                  disabled={reviewingId === item.id}
                                  onClick={() => handleReviewDecision(item.id, 'APPROVE_AND_INGEST')}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] hover:bg-[#D1FAE5]"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Approve</span>
                                </button>
                              )}
                              {item.reviewStatus !== 'FLAGGED_FOR_CORRECTION' && (
                                <button
                                  type="button"
                                  disabled={reviewingId === item.id}
                                  onClick={() => handleReviewDecision(item.id, 'FLAG_FOR_CORRECTION')}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold bg-amber-950/35 border border-[#C8A96E]/40 text-amber-300 hover:bg-[#FEF3C7]"
                                >
                                  <Flag className="w-3 h-3" />
                                  <span>Flag</span>
                                </button>
                              )}
                              {item.reviewStatus !== 'REJECTED' && (
                                <button
                                  type="button"
                                  disabled={reviewingId === item.id}
                                  onClick={() => handleReviewDecision(item.id, 'REJECT')}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] hover:bg-[#FEE2E2]"
                                >
                                  <XCircle className="w-3 h-3" />
                                  <span>Reject</span>
                                </button>
                              )}
                              </div>
                            </div>
                          </td>
                        </tr>
                        {expandedId === item.id && (
                          <tr className="bg-[#0A0E14]">
                            <td colSpan={5} className="p-4">
                              <pre className="text-[11px] font-mono bg-[#111722] border border-[#1E2736] p-3 overflow-x-auto text-[#F4EFE6]">
                                {JSON.stringify(item.observation, null, 2)}
                              </pre>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Retrieved Source Documents & Immutable Audit Trail */}
          {stage4e && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-[#111722] border border-[#1E2736] p-4 space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#F4EFE6]">
                  Retrieved Source Documents ({stage4e.recentDocuments.length})
                </h2>
                {stage4e.recentDocuments.length === 0 ? (
                  <p className="text-xs text-[#C4BCB0]">No documents retrieved yet (count: 0).</p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                    {stage4e.recentDocuments.map((doc) => (
                      <div key={doc.id} className="p-2.5 bg-[#0A0E14] border border-[#1E2736] space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#F4EFE6] truncate">{doc.title}</span>
                          <span className={`font-mono text-[10px] px-1.5 py-0.5 border ${statusPillClass(doc.verifiedStatus)}`}>
                            {doc.verifiedStatus}
                          </span>
                        </div>
                        <p className="font-mono text-[10px] text-[#C4BCB0] break-all">
                          SHA-256: {doc.checksumSha256 || '—'}
                        </p>
                        <p className="text-[10px] text-[#C4BCB0] truncate">
                          {doc.mimeType || 'unknown'} · {doc.fileSize || '0 bytes'} · {doc.fileUrl}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-[#111722] border border-[#1E2736] p-4 space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#F4EFE6]">
                  Immutable Audit Trail &amp; Dead-Letter Queue ({stage4e.recentAuditTrail.length})
                </h2>
                {stage4e.deadLetters.length > 0 && (
                  <div className="p-2.5 bg-[#FEF2F2] border border-[#FECACA] space-y-1 text-[11px] text-[#991B1B]">
                    <p className="font-semibold">Dead-Letter / Failed Extractions ({stage4e.deadLetters.length})</p>
                    {stage4e.deadLetters.slice(0, 4).map((dl, idx) => (
                      <p key={idx} className="font-mono text-[10px]">
                        [{dl.connectorCode}] {dl.errorCode}: {dl.url}
                      </p>
                    ))}
                  </div>
                )}
                {stage4e.recentAuditTrail.length === 0 ? (
                  <p className="text-xs text-[#C4BCB0]">No Stage 4E audit records yet (count: 0).</p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                    {stage4e.recentAuditTrail.map((a) => (
                      <div key={a.id} className="p-2.5 bg-[#0A0E14] border border-[#1E2736] space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] font-semibold text-[#C8A96E]">{a.action}</span>
                          <span className="text-[10px] text-[#C4BCB0]">{a.createdAtIso}</span>
                        </div>
                        <p className="text-[11px] text-[#F4EFE6]">{a.changeSummary}</p>
                        {a.reason && <p className="text-[10px] text-[#C4BCB0]">Reason: {a.reason}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Bounded Research Agent Diagnostics */}
          <div className="bg-[#111722] border border-[#1E2736] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#C8A96E]" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#F4EFE6]">
                  Bounded Research Agent Diagnostics ({data.researchAgent.agentVersion})
                </h2>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 bg-[#0D131D] border border-[#1E2736] text-[#C8A96E]">
                SELF-APPROVAL PERMANENTLY DISABLED
              </span>
            </div>
            <p className="text-xs text-[#C4BCB0]">{data.researchAgent.traceableSummary}</p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-[#0A0E14] border border-[#1E2736] space-y-1.5">
                <p className="font-semibold text-[#F4EFE6] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#C8A96E]" />
                  <span>Identified Knowledge Gaps</span>
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[#C4BCB0]">
                  {data.researchAgent.identifiedKnowledgeGaps.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3 bg-[#0A0E14] border border-[#1E2736] space-y-1.5">
                <p className="font-semibold text-[#F4EFE6]">Proposed Lawful Connectors (Policy Review Queue)</p>
                <ul className="space-y-1.5 text-[#C4BCB0]">
                  {data.researchAgent.connectorProposals.map((p) => (
                    <li key={p.proposalId} className="flex items-center justify-between gap-2">
                      <span>{p.title}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 bg-amber-950/35 border border-[#C8A96E]/40 text-amber-300">
                        {p.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Source Registry & Access-Policy Matrix */}
          <div className="bg-[#111722] border border-[#1E2736] overflow-x-auto">
            <div className="p-4 border-b border-[#1E2736] flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#F4EFE6]">
                Public Source Discovery &amp; Access-Policy Matrix ({data.sources.length} Sources)
              </h2>
              <span className="text-[11px] text-[#C4BCB0]">{data.dbTelemetryNote}</span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0A0E14] text-[#C4BCB0] uppercase text-[10px] tracking-wider border-b border-[#1E2736]">
                <tr>
                  <th className="py-2.5 px-4">Source</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Access Class</th>
                  <th className="py-2.5 px-4">Policy Decision</th>
                  <th className="py-2.5 px-4">Governance Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2736]">
                {data.sources.map((s) => (
                  <tr key={s.sourceId} className="hover:bg-[#161E2B]">
                    <td className="py-2.5 px-4 font-semibold text-[#F4EFE6]">{s.name}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-[#C4BCB0]">{s.category}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-[#C4BCB0]">{s.accessClass}</td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`inline-block font-mono text-[10px] px-2 py-0.5 border ${
                          s.policy.decision === 'PERMITTED_COLLECTION'
                            ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                            : s.policy.decision === 'REVIEW_REQUIRED'
                              ? 'bg-amber-950/35 border-[#C8A96E]/40 text-amber-300'
                              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                        }`}
                      >
                        {s.policy.decision}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-[#C4BCB0] max-w-md">{s.policy.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
