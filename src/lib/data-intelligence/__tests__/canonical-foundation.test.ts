import { describe, expect, it } from 'vitest';
import {
  AVM_ELIGIBLE_TRANSACTION_WHERE,
  buildDeedIdentityKey,
  buildSourceDocumentRetrievalSignature,
  CANONICAL_CORRIDORS,
  CANONICAL_LOCALITIES,
  resolveAuthoritativeSro,
  validateTransactionRevisionChain,
} from '../canonical-foundation';

describe('Stage 2A Canonical Data Foundation', () => {
  it('reconciles exact 18 canonical entries (17 locality/belt/macro + 1 corridor)', () => {
    expect(CANONICAL_LOCALITIES).toHaveLength(17);
    expect(CANONICAL_CORRIDORS).toHaveLength(1);
    expect(CANONICAL_LOCALITIES.length + CANONICAL_CORRIDORS.length).toBe(18);

    const localities = CANONICAL_LOCALITIES.filter((l) => l.entityKind === 'LOCALITY');
    const belts = CANONICAL_LOCALITIES.filter((l) => l.entityKind === 'INDUSTRIAL_BELT');
    const macros = CANONICAL_LOCALITIES.filter((l) => l.entityKind === 'CITY_MACRO');

    expect(localities).toHaveLength(14);
    expect(belts).toHaveLength(2);
    expect(macros).toHaveLength(1);
    expect(macros[0].slug).toBe('gandhinagar');
    expect(CANONICAL_CORRIDORS[0].slug).toBe('sg-highway');
  });

  it('normalizes authoritative SROs and builds deterministic deedIdentityKey', () => {
    expect(resolveAuthoritativeSro('SRO Bopal')?.sroCode).toBe('AHM-09');
    expect(resolveAuthoritativeSro('ahm-04')?.officeName).toContain('Paldi');

    const res = buildDeedIdentityKey({
      sroNameOrCode: 'Ahmedabad-9 (Bopal)',
      deedNumber: ' 004192 ',
      registrationYear: 2025,
    });

    expect(res).toEqual({
      deedIdentityKey: 'GJ:AHM-09:2025:004192',
      sroCode: 'AHM-09',
      normalizedDeedNumber: '004192',
      registrationYear: 2025,
      resolutionStatus: 'RESOLVED',
    });
  });

  it('routes unresolved SRO, missing deed number, or invalid year to NEEDS_HUMAN_REVIEW with null key', () => {
    const badSro = buildDeedIdentityKey({
      sroNameOrCode: 'Unknown Office',
      deedNumber: '1234',
      registrationYear: 2025,
    });
    expect(badSro.deedIdentityKey).toBeNull();
    expect(badSro.resolutionStatus).toBe('NEEDS_HUMAN_REVIEW');
    expect(badSro.reason).toBe('UNRESOLVED_SRO_OFFICE');

    const badDeed = buildDeedIdentityKey({
      sroNameOrCode: 'AHM-04',
      deedNumber: '',
      registrationYear: 2025,
    });
    expect(badDeed.deedIdentityKey).toBeNull();
    expect(badDeed.resolutionStatus).toBe('NEEDS_HUMAN_REVIEW');
    expect(badDeed.reason).toBe('MISSING_DEED_NUMBER');

    const badYear = buildDeedIdentityKey({
      sroNameOrCode: 'AHM-04',
      deedNumber: '1234',
      registrationYear: 1800,
    });
    expect(badYear.deedIdentityKey).toBeNull();
    expect(badYear.resolutionStatus).toBe('NEEDS_HUMAN_REVIEW');
    expect(badYear.reason).toBe('INVALID_REGISTRATION_YEAR');
  });

  it('detects revision self-references, cycles, and excessive depth', async () => {
    const selfRef = await validateTransactionRevisionChain('tx-1', 'tx-1', async () => null);
    expect(selfRef).toEqual({ valid: false, reason: 'SELF_REFERENCE' });

    const parents: Record<string, string | null> = {
      'tx-2': 'tx-1',
      'tx-1': 'tx-3',
      'tx-3': 'tx-2',
    };
    const cycle = await validateTransactionRevisionChain('tx-3', 'tx-2', async (id) => parents[id] ?? null);
    expect(cycle).toEqual({ valid: false, reason: 'REVISION_CYCLE_DETECTED' });

    const validChain = await validateTransactionRevisionChain(
      'tx-new',
      'tx-old',
      async (id) => (id === 'tx-old' ? 'tx-root' : null)
    );
    expect(validChain).toEqual({ valid: true, depth: 3 });
  });

  it('enforces latest-version, non-superseded, non-duplicate, resolved registered-deed filter for AVM', () => {
    expect(AVM_ELIGIBLE_TRANSACTION_WHERE).toEqual({
      isLatestVersion: true,
      supersededById: null,
      duplicateOfId: null,
      deedIdentityKey: { not: null },
      identityResolutionStatus: 'RESOLVED',
      recordKind: 'REGISTERED_DEED',
      verificationStatus: 'VERIFIED',
    });
  });

  it('preserves distinct SourceDocument provenance for identical checksumSha256 across sources/URLs', () => {
    const sameHash = 'a'.repeat(64);
    const sig1 = buildSourceDocumentRetrievalSignature({
      sourceId: 'src-gujrera',
      fileUrl: 'https://gujrera.gujarat.gov.in/doc1.pdf',
      checksumSha256: sameHash,
    });
    const sig2 = buildSourceDocumentRetrievalSignature({
      sourceId: 'src-igr',
      fileUrl: 'https://garvi.gujarat.gov.in/doc1.pdf',
      checksumSha256: sameHash,
    });
    const sig1Repeat = buildSourceDocumentRetrievalSignature({
      sourceId: 'src-gujrera',
      fileUrl: 'https://gujrera.gujarat.gov.in/doc1.pdf',
      checksumSha256: sameHash,
    });

    expect(sig1).not.toBe(sig2);
    expect(sig1).toBe(sig1Repeat);
  });
});
