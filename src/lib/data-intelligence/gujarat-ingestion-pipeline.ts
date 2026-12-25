import type { PrismaClient } from '@prisma/client';
import { AUTHORITATIVE_GUJARAT_SROS } from './canonical-foundation';
import {
  ingestCanonicalJantriBenchmark,
  ingestCanonicalSourceDocument,
  ingestCanonicalTransaction,
  type IngestJantriInput,
  type IngestTransactionInput,
} from './canonical-ingestion';

export async function syncAuthoritativeGujaratSros(db: PrismaClient): Promise<{ syncedCount: number }> {
  let syncedCount = 0;
  for (const sro of AUTHORITATIVE_GUJARAT_SROS) {
    await db.sroOffice.upsert({
      where: { sroCode: sro.sroCode },
      update: {
        officeName: sro.officeName,
        normalizedName: sro.normalizedName,
        district: sro.district,
        taluka: sro.taluka,
        activeStatus: true,
      },
      create: {
        sroCode: sro.sroCode,
        officeName: sro.officeName,
        normalizedName: sro.normalizedName,
        district: sro.district,
        taluka: sro.taluka,
        sourceReference: 'Gujarat IGR SRO Registry',
      },
    });
    syncedCount += 1;
  }
  return { syncedCount };
}

export interface GujaratJantriScheduleItem extends Omit<IngestJantriInput, 'sourceDocumentId'> {
  documentTitle: string;
  documentUrl: string;
  documentSha256?: string | null;
}

export async function ingestGujaratJantriSchedule(
  db: PrismaClient,
  items: GujaratJantriScheduleItem[]
) {
  const results = [];
  for (const item of items) {
    const doc = await ingestCanonicalSourceDocument(db, {
      sourceId: item.sourceId,
      title: item.documentTitle,
      fileUrl: item.documentUrl,
      fileName: `${item.jantriEdition}-${item.localityId}.pdf`,
      checksumSha256: item.documentSha256 ?? null,
      localityId: item.localityId,
    });

    const benchmark = await ingestCanonicalJantriBenchmark(db, {
      ...item,
      sourceDocumentId: doc.id,
    });
    results.push({ documentId: doc.id, benchmarkId: benchmark.id, edition: benchmark.jantriEdition });
  }
  return { ingestedCount: results.length, results };
}

export interface DeedBatchSummary {
  total: number;
  resolvedCount: number;
  needsHumanReviewCount: number;
  duplicateCount: number;
  errorCount: number;
  errors: Array<{ index: number; error: string }>;
}

export async function resolveAndIngestRegisteredDeedBatch(
  db: PrismaClient,
  items: IngestTransactionInput[]
): Promise<DeedBatchSummary> {
  const summary: DeedBatchSummary = {
    total: items.length,
    resolvedCount: 0,
    needsHumanReviewCount: 0,
    duplicateCount: 0,
    errorCount: 0,
    errors: [],
  };

  for (let i = 0; i < items.length; i++) {
    try {
      const res = await ingestCanonicalTransaction(db, items[i]);
      if (res.duplicateOfId) {
        summary.duplicateCount += 1;
      } else if (res.identityResolutionStatus === 'NEEDS_HUMAN_REVIEW') {
        summary.needsHumanReviewCount += 1;
      } else {
        summary.resolvedCount += 1;
      }
    } catch (err) {
      summary.errorCount += 1;
      summary.errors.push({
        index: i,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return summary;
}
