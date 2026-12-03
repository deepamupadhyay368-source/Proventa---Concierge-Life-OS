/**
 * PROVENTA — Stage 4 Workstream A: Lawful Gujarat Real-Estate Data Acquisition
 * Framework, Approved Source Inventory & SSRF-Safe Access Controls.
 *
 * Strictly enforces:
 *  - Official & legally accessible sources only (Gujarat-first, Pan-India extensible).
 *  - ZERO CAPTCHA bypass, ZERO paywall/auth bypass, ZERO prohibited scraping.
 *  - Strict separation of registered transactions, Jantri guidance rates,
 *    asking listings, regulatory filings, and infrastructure status.
 *  - Honest operational status: never claims licensed transaction data is
 *    provisioned when only the connector interface is implemented.
 */

import type { EvidenceDataClass, SourceReliabilityTier } from '@/lib/shared-intelligence/evidence-registry';

export type DataSourceDomain =
  | 'PROPERTY_TRANSACTIONS'
  | 'GUIDANCE_AND_LAND_RECORDS'
  | 'REGULATORY_AND_PROJECTS'
  | 'INFRASTRUCTURE';

export type InfrastructureProjectStage =
  | 'ANNOUNCED'
  | 'APPROVED'
  | 'UNDER_CONSTRUCTION'
  | 'OPERATIONAL';

export type ConnectorOperationalStatus =
  | 'OPERATIONAL_PUBLIC_FEED'
  | 'CONNECTOR_INTERFACE_READY_AWAITING_LICENCE'
  | 'MANUAL_VERIFICATION_ONLY_CAPTCHA_GATED'
  | 'RESTRICTED_PARTNER_AGREEMENT_REQUIRED';

export interface ApprovedDataSourceDescriptor {
  sourceId: string;
  officialName: string;
  domain: DataSourceDomain;
  stateCode: 'GJ' | 'IN';
  sourceUrl: string;
  allowedHostnames: string[];
  availableFields: string[];
  updateFrequency: string;
  accessMethod: 'OFFICIAL_API' | 'LICENSED_BULK_FEED' | 'PUBLIC_DOCUMENT_DOWNLOAD' | 'PORTAL_MANUAL_ONLY';
  licenceOrPermissionRequirement: string;
  operationalStatus: ConnectorOperationalStatus;
  evidenceDataClass: EvidenceDataClass;
  sourceReliability: SourceReliabilityTier;
  rateLimitPerMinute: number;
  hasCaptchaOrAuthGate: boolean;
  dataQualityLimitations: string[];
  lastSuccessfulRetrievalIso: string | null;
}

