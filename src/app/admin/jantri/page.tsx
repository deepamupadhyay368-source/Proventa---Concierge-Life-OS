'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  FileText,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

interface JantriEditionItem {
  id: string;
  jantriEdition: string;
  effectiveDate: string;
  expiryDate: string | null;
  tpSchemeNo: string | null;
  finalPlotNo: string | null;
  surveyNumber: string | null;
  zone: string | null;
  landUseCategory: string;
  isStatutoryFloorOnly: boolean;
  rateUnit: string;
  residentialLandRateSqMeter: number | null;
  residentialApartmentRateSqFt: number;
  commercialShopRateSqFt: number | null;
  commercialOfficeRateSqFt: number | null;
  industrialRateSqFt: number | null;
  verificationStatus: string;
  locality: { id: string; name: string; slug: string; city: string };
  source: { id: string; name: string; code: string };
  sourceDocument: { id: string; title: string; fileName: string; checksumSha256: string | null } | null;
}

export default function AdminJantriEditionsPage() {
  const [items, setItems] = useState<JantriEditionItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [activeOnly, setActiveOnly] = useState(false);
  const [editionFilter, setEditionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadBenchmarks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ limit: '100' });
      if (activeOnly) qs.set('activeOnly', 'true');
      if (editionFilter.trim()) qs.set('edition', editionFilter.trim());
      const res = await fetch(`/api/admin/evidence/jantri?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setItems(json.data || []);
      setTotalCount(json.totalCount ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Jantri editions.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [activeOnly, editionFilter]);

  useEffect(() => {
    void loadBenchmarks();
  }, [loadBenchmarks]);

  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F5F1E8] px-6 py-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/10 pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#C2A373]">
              <BookOpen className="w-4 h-4" />
              <span>Evidence Governance · Statutory Reference</span>
            </div>
            <h1 className="text-2xl font-serif text-[#FCFBF7]">
              Gujarat Jantri Edition History
            </h1>
            <p className="text-xs text-[#CFC8BA] max-w-2xl">
              Append-only statutory minimum valuation floors for stamp duty &amp; registration reference.
              Jantri rates are <strong>never</strong> substituted for verified registered market transaction prices.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin/transactions"
              className="inline-flex items-center gap-2 px-3 py-2 text-xs border border-white/15 bg-[#111722]/5 hover:bg-[#161E2B]/10 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Registered Deeds
            </Link>
            <button
              type="button"
              onClick={() => void loadBenchmarks()}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs border border-[#C2A373]/40 text-[#C2A373] hover:bg-[#C2A373]/10 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={editionFilter}
            onChange={(e) => setEditionFilter(e.target.value)}
            placeholder="Filter edition (e.g. 2024_25)"
            className="px-3 py-2 text-xs bg-[#11161F] border border-white/15 text-[#F5F1E8] placeholder:text-white/40 focus:outline-none focus:border-[#C2A373]"
          />
          <label className="inline-flex items-center gap-2 text-xs text-[#CFC8BA] cursor-pointer">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(e) => setActiveOnly(e.target.checked)}
              className="accent-[#C2A373]"
            />
            Active editions only (no expiry date)
          </label>
          <span className="ml-auto text-xs text-[#9E978B]">
            Showing {items.length} of {totalCount} statutory record(s)
          </span>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-4 border border-red-500/40 bg-red-500/10 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="p-10 border border-white/10 bg-[#11161F] text-center text-xs text-[#9E978B]">
            Loading append-only Jantri editions...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 border border-white/10 bg-[#11161F] text-center space-y-2">
            <p className="text-sm text-[#FCFBF7]">No Jantri editions recorded for the current filter.</p>
            <p className="text-xs text-[#9E978B]">
              Use the authorised Admin Evidence Import API (<code>GUJARAT_JANTRI</code>) to ingest official Government Resolution schedules with SourceDocument checksums.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-white/10 bg-[#11161F]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-[#111722]/5 uppercase tracking-wider text-[10px] text-[#C2A373]">
                <tr>
                  <th className="px-4 py-3">Edition / Status</th>
                  <th className="px-4 py-3">Locality &amp; Parcel</th>
                  <th className="px-4 py-3">Land Use &amp; Floor</th>
                  <th className="px-4 py-3">Apt Rate (₹/sq.ft)</th>
                  <th className="px-4 py-3">Effective / Expiry</th>
                  <th className="px-4 py-3">Provenance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {items.map((row) => {
                  const isActive = row.expiryDate === null;
                  return (
                    <tr key={row.id} className="hover:bg-[#161E2B]/[0.03]">
                      <td className="px-4 py-3">
                        <div className="font-mono text-[#FCFBF7]">{row.jantriEdition}</div>
                        <span
                          className={`inline-block mt-1 px-1.5 py-0.5 text-[10px] border ${
                            isActive
                              ? 'border-emerald-500/40 text-emerald-300 bg-emerald-500/10'
                              : 'border-white/15 text-[#9E978B] bg-[#111722]/5'
                          }`}
                        >
                          {isActive ? 'ACTIVE' : 'HISTORICAL'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[#FCFBF7]">{row.locality.name}</div>
                        <div className="text-[11px] text-[#9E978B]">
                          {row.tpSchemeNo ? `TP: ${row.tpSchemeNo}` : 'TP: —'} ·{' '}
                          {row.surveyNumber ? `Survey: ${row.surveyNumber}` : 'Survey: —'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div>{row.landUseCategory}</div>
                        <div className="inline-flex items-center gap-1 mt-1 text-[10px] text-amber-300">
                          <ShieldCheck className="w-3 h-3" />
                          {row.isStatutoryFloorOnly ? 'Statutory Floor Only' : 'Review Required'}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[#FCFBF7]">
                        ₹{row.residentialApartmentRateSqFt.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-[#CFC8BA]">
                        <div>From: {row.effectiveDate.slice(0, 10)}</div>
                        <div className="text-[#9E978B]">
                          Until: {row.expiryDate ? row.expiryDate.slice(0, 10) : 'Current'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[#CFC8BA]">{row.source.code}</div>
                        {row.sourceDocument ? (
                          <div className="inline-flex items-center gap-1 text-[10px] text-[#9E978B]">
                            <FileText className="w-3 h-3" />
                            <span>
                              {row.sourceDocument.fileName}
                              {row.sourceDocument.checksumSha256
                                ? ` · ${row.sourceDocument.checksumSha256.slice(0, 10)}…`
                                : ''}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-[#9E978B]">No linked PDF</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
