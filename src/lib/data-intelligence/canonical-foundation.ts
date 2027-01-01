import crypto from 'crypto';

export type CanonicalEntityKind = 'LOCALITY' | 'INDUSTRIAL_BELT' | 'CITY_MACRO';

export interface CanonicalLocalitySpec {
  slug: string;
  name: string;
  city: string;
  district: string;
  taluka: string;
  pincode: string;
  entityKind: CanonicalEntityKind;
  parentLocalitySlug?: string;
  corridorSlugs: string[];
  aliases?: string[];
}

export interface CanonicalCorridorSpec {
  slug: string;
  name: string;
  corridorType: 'ARTERIAL' | 'RING_ROAD' | 'TRANSIT' | 'INDUSTRIAL';
  city: string;
  description: string;
}

export interface AuthoritativeSroSpec {
  sroCode: string;
  officeName: string;
  normalizedName: string;
  district: string;
  taluka: string;
  aliases: string[];
}

/**
 * Canonical 17 Locality/Belt/Macro entries + 1 Corridor (sg-highway) = 18 entries
 * reconciled across Prisma Locality (11), seed-real-estate.ts (4),
 * constants.ts (11), and market-engine.ts (13).
 */
export const CANONICAL_LOCALITIES: readonly CanonicalLocalitySpec[] = [
  {
    slug: 'gandhinagar',
    name: 'Gandhinagar',
    city: 'Gandhinagar',
    district: 'Gandhinagar',
    taluka: 'Gandhinagar',
    pincode: '382010',
    entityKind: 'CITY_MACRO',
    corridorSlugs: [],
    aliases: ['gandhinagar-city'],
  },
  {
    slug: 'ambli',
    name: 'Ambli',
    city: 'Ahmedabad',
    district: 'Ahmedabad',
    taluka: 'Daskroi',
    pincode: '380058',
    entityKind: 'LOCALITY',
    corridorSlugs: [],
  },
  {
    slug: 'bodakdev',
    name: 'Bodakdev',
    city: 'Ahmedabad',
    district: 'Ahmedabad',
    taluka: 'Ahmedabad City',
    pincode: '380054',
    entityKind: 'LOCALITY',
    corridorSlugs: ['sg-highway'],
  },
  {
    slug: 'bopal',
    name: 'Bopal',
    city: 'Ahmedabad',
    district: 'Ahmedabad',
    taluka: 'Daskroi',
    pincode: '380058',
    entityKind: 'LOCALITY',
    corridorSlugs: [],
  },
  {
    slug: 'gift-city',
    name: 'GIFT City',
    city: 'Gandhinagar',
    district: 'Gandhinagar',
    taluka: 'Gandhinagar',
    pincode: '382355',
    entityKind: 'LOCALITY',
    parentLocalitySlug: 'gandhinagar',
    corridorSlugs: [],
  },
  {
    slug: 'gota',
    name: 'Gota',
    city: 'Ahmedabad',
    district: 'Ahmedabad',
    taluka: 'Ghatlodiya',
    pincode: '382481',
    entityKind: 'LOCALITY',
    corridorSlugs: ['sg-highway'],
  },
  {
    slug: 'kudasan',
    name: 'Kudasan',
    city: 'Gandhinagar',
    district: 'Gandhinagar',
    taluka: 'Gandhinagar',
    pincode: '382421',
    entityKind: 'LOCALITY',
    parentLocalitySlug: 'gandhinagar',
    corridorSlugs: [],
  },
  {
    slug: 'prahlad-nagar',
    name: 'Prahlad Nagar',
    city: 'Ahmedabad',
    district: 'Ahmedabad',
    taluka: 'Vejalpur',
    pincode: '380015',
    entityKind: 'LOCALITY',
    corridorSlugs: ['sg-highway'],
    aliases: ['prahladnagar'],
  },
  {
    slug: 'raysan',
    name: 'Raysan',
    city: 'Gandhinagar',
    district: 'Gandhinagar',
    taluka: 'Gandhinagar',
    pincode: '382007',
    entityKind: 'LOCALITY',
    parentLocalitySlug: 'gandhinagar',
    corridorSlugs: [],
  },
  {
    slug: 'sargasan',
    name: 'Sargasan',
    city: 'Gandhinagar',
    district: 'Gandhinagar',
    taluka: 'Gandhinagar',
    pincode: '382421',
    entityKind: 'LOCALITY',
    parentLocalitySlug: 'gandhinagar',
    corridorSlugs: [],
  },
  {
    slug: 'satellite',
    name: 'Satellite',
    city: 'Ahmedabad',
    district: 'Ahmedabad',
    taluka: 'Vejalpur',
    pincode: '380015',
    entityKind: 'LOCALITY',
    corridorSlugs: ['sg-highway'],
  },
  {
    slug: 'science-city',
    name: 'Science City',
    city: 'Ahmedabad',
    district: 'Ahmedabad',
    taluka: 'Ghatlodiya',
    pincode: '380060',
    entityKind: 'LOCALITY',
    corridorSlugs: ['sg-highway'],
  },
  {
    slug: 'shela',
    name: 'Shela',
    city: 'Ahmedabad',
    district: 'Ahmedabad',
    taluka: 'Sanand',
    pincode: '380058',
    entityKind: 'LOCALITY',
    corridorSlugs: [],
  },
  {
    slug: 'south-bopal',
    name: 'South Bopal',
    city: 'Ahmedabad',
    district: 'Ahmedabad',
    taluka: 'Daskroi',
    pincode: '380058',
    entityKind: 'LOCALITY',
    parentLocalitySlug: 'bopal',
    corridorSlugs: [],
  },
  {
    slug: 'thaltej',
    name: 'Thaltej',
    city: 'Ahmedabad',
    district: 'Ahmedabad',
    taluka: 'Ghatlodiya',
    pincode: '380054',
    entityKind: 'LOCALITY',
    corridorSlugs: ['sg-highway'],
  },
  {
    slug: 'sanand',
    name: 'Sanand',
    city: 'Ahmedabad',
    district: 'Ahmedabad',
    taluka: 'Sanand',
    pincode: '382110',
    entityKind: 'INDUSTRIAL_BELT',
    corridorSlugs: [],
  },
  {
    slug: 'changodar',
    name: 'Changodar',
    city: 'Ahmedabad',
    district: 'Ahmedabad',
    taluka: 'Sanand',
    pincode: '382213',
    entityKind: 'INDUSTRIAL_BELT',
    corridorSlugs: [],
  },
];

