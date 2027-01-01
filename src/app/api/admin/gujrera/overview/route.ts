import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/session';
import { ensureGujReraSourceRegistry } from '@/lib/data-intelligence/gujrera/gujrera-ingestion-service';

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: 'Admin privileges required.' }, { status: 403 });
  }
  try {
    const [
      sources,
      totalProjects,
      publishedProjects,
      ahmedabadProjects,
      gandhinagarProjects,
      ambiguousGeoProjects,
      totalDevelopers,
      totalDisclosures,
      totalRegulatoryEvents,
      pendingReviewItems,
      failedBatches,
      recentAuditLogs,
      recentProjects,
      recentDevelopers,
    ] = await Promise.all([
      ensureGujReraSourceRegistry(),
      db.project.count({ where: { stateCode: 'GJ' } }),
      db.project.count({ where: { stateCode: 'GJ', isPubliclyVisible: true, publicationStatus: 'PUBLISHED' } }),
      db.project.count({ where: { district: { equals: 'Ahmedabad', mode: 'insensitive' } } }),
      db.project.count({ where: { district: { equals: 'Gandhinagar', mode: 'insensitive' } } }),
      db.project.count({ where: { geoResolutionStatus: { in: ['AMBIGUOUS_GEO', 'UNMAPPED_STATEWIDE'] } } }),
      db.developer.count({ where: { stateCode: 'GJ' } }),
      db.gujReraProjectDisclosure.count(),
      db.projectRegulatoryEvent.count(),
      db.gujReraImportItem.count({
        where: { itemStatus: { in: ['PENDING_REVIEW', 'AMBIGUOUS_GEO', 'DUPLICATE_DETECTED', 'FAILED'] } },
      }),
      db.gujReraImportBatch.count({ where: { status: { in: ['FAILED', 'PARTIAL_FAILURE'] } } }),
      db.evidenceAuditLog.findMany({
        where: { entityType: { in: ['PROJECT', 'PROJECT_CANDIDATE', 'SOURCE_DOCUMENT', 'DEVELOPER'] } },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      db.project.findMany({
        select: {
          id: true,
          slug: true,
          name: true,
          reraNumber: true,
          district: true,
          stateCode: true,
          geoResolutionStatus: true,
          verificationBadge: true,
          publicationStatus: true,
          isPubliclyVisible: true,
          rightsClassification: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: 'desc' },
        take: 30,
      }),
      db.developer.findMany({
        select: {
          id: true,
          name: true,
          legalEntityName: true,
          normalizedNameKey: true,
          promoterType: true,
          verificationStatus: true,
          _count: { select: { projects: true, historicalSnapshots: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 30,
      }),
    ]);

    return NextResponse.json({
      success: true,
      coverage: {
        stateCode: 'GJ',
        totalProjects,
        publishedProjects,
        ahmedabadProjects,
        gandhinagarProjects,
        otherGujaratProjects: Math.max(0, totalProjects - ahmedabadProjects - gandhinagarProjects),
        ambiguousGeoProjects,
        totalDevelopers,
        totalDisclosures,
        totalRegulatoryEvents,
        pendingReviewItems,
        failedBatches,
      },
      sources,
      recentProjects,
      recentDevelopers,
      recentAuditLogs,
    });
  } catch (err) {
    console.error('[GET /api/admin/gujrera/overview]', err);
    return NextResponse.json({ error: 'Failed to load GujRERA overview.' }, { status: 500 });
  }
}
