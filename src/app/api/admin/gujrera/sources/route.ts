import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/session';
import { ensureGujReraSourceRegistry } from '@/lib/data-intelligence/gujrera/gujrera-ingestion-service';

const RIGHTS_ENUM = z.enum([
  'PUBLIC_REFERENCE_ONLY',
  'AUTHORISED_IMPORT',
  'AUTHORISED_FOR_ANALYTICS',
  'AUTHORISED_FOR_ML',
  'RESTRICTED',
  'UNKNOWN',
]);

const updateSourceSchema = z.object({
  sourceCode: z.string().trim().min(3).max(80),
  rightsClassification: RIGHTS_ENUM.optional(),
  mlRightsStatus: RIGHTS_ENUM.optional(),
  automationPermitted: z.boolean().optional(),
  retrievalFrequencyPolicy: z.string().trim().min(3).max(200).optional(),
  licensingRestrictions: z.string().trim().min(3).max(600).optional(),
  termsReviewNotes: z.string().trim().max(1000).optional(),
  operationalStatus: z.string().trim().min(3).max(80).optional(),
});

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: 'Admin privileges required.' }, { status: 403 });
  }
  try {
    const sources = await ensureGujReraSourceRegistry();
    return NextResponse.json({ success: true, sources });
  } catch (err) {
    console.error('[GET /api/admin/gujrera/sources]', err);
    return NextResponse.json({ error: 'Failed to load GujRERA source registry.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return NextResponse.json({ error: 'Admin privileges required.' }, { status: 403 });
  }
  try {
    const body = await req.json();
    const parsed = updateSourceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid source registry update payload.', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    await ensureGujReraSourceRegistry();
    const d = parsed.data;
    const existing = await db.gujReraSourceRegistry.findUnique({ where: { sourceCode: d.sourceCode } });
    if (!existing) {
      return NextResponse.json({ error: 'Source code not found.' }, { status: 404 });
    }
    const updated = await db.gujReraSourceRegistry.update({
      where: { sourceCode: d.sourceCode },
      data: {
        ...(d.rightsClassification !== undefined ? { rightsClassification: d.rightsClassification } : {}),
        ...(d.mlRightsStatus !== undefined ? { mlRightsStatus: d.mlRightsStatus } : {}),
        ...(d.automationPermitted !== undefined ? { automationPermitted: d.automationPermitted } : {}),
        ...(d.retrievalFrequencyPolicy !== undefined ? { retrievalFrequencyPolicy: d.retrievalFrequencyPolicy } : {}),
        ...(d.licensingRestrictions !== undefined ? { licensingRestrictions: d.licensingRestrictions } : {}),
        ...(d.termsReviewNotes !== undefined ? { termsReviewNotes: d.termsReviewNotes } : {}),
        ...(d.operationalStatus !== undefined ? { operationalStatus: d.operationalStatus } : {}),
        termsReviewedAt: new Date(),
      },
    });
    await db.evidenceAuditLog.create({
      data: {
        entityType: 'SOURCE_DOCUMENT',
        entityId: updated.id,
        action: 'UPDATE',
        performedByUserId: admin.id,
        previousStateJson: {
          sourceCode: d.sourceCode,
          rightsClassification: existing.rightsClassification,
          mlRightsStatus: existing.mlRightsStatus,
          automationPermitted: existing.automationPermitted,
        },
        newStateJson: {
          event: 'GUJRERA_RIGHTS_UPDATED',
          sourceCode: d.sourceCode,
          rightsClassification: updated.rightsClassification,
          mlRightsStatus: updated.mlRightsStatus,
          automationPermitted: updated.automationPermitted,
        },
      },
    });
    return NextResponse.json({ success: true, source: updated });
  } catch (err) {
    console.error('[POST /api/admin/gujrera/sources]', err);
    return NextResponse.json({ error: 'Failed to update source registry.' }, { status: 500 });
  }
}
