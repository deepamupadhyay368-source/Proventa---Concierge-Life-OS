/**
 * PROVENTA — Master 6.0: Shared Institutional B2B Product Architecture
 *
 * Single source of truth for:
 *  - Five institutional customer pathways (unified platform, shared services)
 *  - Proposed institutional commercial pricing (excl. GST)
 *  - Evidence classification labels & honest live coverage disclosures
 *  - Regulatory, statutory & professional disclaimers
 *
 * ZERO fabricated metrics, ZERO unverified deed counts, ZERO paid CRM dependencies.
 */

export type EvidenceStatusCode =
  | 'VERIFIED'
  | 'SOURCE-REPORTED'
  | 'MODEL-ESTIMATED'
  | 'DEMONSTRATION'
  | 'INSUFFICIENT_DATA'
  | 'PENDING_VERIFICATION'
  | 'SOURCE_UNAVAILABLE'
  | 'NOT_LOCATED';

export const EVIDENCE_STATUS_META: Record<
  EvidenceStatusCode,
  { label: string; description: string; badgeClass: string }
> = {
  VERIFIED: {
    label: 'VERIFIED',
    description: 'Cross-checked against authoritative primary documentary records.',
    badgeClass: 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300',
  },
  'SOURCE-REPORTED': {
    label: 'SOURCE-REPORTED',
    description: 'Attributed directly to a published government or registry filing; independent audit recommended.',
    badgeClass: 'border-sky-500/40 bg-sky-950/40 text-sky-300',
  },
  'MODEL-ESTIMATED': {
    label: 'MODEL-ESTIMATED',
    description: 'Analytical output derived by PROVENTA valuation methodologies from disclosed inputs.',
    badgeClass: 'border-[#C8A96E]/50 bg-[#C8A96E]/10 text-[#C8A96E]',
  },
  DEMONSTRATION: {
    label: 'DEMONSTRATION',
    description: 'Illustrative format example ONLY — contains synthetic figures and is NOT real property evidence.',
    badgeClass: 'border-purple-400/50 bg-purple-950/40 text-purple-200',
  },
  INSUFFICIENT_DATA: {
    label: 'INSUFFICIENT_DATA',
    description: 'Required minimum verified records are not yet available; engine abstains rather than fabricating values.',
    badgeClass: 'border-amber-500/40 bg-amber-950/40 text-amber-200',
  },
  PENDING_VERIFICATION: {
    label: 'PENDING_VERIFICATION',
    description: 'Ingested with provenance and awaiting authorised human governance review.',
    badgeClass: 'border-slate-500/40 bg-slate-900/70 text-slate-300',
  },
  SOURCE_UNAVAILABLE: {
    label: 'SOURCE_UNAVAILABLE',
    description: 'Official feed or bulk dataset is gated or awaiting formal data-access authorisation.',
    badgeClass: 'border-rose-500/40 bg-rose-950/40 text-rose-200',
  },
  NOT_LOCATED: {
    label: 'NOT_LOCATED',
    description: 'No matching record located in connected sources; absence does NOT confirm clear status or zero risk.',
    badgeClass: 'border-[#2B3648] bg-[#0D131D] text-[#C4BCB0]',
  },
};

export interface InstitutionalSegment {
  slug:
    | 'banks-nbfc-hfc'
    | 'aifs-family-offices'
    | 'ibbi-valuers'
    | 'property-lawyers'
    | 'institutional-investors';
  code: string;
  shortTitle: string;
  title: string;
  positioning: string;
  heroSummary: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  image: string;
  imageAlt: string;
  capabilities: Array<{ title: string; detail: string; status: EvidenceStatusCode }>;
  workflows: Array<{ label: string; href: string; description: string }>;
  deliverables: string[];
  qualificationNote: string;
}

