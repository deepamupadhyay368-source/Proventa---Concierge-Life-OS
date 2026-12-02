'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  Building2,
  Calculator,
  ChevronDown,
  Compass,
  FolderLock,
  Layers,
  MapPin,
  Search,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

interface LiveCorridorBenchmark {
  slug: string;
  name: string;
  city: string;
  benchmark?: {
    status: 'RELIABLE' | 'INSUFFICIENT_DATA';
    formattedMedianPriceSqFt?: string | null;
    averageRentalYieldPct?: number | null;
    observationCount?: number;
    latestReportingPeriod?: string | null;
  };
}

interface ChapterConfig {
  id: string;
  num: string;
  code: string;
  title: string;
  headline: string;
  body: string;
  image: string;
  imageAlt: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  motionMode: 'push-in' | 'interior-reveal' | 'tilt-detail' | 'plan-reveal' | 'pull-back';
}

const CHAPTERS: ChapterConfig[] = [
  {
    id: 'chapter-discover',
    num: '01',
    code: 'CHAPTER A · DISCOVER PROVENTA',
    title: 'Discover',
    headline: 'Understand Property. See Beyond Location.',
    body: 'An institutional real-estate intelligence platform for Ahmedabad and Gujarat — uniting permanent property identity, verified market benchmarks, and transparent valuation methodology.',
    image: '/images/living/chapter-a-skyline.jpg',
    imageAlt: 'Illustrative daytime aerial view of a modern Indian metropolitan financial skyline',
    ctaLabel: 'Explore Intelligence',
    ctaHref: '/property-intelligence',
    secondaryLabel: 'Valuation Engine',
    secondaryHref: '/price',
    motionMode: 'push-in',
  },
  {
    id: 'chapter-property',
    num: '02',
    code: 'CHAPTER B · PROPERTY INTELLIGENCE',
    title: 'Property',
    headline: 'From Skyline to Individual Residence.',
    body: 'Permanent PROVENTA Property IDs (PV-PROP-...) link land parcels, RERA project records, carpet area definitions, and documented specification history into one verifiable dossier.',
    image: '/images/living/chapter-b-facade.jpg',
    imageAlt: 'Illustrative architectural approach toward a luxury high-rise residential tower facade',
    ctaLabel: 'Property Registry',
    ctaHref: '/property-intelligence',
    secondaryLabel: 'Open Property OS',
    secondaryHref: '/property-os',
    motionMode: 'push-in',
  },
  {
    id: 'chapter-interior',
    num: '03',
    code: 'CHAPTER C · CONSTRUCTION & QUALITY',
    title: 'Construction',
    headline: 'Structural Craft. Verified vs Declared.',
    body: 'Inspect structural specifications, MEP standards, facade glazing, and building condition. PROVENTA strictly separates verified inspection evidence from developer-declared or unavailable records.',
    image: '/images/living/chapter-c-structure.jpg',
    imageAlt: 'Illustrative fair-faced concrete and double-glazed curtain wall architectural structure',
    ctaLabel: 'Project Intelligence',
    ctaHref: '/project-intelligence',
    secondaryLabel: 'Methodology',
    secondaryHref: '/methodology',
    motionMode: 'tilt-detail',
  },
  {
    id: 'chapter-valuation',
    num: '04',
    code: 'CHAPTER D · VALUATION INTELLIGENCE',
    title: 'Valuation',
    headline: 'Spatial Geometry Meets Evidence-Backed Valuation.',
    body: 'Transition from architectural layouts directly into deterministic 12-Factor Valuation calibrated on micro-market benchmarks, GujRERA carpet area standards, and transparent adjustment ledgers — never invented prices.',
    image: '/images/living/chapter-d-floorplan.jpg',
    imageAlt: 'Illustrative minimalist architectural apartment floor plan and spatial layout',
    ctaLabel: 'Launch Valuation Engine',
    ctaHref: '/price',
    secondaryLabel: 'Read Methodology',
    secondaryHref: '/methodology',
    motionMode: 'plan-reveal',
  },
  {
    id: 'chapter-market',
    num: '05',
    code: 'CHAPTER E · MARKET INTELLIGENCE',
    title: 'Market',
    headline: 'Pull Back Into the Micro-Market Corridor.',
    body: 'Compare verified locality price bands, rental yields, supply depth, and operational vs under-construction infrastructure across SG Highway, Bodakdev, South Bopal, Shela, and GIFT City.',
    image: '/images/living/chapter-e-corridor.jpg',
    imageAlt: 'Illustrative elevated aerial view pulling back over a planned urban residential and business corridor',
    ctaLabel: 'Market Intelligence',
    ctaHref: '/market-intelligence',
    secondaryLabel: 'Location Corridors',
    secondaryHref: '/location-intelligence',
    motionMode: 'pull-back',
  },
  {
    id: 'chapter-project',
    num: '06',
    code: 'CHAPTER F · PROJECT INTELLIGENCE',
    title: 'Projects',
    headline: 'Elevation, Floor Plans & Regulatory Clarity.',
    body: 'Examine building elevations, floor-tier layouts, RERA disclosures, and completion milestones with structured institutional project profiles across Gujarat corridors.',
    image: '/images/living/chapter-b-interior.jpg',
    imageAlt: 'Illustrative sunlit double-height architectural residence overlooking the city',
    ctaLabel: 'Explore Projects',
    ctaHref: '/project-intelligence',
    secondaryLabel: 'Institutional Reports',
    secondaryHref: '/reports',
    motionMode: 'interior-reveal',
  },
  {
    id: 'chapter-investment',
    num: '07',
    code: 'CHAPTER G · INVESTMENT & RISK INTELLIGENCE',
    title: 'Investment',
    headline: 'Capital Discipline & Evidence-Backed Due Diligence.',
    body: 'Evaluate long-horizon cash flows, rental yield sustainability, ownership costs, and documented title or compliance risk indicators before committing institutional or family capital.',
    image: '/images/living/chapter-a-skyline.jpg',
    imageAlt: 'Illustrative twilight-lit modern metropolitan financial corridor',
    ctaLabel: 'Investment Intelligence',
    ctaHref: '/investment-intelligence',
    secondaryLabel: 'Enter Workspace',
    secondaryHref: '/dashboard',
    motionMode: 'pull-back',
  },
];

