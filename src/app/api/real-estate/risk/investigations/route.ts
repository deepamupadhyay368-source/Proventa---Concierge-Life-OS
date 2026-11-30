import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import { checkRateLimitAsync, getClientIpFromHeaders } from '@/lib/real-estate-intelligence/rate-limit';
import { GUJARAT_OFFICIAL_SOURCE_REGISTRY } from '@/lib/risk-intelligence/source-registry';

const createInvestigationSchema = z.object({
  subjectName: z.string().trim().min(2).max(200),
  reraNumber: z.string().trim().max(120).optional().nullable(),
  developerName: z.string().trim().max(160).optional().nullable(),
  promoterName: z.string().trim().max(160).optional().nullable(),
  companyCin: z.string().trim().max(40).optional().nullable(),
  locality: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(80).default('Ahmedabad'),
  state: z.string().trim().min(2).max(80).default('Gujarat'),
  surveyNumbers: z.array(z.string().trim().min(1).max(80)).max(25).default([]),
});

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const investigations = await db.riskInvestigation.findMany({
    where: { ownerUserId: session.user.id },
    orderBy: { updatedAt: 'desc' },
    include: {
      _count: {
        select: { documents: true, findings: true, litigationCases: true, financialPeriods: true },
      },
    },
    take: 50,
  });

  return NextResponse.json({ investigations });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const ip = getClientIpFromHeaders(req.headers);
  const rl = await checkRateLimitAsync(`risk-create:${session.user.id}:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createInvestigationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid investigation payload.', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const referenceCode = `PV-RISK-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

  // Resolve initial entity graph links
  const initialEntities: Array<{
    entityType: string;
    displayName: string;
    identifierType?: string;
    identifierValue?: string;
    matchConfidence: string;
    matchBasis: string;
    relationshipType: string;
  }> = [
    {
      entityType: 'PROJECT',
      displayName: d.subjectName,
      identifierType: d.reraNumber ? 'RERA_ID' : undefined,
      identifierValue: d.reraNumber || undefined,
      matchConfidence: d.reraNumber ? 'HIGH' : 'MEDIUM',
      matchBasis: d.reraNumber ? 'User-supplied GujRERA Registration No.' : 'User-supplied project name',
      relationshipType: 'SUBJECT_PROJECT',
    },
  ];

  if (d.developerName || d.companyCin) {
    initialEntities.push({
      entityType: 'COMPANY',
      displayName: d.developerName || d.companyCin || 'Subject Developer',
      identifierType: d.companyCin ? 'CIN' : undefined,
      identifierValue: d.companyCin || undefined,
      matchConfidence: d.companyCin ? 'HIGH' : 'MEDIUM',
      matchBasis: d.companyCin ? 'User-supplied MCA CIN/LLPIN' : 'User-supplied developer name (CIN pending)',
      relationshipType: 'DEVELOPS',
    });
  }

  if (d.promoterName) {
    initialEntities.push({
      entityType: 'PROMOTER',
      displayName: d.promoterName,
      matchConfidence: 'MEDIUM',
      matchBasis: 'User-supplied promoter name (DIN verification pending)',
      relationshipType: 'PROMOTES',
    });
  }

  for (const survey of d.surveyNumbers) {
    initialEntities.push({
      entityType: 'LAND_PARCEL',
      displayName: `Parcel ${survey} (${d.locality})`,
      identifierType: 'SURVEY_NO',
      identifierValue: survey,
      matchConfidence: 'HIGH',
      matchBasis: 'User-supplied Survey/Block/FP identifier',
      relationshipType: 'LAND_PARCEL_OF',
    });
  }

  const investigation = await db.riskInvestigation.create({
    data: {
      referenceCode,
      ownerUserId: session.user.id,
      subjectName: d.subjectName,
      reraNumber: d.reraNumber || null,
      developerName: d.developerName || null,
      promoterName: d.promoterName || null,
      companyCin: d.companyCin || null,
      locality: d.locality,
      city: d.city,
      state: d.state,
      surveyNumbers: d.surveyNumbers,
      status: 'ENTITY_RESOLUTION',
      sourcesAttemptedJson: GUJARAT_OFFICIAL_SOURCE_REGISTRY.map((s) => ({
        code: s.code,
        sourceName: s.sourceName,
        accessClassification: s.accessClassification,
        status: s.requiresUserUploadOrManual ? 'AWAITING_UPLOAD_OR_MANUAL' : 'READY',
      })),
      entityLinks: { create: initialEntities },
      auditTrails: {
        create: {
          actorUserId: session.user.id,
          action: 'CREATED',
          ipAddress: ip,
          metadataJson: { referenceCode, subjectName: d.subjectName, reraNumber: d.reraNumber || null },
        },
      },
    },
    include: { entityLinks: true },
  });

  return NextResponse.json({ investigation }, { status: 201 });
}
