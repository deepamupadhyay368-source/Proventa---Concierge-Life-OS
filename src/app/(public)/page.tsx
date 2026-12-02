import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Calculator,
  FileText,
  FolderLock,
  MapPin,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { LivingArchitecturalJourney } from '@/components/living/LivingArchitecturalJourney';
import { CorporateMarketSnapshot } from '@/components/real-estate/CorporateMarketSnapshot';

const PLATFORM_PILLARS = [
  {
    title: 'Property Intelligence',
    href: '/property-intelligence',
    icon: Building2,
    description:
      'Permanent PROVENTA Property IDs linking land, project, building, and unit records with transparent source provenance.',
  },
  {
    title: 'Valuation Engine',
    href: '/price',
    icon: Calculator,
    description:
      'Deterministic 12-Factor residential valuation calibrated on micro-market evidence and GujRERA carpet area standards.',
  },
  {
    title: 'Market Intelligence',
    href: '/market-intelligence',
    icon: TrendingUp,
    description:
      'Verified locality benchmarks, rental yields, reporting periods, and micro-market comparisons across Ahmedabad and GIFT City.',
  },
  {
    title: 'Location Intelligence',
    href: '/location-intelligence',
    icon: MapPin,
    description:
      'Structured corridor dossiers separating operational, under-construction, and proposed civic infrastructure.',
  },
  {
    title: 'Property OS Vault',
    href: '/property-os',
    icon: FolderLock,
    description:
      'Private tenant-isolated property registry, ownership documents, lease tracking, and lifecycle events.',
  },
  {
    title: 'Institutional Reports',
    href: '/reports',
    icon: FileText,
    description:
      'Downloadable evidence-linked PDF dossiers with methodology disclosures, data sources, and statutory limitations.',
  },
];

export default function RealEstateIntelligenceHomePage() {
  return (
    <div className="font-sans bg-[#FFFFFF] text-[#263238] overflow-x-clip">
      {/* PROVENTA LIVING INTERFACE — 7-CHAPTER SCROLL-CONTROLLED ARCHITECTURAL JOURNEY */}
      <LivingArchitecturalJourney />

      {/* LIVE API-BACKED GUJARAT MARKET BENCHMARKS */}
      <section className="bg-[#FFFFFF] border-t border-[#DDE2DB] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#DDE2DB] pb-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B59A70]">
                Verified Market Feed · Ahmedabad &amp; GIFT City
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#263238] mt-1">
                Live Micro-Market Benchmarks
              </h2>
            </div>
            <Link
              href="/market-intelligence"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#173C32] hover:text-[#263238]"
            >
              <span>Open Full Market Terminal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <CorporateMarketSnapshot />
        </div>
      </section>

      {/* INSTITUTIONAL PLATFORM MODULES */}
      <section className="bg-[#F7F7F2] border-t border-[#DDE2DB] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B59A70]">
              PROVENTA Platform Architecture
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#263238] mt-1">
              From Property Discovery to Operational Intelligence
            </h2>
            <p className="text-sm text-[#68736D] mt-2 leading-relaxed">
              Every visual chapter connects directly to PROVENTA&apos;s institutional real-estate workspace — built for clarity, independent evidence, valuation discipline, and risk transparency.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {PLATFORM_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <Link
                  key={pillar.href}
                  href={pillar.href}
                  className="group bg-[#FFFFFF] border border-[#DDE2DB] hover:border-[#173C32] rounded-[4px] p-6 transition-colors duration-200 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(38,50,56,0.04)]"
                >
                  <div className="space-y-3">
                    <div className="h-9 w-9 rounded-[3px] bg-[#EEF0EA] text-[#173C32] flex items-center justify-center group-hover:bg-[#173C32] group-hover:text-[#FFFFFF] transition-colors">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="text-base font-bold text-[#263238]">{pillar.title}</h3>
                    <p className="text-xs text-[#68736D] leading-relaxed">{pillar.description}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#173C32]">
                    <span>Open Module</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </Link>
              );
            })}

            {/* Risk Intelligence Pillar Card */}
            <Link
              href="/dashboard/risk-intelligence"
              className="group bg-[#FFFFFF] border border-[#DDE2DB] hover:border-[#173C32] rounded-[4px] p-6 transition-colors duration-200 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(38,50,56,0.04)]"
            >
              <div className="space-y-3">
                <div className="h-9 w-9 rounded-[3px] bg-[#EEF0EA] text-[#173C32] flex items-center justify-center group-hover:bg-[#173C32] group-hover:text-[#FFFFFF] transition-colors">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-[#263238]">Risk Intelligence &amp; Due Diligence</h3>
                <p className="text-xs text-[#68736D] leading-relaxed">
                  Structured title-chain indicators, litigation checks, GujRERA escrow disclosures, construction progress, and non-clearance analytical flags.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#173C32]">
                <span>Open Risk Intelligence</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* EXECUTIVE CTA BAND */}
      <section className="bg-[#FFFFFF] border-t border-[#DDE2DB] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#173C32]">
              <ShieldCheck className="w-4 h-4 text-[#B59A70]" />
              <span>Evidence-Governed Real Estate Intelligence</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#263238]">
              Enter Your PROVENTA Member Workspace
            </h2>
            <p className="text-xs text-[#68736D]">
              Access free valuation dossiers, risk indicators, watchlists, property vault storage, and verified Gujarat market intelligence.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/price"
              className="px-6 py-3 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] text-xs font-semibold uppercase tracking-wider rounded-[3px] transition-colors"
            >
              Generate Free Valuation
            </Link>
            <Link
              href="/dashboard"
              className="px-6 py-3 border border-[#DDE2DB] hover:bg-[#EEF0EA] text-[#263238] text-xs font-semibold uppercase tracking-wider rounded-[3px] transition-colors"
            >
              Open Dashboard
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
