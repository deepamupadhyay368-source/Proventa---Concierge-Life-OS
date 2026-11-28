/**
 * PROVENTA — Gujarat & Pan-India Valuation Data-Source Registry (Part E)
 *
 * Strictly classifies legal access status, automation feasibility, and evidence tier.
 * Never bypasses CAPTCHAs, authentication, or paywalls.
 * Never represents Jantri guidance values as market value or listings as registered deeds.
 */

import type { EvidenceClassification } from './types';

export interface ValuationDataSourceEntry {
  id: string;
  sourceName: string;
  authority: string;
  sourceUrl: string;
  dataCategory: string;
  accessMechanism: 'PUBLIC_PORTAL' | 'CAPTCHA_GATED_MANUAL' | 'INTERNAL_DB' | 'USER_UPLOAD' | 'LICENSED_API_ADAPTER';
  legalAccessStatus: 'PUBLIC_OPEN' | 'RESTRICTED_MANUAL_ONLY' | 'USER_CONSENTED_UPLOAD' | 'PENDING_LICENSE';
  availability: 'AVAILABLE' | 'MANUAL_VERIFICATION_REQUIRED' | 'UNAVAILABLE_PENDING_LICENSE';
  updateFrequency: string;
  lastVerifiedDate: string;
  dataReliability: 'HIGH' | 'MEDIUM' | 'SUPPLEMENTARY';
  geographicCoverage: string;
  evidenceClassification: EvidenceClassification;
  usageRestrictionNote: string;
}

