import { describe, expect, it, vi } from 'vitest';
import { computeCanonicalLocalityCoverage } from '../locality-coverage';
import {
  ingestGujaratJantriSchedule,
  resolveAndIngestRegisteredDeedBatch,
} from '../gujarat-ingestion-pipeline';

describe('Stage 2C Workflow, Gujarat Ingestion & Coverage Intelligence', () => {
  it('computes AVM-eligible deed counts, corridor memberships, and CITY_MACRO exclusion', async () => {
    const mockDb = {
      locality: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'loc-thaltej',
            slug: 'thaltej',
            name: 'Thaltej',
            city: 'Ahmedabad',
            zone: 'West',
            entityKind: 'LOCALITY',
            valuationReady: false,
            valuationEligibility: 'INSUFFICIENT_DATA',
            evidenceScore: 0.4,
            corridorMemberships: [
              { isPrimaryCorridor: true, corridor: { slug: 'sg-highway', name: 'SG Highway' } },
            ],
            projects: [{ id: 'p-1' }],
            transactions: [
              {
                id: 'tx-eligible',
                verificationStatus: 'VERIFIED',
                identityResolutionStatus: 'RESOLVED',
                deedIdentityKey: 'GJ:AHM-03:2025:1001',
                duplicateOfId: null,
                isLatestVersion: true,
                recordKind: 'REGISTERED_DEED',
              },
              {
                id: 'tx-dup',
                verificationStatus: 'VERIFIED',
                identityResolutionStatus: 'RESOLVED',
                deedIdentityKey: null,
                duplicateOfId: 'tx-eligible',
                isLatestVersion: true,
                recordKind: 'REGISTERED_DEED',
              },
              {
                id: 'tx-superseded',
                verificationStatus: 'VERIFIED',
                identityResolutionStatus: 'RESOLVED',
                deedIdentityKey: 'GJ:AHM-03:2025:1002',
                duplicateOfId: null,
                isLatestVersion: false,
                recordKind: 'REGISTERED_DEED',
              },
              {
                id: 'tx-review',
                verificationStatus: 'PENDING_VERIFICATION',
                identityResolutionStatus: 'NEEDS_HUMAN_REVIEW',
                deedIdentityKey: null,
                duplicateOfId: null,
                isLatestVersion: true,
                recordKind: 'REGISTERED_DEED',
              },
            ],
            listings: [],
            jantriBenchmarks: [
              {
                id: 'j-1',
                verificationStatus: 'VERIFIED',
                jantriEdition: '2024_25',
                expiryDate: null,
                isStatutoryFloorOnly: true,
                effectiveDate: new Date('2024-04-01T00:00:00Z'),
              },
            ],
          },
          {
            id: 'loc-gnr',
            slug: 'gandhinagar',
            name: 'Gandhinagar',
            city: 'Gandhinagar',
            zone: 'Macro',
            entityKind: 'CITY_MACRO',
            valuationReady: true,
            valuationEligibility: 'INSUFFICIENT_DATA',
            evidenceScore: null,
            corridorMemberships: [],
            projects: [],
            transactions: [
              {
                id: 'tx-macro',
                verificationStatus: 'VERIFIED',
                identityResolutionStatus: 'RESOLVED',
                deedIdentityKey: 'GJ:GND-01:2025:55',
                duplicateOfId: null,
                isLatestVersion: true,
                recordKind: 'REGISTERED_DEED',
              },
            ],
            listings: [],
            jantriBenchmarks: [],
          },
        ]),
      },
    } as unknown as Parameters<typeof computeCanonicalLocalityCoverage>[0];

    const rows = await computeCanonicalLocalityCoverage(mockDb);
    const thaltej = rows.find((r) => r.slug === 'thaltej')!;
    const gnr = rows.find((r) => r.slug === 'gandhinagar')!;

    expect(thaltej.verifiedTx).toBe(3);
    expect(thaltej.avmEligibleTx).toBe(1);
    expect(thaltej.duplicateTx).toBe(1);
    expect(thaltej.supersededTx).toBe(1);
    expect(thaltej.needsHumanReviewTx).toBe(1);
    expect(thaltej.corridors).toEqual([{ slug: 'sg-highway', name: 'SG Highway', isPrimaryCorridor: true }]);
    expect(thaltej.activeJantriEdition).toBe('2024_25');
    expect(thaltej.jantriIsStatutoryFloorOnly).toBe(true);

    expect(gnr.avmEligibleTx).toBe(0);
    expect(gnr.valuationReady).toBe(false);
    expect(gnr.gaps[0]).toContain('CITY_MACRO');
  });

  it('ingests Gujarat Jantri schedule with SourceDocument provenance and statutory-floor flag', async () => {
    const upsertDoc = vi.fn().mockResolvedValue({ id: 'doc-jantri-1' });
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    const createJantri = vi.fn().mockImplementation(async ({ data }) => ({ id: 'jb-1', ...data }));

    const mockDb = {
      sourceDocument: { upsert: upsertDoc },
      $transaction: vi.fn().mockImplementation(async (fn) =>
        fn({ jantriBenchmark: { updateMany, create: createJantri } })
      ),
    } as unknown as Parameters<typeof ingestGujaratJantriSchedule>[0];

    const res = await ingestGujaratJantriSchedule(mockDb, [
      {
        localityId: 'loc-ambli',
        sourceId: 'src-garvi',
        jantriEdition: '2024_25',
        effectiveDate: new Date('2024-04-01T00:00:00Z'),
        residentialApartmentRateSqFt: 4800,
        documentTitle: 'GR Jantri 2024',
        documentUrl: 'https://garvi.gujarat.gov.in/jantri-2024.pdf',
        documentSha256: 'c'.repeat(64),
      },
    ]);

    expect(res.ingestedCount).toBe(1);
    expect(upsertDoc).toHaveBeenCalledTimes(1);
    expect(createJantri).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          sourceDocumentId: 'doc-jantri-1',
          isStatutoryFloorOnly: true,
        }),
      })
    );
  });

  it('classifies registered deed batches into resolved, human-review, and duplicate counts', async () => {
    const mockDb = {
      propertyTransaction: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ id: 'tx-1' }),
      },
      $transaction: vi.fn().mockImplementation(async (fn) =>
        fn({
          propertyTransaction: {
            create: vi.fn().mockImplementation(async ({ data }) => ({ id: 'tx-gen', ...data })),
          },
          evidenceAuditLog: {
            create: vi.fn().mockResolvedValue({ id: 'audit-gen' }),
          },
        })
      ),
    } as unknown as Parameters<typeof resolveAndIngestRegisteredDeedBatch>[0];

    const summary = await resolveAndIngestRegisteredDeedBatch(mockDb, [
      {
        localityId: 'loc-1',
        sourceId: 'src-1',
        sroNameOrCode: 'AHM-09',
        deedNumber: '101',
        registrationDate: new Date('2025-01-10T00:00:00Z'),
        bhk: 3,
        carpetAreaSqFt: 1400,
        transactedPriceLakhs: 100,
        totalPriceRupees: 10000000,
        pricePerSqFtCarpet: 7142,
        performedByUserId: 'admin-1',
      },
      {
        localityId: 'loc-1',
        sourceId: 'src-1',
        sroNameOrCode: 'AHM-09',
        deedNumber: '101',
        registrationDate: new Date('2025-01-10T00:00:00Z'),
        bhk: 3,
        carpetAreaSqFt: 1400,
        transactedPriceLakhs: 100,
        totalPriceRupees: 10000000,
        pricePerSqFtCarpet: 7142,
        performedByUserId: 'admin-1',
      },
      {
        localityId: 'loc-1',
        sourceId: 'src-1',
        sroNameOrCode: 'Unknown SRO',
        deedNumber: '102',
        registrationDate: new Date('2025-01-10T00:00:00Z'),
        bhk: 2,
        carpetAreaSqFt: 1000,
        transactedPriceLakhs: 70,
        totalPriceRupees: 7000000,
        pricePerSqFtCarpet: 7000,
        performedByUserId: 'admin-1',
      },
    ]);

    expect(summary).toEqual({
      total: 3,
      resolvedCount: 1,
      needsHumanReviewCount: 1,
      duplicateCount: 1,
      errorCount: 0,
      errors: [],
    });
  });
});
