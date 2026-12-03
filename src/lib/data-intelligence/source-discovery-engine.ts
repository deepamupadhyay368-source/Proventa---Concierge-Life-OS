/**
 * PROVENTA — Stage 4D: Independent Public Source Discovery Engine &
 * 7-Class Access-Policy Validator.
 *
 * Independently catalogues lawfully accessible public real-estate,
 * construction, planning, infrastructure, market, and statistical sources
 * across all 12 research categories without government correspondence or
 * special institutional access requests.
 *
 * Strictly enforces:
 *  - ZERO CAPTCHA or OTP bypass
 *  - ZERO login, paywall, or access-control bypass
 *  - ZERO proxy rotation or unauthorised scraping
 *  - Unclear commercial reuse / automated collection permission -> REVIEW_REQUIRED
 *  - SSRF protection blocking private, loopback, link-local, and metadata IPs
 */

import type { EvidenceDataClass, SourceReliabilityTier } from '@/lib/shared-intelligence/evidence-registry';

export type ResearchCategory =
  | 'GUJARAT_REGISTRATION_PORTALS'
  | 'JANTRI_AND_GUIDANCE'
  | 'LAND_RECORDS_PROPERTY_CARD'
  | 'RERA_DISCLOSURES'
  | 'MUNICIPAL_AND_URBAN_DEVELOPMENT'
  | 'PUBLIC_INFRASTRUCTURE'
  | 'CONSTRUCTION_COST_SCHEDULES'
  | 'PUBLIC_TENDERS_AND_BOQS'
  | 'PROPERTY_LISTINGS_AND_RENTALS'
  | 'DEVELOPER_DISCLOSURES'
  | 'COURT_AND_REGULATORY_PUBLIC'
  | 'RESEARCH_AND_STATISTICAL_DATASETS';

export type SourceAccessClass =
  | 'PUBLICLY_VIEWABLE'
  | 'DOWNLOADABLE_PUBLIC_DOC'
  | 'PUBLIC_API_DOCUMENTED'
  | 'AUTH_REQUIRED'
  | 'CAPTCHA_OR_OTP_PROTECTED'
  | 'PAID_OR_LICENSED_DATASET'
  | 'PERMISSION_UNCLEAR_REVIEW_REQUIRED';

export type AccessPolicyDecision =
  | 'PERMITTED_COLLECTION'
  | 'REVIEW_REQUIRED'
  | 'BLOCKED_ACCESS_CONTROL'
  | 'BLOCKED_SSRF_OR_PROTOCOL';

export interface DiscoveredPublicSource {
  sourceId: string;
  name: string;
  category: ResearchCategory;
  accessClass: SourceAccessClass;
  url: string;
  allowedHostnames: string[];
  geographicScope: string;
  evidenceDataClass: EvidenceDataClass;
  sourceReliability: SourceReliabilityTier;
  robotsPermitted: boolean;
  commercialReuseClear: boolean;
  requiresCaptchaOrOtp: boolean;
  requiresLoginOrPaywall: boolean;
  rateLimitPerMinute: number;
  refreshIntervalHours: number;
  policyNotes: string;
}