export const VALUATION_DATA_SOURCE_REGISTRY: ValuationDataSourceEntry[] = [
  {
    id: 'igr-garvi-gujarat',
    sourceName: 'IGR Gujarat — Garvi 2.0 Registration System',
    authority: 'Inspector General of Registration, Government of Gujarat',
    sourceUrl: 'https://garvi.gujarat.gov.in',
    dataCategory: 'Registered Sale Deeds & Index-II Consideration',
    accessMechanism: 'CAPTCHA_GATED_MANUAL',
    legalAccessStatus: 'RESTRICTED_MANUAL_ONLY',
    availability: 'MANUAL_VERIFICATION_REQUIRED',
    updateFrequency: 'Continuous (per registration)',
    lastVerifiedDate: '2026-11-28',
    dataReliability: 'HIGH',
    geographicCoverage: 'Gujarat (All Districts)',
    evidenceClassification: 'OFFICIAL_VERIFIED_RECORD',
    usageRestrictionNote: 'CAPTCHA/fee-gated; no automated scraping. Supported via user-uploaded Index-II/Sale Deeds & professional verification.',
  },
  {
    id: 'gujarat-jantri-asr',
    sourceName: 'Gujarat Jantri / Annual Statement of Rates (ASR)',
    authority: 'Revenue Department, Government of Gujarat',
    sourceUrl: 'https://garvi.gujarat.gov.in',
    dataCategory: 'Statutory Stamp-Duty Guidance Values',
    accessMechanism: 'PUBLIC_PORTAL',
    legalAccessStatus: 'PUBLIC_OPEN',
    availability: 'AVAILABLE',
    updateFrequency: 'Periodic statutory revisions',
    lastVerifiedDate: '2026-11-28',
    dataReliability: 'HIGH',
    geographicCoverage: 'Gujarat (Survey / TP / FP Level)',
    evidenceClassification: 'OFFICIAL_GUIDANCE_DATA',
    usageRestrictionNote: 'Statutory floor guidance value ONLY — must NEVER be represented as current market value.',
  },
  {
    id: 'anyror-edhara-gujarat',
    sourceName: 'AnyRoR Gujarat (VF 7/12, 8A, VF 6) & e-Dhara',
    authority: 'Revenue Department, Government of Gujarat',
    sourceUrl: 'https://anyror.gujarat.gov.in',
    dataCategory: 'Land Area, Tenure, Survey/Block & Agricultural/NA Status',
    accessMechanism: 'CAPTCHA_GATED_MANUAL',
    legalAccessStatus: 'RESTRICTED_MANUAL_ONLY',
    availability: 'MANUAL_VERIFICATION_REQUIRED',
    updateFrequency: 'Daily mutation updates',
    lastVerifiedDate: '2026-11-28',
    dataReliability: 'HIGH',
    geographicCoverage: 'Gujarat (Rural & Urban Survey Records)',
    evidenceClassification: 'USER_PROVIDED_DOCUMENT',
    usageRestrictionNote: 'CAPTCHA-gated; supported via authenticated user upload of 7/12 extracts without bypassing controls.',
  },
  {
    id: 'gujrera-disclosures',
    sourceName: 'Gujarat RERA (GujRERA) Public Project Disclosures',
    authority: 'Gujarat Real Estate Regulatory Authority',
    sourceUrl: 'https://gujrera.gujarat.gov.in',
    dataCategory: 'Project Carpet Area, Configuration, RERA Status, QPR & Form-1/2/3/5',
    accessMechanism: 'PUBLIC_PORTAL',
    legalAccessStatus: 'PUBLIC_OPEN',
    availability: 'AVAILABLE',
    updateFrequency: 'Quarterly (QPR)',
    lastVerifiedDate: '2026-11-28',
    dataReliability: 'HIGH',
    geographicCoverage: 'Gujarat (All RERA-Registered Projects)',
    evidenceClassification: 'OFFICIAL_VERIFIED_RECORD',
    usageRestrictionNote: 'Public statutory disclosures; verify latest QPR date before relying on completion status.',
  },
  {
    id: 'municipal-city-survey-enagar',
    sourceName: 'City Survey Property Card & Municipal BU Records (e-Nagar / AMC / SMC / VMC)',
    authority: 'Urban Development & Urban Housing Dept, Gujarat',
    sourceUrl: 'https://enagar.gujarat.gov.in',
    dataCategory: 'Urban Plot Area, Property Card, Building Use (BU) Permission',
    accessMechanism: 'CAPTCHA_GATED_MANUAL',
    legalAccessStatus: 'RESTRICTED_MANUAL_ONLY',
    availability: 'MANUAL_VERIFICATION_REQUIRED',
    updateFrequency: 'Event-driven',
    lastVerifiedDate: '2026-11-28',
    dataReliability: 'HIGH',
    geographicCoverage: 'Gujarat Municipal Corporations & Municipalities',
    evidenceClassification: 'USER_PROVIDED_DOCUMENT',
    usageRestrictionNote: 'OTP/portal-gated for certified extracts; ingest via user-uploaded Property Card / BU permission.',
  },
  {
    id: 'gujarat-gdcr-tp-zoning',
    sourceName: 'Gujarat Comprehensive GDCR & AUDA / SUDA / VUDA / RUDA Development Plans',
    authority: 'Urban Development Authorities, Gujarat',
    sourceUrl: 'https://www.auda.org.in',
    dataCategory: 'Zoning, Permissible Land Use, Base & Chargeable FSI/FAR',
    accessMechanism: 'PUBLIC_PORTAL',
    legalAccessStatus: 'PUBLIC_OPEN',
    availability: 'AVAILABLE',
    updateFrequency: 'Per Statutory DP / GDCR Notification',
    lastVerifiedDate: '2026-11-28',
    dataReliability: 'HIGH',
    geographicCoverage: 'Ahmedabad, Surat, Vadodara, Rajkot, Gandhinagar',
    evidenceClassification: 'OFFICIAL_GUIDANCE_DATA',
    usageRestrictionNote: 'Land Residual engine requires verified zoning/FSI confirmation; never assumes unverified FSI.',
  },
  {
    id: 'cpwd-gujarat-rnb-sor',
    sourceName: 'CPWD Plinth Area Rates & Gujarat R&B Schedule of Rates (SOR)',
    authority: 'CPWD / Roads & Buildings Dept, Government of Gujarat',
    sourceUrl: 'https://cpwd.gov.in',
    dataCategory: 'Asset-Specific Replacement Construction Cost Benchmarks',
    accessMechanism: 'PUBLIC_PORTAL',
    legalAccessStatus: 'PUBLIC_OPEN',
    availability: 'AVAILABLE',
    updateFrequency: 'Annual / Semi-Annual Cost Index',
    lastVerifiedDate: '2026-11-28',
    dataReliability: 'HIGH',
    geographicCoverage: 'Gujarat & Pan-India',
    evidenceClassification: 'OFFICIAL_GUIDANCE_DATA',
    usageRestrictionNote: 'Configured by geography, asset category, grade, and index date; not a generic unverified internet rate.',
  },
  {
    id: 'govt-infra-notifications',
    sourceName: 'Government Infrastructure Notifications (GMRC Metro, NHAI, GIDC, GIFT City)',
    authority: 'Central & Gujarat State Infrastructure Authorities',
    sourceUrl: 'https://www.gujaratmetrorail.com',
    dataCategory: 'Operational, Approved, Under-Construction & Proposed Infrastructure',
    accessMechanism: 'PUBLIC_PORTAL',
    legalAccessStatus: 'PUBLIC_OPEN',
    availability: 'AVAILABLE',
    updateFrequency: 'Monthly / Per Tender & Commissioning Notice',
    lastVerifiedDate: '2026-11-28',
    dataReliability: 'HIGH',
    geographicCoverage: 'Gujarat Major Corridors & Pan-India',
    evidenceClassification: 'OFFICIAL_VERIFIED_RECORD',
    usageRestrictionNote: 'Strictly separates Operational vs Approved vs Under-Construction vs Proposed; never values proposed infra as existing.',
  },
  {
    id: 'proventa-internal-registry',
    sourceName: 'PROVENTA Verified Transaction, Rental & Corridor Market Registry',
    authority: 'PROVENTA Real Estate Intelligence',
    sourceUrl: 'https://www.proventa.in/market-intelligence',
    dataCategory: 'Curated Transactions, Rental Observations & Micro-Market Benchmarks',
    accessMechanism: 'INTERNAL_DB',
    legalAccessStatus: 'PUBLIC_OPEN',
    availability: 'AVAILABLE',
    updateFrequency: 'Continuous',
    lastVerifiedDate: '2026-11-28',
    dataReliability: 'HIGH',
    geographicCoverage: 'Ahmedabad, Gandhinagar, GIFT City, Surat, Vadodara',
    evidenceClassification: 'VERIFIED_TRANSACTION',
    usageRestrictionNote: 'Preserves observation date and verification tier per record.',
  },
  {
    id: 'public-market-listings',
    sourceName: 'Lawfully Accessible Property Asking Listings',
    authority: 'Public Real Estate Marketplaces',
    sourceUrl: 'https://www.proventa.in/listings',
    dataCategory: 'Asking Prices & Advertised Rents (Supplementary Market Indicators)',
    accessMechanism: 'INTERNAL_DB',
    legalAccessStatus: 'PUBLIC_OPEN',
    availability: 'AVAILABLE',
    updateFrequency: 'Weekly',
    lastVerifiedDate: '2026-11-28',
    dataReliability: 'SUPPLEMENTARY',
    geographicCoverage: 'Gujarat & Pan-India',
    evidenceClassification: 'PUBLIC_MARKET_LISTING',
    usageRestrictionNote: 'Supplementary indicator ONLY — never equated to completed registered sale consideration or contractual rent.',
  },
  {
    id: 'user-uploaded-evidence',
    sourceName: 'Customer-Uploaded Statutory & Financial Evidence',
    authority: 'Authenticated Property Owner / Professional Reviewer',
    sourceUrl: 'https://www.proventa.in/price',
    dataCategory: 'Sale Deeds, Lease Agreements, BOQs, Zoning Certificates, Prior Valuations',
    accessMechanism: 'USER_UPLOAD',
    legalAccessStatus: 'USER_CONSENTED_UPLOAD',
    availability: 'AVAILABLE',
    updateFrequency: 'On Demand',
    lastVerifiedDate: '2026-11-28',
    dataReliability: 'MEDIUM',
    geographicCoverage: 'Pan-India',
    evidenceClassification: 'USER_PROVIDED_DOCUMENT',
    usageRestrictionNote: 'Strictly tenant-isolated; magic-byte & SHA-256 verified; never shared across customers or sent to public AI prompts.',
  },
  {
    id: 'licensed-commercial-feeds',
    sourceName: 'Licensed Institutional Transaction & Commercial Lease Data Feeds',
    authority: 'Approved Third-Party Licensed Providers',
    sourceUrl: 'https://www.proventa.in/methodology',
    dataCategory: 'Institutional Commercial/Warehouse Transactions & Cap-Rate Benchmarks',
    accessMechanism: 'LICENSED_API_ADAPTER',
    legalAccessStatus: 'PENDING_LICENSE',
    availability: 'UNAVAILABLE_PENDING_LICENSE',
    updateFrequency: 'Quarterly (once licensed)',
    lastVerifiedDate: '2026-11-28',
    dataReliability: 'HIGH',
    geographicCoverage: 'Pan-India',
    evidenceClassification: 'LICENSED_THIRD_PARTY_DATA',
    usageRestrictionNote: 'Adapter ready; currently marked unavailable until commercial data license is executed.',
  },
];

const ALLOWED_SOURCE_HOSTS = new Set([
  'garvi.gujarat.gov.in',
  'anyror.gujarat.gov.in',
  'gujrera.gujarat.gov.in',
  'enagar.gujarat.gov.in',
  'www.auda.org.in',
  'cpwd.gov.in',
  'www.gujaratmetrorail.com',
  'www.proventa.in',
]);

export function isAllowedValuationSourceUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_SOURCE_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}
