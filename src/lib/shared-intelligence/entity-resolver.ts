/**
 * PROVENTA — Shared Intelligence Architecture: Property & Project Entity Resolver
 *
 * Provides canonical Property (PV-PROP-...) and Project / RERA identity resolution
 * shared cleanly across Valuation Intelligence and Escrow & Legal Risk Intelligence.
 * Designed Gujarat-first with an extensible Pan-India jurisdiction registry.
 */

import crypto from 'node:crypto';

export type SupportedStateCode = 'GJ' | 'MH' | 'KA' | 'DL' | 'TN' | 'TS' | 'UP' | 'OTHER';

export interface JurisdictionConfig {
  stateCode: SupportedStateCode;
  stateName: string;
  reraAuthorityName: string;
  reraPortalUrl: string;
  landRecordPortalName: string;
  landRecordPortalUrl: string;
  circleRateName: string;
  primaryCoverageStatus: 'ACTIVE_PRIMARY' | 'EXTENSIBLE_READY';
}

export const PAN_INDIA_JURISDICTIONS: Record<SupportedStateCode, JurisdictionConfig> = {
  GJ: {
    stateCode: 'GJ',
    stateName: 'Gujarat',
    reraAuthorityName: 'Gujarat Real Estate Regulatory Authority (GujRERA)',
    reraPortalUrl: 'https://gujrera.gujarat.gov.in',
    landRecordPortalName: 'AnyROR Gujarat (7/12, 8A, Property Card)',
    landRecordPortalUrl: 'https://anyror.gujarat.gov.in',
    circleRateName: 'Gujarat Jantri (ASR)',
    primaryCoverageStatus: 'ACTIVE_PRIMARY',
  },
  MH: {
    stateCode: 'MH',
    stateName: 'Maharashtra',
    reraAuthorityName: 'MahaRERA',
    reraPortalUrl: 'https://maharera.maharashtra.gov.in',
    landRecordPortalName: 'Mahabhulekh (7/12 & Property Card)',
    landRecordPortalUrl: 'https://bhulekh.mahabhumi.gov.in',
    circleRateName: 'Ready Reckoner (ASR)',
    primaryCoverageStatus: 'EXTENSIBLE_READY',
  },
  KA: {
    stateCode: 'KA',
    stateName: 'Karnataka',
    reraAuthorityName: 'RERA Karnataka',
    reraPortalUrl: 'https://rera.karnataka.gov.in',
    landRecordPortalName: 'Bhoomi / Kaveri 2.0',
    landRecordPortalUrl: 'https://landrecords.karnataka.gov.in',
    circleRateName: 'Guidance Value',
    primaryCoverageStatus: 'EXTENSIBLE_READY',
  },
  DL: {
    stateCode: 'DL',
    stateName: 'Delhi NCR',
    reraAuthorityName: 'Delhi RERA',
    reraPortalUrl: 'https://rera.delhi.gov.in',
    landRecordPortalName: 'DORIS / Delhi Land Records',
    landRecordPortalUrl: 'https://doris.delhigovt.nic.in',
    circleRateName: 'Circle Rate',
    primaryCoverageStatus: 'EXTENSIBLE_READY',
  },
  TN: {
    stateCode: 'TN',
    stateName: 'Tamil Nadu',
    reraAuthorityName: 'TNRERA',
    reraPortalUrl: 'https://rera.tn.gov.in',
    landRecordPortalName: 'TNREGINET / e-Services Land Records',
    landRecordPortalUrl: 'https://tnreginet.gov.in',
    circleRateName: 'Guideline Value',
    primaryCoverageStatus: 'EXTENSIBLE_READY',
  },
  TS: {
    stateCode: 'TS',
    stateName: 'Telangana',
    reraAuthorityName: 'TSRERA',
    reraPortalUrl: 'https://rera.telangana.gov.in',
    landRecordPortalName: 'Dharani / IGRS Telangana',
    landRecordPortalUrl: 'https://registration.telangana.gov.in',
    circleRateName: 'Market Value Guideline',
    primaryCoverageStatus: 'EXTENSIBLE_READY',
  },
  UP: {
    stateCode: 'UP',
    stateName: 'Uttar Pradesh',
    reraAuthorityName: 'UP RERA',
    reraPortalUrl: 'https://www.up-rera.in',
    landRecordPortalName: 'Bhulekh UP / IGRS UP',
    landRecordPortalUrl: 'https://upbhulekh.gov.in',
    circleRateName: 'DM Circle Rate',
    primaryCoverageStatus: 'EXTENSIBLE_READY',
  },
  OTHER: {
    stateCode: 'OTHER',
    stateName: 'India (Other State)',
    reraAuthorityName: 'State RERA Authority',
    reraPortalUrl: '',
    landRecordPortalName: 'State Land Registry',
    landRecordPortalUrl: '',
    circleRateName: 'State Circle Rate',
    primaryCoverageStatus: 'EXTENSIBLE_READY',
  },
};

export interface EntityResolutionInput {
  propertyId?: string | null;
  projectId?: string | null;
  reraRegistrationNo?: string | null;
  surveyOrFpNumber?: string | null;
  city: string;
  state?: string | null;
  locality?: string | null;
  projectName?: string | null;
  unitNumber?: string | null;
}

