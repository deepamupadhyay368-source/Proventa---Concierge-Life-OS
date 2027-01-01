'use client';

import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, Database, Layers, Play, RefreshCw, ShieldCheck } from 'lucide-react';
import { AVM_GOVERNANCE_NOTICE } from '@/lib/avm/types';

export default function AdminAvmDashboardPage() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [trainAsset, setTrainAsset] = useState('RESIDENTIAL_APARTMENT');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function loadOverview() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/avm/overview');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load AVM dashboard.');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load AVM overview.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  async function handleRunTraining() {
    setBusy(true);
    setStatusMsg(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/avm/train', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetCategory: trainAsset, city: 'Ahmedabad', lambda: 1.0 }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Training run failed.');
      setStatusMsg(
        `Training run recorded (${json.trainingRun.status}): ${json.trainingRun.readinessNotes || 'Shadow artifact logged.'}`
      );
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Training run error.');
    } finally {
      setBusy(false);
    }
  }

  const inv = (data?.inventory ?? {}) as Record<string, unknown>;
  const runs = (data?.trainingRuns ?? []) as Array<Record<string, unknown>>;
  const models = (data?.modelVersions ?? []) as Array<Record<string, unknown>>;
  const alerts = (data?.driftAlerts ?? []) as Array<Record<string, unknown>>;
  const byLocality = (inv.byLocality ?? {}) as Record<string, number>;
  const byCategory = (inv.byCategory ?? {}) as Record<string, number>;

  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-[#111722] border border-[#1E2736] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8A96E]">
              PROVENTA INTERNAL ML GOVERNANCE · AHMEDABAD &amp; GUJARAT
            </p>
            <h1 className="text-2xl font-bold text-[#F4EFE6] mt-1">
              AVM Training, Validation &amp; Drift Dashboard
            </h1>
            <p className="text-xs text-[#C4BCB0] mt-1">
              Verified Ground-Truth Inventory · Anti-Leakage Temporal Holdouts · Shadow/Champion Model Registry
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={trainAsset}
              onChange={(e) => setTrainAsset(e.target.value)}
              className="h-9 px-3 border border-[#1E2736] text-xs bg-[#111722]"
            >
              <option value="RESIDENTIAL_APARTMENT">RESIDENTIAL APARTMENT</option>
              <option value="VILLA_INDEPENDENT_HOUSE">VILLA / INDEPENDENT HOUSE</option>
              <option value="COMMERCIAL_OFFICE">COMMERCIAL OFFICE (RENTAL)</option>
              <option value="WAREHOUSE_LOGISTICS">WAREHOUSE / LOGISTICS (RENTAL)</option>
              <option value="VACANT_URBAN_LAND">VACANT URBAN LAND</option>
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={handleRunTraining}
              className="inline-flex items-center gap-1.5 px-4 h-9 bg-[#C8A96E] text-[#0A0E14] text-xs font-semibold rounded-xs disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{busy ? 'Running...' : 'Run Shadow Training'}</span>
            </button>
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-1.5 px-3 h-9 border border-[#1E2736] bg-[#111722] text-xs font-semibold text-[#F4EFE6] rounded-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {error && <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">{error}</div>}
        {statusMsg && <div className="p-3 bg-emerald-950/40 border border-emerald-700/50 text-xs text-emerald-300">{statusMsg}</div>}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-[#111722] border border-[#1E2736] p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase text-[#C4BCB0]">
              <Database className="h-3.5 w-3.5 text-[#C8A96E]" /> Total Observations
            </div>
            <p className="text-2xl font-bold mt-2">{loading ? '—' : String(inv.totalRecords ?? 0)}</p>
          </div>
          <div className="bg-[#111722] border border-[#1E2736] p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase text-[#C4BCB0]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C8A96E]" /> Eligible Sale Deeds
            </div>
            <p className="text-2xl font-bold mt-2">{loading ? '—' : String(inv.eligibleSaleRecords ?? 0)}</p>
          </div>
          <div className="bg-[#111722] border border-[#1E2736] p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase text-[#C4BCB0]">
              <Layers className="h-3.5 w-3.5 text-[#C8A96E]" /> Verified / Unverified
            </div>
            <p className="text-2xl font-bold mt-2">
              {loading ? '—' : `${inv.verifiedCount ?? 0} / ${inv.unverifiedCount ?? 0}`}
            </p>
          </div>
          <div className="bg-[#111722] border border-[#1E2736] p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase text-[#C4BCB0]">
              <Activity className="h-3.5 w-3.5 text-[#C8A96E]" /> Registered Models
            </div>
            <p className="text-2xl font-bold mt-2">{loading ? '—' : String(models.length)}</p>
          </div>
          <div className="bg-[#111722] border border-[#1E2736] p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase text-[#C4BCB0]">
              <AlertTriangle className="h-3.5 w-3.5 text-[#C8A96E]" /> Active Drift Alerts
            </div>
            <p className="text-2xl font-bold mt-2">
              {loading ? '—' : String(alerts.filter((a) => !a.isResolved).length)}
            </p>
          </div>
        </div>

        {/* Coverage Tables */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#111722] border border-[#1E2736] p-5">
            <h2 className="text-sm font-bold text-[#F4EFE6] mb-3">Coverage by Locality</h2>
            {Object.keys(byLocality).length === 0 ? (
              <p className="text-xs text-[#C4BCB0]">No verified observations ingested yet (awaiting licensed Gujarat feeds).</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {Object.entries(byLocality).map(([loc, cnt]) => (
                  <div key={loc} className="flex justify-between py-1 border-b border-[#1E2736]">
                    <span className="font-medium">{loc}</span>
                    <span className="font-mono">{cnt}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="bg-[#111722] border border-[#1E2736] p-5">
            <h2 className="text-sm font-bold text-[#F4EFE6] mb-3">Coverage by Property Category</h2>
            {Object.keys(byCategory).length === 0 ? (
              <p className="text-xs text-[#C4BCB0]">No asset-category observations recorded yet.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {Object.entries(byCategory).map(([cat, cnt]) => (
                  <div key={cat} className="flex justify-between py-1 border-b border-[#1E2736]">
                    <span className="font-medium">{cat.replace(/_/g, ' ')}</span>
                    <span className="font-mono">{cnt}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Training Runs Table */}
        <div className="bg-[#111722] border border-[#1E2736] p-5">
          <h2 className="text-sm font-bold text-[#F4EFE6] mb-3">Walk-Forward Training Runs &amp; Holdout Metrics</h2>
          {runs.length === 0 ? (
            <p className="text-xs text-[#C4BCB0]">No training runs executed yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1E2736] text-[#C4BCB0]">
                    <th className="py-2 pr-4">Asset</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Train / Val / Test</th>
                    <th className="py-2 pr-4">MdAPE / MPE</th>
                    <th className="py-2 pr-4">Within ±10% / ±20%</th>
                    <th className="py-2">Readiness Gate</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r) => (
                    <tr key={String(r.id)} className="border-b border-[#1E2736]">
                      <td className="py-2 pr-4 font-semibold">{String(r.assetCategory)}</td>
                      <td className="py-2 pr-4">{String(r.status)}</td>
                      <td className="py-2 pr-4 font-mono">{`${r.trainCount} / ${r.valCount} / ${r.testCount}`}</td>
                      <td className="py-2 pr-4">{r.mdapePct !== null ? `${r.mdapePct}% / ${r.mpePct}%` : 'Abstained'}</td>
                      <td className="py-2 pr-4">{r.within10Pct !== null ? `${r.within10Pct}% / ${r.within20Pct}%` : '—'}</td>
                      <td className="py-2 text-[#C4BCB0]">{String(r.readinessNotes || '')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Governance Banner */}
        <div className="bg-[#111722] border border-[#1E2736] p-4 text-[11px] text-[#C4BCB0] leading-relaxed">
          {AVM_GOVERNANCE_NOTICE}
        </div>
      </div>
    </div>
  );
}
