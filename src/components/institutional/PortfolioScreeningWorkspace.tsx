'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  FileDown,
  Layers,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  INSTITUTIONAL_LEGAL_DISCLAIMER,
  type EvidenceStatusCode,
} from '@/lib/institutional/config';
import { EvidenceStatusBadge } from '@/components/institutional/EvidenceStatusBadge';

interface PublishedProjectLite {
  id: string;
  slug: string;
  name: string;
  developer: string | null;
  district: string | null;
  locality?: { name: string; city: string } | null;
}

interface PortfolioAsset {
  id: string;
  title: string;
  locality: string;
  city: string;
  assetCategory: string;
  promoter: string;
  projectName: string;
  areaSqFt: number | null;
  valuationMidLakhs: number | null;
  valuationMinLakhs: number | null;
  valuationMaxLakhs: number | null;
  confidenceLabel: string;
  riskStatus: EvidenceStatusCode;
  evidenceStatus: EvidenceStatusCode;
  unresolvedIssues: string[];
}

export function PortfolioScreeningWorkspace() {
  const [portfolioName, setPortfolioName] = useState('Gujarat Institutional Collateral Pool');
  const [organisationName, setOrganisationName] = useState('');
  const [isDemonstration, setIsDemonstration] = useState(false);
  const [assets, setAssets] = useState<PortfolioAsset[]>([]);

  const [projects, setProjects] = useState<PublishedProjectLite[]>([]);
  const [projectSearch, setProjectSearch] = useState('');
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const [draft, setDraft] = useState({
    title: '',
    locality: 'Prahlad Nagar',
    city: 'Ahmedabad',
    assetCategory: 'COMMERCIAL_OFFICE',
    promoter: '',
    areaSqFt: '',
    valuationMidLakhs: '',
    riskStatus: 'PENDING_VERIFICATION' as EvidenceStatusCode,
  });

  useEffect(() => {
    let active = true;
    let settled = false;
    const id = window.setTimeout(() => {
      if (active && !settled) setLoadingProjects(true);
    }, 0);
    fetch('/api/projects?limit=50')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && Array.isArray(json?.data)) {
          setProjects(json.data);
        }
      })
      .catch(() => null)
      .finally(() => {
        settled = true;
        if (active) setLoadingProjects(false);
      });
    return () => {
      active = false;
      window.clearTimeout(id);
    };
  }, []);

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    if (!q) return projects.slice(0, 6);
    return projects
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.developer ?? '').toLowerCase().includes(q) ||
          (p.locality?.name ?? '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [projects, projectSearch]);

  function addManualAsset(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.title.trim()) return;
    const mid = Number(draft.valuationMidLakhs);
    const hasVal = Number.isFinite(mid) && mid > 0;
    const area = Number(draft.areaSqFt);
    setAssets((prev) => [
      ...prev,
      {
        id: `asset-${Date.now()}-${prev.length}`,
        title: draft.title.trim(),
        locality: draft.locality.trim() || 'Ahmedabad',
        city: draft.city.trim() || 'Ahmedabad',
        assetCategory: draft.assetCategory,
        promoter: draft.promoter.trim(),
        projectName: draft.title.trim(),
        areaSqFt: Number.isFinite(area) && area > 0 ? area : null,
        valuationMidLakhs: hasVal ? mid : null,
        valuationMinLakhs: hasVal ? Number((mid * 0.92).toFixed(2)) : null,
        valuationMaxLakhs: hasVal ? Number((mid * 1.08).toFixed(2)) : null,
        confidenceLabel: hasVal ? 'USER-SUBMITTED' : 'INSUFFICIENT_DATA',
        riskStatus: draft.riskStatus,
        evidenceStatus: hasVal ? 'MODEL-ESTIMATED' : 'PENDING_VERIFICATION',
        unresolvedIssues: [
          'Authorised Index-II deed extract not attached',
          'Independent advocate title & EC check required',
        ],
      },
    ]);
    setDraft((prev) => ({ ...prev, title: '', promoter: '', areaSqFt: '', valuationMidLakhs: '' }));
  }

  function addFromProject(proj: PublishedProjectLite) {
    setAssets((prev) => {
      if (prev.some((a) => a.id === `proj-${proj.id}`)) return prev;
      return [
        ...prev,
        {
          id: `proj-${proj.id}`,
          title: proj.name,
          locality: proj.locality?.name || proj.district || 'Ahmedabad',
          city: proj.locality?.city || 'Ahmedabad',
          assetCategory: 'RESIDENTIAL_APARTMENT',
          promoter: proj.developer || '',
          projectName: proj.name,
          areaSqFt: null,
          valuationMidLakhs: null,
          valuationMinLakhs: null,
          valuationMaxLakhs: null,
          confidenceLabel: 'INSUFFICIENT_DATA',
          riskStatus: 'PENDING_VERIFICATION',
          evidenceStatus: 'SOURCE-REPORTED',
          unresolvedIssues: [
            'Unit-level carpet area & deed verification required',
            'Independent GujRERA & BU status check required',
          ],
        },
      ];
    });
  }

  function loadDemoPortfolio() {
    setIsDemonstration(true);
    setPortfolioName('Sample Gujarat Collateral Pool (DEMONSTRATION)');
    setAssets([
      {
        id: 'demo-p1',
        title: 'Sample Corporate Office Floorplate',
        locality: 'Prahlad Nagar',
        city: 'Ahmedabad',
        assetCategory: 'COMMERCIAL_OFFICE',
        promoter: 'Demo Promoter Group A',
        projectName: 'Demo Tower 1',
        areaSqFt: 2500,
        valuationMidLakhs: 225,
        valuationMinLakhs: 207,
        valuationMaxLakhs: 243,
        confidenceLabel: 'DEMONSTRATION',
        riskStatus: 'PENDING_VERIFICATION',
        evidenceStatus: 'DEMONSTRATION',
        unresolvedIssues: ['DEMONSTRATION: Illustrative format entry only — not real evidence'],
      },
      {
        id: 'demo-p2',
        title: 'Sample Logistics Warehouse Shed',
        locality: 'Sanand',
        city: 'Ahmedabad',
        assetCategory: 'WAREHOUSE_LOGISTICS',
        promoter: 'Demo Promoter Group A',
        projectName: 'Demo Logistics Park',
        areaSqFt: 12000,
        valuationMidLakhs: 380,
        valuationMinLakhs: 349.6,
        valuationMaxLakhs: 410.4,
        confidenceLabel: 'DEMONSTRATION',
        riskStatus: 'SOURCE_UNAVAILABLE',
        evidenceStatus: 'DEMONSTRATION',
        unresolvedIssues: ['DEMONSTRATION: Zoning/FSI confirmation required'],
      },
      {
        id: 'demo-p3',
        title: 'Sample GIFT City Tower Unit',
        locality: 'GIFT City',
        city: 'Gandhinagar',
        assetCategory: 'RESIDENTIAL_APARTMENT',
        promoter: 'Demo Promoter Group B',
        projectName: 'Demo Residences',
        areaSqFt: 1450,
        valuationMidLakhs: null,
        valuationMinLakhs: null,
        valuationMaxLakhs: null,
        confidenceLabel: 'INSUFFICIENT_DATA',
        riskStatus: 'NOT_LOCATED',
        evidenceStatus: 'DEMONSTRATION',
        unresolvedIssues: ['DEMONSTRATION: BU/occupancy certificate not uploaded'],
      },
    ]);
  }

  const summary = useMemo(() => {
    const valued = assets.filter((a) => typeof a.valuationMidLakhs === 'number' && a.valuationMidLakhs > 0);
    const totalMin = valued.reduce((s, a) => s + (a.valuationMinLakhs ?? a.valuationMidLakhs ?? 0), 0);
    const totalMax = valued.reduce((s, a) => s + (a.valuationMaxLakhs ?? a.valuationMidLakhs ?? 0), 0);

    const promoterMap: Record<string, number> = {};
    const geoMap: Record<string, number> = {};
    for (const a of assets) {
      if (a.promoter.trim()) promoterMap[a.promoter.trim()] = (promoterMap[a.promoter.trim()] ?? 0) + 1;
      const geo = `${a.locality}, ${a.city}`;
      geoMap[geo] = (geoMap[geo] ?? 0) + 1;
    }

    const sharedPromoters = Object.entries(promoterMap).filter(([, c]) => c > 1);
    const unresolvedCount = assets.reduce((s, a) => s + a.unresolvedIssues.length, 0);

    return { valuedCount: valued.length, totalMin, totalMax, sharedPromoters, geoEntries: Object.entries(geoMap), unresolvedCount };
  }, [assets]);

  async function handleExportPdf() {
    if (assets.length === 0) return;
    setExporting(true);
    setExportMessage(null);
    try {
      const res = await fetch('/api/institutional/sample-dossier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portfolioName,
          organisationName: organisationName || undefined,
          isDemonstration,
          properties: assets.map((a) => ({
            id: a.id,
            title: a.title,
            locality: a.locality,
            city: a.city,
            assetCategory: a.assetCategory,
            promoter: a.promoter || null,
            projectName: a.projectName || null,
            areaSqFt: a.areaSqFt,
            valuationMidLakhs: a.valuationMidLakhs,
            valuationMinLakhs: a.valuationMinLakhs,
            valuationMaxLakhs: a.valuationMaxLakhs,
            confidenceLabel: a.confidenceLabel,
            riskStatus: a.riskStatus,
            evidenceStatus: a.evidenceStatus,
            unresolvedIssues: a.unresolvedIssues,
          })),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || `Export returned HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const reportId = res.headers.get('X-Proventa-Report-Id') || 'PORTFOLIO';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PROVENTA-${reportId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportMessage(`Exported PDF dossier (${reportId}).`);
    } catch (err) {
      setExportMessage(err instanceof Error ? err.message : 'Unable to export PDF.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#1E2736] pb-8">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <Layers className="w-4 h-4 text-[#C8A96E]" />
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8A96E]">
              Institutional Workspace · Portfolio Screening
            </span>
            {isDemonstration && <EvidenceStatusBadge status="DEMONSTRATION" />}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal text-[#F4EFE6]">
            Multi-Property Portfolio Screening &amp; Exposure Analysis
          </h1>
          <p className="text-sm text-[#C4BCB0]">
            Add properties directly or from the live Gujarat project registry to screen shared promoter exposure, geographic concentration, evidence gaps and aggregate valuation ranges. Export a PDF 1.4 executive dossier instantly.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={loadDemoPortfolio}
            className="px-4 py-2.5 border border-[#C8A96E]/50 text-[#C8A96E] hover:bg-[#C8A96E]/10 text-xs font-semibold uppercase tracking-[0.12em] rounded-[3px]"
          >
            Load DEMONSTRATION Pool
          </button>
          <button
            type="button"
            disabled={assets.length === 0 || exporting}
            onClick={handleExportPdf}
            className="px-5 py-2.5 bg-[#C8A96E] hover:bg-[#D9BC84] disabled:opacity-45 text-[#0A0E14] text-xs font-bold uppercase tracking-[0.12em] rounded-[3px] inline-flex items-center gap-2"
          >
            <FileDown className="w-4 h-4" />
            <span>{exporting ? 'Generating PDF...' : 'Export Portfolio PDF'}</span>
          </button>
        </div>
      </div>

      {exportMessage && (
        <div className="bg-[#0D131D] border border-[#C8A96E]/40 px-4 py-3 text-xs text-[#F4EFE6] rounded-[3px]">
          {exportMessage}
        </div>
      )}

      {/* Portfolio Metadata + Summary Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-[#0D131D] border border-[#1E2736] p-5 space-y-3 rounded-[3px]">
          <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[#C8A96E]">
            Portfolio Header
          </h2>
          <div>
            <label className="block text-[11px] text-[#C4BCB0] mb-1">Portfolio Name</label>
            <input
              type="text"
              value={portfolioName}
              onChange={(e) => setPortfolioName(e.target.value)}
              className="w-full px-3 py-2 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#C4BCB0] mb-1">Organisation (Optional)</label>
            <input
              type="text"
              placeholder="e.g. NBFC Credit Desk / Family Office"
              value={organisationName}
              onChange={(e) => setOrganisationName(e.target.value)}
              className="w-full px-3 py-2 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6]"
            />
          </div>
        </div>

        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-[#0D131D] border border-[#1E2736] p-4 rounded-[3px]">
            <p className="text-[10px] font-mono uppercase text-[#8A8374]">Properties</p>
            <p className="font-mono text-2xl font-bold text-[#F4EFE6] mt-1">{assets.length}</p>
            <p className="text-[10px] text-[#8A8374] mt-1">{summary.valuedCount} with indicative range</p>
          </div>
          <div className="bg-[#0D131D] border border-[#1E2736] p-4 rounded-[3px]">
            <p className="text-[10px] font-mono uppercase text-[#8A8374]">Aggregate Range</p>
            <p className="font-mono text-base font-bold text-[#C8A96E] mt-1">
              {summary.valuedCount > 0
                ? `₹${(summary.totalMin / 100).toFixed(2)}–${(summary.totalMax / 100).toFixed(2)} Cr`
                : 'INSUFFICIENT_DATA'}
            </p>
            <p className="text-[10px] text-[#8A8374] mt-1">{isDemonstration ? 'DEMONSTRATION' : 'User-submitted'}</p>
          </div>
          <div className="bg-[#0D131D] border border-[#1E2736] p-4 rounded-[3px]">
            <p className="text-[10px] font-mono uppercase text-[#8A8374]">Shared Promoters</p>
            <p className="font-mono text-2xl font-bold text-[#F4EFE6] mt-1">{summary.sharedPromoters.length}</p>
            <p className="text-[10px] text-[#8A8374] mt-1">
              {summary.sharedPromoters.length > 0 ? summary.sharedPromoters[0][0] : 'No overlap flagged'}
            </p>
          </div>
          <div className="bg-[#0D131D] border border-[#1E2736] p-4 rounded-[3px]">
            <p className="text-[10px] font-mono uppercase text-[#8A8374]">Open Evidence Gaps</p>
            <p className="font-mono text-2xl font-bold text-amber-300 mt-1">{summary.unresolvedCount}</p>
            <p className="text-[10px] text-[#8A8374] mt-1">Require verification</p>
          </div>
        </div>
      </div>

      {/* Add Manual Property + Search Published Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={addManualAsset} className="lg:col-span-6 bg-[#0D131D] border border-[#1E2736] p-6 rounded-[3px] space-y-4">
          <h2 className="text-sm font-semibold text-[#F4EFE6] flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#C8A96E]" />
            <span>Add Property to Screening Pool</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input
              type="text"
              required
              placeholder="Property / Asset Title *"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="px-3 py-2 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6] sm:col-span-2"
            />
            <input
              type="text"
              placeholder="Locality (e.g. GIFT City)"
              value={draft.locality}
              onChange={(e) => setDraft({ ...draft, locality: e.target.value })}
              className="px-3 py-2 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6]"
            />
            <input
              type="text"
              placeholder="City"
              value={draft.city}
              onChange={(e) => setDraft({ ...draft, city: e.target.value })}
              className="px-3 py-2 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6]"
            />
            <select
              value={draft.assetCategory}
              onChange={(e) => setDraft({ ...draft, assetCategory: e.target.value })}
              className="px-3 py-2 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6]"
            >
              <option value="RESIDENTIAL_APARTMENT">Residential Apartment</option>
              <option value="VILLA_INDEPENDENT_HOUSE">Villa / Independent House</option>
              <option value="COMMERCIAL_OFFICE">Commercial Office</option>
              <option value="RETAIL">Retail / Showroom</option>
              <option value="INDUSTRIAL_BUILDING">Industrial Building</option>
              <option value="WAREHOUSE_LOGISTICS">Warehouse / Logistics</option>
              <option value="INDUSTRIAL_PLOT">Industrial Plot</option>
            </select>
            <input
              type="text"
              placeholder="Promoter / Developer (for overlap check)"
              value={draft.promoter}
              onChange={(e) => setDraft({ ...draft, promoter: e.target.value })}
              className="px-3 py-2 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6]"
            />
            <input
              type="number"
              min="1"
              placeholder="Area sq.ft (optional)"
              value={draft.areaSqFt}
              onChange={(e) => setDraft({ ...draft, areaSqFt: e.target.value })}
              className="px-3 py-2 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6]"
            />
            <input
              type="number"
              min="0"
              step="0.1"
              placeholder="Indicative Value ₹ Lakhs (optional)"
              value={draft.valuationMidLakhs}
              onChange={(e) => setDraft({ ...draft, valuationMidLakhs: e.target.value })}
              className="px-3 py-2 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold uppercase tracking-[0.12em] rounded-[3px]"
          >
            Add Property
          </button>
        </form>

        <div className="lg:col-span-6 bg-[#0D131D] border border-[#1E2736] p-6 rounded-[3px] space-y-4">
          <h2 className="text-sm font-semibold text-[#F4EFE6] flex items-center gap-2">
            <Search className="w-4 h-4 text-[#C8A96E]" />
            <span>Add from Live Gujarat Project Registry</span>
          </h2>
          <input
            type="text"
            placeholder="Search by project name, developer or locality..."
            value={projectSearch}
            onChange={(e) => setProjectSearch(e.target.value)}
            className="w-full px-3 py-2 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6]"
          />
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {loadingProjects ? (
              <p className="text-xs text-[#8A8374]">Loading published registry...</p>
            ) : filteredProjects.length === 0 ? (
              <p className="text-xs text-[#8A8374]">
                No matching published project located in current registry snapshot.
              </p>
            ) : (
              filteredProjects.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 bg-[#0A0E14] border border-[#1E2736] px-3 py-2 rounded-[3px] text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#F4EFE6] truncate">{p.name}</p>
                    <p className="text-[11px] text-[#8A8374] truncate">
                      {p.developer || 'Promoter undisclosed'} · {p.locality?.name || p.district || 'Gujarat'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addFromProject(p)}
                    className="px-2.5 py-1 border border-[#C8A96E]/50 text-[#C8A96E] hover:bg-[#C8A96E]/10 text-[10px] font-bold uppercase rounded-[2px] whitespace-nowrap"
                  >
                    + Add
                  </button>
                </div>
              ))
            )}
          </div>
          <p className="text-[11px] text-[#8A8374]">
            Authenticated institutional teams can also manage persisted cases in{' '}
            <Link href="/price" className="text-[#C8A96E] hover:underline">Valuation Intelligence</Link>{' '}
            and{' '}
            <Link href="/dashboard/risk-intelligence" className="text-[#C8A96E] hover:underline">Risk Intelligence</Link>.
          </p>
        </div>
      </div>

      {/* Screening Table */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-2xl text-[#F4EFE6]">Portfolio Screening Ledger</h2>
          {assets.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setAssets([]);
                setIsDemonstration(false);
              }}
              className="text-xs text-[#8A8374] hover:text-rose-300"
            >
              Clear Pool
            </button>
          )}
        </div>

        {assets.length === 0 ? (
          <div className="bg-[#0D131D] border border-dashed border-[#2B3648] p-10 text-center space-y-3 rounded-[3px]">
            <AlertTriangle className="w-6 h-6 text-[#C8A96E] mx-auto" />
            <p className="text-sm font-semibold text-[#F4EFE6]">No properties in this screening session yet</p>
            <p className="text-xs text-[#8A8374] max-w-lg mx-auto">
              PROVENTA never pre-populates fake client holdings. Add your own properties above, select from the published Gujarat registry, or click <strong className="text-[#C8A96E]">Load DEMONSTRATION Pool</strong> to inspect an explicitly labelled format preview.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto bg-[#0D131D] border border-[#1E2736] rounded-[3px]">
            <table className="w-full min-w-[820px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#111722] border-b border-[#1E2736] text-[#C8A96E] font-mono text-[10px] uppercase tracking-[0.12em]">
                  <th className="p-3.5">Property &amp; Promoter</th>
                  <th className="p-3.5">Location &amp; Class</th>
                  <th className="p-3.5">Indicative Range</th>
                  <th className="p-3.5">Evidence / Risk</th>
                  <th className="p-3.5">Open Flags</th>
                  <th className="p-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2736]/70">
                {assets.map((a) => (
                  <tr key={a.id} className="hover:bg-[#111722]/50">
                    <td className="p-3.5">
                      <p className="font-semibold text-[#F4EFE6]">{a.title}</p>
                      <p className="text-[11px] text-[#8A8374]">{a.promoter || 'Promoter not provided'}</p>
                    </td>
                    <td className="p-3.5 text-[#C4BCB0]">
                      <div>{a.locality}, {a.city}</div>
                      <div className="text-[10px] font-mono text-[#8A8374]">{a.assetCategory}</div>
                    </td>
                    <td className="p-3.5 font-mono text-[#F4EFE6]">
                      {a.valuationMidLakhs !== null
                        ? `₹${a.valuationMinLakhs}–${a.valuationMaxLakhs} L`
                        : 'INSUFFICIENT_DATA'}
                    </td>
                    <td className="p-3.5 space-y-1">
                      <div><EvidenceStatusBadge status={a.evidenceStatus} /></div>
                      <div><EvidenceStatusBadge status={a.riskStatus} /></div>
                    </td>
                    <td className="p-3.5 text-[11px] text-[#C4BCB0] max-w-[220px]">
                      {a.unresolvedIssues.slice(0, 2).join(' · ')}
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setAssets((prev) => prev.filter((x) => x.id !== a.id))}
                        aria-label={`Remove ${a.title}`}
                        className="p-1.5 text-[#8A8374] hover:text-rose-300"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="bg-[#0D131D]/80 border border-[#1E2736] p-5 flex items-start gap-3 text-[11px] text-[#8A8374] leading-relaxed rounded-[3px]">
        <ShieldAlert className="w-4 h-4 text-[#C8A96E] shrink-0 mt-0.5" />
        <p>{INSTITUTIONAL_LEGAL_DISCLAIMER}</p>
      </div>
    </div>
  );
}