export const CANONICAL_CORRIDORS: readonly CanonicalCorridorSpec[] = [
  {
    slug: 'sg-highway',
    name: 'SG Highway',
    corridorType: 'ARTERIAL',
    city: 'Ahmedabad',
    description: 'Sarkhej-Gandhinagar Highway arterial corridor spanning multiple Ahmedabad micro-markets.',
  },
];

export const AUTHORITATIVE_GUJARAT_SROS: readonly AuthoritativeSroSpec[] = [
  { sroCode: 'AHM-01', officeName: 'Ahmedabad-1 (City)', normalizedName: 'ahmedabad 1 city', district: 'Ahmedabad', taluka: 'Ahmedabad City', aliases: ['ahm-1', 'ahmedabad 1', 'sro ahmedabad 1'] },
  { sroCode: 'AHM-02', officeName: 'Ahmedabad-2 (Wadaj)', normalizedName: 'ahmedabad 2 wadaj', district: 'Ahmedabad', taluka: 'Ahmedabad City', aliases: ['ahm-2', 'wadaj', 'ahmedabad 2'] },
  { sroCode: 'AHM-03', officeName: 'Ahmedabad-3 (Memnagar)', normalizedName: 'ahmedabad 3 memnagar', district: 'Ahmedabad', taluka: 'Ghatlodiya', aliases: ['ahm-3', 'memnagar', 'ahmedabad 3'] },
  { sroCode: 'AHM-04', officeName: 'Ahmedabad-4 (Paldi)', normalizedName: 'ahmedabad 4 paldi', district: 'Ahmedabad', taluka: 'Sabarmati', aliases: ['ahm-4', 'paldi', 'ahmedabad 4'] },
  { sroCode: 'AHM-05', officeName: 'Ahmedabad-5 (Narol)', normalizedName: 'ahmedabad 5 narol', district: 'Ahmedabad', taluka: 'Vatva', aliases: ['ahm-5', 'narol', 'ahmedabad 5'] },
  { sroCode: 'AHM-06', officeName: 'Ahmedabad-6 (Naroda)', normalizedName: 'ahmedabad 6 naroda', district: 'Ahmedabad', taluka: 'Asarwa', aliases: ['ahm-6', 'naroda', 'ahmedabad 6'] },
  { sroCode: 'AHM-07', officeName: 'Ahmedabad-7 (Odhav)', normalizedName: 'ahmedabad 7 odhav', district: 'Ahmedabad', taluka: 'Nikol', aliases: ['ahm-7', 'odhav', 'ahmedabad 7'] },
  { sroCode: 'AHM-08', officeName: 'Ahmedabad-8 (Sola)', normalizedName: 'ahmedabad 8 sola', district: 'Ahmedabad', taluka: 'Ghatlodiya', aliases: ['ahm-8', 'sola', 'ahmedabad 8'] },
  { sroCode: 'AHM-09', officeName: 'Ahmedabad-9 (Bopal)', normalizedName: 'ahmedabad 9 bopal', district: 'Ahmedabad', taluka: 'Daskroi', aliases: ['ahm-9', 'bopal', 'ahmedabad 9', 'sro bopal'] },
  { sroCode: 'AHM-10', officeName: 'Ahmedabad-10 (Vejalpur)', normalizedName: 'ahmedabad 10 vejalpur', district: 'Ahmedabad', taluka: 'Vejalpur', aliases: ['ahm-10', 'vejalpur', 'ahmedabad 10'] },
  { sroCode: 'AHM-11', officeName: 'Ahmedabad-11 (Aslali)', normalizedName: 'ahmedabad 11 aslali', district: 'Ahmedabad', taluka: 'Daskroi', aliases: ['ahm-11', 'aslali', 'ahmedabad 11'] },
  { sroCode: 'AHM-12', officeName: 'Ahmedabad-12 (Nikol)', normalizedName: 'ahmedabad 12 nikol', district: 'Ahmedabad', taluka: 'Nikol', aliases: ['ahm-12', 'nikol', 'ahmedabad 12'] },
  { sroCode: 'AHM-13', officeName: 'Ahmedabad-13 (Vastral)', normalizedName: 'ahmedabad 13 vastral', district: 'Ahmedabad', taluka: 'Vatva', aliases: ['ahm-13', 'vastral', 'ahmedabad 13'] },
  { sroCode: 'AHM-14', officeName: 'Ahmedabad-14 (Ghatlodiya)', normalizedName: 'ahmedabad 14 ghatlodiya', district: 'Ahmedabad', taluka: 'Ghatlodiya', aliases: ['ahm-14', 'ghatlodiya', 'ahmedabad 14'] },
  { sroCode: 'GND-01', officeName: 'Gandhinagar-1', normalizedName: 'gandhinagar 1', district: 'Gandhinagar', taluka: 'Gandhinagar', aliases: ['gnd-1', 'gandhinagar 1', 'sro gandhinagar'] },
  { sroCode: 'GND-02', officeName: 'Gandhinagar-2 (Kudasan)', normalizedName: 'gandhinagar 2 kudasan', district: 'Gandhinagar', taluka: 'Gandhinagar', aliases: ['gnd-2', 'kudasan', 'gandhinagar 2'] },
  { sroCode: 'SND-01', officeName: 'Sanand', normalizedName: 'sanand', district: 'Ahmedabad', taluka: 'Sanand', aliases: ['sro sanand', 'sanand'] },
];

