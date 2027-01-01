import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/session';

const resolveItemSchema = z.object({
  action: z.literal('RESOLVE_ITEM'),
  itemId: z.string().trim().min(1),
  decision: z.enum(['APPROVE_FOR_COMMIT', 'REJECT', 'RESOLVE_GEO']),
  resolvedDistrict: z.string().trim().max(80).optional(),
  resolvedLocality: z.string().trim().max(120).optional(),
  reviewNotes: z.string().trim().max(600).optional(),
});

const verifyProjectSchema = z.object({
  action: z.literal('VERIFY_PROJECT'),
  projectId: z.string().trim().min(1),
  publishPublicly: z.boolean().default(false),
  notes: z.string().trim().max(600).optional(),
});

const addDisclosureSchema = z.object({
  action: z.literal('ADD_DISCLOSURE'),
  projectId: z.string().trim().min(1),
  disclosureType: z.enum([
    'QPR', 'FORM_1_ARCHITECT', 'FORM_2_ENGINEER', 'FORM_3_CA', 'FORM_5_AUDIT',
    'EXTENSION_APPLICATION', 'EXTENSION_DECISION', 'AMENDMENT', 'APPROVED_PLAN', 'COMPLETION_CERT',
  ]),
  reportingPeriod: z.string().trim().max(40).optional().nullable(),
  filingDate: z.string().optional().nullable(),
  disclosedProgressPct: z.number().min(0).max(100).optional().nullable(),
  certifyingPartyName: z.string().trim().max(160).optional().nullable(),
  certifyingPartyRegNo: z.string().trim().max(80).optional().nullable(),
  proposedCompletionDate: z.string().optional().nullable(),
  revisedCompletionDate: z.string().optional().nullable(),
  actualCompletionDate: z.string().optional().nullable(),
  sourceDocumentId: z.string().trim().optional().nullable(),
  rightsClassification: z
    .enum(['PUBLIC_REFERENCE_ONLY', 'AUTHORISED_IMPORT', 'AUTHORISED_FOR_ANALYTICS', 'AUTHORISED_FOR_ML', 'RESTRICTED', 'UNKNOWN'])
    .default('PUBLIC_REFERENCE_ONLY'),
});

