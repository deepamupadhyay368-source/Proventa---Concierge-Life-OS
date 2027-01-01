/**
 * PROVENTA — Stage E.1: Statewide-Ready Gujarat Geographic Resolver
 *
 * Wave 1: Ahmedabad & Gandhinagar canonical districts, talukas, and localities.
 * Statewide: Any other Gujarat district (Surat, Vadodara, Rajkot, etc.) is accepted
 * cleanly with stateCode='GJ' and status='UNMAPPED_STATEWIDE' for review without schema change.
 *
 * STRICT RULE: NEVER silently assign an unknown or ambiguous locality to Ahmedabad.
 */

import { CANONICAL_LOCALITIES } from '@/lib/data-intelligence/canonical-foundation';

export type GeoResolutionStatus =
  | 'RESOLVED'
  | 'AMBIGUOUS_GEO'
  | 'UNMAPPED_STATEWIDE'
  | 'UNVERIFIED';

export interface GeoResolutionResult {
  stateCode: string;
  district: string | null;
  city: string | null;
  taluka: string | null;
  localitySlug: string | null;
  localityName: string | null;
  pinCode: string | null;
  status: GeoResolutionStatus;
  reviewRequired: boolean;
  reason: string;
}

const KNOWN_GUJARAT_DISTRICTS = new Set([
  'ahmedabad', 'gandhinagar', 'surat', 'vadodara', 'rajkot', 'bhavnagar',
  'jamnagar', 'junagadh', 'anand', 'bharuch', 'kheda', 'mehsana', 'navsari',
  'valsad', 'vapi', 'kutch', 'bhuj', 'morbi', 'surendranagar', 'banaskantha',
  'sabarkantha', 'patan', 'dahod', 'panchmahal', 'narmada', 'tapi', 'amreli',
  'porbandar', 'gir somnath', 'botad', 'aravalli', 'mahisagar', 'chhota udepur',
  'devbhumi dwarka', 'dang',
]);

const WAVE1_TALUKA_MAP: Record<string, { district: string; taluka: string }> = {
  'ahmedabad city': { district: 'Ahmedabad', taluka: 'Ahmedabad City' },
  daskroi: { district: 'Ahmedabad', taluka: 'Daskroi' },
  sanand: { district: 'Ahmedabad', taluka: 'Sanand' },
  dholka: { district: 'Ahmedabad', taluka: 'Dholka' },
  bavla: { district: 'Ahmedabad', taluka: 'Bavla' },
  viramgam: { district: 'Ahmedabad', taluka: 'Viramgam' },
  gandhinagar: { district: 'Gandhinagar', taluka: 'Gandhinagar' },
  kalol: { district: 'Gandhinagar', taluka: 'Kalol' },
  mansa: { district: 'Gandhinagar', taluka: 'Mansa' },
  dehgam: { district: 'Gandhinagar', taluka: 'Dehgam' },
};

function clean(v?: string | null): string {
  return (v ?? '').trim();
}

function normKey(v: string): string {
  return v.trim().toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, ' ');
}

