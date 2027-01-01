'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  Database,
  ArrowRight,
  Filter,
  RefreshCw,
  AlertTriangle,
  Scale,
  FileSpreadsheet,
  ExternalLink,
} from 'lucide-react';

interface LocalityCoverageItem {
  id: string;
  slug: string;
  name: string;
  city: string;
  zone: string | null;
  entityKind?: string;
  corridors?: Array<{ slug: string; name: string; isPrimaryCorridor: boolean }>;
  totalRecords: number;
  verifiedTransactionsCount: number;
  avmEligibleTransactionsCount?: number;
  pendingTransactionsCount: number;
  needsHumanReviewTransactionsCount?: number;
  duplicateTransactionsCount?: number;
  supersededTransactionsCount?: number;
  verifiedListingsCount: number;
  pendingListingsCount: number;
  verifiedJantriCount: number;
  activeJantriEdition?: string | null;
  totalProjects: number;
  valuationEligibility: 'VERIFIED_VALUATION_ELIGIBLE' | 'PRELIMINARY_CALIBRATION' | 'INSUFFICIENT_DATA' | 'RESTRICTED';
  valuationReady: boolean;
  evidenceGaps: string[];
  projects?: Array<{ id: string; name: string; slug: string; valuationEligibility: string }>;
  updatedAt?: string;
}

interface PlatformSummary {
  localitiesTotal: number;
  ahmedabadLocalities: number;
  gandhinagarLocalities: number;
  industrialBeltsConfigured: string[];
  corridorsTotal: number;
  sroOfficesTotal: number;
  transactions: {
    verified: number;
    avmEligible: number;
    pending: number;
    needsHumanReview: number;
    duplicate: number;
    rejected: number;
    superseded: number;
  };
  jantriByCategory: {
    totalBenchmarks: number;
    residentialApartment: number;
    residentialLand: number;
    commercialShop: number;
    commercialOffice: number;
    industrial: number;
  };
  gujrera: {
    sourcesRegistered: number;
    importBatchesTotal: number;
    disclosuresTotal: number;
    developerSnapshotsTotal: number;
    restrictedSources: number;
  };
  sourceFreshness: {
    totalSources: number;
    approvedSources: number;
    oldestVerifiedDate: string | null;
    newestVerifiedDate: string | null;
    staleSourcesOver180Days: number;
  };
}

const PRIORITY_LOCALITY_SLUGS = ['south-bopal', 'shela', 'gota', 'science-city'];
const PLANNED_INDUSTRIAL_SLUGS = ['sanand', 'changodar'];

