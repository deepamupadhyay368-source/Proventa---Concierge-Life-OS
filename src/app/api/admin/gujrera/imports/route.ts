import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/session';
import {
  approveAndCommitGujReraBatch,
  previewGujReraImportBatch,
} from '@/lib/data-intelligence/gujrera/gujrera-ingestion-service';

const previewSchema = z.object({
  action: z.literal('PREVIEW'),
  sourceCode: z.string().trim().min(3).max(80).default('GUJRERA_ADMIN_DOCUMENT_IMPORT'),
  inputFormat: z.enum(['CSV', 'JSON', 'XLSX_CONVERTED_JSON', 'DOCUMENT_METADATA', 'AUTHORISED_API']).default('JSON'),
  rawContent: z.union([z.string().min(2).max(2_000_000), z.array(z.record(z.string(), z.unknown())).min(1).max(500)]),
  idempotencyKey: z.string().trim().min(8).max(160).optional(),
  districtScope: z.string().trim().max(100).optional().nullable(),
});

const commitSchema = z.object({
  action: z.literal('COMMIT'),
  batchId: z.string().trim().min(1),
  allowAmendExisting: z.boolean().default(false),
});

const retrySchema = z.object({
  action: z.literal('RETRY_FAILED'),
  batchId: z.string().trim().min(1),
  allowAmendExisting: z.boolean().default(false),
});

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: 'Admin privileges required.' }, { status: 403 });
  }
  try {
    const batches = await db.gujReraImportBatch.findMany({
      include: {
        source: { select: { sourceCode: true, officialName: true, rightsClassification: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return NextResponse.json({ success: true, batches });
  } catch (err) {
    console.error('[GET /api/admin/gujrera/imports]', err);
    return NextResponse.json({ error: 'Failed to load GujRERA import batches.' }, { status: 500 });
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

    if (action === 'PREVIEW') {
      const parsed = previewSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid import preview payload.', details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const contentStr = typeof d.rawContent === 'string' ? d.rawContent : JSON.stringify(d.rawContent);
      const idempotencyKey =
        d.idempotencyKey ||
        `gjrera-${d.sourceCode}-${crypto.createHash('sha256').update(contentStr).digest('hex').slice(0, 24)}`;

      const result = await previewGujReraImportBatch({
        sourceCode: d.sourceCode,
        inputFormat: d.inputFormat,
        rawContent: d.rawContent as string,
        idempotencyKey,
        districtScope: d.districtScope ?? null,
        importedByUserId: admin.id,
      });
      return NextResponse.json({ success: true, ...result }, { status: result.idempotentReplay ? 200 : 201 });
    }

    if (action === 'COMMIT') {
      const parsed = commitSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid commit payload.' }, { status: 400 });
      }
      const result = await approveAndCommitGujReraBatch({
        batchId: parsed.data.batchId,
        approvedByUserId: admin.id,
        allowAmendExisting: parsed.data.allowAmendExisting,
      });
      return NextResponse.json({ success: true, ...result });
    }

    if (action === 'RETRY_FAILED') {
      const parsed = retrySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid retry payload.' }, { status: 400 });
      }
      await db.gujReraImportBatch.update({
        where: { id: parsed.data.batchId },
        data: { retryCount: { increment: 1 }, lastRetriedAt: new Date() },
      });
      const result = await approveAndCommitGujReraBatch({
        batchId: parsed.data.batchId,
        approvedByUserId: admin.id,
        allowAmendExisting: parsed.data.allowAmendExisting,
      });
      return NextResponse.json({ success: true, retried: true, ...result });
    }

    return NextResponse.json({ error: 'Unsupported action. Use PREVIEW, COMMIT, or RETRY_FAILED.' }, { status: 400 });
  } catch (err) {
    const e = err as Error & { statusCode?: number; code?: string };
    const status = e.statusCode ?? 500;
    console.error('[POST /api/admin/gujrera/imports]', e.message);
    return NextResponse.json({ error: e.message || 'Import operation failed.', code: e.code }, { status });
  }
}