export function resolveGujReraGeography(input: {
  district?: string | null;
  city?: string | null;
  taluka?: string | null;
  locality?: string | null;
  pinCode?: string | null;
}): GeoResolutionResult {
  const rawDistrict = clean(input.district);
  const rawCity = clean(input.city);
  const rawTaluka = clean(input.taluka);
  const rawLocality = clean(input.locality);
  const rawPin = clean(input.pinCode);

  const normDist = normKey(rawDistrict);
  const normTal = normKey(rawTaluka);
  const normLoc = normKey(rawLocality);
  const pinValid = /^\d{6}$/.test(rawPin) ? rawPin : null;

  // Reject missing district & locality — never invent Ahmedabad!
  if (!rawDistrict && !rawLocality && !rawCity) {
    return {
      stateCode: 'GJ',
      district: null,
      city: null,
      taluka: null,
      localitySlug: null,
      localityName: null,
      pinCode: pinValid,
      status: 'AMBIGUOUS_GEO',
      reviewRequired: true,
      reason: 'Missing district, city, and locality; routed to human geo-review queue (never defaulted to Ahmedabad).',
    };
  }

  // Match canonical Wave 1 locality (Ahmedabad & Gandhinagar)
  const matchedLoc = rawLocality
    ? CANONICAL_LOCALITIES.find((l) => {
        if (l.entityKind === 'CITY_MACRO') return false;
        const candidates = [l.slug, l.name, ...(l.aliases ?? [])].map((s) => normKey(s));
        return candidates.includes(normLoc);
      })
    : undefined;

  if (matchedLoc) {
    // Check for district contradiction (e.g. Gandhinagar district with Ahmedabad-only locality)
    if (normDist && normDist !== normKey(matchedLoc.city)) {
      return {
        stateCode: 'GJ',
        district: rawDistrict,
        city: rawCity || null,
        taluka: rawTaluka || null,
        localitySlug: null,
        localityName: rawLocality,
        pinCode: pinValid,
        status: 'AMBIGUOUS_GEO',
        reviewRequired: true,
        reason: `District mismatch: supplied "${rawDistrict}" conflicts with canonical locality "${matchedLoc.name}" (${matchedLoc.city}).`,
      };
    }

    return {
      stateCode: 'GJ',
      district: matchedLoc.city,
      city: rawCity || matchedLoc.city,
      taluka: WAVE1_TALUKA_MAP[normTal]?.taluka ?? (rawTaluka || null),
      localitySlug: matchedLoc.slug,
      localityName: matchedLoc.name,
      pinCode: pinValid,
      status: 'RESOLVED',
      reviewRequired: false,
      reason: `Matched canonical Wave 1 locality "${matchedLoc.name}" (${matchedLoc.city}, GJ).`,
    };
  }

  // Wave 1 district (Ahmedabad / Gandhinagar) with unknown locality -> AMBIGUOUS_GEO review queue
  if (normDist === 'ahmedabad' || normDist === 'gandhinagar') {
    const canonicalDistrict = normDist === 'ahmedabad' ? 'Ahmedabad' : 'Gandhinagar';
    return {
      stateCode: 'GJ',
      district: canonicalDistrict,
      city: rawCity || canonicalDistrict,
      taluka: WAVE1_TALUKA_MAP[normTal]?.taluka ?? (rawTaluka || null),
      localitySlug: null,
      localityName: rawLocality || null,
      pinCode: pinValid,
      status: 'AMBIGUOUS_GEO',
      reviewRequired: true,
      reason: rawLocality
        ? `Locality "${rawLocality}" in ${canonicalDistrict} is not yet mapped to the canonical registry; routed to review queue.`
        : `Locality missing for ${canonicalDistrict} record; routed to review queue.`,
    };
  }

  // Statewide Gujarat expansion (other districts supported cleanly without schema redesign!)
  if (normDist && KNOWN_GUJARAT_DISTRICTS.has(normDist)) {
    const titled = rawDistrict
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
    return {
      stateCode: 'GJ',
      district: titled,
      city: rawCity || titled,
      taluka: rawTaluka || null,
      localitySlug: null,
      localityName: rawLocality || null,
      pinCode: pinValid,
      status: 'UNMAPPED_STATEWIDE',
      reviewRequired: true,
      reason: `Statewide Gujarat district "${titled}" captured cleanly for future locality mapping without schema changes.`,
    };
  }

  // Unknown district -> human review queue
  return {
    stateCode: 'GJ',
    district: rawDistrict || null,
    city: rawCity || null,
    taluka: rawTaluka || null,
    localitySlug: null,
    localityName: rawLocality || null,
    pinCode: pinValid,
    status: 'AMBIGUOUS_GEO',
    reviewRequired: true,
    reason: `Unrecognised district "${rawDistrict || rawCity}"; routed to review queue (never defaulted to Ahmedabad).`,
  };
}
