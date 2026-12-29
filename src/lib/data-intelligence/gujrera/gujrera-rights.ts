/**
 * PROVENTA — Stage E.1: GujRERA Source Rights & Licensing Governance
 *
 * Fail-closed rules:
 *  - UNKNOWN and RESTRICTED rights NEVER permit automated ingestion, analytics, or ML training.
 *  - Public visibility on a government portal does NOT automatically grant bulk extraction or ML rights.
 *  - No request-rate limit is invented; unverified limits are recorded explicitly as
 *    UNVERIFIED_PENDING_PORTAL_TERMS_REVIEW.
 */

export type DataRightsClassification =
  | 'PUBLIC_REFERENCE_ONLY'
  | 'AUTHORISED_IMPORT'
  | 'AUTHORISED_FOR_ANALYTICS'
  | 'AUTHORISED_FOR_ML'
  | 'RESTRICTED'
  | 'UNKNOWN';

export interface RightsPolicyEvaluation {
  allowed: boolean;
  classification: DataRightsClassification;
  reason: string;
}

export function evaluateImportPermission(
  classification: DataRightsClassification,
  mode: 'AUTOMATED' | 'ADMIN_IMPORT' | 'ANALYTICS' | 'ML_TRAINING'
): RightsPolicyEvaluation {
  if (classification === 'UNKNOWN') {
    return {
      allowed: false,
      classification,
      reason: 'RIGHTS_UNKNOWN_BLOCKED: Unknown rights are never silently treated as permission for import, analytics, or ML.',
    };
  }
  if (classification === 'RESTRICTED') {
    return {
      allowed: false,
      classification,
      reason: 'RIGHTS_RESTRICTED_BLOCKED: Source terms explicitly restrict this usage.',
    };
  }
  if (mode === 'ML_TRAINING') {
    const allowed = classification === 'AUTHORISED_FOR_ML';
    return {
      allowed,
      classification,
      reason: allowed
        ? 'Explicit AUTHORISED_FOR_ML rights confirmed.'
        : `ML training requires AUTHORISED_FOR_ML; current classification is ${classification}.`,
    };
  }
  if (mode === 'ANALYTICS') {
    const allowed =
      classification === 'AUTHORISED_FOR_ANALYTICS' ||
      classification === 'AUTHORISED_FOR_ML';
    return {
      allowed,
      classification,
      reason: allowed
        ? 'Analytical reuse permitted under recorded source rights.'
        : `Bulk analytical reuse requires AUTHORISED_FOR_ANALYTICS or AUTHORISED_FOR_ML; current classification is ${classification}.`,
    };
  }
  if (mode === 'AUTOMATED') {
    const allowed =
      classification === 'AUTHORISED_IMPORT' ||
      classification === 'AUTHORISED_FOR_ANALYTICS' ||
      classification === 'AUTHORISED_FOR_ML';
    return {
      allowed,
      classification,
      reason: allowed
        ? 'Authorised import rights recorded (portal technical/terms check still required).'
        : `Automated ingestion blocked under ${classification}; use manual reference or obtain explicit authorisation.`,
    };
  }
  // ADMIN_IMPORT allows human-administered import when rights explicitly permit import or public reference registration
  const allowed =
    classification === 'PUBLIC_REFERENCE_ONLY' ||
    classification === 'AUTHORISED_IMPORT' ||
    classification === 'AUTHORISED_FOR_ANALYTICS' ||
    classification === 'AUTHORISED_FOR_ML';
  return {
    allowed,
    classification,
    reason: allowed
      ? 'Admin-assisted import permitted under recorded classification (remains PENDING_VERIFICATION until human review).'
      : `Admin import blocked under ${classification}.`,
  };
}

export interface GujReraSourceDescriptor {
  sourceCode: string;
  officialName: string;
  authority: string;
  stateCode: string;
  sourceUrl: string;
  permittedAcquisitionMethod: string;
  permittedReuseSummary: string;
  licensingRestrictions: string;
  retrievalFrequencyPolicy: string;
  rightsClassification: DataRightsClassification;
  mlRightsStatus: DataRightsClassification;
  automationPermitted: boolean;
  hasCaptchaOrAuthGate: boolean;
  termsReviewNotes: string;
  operationalStatus: string;
}

