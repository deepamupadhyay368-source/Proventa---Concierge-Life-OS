import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export interface CoreValuationFactor {
  roman: string;
  number: string;
  title: string;
  summary: string;
  pillar: 'Physical & Asset' | 'Market & Evidence' | 'Risk & Costs' | 'Income & Macro';
}

export const PROVENTA_12_CORE_FACTORS: CoreValuationFactor[] = [
  {
    roman: 'I',
    number: '01',
    title: 'Property Characteristics',
    summary:
      'Usable RERA carpet area, built-up area, BHK configuration, floor elevation, building age, construction specification, and interior condition.',
    pillar: 'Physical & Asset',
  },
  {
    roman: 'II',
    number: '02',
    title: 'Developer & Project Assessment',
    summary:
      'Promoter track record, construction craftsmanship, historical delivery timelines, project scale, and verified society amenities.',
    pillar: 'Physical & Asset',
  },
  {
    roman: 'III',
    number: '03',
    title: 'Location Intelligence',
    summary:
      'Micro-market standing, neighbourhood fabric, arterial road connectivity, daily accessibility, and proximity to schools and hospitals.',
    pillar: 'Physical & Asset',
  },
  {
    roman: 'IV',
    number: '04',
    title: 'Infrastructure & Future Development',
    summary:
      'Operational metro lines, expressways, commercial districts, and formally sanctioned municipal or state infrastructure corridors.',
    pillar: 'Market & Evidence',
  },
  {
    roman: 'V',
    number: '05',
    title: 'Comparable Property Transactions',
    summary:
      'Registered Sub-Registrar sale deeds, proximate comparable residences, verified transaction rates per sq.ft., and empirical spread analysis.',
    pillar: 'Market & Evidence',
  },
  {
    roman: 'VI',
    number: '06',
    title: 'Supply & Demand Analysis',
    summary:
      'Active buyer depth, corridor inventory overhang, unsold stock velocity, quarterly absorption rates, and micro-market competition.',
    pillar: 'Market & Evidence',
  },
  {
    roman: 'VII',
    number: '07',
    title: 'Legal & Regulatory Intelligence',
    summary:
      'Title-chain continuity, land-use zoning, GujRERA registration, B-U / occupancy permissions, encumbrances, and litigation screening.',
    pillar: 'Risk & Costs',
  },
  {
    roman: 'VIII',
    number: '08',
    title: 'Physical Condition & Depreciation',
    summary:
      'Structural integrity, MEP upkeep, capital repair requirements, physical deterioration curves, and remaining economic useful life.',
    pillar: 'Risk & Costs',
  },
  {
    roman: 'IX',
    number: '09',
    title: 'Environmental & Surrounding Risks',
    summary:
      'Flood-plain exposure, ambient noise, air quality, municipal water reliability, industrial buffers, and adjacent land-use compatibility.',
    pillar: 'Risk & Costs',
  },
  {
    roman: 'X',
    number: '10',
    title: 'Ownership & Associated Costs',
    summary:
      'Gujarat stamp duty, Sub-Registrar fees, annual AMC/GMC property taxes, society maintenance charges, and insurance obligations.',
    pillar: 'Risk & Costs',
  },
  {
    roman: 'XI',
    number: '11',
    title: 'Rental & Income Potential',
    summary:
      'Indicative monthly rent, corridor tenant demand, occupancy and vacancy norms, gross/net rental yield, and lessee profile.',
    pillar: 'Income & Macro',
  },
  {
    roman: 'XII',
    number: '12',
    title: 'Macroeconomic & Market Trends',
    summary:
      'RBI policy rates, home-loan credit liquidity, inflation, regional employment drivers, and residential real-estate cycle positioning.',
    pillar: 'Income & Macro',
  },
];

interface TwelveFactorMonographProps {
  compact?: boolean;
  showCta?: boolean;
}

export function TwelveFactorMonograph({
  compact = false,
  showCta = true,
}: TwelveFactorMonographProps) {
  return (
    <section className="bg-[#FAF8F3] border-t border-[#E2DDD3] py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E2DDD3] pb-8">
          <div className="space-y-3 max-w-2xl">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#8C6D46] font-semibold">
              PROVENTA Real Estate Value Intelligence
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl lg:text-[42px] leading-[1.12] font-normal tracking-tight text-[#1F2421]">
              Twelve Core Factors Behind Every Property Valuation
            </h2>
            <p className="text-sm sm:text-base text-[#5C645E] leading-relaxed">
              Every appraisal synthesises physical specifications, Sub-Registrar deeds, statutory title checks,
              ownership costs, rental yield, and macro fundamentals into one evidence-backed valuation and investment dossier.
            </p>
          </div>
          {showCta && (
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/price"
                className="px-6 py-3 bg-[#142E24] hover:bg-[#0D2119] text-[#FAF8F3] text-xs font-semibold uppercase tracking-[0.14em] transition-colors inline-flex items-center gap-2"
              >
                <span>Value a Property</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/methodology"
                className="px-6 py-3 border border-[#D4CEC2] bg-[#FFFFFF] hover:bg-[#F1EDE4] text-[#1F2421] text-xs font-semibold uppercase tracking-[0.14em] transition-colors"
              >
                Full Methodology
              </Link>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#E2DDD3] bg-[#FFFFFF]">
          {PROVENTA_12_CORE_FACTORS.map((factor) => (
            <article
              key={factor.number}
              className={`border-r border-b border-[#E2DDD3] ${
                compact ? 'p-6' : 'p-7 sm:p-8'
              } flex flex-col justify-between gap-4 hover:bg-[#FCFBF8] transition-colors`}
            >
              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-editorial text-2xl text-[#8C6D46] tracking-tight">
                    {factor.roman}
                  </span>
                  <span className="text-[10px] uppercase tracking-[0.18em] text-[#787F79]">
                    Factor {factor.number} &middot; {factor.pillar}
                  </span>
                </div>
                <h3 className="font-editorial text-xl text-[#1F2421] leading-snug">
                  {factor.title}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#5C645E] leading-relaxed">
                  {factor.summary}
                </p>
              </div>
              <div className="pt-3 border-t border-[#F0ECE3] flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-[#142E24]">
                <span>Evaluated in Valuation Report</span>
                <span className="text-[#8C6D46]">&#8594;</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