export const GUJARAT_APPROVED_SOURCES: ApprovedDataSourceDescriptor[] = [
  // 1. Property Transactions & Registration
  {
    sourceId: 'gj-igr-garvi',
    officialName: 'Gujarat Inspector General of Registration (IGR / gARVI)',
    domain: 'PROPERTY_TRANSACTIONS',
    stateCode: 'GJ',
    sourceUrl: 'https://garvi.gujarat.gov.in',
    allowedHostnames: ['garvi.gujarat.gov.in'],
    availableFields: ['documentNumber', 'registrationDate', 'subRegistrarOffice', 'propertyType', 'area', 'considerationValue', 'locality'],
    updateFrequency: 'Daily (upon authorised feed provisioning)',
    accessMethod: 'LICENSED_BULK_FEED',
    licenceOrPermissionRequirement: 'Formal government data-access authorisation or licensed aggregator agreement required.',
    operationalStatus: 'CONNECTOR_INTERFACE_READY_AWAITING_LICENCE',
    evidenceDataClass: 'REGISTERED_TRANSACTION',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    rateLimitPerMinute: 10,
    hasCaptchaOrAuthGate: true,
    dataQualityLimitations: [
      'Public portal Index-II search is CAPTCHA/OTP gated; automated bypass is strictly prohibited.',
      'Declared deed consideration may differ from gross all-in developer pricing (clubhouse/PLC/GST excluded).',
    ],
    lastSuccessfulRetrievalIso: null,
  },
  // 2. Guidance & Land Records
  {
    sourceId: 'gj-jantri-asr',
    officialName: 'Gujarat Revenue Department — Jantri (Annual Statement of Rates)',
    domain: 'GUIDANCE_AND_LAND_RECORDS',
    stateCode: 'GJ',
    sourceUrl: 'https://garvi.gujarat.gov.in',
    allowedHostnames: ['garvi.gujarat.gov.in', 'revenuedepartment.gujarat.gov.in'],
    availableFields: ['district', 'taluka', 'villageOrWard', 'surveyOrTpNumber', 'landUseClass', 'jantriRatePerSqM', 'effectiveYear'],
    updateFrequency: 'Periodic government gazette revision',
    accessMethod: 'PUBLIC_DOCUMENT_DOWNLOAD',
    licenceOrPermissionRequirement: 'Public statutory notification; strictly classified as statutory floor, NEVER market transaction price.',
    operationalStatus: 'MANUAL_VERIFICATION_ONLY_CAPTCHA_GATED',
    evidenceDataClass: 'JANTRI_CIRCLE_RATE',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    rateLimitPerMinute: 6,
    hasCaptchaOrAuthGate: true,
    dataQualityLimitations: [
      'Jantri represents statutory minimum stamp-duty guidance value, NOT actual market transaction value.',
    ],
    lastSuccessfulRetrievalIso: null,
  },
  {
    sourceId: 'gj-anyror-land-records',
    officialName: 'AnyRoR Gujarat (VF 7/12, VF 8A, Property Card)',
    domain: 'GUIDANCE_AND_LAND_RECORDS',
    stateCode: 'GJ',
    sourceUrl: 'https://anyror.gujarat.gov.in',
    allowedHostnames: ['anyror.gujarat.gov.in'],
    availableFields: ['surveyNumber', 'tenureType', 'recordedArea', 'mutationEntryNumber', 'encumbranceRemarks'],
    updateFrequency: 'Continuous revenue updates',
    accessMethod: 'PORTAL_MANUAL_ONLY',
    licenceOrPermissionRequirement: 'Public lookup portal gated by CAPTCHA; user-supplied certified extracts or authorised API required.',
    operationalStatus: 'MANUAL_VERIFICATION_ONLY_CAPTCHA_GATED',
    evidenceDataClass: 'LAND_RECORD_7_12_OR_CARD',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    rateLimitPerMinute: 4,
    hasCaptchaOrAuthGate: true,
    dataQualityLimitations: [
      'Online 7/12 extracts carry statutory disclaimer for informational use; certified Sub-Registrar / Talati copies required for title opinions.',
    ],
    lastSuccessfulRetrievalIso: null,
  },
  // 3. Regulatory & Project Information
  {
    sourceId: 'gj-gujrera-projects',
    officialName: 'Gujarat Real Estate Regulatory Authority (GujRERA)',
    domain: 'REGULATORY_AND_PROJECTS',
    stateCode: 'GJ',
    sourceUrl: 'https://gujrera.gujarat.gov.in',
    allowedHostnames: ['gujrera.gujarat.gov.in'],
    availableFields: ['reraRegistrationNo', 'projectName', 'promoterName', 'validUntilDate', 'extensionDates', 'carpetAreaUnits', 'form1Form2Form3Metadata', 'complaintsAndOrders'],
    updateFrequency: 'Quarterly promoter filings + continuous orders',
    accessMethod: 'PUBLIC_DOCUMENT_DOWNLOAD',
    licenceOrPermissionRequirement: 'Public statutory disclosures under RERA Act 2016; respect portal rate limits and robots policy.',
    operationalStatus: 'CONNECTOR_INTERFACE_READY_AWAITING_LICENCE',
    evidenceDataClass: 'OFFICIAL_RERA_DISCLOSURE',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    rateLimitPerMinute: 12,
    hasCaptchaOrAuthGate: false,
    dataQualityLimitations: [
      'Public RERA disclosures cannot independently verify live RERA escrow bank balances or prove diversion of funds.',
    ],
    lastSuccessfulRetrievalIso: null,
  },
  {
    sourceId: 'gj-auda-amc-gidc-planning',
    officialName: 'AUDA / AMC / GIDC Urban & Industrial Planning Disclosures',
    domain: 'REGULATORY_AND_PROJECTS',
    stateCode: 'GJ',
    sourceUrl: 'https://www.auda.org.in',
    allowedHostnames: ['www.auda.org.in', 'auda.org.in', 'ahmedabadcity.gov.in', 'gidc.gujarat.gov.in'],
    availableFields: ['tpSchemeNumber', 'finalPlotNumber', 'zoningClass', 'gdcrFsiCap', 'buPermissionStatus', 'industrialEstateAllotment'],
    updateFrequency: 'Monthly / Gazette updates',
    accessMethod: 'PUBLIC_DOCUMENT_DOWNLOAD',
    licenceOrPermissionRequirement: 'Public municipal & planning authority notifications.',
    operationalStatus: 'CONNECTOR_INTERFACE_READY_AWAITING_LICENCE',
    evidenceDataClass: 'OFFICIAL_RERA_DISCLOSURE',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    rateLimitPerMinute: 10,
    hasCaptchaOrAuthGate: false,
    dataQualityLimitations: [
      'Final Plot (FP) boundaries and Zoning Certificates require certified municipal copies for parcel-level underwriting.',
    ],
    lastSuccessfulRetrievalIso: null,
  },
  // 4. Infrastructure
  {
    sourceId: 'gj-infra-gmrc-nhai-gift',
    officialName: 'GMRC Ahmedabad Metro / NHAI / GIDC / GIFT City Infrastructure Disclosures',
    domain: 'INFRASTRUCTURE',
    stateCode: 'GJ',
    sourceUrl: 'https://www.gujaratmetrorail.com',
    allowedHostnames: ['www.gujaratmetrorail.com', 'gujaratmetrorail.com', 'nhai.gov.in', 'www.giftgujarat.in', 'giftgujarat.in', 'gidc.gujarat.gov.in'],
    availableFields: ['corridorName', 'projectStage', 'stationOrNodeCoordinates', 'sanctionedDate', 'targetCompletionDate', 'operationalSinceDate'],
    updateFrequency: 'Monthly official progress bulletins',
    accessMethod: 'PUBLIC_DOCUMENT_DOWNLOAD',
    licenceOrPermissionRequirement: 'Public official press releases & statutory infrastructure progress reports.',
    operationalStatus: 'CONNECTOR_INTERFACE_READY_AWAITING_LICENCE',
    evidenceDataClass: 'OFFICIAL_RERA_DISCLOSURE',
    sourceReliability: 'TIER_1_OFFICIAL_REGISTRY',
    rateLimitPerMinute: 10,
    hasCaptchaOrAuthGate: false,
    dataQualityLimitations: [
      'Must strictly distinguish ANNOUNCED vs APPROVED vs UNDER_CONSTRUCTION vs OPERATIONAL infrastructure.',
    ],
    lastSuccessfulRetrievalIso: null,
  },
];

