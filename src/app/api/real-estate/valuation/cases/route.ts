import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import {
  buildRateLimitHeaders,
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';
import { standardiseMeasurement } from '@/lib/valuation-intelligence/unit-standardiser';
import { toJsonSafe } from '@/lib/valuation-intelligence/json-safe';

const createCaseSchema = z.object({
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
  propertySubtype: z.string().trim().max(120).optional().nullable(),
  valuationPurpose: z.enum([
    'MARKET_SALE',
    'PURCHASE_DECISION',
    'RENTAL_ASSESSMENT',
    'INVESTMENT_ANALYSIS',
    'DEVELOPMENT_FEASIBILITY',
    'PORTFOLIO_REVIEW',
    'INTERNAL_UNDERWRITING',
  ]),
  propertyTitle: z.string().trim().min(3).max(180),
  state: z.string().trim().default('Gujarat'),
  city: z.string().trim().default('Ahmedabad'),
  district: z.string().trim().optional().nullable(),
  locality: z.string().trim().min(2).max(120),
  microMarket: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  pincode: z.string().trim().max(10).optional().nullable(),
  surveyOrPlotNumber: z.string().trim().max(120).optional().nullable(),
  reraNumber: z.string().trim().max(120).optional().nullable(),
  linkedRiskInvestigationId: z.string().trim().optional().nullable(),
  areaSpec: z
    .object({
      areaDefinition: z.enum(['CARPET', 'BUILT_UP', 'SUPER_BUILT_UP', 'PLOT', 'LAND_RECORD']),
      originalValue: z.number().positive(),
      originalUnit: z.enum(['SQ_FT', 'SQ_M', 'SQ_YD', 'ACRE', 'HECTARE', 'BIGHA']),
      regionalVariant: z.enum(['GUJARAT_STANDARD_BIGHA', 'SAURASHTRA_BIGHA', 'GUJARAT_PUCCA_BIGHA']).optional().nullable(),
    })
    .refine(
      (spec) => spec.originalUnit !== 'BIGHA' || Boolean(spec.regionalVariant),
      { message: 'Explicit Gujarat regionalVariant is required when originalUnit is BIGHA; do not assume one universal Bigha.' }
    ),
  inputSnapshot: z.record(z.string(), z.unknown()).optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const rl = await checkRateLimitAsync(`val-case-list:${session.user.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429, headers: buildRateLimitHeaders(rl) });
  }

  const cases = await db.valuationCase.findMany({
    where: { ownerUserId: session.user.id },
    orderBy: { createdAt: 'desc' },
    include: {
      areaSpecs: true,
      _count: {
        select: {
          methodOutputs: true,
          documents: true,
          reconciliations: true,
          reviewerAmendments: true,
        },
      },
    },
  });

  return NextResponse.json({ cases: toJsonSafe(cases) });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimitAsync(`val-case-create:${session.user.id}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for valuation creation.' },
      { status: 429, headers: buildRateLimitHeaders(rl) }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = createCaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid valuation case payload.', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const stdArea = standardiseMeasurement({
    value: d.areaSpec.originalValue,
    unit: d.areaSpec.originalUnit,
    areaDefinition: d.areaSpec.areaDefinition,
    regionalVariant: d.areaSpec.regionalVariant,
  });

  const referenceCode = `PV-VAL-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

  const created = await db.valuationCase.create({
    data: {
      referenceCode,
      ownerUserId: session.user.id,
      linkedRiskInvestigationId: d.linkedRiskInvestigationId ?? null,
      assetCategory: d.assetCategory,
      propertySubtype: d.propertySubtype ?? null,
      valuationPurpose: d.valuationPurpose,
      propertyTitle: d.propertyTitle,
      state: d.state,
      city: d.city,
      district: d.district ?? null,
      locality: d.locality,
      microMarket: d.microMarket ?? null,
      address: d.address ?? null,
      pincode: d.pincode ?? null,
      surveyOrPlotNumber: d.surveyOrPlotNumber ?? null,
      reraNumber: d.reraNumber ?? null,
      inputSnapshotJson: (d.inputSnapshot ?? {}) as object,
      areaSpecs: {
        create: {
          areaDefinition: stdArea.areaDefinition,
          originalValue: stdArea.originalValue,
          originalUnit: stdArea.originalUnit,
          regionalVariant: stdArea.regionalVariant,
          conversionFactorSqM: stdArea.conversionFactorSqM,
          standardisedSqM: stdArea.standardisedSqM,
          standardisedSqFt: stdArea.standardisedSqFt,
          conversionNotes: stdArea.conversionNotes,
        },
      },
    },
    include: { areaSpecs: true },
  });

  await db.valuationAuditEvent.create({
    data: {
      caseId: created.id,
      actorUserId: session.user.id,
      action: 'CASE_CREATED',
      ipAddress: getClientIpFromHeaders(req.headers),
      metadataJson: {
        referenceCode,
        assetCategory: d.assetCategory,
        valuationPurpose: d.valuationPurpose,
        standardisedSqFt: stdArea.standardisedSqFt,
      },
    },
  });

  return NextResponse.json({ valuationCase: toJsonSafe(created) }, { status: 201 });
}
