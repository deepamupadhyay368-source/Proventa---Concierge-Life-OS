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
import {
  ExecutiveBanner,
  InstitutionalCard,
  InstitutionalCardContent,
  InstitutionalCardHeader,
  MetricDisplay,
  RiskIndicator,
  StatusBadge,
  UnderlineTabBar,
} from '@/components/ui/institutional';

const ENGINE_OVERVIEW_CARDS = [
  {
    code: '01',
    name: 'Title & Land Screening',
    weight: '30%',
    desc: 'Survey/TP/FP ownership continuity, encumbrances, NA permission & 7/12 consistency.',
    icon: Landmark,
  },
  {
    code: '02',
    name: 'Litigation Intelligence',
    weight: '20%',
    desc: 'Civil, NCLT, consumer forum & High Court dispute matching with entity confidence flags.',
    icon: Scale,
  },
  {
    code: '03',
    name: 'GujRERA Compliance',
    weight: '15%',
    desc: 'Project registration validity, quarterly updates, escrow discipline & possession variance.',
    icon: ShieldCheck,
  },
  {
    code: '04',
    name: 'Financial Anomaly',
    weight: '25%',
    desc: 'Promoter leverage, charge registry, GST/statutory arrears & cash-flow strain signals.',
    icon: AlertTriangle,
  },
  {
    code: '05',
    name: 'Builder Integrity',
    weight: '10%',
    desc: 'Historical delivery track record, sister-entity delays & director disqualification checks.',
    icon: Building2,
  },
];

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
  return <RiskIndicator level={severity} />;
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
      {/* Executive Risk Masthead */}
      <ExecutiveBanner
        eyebrow="PROVENTA Risk Intelligence Engine · Gujarat MVP"
        title="Legal, Title & RERA Financial Risk Intelligence"
        description="Investigate the property. Examine the promoter. Detect the risk. Verify the evidence across five weighted institutional engines."
        badges={<StatusBadge tone="accent">5-Engine Screening</StatusBadge>}
        actions={
          <>
            <button
              type="button"
              onClick={() => setActiveTab('new')}
              className="h-9 px-4 bg-[#111722] hover:bg-[#161E2B] text-[#C8A96E] text-xs font-semibold rounded-[3px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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
                  className="h-9 px-4 border border-white/30 hover:bg-[#161E2B]/10 text-[#FFFFFF] text-xs font-semibold rounded-[3px] inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-[#C8A96E]" />
                  <span>Run 5 Engines</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateReport}
                  className="h-9 px-4 border border-white/30 hover:bg-[#161E2B]/10 text-[#FFFFFF] text-xs font-semibold rounded-[3px] inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#C8A96E]" />
                  <span>Export PDF Report</span>
                </button>
              </>
            )}
          </>
        }
      />

      {/* Notice Banner */}
      {notice && (
        <div
          className={`p-3.5 border rounded-[4px] text-xs font-medium ${
            notice.type === 'ok'
              ? 'bg-[#28734D]/10 border-[#28734D]/30 text-emerald-300'
              : 'bg-[#B44343]/10 border-[#B44343]/30 text-rose-300'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Clean Single-Row Horizontal Underline Tabs */}
      <UnderlineTabBar
        tabs={TABS.map((t) => ({ id: t.key, label: t.label }))}
        activeId={activeTab}
        onSelect={setActiveTab}
      />

      {/* Active Investigation Selector */}
      {investigations.length > 0 && activeTab !== 'new' && (
        <InstitutionalCard className="p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="font-mono font-semibold uppercase tracking-wider text-[10px] text-[#C4BCB0]">
              Active Investigation
            </span>
            <select
              value={selectedId || ''}
              onChange={(e) => setSelectedId(e.target.value)}
              className="border border-[#1E2736] bg-[#0A0E14] rounded-[3px] px-3 py-1.5 text-xs text-[#F4EFE6] font-medium"
            >
              {investigations.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.referenceCode} — {inv.subjectName} ({inv.locality}) [{inv.riskBand}]
                </option>
              ))}
            </select>
          </div>
          {detail && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#C4BCB0]">
              <StatusBadge tone="neutral">RERA: {detail.reraNumber || 'Not Provided'}</StatusBadge>
              <StatusBadge tone="primary">Coverage: {detail.dataCoveragePct}%</StatusBadge>
              <StatusBadge tone="accent">{detail.status}</StatusBadge>
            </div>
          )}
        </InstitutionalCard>
      )}

      {/* TAB 1: NEW INVESTIGATION */}
      {activeTab === 'new' && (
        <InstitutionalCard className="p-6 sm:p-8 max-w-3xl border-t-2 border-t-[#C8A96E]">
          <form onSubmit={handleCreateInvestigation} className="space-y-5">
            <div className="border-b border-[#1E2736] pb-3">
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#C8A96E] font-semibold">
                Case Initiation
              </p>
              <h2 className="font-editorial text-xl font-normal text-[#F4EFE6] mt-0.5">
                Create New Due Diligence Investigation (Gujarat)
              </h2>
              <p className="text-xs text-[#C4BCB0] mt-1">
                Enter known project, RERA, promoter, and land parcel identifiers. Ambiguous entities are automatically flagged for reviewer confirmation.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-[#F4EFE6] mb-1">Project / Property Name *</label>
                <input
                  required
                  value={form.subjectName}
                  onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
                  placeholder="e.g. Shilp Revanta, Shela"
                  className="w-full h-10 px-3 border border-[#1E2736] bg-[#0A0E14] rounded-[3px] text-[#F4EFE6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#F4EFE6] mb-1">GujRERA Registration Number</label>
                <input
                  value={form.reraNumber}
                  onChange={(e) => setForm({ ...form, reraNumber: e.target.value })}
                  placeholder="PR/GJ/AHMEDABAD/..."
                  className="w-full h-10 px-3 border border-[#1E2736] bg-[#0A0E14] rounded-[3px] text-[#F4EFE6] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#F4EFE6] mb-1">Developer / Legal Entity Name</label>
                <input
                  value={form.developerName}
                  onChange={(e) => setForm({ ...form, developerName: e.target.value })}
                  placeholder="e.g. ABC Infrastructure Pvt. Ltd."
                  className="w-full h-10 px-3 border border-[#1E2736] bg-[#0A0E14] rounded-[3px] text-[#F4EFE6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#F4EFE6] mb-1">Promoter / Director Name</label>
                <input
                  value={form.promoterName}
                  onChange={(e) => setForm({ ...form, promoterName: e.target.value })}
                  placeholder="Key promoter or partner"
                  className="w-full h-10 px-3 border border-[#1E2736] bg-[#0A0E14] rounded-[3px] text-[#F4EFE6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#F4EFE6] mb-1">MCA CIN / LLPIN</label>
                <input
                  value={form.companyCin}
                  onChange={(e) => setForm({ ...form, companyCin: e.target.value })}
                  placeholder="U45200GJ2020PTC..."
                  className="w-full h-10 px-3 border border-[#1E2736] bg-[#0A0E14] rounded-[3px] text-[#F4EFE6] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#F4EFE6] mb-1">Survey / Block / FP Numbers (comma-separated)</label>
                <input
                  value={form.surveyNumbers}
                  onChange={(e) => setForm({ ...form, surveyNumbers: e.target.value })}
                  placeholder="e.g. Survey 412/1, FP 88, TP 204"
                  className="w-full h-10 px-3 border border-[#1E2736] bg-[#0A0E14] rounded-[3px] text-[#F4EFE6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#F4EFE6] mb-1">Locality *</label>
                <input
                  required
                  value={form.locality}
                  onChange={(e) => setForm({ ...form, locality: e.target.value })}
                  className="w-full h-10 px-3 border border-[#1E2736] bg-[#0A0E14] rounded-[3px] text-[#F4EFE6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#F4EFE6] mb-1">City *</label>
                <input
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full h-10 px-3 border border-[#1E2736] bg-[#0A0E14] rounded-[3px] text-[#F4EFE6]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="h-10 px-6 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold uppercase tracking-wider rounded-[3px] disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'Creating...' : 'Create Investigation'}
            </button>
          </form>
        </InstitutionalCard>
      )}

      {/* TAB 2: INVESTIGATION DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {!detail ? (
            <div className="space-y-6">
              {/* 5-Engine Architectural Screening Matrix */}
              <InstitutionalCard className="overflow-hidden border-t-2 border-t-[#C8A96E]">
                <InstitutionalCardHeader className="bg-[#0A0E14]/70">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#C8A96E] font-semibold">
                      Institutional Due Diligence Architecture
                    </span>
                    <h2 className="text-base font-bold text-[#F4EFE6] mt-0.5">
                      Weighted 5-Engine Risk Screening Framework
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('new')}
                    className="h-9 px-4 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold rounded-[3px] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{loading ? 'Loading…' : 'Create First Investigation'}</span>
                  </button>
                </InstitutionalCardHeader>
                <InstitutionalCardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                    {ENGINE_OVERVIEW_CARDS.map((eng) => {
                      const EngIcon = eng.icon;
                      return (
                        <div
                          key={eng.code}
                          className="bg-[#0A0E14] border border-[#1E2736] border-l-2 border-l-[#C8A96E] rounded-[3px] p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[11px] font-bold text-[#C8A96E]">
                                {eng.code}
                              </span>
                              <StatusBadge tone="primary">{eng.weight} WT</StatusBadge>
                            </div>
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[#F4EFE6]">
                              <EngIcon className="w-3.5 h-3.5 text-[#C8A96E] shrink-0" />
                              <span>{eng.name}</span>
                            </div>
                            <p className="text-[11px] text-[#C4BCB0] leading-relaxed">
                              {eng.desc}
                            </p>
                          </div>
                          <div className="pt-2 border-t border-[#1E2736] flex items-center justify-between text-[10px] font-mono text-[#C4BCB0]">
                            <span>Non-Concealable</span>
                            <span className="text-[#C8A96E] font-semibold">READY</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </InstitutionalCardContent>
              </InstitutionalCard>
            </div>
          ) : (
            <>
              {/* Score & Coverage Ribbon */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricDisplay
                  label="Overall Risk Score"
                  value={detail.overallRiskScore !== null ? `${detail.overallRiskScore} / 100` : 'Pending Run'}
                  subtext={`Band: ${detail.riskBand}`}
                  accent="forest"
                  badge={<RiskIndicator level={detail.riskBand} />}
                />
                <MetricDisplay
                  label="Data Coverage"
                  value={`${detail.dataCoveragePct}%`}
                  subtext={`Confidence: ${detail.confidenceLevel}`}
                  accent="brass"
                />
                <MetricDisplay
                  label="Critical Overrides"
                  value={detail.criticalOverrideTriggered ? 'TRIGGERED' : 'NONE'}
                  subtext="Non-concealable risk floor"
                  accent={detail.criticalOverrideTriggered ? 'danger' : 'success'}
                />
                <MetricDisplay
                  label="Findings & Evidence"
                  value={`${detail.findings?.length || 0} / ${detail.documents?.length || 0} docs`}
                  subtext="Human review supported"
                  accent="forest"
                />
              </div>

              {/* Weighted Category Breakdown (30/20/15/25/10) */}
              <InstitutionalCard className="p-5 space-y-4">
                <h2 className="text-sm font-bold text-[#F4EFE6]">
                  Weighted Risk Model Breakdown (Title 30% · Litigation 20% · RERA 15% · Financial 25% · Promoter 10%)
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                  {[
                    { label: 'Title & Land (30%)', val: latestSnapshot?.titleScore },
                    { label: 'Litigation (20%)', val: latestSnapshot?.litigationScore },
                    { label: 'RERA Compliance (15%)', val: latestSnapshot?.reraScore },
                    { label: 'Financial Anomaly (25%)', val: latestSnapshot?.financialScore },
                    { label: 'Promoter Integrity (10%)', val: latestSnapshot?.promoterScore },
                  ].map((c) => {
                    const score = typeof c.val === 'number' ? Math.min(100, Math.max(0, c.val)) : 0;
                    return (
                      <div key={c.label} className="p-3.5 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] space-y-2">
                        <div className="text-[10px] font-medium text-[#C4BCB0]">{c.label}</div>
                        <div className="text-base font-mono font-bold text-[#F4EFE6] tabular-nums">
                          {c.val !== null && c.val !== undefined ? `${c.val}` : 'INSUFFICIENT_DATA'}
                        </div>
                        <div className="h-1.5 w-full bg-[#DDE2DB] rounded-[1px] overflow-hidden">
                          {typeof c.val === 'number' && (
                            <div
                              className={`h-full ${score >= 70 ? 'bg-[#B44343]' : score >= 40 ? 'bg-[#A66A20]' : 'bg-[#28734D]'}`}
                              style={{ width: `${Math.max(6, score)}%` }}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </InstitutionalCard>

              {/* Evidence-Linked Findings + Human Review Controls */}
              <div className="bg-[#111722] border border-[#1E2736] rounded-[4px] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#1E2736] pb-3">
                  <h2 className="text-sm font-bold text-[#F4EFE6]">Evidence-Linked Findings &amp; Human Review</h2>
                  <span className="text-[11px] font-mono text-[#C4BCB0]">{detail.findings?.length || 0} total findings</span>
                </div>

                {(detail.findings || []).length === 0 ? (
                  <p className="text-xs text-[#C4BCB0]">
                    Click <strong>Run 5 Engines</strong> above to execute Title, Litigation, RERA Compliance, Financial Anomaly, and Promoter Integrity analysis.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {detail.findings.map((f: any) => (
                      <div key={f.id} className="p-4 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <SeverityPill severity={f.severity} />
                            <span className="text-[10px] font-mono px-2 py-0.5 bg-[#111722] border border-[#1E2736] text-[#C8A96E]">
                              {f.engine}
                            </span>
                            <span className="text-[10px] font-mono text-[#C4BCB0]">{f.classification}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="font-mono text-[#C4BCB0]">Review: {f.reviewStatus}</span>
                            {f.reviewStatus === 'PENDING_REVIEW' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleReviewFinding(f.id, 'CONFIRMED')}
                                  className="px-2 py-0.5 bg-[#28734D] text-[#FFFFFF] text-[10px] font-semibold"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReviewFinding(f.id, 'DISMISSED')}
                                  className="px-2 py-0.5 bg-[#111722] border border-[#1E2736] text-[#C4BCB0] text-[10px] font-semibold"
                                >
                                  Dismiss
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="text-xs font-bold text-[#F4EFE6]">{f.title}</div>
                        <p className="text-xs text-[#C4BCB0] leading-relaxed">{f.description}</p>
                        <div className="text-[11px] text-[#C8A96E] pt-1">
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
        <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#1E2736] pb-3">
            {activeTab === 'title' && <Landmark className="w-4 h-4 text-[#C8A96E]" />}
            {activeTab === 'litigation' && <Scale className="w-4 h-4 text-[#C8A96E]" />}
            {activeTab === 'rera' && <ShieldCheck className="w-4 h-4 text-[#C8A96E]" />}
            {activeTab === 'financial' && <AlertTriangle className="w-4 h-4 text-[#C8A96E]" />}
            {activeTab === 'promoter' && <Building2 className="w-4 h-4 text-[#C8A96E]" />}
            <h2 className="text-sm font-bold text-[#F4EFE6] uppercase tracking-wider">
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
                <p className="text-xs text-[#C4BCB0]">
                  No findings recorded for this engine yet. Select an investigation and click <strong>Run 5 Engines</strong>.
                </p>
              );
            }
            return (
              <div className="space-y-3">
                {list.map((f: any) => (
                  <div key={f.id} className="p-4 bg-[#0A0E14] border border-[#1E2736] space-y-1.5">
                    <div className="flex items-center gap-2">
                      <SeverityPill severity={f.severity} />
                      <span className="text-[10px] font-mono text-[#C4BCB0]">{f.classification}</span>
                    </div>
                    <div className="text-xs font-bold text-[#F4EFE6]">{f.title}</div>
                    <p className="text-xs text-[#C4BCB0]">{f.description}</p>
                    <div className="text-[11px] text-[#C8A96E]">Verification: {f.requiredVerification}</div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB: RISK REPORTS */}
      {activeTab === 'reports' && (
        <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#F4EFE6]">
            PROVENTA — Real Estate Due Diligence &amp; Risk Intelligence Reports
          </h2>
          {lastReport ? (
            <div className="p-4 bg-[#0A0E14] border border-[#1E2736] flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs space-y-1">
                <div className="font-bold text-[#F4EFE6]">{lastReport.reportReference}</div>
                <div className="font-mono text-[11px] text-[#C4BCB0]">SHA-256: {lastReport.sha256.slice(0, 24)}...</div>
              </div>
              <a
                href={lastReport.downloadUrl}
                className="px-4 py-2 bg-[#C8A96E] text-[#0A0E14] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </a>
            </div>
          ) : (
            <p className="text-xs text-[#C4BCB0]">
              Select an investigation and click <strong>Export PDF Report</strong> to generate a versioned 16-section due diligence report with SHA-256 checksum.
            </p>
          )}
        </div>
      )}

      {/* TAB: MONITORING & ALERTS */}
      {activeTab === 'monitoring' && (
        <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#C8A96E]" />
              <h2 className="text-sm font-bold text-[#F4EFE6]">Ongoing Regulatory &amp; Litigation Monitoring</h2>
            </div>
            {selectedId && (
              <button
                type="button"
                disabled={busy}
                onClick={handleEnableMonitoring}
                className="px-4 py-2 bg-[#C8A96E] text-[#0A0E14] text-xs font-semibold"
              >
                Enable Weekly Monitoring
              </button>
            )}
          </div>
          {(detail?.monitoringSubscriptions || []).length > 0 ? (
            <div className="space-y-2 text-xs">
              {detail.monitoringSubscriptions.map((m: any) => (
                <div key={m.id} className="p-3 bg-[#0A0E14] border border-[#1E2736] flex items-center justify-between">
                  <span className="font-semibold text-[#F4EFE6]">{m.projectName}</span>
                  <span className="font-mono text-emerald-300">ACTIVE ({m.alertFrequency})</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#C4BCB0]">
              Subscribe to monitor selected Gujarat RERA projects for newly published QPRs, regulatory orders, and insolvency updates.
            </p>
          )}
        </div>
      )}

      {/* TAB: HISTORY & OFFICIAL SOURCE REGISTRY */}
      {activeTab === 'history' && (
        <div className="space-y-6">
          <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#C8A96E]" />
              <h2 className="text-sm font-bold text-[#F4EFE6]">Official Gujarat &amp; Indian Data Source Registry</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1E2736] bg-[#0D131D] text-[10px] font-semibold uppercase text-[#C4BCB0]">
                    <th className="py-2 px-3">Source</th>
                    <th className="py-2 px-3">Authority</th>
                    <th className="py-2 px-3">Access Classification</th>
                    <th className="py-2 px-3">Verified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2736]">
                  {sources.map((s) => (
                    <tr key={s.code}>
                      <td className="py-2.5 px-3 font-semibold text-[#F4EFE6]">{s.sourceName}</td>
                      <td className="py-2.5 px-3 text-[#C4BCB0]">{s.authority}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#C8A96E]">{s.accessClassification}</td>
                      <td className="py-2.5 px-3 font-mono text-[#C4BCB0]">{s.lastVerifiedDate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#C8A96E]" />
              <h2 className="text-sm font-bold text-[#F4EFE6]">Immutable Audit Trail</h2>
            </div>
            {(detail?.auditTrails || []).length === 0 ? (
              <p className="text-xs text-[#C4BCB0]">No audit events recorded yet.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {detail.auditTrails.map((a: any) => (
                  <div key={a.id} className="p-2.5 bg-[#0A0E14] border border-[#1E2736] flex items-center justify-between font-mono text-[11px]">
                    <span className="text-[#F4EFE6] font-semibold">{a.action}</span>
                    <span className="text-[#C4BCB0]">{new Date(a.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mandatory Legal Disclaimer Footer */}
      <div className="bg-[#0D131D] border border-[#1E2736] p-4 text-[11px] text-[#C4BCB0] leading-relaxed">
        {RISK_LEGAL_DISCLAIMER}
      </div>
    </div>
  );
}