export const INSTITUTIONAL_SEGMENTS: readonly InstitutionalSegment[] = [
  {
    slug: 'banks-nbfc-hfc',
    code: '01',
    shortTitle: 'Banks, NBFCs & HFCs',
    title: 'Banks, NBFCs & HFCs',
    positioning: 'Property Collateral Intelligence',
    heroSummary:
      'Standardised collateral screening, registered deed benchmarks, Jantri statutory floor comparisons and six-dimensional risk indicators to support credit committees across Ahmedabad, Gandhinagar and GIFT City.',
    primaryCtaLabel: 'Request Institutional Demo',
    primaryCtaHref: '/contact?useCase=collateral-intelligence',
    secondaryCtaLabel: 'Open Portfolio Screening',
    secondaryCtaHref: '/portfolio',
    image: '/images/living/chapter-a-skyline.jpg',
    imageAlt: 'Commercial skyline representing banking collateral intelligence in Gujarat',
    capabilities: [
      { title: 'Property Value Assessment', detail: 'Multi-method valuation framework spanning Sales Comparison, Income Cap, Cost, Land Residual and DCF.', status: 'MODEL-ESTIMATED' },
      { title: 'Registered Comparable Transactions', detail: 'Strict separation of verified Sub-Registrar deeds from advertised asking listings (min 3 verified deeds rule).', status: 'PENDING_VERIFICATION' },
      { title: 'Gujarat Jantri Comparison', detail: 'Official statutory floor benchmark presented strictly alongside — never substituted for — market value.', status: 'SOURCE-REPORTED' },
      { title: 'Collateral Risk Indicators', detail: 'Six-dimensional risk matrix separated from valuation confidence; missing records never default to clear.', status: 'MODEL-ESTIMATED' },
      { title: 'GujRERA & BU/Occupancy Intelligence', detail: 'Schema-ready ingestion for project disclosures, QPRs and building-use status pending authorised bulk feeds.', status: 'SOURCE_UNAVAILABLE' },
      { title: 'Promoter & Litigation Screening', detail: 'Flags allegations vs pending matters vs orders separately; requires advocate verification.', status: 'NOT_LOCATED' },
      { title: 'Multi-Property Collateral Screening', detail: 'Consolidated portfolio workspace highlighting shared promoters, projects and locality concentration.', status: 'MODEL-ESTIMATED' },
    ],
    workflows: [
      { label: 'Valuation Engine', href: '/price', description: 'Run structured collateral estimation with explicit evidence status.' },
      { label: 'Portfolio Screening', href: '/portfolio', description: 'Screen multiple mortgaged properties for concentration and gaps.' },
      { label: 'Sample Dossier (PDF)', href: '/sample-dossier', description: 'Review institutional PDF white-paper layout marked DEMONSTRATION.' },
    ],
    deliverables: [
      'Individual Collateral Intelligence Dossier (PDF)',
      'Portfolio Concentration & Evidence-Gap Summary',
      'Jantri vs Market Variance Schedule',
      'Unresolved Legal & Documentary Verification Checklist',
    ],
    qualificationNote:
      'PROVENTA provides analytical collateral-support intelligence and does NOT replace bank-panel IBBI-registered valuers or advocate title certificates required for sanction or RBI/NHB compliance.',
  },
  {
    slug: 'aifs-family-offices',
    code: '02',
    shortTitle: 'AIFs & Family Offices',
    title: 'Real Estate AIFs & Family Offices',
    positioning: 'Investment Underwriting Intelligence',
    heroSummary:
      'Disciplined acquisition screening, commercial and industrial underwriting, cash-flow and IRR scenarios, and multi-asset comparisons built for capital allocation committees.',
    primaryCtaLabel: 'Request Institutional Demo',
    primaryCtaHref: '/contact?useCase=investment-underwriting',
    secondaryCtaLabel: 'Investment Underwriting',
    secondaryCtaHref: '/investment-intelligence',
    image: '/images/living/chapter-b-facade.jpg',
    imageAlt: 'Contemporary commercial facade representing institutional real estate underwriting',
    capabilities: [
      { title: 'Acquisition Screening', detail: 'Structured deal intake separating market value from investor-specific investment value.', status: 'MODEL-ESTIMATED' },
      { title: 'Commercial & Industrial Valuation', detail: 'Support across Grade-A offices, retail, logistics warehouses, PEB sheds and industrial plots.', status: 'MODEL-ESTIMATED' },
      { title: 'Rental Yield Analysis', detail: 'Distinguishes gross rental yield from NOI capitalisation using local cap-rate evidence.', status: 'MODEL-ESTIMATED' },
      { title: 'IRR & Cash-Flow Scenarios', detail: 'Base, Optimistic, Conservative and user-defined DCF separating Property IRR from Leveraged Equity IRR.', status: 'MODEL-ESTIMATED' },
      { title: 'Statutory Risk Screening', detail: 'Non-discountable legal and regulatory gates surfaced separately from financial returns.', status: 'MODEL-ESTIMATED' },
      { title: 'Multi-Asset Portfolio Comparison', detail: 'Side-by-side comparison of valuation ranges, liquidity signals and promoter exposure.', status: 'MODEL-ESTIMATED' },
    ],
    workflows: [
      { label: 'Investment Underwriting', href: '/investment-intelligence', description: 'Evaluate yield, leverage, and sensitivity assumptions.' },
      { label: 'Market Intelligence', href: '/market-intelligence', description: 'Inspect live corridor status across Ahmedabad & Gandhinagar.' },
      { label: 'Portfolio Screening', href: '/portfolio', description: 'Aggregate multi-asset allocations and exposure.' },
    ],
    deliverables: [
      'Investment Committee Underwriting Memo (PDF)',
      'Base / Optimistic / Conservative DCF Sensitivity Table',
      'Statutory & Promoter Risk Screening Summary',
      'Portfolio Concentration & Allocation Breakdown',
    ],
    qualificationNote:
      'DCF projections reflect user-supplied assumptions and are investor-specific Investment Value — distinct from universal Market Value and not SEBI-registered investment advice.',
  },
  {
    slug: 'ibbi-valuers',
    code: '03',
    shortTitle: 'IBBI-Registered Valuers',
    title: 'IBBI-Registered Valuers',
    positioning: 'Valuation Evidence Intelligence',
    heroSummary:
      'Structured evidence assembly, five-method calculation traces, twelve-factor assessment, Gujarat unit normalisation and exportable schedules designed to support independent registered valuers.',
    primaryCtaLabel: 'Explore Sample Dossier',
    primaryCtaHref: '/sample-dossier',
    secondaryCtaLabel: 'Open Valuation Engine',
    secondaryCtaHref: '/price',
    image: '/images/living/chapter-c-structure.jpg',
    imageAlt: 'Architectural structural geometry representing disciplined property valuation',
    capabilities: [
      { title: 'Comparable Transaction Evidence', detail: 'Deduplicated deed-identity lineage (`GJ:SRO:year:deed`) preserving source provenance and review status.', status: 'PENDING_VERIFICATION' },
      { title: 'Five-Method Valuation Framework', detail: 'Sales Comparison, Income Capitalisation, Cost Approach, Land Residual and DCF with transparent traces.', status: 'MODEL-ESTIMATED' },
      { title: 'Twelve-Factor Assessment', detail: 'Value drivers scored only when supported; Factor 7 (Legal & Statutory Factors) strictly separated.', status: 'MODEL-ESTIMATED' },
      { title: 'Gujarat Area Normalisation', detail: 'Exact SI conversions across sq.ft, sq.m, sq.yd, Acre, Hectare and explicit Bigha regional variants.', status: 'VERIFIED' },
      { title: 'Confidence & Evidence-Gap Analysis', detail: 'Explicit INSUFFICIENT_DATA abstinence and human-review triggers when inputs are incomplete.', status: 'MODEL-ESTIMATED' },
      { title: 'Exportable Supporting Schedules', detail: 'Spec-compliant PDF 1.4 white-paper reports with SHA-256 checksums and audit timestamps.', status: 'MODEL-ESTIMATED' },
    ],
    workflows: [
      { label: 'Methodology Framework', href: '/methodology', description: 'Audit all five methods, caps, and non-fabrication guards.' },
      { label: 'Valuation Engine', href: '/price', description: 'Assemble structured comparable schedules and assumptions.' },
      { label: 'Sample Supporting Dossier', href: '/sample-dossier', description: 'Inspect formatted evidence schedule PDF.' },
    ],
    deliverables: [
      'Adjustment Ledger & Comparable Exclusion Schedule',
      'Unit Conversion & Area Definition Trace',
      '12-Factor Analytical Summary & Evidence Gaps',
      'Non-Certified Supporting Research Workpaper (PDF)',
    ],
    qualificationNote:
      'PROVENTA accelerates evidence organisation for IBBI-registered valuers and does NOT issue certified IBBI, Companies Act or statutory valuation opinions.',
  },
  {
    slug: 'property-lawyers',
    code: '04',
    shortTitle: 'Property Lawyers',
    title: 'Property Lawyers & Conveyancing Teams',
    positioning: 'Statutory Due-Diligence Intelligence',
    heroSummary:
      'Organised provenance tracking across Index-II references, title-chain indicators, GujRERA disclosures, BU/occupancy status and planning records — without claiming automated title clearance.',
    primaryCtaLabel: 'Request Institutional Demo',
    primaryCtaHref: '/contact?useCase=statutory-due-diligence',
    secondaryCtaLabel: 'Review Legal Standards',
    secondaryCtaHref: '/legal',
    image: '/images/living/chapter-b-interior.jpg',
    imageAlt: 'Quiet executive interior representing legal and statutory due diligence',
    capabilities: [
      { title: 'Index-II Record Intelligence', detail: 'Structured deed identity schema (`GJ:SRO:year:deed`) prepared for authorised IGR/GARVI extracts.', status: 'SOURCE_UNAVAILABLE' },
      { title: 'Title-Chain Indicators', detail: 'Documented-chain continuity workspace inside Property OS without asserting clear marketable title.', status: 'PENDING_VERIFICATION' },
      { title: 'GujRERA Disclosures', detail: 'Stage E.1 governance pipeline with strict rights verification and zero restricted scraping.', status: 'SOURCE_UNAVAILABLE' },
      { title: 'Encumbrance Indicators', detail: 'Tracks registered charge references when supplied; missing records never equal zero encumbrance.', status: 'NOT_LOCATED' },
      { title: 'BU & Occupancy Records', detail: 'Explicit permission status tracking separated from market-value adjustments.', status: 'NOT_LOCATED' },
      { title: 'Zoning & Litigation Tracking', detail: 'Distinguishes allegations, pending cases and final orders with manual advocate verification gates.', status: 'SOURCE_UNAVAILABLE' },
    ],
    workflows: [
      { label: 'Risk Intelligence', href: '/dashboard/risk-intelligence', description: 'Inspect six-dimensional statutory risk workflow.' },
      { label: 'Property OS', href: '/property-os', description: 'Organise title documents, orders, and audit trails.' },
      { label: 'Governance & Legal', href: '/legal', description: 'Review PROVENTA data rights and disclaimer policies.' },
    ],
    deliverables: [
      'Six-Dimensional Statutory Risk Matrix (PDF)',
      'Document Provenance & Missing-Record Checklist',
      'GujRERA Filing & Permission Status Summary',
      'Explicit Advocate Verification Queue',
    ],
    qualificationNote:
      'Absence of an adverse online record is NOT proof of clear or marketable title. Independent 30-year title search and certified Encumbrance Certificate by an advocate remain mandatory.',
  },
  {
    slug: 'institutional-investors',
    code: '05',
    shortTitle: 'Institutional Investors',
    title: 'Institutional Investors & Corporates',
    positioning: 'Portfolio Risk Intelligence',
    heroSummary:
      'Portfolio-level asset screening, geographic and promoter concentration analysis, valuation-change tracking and evidence-freshness monitoring across Gujarat real estate holdings.',
    primaryCtaLabel: 'Request Institutional Demo',
    primaryCtaHref: '/contact?useCase=portfolio-risk-intelligence',
    secondaryCtaLabel: 'Open Portfolio Workspace',
    secondaryCtaHref: '/portfolio',
    image: '/images/living/chapter-d-floorplan.jpg',
    imageAlt: 'Precision architectural blueprint representing portfolio risk monitoring',
    capabilities: [
      { title: 'Portfolio-Level Screening', detail: 'Multi-property roll-ups with aggregate indicative valuation ranges and unresolved issue flags.', status: 'MODEL-ESTIMATED' },
      { title: 'Asset Concentration Tracking', detail: 'Measure exposure across Ahmedabad, Gandhinagar, GIFT City, Sanand and Changodar corridors.', status: 'MODEL-ESTIMATED' },
      { title: 'Promoter & Project Exposure', detail: 'Detect overlapping developer/project concentration inside multi-asset portfolios.', status: 'MODEL-ESTIMATED' },
      { title: 'Market Exposure Analysis', detail: 'Corridor-level benchmark status keeping INSUFFICIENT_DATA markets visibly flagged.', status: 'INSUFFICIENT_DATA' },
      { title: 'Valuation Change Monitoring', detail: 'Immutable version history for case evaluations, re-assessments and assumption changes.', status: 'MODEL-ESTIMATED' },
      { title: 'Evidence Freshness Monitoring', detail: 'Tracks source verification timestamps and flags sources older than 180 days as stale.', status: 'VERIFIED' },
    ],
    workflows: [
      { label: 'Portfolio Screening', href: '/portfolio', description: 'Build and export multi-property exposure summaries.' },
      { label: 'Project Intelligence', href: '/project-intelligence', description: 'Review published Gujarat projects and promoter links.' },
      { label: 'Institutional Reports', href: '/reports', description: 'Access generated dossiers and immutable history.' },
    ],
    deliverables: [
      'Consolidated Portfolio Executive Dossier (PDF)',
      'Promoter, Project & Geographic Concentration Matrix',
      'Valuation Confidence vs Statutory Risk Distribution',
      'Source Freshness & Stale-Evidence Alert Summary',
    ],
    qualificationNote:
      'Portfolio indicators support internal governance and monitoring only; they do not substitute for statutory audits, formal financial reporting valuations or legal opinions.',
  },
];

