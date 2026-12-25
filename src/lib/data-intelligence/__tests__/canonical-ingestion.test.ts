import { describe, expect, it, vi } from 'vitest';
import {
  fetchAvmEligibleTransactions,
  ingestCanonicalJantriBenchmark,
  ingestCanonicalSourceDocument,
  ingestCanonicalTransaction,
} from '../canonical-ingestion';
import { getCanonicalMarketEntityKind } from '@/lib/real-estate-intelligence/market-engine';

describe('Stage 2B Canonical Ingestion & Market-Engine Alignment', () => {
  it('classifies canonical market entities without conflating corridors or city macros', () => {
    expect(getCanonicalMarketEntityKind('ambli')).toBe('LOCALITY');
    expect(getCanonicalMarketEntityKind('sg-highway')).toBe('CORRIDOR');
    expect(getCanonicalMarketEntityKind('sanand')).toBe('INDUSTRIAL_BELT');
    expect(getCanonicalMarketEntityKind('gandhinagar')).toBe('CITY_MACRO');
  });

  it('upserts SourceDocument by retrievalSignature so identical checksums from different sources stay distinct', async () => {
    const upsert = vi.fn().mockImplementation(async ({ create }) => ({ id: 'doc-1', ...create }));
    const mockDb = { sourceDocument: { upsert } } as unknown as Parameters<typeof ingestCanonicalSourceDocument>[0];

    const sameHash = 'b'.repeat(64);
    await ingestCanonicalSourceDocument(mockDb, {
      sourceId: 'src-gujrera',
      title: 'Doc A',
      fileUrl: 'https://gujrera.gujarat.gov.in/a.pdf',
      fileName: 'a.pdf',
      checksumSha256: sameHash,
    });
    await ingestCanonicalSourceDocument(mockDb, {
      sourceId: 'src-garvi',
      title: 'Doc A Mirror',
      fileUrl: 'https://garvi.gujarat.gov.in/a.pdf',
      fileName: 'a.pdf',
      checksumSha256: sameHash,
    });

    expect(upsert).toHaveBeenCalledTimes(2);
    const sig1 = upsert.mock.calls[0][0].where.retrievalSignature;
    const sig2 = upsert.mock.calls[1][0].where.retrievalSignature;
    expect(sig1).not.toBe(sig2);
  });

  it('routes unresolved SRO transactions to NEEDS_HUMAN_REVIEW with null deedIdentityKey', async () => {
    const createTx = vi.fn().mockImplementation(async ({ data }) => ({ id: 'tx-unresolved', ...data }));
    const createAudit = vi.fn().mockResolvedValue({ id: 'audit-1' });
    const mockDb = {
      propertyTransaction: { create: createTx, findUnique: vi.fn() },
      evidenceAuditLog: { create: createAudit },
      $transaction: vi.fn().mockImplementation(async (fn) =>
        fn({ propertyTransaction: { create: createTx }, evidenceAuditLog: { create: createAudit } })
      ),
    } as unknown as Parameters<typeof ingestCanonicalTransaction>[0];

    const res = await ingestCanonicalTransaction(mockDb, {
      localityId: 'loc-1',
      sourceId: 'src-1',
      sroNameOrCode: 'Unrecognized SRO',
      deedNumber: '9912',
      registrationDate: new Date('2025-05-01T00:00:00Z'),
      bhk: 3,
      carpetAreaSqFt: 1500,
      transactedPriceLakhs: 120,
      totalPriceRupees: 12000000,
      pricePerSqFtCarpet: 8000,
      performedByUserId: 'admin-1',
    });

    expect(res.deedIdentityKey).toBeNull();
    expect(res.identityResolutionStatus).toBe('NEEDS_HUMAN_REVIEW');
    expect(createAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'FLAG' }),
      })
    );
  });

  it('links duplicate deeds via duplicateOfId without overwriting the canonical transaction', async () => {
    const findUnique = vi.fn().mockResolvedValue({ id: 'tx-canonical' });
    const createTx = vi.fn().mockImplementation(async ({ data }) => ({ id: 'tx-dup', ...data }));
    const createAudit = vi.fn().mockResolvedValue({ id: 'audit-dup' });
    const mockDb = {
      propertyTransaction: { findUnique, create: createTx },
      evidenceAuditLog: { create: createAudit },
      $transaction: vi.fn().mockImplementation(async (fn) =>
        fn({ propertyTransaction: { create: createTx }, evidenceAuditLog: { create: createAudit } })
      ),
    } as unknown as Parameters<typeof ingestCanonicalTransaction>[0];

    const res = await ingestCanonicalTransaction(mockDb, {
      localityId: 'loc-1',
      sourceId: 'src-2',
      sroNameOrCode: 'AHM-09',
      deedNumber: '004192',
      registrationDate: new Date('2025-05-01T00:00:00Z'),
      bhk: 3,
      carpetAreaSqFt: 1500,
      transactedPriceLakhs: 120,
      totalPriceRupees: 12000000,
      pricePerSqFtCarpet: 8000,
      performedByUserId: 'admin-1',
    });

    expect(res.duplicateOfId).toBe('tx-canonical');
    expect(res.verificationStatus).toBe('DUPLICATE');
    expect(res.deedIdentityKey).toBeNull();
  });

  it('closes prior Jantri edition expiryDate instead of overwriting historical editions', async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const create = vi.fn().mockImplementation(async ({ data }) => ({ id: 'j-new', ...data }));
    const mockDb = {
      $transaction: vi.fn().mockImplementation(async (fn) => fn({ jantriBenchmark: { updateMany, create } })),
    } as unknown as Parameters<typeof ingestCanonicalJantriBenchmark>[0];

    const effective = new Date('2025-04-01T00:00:00Z');
    const res = await ingestCanonicalJantriBenchmark(mockDb, {
      localityId: 'loc-ambli',
      sourceId: 'src-garvi',
      jantriEdition: '2025_26',
      effectiveDate: effective,
      residentialApartmentRateSqFt: 5200,
    });

    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(res.isStatutoryFloorOnly).toBe(true);
    expect(res.jantriEdition).toBe('2025_26');
  });

  it('excludes CITY_MACRO from direct AVM comps and resolves CORRIDOR via memberships', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const mockDb = {
      corridor: {
        findUnique: vi.fn().mockImplementation(async ({ where }) =>
          where.slug === 'sg-highway'
            ? { id: 'cor-1', memberships: [{ localityId: 'loc-thaltej' }, { localityId: 'loc-bodakdev' }] }
            : null
        ),
      },
      locality: {
        findUnique: vi.fn().mockImplementation(async ({ where }) =>
          where.slug === 'gandhinagar' ? { id: 'loc-gnr', entityKind: 'CITY_MACRO' } : null
        ),
      },
      propertyTransaction: { findMany },
    } as unknown as Parameters<typeof fetchAvmEligibleTransactions>[0];

    const macroRes = await fetchAvmEligibleTransactions(mockDb, { slug: 'gandhinagar' });
    expect(macroRes).toEqual([]);
    expect(findMany).not.toHaveBeenCalled();

    await fetchAvmEligibleTransactions(mockDb, { slug: 'sg-highway' });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isLatestVersion: true,
          duplicateOfId: null,
          localityId: { in: ['loc-thaltej', 'loc-bodakdev'] },
        }),
      })
    );
  });
});
