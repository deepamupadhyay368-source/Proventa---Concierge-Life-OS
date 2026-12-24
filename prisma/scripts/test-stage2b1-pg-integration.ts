import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import {
  ingestCanonicalSourceDocument,
  ingestCanonicalTransaction,
} from '../../src/lib/data-intelligence/canonical-ingestion';
import { getStage4EOperationalTelemetry } from '../../src/lib/data-intelligence/connectors/live-extraction-runner';

const prisma = new PrismaClient();

async function main() {
  const runId = crypto.randomBytes(4).toString('hex');
  const testLocSlug = `stage2b1-test-loc-${runId}`;
  const testSrcCode = `STAGE2B1_TEST_SRC_${runId}`;
  let locId: string | null = null;
  let srcId: string | null = null;
  let src2Id: string | null = null;

  console.log(`=== Stage 2B.1 Isolated PostgreSQL Integration Suite (runId=${runId}) ===`);

  try {
    const loc = await prisma.locality.create({
      data: {
        slug: testLocSlug,
        name: `Stage2B1 Disposable ${runId}`,
        pincode: '380058',
        entityKind: 'LOCALITY',
      },
    });
    locId = loc.id;

    const src = await prisma.dataSource.create({
      data: {
        code: testSrcCode,
        name: `Stage2B1 Disposable Source ${runId}`,
        sourceType: 'STATUTORY_REGISTRY',
      },
    });
    srcId = src.id;

    const src2 = await prisma.dataSource.create({
      data: {
        code: `${testSrcCode}_2`,
        name: `Stage2B1 Disposable Source 2 ${runId}`,
        sourceType: 'RERA_FILING',
      },
    });
    src2Id = src2.id;

    // 1. Concurrent identical deed ingestions -> P2002 race recovery & duplicate linking
    const deedNo = `DEED-${runId}-1001`;
    const [r1, r2] = await Promise.all([
      ingestCanonicalTransaction(prisma, {
        localityId: locId,
        sourceId: srcId,
        sroNameOrCode: 'AHM-09',
        deedNumber: deedNo,
        registrationDate: new Date('2025-06-15T00:00:00Z'),
        bhk: 3,
        carpetAreaSqFt: 1450,
        transactedPriceLakhs: 115,
        totalPriceRupees: 11500000,
        pricePerSqFtCarpet: 7931,
        performedByUserId: `test-user-${runId}`,
      }),
      ingestCanonicalTransaction(prisma, {
        localityId: locId,
        sourceId: src2Id,
        sroNameOrCode: 'AHM-09',
        deedNumber: deedNo,
        registrationDate: new Date('2025-06-15T00:00:00Z'),
        bhk: 3,
        carpetAreaSqFt: 1450,
        transactedPriceLakhs: 115,
        totalPriceRupees: 11500000,
        pricePerSqFtCarpet: 7931,
        performedByUserId: `test-user-${runId}`,
      }),
    ]);

    const rows = [r1, r2];
    const canonical = rows.find((r) => r.duplicateOfId === null);
    const duplicate = rows.find((r) => r.duplicateOfId !== null);
    assert.ok(canonical, 'Expected exactly one canonical row');
    assert.ok(duplicate, 'Expected exactly one duplicate row');
    assert.equal(duplicate.duplicateOfId, canonical.id);
    assert.equal(duplicate.verificationStatus, 'DUPLICATE');

    const auditCount = await prisma.evidenceAuditLog.count({
      where: { transactionId: { in: [canonical.id, duplicate.id] } },
    });
    assert.equal(auditCount, 2, 'Both canonical and duplicate transactions must have EvidenceAuditLog rows');
    console.log('PASS [1/4]: Concurrent identical deed ingestion + P2002 recovery + atomic audit logging');

    // 2. Revision chain atomicity & cycle rejection
    const rev2 = await ingestCanonicalTransaction(prisma, {
      localityId: locId,
      sourceId: srcId,
      sroNameOrCode: 'AHM-09',
      deedNumber: deedNo,
      registrationDate: new Date('2025-06-15T00:00:00Z'),
      bhk: 3,
      carpetAreaSqFt: 1460,
      transactedPriceLakhs: 118,
      totalPriceRupees: 11800000,
      pricePerSqFtCarpet: 8082,
      isAmendment: true,
      amendedFromId: canonical.id,
      performedByUserId: `test-user-${runId}`,
    });

    const refreshedCanonical = await prisma.propertyTransaction.findUniqueOrThrow({
      where: { id: canonical.id },
    });
    assert.equal(refreshedCanonical.isLatestVersion, false);
    assert.equal(refreshedCanonical.supersededById, rev2.id);
    assert.equal(rev2.isLatestVersion, true);
    assert.equal(rev2.recordVersion, 2);
    console.log('PASS [2/4]: Revision chain atomicity (v1 superseded -> v2 latest)');

    // 3. Idempotent SourceDocument retries + cross-source provenance
    const sameHash = crypto.createHash('sha256').update(`payload-${runId}`).digest('hex');
    const docA1 = await ingestCanonicalSourceDocument(prisma, {
      sourceId: srcId,
      title: 'Test Doc A',
      fileUrl: `https://example.invalid/${runId}/a.pdf`,
      fileName: 'a.pdf',
      checksumSha256: sameHash,
    });
    const docA2 = await ingestCanonicalSourceDocument(prisma, {
      sourceId: srcId,
      title: 'Test Doc A Retry',
      fileUrl: `https://example.invalid/${runId}/a.pdf`,
      fileName: 'a.pdf',
      checksumSha256: sameHash,
    });
    const docB = await ingestCanonicalSourceDocument(prisma, {
      sourceId: src2Id,
      title: 'Test Doc B Same Hash',
      fileUrl: `https://example.invalid/${runId}/b.pdf`,
      fileName: 'b.pdf',
      checksumSha256: sameHash,
    });
    assert.equal(docA1.id, docA2.id, 'Retry should upsert same SourceDocument');
    assert.notEqual(docA1.id, docB.id, 'Different sourceId/URL must preserve distinct SourceDocument');
    console.log('PASS [3/4]: Idempotent SourceDocument retries & cross-source provenance');

    // 4. Normalized telemetry read cutover check (includes the 2 disposable docs before cleanup)
    const telemetry = await getStage4EOperationalTelemetry();
    assert.equal(telemetry.telemetrySourceMode, 'NORMALIZED');
    assert.equal(telemetry.legacyFallbackCount, 0);
    assert.equal(telemetry.funnel.retrieved, 64);
    assert.equal(telemetry.funnel.validated, 381);
    console.log('PASS [4/4]: Normalized telemetry cutover (0 legacy fallback, no double counting)');

    console.log('=== ALL 4 POSTGRESQL INTEGRATION TESTS PASSED ===');
  } finally {
    if (locId) {
      await prisma.evidenceAuditLog.deleteMany({
        where: { performedByUserId: `test-user-${runId}` },
      });
      await prisma.propertyTransaction.deleteMany({ where: { localityId: locId } });
      await prisma.locality.delete({ where: { id: locId } }).catch(() => undefined);
    }
    if (srcId) {
      await prisma.sourceDocument.deleteMany({ where: { sourceId: srcId } });
      await prisma.dataSource.delete({ where: { id: srcId } }).catch(() => undefined);
    }
    if (src2Id) {
      await prisma.sourceDocument.deleteMany({ where: { sourceId: src2Id } });
      await prisma.dataSource.delete({ where: { id: src2Id } }).catch(() => undefined);
    }
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
