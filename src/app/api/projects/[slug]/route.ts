import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { buildGujReraProjectIndicators } from '@/lib/data-intelligence/gujrera/gujrera-indicators';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    if (!slug) {
      return NextResponse.json({ success: false, error: 'Missing project slug' }, { status: 400 });
    }

    const project = await db.project.findFirst({
      where: {
        OR: [
          { slug },
          { id: slug },
        ],
      },
      include: {
        locality: true,
        developerRelation: true,
        configurations: {
          orderBy: { bhk: 'asc' },
        },
        specifications: {
          orderBy: [{ category: 'asc' }, { featureName: 'asc' }],
        },
        amenities: {
          orderBy: [{ category: 'asc' }, { amenityName: 'asc' }],
        },
        constructionProgress: {
          orderBy: { asOfDate: 'desc' },
          include: { sourceDocument: true },
        },
        regulatoryEvents: {
          orderBy: { eventDate: 'desc' },
        },
        historicalSnapshots: {
          orderBy: { snapshotDate: 'desc' },
          take: 10,
        },
        gujreraDisclosures: {
          orderBy: [{ filingDate: 'desc' }, { versionNumber: 'desc' }],
        },
        sourceDocuments: {
          include: { source: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!project) {
      return NextResponse.json(
        { success: false, error: `Project "${slug}" not found` },
        { status: 404 }
      );
    }

    // Handle consolidated duplicate entities (redirect to canonical project)
    if (project.canonicalProjectId) {
      const canonical = await db.project.findUnique({
        where: { id: project.canonicalProjectId },
        select: { slug: true }
      });
      if (canonical) {
        return NextResponse.redirect(new URL(`/api/projects/${canonical.slug}`, req.url), 307);
      }
    }

    // Publication Gate: Exclude quarantined, rejected, or unverified draft projects from public detail API
    if (!project.isPubliclyVisible || project.publicationStatus !== 'PUBLISHED') {
      return NextResponse.json(
        { success: false, error: `Project "${slug}" not found` },
        { status: 404 }
      );
    }

    // Lookup applicable statutory Jantri benchmark for this locality
    const [jantri, promoterProjectsCount] = await Promise.all([
      db.jantriBenchmark.findFirst({
        where: { localityId: project.localityId },
        orderBy: { effectiveDate: 'desc' },
      }),
      project.developerId
        ? db.project.count({
            where: {
              developerId: project.developerId,
              isPubliclyVisible: true,
              publicationStatus: 'PUBLISHED',
            },
          })
        : Promise.resolve(0),
    ]);

    const gujreraIntelligence = buildGujReraProjectIndicators({
      reraNumber: project.reraNumber,
      possessionStatus: project.possessionStatus,
      registrationValidityDate: project.registrationValidityDate,
      actualCompletionDate: project.actualCompletionDate,
      disclosures: project.gujreraDisclosures,
      regulatoryEvents: project.regulatoryEvents,
      historicalSnapshotsCount: project.historicalSnapshots.length,
      promoterAssociatedProjectsCount: promoterProjectsCount,
    });

    return NextResponse.json({
      success: true,
      data: {
        ...project,
        jantriBenchmark: jantri,
        gujreraIntelligence,
      },
    });
  } catch (error: any) {
    console.error('Project detail fetch error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error fetching project' },
      { status: 500 }
    );
  }
}
