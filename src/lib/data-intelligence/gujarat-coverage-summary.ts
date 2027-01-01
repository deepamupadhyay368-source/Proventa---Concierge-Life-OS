/**
 * PROVENTA — Master 5.14: Enriched Gujarat Data Coverage Summary
 *
 * Reuses computeCanonicalLocalityCoverage() and augments it with:
 *   - SRO office coverage
 *   - Corridor coverage
 *   - Jantri coverage by property category
 *   - GujRERA Stage E.1 table coverage
 *   - Source freshness (>180 days flagged stale)
 *   - Rejected & duplicate record counts
 *   - Sanand & Changodar planned industrial-market tracking
 */

import type { PrismaClient } from '@prisma/client';
import { computeCanonicalLocalityCoverage } from './locality-coverage';

export const PLANNED_INDUSTRIAL_SLUGS = ['sanand', 'changodar'] as const;
export const PRIORITY_RESIDENTIAL_SLUGS = ['south-bopal', 'shela', 'gota', 'science-city'] as const;

export interface GujaratPlatformCoverageSummary {
  generatedAtIso: string;
  localitiesTotal: number;
  ahmedabadLocalities: number;
  gandhinagarLocalities: number;
  industrialBeltsConfigured: string[];
  corridorsTotal: number;
  sroOfficesTotal: number;
  sroOfficesByDistrict: Record<string, number>;
  transactions: {
    verified: number;
    avmEligible: number;
    pending: number;
    needsHumanReview: number;
    duplicate: number;
    rejected: number;
    superseded: number;
  };
  jantriByCategory: {
    totalBenchmarks: number;
    residentialApartment: number;
    residentialLand: number;
    commercialShop: number;
    commercialOffice: number;
    industrial: number;
  };
  gujrera: {
    sourcesRegistered: number;
    importBatchesTotal: number;
    disclosuresTotal: number;
    developerSnapshotsTotal: number;
    restrictedSources: number;
  };
  sourceFreshness: {
    totalSources: number;
    approvedSources: number;
    oldestVerifiedDate: string | null;
    newestVerifiedDate: string | null;
    staleSourcesOver180Days: number;
  };
  valuationSufficiency: {
    eligibleLocalities: number;
    calibrationLocalities: number;
    insufficientLocalities: number;
  };
}