export const DISCOVERED_PUBLIC_SOURCES: DiscoveredPublicSource[] = [
  {
    sourceId: 'disc-gj-garvi-igr',
    name: 'Gujarat IGR / gARVI Registration Portal',
    category: 'GUJARAT_REGISTRATION_PORTALS',
    accessClass: 'CAPTCHA_OR_OTP_PROTECTED',
    url: 'https://garvi.gujarat.gov.in/',
    allowedHostnames: ['garvi.gujarat.gov.in'],
    geographicScope: 'Gujarat',
    evidenceDataClass: 'REGISTERED_TRANSACTION',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    robotsPermitted: false,
    commercialReuseClear: false,
    requiresCaptchaOrOtp: true,
    requiresLoginOrPaywall: false,
    rateLimitPerMinute: 4,
    refreshIntervalHours: 24,
    policyNotes: 'CAPTCHA/OTP protected portal. Automated bypass strictly prohibited.',
  },
  {
    sourceId: 'disc-gj-jantri-schedules',
    name: 'Gujarat Revenue Department & gARVI Published Jantri GRs / SRO Directory',
    category: 'JANTRI_AND_GUIDANCE',
    accessClass: 'DOWNLOADABLE_PUBLIC_DOC',
    url: 'https://garvi.gujarat.gov.in/',
    allowedHostnames: ['revenuedepartment.gujarat.gov.in', 'garvi.gujarat.gov.in'],
    geographicScope: 'Gujarat',
    evidenceDataClass: 'JANTRI_CIRCLE_RATE',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    robotsPermitted: true,
    commercialReuseClear: true,
    requiresCaptchaOrOtp: false,
    requiresLoginOrPaywall: false,
    rateLimitPerMinute: 6,
    refreshIntervalHours: 720,
    policyNotes:
      'CAPTCHA-free public Jantri 2023/2024 GRs, SRO XLSX directory, and aggregate registration metrics on garvi.gujarat.gov.in (Index-2 deed search remains CAPTCHA+OTP blocked). Strictly guidance/macro context, never transaction ground truth.',
  },
  {
    sourceId: 'disc-gj-anyror',
    name: 'AnyRoR Gujarat Land Records (7/12, 8A, Property Card)',
    category: 'LAND_RECORDS_PROPERTY_CARD',
    accessClass: 'CAPTCHA_OR_OTP_PROTECTED',
    url: 'https://anyror.gujarat.gov.in/',
    allowedHostnames: ['anyror.gujarat.gov.in'],
    geographicScope: 'Gujarat',
    evidenceDataClass: 'LAND_RECORD_7_12_OR_CARD',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    robotsPermitted: false,
    commercialReuseClear: false,
    requiresCaptchaOrOtp: true,
    requiresLoginOrPaywall: false,
    rateLimitPerMinute: 2,
    refreshIntervalHours: 168,
    policyNotes: 'CAPTCHA gated lookup service. Automated collection prohibited; manual user-supplied certified extracts only.',
  },
  {
    sourceId: 'disc-gj-gujrera',
    name: 'GujRERA Public Project & Order Disclosures',
    category: 'RERA_DISCLOSURES',
    accessClass: 'PUBLICLY_VIEWABLE',
    url: 'https://gujrera.gujarat.gov.in/',
    allowedHostnames: ['gujrera.gujarat.gov.in'],
    geographicScope: 'Gujarat',
    evidenceDataClass: 'OFFICIAL_RERA_DISCLOSURE',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    robotsPermitted: true,
    commercialReuseClear: true,
    requiresCaptchaOrOtp: false,
    requiresLoginOrPaywall: false,
    rateLimitPerMinute: 10,
    refreshIntervalHours: 24,
    policyNotes: 'Public statutory disclosures under RERA Act 2016; public filings never prove live escrow bank balances.',
  },
  {
    sourceId: 'disc-gj-auda-amc',
    name: 'AUDA & AMC Urban Development / TP Scheme Publications',
    category: 'MUNICIPAL_AND_URBAN_DEVELOPMENT',
    accessClass: 'DOWNLOADABLE_PUBLIC_DOC',
    url: 'https://www.auda.org.in/',
    allowedHostnames: ['www.auda.org.in', 'auda.org.in', 'ahmedabadcity.gov.in'],
    geographicScope: 'Ahmedabad & AUDA Region',
    evidenceDataClass: 'OFFICIAL_RERA_DISCLOSURE',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    robotsPermitted: true,
    commercialReuseClear: true,
    requiresCaptchaOrOtp: false,
    requiresLoginOrPaywall: false,
    rateLimitPerMinute: 8,
    refreshIntervalHours: 168,
    policyNotes: 'Public Development Plan, GDCR & TP scheme notifications.',
  },
  {
    sourceId: 'disc-gj-gmrc-infra',
    name: 'GMRC Metro, NHSRCL High-Speed Rail & GIFT City Infrastructure Bulletins',
    category: 'PUBLIC_INFRASTRUCTURE',
    accessClass: 'PUBLICLY_VIEWABLE',
    url: 'https://www.gujaratmetrorail.com/',
    allowedHostnames: [
      'www.gujaratmetrorail.com',
      'gujaratmetrorail.com',
      'www.giftgujarat.in',
      'api.giftgujarat.in',
      'www.nhsrcl.in',
      'nhsrcl.in',
    ],
    geographicScope: 'Ahmedabad & Gandhinagar',
    evidenceDataClass: 'OFFICIAL_RERA_DISCLOSURE',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    robotsPermitted: true,
    commercialReuseClear: true,
    requiresCaptchaOrOtp: false,
    requiresLoginOrPaywall: false,
    rateLimitPerMinute: 8,
    refreshIntervalHours: 168,
    policyNotes: 'Public infrastructure progress disclosures; strictly tag ANNOUNCED vs UNDER_CONSTRUCTION vs OPERATIONAL.',
  },
  {
    sourceId: 'disc-in-cpwd-sor',
    name: 'CPWD Plinth Area Rates & Gujarat R&B Schedule of Rates (SoR)',
    category: 'CONSTRUCTION_COST_SCHEDULES',
    accessClass: 'DOWNLOADABLE_PUBLIC_DOC',
    url: 'https://cpwd.gov.in/',
    allowedHostnames: ['cpwd.gov.in', 'rnb.gujarat.gov.in'],
    geographicScope: 'India / Gujarat',
    evidenceDataClass: 'CONSTRUCTION_LAB_OR_AUDIT',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    robotsPermitted: true,
    commercialReuseClear: true,
    requiresCaptchaOrOtp: false,
    requiresLoginOrPaywall: false,
    rateLimitPerMinute: 6,
    refreshIntervalHours: 720,
    policyNotes: 'Published public construction cost benchmarks; never proves installed structural quality of a private building.',
  },
  {
    sourceId: 'disc-gj-nprocure-tenders',
    name: 'Public Infrastructure Tender & BOQ Notices',
    category: 'PUBLIC_TENDERS_AND_BOQS',
    accessClass: 'AUTH_REQUIRED',
    url: 'https://tender.nprocure.com/',
    allowedHostnames: ['tender.nprocure.com'],
    geographicScope: 'Gujarat',
    evidenceDataClass: 'DEVELOPER_DECLARATION',
    sourceReliability: 'TIER_2_AUDITED_DISCLOSURE',
    robotsPermitted: false,
    commercialReuseClear: false,
    requiresCaptchaOrOtp: false,
    requiresLoginOrPaywall: true,
    rateLimitPerMinute: 4,
    refreshIntervalHours: 168,
    policyNotes: 'BOQ downloads require portal registration/login; automated bypass prohibited.',
  },
  {
    sourceId: 'disc-market-public-listings',
    name: 'Public Real-Estate Asking & Rental Listing Portals',
    category: 'PROPERTY_LISTINGS_AND_RENTALS',
    accessClass: 'PERMISSION_UNCLEAR_REVIEW_REQUIRED',
    url: 'https://public-listings-review-required.invalid/',
    allowedHostnames: [],
    geographicScope: 'Ahmedabad & Gujarat',
    evidenceDataClass: 'ASKING_LISTING',
    sourceReliability: 'TIER_5_MARKET_LISTING_ASKING',
    robotsPermitted: false,
    commercialReuseClear: false,
    requiresCaptchaOrOtp: false,
    requiresLoginOrPaywall: false,
    rateLimitPerMinute: 0,
    refreshIntervalHours: 168,
    policyNotes: 'Commercial reuse & automated collection permissions are unclear/restricted by ToS -> REVIEW_REQUIRED; never auto-scraped or treated as registered transaction.',
  },
  {
    sourceId: 'disc-developer-public-specs',
    name: 'Public Developer Project Specifications & Brochures',
    category: 'DEVELOPER_DISCLOSURES',
    accessClass: 'PERMISSION_UNCLEAR_REVIEW_REQUIRED',
    url: 'https://developer-disclosures-review-required.invalid/',
    allowedHostnames: [],
    geographicScope: 'Ahmedabad & Gujarat',
    evidenceDataClass: 'DEVELOPER_DECLARATION',
    sourceReliability: 'TIER_4_DEVELOPER_DECLARED',
    robotsPermitted: false,
    commercialReuseClear: false,
    requiresCaptchaOrOtp: false,
    requiresLoginOrPaywall: false,
    rateLimitPerMinute: 0,
    refreshIntervalHours: 168,
    policyNotes: 'Copyrighted marketing material; requires explicit reuse review and never proves installed construction quality.',
  },
  {
    sourceId: 'disc-in-ecourts-public',
    name: 'eCourts India / Gujarat High Court Public Case Status',
    category: 'COURT_AND_REGULATORY_PUBLIC',
    accessClass: 'CAPTCHA_OR_OTP_PROTECTED',
    url: 'https://services.ecourts.gov.in/',
    allowedHostnames: ['services.ecourts.gov.in'],
    geographicScope: 'Gujarat / India',
    evidenceDataClass: 'COURT_LITIGATION_RECORD',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    robotsPermitted: false,
    commercialReuseClear: false,
    requiresCaptchaOrOtp: true,
    requiresLoginOrPaywall: false,
    rateLimitPerMinute: 2,
    refreshIntervalHours: 168,
    policyNotes: 'CAPTCHA protected judicial portal; automated bypass prohibited. Absence of record never proves clear title.',
  },
  {
    sourceId: 'disc-in-rbi-nhb-residex',
    name: 'RBI House Price Index (HPI) & NHB RESIDEX Public Statistical Releases',
    category: 'RESEARCH_AND_STATISTICAL_DATASETS',
    accessClass: 'PUBLIC_API_DOCUMENTED',
    url: 'https://www.rbi.org.in/',
    allowedHostnames: ['www.rbi.org.in', 'rbi.org.in', 'residex.nhbonline.org.in'],
    geographicScope: 'India (incl. Ahmedabad)',
    evidenceDataClass: 'OFFICIAL_RERA_DISCLOSURE',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    robotsPermitted: true,
    commercialReuseClear: true,
    requiresCaptchaOrOtp: false,
    requiresLoginOrPaywall: false,
    rateLimitPerMinute: 10,
    refreshIntervalHours: 720,
    policyNotes: 'Official macro house-price index statistical datasets for Ahmedabad & Pan-India trend validation.',
  },
];

