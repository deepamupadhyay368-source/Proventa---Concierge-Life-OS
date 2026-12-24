'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  Calculator,
  FileText,
  FolderLock,
  MapPin,
  Search,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

interface CorridorBenchmark {
  slug: string;
  name: string;
  city: string;
  zone: string;
  benchmark: {
    status: 'RELIABLE' | 'INSUFFICIENT_DATA';
    formattedMedianPriceSqFt: string | null;
    medianPriceSqFtPaise: string | null;
    minPriceSqFtPaise: string | null;
    maxPriceSqFtPaise: string | null;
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

const TOWER_TIERS = [
  {
    id: 'penthouse',
    label: 'Level 22–24 · Sky Penthouse',
    carpetSqFt: 3450,
    builtUpSqFt: 4280,
    efficiency: '80.6% Carpet Ratio',
    view: 'Unobstructed Riverfront & West Corridor',
    characteristics: 'Double-height living gallery, private terrace deck, 3 covered bays',
    surroundings: 'Low-density green buffer & arterial connectivity within 600 m',
    image: '/images/living/chapter-b-interior.jpg',
  },
  {
    id: 'sky',
    label: 'Level 14–21 · Upper Residences',
    carpetSqFt: 2180,
    builtUpSqFt: 2710,
    efficiency: '80.4% Carpet Ratio',
    view: 'Elevated Cityscape & Central Courtyard',
    characteristics: '4 BHK corner floorplate, cross-ventilation, acoustic double glazing',
    surroundings: 'Direct access to SG Highway & operational Metro feeder',
    image: '/images/living/chapter-c-structure.jpg',
  },
  {
    id: 'mid',
    label: 'Level 05–13 · Core Residences',
    carpetSqFt: 1420,
    builtUpSqFt: 1765,
    efficiency: '80.5% Carpet Ratio',
    view: 'Landscaped Podium & Tree Canopy',
    characteristics: '3 BHK family configuration, RERA-compliant usable carpet area',
    surroundings: 'Walkable access to schools, healthcare & Janmarg BRTS',
    image: '/images/living/chapter-d-floorplan.jpg',
  },
  {
    id: 'podium',
    label: 'Level 01–04 · Podium & Lobby',
    carpetSqFt: 1180,
    builtUpSqFt: 1490,
    efficiency: '79.2% Carpet Ratio',
    view: 'Clubhouse Pavilion & Arrival Court',
    characteristics: 'Reinforced RCC podium, MEP plant, concierge reception & visitor bays',
    surroundings: 'Perimeter security, 24 m TP road frontage & storm-water drainage',
    image: '/images/living/chapter-b-facade.jpg',
  },
];

const CORRIDOR_NODES = [
  { slug: 'gift-city', label: 'GIFT City', x: 76, y: 18, infra: 'Operational IFSC · Metro Phase 2 Under Construction', zone: 'Gandhinagar' },
  { slug: 'gota', label: 'Gota', x: 44, y: 34, infra: 'SG Highway Spine · Vaishnodevi Junction', zone: 'North-West Ahmedabad' },
  { slug: 'science-city', label: 'Science City', x: 30, y: 46, infra: 'SP Ring Road · Science City Boulevard', zone: 'West Ahmedabad' },
  { slug: 'thaltej', label: 'Thaltej', x: 48, y: 52, infra: 'GMRC Metro Phase 1 Operational · SG Highway', zone: 'West Ahmedabad' },
  { slug: 'bodakdev', label: 'Bodakdev', x: 44, y: 63, infra: 'Prime Commercial & Residential Core', zone: 'Prime West Ahmedabad' },
  { slug: 'satellite', label: 'Satellite', x: 54, y: 71, infra: 'Established West Ahmedabad Residential Spine', zone: 'Prime West Ahmedabad' },
  { slug: 'prahlad-nagar', label: 'Prahlad Nagar', x: 38, y: 74, infra: 'Corporate Commercial & SG Highway Corridor', zone: 'Commercial West Ahmedabad' },
  { slug: 'bopal', label: 'Bopal', x: 24, y: 74, infra: 'Janmarg BRTS & SP Ring Road Corridor', zone: 'West Ahmedabad' },
  { slug: 'south-bopal', label: 'South Bopal', x: 28, y: 83, infra: 'BRTS Janmarg · SP Ring Road Connectivity', zone: 'South-West Ahmedabad' },
  { slug: 'shela', label: 'Shela', x: 16, y: 89, infra: 'AUDA TP Scheme 204 · Growth Corridor', zone: 'Emerging South-West' },
];

const RISK_DIMENSIONS = [
  { code: '01', title: 'Title & Ownership Indicators', detail: 'Sub-Registrar Index-II chain continuity, ownership verification, and encumbrance screening.' },
  { code: '02', title: 'GujRERA Compliance', detail: 'Registration validity, quarterly progress reports (QPR), and sanctioned completion timelines.' },
  { code: '03', title: 'Escrow & Financial Integrity', detail: 'Disclosed project cost vs. financial-plan filings without claiming live bank balances.' },
  { code: '04', title: 'Construction & Delivery', detail: 'B-U / occupancy permission status, material verification vs. declared specifications.' },
  { code: '05', title: 'Promoter Assessment', detail: 'Developer delivery track record, associated entities, and historical completion accuracy.' },
  { code: '06', title: 'Planning & Litigation', detail: 'Land-use zoning permissions and distinction between allegations, pending cases, and orders.' },
];

export function CinematicHomepage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const heroBgRef = useRef<HTMLDivElement>(null);

  const [corridors, setCorridors] = useState<CorridorBenchmark[]>([]);
  const [projects, setProjects] = useState<PublishedProject[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const [selectedTierId, setSelectedTierId] = useState<string>('sky');
  const [selectedCorridorSlug, setSelectedCorridorSlug] = useState<string>('shela');
  const [scenario, setScenario] = useState<'CONSERVATIVE' | 'BASE' | 'OPTIMISTIC'>('BASE');
  const [assumedAreaSqFt, setAssumedAreaSqFt] = useState<number>(1450);

  const loadMarketAndProjects = useCallback(async () => {
    setLoadingData(true);
    setApiError(null);
    try {
      const [marketRes, projectRes] = await Promise.all([
        fetch('/api/real-estate/market?segment=RESIDENTIAL'),
        fetch('/api/projects?limit=50'),
      ]);
      if (!marketRes.ok) {
        throw new Error(`Market Intelligence feed returned HTTP ${marketRes.status}`);
      }
      const marketJson = await marketRes.json();
      setCorridors(Array.isArray(marketJson?.corridors) ? marketJson.corridors : []);

      if (projectRes.ok) {
        const projectJson = await projectRes.json();
        setProjects(Array.isArray(projectJson?.data) ? projectJson.data : []);
      }
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'Unable to load live market intelligence.'
      );
      setCorridors([]);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadMarketAndProjects();
  }, [loadMarketAndProjects]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !rootRef.current) return;

    const ctx = gsap.context(() => {
      if (heroBgRef.current) {
        gsap.to(heroBgRef.current, {
          yPercent: 16,
          ease: 'none',
          scrollTrigger: {
            trigger: '#cinematic-hero',
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 28 },
          {
            opacity: 1,
            y: 0,
            duration: 0.75,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          }
        );
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  const selectedTier = TOWER_TIERS.find((t) => t.id === selectedTierId) || TOWER_TIERS[1];
  const activeCorridor = corridors.find((c) => c.slug === selectedCorridorSlug) ?? null;

  const activeNode =
    CORRIDOR_NODES.find((n) => n.slug === selectedCorridorSlug) ?? {
      slug: selectedCorridorSlug,
      label: activeCorridor?.name || selectedCorridorSlug,
      x: 50,
      y: 50,
      infra: 'Synchronized with live corridor registry',
      zone: activeCorridor?.zone || 'Ahmedabad & Gandhinagar',
    };

  const activeMedianPaise = Number(activeCorridor?.benchmark?.medianPriceSqFtPaise || 0);
  const activeMinPaise = Number(activeCorridor?.benchmark?.minPriceSqFtPaise || 0);
  const activeMaxPaise = Number(activeCorridor?.benchmark?.maxPriceSqFtPaise || 0);
  const activeRateSqFt = activeMedianPaise > 0 ? Math.round(activeMedianPaise / 100) : null;
  const isReliableCorridor = activeCorridor?.benchmark?.status === 'RELIABLE' && activeRateSqFt !== null;

  const estMarketLakhs =
    isReliableCorridor && activeRateSqFt
      ? Math.round(((activeRateSqFt * assumedAreaSqFt) / 100000) * 10) / 10
      : null;
  const estRangeMinLakhs =
    isReliableCorridor && activeMinPaise > 0
      ? Math.round((((activeMinPaise / 100) * assumedAreaSqFt) / 100000) * 10) / 10
      : null;
  const estRangeMaxLakhs =
    isReliableCorridor && activeMaxPaise > 0
      ? Math.round((((activeMaxPaise / 100) * assumedAreaSqFt) / 100000) * 10) / 10
      : null;

  const topCorridors = corridors.slice(0, 7);
  const maxPaise = Math.max(1, ...topCorridors.map((c) => Number(c.benchmark?.medianPriceSqFtPaise || 0)));

  const baseYieldPct = activeCorridor?.benchmark?.averageRentalYieldPct ?? null;
  const scenarioDelta = scenario === 'CONSERVATIVE' ? -0.4 : scenario === 'OPTIMISTIC' ? 0.5 : 0;
  const scenarioYield = baseYieldPct !== null ? Math.max(1.5, Number((baseYieldPct + scenarioDelta).toFixed(2))) : null;
  const stampDutyLakhs = estMarketLakhs !== null ? Number((estMarketLakhs * 0.049).toFixed(2)) : null;
  const registrationLakhs = estMarketLakhs !== null ? Number((estMarketLakhs * 0.01).toFixed(2)) : null;

  return (
    <div ref={rootRef} className="bg-[#0A0E14] text-[#F4EFE6] font-sans overflow-x-clip">
      {/* =====================================================================
          SECTION 1 — CINEMATIC FULL-SCREEN ARCHITECTURAL HERO
          ===================================================================== */}
      <section
        id="cinematic-hero"
        className="relative min-h-[92vh] flex items-center overflow-hidden border-b border-[#1E2736]"
      >
        <div ref={heroBgRef} className="absolute inset-0 -top-12 -bottom-12 will-change-transform">
          <Image
            src="/images/living/chapter-a-skyline.jpg"
            alt="Cinematic twilight architectural skyline"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#06090E]/95 via-[#0A0E14]/80 to-[#0A0E14]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0E14] via-transparent to-[#0A0E14]/40" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-3 px-3.5 py-1.5 bg-[#111722]/85 backdrop-blur-md border border-[#C8A96E]/35 text-[11px] uppercase tracking-[0.22em] text-[#C8A96E]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C8A96E]" />
              <span>PROVENTA &middot; Real Estate Value Intelligence</span>
            </div>

            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl xl:text-[64px] font-normal tracking-tight leading-[1.05] text-[#F4EFE6]">
              Every Property Has a Story. Discover Its True Value.
            </h1>

            <p className="font-editorial italic text-lg sm:text-xl text-[#C8A96E]">
              Know the Value Behind Every Address.
            </p>

            <p className="text-sm sm:text-base text-[#C4C9D4] leading-relaxed max-w-2xl">
              An institutional real-estate valuation, risk, and market intelligence platform uniting Sub-Registrar sale deeds, RERA carpet standards, and 12-factor analytical underwriting across Ahmedabad and Gujarat.
            </p>

            {/* Quick Property Registry Lookup */}
            <form
              action="/property-intelligence"
              method="GET"
              className="max-w-xl flex flex-col sm:flex-row gap-2.5 pt-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#A3A8B2] absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  name="q"
                  placeholder="Enter Property ID (PV-PROP-...), project, or locality"
                  className="w-full h-11 pl-10 pr-3 bg-[#111722]/90 border border-[#C8A96E]/35 text-[#F4EFE6] placeholder:text-[#7D838E] text-xs focus:outline-none focus:border-[#C8A96E]"
                />
              </div>
              <button
                type="submit"
                className="h-11 px-5 bg-[#161E2B] hover:bg-[#1E2736] border border-[#C8A96E]/40 text-[#F4EFE6] text-xs font-semibold uppercase tracking-[0.14em] transition-colors whitespace-nowrap"
              >
                Lookup Registry
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/price"
                className="px-7 py-3.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold uppercase tracking-[0.16em] inline-flex items-center gap-2.5 transition-colors shadow-[0_8px_28px_rgba(200,169,110,0.28)]"
              >
                <span>Analyse Your Property</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/market-intelligence"
                className="px-6 py-3.5 border border-[#C8A96E]/40 bg-[#111722]/80 hover:bg-[#161E2B] text-[#F4EFE6] text-xs font-semibold uppercase tracking-[0.14em] transition-colors"
              >
                Explore Market Intelligence
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 2 — IMMERSIVE PROPERTY DISCOVERY (3D ARCHITECTURAL TOWER)
          ===================================================================== */}
      <section data-reveal className="py-20 lg:py-28 bg-[#0D131D] border-b border-[#1E2736]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#1E2736] pb-8">
            <div className="space-y-3 max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A96E]">
                02 &middot; Immersive Property Discovery
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl lg:text-[42px] leading-[1.12] font-normal text-[#F4EFE6]">
                Architecture, Floor Elevation &amp; Unit Anatomy
              </h2>
              <p className="text-sm sm:text-base text-[#A3A8B2] leading-relaxed">
                Select any architectural tier in the 3D tower model to inspect usable RERA carpet ratios, structural orientation, and surrounding corridor context.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/property-intelligence"
                className="px-5 py-2.5 border border-[#C8A96E]/40 text-xs font-semibold uppercase tracking-[0.14em] text-[#C8A96E] hover:bg-[#C8A96E] hover:text-[#0A0E14] transition-colors"
              >
                Property Registry
              </Link>
              <Link
                href="/property-os"
                className="px-5 py-2.5 border border-[#1E2736] bg-[#111722] text-xs font-semibold uppercase tracking-[0.14em] text-[#F4EFE6] hover:border-[#C8A96E]/40 transition-colors inline-flex items-center gap-2"
              >
                <FolderLock className="w-3.5 h-3.5 text-[#C8A96E]" />
                <span>Property OS</span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Interactive 3D Building Floor Visualizer */}
            <div className="lg:col-span-5 bg-[#111722] border border-[#1E2736] p-6 sm:p-8 flex flex-col items-center justify-center space-y-6">
              <div className="w-full flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-[#A3A8B2]">
                <span>Interactive 3D Elevation</span>
                <span className="text-[#C8A96E]">Illustrative Architectural Model</span>
              </div>

              <div
                className="w-full max-w-xs py-6 space-y-3"
                style={{ perspective: '1100px' }}
              >
                {TOWER_TIERS.map((tier, idx) => {
                  const active = tier.id === selectedTierId;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setSelectedTierId(tier.id)}
                      style={{
                        transform: active
                          ? 'rotateX(12deg) rotateY(-12deg) translateZ(14px) scale(1.03)'
                          : 'rotateX(14deg) rotateY(-16deg)',
                      }}
                      className={`w-full text-left px-4 py-4 border transition-all duration-300 cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-[#C8A96E]/25 to-[#161E2B] border-[#C8A96E] shadow-[0_12px_30px_rgba(200,169,110,0.2)]'
                          : 'bg-[#161E2B]/80 border-[#1E2736] hover:border-[#C8A96E]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F4EFE6]">
                          {tier.label}
                        </span>
                        <span className="text-[10px] font-mono text-[#C8A96E]">
                          T-{TOWER_TIERS.length - idx}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-[#A3A8B2]">
                        <span>{tier.carpetSqFt.toLocaleString('en-IN')} sq.ft carpet</span>
                        <span>{tier.efficiency}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Tier Architectural Photography & Specs */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-6 bg-[#111722] border border-[#1E2736] p-6">
              <div className="sm:col-span-6 relative aspect-[4/3] sm:aspect-auto min-h-[260px] overflow-hidden border border-[#1E2736]">
                <Image
                  src={selectedTier.image}
                  alt={selectedTier.label}
                  fill
                  loading="lazy"
                  sizes="(max-width: 768px) 100vw, 40vw"
                  className="object-cover object-center transition-all duration-500"
                />
              </div>
              <div className="sm:col-span-6 flex flex-col justify-between space-y-5">
                <div className="space-y-2">
                  <span className="text-[10px] uppercase tracking-[0.18em] text-[#C8A96E] font-semibold">
                    Selected Floor Profile
                  </span>
                  <h3 className="font-editorial text-2xl text-[#F4EFE6]">
                    {selectedTier.label}
                  </h3>
                  <p className="text-xs text-[#A3A8B2] leading-relaxed">
                    {selectedTier.characteristics}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-[#0A0E14] border border-[#1E2736]">
                    <span className="text-[10px] uppercase tracking-wider text-[#A3A8B2] block">RERA Carpet</span>
                    <span className="font-mono text-sm font-bold text-[#F4EFE6]">
                      {selectedTier.carpetSqFt.toLocaleString('en-IN')} sq.ft
                    </span>
                  </div>
                  <div className="p-3 bg-[#0A0E14] border border-[#1E2736]">
                    <span className="text-[10px] uppercase tracking-wider text-[#A3A8B2] block">Built-Up Area</span>
                    <span className="font-mono text-sm font-bold text-[#F4EFE6]">
                      {selectedTier.builtUpSqFt.toLocaleString('en-IN')} sq.ft
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-[#0A0E14] border border-[#1E2736] space-y-1 text-xs">
                  <span className="text-[10px] uppercase tracking-wider text-[#C8A96E] block">Orientation &amp; Surroundings</span>
                  <p className="text-[#F4EFE6]">{selectedTier.view}</p>
                  <p className="text-[#A3A8B2]">{selectedTier.surroundings}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 3 — PROPERTY VALUATION INTELLIGENCE
          ===================================================================== */}
      <section data-reveal className="py-20 lg:py-24 bg-[#0A0E14] border-b border-[#1E2736]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A96E]">
                03 &middot; Property Valuation Intelligence
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#F4EFE6]">
                Evidence-Governed Market Value &amp; Confidence
              </h2>
              <p className="text-sm text-[#A3A8B2] leading-relaxed">
                Select a Gujarat corridor below to inspect verified Sub-Registrar pricing, valuation range, comparable transaction density, and confidence status from the live PROVENTA database.
              </p>
            </div>
            <Link
              href="/price"
              className="px-6 py-3 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold uppercase tracking-[0.14em] inline-flex items-center gap-2 shrink-0 transition-colors"
            >
              <Calculator className="w-4 h-4" />
              <span>Run Full 12-Factor Valuation</span>
            </Link>
          </div>

          {/* Interactive Corridor Selector & Area Input */}
          <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#1E2736] pb-5">
              <div className="flex flex-wrap gap-2">
                {(corridors.length > 0 ? corridors.slice(0, 8) : CORRIDOR_NODES.map((n) => ({ slug: n.slug, name: n.label }))).map((c) => (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => setSelectedCorridorSlug(c.slug)}
                    className={`px-3 py-1.5 text-xs border transition-colors cursor-pointer ${
                      selectedCorridorSlug === c.slug
                        ? 'bg-[#C8A96E] text-[#0A0E14] border-[#C8A96E] font-bold'
                        : 'bg-[#0A0E14] text-[#A3A8B2] border-[#1E2736] hover:border-[#C8A96E]/50 hover:text-[#F4EFE6]'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <label htmlFor="carpet-input" className="text-[11px] uppercase tracking-wider text-[#A3A8B2]">
                  Carpet Area (sq.ft)
                </label>
                <input
                  id="carpet-input"
                  type="number"
                  min={300}
                  max={15000}
                  value={assumedAreaSqFt}
                  onChange={(e) => setAssumedAreaSqFt(Math.max(300, Number(e.target.value) || 1000))}
                  className="w-28 h-9 px-2.5 bg-[#0A0E14] border border-[#C8A96E]/40 text-xs font-mono text-[#F4EFE6] focus:outline-none focus:border-[#C8A96E]"
                />
              </div>
            </div>

            {loadingData ? (
              <div className="py-10 text-center text-xs font-mono text-[#A3A8B2]">
                Loading verified corridor benchmarks...
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 bg-[#0A0E14] border border-[#1E2736] border-t-2 border-t-[#C8A96E] space-y-2">
                  <span className="text-[10px] uppercase tracking-[0.16em] text-[#A3A8B2] block">
                    Estimated Market Value
                  </span>
                  <div className="font-editorial text-2xl text-[#F4EFE6] tabular-nums">
                    {estMarketLakhs !== null ? `₹${estMarketLakhs} Lakhs` : 'Insufficient Evidence'}
                  </div>
                  <p className="text-[11px] text-[#A3A8B2]">
                    {estMarketLakhs !== null
                      ? `Based on ${assumedAreaSqFt.toLocaleString('en-IN')} sq.ft usable carpet`
                      : 'Abstains when < 2 verified deeds exist'}
                  </p>
                </div>

                <div className="p-5 bg-[#0A0E14] border border-[#1E2736] space-y-2">
                  <span className="text-[10px] uppercase tracking-[0.16em] text-[#A3A8B2] block">
                    Observed Valuation Range ({activeNode.label})
                  </span>
                  <div className="font-editorial text-2xl text-[#F4EFE6] tabular-nums">
                    {estRangeMinLakhs !== null && estRangeMaxLakhs !== null
                      ? `₹${estRangeMinLakhs}L – ₹${estRangeMaxLakhs}L`
                      : 'Abstaining'}
                  </div>
                  <p className="text-[11px] text-[#A3A8B2]">
                    {estRangeMinLakhs !== null && estRangeMaxLakhs !== null
                      ? 'Derived from observed min–max benchmark rates'
                      : 'Minimum 3 verified/sourced observations required'}
                  </p>
                </div>

                <div className="p-5 bg-[#0A0E14] border border-[#1E2736] space-y-2">
                  <span className="text-[10px] uppercase tracking-[0.16em] text-[#A3A8B2] block">
                    Median Rate / Sq.Ft.
                  </span>
                  <div className="font-editorial text-2xl text-[#C8A96E] tabular-nums">
                    {isReliableCorridor && activeCorridor?.benchmark?.formattedMedianPriceSqFt
                      ? activeCorridor.benchmark.formattedMedianPriceSqFt
                      : 'No Reliable Benchmark'}
                  </div>
                  <p className="text-[11px] text-[#A3A8B2]">
                    {activeCorridor?.benchmark?.observationCount ?? 0} Sourced market observation(s)
                  </p>
                </div>

                <div className="p-5 bg-[#0A0E14] border border-[#1E2736] space-y-2">
                  <span className="text-[10px] uppercase tracking-[0.16em] text-[#A3A8B2] block">
                    Confidence Indicator
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider border ${
                        isReliableCorridor
                          ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60'
                          : 'bg-amber-950/60 text-amber-300 border-amber-700/60'
                      }`}
                    >
                      {activeCorridor?.benchmark?.status || 'INSUFFICIENT_DATA'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#A3A8B2]">
                    {activeCorridor?.benchmark?.latestReportingPeriod
                      ? `Period: ${activeCorridor.benchmark.latestReportingPeriod}`
                      : 'Requires verified deed ingestion'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 4 — LOCATION INTELLIGENCE (INTERACTIVE CORRIDOR MAP)
          ===================================================================== */}
      <section data-reveal className="py-20 lg:py-24 bg-[#0D131D] border-b border-[#1E2736]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A96E]">
              04 &middot; Location Intelligence
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#F4EFE6]">
              Corridor Connectivity, Transit &amp; Urban Growth
            </h2>
            <p className="text-sm text-[#A3A8B2] leading-relaxed">
              Inspect operational Metro Phase 1, Janmarg BRTS, SG Highway, and SP Ring Road access alongside formally sanctioned AUDA TP Schemes and Metro Phase 2 corridors.
            </p>

            <div className="p-5 bg-[#111722] border border-[#C8A96E]/35 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.18em] text-[#C8A96E] font-semibold">
                  Selected Node &middot; {activeNode.zone}
                </span>
                <MapPin className="w-4 h-4 text-[#C8A96E]" />
              </div>
              <h3 className="font-editorial text-2xl text-[#F4EFE6]">{activeNode.label}</h3>
              <p className="text-xs text-[#C4C9D4] leading-relaxed">{activeNode.infra}</p>
            </div>

            <Link
              href="/location-intelligence"
              className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#C8A96E] hover:underline"
            >
              <span>Open Full Location Intelligence</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="lg:col-span-7 bg-[#111722] border border-[#1E2736] p-6">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-[#A3A8B2] mb-4">
              <span>Interactive Ahmedabad &amp; GIFT City Corridor Map</span>
              <span className="text-[#C8A96E]">Click any corridor node</span>
            </div>
            <div className="relative w-full aspect-[16/10] bg-[#080B10] border border-[#1E2736] overflow-hidden">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                {/* Arterial SG Highway & Sabarmati River Lines */}
                <path d="M 10 92 Q 35 65 78 14" stroke="#C8A96E" strokeOpacity="0.28" strokeWidth="0.6" fill="none" />
                <path d="M 10 75 Q 35 72 80 42" stroke="#64748B" strokeOpacity="0.28" strokeWidth="0.4" strokeDasharray="1.5 1.5" fill="none" />
                {CORRIDOR_NODES.map((node) => {
                  const isSelected = node.slug === activeNode.slug;
                  return (
                    <g
                      key={node.slug}
                      onClick={() => setSelectedCorridorSlug(node.slug)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={isSelected ? 3.2 : 2.1}
                        fill={isSelected ? '#C8A96E' : '#1E2736'}
                        stroke="#C8A96E"
                        strokeWidth={isSelected ? 0.9 : 0.5}
                      />
                      <text
                        x={node.x + 3.8}
                        y={node.y + 1.2}
                        fontSize="3.2"
                        fill={isSelected ? '#F4EFE6' : '#A3A8B2'}
                        fontWeight={isSelected ? '700' : '400'}
                      >
                        {node.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 5 — MARKET INTELLIGENCE (SUPPLY, DEMAND & RENTAL TRENDS)
          ===================================================================== */}
      <section data-reveal className="py-20 lg:py-24 bg-[#0A0E14] border-b border-[#1E2736]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A96E]">
                05 &middot; Market Intelligence
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#F4EFE6]">
                Supply, Demand, Price &amp; Rental Benchmarks
              </h2>
              <p className="text-sm text-[#A3A8B2] leading-relaxed">
                Live micro-market indices comparing verified median carpet rates, rental yield observations, and reporting periods. Corridors with fewer than 2 verified deeds are transparently flagged.
              </p>
            </div>
            <Link
              href="/market-intelligence"
              className="px-5 py-2.5 border border-[#C8A96E]/40 text-xs font-semibold uppercase tracking-[0.14em] text-[#C8A96E] hover:bg-[#C8A96E] hover:text-[#0A0E14] transition-colors inline-flex items-center gap-2 shrink-0"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Full Market Terminal</span>
            </Link>
          </div>

          <div className="bg-[#111722] border border-[#1E2736] p-6 sm:p-8 space-y-5">
            {loadingData ? (
              <p className="text-xs font-mono text-[#A3A8B2]">
                Loading live market benchmark registry...
              </p>
            ) : apiError ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-[#0A0E14] border border-red-900/50">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-red-300">
                    Market Intelligence Feed Unavailable
                  </p>
                  <p className="text-[11px] text-[#A3A8B2]">{apiError}</p>
                </div>
                <button
                  type="button"
                  onClick={loadMarketAndProjects}
                  className="px-4 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold uppercase tracking-wider shrink-0 cursor-pointer"
                >
                  Retry Market Feed
                </button>
              </div>
            ) : topCorridors.length === 0 ? (
              <p className="text-xs text-[#A3A8B2]">
                No corridor benchmarks available for the selected segment.
              </p>
            ) : (
              <div className="space-y-4">
                {topCorridors.map((c) => {
                  const paise = Number(c.benchmark?.medianPriceSqFtPaise || 0);
                  const pct = Math.max(4, Math.round((paise / maxPaise) * 100));
                  const reliable = c.benchmark?.status === 'RELIABLE';
                  return (
                    <div key={c.slug} className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2.5">
                          <span className="font-semibold text-[#F4EFE6]">{c.name}</span>
                          <span className="text-[#A3A8B2]">{c.city}</span>
                          <span
                            className={`text-[10px] px-2 py-0.5 uppercase tracking-wider border ${
                              reliable
                                ? 'border-emerald-700/50 text-emerald-300 bg-emerald-950/40'
                                : 'border-amber-700/50 text-amber-300 bg-amber-950/40'
                            }`}
                          >
                            {reliable ? 'Verified' : 'Insufficient Data'}
                          </span>
                        </div>
                        <div className="font-mono text-[#F4EFE6] tabular-nums flex items-center gap-4">
                          <span>{c.benchmark?.formattedMedianPriceSqFt || 'Abstaining'}</span>
                          <span className="text-[#C8A96E]">
                            {c.benchmark?.averageRentalYieldPct ? `${c.benchmark.averageRentalYieldPct}% Yield` : '—'}
                          </span>
                          <span className="text-[#A3A8B2]">
                            {c.benchmark?.observationCount ?? 0} obs
                          </span>
                        </div>
                      </div>
                      <div className="h-2 w-full bg-[#0A0E14] border border-[#1E2736] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 ${
                            reliable ? 'bg-[#C8A96E]' : 'bg-[#334155]'
                          }`}
                          style={{ width: `${reliable ? pct : 8}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 6 — INVESTMENT INTELLIGENCE
          ===================================================================== */}
      <section data-reveal className="py-20 lg:py-24 bg-[#0D131D] border-b border-[#1E2736]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A96E]">
                06 &middot; Investment Intelligence
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#F4EFE6]">
                Rental Yield, Cash-Flow Scenarios &amp; Ownership Costs
              </h2>
              <p className="text-sm text-[#A3A8B2] leading-relaxed">
                Evaluate investment returns separately from market value — modelling gross rental yield, Gujarat statutory transfer taxes (4.9% stamp duty + 1.0% registration), and scenario sensitivity.
              </p>
            </div>
            <Link
              href="/investment-intelligence"
              className="px-5 py-2.5 border border-[#C8A96E]/40 text-xs font-semibold uppercase tracking-[0.14em] text-[#C8A96E] hover:bg-[#C8A96E] hover:text-[#0A0E14] transition-colors shrink-0"
            >
              Open Investment Intelligence
            </Link>
          </div>

          <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E2736] pb-4">
              <div className="flex items-center gap-2">
                {(['CONSERVATIVE', 'BASE', 'OPTIMISTIC'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setScenario(mode)}
                    className={`px-3.5 py-1.5 text-xs uppercase tracking-wider border cursor-pointer transition-colors ${
                      scenario === mode
                        ? 'bg-[#C8A96E] text-[#0A0E14] border-[#C8A96E] font-bold'
                        : 'bg-[#0A0E14] text-[#A3A8B2] border-[#1E2736] hover:text-[#F4EFE6]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
              <span className="text-[10px] uppercase tracking-[0.16em] text-[#A3A8B2]">
                {baseYieldPct ? 'Anchored to Locality Yield Benchmark' : 'Illustrative Sensitivity (Select Verified Corridor for Data)'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="p-5 bg-[#0A0E14] border border-[#1E2736] space-y-2">
                <span className="text-[10px] uppercase tracking-wider text-[#A3A8B2] block">
                  Scenario Gross Rental Yield
                </span>
                <div className="font-editorial text-3xl text-[#C8A96E]">
                  {scenarioYield !== null ? `${scenarioYield}% p.a.` : 'Evidence Required'}
                </div>
                <p className="text-xs text-[#A3A8B2]">
                  Assumes 5% structural vacancy allowance (~18 days/year).
                </p>
              </div>
              <div className="p-5 bg-[#0A0E14] border border-[#1E2736] space-y-2">
                <span className="text-[10px] uppercase tracking-wider text-[#A3A8B2] block">
                  Indicative Gujarat Statutory Costs
                </span>
                <div className="font-editorial text-3xl text-[#F4EFE6]">
                  {stampDutyLakhs !== null && registrationLakhs !== null
                    ? `₹${(stampDutyLakhs + registrationLakhs).toFixed(2)} Lakhs`
                    : '5.90% Standard Rate'}
                </div>
                <p className="text-xs text-[#A3A8B2]">
                  Indicative residential assumption: 4.90% stamp duty (3.5% + 1.4% surcharge) + 1.00% registration (male/joint). Sole female buyers qualify for 1.00% registration waiver (4.90% total); assessed on higher of deed or Jantri value. Not buyer-specific legal advice.
                </p>
              </div>
              <div className="p-5 bg-[#0A0E14] border border-[#1E2736] space-y-2">
                <span className="text-[10px] uppercase tracking-wider text-[#A3A8B2] block">
                  Holding Horizon &amp; Liquidity
                </span>
                <div className="font-editorial text-3xl text-[#F4EFE6]">
                  5–7 Years
                </div>
                <p className="text-xs text-[#A3A8B2]">
                  Recommended underwriting horizon after acquisition &amp; exit friction.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 7 — PROPERTY RISK INTELLIGENCE (6-DIMENSIONAL & RERA)
          ===================================================================== */}
      <section data-reveal className="py-20 lg:py-24 bg-[#0A0E14] border-b border-[#1E2736]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A96E]">
                07 &middot; Property Risk Intelligence
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#F4EFE6]">
                Title, GujRERA, Litigation &amp; Escrow Screening
              </h2>
              <p className="text-sm text-[#A3A8B2] leading-relaxed">
                Six-dimensional statutory due diligence separating verified registry disclosures from missing records — never equating absence of adverse filings with guaranteed legal clearance.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/dashboard/risk-intelligence"
                className="px-5 py-2.5 bg-[#161E2B] border border-[#C8A96E]/40 text-xs font-semibold uppercase tracking-[0.14em] text-[#C8A96E] hover:bg-[#C8A96E] hover:text-[#0A0E14] transition-colors inline-flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Open Risk Workbench</span>
              </Link>
              <Link
                href="/project-intelligence"
                className="px-5 py-2.5 border border-[#1E2736] bg-[#111722] text-xs font-semibold uppercase tracking-[0.14em] text-[#F4EFE6] hover:border-[#C8A96E]/40 transition-colors"
              >
                Project Intelligence
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {RISK_DIMENSIONS.map((dim) => (
              <div key={dim.code} className="p-6 bg-[#111722] border border-[#1E2736] space-y-2.5 hover:border-[#C8A96E]/45 transition-colors">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8A96E]">
                  Dimension {dim.code}
                </span>
                <h3 className="font-editorial text-xl text-[#F4EFE6]">{dim.title}</h3>
                <p className="text-xs text-[#A3A8B2] leading-relaxed">{dim.detail}</p>
              </div>
            ))}
          </div>

          {projects.length > 0 && (
            <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#1E2736] pb-3">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C8A96E]">
                  Indexed GujRERA Project Registry ({projects.length} Published)
                </span>
                <Link href="/project-intelligence" className="text-xs text-[#F4EFE6] hover:text-[#C8A96E]">
                  View All &rarr;
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {projects.slice(0, 3).map((proj) => (
                  <Link
                    key={proj.id}
                    href={`/project-intelligence/${proj.slug}`}
                    className="p-4 bg-[#0A0E14] border border-[#1E2736] hover:border-[#C8A96E]/50 transition-colors space-y-1.5"
                  >
                    <div className="font-editorial text-lg text-[#F4EFE6] truncate">{proj.name}</div>
                    <div className="text-xs text-[#A3A8B2] truncate">{proj.developer || 'Developer record pending'}</div>
                    <div className="text-[10px] font-mono text-[#C8A96E] truncate">
                      {proj.reraNumber || 'RERA Filing Pending'}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          SECTION 8 — FINAL CONVERSION SECTION
          ===================================================================== */}
      <section data-reveal className="relative py-24 lg:py-32 overflow-hidden">
        <Image
          src="/images/living/chapter-e-corridor.jpg"
          alt="Cinematic urban real estate corridor"
          fill
          loading="lazy"
          sizes="100vw"
          className="object-cover object-center opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0E14] via-[#0A0E14]/85 to-[#0A0E14]/90" />

        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C8A96E]">
            PROVENTA &middot; Real Estate Value Intelligence
          </p>
          <h2 className="font-editorial text-3xl sm:text-5xl lg:text-[52px] leading-[1.08] font-normal text-[#F4EFE6]">
            Don&apos;t Just Look at Property. Understand Its Value.
          </h2>
          <p className="text-sm sm:text-base text-[#C4C9D4] max-w-2xl mx-auto leading-relaxed">
            Generate your complimentary 12-factor valuation dossier, inspect verified comparable deeds, screen RERA &amp; title indicators, and monitor corridors in your Property OS workspace.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="/price"
              className="px-8 py-4 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold uppercase tracking-[0.16em] inline-flex items-center gap-2.5 transition-colors shadow-[0_10px_32px_rgba(200,169,110,0.3)]"
            >
              <span>Start Property Analysis</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/reports"
              className="px-6 py-4 border border-[#C8A96E]/40 bg-[#111722]/85 hover:bg-[#161E2B] text-[#F4EFE6] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 transition-colors"
            >
              <FileText className="w-4 h-4 text-[#C8A96E]" />
              <span>View Intelligence Reports</span>
            </Link>
            <Link
              href="/dashboard/watchlist"
              className="px-6 py-4 border border-[#1E2736] bg-[#111722]/85 hover:border-[#C8A96E]/40 text-[#A3A8B2] hover:text-[#F4EFE6] text-xs font-semibold uppercase tracking-[0.14em] transition-colors"
            >
              Watchlists
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
