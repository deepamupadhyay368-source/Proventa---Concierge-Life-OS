import { describe, expect, it, vi } from 'vitest';
import { ingestCanonicalTransaction } from '../canonical-ingestion';
import { AVM_ELIGIBLE_TRANSACTION_WHERE } from '../canonical-foundation';

const { mockFindMany, mockCheckEligibilityDb } = vi.hoisted(() => ({
  mockFindMany: vi.fn().mockResolvedValue([]),
  mockCheckEligibilityDb: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/db', () => ({
  db: {
    propertyTransaction: {
      findMany: mockFindMany,
    },
    propertyListing: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    valuationMethodologyVersion: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
  },
}));

import { checkEvidenceEligibility } from '@/lib/real-estate/eligibility';

describe('Stage 2B.1 Reliability & Actual Valuation Integration', () => {
  it('recovers from P2002 deedIdentityKey unique race and rethrows unrelated P2002 errors', async () => {
    const p2002Deed = Object.assign(new Error('Unique constraint failed'), {
      code: 'P2002',
      meta: { target: ['deedIdentityKey'] },
    });
    const p2002Other = Object.assign(new Error('Other unique constraint'), {
      code: 'P2002',
      meta: { target: ['externalReferenceId'] },
    });

    const dupCreate = vi.fn().mockImplementation(async ({ data }) => ({ id: 'tx-dup', ...data }));
    const dupAudit = vi.fn().mockResolvedValue({ id: 'audit-dup' });

    const mockDb = {
      propertyTransaction: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ id: 'tx-winner' }),
      },
      $transaction: vi
        .fn()
        .mockRejectedValueOnce(p2002Deed)
        .mockImplementationOnce(async (fn) =>
          fn({
            propertyTransaction: { create: dupCreate },
            evidenceAuditLog: { create: dupAudit },
          })
        )
        .mockRejectedValueOnce(p2002Other),
    } as unknown as Parameters<typeof ingestCanonicalTransaction>[0];

    const recovered = await ingestCanonicalTransaction(mockDb, {
      localityId: 'loc-1',
      sourceId: 'src-1',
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

    expect(recovered.duplicateOfId).toBe('tx-winner');
    expect(recovered.verificationStatus).toBe('DUPLICATE');

    await expect(
      ingestCanonicalTransaction(
        {
          propertyTransaction: { findUnique: vi.fn().mockResolvedValue(null) },
          $transaction: vi.fn().mockRejectedValueOnce(p2002Other),
        } as unknown as Parameters<typeof ingestCanonicalTransaction>[0],
        {
          localityId: 'loc-1',
          sourceId: 'src-1',
          sroNameOrCode: 'AHM-09',
          deedNumber: '004193',
          registrationDate: new Date('2025-05-01T00:00:00Z'),
          bhk: 3,
          carpetAreaSqFt: 1500,
          transactedPriceLakhs: 120,
          totalPriceRupees: 12000000,
          pricePerSqFtCarpet: 8000,
          performedByUserId: 'admin-1',
        }
      )
    ).rejects.toThrow('Other unique constraint');
  });

  it('enforces AVM_ELIGIBLE_TRANSACTION_WHERE and excludes CITY_MACRO in checkEvidenceEligibility', async () => {
    mockCheckEligibilityDb.mockClear();
    const res = await checkEvidenceEligibility('loc-ambli', 'APARTMENT');
    expect(res.eligible).toBe(false);
    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          ...AVM_ELIGIBLE_TRANSACTION_WHERE,
          localityId: 'loc-ambli',
          locality: { entityKind: { not: 'CITY_MACRO' } },
        }),
      })
    );
  });
});