export interface SsrfValidationResult {
  allowed: boolean;
  normalizedUrl: string | null;
  matchedSourceId: string | null;
  blockReason: string | null;
}

const PRIVATE_OR_LOOPBACK_HOST_PATTERNS: RegExp[] = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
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

/**
 * SSRF & Approved-Source Access Guard.
 * Blocks non-HTTPS protocols, private/loopback/metadata IPs, embedded credentials,
 * and any host not explicitly listed in GUJARAT_APPROVED_SOURCES.
 */
export function validatePermittedSourceUrl(
  rawUrl: string,
  expectedSourceId?: string
): SsrfValidationResult {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { allowed: false, normalizedUrl: null, matchedSourceId: null, blockReason: 'INVALID_URL_SYNTAX' };
  }

  if (parsed.protocol !== 'https:') {
    return { allowed: false, normalizedUrl: null, matchedSourceId: null, blockReason: 'HTTPS_REQUIRED_BLOCKED' };
  }

  if (parsed.username || parsed.password) {
    return { allowed: false, normalizedUrl: null, matchedSourceId: null, blockReason: 'EMBEDDED_CREDENTIALS_BLOCKED' };
  }

  const host = parsed.hostname.toLowerCase();
  if (PRIVATE_OR_LOOPBACK_HOST_PATTERNS.some((rx) => rx.test(host))) {
    return { allowed: false, normalizedUrl: null, matchedSourceId: null, blockReason: 'SSRF_PRIVATE_OR_METADATA_HOST_BLOCKED' };
  }

  const matched = GUJARAT_APPROVED_SOURCES.find((src) => {
    if (expectedSourceId && src.sourceId !== expectedSourceId) return false;
    return src.allowedHostnames.some((allowed) => host === allowed.toLowerCase());
  });

  if (!matched) {
    return {
      allowed: false,
      normalizedUrl: null,
      matchedSourceId: null,
      blockReason: `UNAPPROVED_SOURCE_HOST_BLOCKED: ${host}`,
    };
  }

  if (matched.hasCaptchaOrAuthGate) {
    return {
      allowed: false,
      normalizedUrl: parsed.toString(),
      matchedSourceId: matched.sourceId,
      blockReason: 'CAPTCHA_OR_AUTH_GATED_SOURCE_AUTOMATED_COLLECTION_PROHIBITED',
    };
  }

  return {
    allowed: true,
    normalizedUrl: parsed.toString(),
    matchedSourceId: matched.sourceId,
    blockReason: null,
  };
}