export interface InstitutionalPricingPackage {
  id: string;
  name: string;
  category: 'PILOT' | 'CREDIT_PACK' | 'SUBSCRIPTION' | 'ENTERPRISE';
  priceInr: number | null;
  priceDisplay: string;
  billingNote: string;
  propertyAllowance: string;
  summary: string;
  features: string[];
  renewalPolicy: string;
  ctaLabel: string;
  ctaHref: string;
  featured?: boolean;
}

export const INSTITUTIONAL_PRICING_PACKAGES: readonly InstitutionalPricingPackage[] = [
  {
    id: 'inst-single-dossier',
    name: 'Single-Property Dossier',
    category: 'PILOT',
    priceInr: 7500,
    priceDisplay: '₹7,500',
    billingNote: 'One-time proposed launch price (excl. GST)',
    propertyAllowance: '1 property dossier',
    summary: 'Evaluate PROVENTA on a single residential, commercial, or industrial asset with complete provenance.',
    features: [
      'Five-method framework & 12-factor analytical summary',
      'Jantri statutory benchmark & evidence-gap schedule',
      'Six-dimensional statutory risk matrix',
      'PDF 1.4 institutional dossier with SHA-256 verification',
    ],
    renewalPolicy: 'Non-recurring single dossier; valid for 1 property record with 30-day revision window.',
    ctaLabel: 'Request Single Dossier',
    ctaHref: '/contact?package=single-dossier',
  },
  {
    id: 'inst-pilot-5',
    name: 'Five-Property Institutional Pilot',
    category: 'PILOT',
    priceInr: 25000,
    priceDisplay: '₹25,000',
    billingNote: 'One-time proposed launch price (excl. GST)',
    propertyAllowance: '5 property dossiers + 1 portfolio summary',
    summary: 'Structured evaluation pilot for credit committees, family offices, IBBI valuers and legal teams.',
    features: [
      '5 individual Institutional Property Intelligence Dossiers',
      '1 consolidated Portfolio Executive Summary (PDF)',
      'Promoter, project & geography concentration screening',
      'Dedicated onboarding walkthrough & evidence review session',
    ],
    renewalPolicy: 'Pilot credits valid 90 days from contract activation; zero auto-renewal.',
    ctaLabel: 'Start 5-Property Pilot',
    ctaHref: '/contact?package=five-property-pilot',
    featured: true,
  },
  {
    id: 'inst-pack-10',
    name: 'Ten-Property Credit Pack',
    category: 'CREDIT_PACK',
    priceInr: 45000,
    priceDisplay: '₹45,000',
    billingNote: 'Prepaid pack (excl. GST) · ₹4,500 / property',
    propertyAllowance: '10 property credits',
    summary: 'Flexible prepaid credit bundle for active underwriting desks and advisory practices.',
    features: [
      '10 individual property intelligence dossiers',
      'Multi-property portfolio screening & concentration exports',
      'Evidence-gap & missing-document tracking',
      'Immutable report version history & audit timestamps',
    ],
    renewalPolicy: 'Prepaid credits valid 6 months from activation; unused credits expire at term end.',
    ctaLabel: 'Enquire About 10-Pack',
    ctaHref: '/contact?package=ten-property-pack',
  },
  {
    id: 'inst-pack-25',
    name: 'Twenty-Five-Property Credit Pack',
    category: 'CREDIT_PACK',
    priceInr: 95000,
    priceDisplay: '₹95,000',
    billingNote: 'Prepaid pack (excl. GST) · ₹3,800 / property',
    propertyAllowance: '25 property credits',
    summary: 'High-volume prepaid pack designed for NBFC/HFC credit teams and AIF deal pipelines.',
    features: [
      '25 individual property intelligence dossiers',
      'Consolidated portfolio executive reports (PDF)',
      'Priority governance & provenance support queue',
      'Shared team review & segregated portfolio workspace',
    ],
    renewalPolicy: 'Prepaid credits valid 12 months from activation; no automatic charge.',
    ctaLabel: 'Enquire About 25-Pack',
    ctaHref: '/contact?package=twenty-five-property-pack',
  },
  {
    id: 'inst-sub-pro',
    name: 'Professional Subscription',
    category: 'SUBSCRIPTION',
    priceInr: 15000,
    priceDisplay: '₹15,000',
    billingNote: 'Per month, proposed launch price (excl. GST)',
    propertyAllowance: 'Up to 10 active dossiers / month',
    summary: 'Ongoing intelligence workspace for independent valuers, property advocates and boutique advisors.',
    features: [
      'Continuous Portfolio Screening & Evidence Register access',
      'Up to 10 generated intelligence dossiers per month',
      'Gujarat area-unit normalisation & methodology traces',
      'Standard email advisory support',
    ],
    renewalPolicy: 'Monthly contract billing upon executed agreement; cancellable prior to next cycle.',
    ctaLabel: 'Request Professional Plan',
    ctaHref: '/contact?package=professional-monthly',
  },
  {
    id: 'inst-sub-inst',
    name: 'Institutional Subscription',
    category: 'SUBSCRIPTION',
    priceInr: 40000,
    priceDisplay: '₹40,000',
    billingNote: 'Per month, proposed launch price (excl. GST)',
    propertyAllowance: 'Up to 35 active dossiers / month',
    summary: 'Full multi-seat institutional platform for banks, NBFCs, HFCs, AIFs and institutional investors.',
    features: [
      'Up to 35 dossiers / month + unlimited portfolio roll-ups',
      'Source freshness alerts & stale-evidence monitoring',
      'Six-dimensional statutory risk & promoter exposure views',
      'Structured onboarding & quarterly methodology briefing',
    ],
    renewalPolicy: 'Monthly or annual executed contract; explicit renewal — never billed without contract.',
    ctaLabel: 'Request Institutional Plan',
    ctaHref: '/contact?package=institutional-monthly',
    featured: true,
  },
  {
    id: 'inst-enterprise',
    name: 'Enterprise / API',
    category: 'ENTERPRISE',
    priceInr: null,
    priceDisplay: 'Custom Quotation',
    billingNote: 'Annual licensing & SLA (excl. GST)',
    propertyAllowance: 'Custom volume & programmatic API',
    summary: 'Bespoke data licensing, private deployments, API integration and dedicated Gujarat data-ingestion governance.',
    features: [
      'Custom REST API endpoints & webhook delivery',
      'Authorised institutional dataset onboarding workflows',
      'Dedicated governance controls & SLA documentation',
      'Custom legal & security compliance review support',
    ],
    renewalPolicy: 'Governed by bilateral Master Services Agreement (MSA).',
    ctaLabel: 'Request Enterprise Quotation',
    ctaHref: '/contact?package=enterprise-api',
  },
];

