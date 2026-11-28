export type SourceAccessClassification =
  | 'OFFICIAL_API'
  | 'PERMITTED_PUBLIC_RETRIEVAL'
  | 'USER_UPLOADED_EVIDENCE'
  | 'MANUAL_PROFESSIONAL_VERIFICATION'
  | 'CURRENTLY_UNAVAILABLE';

export interface OfficialRiskSource {
  code: string;
  sourceName: string;
  authority: string;
  sourceUrl: string;
  officialDomain: string;
  dataCategory: string;
  accessMethod: string;
  accessClassification: SourceAccessClassification;
  legalAccessStatus: string;
  updateFrequency: string;
  availabilityStatus: 'AVAILABLE' | 'PARTIAL_MANUAL_REQUIRED' | 'CAPTCHA_GATED_MANUAL_ONLY';
  dataCoverage: string;
  reliabilityRating: 'HIGH' | 'MODERATE_HIGH';
  requiresUserUploadOrManual: boolean;
  lastVerifiedDate: string;
}

export const GUJARAT_OFFICIAL_SOURCE_REGISTRY: OfficialRiskSource[] = [
  {
    code: 'GUJRERA_PORTAL',
    sourceName: 'Gujarat RERA Portal',
    authority: 'Gujarat Real Estate Regulatory Authority (GujRERA)',
    sourceUrl: 'https://gujrera.gujarat.gov.in',
    officialDomain: 'gujrera.gujarat.gov.in',
    dataCategory: 'RERA Registration, QPRs, Form 1/2/3/5 Certificates, Extensions, Orders',
    accessMethod: 'Selective rate-limited public retrieval & user-uploaded Form 1/2/3/5 PDFs',
    accessClassification: 'PERMITTED_PUBLIC_RETRIEVAL',
    legalAccessStatus: 'Public statutory disclosure portal (no CAPTCHA/login bypass permitted)',
    updateFrequency: 'Quarterly (QPR) / Event-driven',
    availabilityStatus: 'PARTIAL_MANUAL_REQUIRED',
    dataCoverage: 'Gujarat registered real estate projects (>500 sq.m or >8 units)',
    reliabilityRating: 'HIGH',
    requiresUserUploadOrManual: false,
    lastVerifiedDate: '2026-11-28',
  },
  {
    code: 'ANYROR_GUJARAT',
    sourceName: 'AnyRoR Gujarat (VF 7/12, 8A, VF-6)',
    authority: 'Revenue Department, Government of Gujarat',
    sourceUrl: 'https://anyror.gujarat.gov.in',
    officialDomain: 'anyror.gujarat.gov.in',
    dataCategory: 'Rural Land Ownership, Mutation Entries, Encumbrance Remarks',
    accessMethod: 'CAPTCHA-gated web portal; accepts user-uploaded certified 7/12, 8A, VF-6 copies',
    accessClassification: 'USER_UPLOADED_EVIDENCE',
    legalAccessStatus: 'Public portal gated by image CAPTCHA — automated scraping prohibited',
    updateFrequency: 'Continuous upon mutation',
    availabilityStatus: 'CAPTCHA_GATED_MANUAL_ONLY',
    dataCoverage: 'Gujarat rural revenue survey parcels',
    reliabilityRating: 'HIGH',
    requiresUserUploadOrManual: true,
    lastVerifiedDate: '2026-11-28',
  },
  {
    code: 'EDHARA_CITY_SURVEY',
    sourceName: 'e-Dhara / City Survey / e-Milkat',
    authority: 'Revenue & Urban Development Dept., Govt. of Gujarat',
    sourceUrl: 'https://revenuedepartment.gujarat.gov.in',
    officialDomain: 'revenuedepartment.gujarat.gov.in',
    dataCategory: 'Urban Property Cards (City Survey), NA Orders, Land-Use Classification',
    accessMethod: 'User-uploaded certified Property Cards & NA Orders + manual verification',
    accessClassification: 'MANUAL_PROFESSIONAL_VERIFICATION',
    legalAccessStatus: 'Official records issued via City Survey / Mamlatdar office',
    updateFrequency: 'Event-driven',
    availabilityStatus: 'CAPTCHA_GATED_MANUAL_ONLY',
    dataCoverage: 'Gujarat municipal and urban city survey areas',
    reliabilityRating: 'HIGH',
    requiresUserUploadOrManual: true,
    lastVerifiedDate: '2026-11-28',
  },
  {
    code: 'GARVI_IGR_GUJARAT',
    sourceName: 'GARVI 2.0 (IGR Gujarat Registration & Encumbrance)',
    authority: 'Inspector General of Registration & Stamps, Gujarat',
    sourceUrl: 'https://garvi.gujarat.gov.in',
    officialDomain: 'garvi.gujarat.gov.in',
    dataCategory: 'Registered Sale/Mortgage Deeds, Index-II, 30-Year Encumbrance Search',
    accessMethod: 'Citizen login + OTP + statutory fee; accepts user-uploaded Index-II & EC',
    accessClassification: 'USER_UPLOADED_EVIDENCE',
    legalAccessStatus: 'Login/OTP/Fee gated — never bypassed; certified search required for title',
    updateFrequency: 'Daily upon deed registration',
    availabilityStatus: 'CAPTCHA_GATED_MANUAL_ONLY',
    dataCoverage: 'Gujarat Sub-Registrar offices',
    reliabilityRating: 'HIGH',
    requiresUserUploadOrManual: true,
    lastVerifiedDate: '2026-11-28',
  },
  {
    code: 'ECOURTS_DISTRICT',
    sourceName: 'eCourts Services (Gujarat District & Taluka Courts)',
    authority: 'eCommittee, Supreme Court of India',
    sourceUrl: 'https://services.ecourts.gov.in',
    officialDomain: 'services.ecourts.gov.in',
    dataCategory: 'Civil Suits, Title Disputes, Injunctions, Recovery & Consumer Matters',
    accessMethod: 'CAPTCHA-gated web portal; automated lookup unavailable until DoJ API onboarding',
    accessClassification: 'CURRENTLY_UNAVAILABLE',
    legalAccessStatus: 'CAPTCHA-gated; accepts user-uploaded case status & orders for analysis',
    updateFrequency: 'Daily court cause-lists',
    availabilityStatus: 'CAPTCHA_GATED_MANUAL_ONLY',
    dataCoverage: 'Gujarat District and Taluka Courts',
    reliabilityRating: 'HIGH',
    requiresUserUploadOrManual: true,
    lastVerifiedDate: '2026-11-28',
  },
  {
    code: 'GUJARAT_HIGH_COURT',
    sourceName: 'High Court of Gujarat',
    authority: 'High Court of Gujarat',
    sourceUrl: 'https://gujarathighcourt.nic.in',
    officialDomain: 'gujarathighcourt.nic.in',
    dataCategory: 'Writ Petitions, First Appeals, RERA Appeals, Stay Orders',
    accessMethod: 'CAPTCHA-gated case search; user-uploaded orders & advocate verification',
    accessClassification: 'MANUAL_PROFESSIONAL_VERIFICATION',
    legalAccessStatus: 'Public judicial records gated by CAPTCHA on live query',
    updateFrequency: 'Daily',
    availabilityStatus: 'CAPTCHA_GATED_MANUAL_ONLY',
    dataCoverage: 'State of Gujarat appellate & writ jurisdiction',
    reliabilityRating: 'HIGH',
    requiresUserUploadOrManual: true,
    lastVerifiedDate: '2026-11-28',
  },
  {
    code: 'SUPREME_COURT_ESCR',
    sourceName: 'Supreme Court of India (eSCR Judgments)',
    authority: 'Supreme Court of India',
    sourceUrl: 'https://digiscr.sci.gov.in',
    officialDomain: 'digiscr.sci.gov.in',
    dataCategory: 'Published Final Judgments & Precedents',
    accessMethod: 'Permitted public eSCR index retrieval & user-uploaded SLP/order PDFs',
    accessClassification: 'PERMITTED_PUBLIC_RETRIEVAL',
    legalAccessStatus: 'Public judicial repository',
    updateFrequency: 'Daily',
    availabilityStatus: 'AVAILABLE',
    dataCoverage: 'All-India Supreme Court published judgments',
    reliabilityRating: 'HIGH',
    requiresUserUploadOrManual: false,
    lastVerifiedDate: '2026-11-28',
  },
  {
    code: 'MCA21_CORPORATE',
    sourceName: 'MCA21 Corporate Registry',
    authority: 'Ministry of Corporate Affairs, Govt. of India',
    sourceUrl: 'https://www.mca.gov.in',
    officialDomain: 'www.mca.gov.in',
    dataCategory: 'CIN Master Data, Directors (DIN), Index of Charges, AOC-4, MGT-7',
    accessMethod: 'Optional authorised B2B MCA API or user-uploaded MCA Master Data / Charge Index',
    accessClassification: 'USER_UPLOADED_EVIDENCE',
    legalAccessStatus: 'MCA V3 web portal requires login/CAPTCHA & statutory fee for filings',
    updateFrequency: 'Annual / Event-driven',
    availabilityStatus: 'CAPTCHA_GATED_MANUAL_ONLY',
    dataCoverage: 'All Indian Companies & LLPs',
    reliabilityRating: 'HIGH',
    requiresUserUploadOrManual: true,
    lastVerifiedDate: '2026-11-28',
  },
  {
    code: 'IBBI_INSOLVENCY',
    sourceName: 'IBBI CIRP & Liquidation Registry (NCLT Orders)',
    authority: 'Insolvency and Bankruptcy Board of India (IBBI)',
    sourceUrl: 'https://ibbi.gov.in',
    officialDomain: 'ibbi.gov.in',
    dataCategory: 'Active CIRP, Liquidation, Resolution Plans, NCLT Insolvency Orders',
    accessMethod: 'Permitted public IBBI insolvency registry & user-uploaded NCLT orders',
    accessClassification: 'PERMITTED_PUBLIC_RETRIEVAL',
    legalAccessStatus: 'Public statutory disclosure portal',
    updateFrequency: 'Daily / Weekly',
    availabilityStatus: 'AVAILABLE',
    dataCoverage: 'All-India corporate insolvency proceedings',
    reliabilityRating: 'HIGH',
    requiresUserUploadOrManual: false,
    lastVerifiedDate: '2026-11-28',
  },
  {
    code: 'AUDA_GUDA_PLANNING',
    sourceName: 'AUDA / GUDA / AMC TP Schemes & Gujarat Jantri',
    authority: 'Ahmedabad & Gandhinagar Urban Development Authorities',
    sourceUrl: 'https://www.auda.org.in',
    officialDomain: 'www.auda.org.in',
    dataCategory: 'TP/FP Reservations, Zoning, Road Widening, Development Permissions',
    accessMethod: 'Permitted public TP scheme publications & user-uploaded zoning/sanctioned plans',
    accessClassification: 'PERMITTED_PUBLIC_RETRIEVAL',
    legalAccessStatus: 'Public municipal planning notifications',
    updateFrequency: 'Periodic gazette updates',
    availabilityStatus: 'PARTIAL_MANUAL_REQUIRED',
    dataCoverage: 'Ahmedabad & Gandhinagar urban planning zones',
    reliabilityRating: 'MODERATE_HIGH',
    requiresUserUploadOrManual: false,
    lastVerifiedDate: '2026-11-28',
  },
];

export const ALLOWED_OFFICIAL_DOMAINS = new Set(
  GUJARAT_OFFICIAL_SOURCE_REGISTRY.map((s) => s.officialDomain.toLowerCase())
);

/**
 * SSRF Guard: validates that any server-side source URL strictly belongs to an approved
 * official statutory domain in GUJARAT_OFFICIAL_SOURCE_REGISTRY over HTTPS.
 */
export function isAllowedOfficialSourceUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_OFFICIAL_DOMAINS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}