const addRegulatorySchema = z.object({
  action: z.literal('ADD_REGULATORY_EVENT'),
  projectId: z.string().trim().min(1),
  eventType: z.enum([
    'REGISTRATION_GRANTED', 'EXTENSION_APPROVED', 'ALTERATION_RECORDED', 'COMPLAINT_DISPOSED',
    'COMPLETION_CERTIFIED', 'PENALTY_NOTICE', 'SUSPENSION', 'REVOCATION', 'APPEAL_ORDER', 'REGULATORY_DIRECTION',
  ]),
  eventDate: z.string().min(4),
  orderNumber: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().min(5).max(1000),
  orderDocumentUrl: z.string().trim().url().optional().nullable(),
  penaltyAmountRupees: z.number().nonnegative().optional().nullable(),
  appealStatus: z.string().trim().max(120).optional().nullable(),
  sourceDocumentId: z.string().trim().optional().nullable(),
  supersedesEventId: z.string().trim().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: 'Admin privileges required.' }, { status: 403 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status')?.trim() || '';
    const where = status
      ? { itemStatus: status }
      : { itemStatus: { in: ['PENDING_REVIEW', 'AMBIGUOUS_GEO', 'DUPLICATE_DETECTED', 'FAILED'] } };

    const [items, disclosures, regulatoryEvents, snapshots] = await Promise.all([
      db.gujReraImportItem.findMany({
        where,
        include: { batch: { select: { batchCode: true, sourceCode: true } } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      db.gujReraProjectDisclosure.findMany({
        include: { project: { select: { name: true, reraNumber: true } } },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      db.projectRegulatoryEvent.findMany({
        include: { project: { select: { name: true, reraNumber: true } } },
        orderBy: { eventDate: 'desc' },
        take: 50,
      }),
      db.projectHistoricalSnapshot.findMany({
        include: { project: { select: { name: true, reraNumber: true } } },
        orderBy: { snapshotDate: 'desc' },
        take: 50,
      }),
    ]);

    return NextResponse.json({
      success: true,
      items,
      disclosures,
      regulatoryEvents: regulatoryEvents.map((e) => ({
        ...e,
        penaltyAmountPaise: e.penaltyAmountPaise !== null ? e.penaltyAmountPaise.toString() : null,
      })),
      snapshots,
    });
  } catch (err) {
    console.error('[GET /api/admin/gujrera/review]', err);
    return NextResponse.json({ error: 'Failed to load GujRERA review queue.' }, { status: 500 });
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
    const action = body?.action;

    if (action === 'RESOLVE_ITEM') {
      const parsed = resolveItemSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid resolve item payload.' }, { status: 400 });
      }
      const d = parsed.data;
      const existing = await db.gujReraImportItem.findUnique({ where: { id: d.itemId } });
      if (!existing) return NextResponse.json({ error: 'Import item not found.' }, { status: 404 });

      const rawPayload = (existing.rawPayloadJson ?? {}) as Record<string, unknown>;
      const prevGeo = (rawPayload.__geo ?? {}) as Record<string, unknown>;
      const updated = await db.gujReraImportItem.update({
        where: { id: d.itemId },
        data: {
          itemStatus: d.decision === 'REJECT' ? 'REJECTED' : 'PENDING_REVIEW',
          ...(d.resolvedDistrict ? { rawDistrict: d.resolvedDistrict } : {}),
          ...(d.resolvedLocality ? { rawLocality: d.resolvedLocality } : {}),
          rawPayloadJson: {
            ...rawPayload,
            ...(d.decision === 'RESOLVE_GEO'
              ? {
                  __geo: {
                    ...prevGeo,
                    district: d.resolvedDistrict ?? prevGeo.district,
                    localityName: d.resolvedLocality ?? prevGeo.localityName,
                    localitySlug: d.resolvedLocality
                      ? d.resolvedLocality.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
                      : prevGeo.localitySlug,
                    status: 'RESOLVED',
                    reviewRequired: false,
                  },
                }
              : {}),
          } as object,
          reviewNotes: d.reviewNotes ?? null,
          reviewedByUserId: admin.id,
          reviewedAt: new Date(),
        },
      });
      await db.evidenceAuditLog.create({
        data: {
          entityType: 'PROJECT_CANDIDATE',
          entityId: updated.id,
          action: d.decision === 'REJECT' ? 'REJECT' : 'UPDATE',
          performedByUserId: admin.id,
          previousStateJson: { itemStatus: existing.itemStatus },
          newStateJson: { decision: d.decision, itemStatus: updated.itemStatus, reviewNotes: d.reviewNotes },
        },
      });
      return NextResponse.json({ success: true, item: updated });
    }

    if (action === 'VERIFY_PROJECT') {
      const parsed = verifyProjectSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid verify project payload.' }, { status: 400 });
      }
      const d = parsed.data;
      const existing = await db.project.findUnique({ where: { id: d.projectId } });
      if (!existing) return NextResponse.json({ error: 'Project not found.' }, { status: 404 });

      const updated = await db.project.update({
        where: { id: d.projectId },
        data: {
          verificationBadge: 'OFFICIALLY_VERIFIED',
          adminApprovalStatus: 'APPROVED',
          adminApprovedBy: admin.id,
          adminApprovedAt: new Date(),
          lastVerifiedDate: new Date(),
          ...(d.publishPublicly
            ? { publicationStatus: 'PUBLISHED', isPubliclyVisible: true }
            : {}),
        },
      });
      await db.evidenceAuditLog.create({
        data: {
          entityType: 'PROJECT',
          entityId: updated.id,
          action: 'VERIFY',
          performedByUserId: admin.id,
          previousStateJson: {
            verificationBadge: existing.verificationBadge,
            publicationStatus: existing.publicationStatus,
            isPubliclyVisible: existing.isPubliclyVisible,
          },
          newStateJson: {
            event: d.publishPublicly ? 'VERIFIED_AND_PUBLISHED' : 'VERIFIED_HUMAN_REVIEW',
            verificationBadge: updated.verificationBadge,
            publicationStatus: updated.publicationStatus,
            isPubliclyVisible: updated.isPubliclyVisible,
            notes: d.notes ?? null,
          },
        },
      });
      return NextResponse.json({ success: true, project: updated });
    }

    if (action === 'ADD_DISCLOSURE') {
      const parsed = addDisclosureSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid disclosure payload.', details: parsed.error.flatten().fieldErrors }, { status: 400 });
      }
      const d = parsed.data;
      const created = await db.$transaction(async (tx) => {
        const prev = await tx.gujReraProjectDisclosure.findFirst({
          where: { projectId: d.projectId, disclosureType: d.disclosureType, isLatest: true },
          orderBy: { versionNumber: 'desc' },
        });
        if (prev) {
          await tx.gujReraProjectDisclosure.update({
            where: { id: prev.id },
            data: { isLatest: false },
          });
        }
        return tx.gujReraProjectDisclosure.create({
          data: {
            projectId: d.projectId,
            sourceDocumentId: d.sourceDocumentId ?? null,
            disclosureType: d.disclosureType,
            reportingPeriod: d.reportingPeriod ?? null,
            filingDate: d.filingDate ? new Date(d.filingDate) : null,
            disclosedProgressPct: d.disclosedProgressPct ?? null,
            certifyingPartyName: d.certifyingPartyName ?? null,
            certifyingPartyRegNo: d.certifyingPartyRegNo ?? null,
            proposedCompletionDate: d.proposedCompletionDate ? new Date(d.proposedCompletionDate) : null,
            revisedCompletionDate: d.revisedCompletionDate ? new Date(d.revisedCompletionDate) : null,
            actualCompletionDate: d.actualCompletionDate ? new Date(d.actualCompletionDate) : null,
            rightsClassification: d.rightsClassification,
            verificationStatus: 'PENDING_VERIFICATION',
            versionNumber: (prev?.versionNumber ?? 0) + 1,
            supersedesId: prev?.id ?? null,
            isLatest: true,
          },
        });
      });
      return NextResponse.json({ success: true, disclosure: created }, { status: 201 });
    }

    if (action === 'ADD_REGULATORY_EVENT') {
      const parsed = addRegulatorySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid regulatory event payload.' }, { status: 400 });
      }
      const d = parsed.data;
      const created = await db.projectRegulatoryEvent.create({
        data: {
          projectId: d.projectId,
          eventType: d.eventType,
          eventDate: new Date(d.eventDate),
          regulatoryAuthority: 'GUJRERA',
          orderNumber: d.orderNumber ?? null,
          description: d.description,
          orderDocumentUrl: d.orderDocumentUrl ?? null,
          penaltyAmountPaise:
            typeof d.penaltyAmountRupees === 'number'
              ? BigInt(Math.round(d.penaltyAmountRupees * 100))
              : null,
          appealStatus: d.appealStatus ?? null,
          sourceDocumentId: d.sourceDocumentId ?? null,
          supersedesEventId: d.supersedesEventId ?? null,
          verificationStatus: 'PENDING_VERIFICATION',
        },
      });
      return NextResponse.json(
        {
          success: true,
          event: {
            ...created,
            penaltyAmountPaise: created.penaltyAmountPaise !== null ? created.penaltyAmountPaise.toString() : null,
          },
        },
        { status: 201 }
      );
    }

    return NextResponse.json({ error: 'Unsupported review action.' }, { status: 400 });
  } catch (err) {
    console.error('[POST /api/admin/gujrera/review]', err);
    return NextResponse.json({ error: 'Failed to process review action.' }, { status: 500 });
  }
}