export interface DataCoverageDisclosureRow {
  category: string;
  coverageArea: string;
  status: EvidenceStatusCode;
  countSummary: string;
  sourceName: string;
  reportingPeriod: string;
  lastVerifiedNote: string;
  qualification: string;
}

export const HONEST_DATA_COVERAGE_MATRIX: readonly DataCoverageDisclosureRow[] = [
  {
    category: 'Published Projects Catalogue',
    coverageArea: 'Ahmedabad & Gandhinagar',
    status: 'SOURCE-REPORTED',
    countSummary: 'Live via /api/projects (11 published records at baseline audit)',
    sourceName: 'PROVENTA Project Registry',
    reportingPeriod: 'Rolling (2026–2027)',
    lastVerifiedNote: '2027-01-01 baseline audit',
    qualification: 'Public project records require independent GujRERA confirmation before underwriting commitment.',
  },
  {
    category: 'Market Corridor Benchmarks',
    coverageArea: '13 Ahmedabad & Gandhinagar corridors',
    status: 'INSUFFICIENT_DATA',
    countSummary: '13 tracked corridors · 0 meeting >= 3 verified deed threshold',
    sourceName: 'PROVENTA Market Engine (/api/real-estate/market)',
    reportingPeriod: 'Current live window',
    lastVerifiedNote: 'Real-time API check',
    qualification: 'Engine deliberately abstains rather than showing synthetic or asking-price medians.',
  },
  {
    category: 'Registered Sale Deeds (Index-II)',
    coverageArea: 'Gujarat (Ahmedabad, Gandhinagar, Sanand, Changodar)',
    status: 'PENDING_VERIFICATION',
    countSummary: '16 total baseline rows · Bulk authorised feed pending',
    sourceName: 'IGR Gujarat / GARVI (authorised extracts only)',
    reportingPeriod: 'Awaiting bulk extract',
    lastVerifiedNote: 'Master 5.12 read-only audit',
    qualification: 'PROVENTA does NOT advertise 1,400+ verified deeds. No automated scraping permitted.',
  },
  {
    category: 'Official Jantri Benchmarks',
    coverageArea: 'Ahmedabad priority micro-markets',
    status: 'SOURCE-REPORTED',
    countSummary: '4 statutory benchmark rows loaded (floor only)',
    sourceName: 'Revenue Department, Govt. of Gujarat',
    reportingPeriod: 'Statutory ASR schedule',
    lastVerifiedNote: 'Master 5.12 read-only audit',
    qualification: 'Jantri is a statutory stamp-duty floor reference and MUST NOT be treated as market value.',
  },
  {
    category: 'GujRERA Project Disclosures',
    coverageArea: 'Gujarat (Stage E.1 pipeline ready)',
    status: 'SOURCE_UNAVAILABLE',
    countSummary: '0 live bulk disclosures imported',
    sourceName: 'GujRERA Portal (manual/authorised imports only)',
    reportingPeriod: 'Awaiting official export',
    lastVerifiedNote: 'Master 5.14 readiness check',
    qualification: 'Portal has no public bulk open-data API; ingestion pipeline is deployed and fail-closed.',
  },
  {
    category: 'BU / Occupancy Permissions',
    coverageArea: 'AMC / AUDA / GUDA jurisdictions',
    status: 'NOT_LOCATED',
    countSummary: '0 bulk records ingested',
    sourceName: 'Municipal Corporation records',
    reportingPeriod: 'Manual document intake',
    lastVerifiedNote: '2027-01-01 baseline audit',
    qualification: 'Upload sanctioned plans & BU certificates per case inside Property OS; missing != non-compliant.',
  },
  {
    category: 'Litigation & Title Encumbrances',
    coverageArea: 'Gujarat civil & RERA tribunals',
    status: 'SOURCE_UNAVAILABLE',
    countSummary: 'Manual advocate verification required',
    sourceName: 'Independent 30-yr advocate title search & EC',
    reportingPeriod: 'Case-specific',
    lastVerifiedNote: 'Policy enforced',
    qualification: 'No automated claim of clear title or zero litigation is ever issued.',
  },
  {
    category: 'Rental Observations & Cap Rates',
    coverageArea: 'Residential, Commercial & Industrial belts',
    status: 'INSUFFICIENT_DATA',
    countSummary: 'Case-level user/lease input only',
    sourceName: 'Verified lease agreements / market comps',
    reportingPeriod: 'Case-specific',
    lastVerifiedNote: '2027-01-01 baseline audit',
    qualification: 'Asking rents are never treated as verified contractual lease income.',
  },
];

