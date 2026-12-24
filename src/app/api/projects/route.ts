import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import {
  buildRateLimitHeaders,
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';

const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).max(5000).default(0),
});

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIpFromHeaders(req.headers);
    const rl = await checkRateLimitAsync(`projects-get:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Rate limit exceeded for Project Directory.' },
        { status: 429, headers: buildRateLimitHeaders(rl) }
      );
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search')?.trim() || '';
    const district = searchParams.get('district')?.trim() || '';
    const locality = searchParams.get('locality')?.trim() || '';
    const bhk = searchParams.get('bhk')?.trim() || '';
    const possession = searchParams.get('possession')?.trim() || '';

    const pageParsed = paginationSchema.safeParse({
      limit: searchParams.get('limit') ?? undefined,
      offset: searchParams.get('offset') ?? undefined,
    });
    if (!pageParsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid pagination parameters.',
          details: pageParsed.error.flatten().fieldErrors,
        },
        { status: 400, headers: buildRateLimitHeaders(rl) }
      );
    }
    const { limit, offset } = pageParsed.data;

    const where: Record<string, unknown> = {};

    // Publication Governance: Strictly enforce publication gates for public directory queries.
    // Exclude QUARANTINED, UNVERIFIED_DRAFT, and MERGED_ALIAS records.
    where.isPubliclyVisible = true;
    where.publicationStatus = 'PUBLISHED';
    where.canonicalProjectId = null;

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { developer: { contains: search, mode: 'insensitive' } },
        { reraNumber: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (district && district !== 'all') {
      where.district = { equals: district, mode: 'insensitive' };
    }

    if (locality && locality !== 'all') {
      where.locality = {
        OR: [
          { slug: { equals: locality, mode: 'insensitive' } },
          { name: { equals: locality, mode: 'insensitive' } },
        ],
      };
    }

    if (possession && possession !== 'all') {
      where.possessionStatus = { contains: possession, mode: 'insensitive' };
    }

    if (bhk && bhk !== 'all') {
      const bhkNum = parseFloat(bhk);
      if (!isNaN(bhkNum)) {
        where.configurations = {
          some: { bhk: bhkNum },
        };
      }
    }

    const projects = await db.project.findMany({
      where,
      include: {
        locality: { select: { id: true, name: true, slug: true, city: true } },
        developerRelation: { select: { id: true, name: true, brandName: true } },
        configurations: {
          select: { id: true, bhk: true, typology: true, carpetAreaSqFt: true },
          orderBy: { bhk: 'asc' },
        },
        _count: {
          select: {
            configurations: true,
            specifications: true,
            amenities: true,
            sourceDocuments: true,
          },
        },
      },
      orderBy: [{ district: 'asc' }, { name: 'asc' }],
      take: limit,
      skip: offset,
    });

    // Extract available localities and districts for filter pills
    const allLocalities = await db.locality.findMany({
      select: { name: true, slug: true, city: true },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json(
      {
        success: true,
        total: projects.length,
        limit,
        offset,
        data: projects,
        filterMeta: {
          districts: ['Ahmedabad', 'Gandhinagar'],
          localities: allLocalities,
        },
      },
      { status: 200, headers: buildRateLimitHeaders(rl) }
    );
  } catch (error: any) {
    console.error('Projects query error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve project directory' },
      { status: 500 }
    );
  }
}
