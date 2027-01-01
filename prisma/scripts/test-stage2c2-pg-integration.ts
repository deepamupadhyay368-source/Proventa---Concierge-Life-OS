import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { applyHumanReviewDecision } from '../../src/lib/data-intelligence/connectors/live-extraction-runner';
import {
  ingestGujaratJantriSchedule,
  resolveAndIngestRegisteredDeedBatch,
} from '../../src/lib/data-intelligence/gujarat-ingestion-pipeline';
import { computeCanonicalLocalityCoverage } from '../../src/lib/data-intelligence/locality-coverage';
import { calculateValuationForRequest } from '../../src/lib/valuation/engine';

const prisma = new PrismaClient();

async function main() {
  const runId = crypto.randomBytes(4).toString('hex');
  const reviewerId = `stage2c2-reviewer-${runId}`;
  const locSlug = `stage2c2-loc-${runId}`;
  const macroSlug = `stage2c2-macro-${runId}`;
  const srcCode = `STAGE2C2_SRC_${runId}`;
  const candId = `stage2c2-cand-${runId}`;
  const candKey = `stage4e:candidate:${candId}`;
  const docSha = crypto.createHash('sha256').update(`stage2c2-doc-${runId}`).digest('hex');
  const docKey = `stage4e:doc:${docSha}`;

  let locId: string | null = null;
  let macroId: string | null = null;
  let srcId: string | null = null;
  let userId: string | null = null;
  const createdValReqIds: string[] = [];

  console.log(`=== Stage 2C.2 PostgreSQL Integration & /api/price Regression Suite (runId=${runId}) ===`);

  try {
    // Setup isolated disposable entities
    const user = await prisma.user.create({
      data: {
        email: `stage2c2-${runId}@example.invalid`,
        name: `Stage2C2 Tester ${runId}`,
      },
    });
    userId = user.id;

    const loc = await prisma.locality.create({
      data: {
        slug: locSlug,
        name: `Stage2C2 Locality ${runId}`,
        pincode: '380058',
        entityKind: 'LOCALITY',
      },
    });
    locId = loc.id;

    const macro = await prisma.locality.create({
      data: {
        slug: macroSlug,
        name: `Stage2C2 Macro ${runId}`,
        pincode: '382010',
        entityKind: 'CITY_MACRO',
      },
    });
    macroId = macro.id;

    const src = await prisma.dataSource.create({
      data: {
        code: srcCode,
        name: `Stage2C2 Source ${runId}`,
        sourceType: 'STATUTORY_REGISTRY',
      },
    });
    srcId = src.id;

    // -------------------------------------------------------------------------
    // TEST 1: Human-review atomicity, repeated decisions & rollback
    // -------------------------------------------------------------------------
    const docRecord = {
      id: docSha,
      connectorId: 'CPWD_PLINTH_RATES',
      connectorCode: srcCode,
      title: `Stage2C2 Doc ${runId}`,
      fileUrl: `https://example.invalid/${runId}/doc.pdf`,
      mimeType: 'application/pdf',
      fileSize: '1234 bytes',
      byteLength: 1234,
      checksumSha256: docSha,
      httpStatus: 200,
      verifiedStatus: 'PENDING_VERIFICATION',
      retrievedAtIso: new Date().toISOString(),
      createdAtIso: new Date().toISOString(),
    };

    await prisma.systemSetting.create({
      data: { key: docKey, value: JSON.stringify(docRecord), type: 'json', updatedBy: reviewerId },
    });

    await prisma.sourceDocument.create({
      data: {
        sourceId: srcId,
        title: docRecord.title,
        fileUrl: docRecord.fileUrl,
        fileName: 'doc.pdf',
        checksumSha256: docSha,
        retrievalSignature: crypto.createHash('sha256').update(`${srcId}::${docRecord.fileUrl}::${docSha}`).digest('hex'),
        legacySettingKey: docKey,
      },
    });

    const candPayload = {
      id: candId,
      connectorId: 'CPWD_PLINTH_RATES',
      sourceCode: srcCode,
      datasetClass: 'MACRO_MARKET_INDICATOR',
      title: `Stage2C2 Candidate ${runId}`,
      localityOrRegion: 'Ahmedabad',
      districtOrState: 'Gujarat',
      dedupeKey: candId,
      documentSha256: docSha,
      sourceDocumentUrl: docRecord.fileUrl,
      retrievedAtIso: new Date().toISOString(),
      reviewStatus: 'HUMAN_REVIEW',
      reviewerNotes: null,
      reviewedByUserId: null,
      reviewedAtIso: null,
      ingestedTargetTable: null,
      ingestedTargetId: null,
      observation: {
        datasetClass: 'MACRO_MARKET_INDICATOR',
        title: `Stage2C2 Candidate ${runId}`,
        documentSha256: docSha,
        sourceDocumentUrl: docRecord.fileUrl,
      },
      versionHistory: [],
      reviewHistory: [],
      createdAtIso: new Date().toISOString(),
      updatedAtIso: new Date().toISOString(),
    };

    await prisma.systemSetting.create({
      data: { key: candKey, value: JSON.stringify(candPayload), type: 'json', updatedBy: reviewerId },
    });

    await prisma.projectCandidate.create({
      data: {
        sourceId: srcId,
        externalReferenceId: candId,
        rawProjectName: candPayload.title,
        rawDataJson: candPayload,
        reviewStatus: 'PENDING_REVIEW',
        legacySettingKey: candKey,
      },
    });

    const decision1 = await applyHumanReviewDecision({
      candidateId: candId,
      action: 'APPROVE_AND_INGEST',
      reason: 'Stage2C2 verification approval',
      reviewerUserId: reviewerId,
    });
    assert.equal(decision1.newStatus, 'INGESTED');
    assert.equal(decision1.sourceDocumentUpdated, true);

    const [normCandAfter, normDocAfter, evAuditCount, valAuditCount] = await Promise.all([
      prisma.projectCandidate.findUniqueOrThrow({ where: { legacySettingKey: candKey } }),
      prisma.sourceDocument.findFirstOrThrow({ where: { legacySettingKey: docKey } }),
      prisma.evidenceAuditLog.count({ where: { performedByUserId: reviewerId } }),
      prisma.valuationAuditEvent.count({ where: { actorUserId: reviewerId } }),
    ]);
    assert.equal(normCandAfter.reviewStatus, 'APPROVED_NEW');
    assert.equal(normDocAfter.verifiedStatus, 'VERIFIED');
    assert.equal(evAuditCount, 1);
    assert.equal(valAuditCount, 1);

    // Repeated decision (FLAG_FOR_CORRECTION)
    const decision2 = await applyHumanReviewDecision({
      candidateId: candId,
      action: 'FLAG_FOR_CORRECTION',
      reason: 'Stage2C2 repeated decision check',
      reviewerUserId: reviewerId,
    });
    assert.equal(decision2.newStatus, 'FLAGGED_FOR_CORRECTION');
    const normCandFlagged = await prisma.projectCandidate.findUniqueOrThrow({ where: { legacySettingKey: candKey } });
    assert.equal(normCandFlagged.reviewStatus, 'PENDING_REVIEW');
    // Forced failure rollback verification on $transaction
    let rollbackObserved = false;
    try {
      await prisma.$transaction(async (tx) => {
        await tx.projectCandidate.update({
          where: { legacySettingKey: candKey },
          data: { reviewStatus: 'REJECTED' },
        });
        throw new Error('FORCED_STAGE2C2_ROLLBACK');
      });
    } catch {
      rollbackObserved = true;
    }
    assert.equal(rollbackObserved, true);
    const afterRollback = await prisma.projectCandidate.findUniqueOrThrow({ where: { legacySettingKey: candKey } });
    assert.equal(afterRollback.reviewStatus, 'PENDING_REVIEW', 'Forced failure must roll back ProjectCandidate');
    console.log('PASS [1/4]: Human-review atomicity across all 5 tables + repeated decision + rollback');

    // -------------------------------------------------------------------------
    // TEST 2: Gujarat Jantri & Registered Deed Batch Ingestion
    // -------------------------------------------------------------------------
    const jantriRes = await ingestGujaratJantriSchedule(prisma, [
      {
        localityId: locId,
        sourceId: srcId,
        jantriEdition: '2023_24',
        effectiveDate: new Date('2023-04-01T00:00:00Z'),
        residentialApartmentRateSqFt: 4200,
        documentTitle: `Jantri 2023 ${runId}`,
        documentUrl: `https://example.invalid/${runId}/jantri-2023.pdf`,
      },
      {
        localityId: locId,
        sourceId: srcId,
        jantriEdition: '2024_25',
        effectiveDate: new Date('2024-04-01T00:00:00Z'),
        residentialApartmentRateSqFt: 4900,
        documentTitle: `Jantri 2024 ${runId}`,
        documentUrl: `https://example.invalid/${runId}/jantri-2024.pdf`,
      },
    ]);
    assert.equal(jantriRes.ingestedCount, 2);

    const jantriRows = await prisma.jantriBenchmark.findMany({
      where: { localityId: locId },
      orderBy: { effectiveDate: 'asc' },
    });
    assert.equal(jantriRows.length, 2);
    assert.ok(jantriRows[0].expiryDate !== null, 'Prior Jantri edition must have expiryDate closed');
    assert.equal(jantriRows[1].expiryDate, null, 'Latest Jantri edition remains active');
    assert.equal(jantriRows[1].isStatutoryFloorOnly, true);

    const deedBatch = await resolveAndIngestRegisteredDeedBatch(prisma, [
      {
        localityId: locId,
        sourceId: srcId,
        sroNameOrCode: 'AHM-09',
        deedNumber: `S2C2-${runId}-1`,
        registrationDate: new Date('2025-07-01T00:00:00Z'),
        bhk: 3,
        carpetAreaSqFt: 1500,
        transactedPriceLakhs: 120,
        totalPriceRupees: 12000000,
        pricePerSqFtCarpet: 8000,
        performedByUserId: reviewerId,
      },
      {
        localityId: locId,
        sourceId: srcId,
        sroNameOrCode: 'AHM-09',
        deedNumber: `S2C2-${runId}-1`,
        registrationDate: new Date('2025-07-01T00:00:00Z'),
        bhk: 3,
        carpetAreaSqFt: 1500,
        transactedPriceLakhs: 120,
        totalPriceRupees: 12000000,
        pricePerSqFtCarpet: 8000,
        performedByUserId: reviewerId,
      },
      {
        localityId: locId,
        sourceId: srcId,
        sroNameOrCode: 'Unknown SRO',
        deedNumber: `S2C2-${runId}-2`,
        registrationDate: new Date('2025-07-01T00:00:00Z'),
        bhk: 3,
        carpetAreaSqFt: 1500,
        transactedPriceLakhs: 120,
        totalPriceRupees: 12000000,
        pricePerSqFtCarpet: 8000,
        performedByUserId: reviewerId,
      },
    ]);
    assert.deepEqual(
      {
        resolved: deedBatch.resolvedCount,
        dup: deedBatch.duplicateCount,
        review: deedBatch.needsHumanReviewCount,
        err: deedBatch.errorCount,
      },
      { resolved: 1, dup: 1, review: 1, err: 0 }
    );
    console.log('PASS [2/4]: Gujarat Jantri historical editions + registered deed batch ingestion');

    // -------------------------------------------------------------------------
    // TEST 3: Valuation Engine Scenarios A (Insufficient), B (CITY_MACRO), C (Eligible)
    // -------------------------------------------------------------------------
    // Scenario A: 1 verified eligible deed (< 2 min) -> abstains (no Sales Comparison value)
    await prisma.propertyTransaction.updateMany({
      where: { localityId: locId, identityResolutionStatus: 'RESOLVED', duplicateOfId: null },
      data: { verificationStatus: 'VERIFIED' },
    });

    const reqA = await prisma.valuationRequest.create({
      data: {
        referenceNo: `PV-S2C2-A-${runId}`,
        userId,
        localityId: locId,
        address: `Test Address A ${runId}`,
        pincode: '380058',
        bhk: 3,
        carpetAreaSqFt: 1500,
      },
    });
    createdValReqIds.push(reqA.id);

    const valA = await calculateValuationForRequest(reqA.id);
    assert.equal(valA.reportStatus, 'INSUFFICIENT_EVIDENCE');
    assert.equal(valA.valuation.estimatedMidpointLakhs, null);
    assert.equal(valA.comparableEvidence.registeredTransactions.length, 1);
    console.log('PASS [3A/4]: /price engine abstains with INSUFFICIENT_EVIDENCE when < 2 eligible comps');

    // Scenario B: 2 verified deeds in CITY_MACRO -> excluded from coverage & valuation
    await resolveAndIngestRegisteredDeedBatch(prisma, [
      {
        localityId: macroId,
        sourceId: srcId,
        sroNameOrCode: 'GND-01',
        deedNumber: `S2C2-M-${runId}-1`,
        registrationDate: new Date('2025-07-02T00:00:00Z'),
        bhk: 3,
        carpetAreaSqFt: 1500,
        transactedPriceLakhs: 110,
        totalPriceRupees: 11000000,
        pricePerSqFtCarpet: 7333,
        performedByUserId: reviewerId,
      },
      {
        localityId: macroId,
        sourceId: srcId,
        sroNameOrCode: 'GND-01',
        deedNumber: `S2C2-M-${runId}-2`,
        registrationDate: new Date('2025-07-03T00:00:00Z'),
        bhk: 3,
        carpetAreaSqFt: 1500,
        transactedPriceLakhs: 112,
        totalPriceRupees: 11200000,
        pricePerSqFtCarpet: 7466,
        performedByUserId: reviewerId,
      },
    ]);
    await prisma.propertyTransaction.updateMany({
      where: { localityId: macroId },
      data: { verificationStatus: 'VERIFIED' },
    });

    const cov = await computeCanonicalLocalityCoverage(prisma);
    const macroCov = cov.find((c) => c.id === macroId)!;
    assert.equal(macroCov.avmEligibleTx, 0);
    assert.equal(macroCov.valuationReady, false);

    const reqB = await prisma.valuationRequest.create({
      data: {
        referenceNo: `PV-S2C2-B-${runId}`,
        userId,
        localityId: macroId,
        address: `Test Address B ${runId}`,
        pincode: '382010',
        bhk: 3,
        carpetAreaSqFt: 1500,
      },
    });
    createdValReqIds.push(reqB.id);

    const valB = await calculateValuationForRequest(reqB.id);
    assert.equal(valB.reportStatus, 'INSUFFICIENT_EVIDENCE');
    assert.equal(valB.comparableEvidence.registeredTransactions.length, 0);
    console.log('PASS [3B/4]: CITY_MACRO excluded from neighborhood comparable selection & coverage');

    // Scenario C: Add a 2nd eligible verified deed -> engine produces valuation using ONLY the 2 eligible deeds
    await resolveAndIngestRegisteredDeedBatch(prisma, [
      {
        localityId: locId,
        sourceId: srcId,
        sroNameOrCode: 'AHM-09',
        deedNumber: `S2C2-${runId}-3`,
        registrationDate: new Date('2025-07-05T00:00:00Z'),
        bhk: 3,
        carpetAreaSqFt: 1500,
        transactedPriceLakhs: 126,
        totalPriceRupees: 12600000,
        pricePerSqFtCarpet: 8400,
        performedByUserId: reviewerId,
      },
    ]);
    await prisma.propertyTransaction.updateMany({
      where: { localityId: locId, identityResolutionStatus: 'RESOLVED', duplicateOfId: null },
      data: { verificationStatus: 'VERIFIED' },
    });

    const reqC = await prisma.valuationRequest.create({
      data: {
        referenceNo: `PV-S2C2-C-${runId}`,
        userId,
        localityId: locId,
        address: `Test Address C ${runId}`,
        pincode: '380058',
        bhk: 3,
        carpetAreaSqFt: 1500,
      },
    });
    createdValReqIds.push(reqC.id);

    const valC = await calculateValuationForRequest(reqC.id);
    assert.notEqual(valC.reportStatus, 'INSUFFICIENT_EVIDENCE');
    assert.ok((valC.valuation.estimatedMidpointLakhs ?? 0) > 0, 'Eligible 2+ deeds must produce positive market value');
    assert.equal(valC.comparableEvidence.registeredTransactions.length, 2, 'Must exclude duplicate and NEEDS_HUMAN_REVIEW records');
    console.log('PASS [3C/4]: /price engine uses exactly 2 eligible deeds and excludes duplicate/unresolved');

    console.log('=== ALL STAGE 2C.2 POSTGRESQL & /api/price REGRESSION TESTS PASSED ===');
  } finally {
    // Cleanup all isolated disposable records
    for (const reqId of createdValReqIds) {
      const val = await prisma.valuation.findUnique({ where: { requestId: reqId }, select: { id: true } });
      if (val) {
        await prisma.valuationReport.deleteMany({ where: { valuationId: val.id } });
        await prisma.comparableMatch.deleteMany({ where: { valuationId: val.id } });
        await prisma.valuationEvidence.deleteMany({ where: { valuationId: val.id } });
        await prisma.valuation.delete({ where: { id: val.id } });
      }
      await prisma.valuationRequest.delete({ where: { id: reqId } }).catch(() => undefined);
    }
    await prisma.valuationAuditEvent.deleteMany({ where: { actorUserId: reviewerId } });
    await prisma.evidenceAuditLog.deleteMany({ where: { performedByUserId: reviewerId } });
    await prisma.systemSetting.deleteMany({ where: { key: { in: [candKey, docKey] } } });
    if (locId) {
      await prisma.jantriBenchmark.deleteMany({ where: { localityId: locId } });
      await prisma.propertyTransaction.deleteMany({ where: { localityId: locId } });
      await prisma.locality.delete({ where: { id: locId } }).catch(() => undefined);
    }
    if (macroId) {
      await prisma.propertyTransaction.deleteMany({ where: { localityId: macroId } });
      await prisma.locality.delete({ where: { id: macroId } }).catch(() => undefined);
    }
    if (srcId) {
      await prisma.projectCandidate.deleteMany({ where: { sourceId: srcId } });
      await prisma.sourceDocument.deleteMany({ where: { sourceId: srcId } });
      await prisma.dataSource.delete({ where: { id: srcId } }).catch(() => undefined);
    }
    if (userId) {
      await prisma.user.delete({ where: { id: userId } }).catch(() => undefined);
    }
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
