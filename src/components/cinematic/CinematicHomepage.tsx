'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  Building2,
  FileDown,
  Layers,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  HONEST_DATA_COVERAGE_MATRIX,
  INSTITUTIONAL_LEGAL_DISCLAIMER,
  INSTITUTIONAL_PRICING_PACKAGES,
  INSTITUTIONAL_SEGMENTS,
} from '@/lib/institutional/config';
import { EvidenceStatusBadge } from '@/components/institutional/EvidenceStatusBadge';

gsap.registerPlugin(ScrollTrigger);

interface CorridorBenchmark {
  slug: string;
  name: string;
  city: string;
  zone: string;
  benchmark: {
    status: 'RELIABLE' | 'INSUFFICIENT_DATA';
    observationCount: number;
    latestReportingPeriod: string | null;
  };
}

const SIX_RISK_DIMENSIONS = [
  { code: '01', title: 'Title & Ownership Indicators', detail: 'Index-II lineage structure, document provenance and explicit advocate title-search gates.' },
  { code: '02', title: 'GujRERA Compliance', detail: 'Registration format checks, QPR disclosure tracking and rights-verified import governance.' },
  { code: '03', title: 'Escrow & Financial Integrity', detail: 'Disclosed cost vs plan schedules without claiming live bank-account balances.' },
  { code: '04', title: 'Construction & BU / Occupancy', detail: 'Municipal permission tracking separated strictly from market-value adjustments.' },
  { code: '05', title: 'Promoter Exposure Assessment', detail: 'Cross-portfolio promoter & project concentration flags across multi-asset pools.' },
  { code: '06', title: 'Planning & Litigation', detail: 'Zoning/FSI verification gates distinguishing allegations, pending matters and final orders.' },
];

