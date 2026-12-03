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
import {
  ExecutiveBanner,
  InstitutionalCard,
  PageContainer,
  SectionHeader,
  StatusBadge,
} from '@/components/ui/institutional';

const FEATURED_SYSTEMS = [
  {
    code: '01',
    tag: 'Free Valuation Access',
    title: 'Multi-Method Valuation Engine',
    href: '/price',
    icon: Calculator,
    cta: 'Open Valuation Studio',
    description:
      'Independent valuation across 11 asset categories using 5 institutional methodologies, Market/Rental/Investment outputs, GujRERA carpet standards, and Jantri calibration.',
  },
  {
    code: '02',
    tag: '5-Engine Due Diligence',
    title: 'Risk Intelligence & Title Screening',
    href: '/dashboard/risk-intelligence',
    icon: ShieldCheck,
    cta: 'Open Risk Workbench',
    description:
      'Structured title-chain indicators, litigation screening, GujRERA escrow disclosures, promoter financial health, and non-clearance analytical flags.',
  },
];

const PLATFORM_PILLARS = [
  {
    code: '03',
    title: 'Property Intelligence',
    href: '/property-intelligence',
    icon: Building2,
    description:
      'Permanent PROVENTA Property IDs linking land, project, building, and unit records with transparent source provenance.',
  },
  {
    code: '04',
    title: 'Market Intelligence',
    href: '/market-intelligence',
    icon: TrendingUp,
    description:
      'Verified locality benchmarks, rental yields, reporting periods, and micro-market comparisons across Ahmedabad and GIFT City.',
  },
  {
    code: '05',
    title: 'Location Intelligence',
    href: '/location-intelligence',
    icon: MapPin,
    description:
      'Structured corridor dossiers separating operational, under-construction, and proposed civic infrastructure.',
  },
  {
    code: '06',
    title: 'Property OS Vault',
    href: '/property-os',
    icon: FolderLock,
    description:
      'Private tenant-isolated property registry, ownership documents, lease tracking, and lifecycle events.',
  },
  {
    code: '07',
    title: 'Institutional Reports',
    href: '/reports',
    icon: FileText,
    description:
      'Downloadable evidence-linked PDF dossiers with methodology disclosures, data sources, and statutory limitations.',
  },
];

