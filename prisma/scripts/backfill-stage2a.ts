import { PrismaClient } from '@prisma/client';
import {
  AUTHORITATIVE_GUJARAT_SROS,
  buildDeedIdentityKey,
  buildSourceDocumentRetrievalSignature,
  CANONICAL_CORRIDORS,
  CANONICAL_LOCALITIES,
} from '../../src/lib/data-intelligence/canonical-foundation';

const prisma = new PrismaClient();
const MIGRATION_BATCH_ID = 'stage2a-canonical-backfill-v1';

async function main() {
  console.log('=== Stage 2A Canonical Data Foundation Backfill ===');

  // 1. Seed Authoritative SRO Offices
  for (const sro of AUTHORITATIVE_GUJARAT_SROS) {
    await prisma.sroOffice.upsert({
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
  }
  console.log(`Upserted ${AUTHORITATIVE_GUJARAT_SROS.length} SroOffice records.`);

  // 2. Seed Corridors
  const corridorMap = new Map<string, string>();
  for (const c of CANONICAL_CORRIDORS) {
    const row = await prisma.corridor.upsert({
      where: { slug: c.slug },
      update: {
        name: c.name,
        corridorType: c.corridorType,
        city: c.city,
        description: c.description,
      },
      create: {
        slug: c.slug,
        name: c.name,
        corridorType: c.corridorType,
        city: c.city,
        description: c.description,
      },
    });
    corridorMap.set(c.slug, row.id);
  }
  console.log(`Upserted ${CANONICAL_CORRIDORS.length} Corridor records.`);

  // 3. Seed/Reconcile Canonical Localities (17 Locality/Belt/Macro rows)
  const localityIdBySlug = new Map<string, string>();
  for (const loc of CANONICAL_LOCALITIES) {
    const row = await prisma.locality.upsert({
      where: { slug: loc.slug },
      update: {
        name: loc.name,
        city: loc.city,
        district: loc.district,
        taluka: loc.taluka,
        entityKind: loc.entityKind,
      },
      create: {
        slug: loc.slug,
        name: loc.name,
        city: loc.city,
        district: loc.district,
        taluka: loc.taluka,
        pincode: loc.pincode,
        entityKind: loc.entityKind,
        coverageLevel: loc.entityKind === 'CITY_MACRO' ? 'MACRO_PARENT' : 'CORE_COVERAGE',
      },
    });
    localityIdBySlug.set(loc.slug, row.id);
  }

  // Link parent localities, aliases, and corridor memberships
  for (const loc of CANONICAL_LOCALITIES) {
    const localityId = localityIdBySlug.get(loc.slug)!;
    if (loc.parentLocalitySlug) {
      const parentId = localityIdBySlug.get(loc.parentLocalitySlug);
      if (parentId) {
        await prisma.locality.update({
          where: { id: localityId },
          data: { parentLocalityId: parentId },
        });
      }
    }

    for (const aliasSlug of loc.aliases ?? []) {
      await prisma.localityAlias.upsert({
        where: { aliasSlug },
        update: { localityId, aliasName: loc.name },
        create: {
          localityId,
          aliasSlug,
          aliasName: loc.name,
          sourceSystem: MIGRATION_BATCH_ID,
        },
      });
    }

    for (let i = 0; i < loc.corridorSlugs.length; i++) {
      const corridorId = corridorMap.get(loc.corridorSlugs[i]);
      if (corridorId) {
        await prisma.localityCorridorMembership.upsert({
          where: { localityId_corridorId: { localityId, corridorId } },
          update: { isPrimaryCorridor: i === 0 },
          create: {
            localityId,
            corridorId,
            isPrimaryCorridor: i === 0,
          },
        });
      }
    }
  }
  console.log(`Reconciled ${CANONICAL_LOCALITIES.length} canonical Locality entries + Corridor memberships.`);

  // 4. Backfill stage4e:source:* into DataSource first
  const legacySettings = await prisma.systemSetting.findMany({
    where: {
      OR: [
        { key: { startsWith: 'stage4e:' } },
        { key: 'val_audit_events' },
      ],
    },
  });

  const dataSourceByCode = new Map<string, string>();
  for (const setting of legacySettings.filter((s) => s.key.startsWith('stage4e:source:'))) {
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(setting.value) as Record<string, unknown>;
    } catch {
      parsed = {};
    }
    const code = setting.key.replace('stage4e:source:', '');
    const ds = await prisma.dataSource.upsert({
      where: { code },
      update: {
        healthStatus: typeof parsed.healthStatus === 'string' ? parsed.healthStatus : 'HEALTHY',
        lastCheckedAt: typeof parsed.lastCheckedAt === 'string' ? new Date(parsed.lastCheckedAt) : setting.updatedAt,
      },
      create: {
        code,
        name: typeof parsed.name === 'string' ? parsed.name : code,
        sourceType: 'RERA_FILING',
        provenanceUrl: typeof parsed.provenanceUrl === 'string' ? parsed.provenanceUrl : null,
        healthStatus: typeof parsed.healthStatus === 'string' ? parsed.healthStatus : 'HEALTHY',
        lastCheckedAt: typeof parsed.lastCheckedAt === 'string' ? new Date(parsed.lastCheckedAt) : setting.updatedAt,
      },
    });
    dataSourceByCode.set(code, ds.id);
  }

  const fallbackSource = await prisma.dataSource.upsert({
    where: { code: 'LEGACY_STAGE4E_BACKFILL' },
    update: {},
    create: {
      code: 'LEGACY_STAGE4E_BACKFILL',
      name: 'Legacy Stage 4E Backfill Source',
      sourceType: 'RERA_FILING',
      healthStatus: 'HEALTHY',
    },
  });

  let docCount = 0;
  let candidateCount = 0;
  let jobCount = 0;
  let auditCount = 0;

  for (const setting of legacySettings) {
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(setting.value) as Record<string, unknown>;
    } catch {
      parsed = { rawValue: setting.value };
      await prisma.evidenceAuditLog.upsert({
        where: { legacySettingKey: `quarantine:${setting.key}` },
        update: { migrationBatchId: MIGRATION_BATCH_ID },
        create: {
          entityType: 'SOURCE_DOCUMENT',
          entityId: setting.key,
          action: 'FLAG',
          newStateJson: { rawValue: setting.value } as object,
          changeSummary: `Quarantined unparseable legacy SystemSetting JSON for ${setting.key}`,
          performedByUserId: 'system-stage2a-backfill',
          legacySettingKey: `quarantine:${setting.key}`,
          migrationBatchId: MIGRATION_BATCH_ID,
        },
      });
    }

    if (setting.key.startsWith('stage4e:doc:')) {
      const rawSourceCode = typeof parsed.sourceCode === 'string' ? parsed.sourceCode : typeof parsed.sourceId === 'string' ? parsed.sourceId : '';
      const resolvedSourceId = dataSourceByCode.get(rawSourceCode) ?? fallbackSource.id;
      const fileUrl = typeof parsed.sourceUrl === 'string' ? parsed.sourceUrl : `legacy://${setting.key}`;
      const checksum = typeof parsed.sha256 === 'string' ? parsed.sha256 : setting.key.replace('stage4e:doc:', '');
      const retrievalSignature = buildSourceDocumentRetrievalSignature({
        sourceId: resolvedSourceId,
        fileUrl,
        checksumSha256: checksum,
      });

      await prisma.sourceDocument.upsert({
        where: { legacySettingKey: setting.key },
        update: {
          retrievalSignature,
          migrationBatchId: MIGRATION_BATCH_ID,
        },
        create: {
          title: typeof parsed.title === 'string' ? parsed.title : `Legacy Document ${setting.key}`,
          documentType: 'OTHER',
          fileUrl,
          fileName: typeof parsed.fileName === 'string' ? parsed.fileName : `${checksum.slice(0, 16)}.bin`,
          checksumSha256: checksum,
          retrievedAt: typeof parsed.retrievedAt === 'string' ? new Date(parsed.retrievedAt) : setting.updatedAt,
          retrievalSignature,
          legacySettingKey: setting.key,
          migrationBatchId: MIGRATION_BATCH_ID,
          sourceId: resolvedSourceId,
          remarks: `Backfilled from SystemSetting ${setting.key}`,
        },
      });
      docCount += 1;
    } else if (setting.key.startsWith('stage4e:candidate:')) {
      const rawSourceCode = typeof parsed.sourceCode === 'string' ? parsed.sourceCode : typeof parsed.sourceId === 'string' ? parsed.sourceId : '';
      const resolvedSourceId = dataSourceByCode.get(rawSourceCode) ?? fallbackSource.id;

      await prisma.projectCandidate.upsert({
        where: { legacySettingKey: setting.key },
        update: { migrationBatchId: MIGRATION_BATCH_ID },
        create: {
          sourceId: resolvedSourceId,
          externalReferenceId: typeof parsed.externalReferenceId === 'string' ? parsed.externalReferenceId : setting.key,
          rawProjectName: typeof parsed.rawProjectName === 'string' ? parsed.rawProjectName : setting.key,
          rawDeveloperName: typeof parsed.rawDeveloperName === 'string' ? parsed.rawDeveloperName : null,
          rawLocalityName: typeof parsed.rawLocalityName === 'string' ? parsed.rawLocalityName : null,
          rawDistrictName: typeof parsed.rawDistrictName === 'string' ? parsed.rawDistrictName : null,
          rawReraNumber: typeof parsed.rawReraNumber === 'string' ? parsed.rawReraNumber : null,
          rawDataJson: parsed as object,
          reviewStatus: typeof parsed.reviewStatus === 'string' ? parsed.reviewStatus : 'PENDING_REVIEW',
          legacySettingKey: setting.key,
          migrationBatchId: MIGRATION_BATCH_ID,
        },
      });
      candidateCount += 1;
    } else if (setting.key.startsWith('stage4e:job:')) {
      await prisma.collectionJob.upsert({
        where: { legacySettingKey: setting.key },
        update: { migrationBatchId: MIGRATION_BATCH_ID },
        create: {
          jobType: typeof parsed.jobType === 'string' ? parsed.jobType : 'SOURCE_DISCOVERY',
          sourceCode: typeof parsed.sourceCode === 'string' ? parsed.sourceCode : null,
          localitySlug: typeof parsed.localitySlug === 'string' ? parsed.localitySlug : null,
          status: typeof parsed.status === 'string' ? parsed.status : 'COMPLETED',
          logs: parsed as object,
          legacySettingKey: setting.key,
          migrationBatchId: MIGRATION_BATCH_ID,
        },
      });
      jobCount += 1;
    } else if (setting.key === 'val_audit_events') {
      await prisma.evidenceAuditLog.upsert({
        where: { legacySettingKey: setting.key },
        update: { migrationBatchId: MIGRATION_BATCH_ID },
        create: {
          entityType: 'LOCALITY',
          entityId: 'val_audit_events',
          action: 'IMPORT',
          newStateJson: parsed as object,
          changeSummary: 'Backfilled legacy val_audit_events SystemSetting',
          performedByUserId: 'system-stage2a-backfill',
          legacySettingKey: setting.key,
          migrationBatchId: MIGRATION_BATCH_ID,
        },
      });
      auditCount += 1;
    }
  }

  // 5. Backfill PropertyTransaction deedIdentityKey without fabricating missing SROs
  const txs = await prisma.propertyTransaction.findMany({
    select: {
      id: true,
      deedId: true,
      subRegistrarOffice: true,
      registrationDate: true,
      deedIdentityKey: true,
    },
  });

  let resolvedTxCount = 0;
  let reviewTxCount = 0;
  for (const tx of txs) {
    if (tx.deedIdentityKey) continue;
    const identity = buildDeedIdentityKey({
      sroNameOrCode: tx.subRegistrarOffice,
      deedNumber: tx.deedId,
      registrationYear: tx.registrationDate.getUTCFullYear(),
    });

    await prisma.propertyTransaction.update({
      where: { id: tx.id },
      data: {
        sroCode: identity.sroCode,
        deedNumber: identity.normalizedDeedNumber,
        registrationYear: identity.registrationYear,
        deedIdentityKey: identity.deedIdentityKey,
        identityResolutionStatus: identity.resolutionStatus,
      },
    });
    if (identity.resolutionStatus === 'RESOLVED') resolvedTxCount += 1;
    else reviewTxCount += 1;
  }

  // 6. Parity Verification
  const legacyDocCount = legacySettings.filter((s) => s.key.startsWith('stage4e:doc:')).length;
  const legacyCandCount = legacySettings.filter((s) => s.key.startsWith('stage4e:candidate:')).length;
  const legacyJobCount = legacySettings.filter((s) => s.key.startsWith('stage4e:job:')).length;
  const legacyAuditCount = legacySettings.filter((s) => s.key === 'val_audit_events').length;

  const normDocCount = await prisma.sourceDocument.count({ where: { legacySettingKey: { startsWith: 'stage4e:doc:' } } });
  const normCandCount = await prisma.projectCandidate.count({ where: { legacySettingKey: { startsWith: 'stage4e:candidate:' } } });
  const normJobCount = await prisma.collectionJob.count({ where: { legacySettingKey: { startsWith: 'stage4e:job:' } } });
  const normAuditCount = await prisma.evidenceAuditLog.count({ where: { legacySettingKey: 'val_audit_events' } });

  console.log('Parity Report:', {
    docs: `${normDocCount}/${legacyDocCount} (upserted ${docCount})`,
    candidates: `${normCandCount}/${legacyCandCount} (upserted ${candidateCount})`,
    jobs: `${normJobCount}/${legacyJobCount} (upserted ${jobCount})`,
    audits: `${normAuditCount}/${legacyAuditCount} (upserted ${auditCount})`,
    transactions: { resolved: resolvedTxCount, needsHumanReview: reviewTxCount },
  });

  if (
    normDocCount !== legacyDocCount ||
    normCandCount !== legacyCandCount ||
    normJobCount !== legacyJobCount ||
    normAuditCount !== legacyAuditCount
  ) {
    throw new Error('PARITY_CHECK_FAILED: Legacy SystemSetting counts do not match normalized table counts.');
  }

  console.log('=== Stage 2A Backfill & Parity Verification PASSED ===');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