const PRIVATE_OR_METADATA_HOSTS: RegExp[] = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /\.invalid$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^\[?::1\]?$/,
  /^\[?fe80:/i,
  /^\[?fc00:/i,
  /^\[?fd/i,
];

export interface AccessPolicyEvaluation {
  sourceId: string;
  decision: AccessPolicyDecision;
  automatedCollectionPermitted: boolean;
  reason: string;
}

export function evaluateSourceAccessPolicy(
  source: DiscoveredPublicSource,
  targetUrl?: string
): AccessPolicyEvaluation {
  const urlToCheck = targetUrl || source.url;
  let parsed: URL;
  try {
    parsed = new URL(urlToCheck);
  } catch {
    return {
      sourceId: source.sourceId,
      decision: 'BLOCKED_SSRF_OR_PROTOCOL',
      automatedCollectionPermitted: false,
      reason: 'Invalid URL syntax.',
    };
  }

  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    return {
      sourceId: source.sourceId,
      decision: 'BLOCKED_SSRF_OR_PROTOCOL',
      automatedCollectionPermitted: false,
      reason: 'Only clean HTTPS URLs without embedded credentials are permitted.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (PRIVATE_OR_METADATA_HOSTS.some((rx) => rx.test(host))) {
    // Allow .invalid placeholders to fall through to REVIEW_REQUIRED rather than misleading SSRF error if source is PERMISSION_UNCLEAR
    if (!host.endsWith('.invalid') || source.accessClass !== 'PERMISSION_UNCLEAR_REVIEW_REQUIRED') {
      return {
        sourceId: source.sourceId,
        decision: 'BLOCKED_SSRF_OR_PROTOCOL',
        automatedCollectionPermitted: false,
        reason: `SSRF guard blocked private, loopback, or metadata host: ${host}`,
      };
    }
  }

  if (
    source.requiresCaptchaOrOtp ||
    source.accessClass === 'CAPTCHA_OR_OTP_PROTECTED'
  ) {
    return {
      sourceId: source.sourceId,
      decision: 'BLOCKED_ACCESS_CONTROL',
      automatedCollectionPermitted: false,
      reason: 'CAPTCHA/OTP-protected source: automated collection and bypass are strictly prohibited.',
    };
  }

  if (
    source.requiresLoginOrPaywall ||
    source.accessClass === 'AUTH_REQUIRED' ||
    source.accessClass === 'PAID_OR_LICENSED_DATASET'
  ) {
    return {
      sourceId: source.sourceId,
      decision: 'BLOCKED_ACCESS_CONTROL',
      automatedCollectionPermitted: false,
      reason: `Source (${source.accessClass}) requires authentication or paid licence; automated bypass prohibited.`,
    };
  }

  if (
    source.accessClass === 'PERMISSION_UNCLEAR_REVIEW_REQUIRED' ||
    !source.robotsPermitted ||
    !source.commercialReuseClear
  ) {
    return {
      sourceId: source.sourceId,
      decision: 'REVIEW_REQUIRED',
      automatedCollectionPermitted: false,
      reason: 'Commercial reuse or automated collection permission is unclear; marked REVIEW_REQUIRED and excluded from automatic ingestion.',
    };
  }

  if (!source.allowedHostnames.some((h) => h.toLowerCase() === host)) {
    return {
      sourceId: source.sourceId,
      decision: 'BLOCKED_SSRF_OR_PROTOCOL',
      automatedCollectionPermitted: false,
      reason: `Target host "${host}" is not in approved allowlist for source ${source.sourceId}.`,
    };
  }

  return {
    sourceId: source.sourceId,
    decision: 'PERMITTED_COLLECTION',
    automatedCollectionPermitted: true,
    reason: `Permitted lawful public source (${source.accessClass}) at ${source.rateLimitPerMinute} req/min.`,
  };
}

export function discoverSourcesByCategory(category?: ResearchCategory): {
  totalDiscovered: number;
  permittedForCollection: DiscoveredPublicSource[];
  reviewRequired: DiscoveredPublicSource[];
  blockedByAccessControl: DiscoveredPublicSource[];
  sources: Array<DiscoveredPublicSource & { policy: AccessPolicyEvaluation }>;
} {
  const filtered = category
    ? DISCOVERED_PUBLIC_SOURCES.filter((s) => s.category === category)
    : DISCOVERED_PUBLIC_SOURCES;

  const evaluated = filtered.map((s) => ({
    ...s,
    policy: evaluateSourceAccessPolicy(s),
  }));

  return {
    totalDiscovered: evaluated.length,
    permittedForCollection: evaluated.filter((s) => s.policy.decision === 'PERMITTED_COLLECTION'),
    reviewRequired: evaluated.filter((s) => s.policy.decision === 'REVIEW_REQUIRED'),
    blockedByAccessControl: evaluated.filter(
      (s) =>
        s.policy.decision === 'BLOCKED_ACCESS_CONTROL' ||
        s.policy.decision === 'BLOCKED_SSRF_OR_PROTOCOL'
    ),
    sources: evaluated,
  };
}