export function normalizeSroText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function resolveAuthoritativeSro(rawSro: string | null | undefined): AuthoritativeSroSpec | null {
  if (!rawSro || !rawSro.trim()) return null;
  const trimmed = rawSro.trim().toUpperCase();
  const byCode = AUTHORITATIVE_GUJARAT_SROS.find((s) => s.sroCode === trimmed);
  if (byCode) return byCode;

  const norm = normalizeSroText(rawSro);
  if (!norm) return null;

  return (
    AUTHORITATIVE_GUJARAT_SROS.find(
      (s) => s.normalizedName === norm || s.aliases.some((alias) => normalizeSroText(alias) === norm)
    ) ?? null
  );
}

export interface DeedIdentityInput {
  sroNameOrCode?: string | null;
  deedNumber?: string | null;
  registrationYear?: number | null;
}

export interface DeedIdentityResult {
  deedIdentityKey: string | null;
  sroCode: string | null;
  normalizedDeedNumber: string | null;
  registrationYear: number | null;
  resolutionStatus: 'RESOLVED' | 'NEEDS_HUMAN_REVIEW';
  reason?: string;
}

export function buildDeedIdentityKey(input: DeedIdentityInput): DeedIdentityResult {
  const sro = resolveAuthoritativeSro(input.sroNameOrCode);
  if (!sro) {
    return {
      deedIdentityKey: null,
      sroCode: null,
      normalizedDeedNumber: null,
      registrationYear: input.registrationYear ?? null,
      resolutionStatus: 'NEEDS_HUMAN_REVIEW',
      reason: 'UNRESOLVED_SRO_OFFICE',
    };
  }

  const rawDeed = (input.deedNumber ?? '').trim().toUpperCase().replace(/[^A-Z0-9/-]/g, '');
  if (!rawDeed) {
    return {
      deedIdentityKey: null,
      sroCode: sro.sroCode,
      normalizedDeedNumber: null,
      registrationYear: input.registrationYear ?? null,
      resolutionStatus: 'NEEDS_HUMAN_REVIEW',
      reason: 'MISSING_DEED_NUMBER',
    };
  }

  const year = input.registrationYear;
  const maxYear = new Date().getUTCFullYear() + 1;
  if (!year || !Number.isInteger(year) || year < 1950 || year > maxYear) {
    return {
      deedIdentityKey: null,
      sroCode: sro.sroCode,
      normalizedDeedNumber: rawDeed,
      registrationYear: year ?? null,
      resolutionStatus: 'NEEDS_HUMAN_REVIEW',
      reason: 'INVALID_REGISTRATION_YEAR',
    };
  }

  return {
    deedIdentityKey: `GJ:${sro.sroCode}:${year}:${rawDeed}`,
    sroCode: sro.sroCode,
    normalizedDeedNumber: rawDeed,
    registrationYear: year,
    resolutionStatus: 'RESOLVED',
  };
}