/**
 * Honest initial GujRERA source registry.
 * Records observed SPA/access facts without assuming undocumented APIs or unverified rate limits.
 */
export const GUJRERA_INITIAL_SOURCE_REGISTRY: GujReraSourceDescriptor[] = [
  {
    sourceCode: 'GUJRERA_PORTAL_PUBLIC',
    officialName: 'Gujarat Real Estate Regulatory Authority (GujRERA) Official Portal',
    authority: 'GUJRERA',
    stateCode: 'GJ',
    sourceUrl: 'https://gujrera.gujarat.gov.in/',
    permittedAcquisitionMethod: 'MANUAL_PORTAL_REFERENCE',
    permittedReuseSummary: 'Individual public statutory disclosure verification and reference citation only.',
    licensingRestrictions:
      'Observed as an Angular client-only SPA shell with no documented public open-data bulk API. Public visibility does NOT automatically confer bulk extraction or ML training rights.',
    retrievalFrequencyPolicy: 'UNVERIFIED_PENDING_PORTAL_TERMS_REVIEW',
    rightsClassification: 'PUBLIC_REFERENCE_ONLY',
    mlRightsStatus: 'UNKNOWN',
    automationPermitted: false,
    hasCaptchaOrAuthGate: true,
    termsReviewNotes:
      'Portal terms, robots policy, and automated access permissions require formal legal/portal confirmation before any automated connector is enabled.',
    operationalStatus: 'MANUAL_IMPORT_ONLY',
  },
  {
    sourceCode: 'GUJRERA_ADMIN_DOCUMENT_IMPORT',
    officialName: 'Admin-Supplied Official GujRERA Downloads (Form 1/2/3/5, Orders, QPRs)',
    authority: 'GUJRERA',
    stateCode: 'GJ',
    sourceUrl: 'https://gujrera.gujarat.gov.in/',
    permittedAcquisitionMethod: 'ADMIN_IMPORT',
    permittedReuseSummary: 'Human-administered import of officially downloaded statutory disclosures and structured CSV/JSON extracts.',
    licensingRestrictions:
      'Every imported record retains source reference, SHA-256 checksum, and PENDING_VERIFICATION status until explicit human approval. No automatic ML rights granted.',
    retrievalFrequencyPolicy: 'MANUAL_ON_DEMAND_NO_AUTOMATED_POLLING',
    rightsClassification: 'AUTHORISED_IMPORT',
    mlRightsStatus: 'UNKNOWN',
    automationPermitted: false,
    hasCaptchaOrAuthGate: false,
    termsReviewNotes:
      'Administrator confirms lawful download/source provenance per import batch.',
    operationalStatus: 'ADMIN_IMPORT_READY',
  },
  {
    sourceCode: 'GUJRERA_LICENSED_PARTNER_FEED',
    officialName: 'Licensed Third-Party GujRERA Data Feed (Unprovisioned)',
    authority: 'LICENSED_AGGREGATOR',
    stateCode: 'GJ',
    sourceUrl: 'https://gujrera.gujarat.gov.in/',
    permittedAcquisitionMethod: 'AUTHORISED_FEED',
    permittedReuseSummary: 'Not provisioned. Requires signed commercial licence specifying analytics and ML sub-licensing rights.',
    licensingRestrictions: 'BLOCKED until formal agreement and API credentials are executed and approved.',
    retrievalFrequencyPolicy: 'UNVERIFIED_PENDING_LICENCE_AGREEMENT',
    rightsClassification: 'UNKNOWN',
    mlRightsStatus: 'UNKNOWN',
    automationPermitted: false,
    hasCaptchaOrAuthGate: false,
    termsReviewNotes: 'No commercial licence executed as of Stage E.1.',
    operationalStatus: 'AWAITING_LICENCE',
  },
];
