import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import {
  GUJARAT_IMPORT_TEMPLATES,
  GUJARAT_LAWFUL_ACQUISITION_REGISTER,
  canApproveOfficialTransactionData,
  commitUnifiedImportBatch,
  validateUnifiedImportBatch,
} from '@/lib/data-intelligence/gujarat-unified-ingestion';

const unifiedImportBodySchema = z.object({
  importType: z.enum([
    'REGISTERED_DEEDS',
    'JANTRI_SCHEDULE',
    'GUJRERA_DISCLOSURES',
    'SRO_OFFICES',
    'LOCALITY_ALIASES_CORRIDORS',
    'PROJECT_CATALOGUE',
  ]),
  inputFormat: z.enum(['CSV', 'JSON']).default('CSV'),
  rawContent: z.string().min(1).max(2_000_000),
  sourceId: z.string().min(1).optional(),
  dryRun: z.boolean().default(true),
  localityIdMap: z.record(z.string(), z.string()).optional(),
  provenance: z.object({
    sourceCode: z.string().min(2),
    sourceName: z.string().min(2),
    issuingAuthority: z.string().min(2),
    sourceUrlOrDocRef: z.string().min(3),
    acquisitionDate: z.string().min(8),
    legalBasis: z.string().min(3),
    permittedUsageStatus: z.enum([
      'PUBLIC_REFERENCE_ONLY',
      'AUTHORISED_IMPORT',
      'AUTHORISED_FOR_ANALYTICS',
      'AUTHORISED_FOR_ML',
      'RESTRICTED',
      'UNKNOWN',
    ]),
    datasetVersion: z.string().min(1),
  }),
});

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
  }
  const roles = (session.user.roles as string[]) || [];
  if (!canApproveOfficialTransactionData(roles)) {
    return NextResponse.json({ success: false, error: 'Forbidden: Governance privileges required' }, { status: 403 });
  }

  return NextResponse.json({
    success: true,
    templates: GUJARAT_IMPORT_TEMPLATES,
    acquisitionRegister: GUJARAT_LAWFUL_ACQUISITION_REGISTER,
  });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }
    const roles = (session.user.roles as string[]) || [];
    if (!canApproveOfficialTransactionData(roles)) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Only authorized governance roles may import official Gujarat data' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = unifiedImportBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid unified import payload', issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const { importType, inputFormat, rawContent, provenance, dryRun, sourceId, localityIdMap } = parsed.data;

    // Fetch existing VERIFIED/APPROVED keys read-only to prevent silent overwrites
    const [verifiedDeeds, verifiedProjects] = await Promise.all([
      importType === 'REGISTERED_DEEDS'
        ? db.propertyTransaction.findMany({
            where: { verificationStatus: 'VERIFIED', deedIdentityKey: { not: null } },
            select: { deedIdentityKey: true },
          })
        : Promise.resolve([]),
      importType === 'GUJRERA_DISCLOSURES'
        ? db.project.findMany({
            where: { adminApprovalStatus: 'APPROVED', normalizedReraKey: { not: null } },
            select: { slug: true, normalizedReraKey: true },
          })
        : importType === 'PROJECT_CATALOGUE'
          ? db.project.findMany({
              where: { adminApprovalStatus: 'APPROVED' },
              select: { slug: true, normalizedReraKey: true },
            })
          : Promise.resolve([]),
    ]);

    const validation = validateUnifiedImportBatch({
      importType,
      provenance,
      rawContent,
      inputFormat,
      existingVerifiedDeedKeys: new Set(verifiedDeeds.map((d) => d.deedIdentityKey!).filter(Boolean)),
      existingVerifiedReraKeys: new Set(verifiedProjects.map((p) => p.normalizedReraKey).filter((k): k is string => Boolean(k))),
      existingApprovedProjectSlugs: new Set(verifiedProjects.map((p) => p.slug.trim().toLowerCase()).filter(Boolean)),
    });

    if (!validation.rightsAllowed) {
      return NextResponse.json(
        { success: false, error: validation.rightsReason, code: 'RIGHTS_POLICY_BLOCKED', validation },
        { status: 403 }
      );
    }

    if (dryRun) {
      return NextResponse.json({ success: validation.errorRowsCount === 0, dryRun: true, validation });
    }

    // Fail-closed partial-failure guard: never commit any row when validation errors exist
    if (validation.errorRowsCount > 0 || validation.conflictRowsCount > 0) {
      return NextResponse.json(
        {
          success: false,
          dryRun: false,
          code: 'BATCH_VALIDATION_FAILED',
          error: 'Batch contains validation errors or verified-record conflicts; zero records committed.',
          validation,
        },
        { status: 422 }
      );
    }

    if (!sourceId) {
      return NextResponse.json(
        { success: false, error: 'sourceId is required when committing (dryRun=false)' },
        { status: 400 }
      );
    }

    const result = await commitUnifiedImportBatch({
      db,
      report: validation,
      provenance,
      performedByUserId: session.user.id,
      sourceId,
      localityIdMap,
    });

    return NextResponse.json({
      success: validation.errorRowsCount === 0,
      dryRun: false,
      validation,
      commit: result,
    });
  } catch (err) {
    console.error('[API admin/evidence/unified-import POST]', err);
    return NextResponse.json(
      { success: false, error: 'Unified import processing failure' },
      { status: 500 }
    );
  }
}