export default function RealEstateIntelligenceHomePage() {
  return (
    <div className="font-sans bg-[#F7F7F2] text-[#263238] overflow-x-clip">
      {/* PROVENTA LIVING INTERFACE — 7-CHAPTER SCROLL-CONTROLLED ARCHITECTURAL JOURNEY */}
      <LivingArchitecturalJourney />

      {/* INSTITUTIONAL THESIS & PLATFORM TELEMETRY BAND */}
      <section className="bg-[#FFFFFF] border-t border-[#DDE2DB] py-14 lg:py-16">
        <PageContainer>
          <ExecutiveBanner
            eyebrow="PROVENTA · INSTITUTIONAL STANDARD"
            title="Know your property. Know its value."
            description="Built for property owners, institutional buyers, and analysts who demand verifiable statutory records, strict carpet-area normalization, and zero conflict of interest."
            badges={<StatusBadge tone="accent">Evidence Governed</StatusBadge>}
            actions={
              <>
                <Link
                  href="/price"
                  className="px-5 py-2.5 bg-[#FFFFFF] hover:bg-[#EEF0EA] text-[#173C32] text-xs font-semibold uppercase tracking-wider rounded-[3px] transition-colors inline-flex items-center gap-2"
                >
                  <span>Start Free Valuation</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/methodology"
                  className="px-5 py-2.5 border border-white/30 hover:bg-white/10 text-[#FFFFFF] text-xs font-semibold uppercase tracking-wider rounded-[3px] transition-colors"
                >
                  Read Methodology
                </Link>
              </>
            }
            metrics={[
              { label: 'Asset Categories', value: '11 Supported' },
              { label: 'Valuation Engines', value: '5 Independent' },
              { label: 'Gujarat Coverage', value: '13 Corridors' },
              { label: 'Risk Screening', value: '5 Due Diligence' },
            ]}
          />
        </PageContainer>
      </section>

      {/* LIVE API-BACKED GUJARAT MARKET BENCHMARKS & PROJECT LEDGER */}
      <CorporateMarketSnapshot />

      {/* INSTITUTIONAL PLATFORM MODULES — ASYMMETRIC ARCHITECTURAL SUITE */}
      <section className="bg-[#FFFFFF] border-t border-[#DDE2DB] py-16 lg:py-20">
        <PageContainer className="space-y-10">
          <SectionHeader
            eyebrow="PROVENTA Platform Architecture"
            title="From Property Discovery to Operational Intelligence"
            subtitle="Every architectural chapter connects directly into a single Modern Institutional workspace — uniting valuation precision, risk transparency, and permanent asset custody."
            actions={
              <Link
                href="/market-intelligence"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#173C32] hover:underline"
              >
                <span>Inspect Full Terminal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          />

          {/* Featured Core Workstations (2-Column Architectural Row) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {FEATURED_SYSTEMS.map((sys) => {
              const Icon = sys.icon;
              return (
                <Link key={sys.href} href={sys.href} className="group block">
                  <InstitutionalCard className="h-full p-6 sm:p-7 border-t-2 border-t-[#173C32] group-hover:border-[#173C32] transition-colors flex flex-col justify-between gap-6">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs font-bold text-[#B59A70]">
                            {sys.code}
                          </span>
                          <span className="h-3 w-px bg-[#DDE2DB]" />
                          <StatusBadge tone="primary">{sys.tag}</StatusBadge>
                        </div>
                        <div className="h-9 w-9 rounded-[3px] bg-[#EEF0EA] text-[#173C32] flex items-center justify-center group-hover:bg-[#173C32] group-hover:text-white transition-colors">
                          <Icon className="w-4 h-4" />
                        </div>
                      </div>
                      <h3 className="font-editorial text-xl sm:text-2xl font-normal text-[#263238]">
                        {sys.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#68736D] leading-relaxed">
                        {sys.description}
                      </p>
                    </div>
                    <div className="pt-4 border-t border-[#DDE2DB] flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#173C32]">
                      <span>{sys.cta}</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </InstitutionalCard>
                </Link>
              );
            })}
          </div>

          {/* Numbered Intelligence Modules Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {PLATFORM_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <Link key={pillar.href} href={pillar.href} className="group block">
                  <InstitutionalCard
                    muted
                    className="h-full p-5 hover:bg-[#FFFFFF] hover:border-[#173C32] transition-colors flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold text-[#B59A70]">
                          {pillar.code}
                        </span>
                        <div className="h-8 w-8 rounded-[3px] bg-[#FFFFFF] border border-[#DDE2DB] text-[#173C32] flex items-center justify-center group-hover:bg-[#173C32] group-hover:text-[#FFFFFF] transition-colors">
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <h3 className="text-sm font-bold text-[#263238]">{pillar.title}</h3>
                      <p className="text-xs text-[#68736D] leading-relaxed">
                        {pillar.description}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-[#173C32]">
                      <span>Explore</span>
                      <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </InstitutionalCard>
                </Link>
              );
            })}
          </div>
        </PageContainer>
      </section>

      {/* EXECUTIVE CTA BAND */}
      <section className="bg-[#F7F7F2] border-t border-[#DDE2DB] py-14">
        <PageContainer>
          <InstitutionalCard className="p-7 sm:p-9 border-l-4 border-l-[#173C32] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-[0.14em] text-[#173C32]">
                <ShieldCheck className="w-4 h-4 text-[#B59A70]" />
                <span>Evidence-Governed Real Estate Intelligence</span>
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-normal tracking-tight text-[#263238]">
                Enter Your PROVENTA Member Workspace
              </h2>
              <p className="text-xs sm:text-sm text-[#68736D] leading-relaxed">
                Generate free multi-method valuation dossiers, screen RERA &amp; title risk indicators, maintain watchlists, and inspect live Gujarat benchmarks.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/price"
                className="px-6 py-3 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] text-xs font-semibold uppercase tracking-wider rounded-[3px] transition-colors"
              >
                Generate Free Valuation
              </Link>
              <Link
                href="/dashboard"
                className="px-6 py-3 border border-[#DDE2DB] bg-[#FFFFFF] hover:bg-[#EEF0EA] text-[#263238] text-xs font-semibold uppercase tracking-wider rounded-[3px] transition-colors"
              >
                Open Dashboard
              </Link>
            </div>
          </InstitutionalCard>
        </PageContainer>
      </section>
    </div>
  );
}
