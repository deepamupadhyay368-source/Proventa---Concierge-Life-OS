/**
 * PROVENTA — Stage 4B Workstream D: Official Gujarat Data Onboarding &
 * Acquisition Specification (v1.0.0).
 *
 * Documents exact lawful access channels, licensing/MoU prerequisites,
 * CAPTCHA/auth boundaries, target extraction fields, and human-review
 * gates for all 6 official Gujarat sources without claiming live
 * integration where credentials/agreements are not yet provisioned.
 */

export interface GujaratSourceOnboardingSpec {
  sourceId: string;
  officialAuthority: string;
  lawfulAccessChannel: string;
  onboardingStatus: 'SPECIFICATION_READY_AWAITING_LICENCE_OR_MOU' | 'MANUAL_CERTIFIED_EXTRACT_ONLY';
  captchaOrPaywallRestriction: string;
  requiredLegalPrerequisite: string;
  targetCanonicalFields: string[];
  permittedEvidenceUsage: string;
  prohibitedUsage: string[];
  humanReviewGateRequired: true;
}

export const GUJARAT_DATA_ONBOARDING_SPECS: GujaratSourceOnboardingSpec[] = [
  {
    sourceId: 'gj-igr-garvi',
    officialAuthority: 'Inspector General of Registration & Superintendent of Stamps, Gujarat (gARVI)',
    lawfulAccessChannel: 'Authorised institutional bulk data-sharing agreement / licensed Index-II transaction feed',
    onboardingStatus: 'SPECIFICATION_READY_AWAITING_LICENCE_OR_MOU',
    captchaOrPaywallRestriction: 'Public Index-II lookup is CAPTCHA/OTP gated; automated bypass strictly prohibited.',
    requiredLegalPrerequisite: 'Formal Gujarat Revenue Dept / NIC data-access MoU or licensed commercial aggregator contract.',
    targetCanonicalFields: ['deedRegistrationNo', 'registrationDate', 'subRegistrarOffice', 'localitySlug', 'assetCategory', 'carpetAreaSqFt', 'totalAmountPaise'],
    permittedEvidenceUsage: 'Eligible for verified registered-transaction ground truth ONLY after provenance & human verification.',
    prohibitedUsage: ['Automated CAPTCHA bypass', 'Synthetic transaction generation'],
    humanReviewGateRequired: true,
  },
  {
    sourceId: 'gj-gujrera-projects',
    officialAuthority: 'Gujarat Real Estate Regulatory Authority (GujRERA)',
    lawfulAccessChannel: 'Published statutory project registration disclosures, quarterly Form-1/2/3/5 filings & orders',
    onboardingStatus: 'SPECIFICATION_READY_AWAITING_LICENCE_OR_MOU',
    captchaOrPaywallRestriction: 'Respect portal robots/rate limits (<= 12 req/min); no session spoofing.',
    requiredLegalPrerequisite: 'Public statutory disclosure compliance + attribution to GujRERA portal URL & retrieval timestamp.',
    targetCanonicalFields: ['reraRegistrationNo', 'projectName', 'promoterName', 'validUntilDate', 'extensionCount', 'reportedPhysicalProgressPct', 'complaintsCount'],
    permittedEvidenceUsage: 'RERA compliance, construction delivery tracking, and financial-disclosure anomaly detection.',
    prohibitedUsage: ['Claiming live RERA escrow bank balance', 'Asserting proven diversion or fraud from public filings alone'],
    humanReviewGateRequired: true,
  },
  {
    sourceId: 'gj-anyror-land-records',
    officialAuthority: 'Revenue Department, Government of Gujarat (AnyRoR / e-Dhara)',
    lawfulAccessChannel: 'User-supplied certified VF 7/12, VF 8A, Property Card extracts or authorised API integration',
    onboardingStatus: 'MANUAL_CERTIFIED_EXTRACT_ONLY',
    captchaOrPaywallRestriction: 'Public AnyRoR lookup is CAPTCHA gated; automated scraping strictly prohibited.',
    requiredLegalPrerequisite: 'Certified Sub-Registrar / Talati extracts uploaded once external AV scanning is operational & approved.',
    targetCanonicalFields: ['surveyNumber', 'tenureType', 'recordedAreaSqM', 'mutationEntryNumber', 'encumbranceRemarks'],
    permittedEvidenceUsage: 'Preliminary land-title & tenure verification support.',
    prohibitedUsage: ['Representing absence of online adverse entry as legally clear marketable title'],
    humanReviewGateRequired: true,
  },
  {
    sourceId: 'gj-jantri-asr',
    officialAuthority: 'Superintendent of Stamps & Registration, Gujarat (Jantri ASR)',
    lawfulAccessChannel: 'Official Gujarat Gazette / Revenue Department published Jantri rate schedules',
    onboardingStatus: 'MANUAL_CERTIFIED_EXTRACT_ONLY',
    captchaOrPaywallRestriction: 'Official PDF/table schedules; no CAPTCHA bypass.',
    requiredLegalPrerequisite: 'Official gazette citation & effective-year attribution.',
    targetCanonicalFields: ['district', 'taluka', 'villageOrWard', 'landUseClass', 'jantriRatePerSqM', 'effectiveYear'],
    permittedEvidenceUsage: 'Statutory stamp-duty floor reference & sub-40%-Jantri outlier quarantine check.',
    prohibitedUsage: ['Using Jantri rate as AVM market-transaction ground truth'],
    humanReviewGateRequired: true,
  },
  {
    sourceId: 'gj-auda-amc-gidc-planning',
    officialAuthority: 'AUDA / AMC / GIDC Urban & Industrial Planning Authorities',
    lawfulAccessChannel: 'Published TP Scheme notifications, GDCR zoning schedules, BU permission registries',
    onboardingStatus: 'SPECIFICATION_READY_AWAITING_LICENCE_OR_MOU',
    captchaOrPaywallRestriction: 'Public official notices only; rate-limited passive retrieval.',
    requiredLegalPrerequisite: 'Official authority URL & notification date attribution.',
    targetCanonicalFields: ['tpSchemeNumber', 'finalPlotNumber', 'zoningClass', 'gdcrFsiCap', 'buPermissionStatus'],
    permittedEvidenceUsage: 'Planning & regulatory risk assessment (Dimension 6).',
    prohibitedUsage: ['Substituting informal zoning maps for certified municipal Zoning Certificates'],
    humanReviewGateRequired: true,
  },
  {
    sourceId: 'gj-infra-gmrc-nhai-gift',
    officialAuthority: 'GMRC (Ahmedabad Metro) / NHAI / GIDC / GIFTCL',
    lawfulAccessChannel: 'Official infrastructure progress bulletins & operational corridor notices',
    onboardingStatus: 'SPECIFICATION_READY_AWAITING_LICENCE_OR_MOU',
    captchaOrPaywallRestriction: 'Public official bulletins only; rate-limited.',
    requiredLegalPrerequisite: 'Explicit stage tagging (ANNOUNCED | APPROVED | UNDER_CONSTRUCTION | OPERATIONAL).',
    targetCanonicalFields: ['corridorName', 'authority', 'projectStage', 'sanctionedDate', 'operationalSinceDate'],
    permittedEvidenceUsage: 'Micro-market infrastructure context with strict operational-stage disclosure.',
    prohibitedUsage: ['Presenting ANNOUNCED or UNDER_CONSTRUCTION projects as OPERATIONAL connectivity'],
    humanReviewGateRequired: true,
  },
];
