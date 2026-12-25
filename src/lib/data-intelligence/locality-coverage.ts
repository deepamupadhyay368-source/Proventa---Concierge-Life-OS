import type { PrismaClient } from '@prisma/client';

export interface CanonicalLocalityCoverageRow {
  id: string;
  slug: string;
  name: string;
  city: string;
  zone: string | null;
  entityKind: string;
  corridors: Array<{ slug: string; name: string; isPrimaryCorridor: boolean }>;
  totalRecords: number;
  verifiedTx: number;
  avmEligibleTx: number;
  pendingTx: number;
  needsHumanReviewTx: number;
  duplicateTx: number;
  supersededTx: number;
  verifiedListings: number;
  pendingListings: number;
  verifiedJantri: number;
  activeJantriEdition: string | null;
  jantriIsStatutoryFloorOnly: boolean;
  projectCount: number;
  valuationReady: boolean;
  valuationEligibility: string;
  evidenceScore: number | null;
  gaps: string[];
}

export async function computeCanonicalLocalityCoverage(
  db: PrismaClient
): Promise<CanonicalLocalityCoverageRow[]> {
  const localities = await db.locality.findMany({
    where: { activeStatus: true },
    include: {
      corridorMemberships: {
        include: {
          corridor: { select: { slug: true, name: true } },
        },
      },
      projects: {
        select: { id: true },
      },
      transactions: {
        select: {
          id: true,
          verificationStatus: true,
          identityResolutionStatus: true,
          deedIdentityKey: true,
          duplicateOfId: true,
          isLatestVersion: true,
          recordKind: true,
        },
      },
      listings: {
        select: { id: true, verificationStatus: true },
      },
      jantriBenchmarks: {
        select: {
          id: true,
          verificationStatus: true,
          jantriEdition: true,
          expiryDate: true,
          isStatutoryFloorOnly: true,
          effectiveDate: true,
        },
        orderBy: { effectiveDate: 'desc' },
      },
    },
    orderBy: { name: 'asc' },
  });

  return localities.map((loc) => {
    const verifiedTx = loc.transactions.filter((t) => t.verificationStatus === 'VERIFIED').length;
    const avmEligibleTx =
      loc.entityKind === 'CITY_MACRO'
        ? 0
        : loc.transactions.filter(
            (t) =>
              t.verificationStatus === 'VERIFIED' &&
              t.isLatestVersion === true &&
              t.duplicateOfId === null &&
              t.deedIdentityKey !== null &&
              t.identityResolutionStatus === 'RESOLVED' &&
              t.recordKind === 'REGISTERED_DEED'
          ).length;

    const pendingTx = loc.transactions.filter((t) => t.verificationStatus === 'PENDING_VERIFICATION').length;
    const needsHumanReviewTx = loc.transactions.filter(
      (t) => t.identityResolutionStatus === 'NEEDS_HUMAN_REVIEW'
    ).length;
    const duplicateTx = loc.transactions.filter((t) => t.duplicateOfId !== null).length;
    const supersededTx = loc.transactions.filter((t) => t.isLatestVersion === false).length;

    const verifiedListings = loc.listings.filter((l) => l.verificationStatus === 'VERIFIED').length;
    const pendingListings = loc.listings.filter((l) => l.verificationStatus === 'PENDING_VERIFICATION').length;
    const verifiedJantri = loc.jantriBenchmarks.filter((j) => j.verificationStatus === 'VERIFIED').length;
    const activeJantri = loc.jantriBenchmarks.find((j) => j.expiryDate === null) ?? loc.jantriBenchmarks[0] ?? null;

    const totalRecords = loc.transactions.length + loc.listings.length + loc.jantriBenchmarks.length;

    const gaps: string[] = [];
    if (loc.entityKind === 'CITY_MACRO') {
      gaps.push('CITY_MACRO entity: excluded from direct neighborhood comparable pools');
    } else {
      if (avmEligibleTx < 3) {
        gaps.push(`AVM-eligible verified deeds: ${avmEligibleTx}/3 required`);
      }
      if (verifiedJantri === 0) gaps.push('No verified Jantri statutory floor');
      if (verifiedListings === 0 && avmEligibleTx === 0) gaps.push('No recent market observations');
      if (needsHumanReviewTx > 0) {
        gaps.push(`${needsHumanReviewTx} deed(s) pending SRO/identity human review`);
      }
    }

    return {
      id: loc.id,
      slug: loc.slug,
      name: loc.name,
      city: loc.city,
      zone: loc.zone,
      entityKind: loc.entityKind,
      corridors: loc.corridorMemberships.map((m) => ({
        slug: m.corridor.slug,
        name: m.corridor.name,
        isPrimaryCorridor: m.isPrimaryCorridor,
      })),
      totalRecords,
      verifiedTx,
      avmEligibleTx,
      pendingTx,
      needsHumanReviewTx,
      duplicateTx,
      supersededTx,
      verifiedListings,
      pendingListings,
      verifiedJantri,
      activeJantriEdition: activeJantri?.jantriEdition ?? null,
      jantriIsStatutoryFloorOnly: activeJantri?.isStatutoryFloorOnly ?? true,
      projectCount: loc.projects.length,
      valuationReady: loc.entityKind === 'CITY_MACRO' ? false : loc.valuationReady,
      valuationEligibility: loc.valuationEligibility,
      evidenceScore: loc.evidenceScore,
      gaps,
    };
  });
}
