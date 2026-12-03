/**
 * PROVENTA — Shared Intelligence Architecture: Evidence & Provenance Registry
 *
 * Enforces legal data-acquisition governance, source reliability classification,
 * and strict separation between registered transactions, asking listings,
 * circle/Jantri rates, rental evidence, and official regulatory disclosures.
 */

export type SourceReliabilityTier =
  | 'TIER_1_OFFICIAL_REGISTRY'
  | 'TIER_2_AUDITED_DISCLOSURE'
  | 'TIER_3_INDEPENDENT_LAB_OR_INSPECTION'
  | 'TIER_4_DEVELOPER_DECLARED'
  | 'TIER_5_MARKET_LISTING_ASKING'
  | 'TIER_6_UNVERIFIED_OR_UNKNOWN';

export type EvidenceDataClass =
  | 'REGISTERED_TRANSACTION'
  | 'ASKING_LISTING'
  | 'JANTRI_CIRCLE_RATE'
  | 'RENTAL_EVIDENCE'
  | 'OFFICIAL_RERA_DISCLOSURE'
  | 'LAND_RECORD_7_12_OR_CARD'
  | 'COURT_LITIGATION_RECORD'
  | 'CONSTRUCTION_LAB_OR_AUDIT'
  | 'DEVELOPER_DECLARATION';

export type VerificationStatus =
  | 'VERIFIED'
  | 'PARTIALLY_VERIFIED'
  | 'DECLARED_UNVERIFIED'
  | 'UNAVAILABLE'
  | 'CONFLICTING';

export interface ProvenanceRecord {
  recordId: string;
  sourceName: string;
  sourceUrl: string | null;
  sourceReliability: SourceReliabilityTier;
  dataClass: EvidenceDataClass;
  collectionTimestampIso: string;
  sourceDocumentDateIso: string | null;
  originalValue: string | number | Record<string, unknown>;
  normalizedValue: string | number | Record<string, unknown>;
  geographicCoverage: string;
  verificationStatus: VerificationStatus;
  permittedUse: 'INTERNAL_ANALYTICS' | 'CLIENT_REPORT_ATTRIBUTED' | 'RESTRICTED_REFERENCE_ONLY';
  treatedAsCompletedTransaction: boolean;
  notes?: string;
}

export interface ValidatedProvenanceResult {
  valid: boolean;
  record: ProvenanceRecord;
  policyViolations: string[];
}

/**
 * Validates and normalizes an acquired evidence record.
 * IRONCLAD RULE: Asking listings can NEVER be treated as completed transactions.
 */
export function validateProvenanceRecord(input: Omit<ProvenanceRecord, 'treatedAsCompletedTransaction'> & {
  treatedAsCompletedTransaction?: boolean;
}): ValidatedProvenanceResult {
  const violations: string[] = [];

  if (!input.sourceName || input.sourceName.trim().length < 2) {
    violations.push('Missing mandatory sourceName provenance.');
  }
  if (!input.collectionTimestampIso || Number.isNaN(Date.parse(input.collectionTimestampIso))) {
    violations.push('Invalid or missing collectionTimestampIso.');
  }
  if (!input.geographicCoverage || input.geographicCoverage.trim().length < 2) {
    violations.push('Missing mandatory geographicCoverage.');
  }

  let treatedAsCompletedTransaction = Boolean(input.treatedAsCompletedTransaction);
  if (input.dataClass === 'ASKING_LISTING' && treatedAsCompletedTransaction) {
    violations.push(
      'POLICY_VIOLATION: ASKING_LISTING records must NEVER be treated as completed registered transactions.'
    );
    treatedAsCompletedTransaction = false;
  }
  if (input.dataClass === 'JANTRI_CIRCLE_RATE' && treatedAsCompletedTransaction) {
    violations.push(
      'POLICY_VIOLATION: JANTRI_CIRCLE_RATE is a statutory floor benchmark, not a completed market transaction.'
    );
    treatedAsCompletedTransaction = false;
  }

  return {
    valid: violations.length === 0,
    record: {
      ...input,
      treatedAsCompletedTransaction,
    },
    policyViolations: violations,
  };
}

export function reliabilityWeight(tier: SourceReliabilityTier): number {
  switch (tier) {
    case 'TIER_1_OFFICIAL_REGISTRY':
      return 1.0;
    case 'TIER_2_AUDITED_DISCLOSURE':
      return 0.9;
    case 'TIER_3_INDEPENDENT_LAB_OR_INSPECTION':
      return 0.85;
    case 'TIER_4_DEVELOPER_DECLARED':
      return 0.45;
    case 'TIER_5_MARKET_LISTING_ASKING':
      return 0.35;
    case 'TIER_6_UNVERIFIED_OR_UNKNOWN':
      return 0.1;
  }
}