export async function computeGujaratPlatformCoverage(db: PrismaClient): Promise<{
  localities: Awaited<ReturnType<typeof computeCanonicalLocalityCoverage>>;
  platformSummary: GujaratPlatformCoverageSummary;
}> {
  const localities = await computeCanonicalLocalityCoverage(db);

  const [
    corridorsTotal,
    sroRows,
    rejectedTxCount,
    jantriRows,
    dataSources,
    gujreraSources,
    gujreraBatches,
    gujreraDisclosures,
    gujreraDevSnaps,
  ] = await Promise.all([
    db.corridor.count(),
    db.sroOffice.findMany({ where: { activeStatus: true }, select: { district: true } }),
    db.propertyTransaction.count({ where: { verificationStatus: 'REJECTED' } }),
    db.jantriBenchmark.findMany({
      select: {
        residentialApartmentRateSqFt: true,
        residentialLandRateSqMeter: true,
        commercialShopRateSqFt: true,
        commercialOfficeRateSqFt: true,
        industrialRateSqFt: true,
      },
    }),
    db.dataSource.findMany({
      select: { isApproved: true, lastVerifiedDate: true, lastSuccessfulCollection: true },
    }),
    db.gujReraSourceRegistry.findMany({ select: { rightsClassification: true } }).catch(() => []),
    db.gujReraImportBatch.count().catch(() => 0),
    db.gujReraProjectDisclosure.count().catch(() => 0),
    db.gujReraDeveloperSnapshot.count().catch(() => 0),
  ]);

  const sroByDistrict: Record<string, number> = {};
  for (const s of sroRows) {
    const key = s.district || 'Unknown';
    sroByDistrict[key] = (sroByDistrict[key] ?? 0) + 1;
  }

  const nowMs = Date.now();
  const staleCutoffMs = nowMs - 180 * 24 * 60 * 60 * 1000;
  const verifiedDates = dataSources
    .map((d) => d.lastVerifiedDate ?? d.lastSuccessfulCollection)
    .filter((d): d is Date => Boolean(d))
    .sort((a, b) => a.getTime() - b.getTime());

  const staleSourcesOver180Days = dataSources.filter((d) => {
    const ref = d.lastVerifiedDate ?? d.lastSuccessfulCollection;
    return !ref || ref.getTime() < staleCutoffMs;
  }).length;

  const platformSummary: GujaratPlatformCoverageSummary = {
    generatedAtIso: new Date().toISOString(),
    localitiesTotal: localities.length,
    ahmedabadLocalities: localities.filter((l) => l.city.toLowerCase() === 'ahmedabad').length,
    gandhinagarLocalities: localities.filter((l) => l.city.toLowerCase() === 'gandhinagar').length,
    industrialBeltsConfigured: localities
      .filter((l) => l.entityKind === 'INDUSTRIAL_BELT' || (PLANNED_INDUSTRIAL_SLUGS as readonly string[]).includes(l.slug))
      .map((l) => l.slug),
    corridorsTotal,
    sroOfficesTotal: sroRows.length,
    sroOfficesByDistrict: sroByDistrict,
    transactions: {
      verified: localities.reduce((s, l) => s + l.verifiedTx, 0),
      avmEligible: localities.reduce((s, l) => s + l.avmEligibleTx, 0),
      pending: localities.reduce((s, l) => s + l.pendingTx, 0),
      needsHumanReview: localities.reduce((s, l) => s + l.needsHumanReviewTx, 0),
      duplicate: localities.reduce((s, l) => s + l.duplicateTx, 0),
      rejected: rejectedTxCount,
      superseded: localities.reduce((s, l) => s + l.supersededTx, 0),
    },
    jantriByCategory: {
      totalBenchmarks: jantriRows.length,
      residentialApartment: jantriRows.filter((j) => Number(j.residentialApartmentRateSqFt ?? 0) > 0).length,
      residentialLand: jantriRows.filter((j) => Number(j.residentialLandRateSqMeter ?? 0) > 0).length,
      commercialShop: jantriRows.filter((j) => Number(j.commercialShopRateSqFt ?? 0) > 0).length,
      commercialOffice: jantriRows.filter((j) => Number(j.commercialOfficeRateSqFt ?? 0) > 0).length,
      industrial: jantriRows.filter((j) => Number(j.industrialRateSqFt ?? 0) > 0).length,
    },
    gujrera: {
      sourcesRegistered: gujreraSources.length,
      importBatchesTotal: gujreraBatches,
      disclosuresTotal: gujreraDisclosures,
      developerSnapshotsTotal: gujreraDevSnaps,
      restrictedSources: gujreraSources.filter(
        (s) => s.rightsClassification === 'RESTRICTED' || s.rightsClassification === 'UNKNOWN'
      ).length,
    },
    sourceFreshness: {
      totalSources: dataSources.length,
      approvedSources: dataSources.filter((d) => d.isApproved).length,
      oldestVerifiedDate: verifiedDates[0]?.toISOString() ?? null,
      newestVerifiedDate: verifiedDates[verifiedDates.length - 1]?.toISOString() ?? null,
      staleSourcesOver180Days,
    },
    valuationSufficiency: {
      eligibleLocalities: localities.filter((l) => l.valuationEligibility === 'VERIFIED_VALUATION_ELIGIBLE').length,
      calibrationLocalities: localities.filter((l) => l.valuationEligibility === 'PRELIMINARY_CALIBRATION').length,
      insufficientLocalities: localities.filter((l) => l.valuationEligibility === 'INSUFFICIENT_DATA').length,
    },
  };

  return { localities, platformSummary };
}