export interface InfrastructureRecordInput {
  corridorName: string;
  authority: 'GMRC' | 'NHAI' | 'GIDC' | 'GIFTCL';
  stage: InfrastructureProjectStage;
  sourceUrl: string;
  publicationDateIso: string;
  retrievedAtIso: string;
}

export function classifyInfrastructureImpact(record: InfrastructureRecordInput): {
  stage: InfrastructureProjectStage;
  maySupportConfirmedConnectivityClaim: boolean;
  disclosureLabel: string;
} {
  const confirmed = record.stage === 'OPERATIONAL';
  return {
    stage: record.stage,
    maySupportConfirmedConnectivityClaim: confirmed,
    disclosureLabel: confirmed
      ? `OPERATIONAL (${record.authority} — ${record.corridorName})`
      : `${record.stage} (Non-operational; must NOT be presented as completed connectivity)`,
  };
}

export interface DataAcquisitionConnector {
  readonly sourceId: string;
  readonly operationalStatus: ConnectorOperationalStatus;
  fetchPermittedSnapshot(params: {
    targetUrl: string;
    requestedByUserId: string;
  }): Promise<{
    status: 'RETRIEVED' | 'BLOCKED_MISSING_LICENCE' | 'BLOCKED_ACCESS_POLICY';
    reason: string;
    payloadSha256?: string;
    retrievedAtIso: string;
  }>;
}

/**
 * Honest Gujarat IGR / Garvi Transaction Connector Interface.
 * Fails closed with BLOCKED_MISSING_LICENCE until an authorised government/licensed
 * data feed credential is provisioned; NEVER fabricates transaction records.
 */
export const gujaratIgrTransactionConnector: DataAcquisitionConnector = {
  sourceId: 'gj-igr-garvi',
  operationalStatus: 'CONNECTOR_INTERFACE_READY_AWAITING_LICENCE',
  async fetchPermittedSnapshot() {
    return {
      status: 'BLOCKED_MISSING_LICENCE',
      reason:
        'Licensed Gujarat IGR / Garvi transaction feed credentials are not provisioned. Automated scraping of CAPTCHA-gated portals and synthetic transaction fabrication are strictly prohibited.',
      retrievedAtIso: new Date().toISOString(),
    };
  },
};