export function CinematicHomepage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const heroBgRef = useRef<HTMLDivElement>(null);

  const [corridorCount, setCorridorCount] = useState<number | null>(null);
  const [reliableCorridors, setReliableCorridors] = useState<number | null>(null);
  const [projectCount, setProjectCount] = useState<number | null>(null);
  const [feedState, setFeedState] = useState<'IDLE' | 'LIVE' | 'UNAVAILABLE'>('IDLE');

  const fetchLiveCounts = useCallback(async () => {
    try {
      const [marketRes, projectRes] = await Promise.all([
        fetch('/api/real-estate/market?segment=RESIDENTIAL'),
        fetch('/api/projects?limit=50'),
      ]);
      if (marketRes.ok) {
        const marketJson = await marketRes.json();
        const list: CorridorBenchmark[] = Array.isArray(marketJson?.corridors)
          ? marketJson.corridors
          : [];
        setCorridorCount(list.length);
        setReliableCorridors(list.filter((c) => c.benchmark?.status === 'RELIABLE').length);
      }
      if (projectRes.ok) {
        const projJson = await projectRes.json();
        setProjectCount(
          typeof projJson?.total === 'number'
            ? projJson.total
            : Array.isArray(projJson?.data)
              ? projJson.data.length
              : 0
        );
      }
      setFeedState(marketRes.ok || projectRes.ok ? 'LIVE' : 'UNAVAILABLE');
    } catch {
      setFeedState('UNAVAILABLE');
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void fetchLiveCounts();
    }, 0);
    return () => window.clearTimeout(id);
  }, [fetchLiveCounts]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !rootRef.current) return;

    const ctx = gsap.context(() => {
      if (heroBgRef.current) {
        gsap.to(heroBgRef.current, {
          yPercent: 14,
          ease: 'none',
          scrollTrigger: {
            trigger: '#institutional-hero',
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
          }
        );
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  const pilotFeatured = INSTITUTIONAL_PRICING_PACKAGES.filter((p) =>
    ['inst-single-dossier', 'inst-pilot-5', 'inst-sub-inst'].includes(p.id)
  );

  return (
    <div ref={rootRef} className="bg-[#0A0E14] text-[#F4EFE6] font-sans overflow-x-clip">
      {/* SECTION 1 — INSTITUTIONAL CINEMATIC HERO */}
      <section
        id="institutional-hero"
        className="relative min-h-[86vh] flex items-center overflow-hidden border-b border-[#1E2736]"
      >
        <div ref={heroBgRef} className="absolute inset-0 -top-10 -bottom-10 will-change-transform">
          <Image
            src="/images/hero-arch-cityscape.jpg"
            alt="Dramatic dark architectural archway framing city skyline at dusk"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center scale-105 opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A0E14] via-[#0A0E14]/90 to-[#0A0E14]/65" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0E14] via-[#0A0E14]/25 to-[#0A0E14]/55" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="max-w-3xl space-y-6">
            <span className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.22em] text-[#C8A96E]">
              <span className="w-5 h-px bg-[#C8A96E]" />
              PROVENTA &middot; Real Estate Value &amp; Risk Intelligence
            </span>

            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-normal tracking-tight leading-[1.08] text-[#F4EFE6]">
              Every Property Has a Value. Every Decision Needs Evidence.
            </h1>

            <p className="text-base sm:text-lg text-[#C4BCB0] leading-relaxed max-w-2xl">
              Evidence-backed property valuation, statutory intelligence and investment underwriting for institutional real estate decisions across Ahmedabad, Gandhinagar and GIFT City.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/contact?useCase=institutional-demo"
                className="px-7 py-3.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold uppercase tracking-[0.16em] inline-flex items-center gap-2.5 transition-colors rounded-[3px] shadow-[0_8px_28px_rgba(200,169,110,0.28)]"
              >
                <span>Request Institutional Demo</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/sample-dossier"
                className="px-6 py-3.5 border border-[#C8A96E]/45 bg-[#111722]/85 hover:bg-[#161E2B] text-[#F4EFE6] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 rounded-[3px] transition-colors"
              >
                <FileDown className="w-4 h-4 text-[#C8A96E]" />
                <span>Explore Sample Dossier</span>
              </Link>
            </div>

            {/* Honest Live Platform Telemetry Strip */}
            <div className="pt-8 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[#1E2736]/90">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8A8374]">
                  Methodologies
                </p>
                <p className="text-lg font-editorial text-[#F4EFE6] mt-0.5">5 Frameworks</p>
              </div>
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8A8374]">
                  Corridors Tracked
                </p>
                <p className="text-lg font-editorial text-[#F4EFE6] mt-0.5">
                  {corridorCount !== null
                    ? `${corridorCount} Live`
                    : feedState === 'UNAVAILABLE'
                      ? 'Unavailable'
                      : '13 Canonical'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8A8374]">
                  Published Projects
                </p>
                <p className="text-lg font-editorial text-[#F4EFE6] mt-0.5">
                  {projectCount !== null
                    ? `${projectCount} Records`
                    : feedState === 'UNAVAILABLE'
                      ? 'Unavailable'
                      : 'SOURCE-REPORTED'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8A8374]">
                  Corridors &ge; 3 Deeds
                </p>
                <p className="text-lg font-editorial text-[#C8A96E] mt-0.5">
                  {reliableCorridors !== null ? `${reliableCorridors} Verified` : 'INSUFFICIENT_DATA'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2 — FIVE INSTITUTIONAL CUSTOMER PATHWAYS */}
      <section data-reveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-b border-[#1E2736]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl space-y-3">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8A96E]">
              Unified Platform · Five Institutional Pathways
            </span>
            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#F4EFE6]">
              Purpose-built workflows on one shared evidence spine.
            </h2>
            <p className="text-sm text-[#C4BCB0] leading-relaxed">
              Banks, funds, registered valuers, property counsel and institutional investors share one governed database, five valuation engines and a six-dimensional statutory risk matrix.
            </p>
          </div>
          <Link
            href="/solutions"
            className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C8A96E] hover:text-[#D9BC84] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Compare All Pathways</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {INSTITUTIONAL_SEGMENTS.map((seg) => (
            <Link
              key={seg.slug}
              href={`/solutions/${seg.slug}`}
              className="group bg-[#111722] border border-[#1E2736] hover:border-[#C8A96E]/55 p-6 flex flex-col justify-between transition-colors rounded-[4px]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#C8A96E]">{seg.code}</span>
                  <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#8A8374]">
                    Institutional Track
                  </span>
                </div>
                <h3 className="font-editorial text-2xl text-[#F4EFE6] group-hover:text-[#C8A96E] transition-colors">
                  {seg.title}
                </h3>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#C8A96E]/90">
                  {seg.positioning}
                </p>
                <p className="text-xs text-[#C4BCB0] leading-relaxed">
                  {seg.heroSummary}
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#1E2736] flex items-center justify-between text-xs font-semibold text-[#F4EFE6] group-hover:text-[#C8A96E]">
                <span>Explore Workflow</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </Link>
          ))}

          {/* Unified Portfolio Card */}
          <Link
            href="/portfolio"
            className="group bg-[#111722] border border-[#1E2736] border-t-2 border-t-[#C8A96E] hover:border-[#C8A96E] p-6 flex flex-col justify-between transition-colors rounded-[4px]"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Layers className="w-5 h-5 text-[#C8A96E]" />
                <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#C8A96E]">
                  Shared Workspace
                </span>
              </div>
              <h3 className="font-editorial text-2xl text-[#F4EFE6]">
                Portfolio Screening Workspace
              </h3>
              <p className="text-xs text-[#C4BCB0] leading-relaxed">
                Aggregate multiple properties, inspect promoter and geographic concentration, compare valuation confidence against statutory risk, and export an executive PDF dossier.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#1E2736] flex items-center justify-between text-xs font-bold text-[#C8A96E]">
              <span>Open Portfolio Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </Link>
        </div>
      </section>

      {/* SECTION 3 — ARCHITECTURE & FIVE METHODOLOGIES */}
      <section data-reveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-b border-[#1E2736]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8A96E]">
              Analytical Architecture
            </span>
            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#F4EFE6]">
              Five valuation methodologies. Twelve factors. Zero fabricated numbers.
            </h2>
            <p className="text-sm text-[#C4BCB0] leading-relaxed">
              Every property dossier strictly separates <strong className="text-[#F4EFE6]">Market Value</strong>, <strong className="text-[#F4EFE6]">Rental Value</strong>, <strong className="text-[#F4EFE6]">Investor-Specific Value (DCF)</strong> and <strong className="text-[#F4EFE6]">Statutory Risk</strong>. Asking listings never substitute for verified registered deeds, and Jantri is displayed solely as a statutory stamp-duty floor.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                'Sales Comparison (>= 3 verified deeds)',
                'Income Capitalisation (NOI / cap rate)',
                'Cost Approach (Land + RCN − Dep.)',
                'Land Residual (Verified FSI only)',
                'DCF (Unlevered vs Equity IRR)',
                '12-Factor (Legal Risk separated)',
              ].map((item) => (
                <div key={item} className="flex items-start gap-2 bg-[#0D131D] border border-[#1E2736] px-3.5 py-2.5 rounded-[2px]">
                  <ShieldCheck className="w-4 h-4 text-[#C8A96E] shrink-0 mt-0.5" />
                  <span className="text-[#F4EFE6]">{item}</span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/methodology"
                className="px-5 py-2.5 border border-[#C8A96E]/50 text-[#C8A96E] hover:bg-[#C8A96E]/10 text-xs font-semibold uppercase tracking-[0.14em] rounded-[3px]"
              >
                Read Methodology
              </Link>
              <Link
                href="/price"
                className="px-5 py-2.5 bg-[#111722] border border-[#2B3648] hover:border-[#C8A96E]/50 text-[#F4EFE6] text-xs font-semibold uppercase tracking-[0.14em] rounded-[3px]"
              >
                Launch Valuation Engine
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 relative aspect-[4/3] bg-[#111722] border border-[#1E2736] border-t-2 border-t-[#C8A96E] overflow-hidden rounded-[4px]">
            <Image
              src="/images/living/chapter-b-facade.jpg"
              alt="Contemporary commercial architecture representing institutional property analysis"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover opacity-25 grayscale-[35%]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A0E14] via-[#0A0E14]/70 to-[#0A0E14]/55" />
            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-2 bg-[#111722]/92 border border-[#1E2736] px-4 py-3 backdrop-blur-sm rounded-[3px]">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#C8A96E]">
                  Property Analysis Module
                </p>
                <p className="text-xs text-[#F4EFE6]">
                  Visual floor-plate &amp; specification intelligence lives inside dedicated property views.
                </p>
              </div>
              <Link href="/property-intelligence" className="text-xs font-semibold text-[#C8A96E] whitespace-nowrap">
                Open Registry →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4 — SIX-DIMENSIONAL STATUTORY RISK MATRIX */}
      <section data-reveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-b border-[#1E2736]">
        <div className="max-w-2xl space-y-3 mb-10">
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8A96E]">
            Statutory Risk Separation
          </span>
          <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#F4EFE6]">
            Valuation confidence never masks statutory risk.
          </h2>
          <p className="text-sm text-[#C4BCB0] leading-relaxed">
            A property can carry high comparable valuation confidence and material title or regulatory risk simultaneously. Missing evidence is flagged honestly — never turned into a false &ldquo;clear&rdquo; verdict or an arbitrary percentage penalty.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {SIX_RISK_DIMENSIONS.map((d) => (
            <div key={d.code} className="bg-[#111722] border border-[#1E2736] p-5 space-y-2 rounded-[4px] hover:border-[#C8A96E]/45 transition-colors">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-[#C8A96E]">{d.code}</span>
                <Scale className="w-4 h-4 text-[#8A8374]" />
              </div>
              <h3 className="text-sm font-semibold text-[#F4EFE6]">{d.title}</h3>
              <p className="text-xs text-[#C4BCB0] leading-relaxed">{d.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 5 — LIVE EVIDENCE COVERAGE TRANSPARENCY MATRIX */}
      <section data-reveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-b border-[#1E2736]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8A96E]">
              Evidence Transparency Ledger
            </span>
            <h2 className="font-editorial text-3xl font-normal text-[#F4EFE6]">
              Actual Gujarat data coverage — stated plainly.
            </h2>
            <p className="text-sm text-[#C4BCB0]">
              PROVENTA reconciles every public claim directly against live approved records and does not advertise unverified deed totals.
            </p>
          </div>
          <Link
            href="/market-intelligence"
            className="text-xs font-semibold text-[#C8A96E] hover:text-[#D9BC84] whitespace-nowrap"
          >
            Inspect Live Corridors →
          </Link>
        </div>

        <div className="overflow-x-auto bg-[#0D131D] border border-[#1E2736] rounded-[3px]">
          <table className="w-full min-w-[780px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#111722] border-b border-[#1E2736] text-[#C8A96E] font-mono text-[10px] uppercase tracking-[0.12em]">
                <th className="p-3.5">Dataset Category</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Verified Coverage</th>
                <th className="p-3.5">Source &amp; Qualification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2736]/70">
              {HONEST_DATA_COVERAGE_MATRIX.map((row) => (
                <tr key={row.category} className="hover:bg-[#111722]/60 transition-colors">
                  <td className="p-3.5">
                    <div className="font-semibold text-[#F4EFE6]">{row.category}</div>
                    <div className="text-[11px] text-[#8A8374] mt-0.5">{row.coverageArea}</div>
                  </td>
                  <td className="p-3.5">
                    <EvidenceStatusBadge status={row.status} />
                  </td>
                  <td className="p-3.5 text-[#F4EFE6] font-mono text-[11px]">
                    {row.countSummary}
                    <div className="text-[10px] text-[#8A8374] mt-0.5">{row.lastVerifiedNote}</div>
                  </td>
                  <td className="p-3.5 text-[#C4BCB0] max-w-sm">
                    <div className="text-[#F4EFE6] text-[11px]">{row.sourceName}</div>
                    <div className="text-[11px] text-[#8A8374] mt-0.5">{row.qualification}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 6 — PROPOSED INSTITUTIONAL PILOT PACKAGES */}
      <section data-reveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-b border-[#1E2736]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8A96E]">
              Institutional Launch Pricing (Excl. GST)
            </span>
            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#F4EFE6]">
              Start with a pilot. Scale on contract.
            </h2>
          </div>
          <Link href="/pricing" className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C8A96E]">
            View Full Pricing &amp; Packs →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {pilotFeatured.map((pkg) => (
            <div
              key={pkg.id}
              className={`bg-[#111722] border p-6 flex flex-col justify-between rounded-[4px] ${
                pkg.featured ? 'border-[#1E2736] border-t-2 border-t-[#C8A96E]' : 'border-[#1E2736] hover:border-[#C8A96E]/45'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Building2 className="w-4 h-4 text-[#C8A96E]" />
                  <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#8A8374]">
                    {pkg.category}
                  </span>
                </div>
                <h3 className="font-editorial text-2xl text-[#F4EFE6]">{pkg.name}</h3>
                <div className="font-mono text-2xl font-bold text-[#F4EFE6]">{pkg.priceDisplay}</div>
                <p className="text-[11px] font-mono text-[#8A8374]">{pkg.billingNote}</p>
                <p className="text-xs text-[#C4BCB0] leading-relaxed">{pkg.summary}</p>
              </div>
              <Link
                href={pkg.ctaHref}
                className={`mt-6 w-full py-2.5 text-center text-xs font-bold uppercase tracking-[0.12em] rounded-[3px] transition-colors ${
                  pkg.featured
                    ? 'bg-[#C8A96E] text-[#0A0E14] hover:bg-[#D9BC84]'
                    : 'border border-[#2B3648] text-[#F4EFE6] hover:border-[#C8A96E]'
                }`}
              >
                {pkg.ctaLabel}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 7 — REGULATORY DISCLAIMER & FINAL CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
        <div className="bg-[#0D131D] border border-[#C8A96E]/35 p-8 md:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 rounded-[3px]">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-editorial text-3xl text-[#F4EFE6]">
              Evaluate PROVENTA on your next Gujarat mandate.
            </h2>
            <p className="text-sm text-[#C4BCB0]">
              Schedule a structured institutional briefing or inspect our format-only Sample Dossier PDF clearly marked <span className="font-mono text-[#C8A96E]">DEMONSTRATION</span>.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/contact?useCase=five-property-pilot"
              className="px-6 py-3 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold uppercase tracking-[0.14em] rounded-[3px]"
            >
              Request 5-Property Pilot
            </Link>
            <Link
              href="/sample-dossier"
              className="px-6 py-3 border border-[#2B3648] hover:border-[#C8A96E] text-[#F4EFE6] text-xs font-semibold uppercase tracking-[0.14em] rounded-[3px]"
            >
              Sample Dossier PDF
            </Link>
          </div>
        </div>

        <div className="bg-[#0D131D]/70 border border-[#1E2736] p-5 flex items-start gap-3 text-[11px] text-[#8A8374] leading-relaxed rounded-[3px]">
          <ShieldAlert className="w-4 h-4 text-[#C8A96E] shrink-0 mt-0.5" />
          <p>{INSTITUTIONAL_LEGAL_DISCLAIMER}</p>
        </div>
      </section>
    </div>
  );
}
