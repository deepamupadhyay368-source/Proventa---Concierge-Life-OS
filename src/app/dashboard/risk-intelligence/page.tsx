'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  FileText,
  Scale,
  Landmark,
  Building2,
  Plus,
  Upload,
  Play,
  Bell,
  History,
  CheckCircle2,
  Database,
  Download,
} from 'lucide-react';
import { RISK_LEGAL_DISCLAIMER } from '@/lib/risk-intelligence/types';

type TabKey =
  | 'dashboard'
  | 'new'
  | 'title'
  | 'litigation'
  | 'rera'
  | 'financial'
  | 'promoter'
  | 'reports'
  | 'monitoring'
  | 'history';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'dashboard', label: 'Investigation Dashboard' },
  { key: 'new', label: 'New Investigation' },
  { key: 'title', label: 'Title & Land' },
  { key: 'litigation', label: 'Litigation Intelligence' },
  { key: 'rera', label: 'RERA Compliance' },
  { key: 'financial', label: 'Financial Anomaly' },
  { key: 'promoter', label: 'Builder Intelligence' },
  { key: 'reports', label: 'Risk Reports' },
  { key: 'monitoring', label: 'Monitoring & Alerts' },
  { key: 'history', label: 'History & Sources' },
];

function SeverityPill({ severity }: { severity: string }) {
  const styles: Record<string, string> = {
    CRITICAL: 'bg-[#B94343]/10 text-[#B94343] border-[#B94343]/30',
    HIGH: 'bg-[#B94343]/10 text-[#B94343] border-[#B94343]/25',
    ELEVATED: 'bg-[#B17A30]/10 text-[#B17A30] border-[#B17A30]/30',
    MODERATE: 'bg-[#A58A61]/10 text-[#A58A61] border-[#A58A61]/30',
    LOW: 'bg-[#287A55]/10 text-[#287A55] border-[#287A55]/30',
  };
  return (
    <span className={`inline-flex px-2 py-0.5 text-[10px] font-mono font-semibold border ${styles[severity] || 'bg-[#F3F5F7] text-[#697586] border-[#E8EBEF]'}`}>
      {severity}
    </span>
  );
}

export default function RiskIntelligenceDashboardPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [investigations, setInvestigations] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<any | null>(null);
  const [sources, setSources] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [lastReport, setLastReport] = useState<{ reportReference: string; downloadUrl: string; sha256: string } | null>(null);

  // New investigation form
  const [form, setForm] = useState({
    subjectName: '',
    reraNumber: '',
    developerName: '',
    promoterName: '',
    companyCin: '',
    locality: 'Shela',
    city: 'Ahmedabad',
    surveyNumbers: '',
  });

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const [invRes, srcRes] = await Promise.all([
        fetch('/api/real-estate/risk/investigations'),
        fetch('/api/real-estate/risk/sources'),
      ]);
      const invJson = invRes.ok ? await invRes.json() : { investigations: [] };
      const srcJson = srcRes.ok ? await srcRes.json() : { sources: [] };
      const list = invJson.investigations || [];
      setInvestigations(list);
      setSources(srcJson.sources || []);
      if (!selectedId && list.length > 0) {
        setSelectedId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  const loadDetail = useCallback(async (id: string) => {
    const res = await fetch(`/api/real-estate/risk/investigations/${id}`);
    if (res.ok) {
      const json = await res.json();
      setDetail(json.investigation);
    }
  }, []);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (selectedId) {
      void loadDetail(selectedId);
    }
  }, [selectedId, loadDetail]);

  async function handleCreateInvestigation(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/real-estate/risk/investigations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: form.subjectName,
          reraNumber: form.reraNumber || undefined,
          developerName: form.developerName || undefined,
          promoterName: form.promoterName || undefined,
          companyCin: form.companyCin || undefined,
          locality: form.locality,
          city: form.city,
          surveyNumbers: form.surveyNumbers
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to create investigation.');
      setSelectedId(json.investigation.id);
      setActiveTab('dashboard');
      setNotice({ type: 'ok', text: `Created investigation ${json.investigation.referenceCode}. Run the 5 Risk Engines or upload statutory documents.` });
      setForm({ subjectName: '', reraNumber: '', developerName: '', promoterName: '', companyCin: '', locality: 'Shela', city: 'Ahmedabad', surveyNumbers: '' });
      await loadList();
      await loadDetail(json.investigation.id);
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Creation failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleRunEngines() {
    if (!selectedId) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/real-estate/risk/investigations/${selectedId}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Analysis failed.');
      setNotice({
        type: 'ok',
        text: `5 Risk Engines completed. Score: ${json.score.finalScore}/100 (${json.score.riskBand}) | Coverage: ${json.score.dataCoveragePct}% | Findings: ${json.findingsCount}.`,
      });
      await loadDetail(selectedId);
      await loadList();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Engine run failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateReport() {
    if (!selectedId) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/real-estate/risk/investigations/${selectedId}/report`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Report generation failed.');
      setLastReport(json);
      setActiveTab('reports');
      setNotice({ type: 'ok', text: `Due Diligence PDF generated (${json.reportReference}).` });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Report generation failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleEnableMonitoring() {
    if (!selectedId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/real-estate/risk/investigations/${selectedId}/monitor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alertFrequency: 'WEEKLY', isActive: true }),
      });
      if (res.ok) {
        setNotice({ type: 'ok', text: 'Monitoring enabled for new regulatory disclosures and court orders.' });
        await loadDetail(selectedId);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewFinding(findingId: string, reviewStatus: 'CONFIRMED' | 'DISMISSED') {
    if (!selectedId) return;
    const notes = reviewStatus === 'CONFIRMED' ? 'Confirmed by reviewer against source documentation.' : 'Dismissed by reviewer after manual verification.';
    const res = await fetch(`/api/real-estate/risk/investigations/${selectedId}/findings/${findingId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewStatus, reviewerNotes: notes }),
    });
    if (res.ok) {
      setNotice({ type: 'ok', text: `Finding marked ${reviewStatus} and logged in immutable audit trail.` });
      await loadDetail(selectedId);
    }
  }

  const findingsByEngine = (engine: string) =>
    (detail?.findings || []).filter((f: any) => f.engine === engine);

  const latestSnapshot = detail?.scoreSnapshots?.[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E8EBEF] pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A58A61]">
            PROVENTA Risk Intelligence Engine &bull; Gujarat MVP
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#202B38] mt-1">
            Legal, Title &amp; RERA Financial Risk Intelligence
          </h1>
          <p className="text-xs text-[#697586] mt-1">
            Investigate the property. Examine the promoter. Detect the risk. Verify the evidence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('new')}
            className="h-9 px-4 bg-[#29465F] hover:bg-[#20384C] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Investigation</span>
          </button>
          {selectedId && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleRunEngines}
                className="h-9 px-4 bg-[#FFFFFF] hover:bg-[#F3F5F7] border border-[#E8EBEF] text-[#202B38] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Play className="w-3.5 h-3.5 text-[#29465F]" />
                <span>Run 5 Engines</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleGenerateReport}
                className="h-9 px-4 bg-[#FFFFFF] hover:bg-[#F3F5F7] border border-[#E8EBEF] text-[#202B38] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <FileText className="w-3.5 h-3.5 text-[#A58A61]" />
                <span>Export PDF Report</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Notice Banner */}
      {notice && (
        <div
          className={`p-3 border text-xs font-medium ${
            notice.type === 'ok'
              ? 'bg-[#287A55]/10 border-[#287A55]/30 text-[#287A55]'
              : 'bg-[#B94343]/10 border-[#B94343]/30 text-[#B94343]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* 10 Subsection Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E8EBEF] pb-3">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-3 py-1.5 text-xs font-medium border transition-colors ${
              activeTab === tab.key
                ? 'bg-[#29465F] text-[#FFFFFF] border-[#29465F]'
                : 'bg-[#FFFFFF] text-[#697586] border-[#E8EBEF] hover:text-[#202B38] hover:bg-[#F7F8FA]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Active Investigation Selector */}
      {investigations.length > 0 && activeTab !== 'new' && (
        <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-[#697586]">Active Investigation:</span>
            <select
              value={selectedId || ''}
              onChange={(e) => setSelectedId(e.target.value)}
              className="border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-1.5 text-xs text-[#202B38] font-medium"
            >
              {investigations.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.referenceCode} — {inv.subjectName} ({inv.locality}) [{inv.riskBand}]
                </option>
              ))}
            </select>
          </div>
          {detail && (
            <div className="text-[11px] font-mono text-[#697586]">
              RERA: {detail.reraNumber || 'Not Provided'} &bull; Coverage: {detail.dataCoveragePct}% &bull; Status: {detail.status}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: NEW INVESTIGATION */}
      {activeTab === 'new' && (
        <form onSubmit={handleCreateInvestigation} className="bg-[#FFFFFF] border border-[#E8EBEF] p-6 space-y-5 max-w-3xl">
          <div className="border-b border-[#E8EBEF] pb-3">
            <h2 className="text-base font-bold text-[#202B38]">Create New Due Diligence Investigation (Gujarat)</h2>
            <p className="text-xs text-[#697586] mt-0.5">
              Enter known project, RERA, promoter, and land parcel identifiers. Ambiguous entities will be flagged for reviewer confirmation.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#202B38] mb-1">Project / Property Name *</label>
              <input
                required
                value={form.subjectName}
                onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
                placeholder="e.g. Shilp Revanta, Shela"
                className="w-full h-10 px-3 border border-[#E8EBEF] bg-[#F7F8FA] text-[#202B38]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202B38] mb-1">GujRERA Registration Number</label>
              <input
                value={form.reraNumber}
                onChange={(e) => setForm({ ...form, reraNumber: e.target.value })}
                placeholder="PR/GJ/AHMEDABAD/..."
                className="w-full h-10 px-3 border border-[#E8EBEF] bg-[#F7F8FA] text-[#202B38] font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202B38] mb-1">Developer / Legal Entity Name</label>
              <input
                value={form.developerName}
                onChange={(e) => setForm({ ...form, developerName: e.target.value })}
                placeholder="e.g. ABC Infrastructure Pvt. Ltd."
                className="w-full h-10 px-3 border border-[#E8EBEF] bg-[#F7F8FA] text-[#202B38]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202B38] mb-1">Promoter / Director Name</label>
              <input
                value={form.promoterName}
                onChange={(e) => setForm({ ...form, promoterName: e.target.value })}
                placeholder="Key promoter or partner"
                className="w-full h-10 px-3 border border-[#E8EBEF] bg-[#F7F8FA] text-[#202B38]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202B38] mb-1">MCA CIN / LLPIN</label>
              <input
                value={form.companyCin}
                onChange={(e) => setForm({ ...form, companyCin: e.target.value })}
                placeholder="U45200GJ2020PTC..."
                className="w-full h-10 px-3 border border-[#E8EBEF] bg-[#F7F8FA] text-[#202B38] font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202B38] mb-1">Survey / Block / FP Numbers (comma-separated)</label>
              <input
                value={form.surveyNumbers}
                onChange={(e) => setForm({ ...form, surveyNumbers: e.target.value })}
                placeholder="e.g. Survey 412/1, FP 88, TP 204"
                className="w-full h-10 px-3 border border-[#E8EBEF] bg-[#F7F8FA] text-[#202B38]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202B38] mb-1">Locality *</label>
              <input
                required
                value={form.locality}
                onChange={(e) => setForm({ ...form, locality: e.target.value })}
                className="w-full h-10 px-3 border border-[#E8EBEF] bg-[#F7F8FA] text-[#202B38]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202B38] mb-1">City *</label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full h-10 px-3 border border-[#E8EBEF] bg-[#F7F8FA] text-[#202B38]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="h-10 px-6 bg-[#29465F] hover:bg-[#20384C] text-[#FFFFFF] text-xs font-semibold uppercase tracking-wider disabled:opacity-60"
          >
            {busy ? 'Creating...' : 'Create Investigation'}
          </button>
        </form>
      )}

      {/* TAB 2: INVESTIGATION DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {!detail ? (
            <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-10 text-center space-y-3">
              <ShieldCheck className="w-7 h-7 text-[#29465F] mx-auto" />
              <p className="text-sm font-semibold text-[#202B38]">
                {loading ? 'Loading investigations...' : 'No Risk Investigations Yet'}
              </p>
              <p className="text-xs text-[#697586] max-w-md mx-auto">
                Start a due-diligence investigation for any Gujarat project, land parcel, or developer to run all five risk engines and generate an evidence-linked PDF dossier.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('new')}
                className="px-5 py-2.5 bg-[#29465F] text-[#FFFFFF] text-xs font-semibold"
              >
                Create First Investigation
              </button>
            </div>
          ) : (
            <>
              {/* Score & Coverage Ribbon */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-[#697586]">Overall Risk Score</span>
                  <div className="text-2xl font-mono font-bold text-[#202B38] tabular-nums">
                    {detail.overallRiskScore !== null ? `${detail.overallRiskScore} / 100` : 'Pending Run'}
                  </div>
                  <span className="text-[11px] font-mono text-[#29465F]">Band: {detail.riskBand}</span>
                </div>

                <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-[#697586]">Data Coverage</span>
                  <div className="text-2xl font-mono font-bold text-[#202B38] tabular-nums">
                    {detail.dataCoveragePct}%
                  </div>
                  <span className="text-[11px] text-[#697586]">Confidence: {detail.confidenceLevel}</span>
                </div>

                <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-[#697586]">Critical Overrides</span>
                  <div className="text-2xl font-mono font-bold text-[#B94343] tabular-nums">
                    {detail.criticalOverrideTriggered ? 'TRIGGERED' : 'NONE'}
                  </div>
                  <span className="text-[11px] text-[#697586]">Non-concealable risk floor</span>
                </div>

                <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-[#697586]">Findings &amp; Evidence</span>
                  <div className="text-2xl font-mono font-bold text-[#202B38] tabular-nums">
                    {detail.findings?.length || 0} / {detail.documents?.length || 0} docs
                  </div>
                  <span className="text-[11px] text-[#697586]">Human review supported</span>
                </div>
              </div>

              {/* Weighted Category Breakdown (30/20/15/25/10) */}
              <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-5 space-y-3">
                <h2 className="text-sm font-bold text-[#202B38]">
                  Weighted Risk Model Breakdown (Title 30% · Litigation 20% · RERA 15% · Financial 25% · Promoter 10%)
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                  {[
                    { label: 'Title & Land (30%)', val: latestSnapshot?.titleScore },
                    { label: 'Litigation (20%)', val: latestSnapshot?.litigationScore },
                    { label: 'RERA Compliance (15%)', val: latestSnapshot?.reraScore },
                    { label: 'Financial Anomaly (25%)', val: latestSnapshot?.financialScore },
                    { label: 'Promoter Integrity (10%)', val: latestSnapshot?.promoterScore },
                  ].map((c) => (
                    <div key={c.label} className="p-3 bg-[#F7F8FA] border border-[#E8EBEF]">
                      <div className="text-[10px] text-[#697586]">{c.label}</div>
                      <div className="text-base font-mono font-bold text-[#202B38] mt-1 tabular-nums">
                        {c.val !== null && c.val !== undefined ? `${c.val}` : 'INSUFFICIENT_DATA'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Evidence-Linked Findings + Human Review Controls */}
              <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#E8EBEF] pb-3">
                  <h2 className="text-sm font-bold text-[#202B38]">Evidence-Linked Findings &amp; Human Review</h2>
                  <span className="text-[11px] text-[#697586]">{detail.findings?.length || 0} total findings</span>
                </div>

                {(detail.findings || []).length === 0 ? (
                  <p className="text-xs text-[#697586]">
                    Click <strong>Run 5 Engines</strong> above to execute Title, Litigation, RERA Compliance, Financial Anomaly, and Promoter Integrity analysis.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {detail.findings.map((f: any) => (
                      <div key={f.id} className="p-4 bg-[#F7F8FA] border border-[#E8EBEF] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <SeverityPill severity={f.severity} />
                            <span className="text-[10px] font-mono px-2 py-0.5 bg-[#FFFFFF] border border-[#E8EBEF] text-[#29465F]">
                              {f.engine}
                            </span>
                            <span className="text-[10px] font-mono text-[#697586]">{f.classification}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="font-mono text-[#697586]">Review: {f.reviewStatus}</span>
                            {f.reviewStatus === 'PENDING_REVIEW' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleReviewFinding(f.id, 'CONFIRMED')}
                                  className="px-2 py-0.5 bg-[#287A55] text-[#FFFFFF] text-[10px] font-semibold"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReviewFinding(f.id, 'DISMISSED')}
                                  className="px-2 py-0.5 bg-[#FFFFFF] border border-[#E8EBEF] text-[#697586] text-[10px] font-semibold"
                                >
                                  Dismiss
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="text-xs font-bold text-[#202B38]">{f.title}</div>
                        <p className="text-xs text-[#697586] leading-relaxed">{f.description}</p>
                        <div className="text-[11px] text-[#29465F] pt-1">
                          <strong>Required Verification:</strong> {f.requiredVerification}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ENGINE-SPECIFIC FILTERED TABS (TITLE, LITIGATION, RERA, FINANCIAL, PROMOTER) */}
      {(['title', 'litigation', 'rera', 'financial', 'promoter'] as const).includes(activeTab as any) && (
        <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E8EBEF] pb-3">
            {activeTab === 'title' && <Landmark className="w-4 h-4 text-[#29465F]" />}
            {activeTab === 'litigation' && <Scale className="w-4 h-4 text-[#29465F]" />}
            {activeTab === 'rera' && <ShieldCheck className="w-4 h-4 text-[#29465F]" />}
            {activeTab === 'financial' && <AlertTriangle className="w-4 h-4 text-[#A58A61]" />}
            {activeTab === 'promoter' && <Building2 className="w-4 h-4 text-[#29465F]" />}
            <h2 className="text-sm font-bold text-[#202B38] uppercase tracking-wider">
              {TABS.find((t) => t.key === activeTab)?.label} Findings
            </h2>
          </div>

          {(() => {
            const engineMap: Record<string, string> = {
              title: 'TITLE',
              litigation: 'LITIGATION',
              rera: 'RERA_COMPLIANCE',
              financial: 'FINANCIAL_ANOMALY',
              promoter: 'PROMOTER_INTEGRITY',
            };
            const list = findingsByEngine(engineMap[activeTab]);
            if (list.length === 0) {
              return (
                <p className="text-xs text-[#697586]">
                  No findings recorded for this engine yet. Select an investigation and click <strong>Run 5 Engines</strong>.
                </p>
              );
            }
            return (
              <div className="space-y-3">
                {list.map((f: any) => (
                  <div key={f.id} className="p-4 bg-[#F7F8FA] border border-[#E8EBEF] space-y-1.5">
                    <div className="flex items-center gap-2">
                      <SeverityPill severity={f.severity} />
                      <span className="text-[10px] font-mono text-[#697586]">{f.classification}</span>
                    </div>
                    <div className="text-xs font-bold text-[#202B38]">{f.title}</div>
                    <p className="text-xs text-[#697586]">{f.description}</p>
                    <div className="text-[11px] text-[#29465F]">Verification: {f.requiredVerification}</div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB: RISK REPORTS */}
      {activeTab === 'reports' && (
        <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#202B38]">
            PROVENTA — Real Estate Due Diligence &amp; Risk Intelligence Reports
          </h2>
          {lastReport ? (
            <div className="p-4 bg-[#F7F8FA] border border-[#E8EBEF] flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs space-y-1">
                <div className="font-bold text-[#202B38]">{lastReport.reportReference}</div>
                <div className="font-mono text-[11px] text-[#697586]">SHA-256: {lastReport.sha256.slice(0, 24)}...</div>
              </div>
              <a
                href={lastReport.downloadUrl}
                className="px-4 py-2 bg-[#29465F] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </a>
            </div>
          ) : (
            <p className="text-xs text-[#697586]">
              Select an investigation and click <strong>Export PDF Report</strong> to generate a versioned 16-section due diligence report with SHA-256 checksum.
            </p>
          )}
        </div>
      )}

      {/* TAB: MONITORING & ALERTS */}
      {activeTab === 'monitoring' && (
        <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#29465F]" />
              <h2 className="text-sm font-bold text-[#202B38]">Ongoing Regulatory &amp; Litigation Monitoring</h2>
            </div>
            {selectedId && (
              <button
                type="button"
                disabled={busy}
                onClick={handleEnableMonitoring}
                className="px-4 py-2 bg-[#29465F] text-[#FFFFFF] text-xs font-semibold"
              >
                Enable Weekly Monitoring
              </button>
            )}
          </div>
          {(detail?.monitoringSubscriptions || []).length > 0 ? (
            <div className="space-y-2 text-xs">
              {detail.monitoringSubscriptions.map((m: any) => (
                <div key={m.id} className="p-3 bg-[#F7F8FA] border border-[#E8EBEF] flex items-center justify-between">
                  <span className="font-semibold text-[#202B38]">{m.projectName}</span>
                  <span className="font-mono text-[#287A55]">ACTIVE ({m.alertFrequency})</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#697586]">
              Subscribe to monitor selected Gujarat RERA projects for newly published QPRs, regulatory orders, and insolvency updates.
            </p>
          )}
        </div>
      )}

      {/* TAB: HISTORY & OFFICIAL SOURCE REGISTRY */}
      {activeTab === 'history' && (
        <div className="space-y-6">
          <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#29465F]" />
              <h2 className="text-sm font-bold text-[#202B38]">Official Gujarat &amp; Indian Data Source Registry</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E8EBEF] bg-[#F3F5F7] text-[10px] font-semibold uppercase text-[#697586]">
                    <th className="py-2 px-3">Source</th>
                    <th className="py-2 px-3">Authority</th>
                    <th className="py-2 px-3">Access Classification</th>
                    <th className="py-2 px-3">Verified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EBEF]">
                  {sources.map((s) => (
                    <tr key={s.code}>
                      <td className="py-2.5 px-3 font-semibold text-[#202B38]">{s.sourceName}</td>
                      <td className="py-2.5 px-3 text-[#697586]">{s.authority}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#29465F]">{s.accessClassification}</td>
                      <td className="py-2.5 px-3 font-mono text-[#697586]">{s.lastVerifiedDate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E8EBEF] p-6 space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#29465F]" />
              <h2 className="text-sm font-bold text-[#202B38]">Immutable Audit Trail</h2>
            </div>
            {(detail?.auditTrails || []).length === 0 ? (
              <p className="text-xs text-[#697586]">No audit events recorded yet.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {detail.auditTrails.map((a: any) => (
                  <div key={a.id} className="p-2.5 bg-[#F7F8FA] border border-[#E8EBEF] flex items-center justify-between font-mono text-[11px]">
                    <span className="text-[#202B38] font-semibold">{a.action}</span>
                    <span className="text-[#697586]">{new Date(a.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mandatory Legal Disclaimer Footer */}
      <div className="bg-[#F3F5F7] border border-[#E8EBEF] p-4 text-[11px] text-[#697586] leading-relaxed">
        {RISK_LEGAL_DISCLAIMER}
      </div>
    </div>
  );
}
