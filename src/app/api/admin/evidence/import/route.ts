import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { importEvidenceCsv } from '@/lib/real-estate/evidence-service';
import {
  ingestGujaratJantriSchedule,
  resolveAndIngestRegisteredDeedBatch,
} from '@/lib/data-intelligence/gujarat-ingestion-pipeline';

const gujaratJantriItemSchema = z.object({
  localityId: z.string().min(1),
  jantriEdition: z.string().min(1),
  effectiveDate: z.string().datetime().or(z.string().min(8)),
  tpSchemeNo: z.string().nullable().optional(),
  finalPlotNo: z.string().nullable().optional(),
  surveyNumber: z.string().nullable().optional(),
  subDistrict: z.string().nullable().optional(),
  villageName: z.string().nullable().optional(),
  zone: z.string().nullable().optional(),
  landUseCategory: z.enum(['RESIDENTIAL', 'COMMERCIAL', 'INDUSTRIAL', 'AGRICULTURAL', 'MIXED']).optional(),
  residentialLandRateSqMeter: z.number().positive().nullable().optional(),
  residentialApartmentRateSqFt: z.number().positive(),
  commercialShopRateSqFt: z.number().positive().nullable().optional(),
  commercialOfficeRateSqFt: z.number().positive().nullable().optional(),
  industrialRateSqFt: z.number().positive().nullable().optional(),
  sourceReference: z.string().nullable().optional(),
  documentTitle: z.string().min(1),
  documentUrl: z.string().url(),
  documentSha256: z.string().min(16).nullable().optional(),
});

const gujaratDeedItemSchema = z.object({
  localityId: z.string().min(1),
  sourceDocumentId: z.string().nullable().optional(),
  projectId: z.string().nullable().optional(),
  sroNameOrCode: z.string().nullable().optional(),
  deedNumber: z.string().nullable().optional(),
  registrationDate: z.string().datetime().or(z.string().min(8)),
  bhk: z.number().nonnegative(),
  carpetAreaSqFt: z.number().positive(),
  builtUpAreaSqFt: z.number().positive().nullable().optional(),
  floor: z.number().int().nullable().optional(),
  totalFloors: z.number().int().nullable().optional(),
  transactedPriceLakhs: z.number().positive(),
  totalPriceRupees: z.number().positive(),
  pricePerSqFtCarpet: z.number().positive(),
  isAmendment: z.boolean().optional(),
  amendedFromId: z.string().nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: 'Authentication required', code: 'UNAUTHORIZED' },
        { status: 401 }
      );
    }

    const userRoles = (session.user.roles as string[]) || [];
    const isAuthorized = userRoles.some((r) =>
      ['SUPER_ADMIN', 'ADMIN', 'FOUNDER', 'MODERATOR'].includes(r)
    );

    if (!isAuthorized) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Admin privileges required', code: 'FORBIDDEN' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { entityType, csvText, sourceId, sourceDocumentId, items } = body;

    if (!sourceId || typeof sourceId !== 'string') {
      return NextResponse.json(
        { success: false, error: 'sourceId is required to preserve provenance' },
        { status: 400 }
      );
    }

    if (entityType === 'GUJARAT_JANTRI') {
      const parsedItems = z.array(gujaratJantriItemSchema).min(1).max(200).safeParse(items);
      if (!parsedItems.success) {
        return NextResponse.json(
          { success: false, error: 'Invalid GUJARAT_JANTRI items payload', issues: parsedItems.error.issues },
          { status: 400 }
        );
      }
      const result = await ingestGujaratJantriSchedule(
        db,
        parsedItems.data.map((item) => ({
          ...item,
          sourceId,
          effectiveDate: new Date(item.effectiveDate),
        }))
      );
      return NextResponse.json({ success: true, data: result });
    }

    if (entityType === 'GUJARAT_REGISTERED_DEEDS') {
      const parsedItems = z.array(gujaratDeedItemSchema).min(1).max(500).safeParse(items);
      if (!parsedItems.success) {
        return NextResponse.json(
          { success: false, error: 'Invalid GUJARAT_REGISTERED_DEEDS items payload', issues: parsedItems.error.issues },
          { status: 400 }
        );
      }
      const result = await resolveAndIngestRegisteredDeedBatch(
        db,
        parsedItems.data.map((item) => ({
          ...item,
          sourceId,
          registrationDate: new Date(item.registrationDate),
          performedByUserId: session.user.id,
        }))
      );
      return NextResponse.json({ success: result.errorCount === 0, data: result });
    }

    if (!entityType || !['TRANSACTIONS', 'LISTINGS', 'JANTRI'].includes(entityType)) {
      return NextResponse.json(
        { success: false, error: 'Invalid or missing entityType (must be TRANSACTIONS, LISTINGS, JANTRI, GUJARAT_JANTRI, or GUJARAT_REGISTERED_DEEDS)' },
        { status: 400 }
      );
    }

    if (!csvText || typeof csvText !== 'string' || !csvText.trim()) {
      return NextResponse.json(
        { success: false, error: 'csvText content is required' },
        { status: 400 }
      );
    }

    const ipAddress = req.headers.get('x-forwarded-for')?.split(',')[0].trim();

    const result = await importEvidenceCsv({
      entityType,
      csvText,
      sourceId,
      sourceDocumentId,
      userId: session.user.id,
      userEmail: session.user.email || undefined,
      ipAddress,
    });

    return NextResponse.json({
      success: result.success,
      data: result,
    });
  } catch (error: any) {
    console.error('[API admin/evidence/import POST]', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Import processing failure' },
      { status: 500 }
    );
  }
}
