import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import {
  buildRateLimitHeaders,
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';
import { runWalkForwardBacktest, type BacktestSampleRecord } from '@/lib/valuation-intelligence/backtest-engine';
import { toJsonSafe } from '@/lib/valuation-intelligence/json-safe';
import type { AssetCategory } from '@/lib/valuation-intelligence/types';

const backtestSchema = z.object({
  assetCategory: z.enum([
    'RESIDENTIAL_APARTMENT',
    'VILLA_INDEPENDENT_HOUSE',
    'COMMERCIAL_OFFICE',
    'RETAIL',
    'INDUSTRIAL_BUILDING',
    'WAREHOUSE_LOGISTICS',
    'INDUSTRIAL_PLOT',
    'VACANT_URBAN_LAND',
    'AGRICULTURAL_LAND',
    'DEVELOPMENT_LAND',
    'SPECIALISED_ASSET',
  ]),
  city: z.string().trim().min(2),
  asOfCutoffDate: z
    .string()
    .trim()
    .min(1)
    .refine((v) => Number.isFinite(new Date(v).getTime()), {
      message: 'asOfCutoffDate must be a valid ISO date string.',
    }),
  historicalRecords: z
    .array(
      z.object({
        id: z.string().min(1),
        deedId: z.string().trim().optional().nullable(),
        label: z.string().min(1),
        assetCategory: z.string(),
        city: z.string(),
        locality: z.string(),
        localityEntityKind: z.enum(['LOCALITY', 'INDUSTRIAL_BELT', 'CITY_MACRO', 'CORRIDOR']).optional().nullable(),
        transactionDate: z.string(),
        transactionValueRupees: z.number().positive(),
        areaSqFt: z.number().positive(),
        areaDefinition: z.enum(['CARPET', 'BUILT_UP', 'SUPER_BUILT_UP', 'PLOT', 'LAND_RECORD']),
        configuration: z.string().optional().nullable(),
        floor: z.number().int().optional().nullable(),
        buildingAgeYears: z.number().nonnegative().optional().nullable(),
        constructionQuality: z.enum(['ECONOMY', 'STANDARD', 'PREMIUM']).optional().nullable(),
        condition: z.enum(['EXCELLENT', 'GOOD', 'AVERAGE', 'NEEDS_RENOVATION']).optional().nullable(),
        frontageFt: z.number().positive().optional().nullable(),
        roadWidthMeters: z.number().positive().optional().nullable(),
        clearHeightFt: z.number().positive().optional().nullable(),
        evidenceSource: z.string(),
        evidenceClassification: z.enum([
          'OFFICIAL_VERIFIED_RECORD',
          'OFFICIAL_GUIDANCE_DATA',
          'VERIFIED_TRANSACTION',
          'LICENSED_THIRD_PARTY_DATA',
          'PUBLIC_MARKET_LISTING',
          'USER_PROVIDED_DOCUMENT',
          'ESTIMATED_MODEL_DERIVED',
        ]),
        verificationStatus: z.enum([
          'VERIFIED_REGISTERED',
          'VERIFIED_PROFESSIONAL',
          'USER_DOCUMENT',
          'ASKING_LISTING',
        ]),
        identityResolutionStatus: z.enum(['RESOLVED', 'NEEDS_HUMAN_REVIEW', 'UNRESOLVED']).optional().nullable(),
        duplicateOfId: z.string().trim().optional().nullable(),
        amendedFromId: z.string().trim().optional().nullable(),
        supersededById: z.string().trim().optional().nullable(),
        isLatestVersion: z.boolean().optional().nullable(),
      })
    )
    .min(2),
});

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const rl = await checkRateLimitAsync(`val-backtest:${session.user.id}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429, headers: buildRateLimitHeaders(rl) });
  }

  const body = await req.json().catch(() => null);
  const parsed = backtestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid backtest payload.', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const result = runWalkForwardBacktest({
    assetCategory: d.assetCategory as AssetCategory,
    city: d.city,
    asOfCutoffDate: new Date(d.asOfCutoffDate),
    historicalRecords: d.historicalRecords as BacktestSampleRecord[],
    dataOrigin: 'CALLER_SUPPLIED',
  });

  if (result.status === 'INSUFFICIENT_DATA' || result.sampleCount === 0) {
    return NextResponse.json(
      {
        error: 'INSUFFICIENT_DATA: No out-of-sample verified predictions could be evaluated; run was not persisted.',
        details: toJsonSafe(result),
      },
      { status: 422 }
    );
  }

  const saved = await db.valuationBacktestRun.create({
    data: {
      runByUserId: session.user.id,
      assetCategory: result.assetCategory,
      city: result.city,
      methodology: result.methodology,
      asOfCutoffDate: new Date(result.asOfCutoffDateIso),
      sampleCount: result.sampleCount,
      mdapePct: result.mdapePct,
      maePaise: result.maePaise,
      intervalCoverage80Pct: result.intervalCoverage80Pct,
      intervalCoverage90Pct: result.intervalCoverage90Pct,
      segmentedMetricsJson: result.segmentedMetrics as unknown as object,
      antiLeakageVerified: result.antiLeakageVerified,
    },
  });

  await db.valuationAuditEvent.create({
    data: {
      caseId: null,
      actorUserId: session.user.id,
      action: 'BACKTEST_RUN',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: {
        backtestId: saved.id,
        assetCategory: result.assetCategory,
        sampleCount: result.sampleCount,
        mdapePct: result.mdapePct,
      },
    },
  });

  return NextResponse.json({ backtestRun: toJsonSafe(saved), details: toJsonSafe(result) }, { status: 201 });
}