export async function validateTransactionRevisionChain(
  txId: string,
  amendedFromId: string,
  getAmendedFromId: (id: string) => Promise<string | null>,
  maxDepth = 10
): Promise<{ valid: true; depth: number } | { valid: false; reason: 'SELF_REFERENCE' | 'REVISION_CYCLE_DETECTED' | 'MAX_REVISION_DEPTH_EXCEEDED' }> {
  if (txId === amendedFromId) {
    return { valid: false, reason: 'SELF_REFERENCE' };
  }

  const visited = new Set<string>([txId]);
  let current: string | null = amendedFromId;
  let depth = 1;

  while (current) {
    if (visited.has(current)) {
      return { valid: false, reason: 'REVISION_CYCLE_DETECTED' };
    }
    if (depth > maxDepth) {
      return { valid: false, reason: 'MAX_REVISION_DEPTH_EXCEEDED' };
    }
    visited.add(current);
    current = await getAmendedFromId(current);
    depth += 1;
  }

  return { valid: true, depth };
}

export function buildSourceDocumentRetrievalSignature(params: {
  sourceId: string;
  fileUrl: string;
  checksumSha256?: string | null;
}): string {
  const canonicalUrl = params.fileUrl.trim();
  const payload = `${params.sourceId.trim()}::${canonicalUrl}::${(params.checksumSha256 ?? '').trim().toLowerCase()}`;
  return crypto.createHash('sha256').update(payload).digest('hex');
}

export const AVM_ELIGIBLE_TRANSACTION_WHERE = {
  isLatestVersion: true,
  supersededById: null,
  duplicateOfId: null,
  deedIdentityKey: { not: null },
  identityResolutionStatus: 'RESOLVED' as const,
  recordKind: 'REGISTERED_DEED' as const,
  verificationStatus: 'VERIFIED' as const,
};
