import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { db } from '@/lib/db';

/**
 * GET /api/admin/evidence/jantri
 * Admin-protected listing of append-only Gujarat Jantri benchmark editions
 * with full SourceDocument provenance and locality metadata.
 */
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
    const localityId = searchParams.get('localityId') || undefined;
    const jantriEdition = searchParams.get('edition') || undefined;
    const activeOnly = searchParams.get('activeOnly') === 'true';
    const rawLimit = parseInt(searchParams.get('limit') || '50', 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 50;

    const where = {
      ...(localityId ? { localityId } : {}),
      ...(jantriEdition ? { jantriEdition } : {}),
      ...(activeOnly ? { expiryDate: null } : {}),
    };

    const [benchmarks, totalCount] = await Promise.all([
      db.jantriBenchmark.findMany({
        where,
        include: {
          locality: { select: { id: true, name: true, slug: true, city: true } },
          source: { select: { id: true, name: true, code: true } },
          sourceDocument: { select: { id: true, title: true, fileName: true, checksumSha256: true } },
        },
        orderBy: [{ effectiveDate: 'desc' }, { createdAt: 'desc' }],
        take: limit,
      }),
      db.jantriBenchmark.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: benchmarks,
      totalCount,
      limit,
    });
  } catch (err: unknown) {
    console.error('[API admin/evidence/jantri GET]', err);
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve Jantri editions' },
      { status: 500 }
    );
  }
}
