import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAnyRole } from '@/lib/auth/session';
import { buildRateLimitHeaders, checkRateLimitAsync } from '@/lib/real-estate-intelligence/rate-limit';
import { AVM_ASSET_READINESS_GATES, AVM_GOVERNANCE_NOTICE } from '@/lib/avm/types';

export async function GET() {
  let actor;
  try {
    actor = await requireAnyRole(['SUPER_ADMIN', 'FOUNDER', 'ADMIN']);
  } catch (err) {
    const status = err instanceof Error && err.name === 'AuthenticationError' ? 401 : 403;
    return NextResponse.json({ error: 'Admin authorization required.' }, { status });
  }

  const rl = await checkRateLimitAsync(`admin-avm-overview:${actor.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429, headers: buildRateLimitHeaders(rl) });
  }

  const [records, trainingRuns, modelVersions, driftAlerts] = await Promise.all([
    db.avmTrainingRecord.findMany({
      select: {
        assetCategory: true,
        city: true,
        localitySlug: true,
        priceType: true,
        verificationStatus: true,
        licensingStatus: true,
        mlTrainingConsent: true,
        isOutlier: true,
        collectionDate: true,
      },
    }),
    db.avmTrainingRun.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    db.avmModelVersion.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    db.avmDriftAlert.findMany({ orderBy: { createdAt: 'desc' }, take: 25 }),
  ]);

  let eligibleSaleCount = 0;
  let eligibleRentalCount = 0;
  let verifiedCount = 0;
  let unverifiedCount = 0;
  let outlierCount = 0;
  const byLocality: Record<string, number> = {};
  const byCategory: Record<string, number> = {};
  const byPriceType: Record<string, number> = {};
  let latestRefresh: Date | null = null;

  for (const r of records) {
    if (r.verificationStatus === 'VERIFIED') verifiedCount++;
    else unverifiedCount++;
    if (r.isOutlier) outlierCount++;

    const isEligibleBase =
      r.verificationStatus === 'VERIFIED' &&
      r.licensingStatus === 'AUTHORISED_FOR_ML' &&
      r.mlTrainingConsent &&
      !r.isOutlier;

    if (isEligibleBase && r.priceType === 'REGISTERED_TRANSACTION') eligibleSaleCount++;
    if (isEligibleBase && r.priceType === 'CONTRACTUAL_RENT') eligibleRentalCount++;

    byLocality[r.localitySlug] = (byLocality[r.localitySlug] ?? 0) + 1;
    byCategory[r.assetCategory] = (byCategory[r.assetCategory] ?? 0) + 1;
    byPriceType[r.priceType] = (byPriceType[r.priceType] ?? 0) + 1;

    if (!latestRefresh || r.collectionDate > latestRefresh) {
      latestRefresh = r.collectionDate;
    }
  }

  return NextResponse.json(
    {
      inventory: {
        totalRecords: records.length,
        eligibleSaleRecords: eligibleSaleCount,
        eligibleRentalRecords: eligibleRentalCount,
        verifiedCount,
        unverifiedCount,
        outlierCount,
        byLocality,
        byCategory,
        byPriceType,
        latestDataFreshnessIso: latestRefresh?.toISOString() ?? null,
      },
      readinessGates: AVM_ASSET_READINESS_GATES,
      trainingRuns,
      modelVersions,
      driftAlerts,
      governanceNotice: AVM_GOVERNANCE_NOTICE,
    },
    { headers: buildRateLimitHeaders(rl) }
  );
}
