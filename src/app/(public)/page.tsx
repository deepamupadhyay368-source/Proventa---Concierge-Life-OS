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
    <div className="font-sans bg-[#FFFFFF] text-[#202B38] overflow-x-clip">
      {/* PROVENTA LIVING INTERFACE — 7-CHAPTER SCROLL-CONTROLLED ARCHITECTURAL JOURNEY */}
      <LivingArchitecturalJourney />

      {/* LIVE API-BACKED GUJARAT MARKET BENCHMARKS */}
      <section className="bg-[#FFFFFF] border-t border-[#E8EBEF] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E8EBEF] pb-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A58A61]">
                Verified Market Feed · Ahmedabad &amp; GIFT City
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#202B38] mt-1">
                Live Micro-Market Benchmarks
              </h2>
            </div>
            <Link
              href="/market-intelligence"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#29465F] hover:text-[#202B38]"
            >
              <span>Open Full Market Terminal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <CorporateMarketSnapshot />
        </div>
      </section>

      {/* INSTITUTIONAL PLATFORM MODULES */}
      <section className="bg-[#F7F8FA] border-t border-[#E8EBEF] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A58A61]">
              PROVENTA Platform Architecture
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#202B38] mt-1">
              From Architectural Exploration to Operational Workspace
            </h2>
            <p className="text-sm text-[#697586] mt-2 leading-relaxed">
              Every visual chapter connects directly to PROVENTA&apos;s white corporate intelligence workspace — engineered for speed, clarity, and evidence-backed real-estate decisions.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {PLATFORM_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <Link
                  key={pillar.href}
                  href={pillar.href}
                  className="group bg-[#FFFFFF] border border-[#E8EBEF] hover:border-[#29465F] p-6 transition-all duration-200 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="h-9 w-9 bg-[#F3F5F7] text-[#29465F] flex items-center justify-center group-hover:bg-[#29465F] group-hover:text-[#FFFFFF] transition-colors">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="text-base font-bold text-[#202B38]">{pillar.title}</h3>
                    <p className="text-xs text-[#697586] leading-relaxed">{pillar.description}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#29465F]">
                    <span>Open Module</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* EXECUTIVE CTA BAND */}
      <section className="bg-[#FFFFFF] border-t border-[#E8EBEF] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#29465F]">
              <ShieldCheck className="w-4 h-4" />
              <span>Evidence-Governed Real Estate Intelligence</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#202B38]">
              Enter Your PROVENTA Member Workspace
            </h2>
            <p className="text-xs text-[#697586]">
              Access saved properties, valuation dossiers, watchlists, and verified Gujarat market intelligence.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="px-6 py-3 bg-[#29465F] hover:bg-[#20384C] text-[#FFFFFF] text-xs font-semibold uppercase tracking-wider rounded-xs transition-colors"
            >
              Create Account
            </Link>
            <Link
              href="/dashboard"
              className="px-6 py-3 border border-[#E8EBEF] hover:bg-[#F7F8FA] text-[#202B38] text-xs font-semibold uppercase tracking-wider rounded-xs transition-colors"
            >
              Open Dashboard
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
