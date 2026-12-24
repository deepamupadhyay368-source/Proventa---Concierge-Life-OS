import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { assessLocalityCoverage } from '@/lib/real-estate/evidence-service';
import { computeCanonicalLocalityCoverage } from '@/lib/data-intelligence/locality-coverage';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: 'Authentication required', code: 'UNAUTHORIZED' },
        { status: 401 }
      );
    }

    const userRoles = (session.user.roles as string[]) || [];
    const isAuthorized = userRoles.some((r) =>
      ['SUPER_ADMIN', 'ADMIN', 'FOUNDER', 'MODERATOR'].includes(r)
    );

    if (!isAuthorized) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Admin privileges required', code: 'FORBIDDEN' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const localityId = searchParams.get('localityId');

    if (localityId) {
      const assessment = await assessLocalityCoverage(localityId);
      return NextResponse.json({ success: true, data: assessment });
    }

    const canonical = await computeCanonicalLocalityCoverage(db);
    const summary = canonical.map((loc) => ({
      id: loc.id,
      slug: loc.slug,
      name: loc.name,
      city: loc.city,
      zone: loc.zone,
      entityKind: loc.entityKind,
      corridors: loc.corridors,
      totalRecords: loc.totalRecords,
      verifiedTransactionsCount: loc.verifiedTx,
      avmEligibleTransactionsCount: loc.avmEligibleTx,
      pendingTransactionsCount: loc.pendingTx,
      needsHumanReviewTransactionsCount: loc.needsHumanReviewTx,
      duplicateTransactionsCount: loc.duplicateTx,
      supersededTransactionsCount: loc.supersededTx,
      verifiedListingsCount: loc.verifiedListings,
      pendingListingsCount: loc.pendingListings,
      verifiedJantriCount: loc.verifiedJantri,
      activeJantriEdition: loc.activeJantriEdition,
      jantriIsStatutoryFloorOnly: loc.jantriIsStatutoryFloorOnly,
      totalProjects: loc.projectCount,
      valuationEligibility: loc.valuationEligibility,
      valuationReady: loc.valuationReady,
      evidenceGaps: loc.gaps,
    }));

    return NextResponse.json({
      success: true,
      data: summary,
      count: summary.length,
    });
  } catch (error: any) {
    console.error('[API admin/evidence/coverage GET]', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Coverage assessment failure' },
      { status: 500 }
    );
  }
}