const FLOOR_TIERS = [
  { id: 'sky', label: 'Sky Deck · L19–L24', focus: 'Panoramic Corridor Exposure · Low Density Floor Plate' },
  { id: 'mid', label: 'Mid-Rise · L09–L18', focus: 'Balanced Daylight, Acoustic Isolation & Resale Liquidity' },
  { id: 'low', label: 'Garden Tier · L02–L08', focus: 'Direct Landscaped Podium Sightlines & Quick Lift Access' },
  { id: 'podium', label: 'Podium & Arrival · L00–L01', focus: 'Double-Height Lobby, Structural Transfer Deck & Services' },
];

export function LivingArchitecturalJourney() {
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const pinnedStageRef = useRef<HTMLDivElement | null>(null);
  const bgLayerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [selectedFloor, setSelectedFloor] = useState(FLOOR_TIERS[1]);
  const [corridors, setCorridors] = useState<LiveCorridorBenchmark[]>([]);
  const [isDesktopAnimated, setIsDesktopAnimated] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Fetch real live market benchmarks (zero invented numbers!)
  useEffect(() => {
    let active = true;
    fetch('/api/real-estate/market?segment=RESIDENTIAL')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !Array.isArray(json?.corridors)) return;
        setCorridors(json.corridors.slice(0, 4));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // GSAP ScrollTrigger pinned continuous camera engine (Desktop >= 1024px & motion allowed)
  useEffect(() => {
    const mediaDesktop = window.matchMedia('(min-width: 1024px)');
    const mediaReduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    setPrefersReducedMotion(mediaReduced.matches);

    if (!mediaDesktop.matches || mediaReduced.matches) {
      setIsDesktopAnimated(false);
      return;
    }

    setIsDesktopAnimated(true);

    const ctx = gsap.context(() => {
      const wrapper = stageWrapperRef.current;
      const pinned = pinnedStageRef.current;
      if (!wrapper || !pinned) return;

      const totalChapters = CHAPTERS.length;

      // Initial GPU-composited scene states
      bgLayerRefs.current.forEach((el, idx) => {
        if (!el) return;
        gsap.set(el, {
          opacity: idx === 0 ? 1 : 0,
          scale: CHAPTERS[idx].motionMode === 'pull-back' ? 1.24 : 1.02,
          yPercent: idx === 0 ? 0 : 2,
          force3D: true,
        });
      });

      cardRefs.current.forEach((el, idx) => {
        if (!el) return;
        gsap.set(el, {
          opacity: idx === 0 ? 1 : 0,
          y: idx === 0 ? 0 : 32,
          pointerEvents: idx === 0 ? 'auto' : 'none',
        });
      });

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: wrapper,
          start: 'top top+=64',
          end: `+=${(totalChapters - 1) * 95}%`,
          pin: pinned,
          scrub: 0.9,
          anticipatePin: 1,
          onUpdate: (self) => {
            setScrollProgress(self.progress);
            const idx = Math.min(
              totalChapters - 1,
              Math.round(self.progress * (totalChapters - 1))
            );
            setActiveIndex(idx);
          },
        },
      });

      scrollTriggerRef.current = tl.scrollTrigger ?? null;

      for (let i = 0; i < totalChapters; i++) {
        const bg = bgLayerRefs.current[i];
        const card = cardRefs.current[i];
        const nextBg = bgLayerRefs.current[i + 1];
        const nextCard = cardRefs.current[i + 1];
        const mode = CHAPTERS[i].motionMode;

        const segStart = i;
        // Continuous camera movement throughout chapter i
        if (bg) {
          if (mode === 'pull-back') {
            tl.to(bg, { scale: 1.03, yPercent: -2, duration: 0.85 }, segStart);
          } else if (mode === 'tilt-detail') {
            tl.to(bg, { scale: 1.22, xPercent: -1.5, yPercent: -1.5, duration: 0.85 }, segStart);
          } else if (mode === 'plan-reveal') {
            tl.to(bg, { scale: 1.14, yPercent: -1, duration: 0.85 }, segStart);
          } else {
            tl.to(bg, { scale: 1.22, yPercent: -2.5, duration: 0.85 }, segStart);
          }
        }

        // Seamless cross-transition into chapter i + 1 (non-overlapping text cards, smooth architectural crossfade)
        if (i < totalChapters - 1 && nextBg && nextCard && card) {
          const transAt = segStart + 0.62;
          tl.to(card, { opacity: 0, y: -20, pointerEvents: 'none', duration: 0.16 }, transAt);
          tl.to(bg, { opacity: 0, duration: 0.36 }, transAt);
          tl.to(nextBg, { opacity: 1, yPercent: 0, duration: 0.36 }, transAt);
          tl.to(nextCard, { opacity: 1, y: 0, pointerEvents: 'auto', duration: 0.18 }, transAt + 0.18);
        }
      }
    }, stageWrapperRef);

    return () => {
      ctx.revert();
      scrollTriggerRef.current = null;
    };
  }, []);

  function jumpToChapter(index: number) {
    const st = scrollTriggerRef.current;
    if (st && isDesktopAnimated) {
      const targetScroll = st.start + (st.end - st.start) * (index / (CHAPTERS.length - 1));
      window.scrollTo({ top: targetScroll, behavior: 'smooth' });
    } else {
      const el = document.getElementById(CHAPTERS[index].id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <div className="relative bg-[#FFFFFF] text-[#263238]">
      {/* =====================================================================
          DESKTOP PINNED CINEMATIC SCROLL-CONTROLLED STAGE (>= 1024px)
          ===================================================================== */}
      <div
        ref={stageWrapperRef}
        data-living-interface={prefersReducedMotion ? undefined : 'desktop-pinned'}
        className={prefersReducedMotion ? 'hidden' : 'hidden lg:block relative w-full'}
        aria-label="PROVENTA Living Architectural Journey"
      >
        <div
          ref={pinnedStageRef}
          className="relative w-full h-[calc(100dvh-4rem)] overflow-hidden bg-[#F7F7F2]"
        >
          {/* Layered Architectural Camera Frames */}
          {CHAPTERS.map((ch, idx) => (
            <div
              key={ch.id}
              ref={(el) => {
                bgLayerRefs.current[idx] = el;
              }}
              className="absolute inset-0 will-change-transform"
              style={{ zIndex: idx + 1 }}
            >
              <Image
                src={ch.image}
                alt={ch.imageAlt}
                fill
                priority={idx <= 1}
                sizes="100vw"
                className="object-cover object-center"
              />
              {/* Architectural contrast scrim for crisp legibility */}
              <div
                className={`absolute inset-0 ${
                  ch.motionMode === 'plan-reveal'
                    ? 'bg-gradient-to-r from-[#FFFFFF]/95 via-[#FFFFFF]/70 to-[#FFFFFF]/20'
                    : 'bg-gradient-to-r from-[#263238]/80 via-[#263238]/50 to-[#263238]/20'
                }`}
              />
            </div>
          ))}

          {/* Top Continuous Progress Hairline */}
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-white/15 z-40">
            <div
              className="h-full bg-[#B59A70] transition-[width] duration-75"
              style={{ width: `${Math.round(scrollProgress * 100)}%` }}
            />
          </div>

          {/* Synchronized Chapter Overlays */}
          <div className="relative z-30 max-w-7xl mx-auto h-full px-8 flex items-center">
            {CHAPTERS.map((ch, idx) => {
              const isLightFrame = ch.motionMode === 'plan-reveal';
              return (
                <div
                  key={ch.id}
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  className="absolute inset-x-8 grid grid-cols-12 gap-8 items-center"
                >
                  {/* Left Architectural Narrative Panel */}
                  <div className="col-span-7 space-y-5">
                    <div className="inline-flex items-center gap-2.5 px-3 py-1 bg-[#FFFFFF] border border-[#DDE2DB] text-[10px] font-semibold uppercase tracking-[0.18em] text-[#173C32] shadow-sm">
                      <span className="text-[#B59A70] font-mono">{ch.num}</span>
                      <span>{ch.code}</span>
                    </div>

                    <h1
                      className={`text-4xl xl:text-5xl font-bold tracking-tight leading-[1.06] ${
                        isLightFrame ? 'text-[#263238]' : 'text-[#FFFFFF]'
                      }`}
                    >
                      {ch.headline}
                    </h1>

                    <p
                      className={`text-sm xl:text-base leading-relaxed max-w-xl ${
                        isLightFrame ? 'text-[#4B5563]' : 'text-[#E5E9F0]'
                      }`}
                    >
                      {ch.body}
                    </p>

                    {/* Chapter A: Live Property Registry Search */}
                    {idx === 0 && (
                      <form
                        action="/property-intelligence"
                        method="GET"
                        className="max-w-lg flex gap-2 pt-1"
                      >
                        <div className="relative flex-1">
                          <Search className="w-4 h-4 text-[#68736D] absolute left-3.5 top-3.5" />
                          <input
                            type="text"
                            name="q"
                            placeholder="Search Property ID (PV-PROP-...), project, or Ahmedabad locality"
                            className="w-full h-11 pl-10 pr-3 bg-[#FFFFFF]/95 border border-[#DDE2DB] text-[#263238] placeholder:text-[#68736D] text-xs rounded-xs focus:outline-none focus:border-[#173C32]"
                          />
                        </div>
                        <button
                          type="submit"
                          className="h-11 px-5 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] text-xs font-semibold uppercase tracking-wider rounded-xs transition-colors whitespace-nowrap"
                        >
                          Search
                        </button>
                      </form>
                    )}

                    {/* Chapter Action CTAs */}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <Link
                        href={ch.ctaHref}
                        className="px-6 py-3 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] text-xs font-semibold uppercase tracking-[0.1em] rounded-xs inline-flex items-center gap-2 transition-colors shadow-sm"
                      >
                        <span>{ch.ctaLabel}</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                      {ch.secondaryHref && ch.secondaryLabel && (
                        <Link
                          href={ch.secondaryHref}
                          className="px-5 py-3 bg-[#FFFFFF]/95 hover:bg-[#FFFFFF] border border-[#DDE2DB] text-[#263238] text-xs font-semibold uppercase tracking-[0.1em] rounded-xs transition-colors"
                        >
                          {ch.secondaryLabel}
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Right Contextual Intelligence Card (Live Data / Interactive Controls) */}
                  <div className="col-span-5">
                    {idx === 2 && (
                      <div className="bg-[#FFFFFF] border border-[#DDE2DB] p-5 space-y-3 text-xs shadow-lg">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B59A70]">
                          Evidence Verification Standard
                        </p>
                        <div className="space-y-2">
                          <div className="p-2.5 bg-[#F7F7F2] border border-[#DDE2DB] flex justify-between">
                            <span className="font-semibold text-[#263238]">Structural &amp; RERA Specs</span>
                            <span className="text-[10px] font-semibold text-[#166534] bg-[#F0FDF4] px-2 py-0.5 border border-[#BBF7D0]">VERIFIED</span>
                          </div>
                          <div className="p-2.5 bg-[#F7F7F2] border border-[#DDE2DB] flex justify-between">
                            <span className="font-semibold text-[#263238]">Developer Material Schedule</span>
                            <span className="text-[10px] font-semibold text-[#92400E] bg-[#FFFBEB] px-2 py-0.5 border border-[#FDE68A]">DECLARED</span>
                          </div>
                          <div className="p-2.5 bg-[#F7F7F2] border border-[#DDE2DB] flex justify-between">
                            <span className="font-semibold text-[#263238]">Site Core-Test Audit</span>
                            <span className="text-[10px] font-semibold text-[#68736D] bg-[#FFFFFF] px-2 py-0.5 border border-[#DDE2DB]">UNAVAILABLE</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {idx === 3 && (
                      <div className="bg-[#FFFFFF] border border-[#DDE2DB] border-t-2 border-t-[#173C32] p-5 space-y-3 text-xs shadow-sm rounded-[4px]">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-[#173C32] font-semibold">
                            <Calculator className="w-4 h-4" />
                            <span>12-Factor &amp; Evidence-Led Valuation</span>
                          </div>
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#B59A70] font-semibold">Free Access</span>
                        </div>
                        <p className="text-[#68736D] leading-relaxed">
                          PROVENTA never fabricates static homepage prices. Launch the live engine to evaluate real Ahmedabad corridors with transparent comparable ledgers and GujRERA carpet-area standards.
                        </p>
                        <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] font-medium text-[#263238]">
                          <div className="p-2 bg-[#F7F7F2] border border-[#DDE2DB]">Comparable Sales Ledger</div>
                          <div className="p-2 bg-[#F7F7F2] border border-[#DDE2DB]">Jantri Floor Distinction</div>
                          <div className="p-2 bg-[#F7F7F2] border border-[#DDE2DB]">12-Factor Diagnostics</div>
                          <div className="p-2 bg-[#F7F7F2] border border-[#DDE2DB]">PDF Evidence Dossier</div>
                        </div>
                      </div>
                    )}

                    {idx === 4 && (
                      <div className="bg-[#FFFFFF] border border-[#DDE2DB] border-t-2 border-t-[#173C32] p-5 space-y-3 text-xs shadow-sm rounded-[4px]">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.16em] text-[#B59A70]">
                            Live Registry Corridor Feed
                          </span>
                          <TrendingUp className="w-4 h-4 text-[#173C32]" />
                        </div>
                        {corridors.length > 0 ? (
                          <div className="space-y-2">
                            {corridors.map((c) => (
                              <div key={c.slug} className="p-2.5 bg-[#F7F7F2] border border-[#DDE2DB] flex items-center justify-between">
                                <div>
                                  <p className="font-semibold text-[#263238]">{c.name}</p>
                                  <p className="text-[10px] text-[#68736D]">{c.city}</p>
                                </div>
                                <div className="text-right">
                                  <p className="font-mono font-semibold text-[#173C32]">
                                    {c.benchmark?.status === 'RELIABLE' && c.benchmark.formattedMedianPriceSqFt
                                      ? c.benchmark.formattedMedianPriceSqFt
                                      : 'Insufficient Data'}
                                  </p>
                                  <p className="text-[10px] text-[#68736D]">
                                    {c.benchmark?.latestReportingPeriod || 'Verified Feed'}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[#68736D]">
                            Live Ahmedabad &amp; GIFT City corridor benchmarks load directly from PROVENTA&apos;s verified market observation ledger.
                          </p>
                        )}
                      </div>
                    )}

                    {idx === 5 && (
                      <div className="bg-[#FFFFFF] border border-[#DDE2DB] border-t-2 border-t-[#173C32] p-5 space-y-3 text-xs shadow-sm rounded-[4px]">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.16em] text-[#B59A70]">
                            Interactive Elevation Selector
                          </span>
                          <Layers className="w-4 h-4 text-[#173C32]" />
                        </div>
                        <div className="space-y-1.5">
                          {FLOOR_TIERS.map((tier) => (
                            <button
                              key={tier.id}
                              type="button"
                              onClick={() => setSelectedFloor(tier)}
                              className={`w-full text-left px-3 py-2 border transition-colors ${
                                selectedFloor.id === tier.id
                                  ? 'bg-[#173C32] text-[#FFFFFF] border-[#173C32] font-semibold'
                                  : 'bg-[#F7F7F2] text-[#263238] border-[#DDE2DB] hover:bg-[#EEF0EA]'
                              }`}
                            >
                              {tier.label}
                            </button>
                          ))}
                        </div>
                        <p className="text-[11px] text-[#68736D] pt-1 border-t border-[#DDE2DB]">
                          {selectedFloor.focus}
                        </p>
                      </div>
                    )}

                    {idx === 6 && (
                      <div className="bg-[#FFFFFF] border border-[#DDE2DB] border-t-2 border-t-[#173C32] p-5 space-y-3 text-xs shadow-sm rounded-[4px]">
                        <div className="flex items-center gap-2 text-[#173C32] font-semibold">
                          <ShieldCheck className="w-4 h-4" />
                          <span>Institutional Decision Architecture</span>
                        </div>
                        <div className="space-y-2 text-[11px] text-[#68736D]">
                          <p className="p-2.5 bg-[#F7F7F2] border border-[#DDE2DB]">
                            <strong className="text-[#263238]">Investment Intelligence:</strong> Yield, cash-flow, and holding-period sensitivity separated from market value.
                          </p>
                          <p className="p-2.5 bg-[#F7F7F2] border border-[#DDE2DB]">
                            <strong className="text-[#263238]">Property OS Vault:</strong> Tenant-isolated ownership, document, and lifecycle records.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Floating Chapter Navigation Rail */}
          <nav
            aria-label="Architectural journey chapters"
            className="absolute right-5 top-1/2 -translate-y-1/2 z-40 flex flex-col gap-2 bg-[#FFFFFF] border border-[#DDE2DB] p-2 rounded-xs shadow-sm"
          >
            {CHAPTERS.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => jumpToChapter(idx)}
                className={`px-2 py-1 text-[10px] font-mono tracking-wider text-left transition-colors rounded-xs ${
                  activeIndex === idx
                    ? 'bg-[#173C32] text-[#FFFFFF] font-semibold'
                    : 'text-[#68736D] hover:text-[#263238] hover:bg-[#EEF0EA]'
                }`}
                title={`${ch.num} ${ch.title}`}
              >
                {ch.num}
              </button>
            ))}
          </nav>

          {/* Bottom Bar: Scroll Hint + Illustrative Visual Disclosure */}
          <div className="absolute bottom-4 inset-x-8 z-40 flex items-center justify-between text-[11px]">
            <span className="px-3 py-1.5 bg-[#FFFFFF] border border-[#DDE2DB] text-[#263238] shadow-sm">
              Illustrative architectural visuals · Verified market data sourced from PROVENTA Registry
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FFFFFF] border border-[#DDE2DB] text-[#173C32] font-semibold shadow-sm">
              <span>Scroll to travel ({activeIndex + 1}/{CHAPTERS.length})</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </div>

      {/* =====================================================================
          MOBILE & REDUCED-MOTION ACCESSIBLE CHAPTER EXPERIENCE (< 1024px)
          Zero scroll-locking, zero horizontal overflow, instant readability
          ===================================================================== */}
      <div
        data-living-interface="accessible-stack"
        className={prefersReducedMotion ? 'block divide-y divide-[#DDE2DB]' : 'lg:hidden divide-y divide-[#DDE2DB]'}
      >
        {/* Mobile Quick Chapter Jump Strip */}
        <div className="sticky top-16 z-30 bg-[#FFFFFF] border-b border-[#DDE2DB] px-4 py-2.5 overflow-x-auto flex items-center gap-2">
          {CHAPTERS.map((ch) => (
            <a
              key={ch.id}
              href={`#${ch.id}`}
              className="px-2.5 py-1 text-[11px] font-semibold bg-[#F7F7F2] border border-[#DDE2DB] text-[#173C32] whitespace-nowrap rounded-xs"
            >
              {ch.num} · {ch.title}
            </a>
          ))}
        </div>

        {CHAPTERS.map((ch, idx) => (
          <section key={ch.id} id={ch.id} className="bg-[#FFFFFF]">
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F7F7F2]">
              <Image
                src={ch.image}
                alt={ch.imageAlt}
                fill
                priority={idx === 0}
                sizes="100vw"
                className="object-cover object-center"
              />
              <div className="absolute bottom-2 left-3 px-2 py-0.5 bg-[#FFFFFF]/90 text-[10px] font-semibold text-[#173C32]">
                {ch.num} · {ch.title}
              </div>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B59A70]">
                {ch.code}
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-[#263238] leading-tight">
                {ch.headline}
              </h2>
              <p className="text-xs text-[#68736D] leading-relaxed">{ch.body}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href={ch.ctaHref}
                  className="px-4 py-2.5 bg-[#173C32] text-[#FFFFFF] text-xs font-semibold uppercase tracking-wider rounded-xs inline-flex items-center gap-1.5"
                >
                  <span>{ch.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                {ch.secondaryHref && ch.secondaryLabel && (
                  <Link
                    href={ch.secondaryHref}
                    className="px-4 py-2.5 border border-[#DDE2DB] text-[#263238] text-xs font-semibold uppercase tracking-wider rounded-xs"
                  >
                    {ch.secondaryLabel}
                  </Link>
                )}
              </div>
            </div>
          </section>
        ))}

        <div className="p-4 bg-[#F7F7F2] text-[11px] text-[#68736D]">
          Illustrative architectural visuals · Live market benchmarks sourced from PROVENTA Registry.
        </div>
      </div>
    </div>
  );
}