export default function AdminCoverageDashboardPage() {
  const [coverageData, setCoverageData] = useState<LocalityCoverageItem[]>([]);
  const [platformSummary, setPlatformSummary] = useState<PlatformSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [reassessingLocalityId, setReassessingLocalityId] = useState<string | null>(null);
  const [filterScope, setFilterScope] = useState<'PRIORITY' | 'INDUSTRIAL' | 'ALL'>('ALL');
  const [filterEligibility, setFilterEligibility] = useState<string>('ALL');

  const loadCoverage = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/evidence/coverage');
      const json = await res.json();
      if (json.success && json.data) {
        setCoverageData(json.data);
        if (json.platformSummary) setPlatformSummary(json.platformSummary);
      }
    } catch (err) {
      console.error('Failed to load coverage dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCoverage();
  }, []);

  const handleReassess = async (locId: string) => {
    try {
      setReassessingLocalityId(locId);
      const res = await fetch(`/api/admin/evidence/coverage?localityId=${locId}`);
      const json = await res.json();
      if (json.success) {
        await loadCoverage();
      }
    } catch (err) {
      console.error('Failed to reassess coverage:', err);
    } finally {
      setReassessingLocalityId(null);
    }
  };

  const filteredLocalities = coverageData.filter((loc) => {
    if (filterScope === 'PRIORITY' && !PRIORITY_LOCALITY_SLUGS.includes(loc.slug)) {
      return false;
    }
    if (
      filterScope === 'INDUSTRIAL' &&
      loc.entityKind !== 'INDUSTRIAL_BELT' &&
      !PLANNED_INDUSTRIAL_SLUGS.includes(loc.slug)
    ) {
      return false;
    }
    if (filterEligibility !== 'ALL' && loc.valuationEligibility !== filterEligibility) {
      return false;
    }
    return true;
  });

  const aggregateStats = {
    totalRecords: coverageData.reduce((acc, curr) => acc + curr.totalRecords, 0),
    verifiedTransactions: coverageData.reduce((acc, curr) => acc + curr.verifiedTransactionsCount, 0),
    pendingTransactions: coverageData.reduce((acc, curr) => acc + curr.pendingTransactionsCount, 0),
    eligibleCount: coverageData.filter((c) => c.valuationEligibility === 'VERIFIED_VALUATION_ELIGIBLE').length,
    calibrationCount: coverageData.filter((c) => c.valuationEligibility === 'PRELIMINARY_CALIBRATION').length,
    insufficientCount: coverageData.filter((c) => c.valuationEligibility === 'INSUFFICIENT_DATA').length,
  };

  return (
    <div className="space-y-8 font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#1E2736] pb-5">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8A96E] font-bold">
            PROVENTA Intelligence &bull; Evidence Quality Governance
          </span>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#F4EFE6] tracking-tight mt-1">
            Data Coverage & Valuation Eligibility Dashboard
          </h1>
          <p className="text-xs text-[#C4BCB0] mt-1 max-w-3xl leading-relaxed">
            Deterministic valuation readiness determined strictly by empirical evidence criteria (minimum 3 verified deeds, recent 180-day market observations, and statutory Jantri anchor). No arbitrary percentage confidence scores.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadCoverage}
            disabled={loading}
            className="px-3.5 py-2 bg-[#111722] border border-[#1E2736] text-[#F4EFE6] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#161E2B] transition-colors font-mono cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Audit</span>
          </button>
          <Link
            href="/admin/transactions"
            className="px-3.5 py-2 bg-[#C8A96E] text-[#0A0E14] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#D9BC84] font-mono"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Manage Evidence Ledger</span>
          </Link>
        </div>
      </div>

      {/* Aggregate Metric Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono">
        <div className="p-4 bg-[#111722] border border-[#1E2736] shadow-xs">
          <span className="text-[10px] font-bold text-[#C4BCB0] uppercase block">Total Evidence</span>
          <span className="text-2xl font-bold text-[#F4EFE6] mt-1 block">{aggregateStats.totalRecords}</span>
          <span className="text-[10px] text-[#C4BCB0]">Transactions &amp; Comps</span>
        </div>

        <div className="p-4 bg-[#111722] border border-[#1E2736] shadow-xs">
          <span className="text-[10px] font-bold text-emerald-300 uppercase block">Verified Deeds</span>
          <span className="text-2xl font-bold text-emerald-300 mt-1 block">{aggregateStats.verifiedTransactions}</span>
          <span className="text-[10px] text-emerald-600">Audit approved</span>
        </div>

        <div className="p-4 bg-[#111722] border border-[#1E2736] shadow-xs">
          <span className="text-[10px] font-bold text-amber-300 uppercase block">Pending Queue</span>
          <span className="text-2xl font-bold text-amber-300 mt-1 block">{aggregateStats.pendingTransactions}</span>
          <span className="text-[10px] text-amber-600">Awaiting verification</span>
        </div>

        <div className="p-4 bg-[#111722] border border-[#1E2736] shadow-xs">
          <span className="text-[10px] font-bold text-[#F4EFE6] uppercase block">Valuation Ready</span>
          <span className="text-2xl font-bold text-emerald-300 mt-1 block">{aggregateStats.eligibleCount}</span>
          <span className="text-[10px] text-[#C4BCB0]">Fully certified corridors</span>
        </div>

        <div className="p-4 bg-[#111722] border border-[#1E2736] shadow-xs">
          <span className="text-[10px] font-bold text-[#F4EFE6] uppercase block">Calibration Stage</span>
          <span className="text-2xl font-bold text-amber-300 mt-1 block">{aggregateStats.calibrationCount}</span>
          <span className="text-[10px] text-[#C4BCB0]">Partial coverage</span>
        </div>

        <div className="p-4 bg-[#111722] border border-[#1E2736] shadow-xs">
          <span className="text-[10px] font-bold text-[#F4EFE6] uppercase block">Insufficient Data</span>
          <span className="text-2xl font-bold text-[#C4BCB0] mt-1 block">{aggregateStats.insufficientCount}</span>
          <span className="text-[10px] text-[#C4BCB0]">Blocked from valuation</span>
        </div>
      </div>

      {/* Master 5.14 Platform Coverage Dimensions */}
      {platformSummary && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 font-mono text-xs">
          <div className="p-4 bg-[#111722] border border-[#1E2736] space-y-1.5">
            <span className="text-[10px] font-bold text-[#C8A96E] uppercase block">Geography &amp; SRO Offices</span>
            <div className="text-[#F4EFE6]">
              Localities: <strong>{platformSummary.localitiesTotal}</strong> ({platformSummary.ahmedabadLocalities} AHM / {platformSummary.gandhinagarLocalities} GND)
            </div>
            <div className="text-[#C4BCB0]">
              SRO Offices: {platformSummary.sroOfficesTotal} &bull; Corridors: {platformSummary.corridorsTotal}
            </div>
            <div className="text-[10px] text-[#8A8374]">
              Industrial belts: {platformSummary.industrialBeltsConfigured.length ? platformSummary.industrialBeltsConfigured.join(', ') : 'Sanand, Changodar (planned)'}
            </div>
          </div>

          <div className="p-4 bg-[#111722] border border-[#1E2736] space-y-1.5">
            <span className="text-[10px] font-bold text-[#C8A96E] uppercase block">Jantri Coverage by Category</span>
            <div className="text-[#F4EFE6]">Total Benchmarks: <strong>{platformSummary.jantriByCategory.totalBenchmarks}</strong></div>
            <div className="text-[#C4BCB0]">
              Apt: {platformSummary.jantriByCategory.residentialApartment} &bull; Land: {platformSummary.jantriByCategory.residentialLand} &bull; Shop: {platformSummary.jantriByCategory.commercialShop}
            </div>
            <div className="text-[10px] text-[#8A8374]">
              Office: {platformSummary.jantriByCategory.commercialOffice} &bull; Industrial: {platformSummary.jantriByCategory.industrial}
            </div>
          </div>

          <div className="p-4 bg-[#111722] border border-[#1E2736] space-y-1.5">
            <span className="text-[10px] font-bold text-[#C8A96E] uppercase block">GujRERA &amp; Governance</span>
            <div className="text-[#F4EFE6]">
              Disclosures: <strong>{platformSummary.gujrera.disclosuresTotal}</strong> &bull; Batches: {platformSummary.gujrera.importBatchesTotal}
            </div>
            <div className="text-[#C4BCB0]">
              Sources: {platformSummary.gujrera.sourcesRegistered} ({platformSummary.gujrera.restrictedSources} restricted)
            </div>
            <div className="text-[10px] text-[#8A8374]">
              Rejected: {platformSummary.transactions.rejected} &bull; Duplicates: {platformSummary.transactions.duplicate}
            </div>
          </div>

          <div className="p-4 bg-[#111722] border border-[#1E2736] space-y-1.5">
            <span className="text-[10px] font-bold text-[#C8A96E] uppercase block">Source Freshness</span>
            <div className="text-[#F4EFE6]">
              Approved: <strong>{platformSummary.sourceFreshness.approvedSources}</strong> / {platformSummary.sourceFreshness.totalSources}
            </div>
            <div className="text-[#C4BCB0]">
              Stale (&gt;180d): {platformSummary.sourceFreshness.staleSourcesOver180Days}
            </div>
            <div className="text-[10px] text-[#8A8374]">
              Latest: {platformSummary.sourceFreshness.newestVerifiedDate ? new Date(platformSummary.sourceFreshness.newestVerifiedDate).toLocaleDateString('en-IN') : 'None'}
            </div>
          </div>
        </div>
      )}

      {/* Filter and Scope Controls */}
      <div className="bg-[#111722] border border-[#1E2736] p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono font-bold uppercase text-[11px] text-[#F4EFE6]">Geographic Focus:</span>
          <button
            onClick={() => setFilterScope('PRIORITY')}
            className={`px-3 py-1 font-mono text-xs uppercase font-bold tracking-wider cursor-pointer ${
              filterScope === 'PRIORITY'
                ? 'bg-[#C8A96E] text-[#0A0E14]'
                : 'bg-[#0D131D] text-[#C4BCB0] hover:text-[#F4EFE6]'
            }`}
          >
            Phase 1 Residential
          </button>
          <button
            onClick={() => setFilterScope('INDUSTRIAL')}
            className={`px-3 py-1 font-mono text-xs uppercase font-bold tracking-wider cursor-pointer ${
              filterScope === 'INDUSTRIAL'
                ? 'bg-[#C8A96E] text-[#0A0E14]'
                : 'bg-[#0D131D] text-[#C4BCB0] hover:text-[#F4EFE6]'
            }`}
          >
            Industrial (Sanand / Changodar)
          </button>
          <button
            onClick={() => setFilterScope('ALL')}
            className={`px-3 py-1 font-mono text-xs uppercase font-bold tracking-wider cursor-pointer ${
              filterScope === 'ALL'
                ? 'bg-[#C8A96E] text-[#0A0E14]'
                : 'bg-[#0D131D] text-[#C4BCB0] hover:text-[#F4EFE6]'
            }`}
          >
            All Localities ({coverageData.length})
          </button>
        </div>

        <div className="flex items-center gap-2 font-mono">
          <span className="text-[#C4BCB0] text-[11px] uppercase">Eligibility Filter:</span>
          <select
            value={filterEligibility}
            onChange={(e) => setFilterEligibility(e.target.value)}
            className="h-8 px-2 bg-[#0D131D] border border-[#1E2736] text-xs font-mono text-[#F4EFE6]"
          >
            <option value="ALL">All Statuses</option>
            <option value="VERIFIED_VALUATION_ELIGIBLE">Verified Eligible</option>
            <option value="PRELIMINARY_CALIBRATION">Preliminary Calibration</option>
            <option value="INSUFFICIENT_DATA">Insufficient Data</option>
          </select>
        </div>
      </div>

      {/* Coverage Roster Cards */}
      <div className="space-y-4">
        {filteredLocalities.map((loc) => {
          const isReassessing = reassessingLocalityId === loc.id;
          const isPriority = PRIORITY_LOCALITY_SLUGS.includes(loc.slug);

          return (
            <div
              key={loc.id}
              className={`bg-[#111722] border p-6 transition-all shadow-xs space-y-4 ${
                loc.valuationEligibility === 'VERIFIED_VALUATION_ELIGIBLE'
                  ? 'border-emerald-400 border-l-4 border-l-emerald-600'
                  : loc.valuationEligibility === 'PRELIMINARY_CALIBRATION'
                  ? 'border-amber-700/50 border-l-4 border-l-amber-500'
                  : 'border-[#1E2736] border-l-4 border-l-stone-400'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#1E2736] pb-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-editorial text-xl sm:text-2xl font-bold text-[#F4EFE6]">
                      {loc.name}
                    </span>
                    {isPriority && (
                      <span className="px-2 py-0.5 bg-[#C8A96E]/10 text-[#C8A96E] border border-[#C8A96E]/30 font-mono text-[9px] font-bold uppercase tracking-wider">
                        Initial Focus Scope
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-[#C4BCB0]">
                      {loc.city} &bull; {loc.zone || 'Zone TBD'}
                    </span>
                  </div>
                  <div className="text-xs text-[#C4BCB0]">
                    Slug: <code className="font-mono text-[#F4EFE6]">{loc.slug}</code> &bull; Projects Tracked: {loc.totalProjects}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {/* Status Badge */}
                  {loc.valuationEligibility === 'VERIFIED_VALUATION_ELIGIBLE' ? (
                    <span className="px-3 py-1 bg-emerald-950/40 text-emerald-300 border border-emerald-700/50 text-xs font-mono font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>VALUATION ELIGIBLE</span>
                    </span>
                  ) : loc.valuationEligibility === 'PRELIMINARY_CALIBRATION' ? (
                    <span className="px-3 py-1 bg-amber-950/40 text-amber-300 border border-amber-700/50 text-xs font-mono font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      <span>CALIBRATION STAGING</span>
                    </span>
                  ) : (
                    <span className="px-3 py-1 bg-[#161E2B] text-[#C4BCB0] border border-[#1E2736] text-xs font-mono font-bold flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-[#8A8374]" />
                      <span>INSUFFICIENT DATA</span>
                    </span>
                  )}

                  <button
                    onClick={() => handleReassess(loc.id)}
                    disabled={isReassessing}
                    className="p-1.5 text-[#C4BCB0] hover:text-[#F4EFE6] hover:bg-[#161E2B] border border-[#1E2736] text-xs transition-colors"
                    title="Re-run deterministic rules"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isReassessing ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Evidence Dimensions Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono text-xs bg-[#0D131D] p-4 border border-[#1E2736]/50">
                <div>
                  <span className="text-[10px] text-[#C4BCB0] uppercase block">Verified Deeds (Rule: &ge;3)</span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-lg font-bold text-[#F4EFE6]">{loc.verifiedTransactionsCount}</span>
                    <span className="text-[10px] text-[#C4BCB0]">/ 3 required</span>
                  </div>
                  {loc.pendingTransactionsCount > 0 && (
                    <span className="text-[10px] text-amber-300 block">+{loc.pendingTransactionsCount} in pending queue</span>
                  )}
                </div>

                <div>
                  <span className="text-[10px] text-[#C4BCB0] uppercase block">Asking Comps (Rule: &ge;1)</span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-lg font-bold text-[#F4EFE6]">{loc.verifiedListingsCount}</span>
                    <span className="text-[10px] text-[#C4BCB0]">verified</span>
                  </div>
                  {loc.pendingListingsCount > 0 && (
                    <span className="text-[10px] text-amber-300 block">+{loc.pendingListingsCount} pending</span>
                  )}
                </div>

                <div>
                  <span className="text-[10px] text-[#C4BCB0] uppercase block">Govt Jantri Baseline (Rule: &ge;1)</span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-lg font-bold text-[#F4EFE6]">{loc.verifiedJantriCount}</span>
                    <span className="text-[10px] text-[#C4BCB0]">official rates</span>
                  </div>
                  <span className="text-[10px] text-[#C8A96E] block">Statutory circle anchor</span>
                </div>

                <div>
                  <span className="text-[10px] text-[#C4BCB0] uppercase block">Total Repository Density</span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-lg font-bold text-[#F4EFE6]">{loc.totalRecords}</span>
                    <span className="text-[10px] text-[#C4BCB0]">records</span>
                  </div>
                  <span className="text-[10px] text-[#C4BCB0] block">Last audit: {loc.updatedAt ? new Date(loc.updatedAt).toLocaleDateString('en-IN') : 'Live'}</span>
                </div>
              </div>

              {/* Explicit Evidence Gaps Breakdown */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-mono font-bold uppercase text-[#F4EFE6] block">
                  Deterministic Quality Audit &amp; Evidence Gaps:
                </span>
                {loc.evidenceGaps.length === 0 ? (
                  <div className="p-2.5 bg-emerald-950/40 border border-emerald-700/50 text-xs text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>All validation criteria fulfilled. This micro-market is certified for automated valuation calculation.</span>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {loc.evidenceGaps.map((gap, gIdx) => (
                      <div key={gIdx} className="p-2 bg-[#0D131D] border border-[#1E2736] text-xs text-[#C4BCB0] flex items-center gap-2 font-mono">
                        <AlertCircle className="w-3.5 h-3.5 text-[#8A8374] shrink-0" />
                        <span>{gap}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Links */}
              <div className="pt-2 border-t border-[#1E2736] flex items-center justify-between text-xs font-mono">
                <Link
                  href={`/admin/transactions?localityId=${loc.id}`}
                  className="text-[#F4EFE6] hover:text-[#C8A96E] font-bold flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#C8A96E]" />
                  <span>Inspect Transactions ({loc.verifiedTransactionsCount + loc.pendingTransactionsCount})</span>
                </Link>

                <Link
                  href={`/location-intelligence?locality=${loc.slug}`}
                  target="_blank"
                  className="text-[#C4BCB0] hover:text-[#F4EFE6] flex items-center gap-1 text-[11px]"
                >
                  <span>Preview Public Intelligence</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