export interface ResolvedCanonicalEntity {
  canonicalEntityKey: string;
  canonicalPropertyId: string | null;
  canonicalProjectId: string | null;
  normalizedReraNo: string | null;
  normalizedSurveyOrFp: string | null;
  jurisdiction: JurisdictionConfig;
  cityNormalized: string;
  localityNormalized: string | null;
  matchConfidence: 'EXACT_REGISTRY_ID' | 'COMPOSITE_KEY' | 'LOCALITY_LEVEL';
  resolutionNotes: string[];
}

export function normalizeStateCode(state?: string | null, city?: string | null): SupportedStateCode {
  const s = (state || '').trim().toLowerCase();
  const c = (city || '').trim().toLowerCase();
  if (
    s.includes('gujarat') ||
    s === 'gj' ||
    ['ahmedabad', 'gandhinagar', 'gift city', 'surat', 'vadodara', 'rajkot', 'sanand'].some((k) => c.includes(k))
  ) {
    return 'GJ';
  }
  if (s.includes('maharashtra') || s === 'mh' || ['mumbai', 'pune', 'thane', 'navi mumbai'].some((k) => c.includes(k))) {
    return 'MH';
  }
  if (s.includes('karnataka') || s === 'ka' || ['bengaluru', 'bangalore', 'mysuru'].some((k) => c.includes(k))) {
    return 'KA';
  }
  if (s.includes('delhi') || s === 'dl' || ['new delhi', 'delhi'].some((k) => c.includes(k))) {
    return 'DL';
  }
  if (s.includes('tamil') || s === 'tn' || c.includes('chennai')) return 'TN';
  if (s.includes('telangana') || s === 'ts' || c.includes('hyderabad')) return 'TS';
  if (s.includes('uttar pradesh') || s === 'up' || ['noida', 'lucknow', 'greater noida'].some((k) => c.includes(k))) {
    return 'UP';
  }
  return 'OTHER';
}

export function normalizeReraNumber(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  return cleaned.length >= 6 ? cleaned : null;
}

export function normalizeSurveyNumber(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, ' ');
  return cleaned.length >= 1 ? cleaned : null;
}

export function resolveCanonicalEntity(input: EntityResolutionInput): ResolvedCanonicalEntity {
  const stateCode = normalizeStateCode(input.state, input.city);
  const jurisdiction = PAN_INDIA_JURISDICTIONS[stateCode];
  const cityNormalized = input.city.trim().toUpperCase();
  const localityNormalized = input.locality ? input.locality.trim().toUpperCase() : null;
  const normalizedReraNo = normalizeReraNumber(input.reraRegistrationNo);
  const normalizedSurveyOrFp = normalizeSurveyNumber(input.surveyOrFpNumber);
  const canonicalPropertyId = input.propertyId ? input.propertyId.trim().toUpperCase() : null;
  const canonicalProjectId = input.projectId ? input.projectId.trim().toUpperCase() : null;

  const notes: string[] = [];
  let matchConfidence: ResolvedCanonicalEntity['matchConfidence'] = 'LOCALITY_LEVEL';

  const keyParts: string[] = [stateCode, cityNormalized];

  if (canonicalPropertyId) {
    keyParts.push(`PROP:${canonicalPropertyId}`);
    matchConfidence = 'EXACT_REGISTRY_ID';
    notes.push(`Resolved via canonical PROVENTA Property ID (${canonicalPropertyId}).`);
  } else if (normalizedReraNo) {
    keyParts.push(`RERA:${normalizedReraNo}`);
    if (input.unitNumber) keyParts.push(`UNIT:${input.unitNumber.trim().toUpperCase()}`);
    matchConfidence = 'EXACT_REGISTRY_ID';
    notes.push(`Resolved via official RERA registration (${normalizedReraNo}).`);
  } else if (normalizedSurveyOrFp || input.projectName) {
    if (localityNormalized) keyParts.push(`LOC:${localityNormalized}`);
    if (normalizedSurveyOrFp) keyParts.push(`SURV:${normalizedSurveyOrFp}`);
    if (input.projectName) keyParts.push(`PROJ:${input.projectName.trim().toUpperCase()}`);
    if (input.unitNumber) keyParts.push(`UNIT:${input.unitNumber.trim().toUpperCase()}`);
    matchConfidence = 'COMPOSITE_KEY';
    notes.push('Resolved via composite geographic + project/survey key; verify against official property card / RERA ID.');
  } else {
    if (localityNormalized) keyParts.push(`LOC:${localityNormalized}`);
    notes.push('Locality-level identity only; supply Property ID, RERA number, or Survey/FP number for parcel-level linkage.');
  }

  const hash = crypto.createHash('sha256').update(keyParts.join('|')).digest('hex').slice(0, 20);

  return {
    canonicalEntityKey: `PV-ENT-${stateCode}-${hash.toUpperCase()}`,
    canonicalPropertyId,
    canonicalProjectId,
    normalizedReraNo,
    normalizedSurveyOrFp,
    jurisdiction,
    cityNormalized,
    localityNormalized,
    matchConfidence,
    resolutionNotes: notes,
  };
}
