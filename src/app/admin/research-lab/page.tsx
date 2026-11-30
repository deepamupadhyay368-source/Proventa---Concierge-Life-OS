'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Database,
  FileSearch,
  Layers,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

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
  constructionCatalog: {
    totalDomains: number;
    domainsWithVerifiedLabData: number;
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

export default function AdminResearchLabPage() {
  const [data, setData] = useState<ResearchLabOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#202B38] p-6 lg:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E8EBEF] pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A58A61]">
            PROVENTA · Autonomous Public Data Intelligence &amp; Research Lab
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#202B38] mt-1">
            Operational Research &amp; Evidence Governance Dashboard
          </h1>
          <p className="text-xs text-[#697586] mt-1">
            Displays verified source inventory, real database counts, and bounded agent diagnostics. Zero fabricated metrics or simulated live activity.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#29465F] text-[#FFFFFF] text-xs font-semibold uppercase tracking-wider rounded-xs hover:bg-[#1E3549] disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Telemetry</span>
        </button>
      </div>

      {error && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] p-4 text-xs font-medium">
          {error}
        </div>
      )}

      {data && (
        <>
          {/* Top KPI Strip — Strictly Real Numbers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-4 space-y-1">
              <div className="flex items-center justify-between text-[#697586] text-[11px] uppercase tracking-wider">
                <span>Sources Discovered</span>
                <FileSearch className="w-4 h-4 text-[#29465F]" />
              </div>
              <p className="text-2xl font-bold font-mono">{data.sourceMetrics.sourcesDiscovered}</p>
              <p className="text-[11px] text-[#697586]">
                {data.sourceMetrics.sourcesPermittedForCollection} permitted · {data.sourceMetrics.sourcesRequiringReview} review · {data.sourceMetrics.sourcesBlockedByAccessControl} blocked
              </p>
            </div>

            <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-4 space-y-1">
              <div className="flex items-center justify-between text-[#697586] text-[11px] uppercase tracking-wider">
                <span>Verified Transactions</span>
                <Database className="w-4 h-4 text-[#29465F]" />
              </div>
              <p className="text-2xl font-bold font-mono">
                {data.avmReadiness.verifiedRegisteredTransactions} / {data.avmReadiness.minimumRequiredTransactions}
              </p>
              <p className="text-[11px] text-[#697586]">
                AVM Mode: <span className="font-semibold text-[#29465F]">{data.avmReadiness.mode}</span>
              </p>
            </div>

            <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-4 space-y-1">
              <div className="flex items-center justify-between text-[#697586] text-[11px] uppercase tracking-wider">
                <span>Construction Domains</span>
                <Layers className="w-4 h-4 text-[#29465F]" />
              </div>
              <p className="text-2xl font-bold font-mono">
                {data.constructionCatalog.domainsWithVerifiedLabData} / {data.constructionCatalog.totalDomains}
              </p>
              <p className="text-[11px] text-[#697586]">
                Independently lab-tested systems vs catalogued domains
              </p>
            </div>

            <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-4 space-y-1">
              <div className="flex items-center justify-between text-[#697586] text-[11px] uppercase tracking-wider">
                <span>Malware Scanner &amp; Uploads</span>
                {data.malwareScanner.scannerOperational ? (
                  <ShieldCheck className="w-4 h-4 text-[#166534]" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-[#92400E]" />
                )}
              </div>
              <p className="text-sm font-bold text-[#202B38]">
                {data.malwareScanner.scannerOperational ? 'OPERATIONAL' : 'FAIL-CLOSED (UNPROVISIONED)'}
              </p>
              <p className="text-[11px] text-[#697586]">
                Uploads disabled: Valuation={String(data.malwareScanner.valuationUploadsEnabled)}, Risk={String(data.malwareScanner.riskUploadsEnabled)}
              </p>
            </div>
          </div>

          {/* Bounded Research Agent Diagnostics */}
          <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#29465F]" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#202B38]">
                  Bounded Research Agent Diagnostics ({data.researchAgent.agentVersion})
                </h2>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 bg-[#F3F5F7] border border-[#E8EBEF] text-[#29465F]">
                SELF-APPROVAL PERMANENTLY DISABLED
              </span>
            </div>
            <p className="text-xs text-[#4B5563]">{data.researchAgent.traceableSummary}</p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-[#F7F8FA] border border-[#E8EBEF] space-y-1.5">
                <p className="font-semibold text-[#202B38] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#A58A61]" />
                  <span>Identified Knowledge Gaps</span>
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[#4B5563]">
                  {data.researchAgent.identifiedKnowledgeGaps.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3 bg-[#F7F8FA] border border-[#E8EBEF] space-y-1.5">
                <p className="font-semibold text-[#202B38]">Proposed Lawful Connectors (Policy Review Queue)</p>
                <ul className="space-y-1.5 text-[#4B5563]">
                  {data.researchAgent.connectorProposals.map((p) => (
                    <li key={p.proposalId} className="flex items-center justify-between gap-2">
                      <span>{p.title}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E]">
                        {p.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Source Registry & Access-Policy Matrix */}
          <div className="bg-[#FFFFFF] border border-[#E8EBEF] overflow-x-auto">
            <div className="p-4 border-b border-[#E8EBEF] flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#202B38]">
                Public Source Discovery &amp; Access-Policy Matrix ({data.sources.length} Sources)
              </h2>
              <span className="text-[11px] text-[#697586]">{data.dbTelemetryNote}</span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F8FA] text-[#697586] uppercase text-[10px] tracking-wider border-b border-[#E8EBEF]">
                <tr>
                  <th className="py-2.5 px-4">Source</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Access Class</th>
                  <th className="py-2.5 px-4">Policy Decision</th>
                  <th className="py-2.5 px-4">Governance Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EBEF]">
                {data.sources.map((s) => (
                  <tr key={s.sourceId} className="hover:bg-[#F7F8FA]">
                    <td className="py-2.5 px-4 font-semibold text-[#202B38]">{s.name}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-[#4B5563]">{s.category}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-[#4B5563]">{s.accessClass}</td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-semibold border ${
                          s.policy.decision === 'PERMITTED_COLLECTION'
                            ? 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]'
                            : s.policy.decision === 'REVIEW_REQUIRED'
                              ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                              : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                        }`}
                      >
                        {s.policy.decision}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-[#697586]">{s.policy.reason}</td>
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
