import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireAnyRole } from '@/lib/auth/session';
import { buildRateLimitHeaders, checkRateLimitAsync } from '@/lib/real-estate-intelligence/rate-limit';
import { executeWalkForwardTrainingRun } from '@/lib/avm/training-runner';
import type { AvmCleanRecord } from '@/lib/avm/data-pipeline';
import type { AvmAssetCategory, AvmLicensingStatus, AvmPriceType, AvmVerificationStatus } from '@/lib/avm/types';

const trainSchema = z.object({
  assetCategory: z.enum([
    'RESIDENTIAL_APARTMENT', 'VILLA_INDEPENDENT_HOUSE', 'COMMERCIAL_OFFICE', 'RETAIL',
    'INDUSTRIAL_BUILDING', 'WAREHOUSE_LOGISTICS', 'INDUSTRIAL_PLOT', 'VACANT_URBAN_LAND',
    'AGRICULTURAL_LAND', 'DEVELOPMENT_LAND', 'SPECIALISED_ASSET',
  ]),
  city: z.string().trim().default('Ahmedabad'),
  lambda: z.number().positive().max(100).default(1.0),
});

export async function POST(req: NextRequest) {
  let actor;
  try {
    actor = await requireAnyRole(['SUPER_ADMIN', 'FOUNDER', 'ADMIN']);
  } catch (err) {
    const status = err instanceof Error && err.name === 'AuthenticationError' ? 401 : 403;
    return NextResponse.json({ error: 'Admin authorization required.' }, { status });
  }

  const rl = await checkRateLimitAsync(`admin-avm-train:${actor.id}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429, headers: buildRateLimitHeaders(rl) });
  }

  const body = await req.json().catch(() => null);
  const parsed = trainSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid training request.' }, { status: 400 });
  }

  const dbRows = await db.avmTrainingRecord.findMany({
    where: { assetCategory: parsed.data.assetCategory, city: parsed.data.city },
  });

  const cleanRecords: AvmCleanRecord[] = dbRows.map((r) => ({
    id: r.id,
    canonicalPropertyHash: r.canonicalPropertyHash,
    assetCategory: r.assetCategory as AvmAssetCategory,
    priceType: r.priceType as AvmPriceType,
    city: r.city,
    localitySlug: r.localitySlug,
    areaSqFt: r.carpetAreaSqFt || r.builtUpAreaSqFt || r.plotAreaSqFt || r.originalAreaValue,
    areaDefinition: r.areaDefinition,
    bhk: r.bhk,
    floorNo: r.floorNo,
    totalFloors: r.totalFloors,
    propertyAgeYears: r.propertyAgeYears,
    parkingCount: r.parkingCount,
    totalAmountRupees: Number(r.totalAmountPaise) / 100,
    unitRatePerSqFtRupees: Number(r.unitRatePaise) / 100,
    jantriReferenceRupees: r.jantriReferencePaise ? Number(r.jantriReferencePaise) / 100 : null,
    effectiveDateIso: r.effectiveDate.toISOString(),
    sourceId: r.sourceId,
    verificationStatus: r.verificationStatus as AvmVerificationStatus,
    licensingStatus: r.licensingStatus as AvmLicensingStatus,
    mlTrainingConsent: r.mlTrainingConsent,
    dataQualityScore: r.dataQualityScore,
    isOutlier: r.isOutlier,
    outlierReason: r.outlierReason,
  }));

  const runResult = executeWalkForwardTrainingRun({
    assetCategory: parsed.data.assetCategory as AvmAssetCategory,
    city: parsed.data.city,
    records: cleanRecords,
    lambda: parsed.data.lambda,
  });

  const savedRun = await db.avmTrainingRun.create({
    data: {
      triggeredByUserId: actor.id,
      assetCategory: runResult.assetCategory,
      city: runResult.city,
      modelFamily: runResult.modelFamily,
      datasetSnapshotSha256: runResult.datasetSnapshotSha256,
      codeGitSha: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local',
      hyperparamsJson: { lambda: parsed.data.lambda },
      temporalCutoffDate: new Date(runResult.temporalCutoffDateIso),
      trainCount: runResult.trainCount,
      valCount: runResult.valCount,
      testCount: runResult.testCount,
      mdapePct: runResult.mdapePct,
      mpePct: runResult.mpePct,
      within10Pct: runResult.within10Pct,
      within20Pct: runResult.within20Pct,
      coverage80Pct: runResult.coverage80Pct,
      coverage90Pct: runResult.coverage90Pct,
      metricsByLocalityJson: runResult.metricsByLocality as object,
      metricsByPriceBandJson: runResult.metricsByPriceBand as object,
      readinessPassed: runResult.readinessPassed,
      readinessNotes: runResult.readinessNotes,
      status: runResult.status,
    },
  });

  let modelVersion = null;
  if (runResult.artifact && runResult.artifactSha256) {
    const modelCode = `avm-${parsed.data.assetCategory.toLowerCase()}-${parsed.data.city.toLowerCase()}`;
    const version = `v${Date.now()}`;
    modelVersion = await db.avmModelVersion.create({
      data: {
        trainingRunId: savedRun.id,
        modelCode,
        version,
        assetCategory: runResult.assetCategory,
        city: runResult.city,
        modelFamily: runResult.modelFamily,
        artifactSha256: runResult.artifactSha256,
        parametersJson: runResult.artifact as unknown as object,
        isChampion: false, // NEVER auto-promotes; always enters SHADOW mode
        status: 'SHADOW',
      },
    });
  }

  return NextResponse.json(
    { trainingRun: savedRun, modelVersion },
    { status: 201, headers: buildRateLimitHeaders(rl) }
  );
}
