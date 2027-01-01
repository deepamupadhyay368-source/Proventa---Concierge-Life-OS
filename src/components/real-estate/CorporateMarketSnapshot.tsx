'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Building2, CheckCircle2, MapPin, TrendingUp } from 'lucide-react';
import { DataTable, PageContainer, SectionHeader, StatusBadge } from '@/components/ui/institutional';

interface CorridorBenchmark {
  slug: string;
  name: string;
  city: string;
  zone: string;
  benchmark: {
    status: 'RELIABLE' | 'INSUFFICIENT_DATA';
    formattedMedianPriceSqFt: string | null;
    medianPriceSqFtPaise: string | null;
    averageRentalYieldPct: number | null;
    observationCount: number;
    latestReportingPeriod: string | null;
    sources: string[];
  };
}

interface PublishedProject {
  id: string;
  slug: string;
  name: string;
  developer: string | null;
  reraNumber: string | null;
  district: string | null;
  possessionStatus: string | null;
  locality?: { name: string; city: string } | null;
}

export function CorporateMarketSnapshot() {
  const [corridors, setCorridors] = useState<CorridorBenchmark[]>([]);
  const [projects, setProjects] = useState<PublishedProject[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/real-estate/market?segment=RESIDENTIAL')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/projects')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([marketJson, projectJson]) => {
      if (!active) return;
      if (Array.isArray(marketJson?.corridors)) setCorridors(marketJson.corridors);
      if (Array.isArray(projectJson?.data)) setProjects(projectJson.data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const topCorridors = corridors.slice(0, 6);
  const maxPaise = Math.max(
    1,
    ...topCorridors.map((c) => Number(c.benchmark?.medianPriceSqFtPaise || 0))
  );

  return (
    <>
      {/* SECTION 4 — PROJECT INTELLIGENCE */}
      <section className="bg-[#FCFBF7] border-b border-[#1E2736] py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8A96E]">
                Project Intelligence
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F4EFE6]">
                Verified Developments &amp; Regulatory Records
              </h2>
              <p className="text-sm text-[#C4BCB0] leading-relaxed">
                Inspect structured Gujarat RERA project dossiers, developer histories, carpet-area configurations, and side-by-side project comparisons sourced from official regulatory disclosures.
              </p>
              <div className="pt-2">
                <Link
                  href="/project-intelligence"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C8A96E] hover:bg-[#13221B] text-[#FCFBF7] text-xs font-semibold rounded-[3px] transition-colors"
                >
                  <span>Explore Project Intelligence</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#C8A96E]" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="relative aspect-[16/9] w-full border border-[#1E2736] rounded-[4px] overflow-hidden bg-[#F5F1E8]">
                <Image
                  src="/images/proventa-corporate-projects.webp"
                  alt="Modern residential towers in natural daylight"
                  fill
                  loading="lazy"
                  sizes="(max-width: 1024px) 100vw, 60vw"
                  className="object-cover object-center"
                />
              </div>
            </div>
          </div>

          {/* Live Verified Projects Strip */}
          {projects.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {projects.slice(0, 3).map((project) => (
                <Link
                  key={project.id}
                  href={`/project-intelligence/${project.slug}`}
                  className="bg-[#FCFBF7] border border-[#1E2736] hover:border-[#C8A96E] rounded-[4px] p-6 space-y-3 transition-colors flex flex-col justify-between shadow-[0_1px_2px_rgba(38,50,56,0.04)]"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-300 font-medium">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Published RERA Record
                      </span>
                      <span className="text-[#C4BCB0] font-mono text-[10px]">
                        {project.district || 'Gujarat'}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#F4EFE6]">{project.name}</h3>
                    <p className="text-xs text-[#C4BCB0]">
                      {project.developer || 'Verified Developer'}
                      {project.locality?.name ? ` · ${project.locality.name}` : ''}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#1E2736] flex items-center justify-between text-[11px] text-[#C4BCB0]">
                    <span className="font-mono truncate max-w-[70%]">
                      {project.reraNumber || 'Regulatory Filing'}
                    </span>
                    <span className="text-[#C8A96E] font-semibold">Dossier &rarr;</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="bg-[#F5F1E8] border border-[#1E2736] rounded-[4px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Building2 className="w-5 h-5 text-[#C8A96E] shrink-0" />
                <p className="text-xs text-[#C4BCB0]">
                  {loading
                    ? 'Loading published RERA project records…'
                    : 'Browse all verified Ahmedabad and Gandhinagar residential projects in the Project Intelligence registry.'}
                </p>
              </div>
              <Link
                href="/project-intelligence"
                className="text-xs font-semibold text-[#C8A96E] hover:underline shrink-0"
              >
                Open Directory &rarr;
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 5 — MARKET INTELLIGENCE */}
      <section className="bg-[#F5F1E8] border-t border-[#1E2736] py-16 lg:py-20">
        <PageContainer className="space-y-8">
          <SectionHeader
            eyebrow="Market Intelligence · Verified Feed"
            title="Sourced Locality Benchmarks & Market Comparisons"
            subtitle="Every benchmark is computed directly from verified database observations with explicit reporting periods and provenance. Corridors with fewer than 3 observations disclose INSUFFICIENT_DATA."
            actions={
              <Link
                href="/market-intelligence"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FCFBF7] hover:bg-[#161E2B] border border-[#1E2736] text-[#F4EFE6] text-xs font-semibold rounded-[3px] transition-colors"
              >
                <TrendingUp className="w-3.5 h-3.5 text-[#C8A96E]" />
                <span>Compare All 13 Corridors</span>
              </Link>
            }
          />

          <DataTable className="border-t-2 border-t-[#C8A96E]">
            <thead>
              <tr className="border-b border-[#1E2736] bg-[#0D131D] text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[#C4BCB0]">
                <th className="py-3.5 px-5">Locality / Corridor</th>
                <th className="py-3.5 px-4">Median Rate</th>
                <th className="py-3.5 px-4">Relative Index</th>
                <th className="py-3.5 px-4">Rental Yield</th>
                <th className="py-3.5 px-4">Status &amp; Obs.</th>
                <th className="py-3.5 px-5">Source Date &amp; Provenance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2736] text-xs">
              {topCorridors.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-5 text-center text-[#C4BCB0]">
                    {loading
                      ? 'Loading live market intelligence benchmarks…'
                      : 'Open Market Intelligence to inspect all 13 Ahmedabad and Gandhinagar corridors.'}
                  </td>
                </tr>
              ) : (
                topCorridors.map((c) => {
                  const paise = Number(c.benchmark?.medianPriceSqFtPaise || 0);
                  const pct = c.benchmark.status === 'RELIABLE' && paise > 0 ? Math.max(12, Math.round((paise / maxPaise) * 100)) : 0;
                  return (
                    <tr key={c.slug} className="hover:bg-[#F5F1E8]/80 transition-colors">
                      <td className="py-3.5 px-5 font-semibold text-[#F4EFE6]">
                        <Link href={`/market-intelligence?locality=${encodeURIComponent(c.name)}`} className="hover:text-[#C8A96E] inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#C8A96E]" />
                          <span>{c.name}</span>
                          <span className="text-[10px] font-normal text-[#C4BCB0]">({c.city})</span>
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-[#F4EFE6]">
                        {c.benchmark.status === 'RELIABLE' && c.benchmark.formattedMedianPriceSqFt
                          ? c.benchmark.formattedMedianPriceSqFt
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4 w-40">
                        <div className="h-2 w-full bg-[#0D131D] overflow-hidden rounded-[2px]">
                          {pct > 0 && <div className="h-full bg-[#C8A96E]" style={{ width: `${pct}%` }} />}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#F4EFE6]">
                        {c.benchmark.averageRentalYieldPct !== null
                          ? `${c.benchmark.averageRentalYieldPct.toFixed(2)}%`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums">
                        <StatusBadge tone={c.benchmark.status === 'RELIABLE' ? 'success' : 'warning'}>
                          {c.benchmark.status === 'RELIABLE' ? `RELIABLE · ${c.benchmark.observationCount}` : `INSUFFICIENT_DATA · ${c.benchmark.observationCount}`}
                        </StatusBadge>
                      </td>
                      <td className="py-3.5 px-5 text-[#C4BCB0]">
                        {c.benchmark.latestReportingPeriod || 'Awaiting ≥3 verified records'}
                        {c.benchmark.sources?.length ? ` · ${c.benchmark.sources[0]}` : ''}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </DataTable>
        </PageContainer>
      </section>
    </>
  );
}