export const INSTITUTIONAL_LEGAL_DISCLAIMER =
  'IMPORTANT DISCLOSURE: PROVENTA provides automated analytical decision-support intelligence, evidence organisation, and research estimates for institutional real estate evaluation across Gujarat. PROVENTA does NOT issue certified valuation reports from IBBI-registered valuers, Companies Act / Wealth Tax statutory valuations, bank-panel solvency certificates, advocate-issued legal title opinions, certified structural inspections, or government-issued permissions (NA, BU, Occupancy, or Fire NOC). Gujarat Jantri / ASR figures represent statutory stamp-duty minimums and are NOT market value. Transfer charges, stamp-duty concessions (e.g., Gujarat female-purchaser concessions, municipal vs non-municipal slabs, and registration fees), and GST rules change by notification — always verify current applicable statutory rates with a qualified advocate or Chartered Accountant before executing any transaction. Missing evidence or unlocated records NEVER establish clear title, regulatory compliance, or zero risk.';

export const INSTITUTIONAL_STATUTORY_RATES_NOTE =
  'Indicative Gujarat statutory transfer charges shown in analytical calculators use baseline parameters only (subject to current Revenue Department notifications, property category, municipal limits, gender-based stamp-duty exemptions, and execution date). Confirm exact duty payable on the Gujarat IGR / GARVI portal or with legal counsel prior to execution.';
