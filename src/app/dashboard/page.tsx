'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  Building,
  TrendingUp,
  Bookmark,
  FileText,
  Plus,
  ArrowUpRight,
  MapPin,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  DataTable,
  ExecutiveBanner,
  InstitutionalCard,
  InstitutionalCardContent,
  InstitutionalCardHeader,
  MetricDisplay,
  StatusBadge,
} from '@/components/ui/institutional';

interface PropertyOsRecord {
  id: string;
  title: string;
  locality: string;
  city: string;
  propertyType: string;
}

interface WatchlistRecord {
  id: string;
  targetType: string;
  targetIdOrSlug: string;
  targetLabel: string;
  alertFrequency: string;
}

interface CorridorRecord {
  slug: string;
  name: string;
  city: string;
  benchmark: {
    status: 'RELIABLE' | 'INSUFFICIENT_DATA';
    formattedMedianPriceSqFt: string | null;
    medianPriceSqFtPaise?: string | null;
    averageRentalYieldPct: number | null;
    observationCount: number;
    latestReportingPeriod: string | null;
    sources: string[];
  };
}

interface ReportRecord {
  id: string;
  reportType: string;
  title: string;
  createdAt: string;
}

export default function DashboardOverviewPage() {
  const { data: session } = useSession();
  const [properties, setProperties] = useState<PropertyOsRecord[]>([]);
  const [watchlists, setWatchlists] = useState<WatchlistRecord[]>([]);
  const [corridors, setCorridors] = useState<CorridorRecord[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/real-estate/property-os').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/real-estate/watchlists').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/real-estate/market?segment=RESIDENTIAL').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/real-estate/reports').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([osJson, wlJson, marketJson, repJson]) => {
      if (!active) return;
      if (Array.isArray(osJson?.properties)) setProperties(osJson.properties);
      if (Array.isArray(wlJson?.watchlists)) setWatchlists(wlJson.watchlists);
      if (Array.isArray(marketJson?.corridors)) setCorridors(marketJson.corridors);
      if (Array.isArray(repJson?.reports)) setReports(repJson.reports);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const reliableCorridors = corridors.filter((c) => c.benchmark?.status === 'RELIABLE');
  const firstName = session?.user?.name?.split(' ')[0] || 'Member';
  const maxCorridorObs = Math.max(1, ...corridors.slice(0, 6).map((c) => c.benchmark?.observationCount || 0));

  return (
    <div className="space-y-6">
      {/* Institutional Executive Welcome Masthead */}
      <ExecutiveBanner
        eyebrow="Member Intelligence Overview"
        title={`Welcome back, ${firstName}`}
        description="Monitor registered assets in your Property OS Vault, track micro-market reliability across Gujarat corridors, and run free multi-method valuations & due-diligence screening."
        badges={<StatusBadge tone="accent">Free Valuation Access</StatusBadge>}
        actions={
          <>
            <Link
              href="/price"
              className="h-10 px-4 bg-[#111722] hover:bg-[#161E2B] text-[#C8A96E] text-xs font-semibold uppercase tracking-wider rounded-[3px] inline-flex items-center gap-2 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Run Free Valuation</span>
            </Link>
            <Link
              href="/dashboard/risk-intelligence"
              className="h-10 px-4 border border-white/30 hover:bg-[#161E2B]/10 text-[#FFFFFF] text-xs font-semibold uppercase tracking-wider rounded-[3px] inline-flex items-center gap-2 transition-colors"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#C8A96E]" />
              <span>Risk Workbench</span>
            </Link>
          </>
        }
      />

      {/* Live API-Backed Metric Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricDisplay
          label="My Properties"
          value={loading ? '—' : properties.length}
          subtext="Private Property OS Vault"
          accent="forest"
          badge={<Building className="h-4 w-4 text-[#C8A96E]" />}
        />
        <MetricDisplay
          label="Saved Watchlists"
          value={loading ? '—' : watchlists.length}
          subtext="Tracked localities & assets"
          accent="brass"
          badge={<Bookmark className="h-4 w-4 text-[#C8A96E]" />}
        />
        <MetricDisplay
          label="Reliable Corridors"
          value={loading ? '—' : `${reliableCorridors.length} / ${corridors.length}`}
          subtext="Ahmedabad & Gandhinagar"
          accent="success"
          badge={<TrendingUp className="h-4 w-4 text-emerald-300" />}
        />
        <MetricDisplay
          label="Persisted Reports"
          value={loading ? '—' : reports.length}
          subtext="Institutional PDF dossiers"
          accent="forest"
          badge={<FileText className="h-4 w-4 text-[#C8A96E]" />}
        />
      </div>

      {/* My Properties & Saved Watchlists */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <InstitutionalCard className="lg:col-span-7 overflow-hidden">
          <InstitutionalCardHeader className="bg-[#0A0E14]/60">
            <div className="flex items-center gap-2">
              <Building className="h-4 w-4 text-[#C8A96E]" />
              <h2 className="text-sm font-bold text-[#F4EFE6]">Property OS Vault Ledger</h2>
            </div>
            <Link
              href="/property-os"
              className="text-xs font-semibold text-[#C8A96E] hover:underline inline-flex items-center gap-1"
            >
              <span>Manage Vault</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </InstitutionalCardHeader>

          <InstitutionalCardContent>
            {properties.length === 0 ? (
              <div className="p-6 bg-[#0A0E14] border border-[#1E2736] rounded-[4px] text-center space-y-3">
                <ShieldCheck className="h-6 w-6 text-[#C8A96E] mx-auto" />
                <p className="text-xs text-[#C4BCB0]">
                  No properties registered in your private Property OS Vault yet.
                </p>
                <Link
                  href="/property-os"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold rounded-[3px] transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Property</span>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#1E2736] border border-[#1E2736] rounded-[4px]">
                {properties.slice(0, 5).map((prop) => (
                  <div
                    key={prop.id}
                    className="p-3.5 bg-[#111722] hover:bg-[#161E2B] flex items-center justify-between gap-4 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-sm font-semibold text-[#F4EFE6] truncate">{prop.title}</div>
                      <div className="text-xs text-[#C4BCB0] flex items-center gap-1.5">
                        <MapPin className="h-3 w-3 text-[#C8A96E]" />
                        <span>{prop.locality}, {prop.city}</span>
                        <span>&bull;</span>
                        <span className="font-mono text-[10px]">{prop.propertyType}</span>
                      </div>
                    </div>
                    <Link
                      href="/property-os"
                      className="px-3 py-1.5 bg-[#0D131D] border border-[#1E2736] text-xs font-semibold text-[#C8A96E] hover:bg-[#C8A96E] hover:text-[#0A0E14] rounded-[3px] shrink-0 transition-colors"
                    >
                      Open
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </InstitutionalCardContent>
        </InstitutionalCard>

        <InstitutionalCard className="lg:col-span-5 overflow-hidden">
          <InstitutionalCardHeader className="bg-[#0A0E14]/60">
            <div className="flex items-center gap-2">
              <Bookmark className="h-4 w-4 text-[#C8A96E]" />
              <h2 className="text-sm font-bold text-[#F4EFE6]">Saved Watchlists</h2>
            </div>
            <Link
              href="/dashboard/watchlist"
              className="text-xs font-semibold text-[#C8A96E] hover:underline"
            >
              View All &rarr;
            </Link>
          </InstitutionalCardHeader>

          <InstitutionalCardContent>
            {watchlists.length === 0 ? (
              <div className="p-6 bg-[#0A0E14] border border-[#1E2736] rounded-[4px] text-center space-y-3">
                <p className="text-xs text-[#C4BCB0]">
                  Save any Gujarat locality, project, or Property ID to track verified market updates.
                </p>
                <Link
                  href="/market-intelligence"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111722] hover:bg-[#161E2B] border border-[#1E2736] text-[#F4EFE6] text-xs font-semibold rounded-[3px]"
                >
                  <span>Browse Markets</span>
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {watchlists.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="p-3 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F4EFE6] truncate">
                        {item.targetLabel}
                      </div>
                      <div className="text-[11px] font-mono text-[#C4BCB0]">
                        {item.targetType} &bull; {item.alertFrequency}
                      </div>
                    </div>
                    <StatusBadge tone="success">ACTIVE</StatusBadge>
                  </div>
                ))}
              </div>
            )}
          </InstitutionalCardContent>
        </InstitutionalCard>
      </div>

      {/* Market Intelligence Ledger Table */}
      <InstitutionalCard className="overflow-hidden border-t-2 border-t-[#C8A96E]">
        <InstitutionalCardHeader>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#C8A96E]" />
            <h2 className="text-sm font-bold text-[#F4EFE6]">Market Intelligence Corridor Ledger</h2>
          </div>
          <Link
            href="/market-intelligence"
            className="text-xs font-semibold text-[#C8A96E] hover:underline"
          >
            Full Benchmarks &rarr;
          </Link>
        </InstitutionalCardHeader>

        <DataTable className="border-0 rounded-none">
          <thead>
            <tr className="border-b border-[#1E2736] bg-[#0D131D] text-[10px] font-mono font-semibold uppercase tracking-wider text-[#C4BCB0]">
              <th className="py-3 px-5">Corridor</th>
              <th className="py-3 px-4">Median Rate</th>
              <th className="py-3 px-4">Evidence Depth</th>
              <th className="py-3 px-4">Rental Yield</th>
              <th className="py-3 px-4">Gate Status</th>
              <th className="py-3 px-5">Period &amp; Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E2736] text-xs">
            {corridors.slice(0, 6).map((c) => {
              const barPct = Math.round(((c.benchmark?.observationCount || 0) / maxCorridorObs) * 100);
              return (
                <tr key={c.slug} className="hover:bg-[#161E2B] transition-colors">
                  <td className="py-3 px-5 font-semibold text-[#F4EFE6]">
                    {c.name} <span className="text-[10px] font-normal text-[#C4BCB0]">({c.city})</span>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#F4EFE6]">
                    {c.benchmark.status === 'RELIABLE' && c.benchmark.formattedMedianPriceSqFt
                      ? c.benchmark.formattedMedianPriceSqFt
                      : '—'}
                  </td>
                  <td className="py-3 px-4 w-36">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-[#0D131D] rounded-[1px] overflow-hidden">
                        <div className="h-full bg-[#C8A96E]" style={{ width: `${Math.max(4, barPct)}%` }} />
                      </div>
                      <span className="font-mono text-[10px] text-[#C4BCB0] tabular-nums">{c.benchmark.observationCount}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-[#F4EFE6]">
                    {c.benchmark.averageRentalYieldPct !== null
                      ? `${c.benchmark.averageRentalYieldPct.toFixed(2)}%`
                      : '—'}
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge tone={c.benchmark.status === 'RELIABLE' ? 'success' : 'warning'}>
                      {c.benchmark.status}
                    </StatusBadge>
                  </td>
                  <td className="py-3 px-5 text-[#C4BCB0]">
                    {c.benchmark.latestReportingPeriod || 'Awaiting verified observations'}
                    {c.benchmark.sources?.length ? ` · ${c.benchmark.sources[0]}` : ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      </InstitutionalCard>

      {/* My Reports & Account Quick Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <InstitutionalCard className="lg:col-span-8">
          <InstitutionalCardHeader className="bg-[#0A0E14]/60">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#C8A96E]" />
              <h2 className="text-sm font-bold text-[#F4EFE6]">My Institutional Reports</h2>
            </div>
            <Link href="/dashboard/reports" className="text-xs font-semibold text-[#C8A96E] hover:underline">
              Open Vault &rarr;
            </Link>
          </InstitutionalCardHeader>
          <InstitutionalCardContent>
            {reports.length === 0 ? (
              <p className="text-xs text-[#C4BCB0]">
                No persisted intelligence reports yet. Generate any free valuation dossier or intelligence report with PDF export.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {reports.slice(0, 4).map((rep) => (
                  <Link
                    key={rep.id}
                    href="/dashboard/reports"
                    className="p-3.5 bg-[#0A0E14] border border-[#1E2736] hover:border-[#C8A96E] rounded-[3px] flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F4EFE6] truncate">{rep.title}</div>
                      <div className="text-[11px] font-mono text-[#C4BCB0] mt-0.5">
                        {rep.reportType} &bull; {new Date(rep.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#C8A96E] shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </InstitutionalCardContent>
        </InstitutionalCard>

        <InstitutionalCard className="lg:col-span-4">
          <InstitutionalCardHeader className="bg-[#0A0E14]/60">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-[#C8A96E]" />
              <h2 className="text-sm font-bold text-[#F4EFE6]">Profile &amp; Security</h2>
            </div>
          </InstitutionalCardHeader>
          <InstitutionalCardContent className="space-y-3">
            <p className="text-xs text-[#C4BCB0] leading-relaxed">
              Manage profile credentials, 12-Digit PROVENTA Pass Key access, and workspace alerts.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <Link
                href="/dashboard/profile"
                className="px-3.5 py-2 bg-[#0A0E14] hover:bg-[#161E2B] border border-[#1E2736] rounded-[3px] text-xs font-semibold text-[#F4EFE6] flex items-center justify-between"
              >
                <span>Profile Settings</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#C8A96E]" />
              </Link>
              <Link
                href="/dashboard/security"
                className="px-3.5 py-2 bg-[#0A0E14] hover:bg-[#161E2B] border border-[#1E2736] rounded-[3px] text-xs font-semibold text-[#F4EFE6] flex items-center justify-between"
              >
                <span>Security &amp; Pass Key</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#C8A96E]" />
              </Link>
            </div>
          </InstitutionalCardContent>
        </InstitutionalCard>
      </div>
    </div>
  );
}
