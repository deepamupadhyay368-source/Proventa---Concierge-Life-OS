'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck, Database, FileSpreadsheet, AlertTriangle, RefreshCw, CheckCircle2 } from 'lucide-react';

type Tab = 'OVERVIEW' | 'SOURCES' | 'IMPORTS' | 'REVIEW' | 'PROMOTERS' | 'AUDIT';

export default function AdminGujReraPage() {
  const [tab, setTab] = useState<Tab>('OVERVIEW');
  const [overview, setOverview] = useState<any>(null);
  const [batches, setBatches] = useState<any[]>([]);
  const [review, setReview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [importFormat, setImportFormat] = useState<'CSV' | 'JSON'>('JSON');
  const [sourceCode, setSourceCode] = useState('GUJRERA_ADMIN_DOCUMENT_IMPORT');
  const [rawContent, setRawContent] = useState(
    '[{"reraNumber":"PR/GJ/AHMEDABAD/TEST/001","projectName":"Sample Disclosure (Do Not Publish)","promoterName":"Sample Promoter LLP","district":"Ahmedabad","locality":"Bopal"}]'
  );

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [ovR, imR, rvR] = await Promise.all([
        fetch('/api/admin/gujrera/overview'),
        fetch('/api/admin/gujrera/imports'),
        fetch('/api/admin/gujrera/review'),
      ]);
      const [ovJ, imJ, rvJ] = await Promise.all([ovR.json(), imR.json(), rvR.json()]);
      if (!ovR.ok) throw new Error(ovJ.error || 'Failed to load overview');
      setOverview(ovJ);
      setBatches(imJ.batches || []);
      setReview(rvJ);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handlePreviewImport() {
    setNotice(null);
    setError(null);
    const res = await fetch('/api/admin/gujrera/imports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'PREVIEW', sourceCode, inputFormat: importFormat, rawContent }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Preview failed');
      return;
    }
    setNotice(`Batch ${json.batch?.batchCode} previewed (${json.idempotentReplay ? 'idempotent replay' : 'new'}).`);
    await loadAll();
  }

  async function handleCommitBatch(batchId: string, retry = false) {
    setNotice(null);
    setError(null);
    const res = await fetch('/api/admin/gujrera/imports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: retry ? 'RETRY_FAILED' : 'COMMIT', batchId }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Commit failed');
      return;
    }
    setNotice(`Batch committed: ${json.committedNew} new, ${json.amendedExisting} amended, ${json.skippedReview} queued/skipped, ${json.failedCommit} failed.`);
    await loadAll();
  }

  async function handleResolveItem(itemId: string, decision: 'REJECT' | 'APPROVE_FOR_COMMIT') {
    const res = await fetch('/api/admin/gujrera/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'RESOLVE_ITEM', itemId, decision }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Review action failed');
      return;
    }
    setNotice(`Item updated (${decision}).`);
    await loadAll();
  }

  const cov = overview?.coverage;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DDE2DB] pb-4">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#173C32] font-bold">
            Stage E.1 · Statewide-Ready Gujarat Regulatory Intelligence
          </span>
          <h1 className="font-editorial text-2xl font-bold text-[#263238]">
            GujRERA Intelligence Database Governance
          </h1>
          <p className="text-xs text-[#68736D] mt-1">
            Ahmedabad &amp; Gandhinagar first · Rights-enforced imports · Human review required before publication · Zero automated CAPTCHA bypass.
          </p>
        </div>
        <button
          onClick={() => void loadAll()}
          className="px-3.5 py-2 bg-[#EEF0EA] border border-[#DDE2DB] text-[#263238] text-xs font-mono font-semibold flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-mono flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-300 text-rose-900 text-xs font-mono flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#DDE2DB] pb-2">
        {(['OVERVIEW', 'SOURCES', 'IMPORTS', 'REVIEW', 'PROMOTERS', 'AUDIT'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 text-[11px] font-mono font-semibold border ${
              tab === t ? 'bg-[#173C32] text-white border-[#173C32]' : 'bg-white text-[#68736D] border-[#DDE2DB]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'OVERVIEW' && cov && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ['Total GJ Projects', cov.totalProjects],
              ['Published Publicly', cov.publishedProjects],
              ['Ahmedabad', cov.ahmedabadProjects],
              ['Gandhinagar', cov.gandhinagarProjects],
              ['Other GJ Districts', cov.otherGujaratProjects],
              ['Ambiguous / Review Geo', cov.ambiguousGeoProjects],
              ['Promoters (GJ)', cov.totalDevelopers],
              ['Disclosures / Events', `${cov.totalDisclosures} / ${cov.totalRegulatoryEvents}`],
              ['Pending Review Items', cov.pendingReviewItems],
              ['Failed Import Batches', cov.failedBatches],
            ].map(([label, val]) => (
              <div key={String(label)} className="bg-white border border-[#DDE2DB] p-4">
                <div className="text-[10px] font-mono uppercase text-[#68736D]">{label}</div>
                <div className="text-xl font-bold font-mono text-[#263238] mt-1">{val}</div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#DDE2DB] overflow-x-auto">
            <div className="px-4 py-2.5 bg-[#EEF0EA] border-b border-[#DDE2DB] text-xs font-mono font-bold text-[#263238]">
              Recent GujRERA Project Records
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#DDE2DB] font-mono text-[#68736D]">
                  <th className="p-3">Project</th>
                  <th className="p-3">RERA No</th>
                  <th className="p-3">District / Geo</th>
                  <th className="p-3">Rights</th>
                  <th className="p-3">Publication</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE2DB]/60">
                {(overview?.recentProjects || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-[#68736D] font-mono">
                      No GujRERA project records imported yet. Use the IMPORTS tab for authorised CSV/JSON preview.
                    </td>
                  </tr>
                ) : (
                  overview.recentProjects.map((p: any) => (
                    <tr key={p.id}>
                      <td className="p-3 font-semibold text-[#263238]">{p.name}</td>
                      <td className="p-3 font-mono">{p.reraNumber || '—'}</td>
                      <td className="p-3 font-mono">{p.district || 'UNSPECIFIED'} ({p.geoResolutionStatus})</td>
                      <td className="p-3 font-mono text-[10px]">{p.rightsClassification}</td>
                      <td className="p-3 font-mono text-[10px]">{p.publicationStatus} / {p.verificationBadge}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'SOURCES' && (
        <div className="bg-white border border-[#DDE2DB] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#EEF0EA] border-b border-[#DDE2DB] font-mono">
                <th className="p-3">Source Code</th>
                <th className="p-3">Method</th>
                <th className="p-3">Rights</th>
                <th className="p-3">ML Rights</th>
                <th className="p-3">Rate Policy</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE2DB]/60">
              {(overview?.sources || []).map((s: any) => (
                <tr key={s.id}>
                  <td className="p-3 font-mono font-semibold text-[#263238]">{s.sourceCode}</td>
                  <td className="p-3 font-mono">{s.permittedAcquisitionMethod}</td>
                  <td className="p-3 font-mono">{s.rightsClassification}</td>
                  <td className="p-3 font-mono">{s.mlRightsStatus}</td>
                  <td className="p-3 font-mono text-[10px]">{s.retrievalFrequencyPolicy}</td>
                  <td className="p-3 font-mono text-[10px]">{s.operationalStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'IMPORTS' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#DDE2DB] p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#263238]">
              <FileSpreadsheet className="w-4 h-4 text-[#173C32]" />
              Admin-Assisted Authorised Import Preview
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select value={sourceCode} onChange={(e) => setSourceCode(e.target.value)} className="border border-[#DDE2DB] p-2 text-xs font-mono">
                <option value="GUJRERA_ADMIN_DOCUMENT_IMPORT">GUJRERA_ADMIN_DOCUMENT_IMPORT</option>
                <option value="GUJRERA_PORTAL_PUBLIC">GUJRERA_PORTAL_PUBLIC</option>
                <option value="GUJRERA_LICENSED_PARTNER_FEED">GUJRERA_LICENSED_PARTNER_FEED (Blocked UNKNOWN)</option>
              </select>
              <select value={importFormat} onChange={(e) => setImportFormat(e.target.value as 'CSV' | 'JSON')} className="border border-[#DDE2DB] p-2 text-xs font-mono">
                <option value="JSON">JSON</option>
                <option value="CSV">CSV</option>
              </select>
            </div>
            <textarea
              value={rawContent}
              onChange={(e) => setRawContent(e.target.value)}
              rows={5}
              className="w-full border border-[#DDE2DB] p-2 text-xs font-mono"
            />
            <button onClick={() => void handlePreviewImport()} className="px-4 py-2 bg-[#173C32] text-white text-xs font-mono font-semibold">
              Preview Import Batch
            </button>
          </div>

          <div className="bg-white border border-[#DDE2DB] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#EEF0EA] border-b border-[#DDE2DB] font-mono">
                  <th className="p-3">Batch Code</th>
                  <th className="p-3">Source</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Counts (V/D/G/F)</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE2DB]/60">
                {batches.length === 0 ? (
                  <tr><td colSpan={5} className="p-6 text-center text-[#68736D] font-mono">No import batches recorded yet.</td></tr>
                ) : (
                  batches.map((b) => (
                    <tr key={b.id}>
                      <td className="p-3 font-mono font-semibold">{b.batchCode}</td>
                      <td className="p-3 font-mono">{b.sourceCode}</td>
                      <td className="p-3 font-mono">{b.status}</td>
                      <td className="p-3 font-mono">{b.validRecords}/{b.duplicateRecords}/{b.ambiguousGeoRecords}/{b.failedRecords}</td>
                      <td className="p-3 text-right space-x-2">
                        {b.status === 'PREVIEWED' && (
                          <button onClick={() => void handleCommitBatch(b.id)} className="px-2.5 py-1 bg-[#173C32] text-white text-[10px] font-mono">Approve &amp; Commit</button>
                        )}
                        {(b.status === 'FAILED' || b.status === 'PARTIAL_FAILURE') && (
                          <button onClick={() => void handleCommitBatch(b.id, true)} className="px-2.5 py-1 bg-amber-700 text-white text-[10px] font-mono">Retry Failed</button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'REVIEW' && (
        <div className="bg-white border border-[#DDE2DB] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#EEF0EA] border-b border-[#DDE2DB] font-mono">
                <th className="p-3">RERA No</th>
                <th className="p-3">Project</th>
                <th className="p-3">District / Locality</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE2DB]/60">
              {(review?.items || []).length === 0 ? (
                <tr><td colSpan={5} className="p-6 text-center text-[#68736D] font-mono">Review queue is empty.</td></tr>
              ) : (
                review.items.map((it: any) => (
                  <tr key={it.id}>
                    <td className="p-3 font-mono">{it.normalizedReraNumber || it.rawReraNumber || 'INVALID'}</td>
                    <td className="p-3">{it.rawProjectName || '—'}</td>
                    <td className="p-3 font-mono">{it.rawDistrict || 'UNSPECIFIED'} / {it.rawLocality || '—'}</td>
                    <td className="p-3 font-mono">{it.itemStatus}</td>
                    <td className="p-3 text-right space-x-2">
                      <button onClick={() => void handleResolveItem(it.id, 'APPROVE_FOR_COMMIT')} className="px-2 py-1 bg-[#173C32] text-white text-[10px] font-mono">Mark Ready</button>
                      <button onClick={() => void handleResolveItem(it.id, 'REJECT')} className="px-2 py-1 bg-rose-700 text-white text-[10px] font-mono">Reject</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'PROMOTERS' && (
        <div className="bg-white border border-[#DDE2DB] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#EEF0EA] border-b border-[#DDE2DB] font-mono">
                <th className="p-3">Promoter / Legal Entity</th>
                <th className="p-3">Normalized Key</th>
                <th className="p-3">Projects</th>
                <th className="p-3">Snapshots</th>
                <th className="p-3">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE2DB]/60">
              {(overview?.recentDevelopers || []).length === 0 ? (
                <tr><td colSpan={5} className="p-6 text-center text-[#68736D] font-mono">No promoter records yet.</td></tr>
              ) : (
                overview.recentDevelopers.map((d: any) => (
                  <tr key={d.id}>
                    <td className="p-3 font-semibold">{d.legalEntityName || d.name}</td>
                    <td className="p-3 font-mono text-[10px]">{d.normalizedNameKey || '—'}</td>
                    <td className="p-3 font-mono">{d._count?.projects ?? 0}</td>
                    <td className="p-3 font-mono">{d._count?.historicalSnapshots ?? 0}</td>
                    <td className="p-3 font-mono">{d.verificationStatus}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'AUDIT' && (
        <div className="bg-white border border-[#DDE2DB] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#EEF0EA] border-b border-[#DDE2DB] font-mono">
                <th className="p-3">Time</th>
                <th className="p-3">Entity</th>
                <th className="p-3">Action</th>
                <th className="p-3">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE2DB]/60">
              {(overview?.recentAuditLogs || []).length === 0 ? (
                <tr><td colSpan={4} className="p-6 text-center text-[#68736D] font-mono">No GujRERA audit events yet.</td></tr>
              ) : (
                overview.recentAuditLogs.map((a: any) => (
                  <tr key={a.id}>
                    <td className="p-3 font-mono text-[10px]">{new Date(a.createdAt).toISOString()}</td>
                    <td className="p-3 font-mono">{a.entityType}:{String(a.entityId).slice(0, 10)}</td>
                    <td className="p-3 font-mono font-semibold">{a.action}</td>
                    <td className="p-3 font-mono text-[10px]">{a.actorUserId || 'SYSTEM'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="p-3 bg-[#EEF0EA]/60 border border-[#DDE2DB] text-[11px] font-mono text-[#68736D] flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-[#173C32] shrink-0" />
        <span>
          GujRERA disclosures never replace verified registered sale deeds, never assert live escrow balances, and never auto-infer promoter fraud or distress. Binary uploads remain fail-closed (HTTP 503).
        </span>
      </div>
    </div>
  );
}
