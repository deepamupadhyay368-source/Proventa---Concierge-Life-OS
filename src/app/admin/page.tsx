import React from 'react';
import Link from 'next/link';
import {
  Building,
  Database,
  ShieldCheck,
  FileText,
  ArrowRight,
  MapPin,
  Lock,
  Bell,
} from 'lucide-react';
import { db } from '@/lib/db';
import { AHMEDABAD_GANDHINAGAR_LOCALITIES } from '@/lib/real-estate-intelligence/market-engine';
import {
  ExecutiveBanner,
  InstitutionalCard,
  MetricDisplay,
  StatusBadge,
} from '@/components/ui/institutional';

export const dynamic = 'force-dynamic';

async function safeCount(fn: () => Promise<number>): Promise<number> {
  try {
    return await fn();
  } catch {
    return 0;
  }
}

export default async function AdminOverviewPage() {
  const [
    totalRegistryProperties,
    verifiedRegistryProperties,
    pendingRegistryProperties,
    sourcedMarketObservations,
    unverifiedMarketObservations,
    totalProjects,
    totalInfraAssets,
    totalPassports,
    totalReports,
    totalWatchlists,
  ] = await Promise.all([
    safeCount(() => db.registryProperty.count({ where: { deletedAt: null } })),
    safeCount(() => db.registryProperty.count({ where: { deletedAt: null, verificationStatus: 'VERIFIED' } })),
    safeCount(() => db.registryProperty.count({ where: { deletedAt: null, verificationStatus: 'USER_SUBMITTED' } })),
    safeCount(() =>
      db.marketObservation.count({
        where: { verificationStatus: { in: ['VERIFIED', 'EXTERNALLY_SOURCED', 'ADMIN_SUBMITTED'] } },
      }),
    ),
    safeCount(() =>
      db.marketObservation.count({
        where: { verificationStatus: { in: ['UNVERIFIED', 'USER_SUBMITTED', 'SYNTHETIC_TEST_DATA'] } },
      }),
    ),
    safeCount(() => db.project.count()),
    safeCount(() => db.infrastructureAsset.count()),
    safeCount(() => db.propertyPassport.count({ where: { deletedAt: null } })),
    safeCount(() => db.realEstateReport.count()),
    safeCount(() => db.realEstateWatchlist.count()),
  ]);

  return (
    <div className="space-y-6">
      <ExecutiveBanner
        eyebrow="Live PostgreSQL Intelligence Operations Centre"
        title="PROVENTA Intelligence Console"
        description="Ahmedabad & Gandhinagar real-estate telemetry — live database counts, human-review governance, and zero fabricated statistics."
        badges={<StatusBadge tone="accent">Live Telemetry</StatusBadge>}
        actions={
          <>
            <Link
              href="/admin/properties"
              className="inline-flex items-center gap-2 bg-[#111722] hover:bg-[#161E2B] text-[#C8A96E] text-xs font-bold uppercase tracking-wider h-10 px-4 rounded-[3px] transition-colors"
            >
              <span>Moderate Registry ({pendingRegistryProperties} pending)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/admin/research-lab"
              className="inline-flex items-center gap-2 border border-white/30 hover:bg-[#161E2B]/10 text-[#FFFFFF] text-xs font-bold uppercase tracking-wider h-10 px-4 rounded-[3px] transition-colors"
            >
              <span>Open Research Lab</span>
            </Link>
          </>
        }
      />

      {/* Live Database Metric Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricDisplay
          label="Monitored Corridors"
          value={`${AHMEDABAD_GANDHINAGAR_LOCALITIES.length} Corridors`}
          subtext={`${totalInfraAssets} infrastructure assets tracked`}
          accent="forest"
          badge={<MapPin className="w-4 h-4 text-[#C8A96E]" />}
        />
        <MetricDisplay
          label="Sourced Market Observations"
          value={sourcedMarketObservations > 0 ? sourcedMarketObservations.toLocaleString('en-IN') : 'INSUFFICIENT_DATA'}
          subtext={`Excludes ${unverifiedMarketObservations} unverified / synthetic rows`}
          accent="brass"
          badge={<Database className="w-4 h-4 text-[#C8A96E]" />}
        />
        <MetricDisplay
          label="Living Property Registry"
          value={totalRegistryProperties.toLocaleString('en-IN')}
          subtext={`${verifiedRegistryProperties} VERIFIED · ${pendingRegistryProperties} USER_SUBMITTED`}
          accent="success"
          badge={<ShieldCheck className="w-4 h-4 text-emerald-300" />}
        />
        <MetricDisplay
          label="RERA Project Records"
          value={totalProjects.toLocaleString('en-IN')}
          subtext="Live Prisma Project table"
          accent="forest"
          badge={<Building className="w-4 h-4 text-[#C8A96E]" />}
        />
      </div>

      {/* Private Property OS & Governance Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricDisplay
          label="Private Property OS Passports"
          value={totalPassports}
          subtext="Aggregate count only; owner dossiers remain strictly isolated."
          accent="none"
          badge={<Lock className="w-4 h-4 text-[#C8A96E]" />}
        />
        <MetricDisplay
          label="Persisted PDF Reports"
          value={totalReports}
          subtext="Server-generated SHA-256 PDFs in PostgreSQL."
          accent="none"
          badge={<FileText className="w-4 h-4 text-[#C8A96E]" />}
        />
        <MetricDisplay
          label="Active User Watchlists"
          value={totalWatchlists}
          subtext="Monitored properties, projects & corridors."
          accent="none"
          badge={<Bell className="w-4 h-4 text-[#C8A96E]" />}
        />
      </div>

      {/* Quick Admin Navigation */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            href: '/admin/properties',
            title: 'Registry Verification & Market Ingestion',
            desc: 'Approve/reject properties & record sourced market observations',
          },
          {
            href: '/admin/projects',
            title: 'RERA Project Management',
            desc: 'Inspect and govern Gujarat RERA project database',
          },
          {
            href: '/admin/audit',
            title: 'Security & Payment Audit Logs',
            desc: 'Inspect payment ledger and RBAC events',
          },
        ].map((nav) => (
          <Link key={nav.href} href={nav.href} className="group block">
            <InstitutionalCard className="p-5 h-full border-t-2 border-t-[#C8A96E] group-hover:border-[#C8A96E] flex items-center justify-between gap-4 transition-colors">
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#F4EFE6] group-hover:text-[#C8A96E]">{nav.title}</p>
                <p className="text-xs text-[#C4BCB0]">{nav.desc}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#C8A96E] shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </InstitutionalCard>
          </Link>
        ))}
      </div>
    </div>
  );
}
