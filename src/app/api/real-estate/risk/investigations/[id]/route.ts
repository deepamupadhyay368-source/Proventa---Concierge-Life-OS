import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';

function serializeInvestigation(inv: any) {
  return {
    ...inv,
    financialPeriods: (inv.financialPeriods || []).map((p: any) => ({
      ...p,
      estimatedLandCostPaise: p.estimatedLandCostPaise?.toString() ?? null,
      estimatedConstructionCostPaise: p.estimatedConstructionCostPaise?.toString() ?? null,
      totalEstimatedCostPaise: p.totalEstimatedCostPaise?.toString() ?? null,
      collectionsReportedPaise: p.collectionsReportedPaise?.toString() ?? null,
      depositedIn70PctAccountPaise: p.depositedIn70PctAccountPaise?.toString() ?? null,
      withdrawnAmountPaise: p.withdrawnAmountPaise?.toString() ?? null,
      expenditureReportedPaise: p.expenditureReportedPaise?.toString() ?? null,
    })),
    documents: (inv.documents || []).map((d: any) => ({
      ...d,
      contentBase64: undefined, // Never leak raw binary in JSON list
    })),
  };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { id } = await context.params;
  const inv = await db.riskInvestigation.findUnique({
    where: { id },
    include: {
      entityLinks: { orderBy: { createdAt: 'asc' } },
      documents: { orderBy: { createdAt: 'desc' } },
      titleRecords: { orderBy: { createdAt: 'asc' } },
      litigationCases: { orderBy: { createdAt: 'desc' } },
      financialPeriods: { orderBy: { asOfDate: 'asc' } },
      findings: { orderBy: [{ isCriticalOverride: 'desc' }, { createdAt: 'desc' }] },
      scoreSnapshots: { orderBy: { version: 'desc' }, take: 5 },
      monitoringSubscriptions: true,
      auditTrails: { orderBy: { createdAt: 'desc' }, take: 30 },
    },
  });

  if (!inv) {
    return NextResponse.json({ error: 'Investigation not found.' }, { status: 404 });
  }

  // Strict tenant isolation
  const roles = (session.user as { roles?: string[] }).roles || [];
  const isAdmin = roles.some((r) => ['SUPER_ADMIN', 'FOUNDER', 'ADMIN'].includes(r));
  if (inv.ownerUserId !== session.user.id && !isAdmin) {
    return NextResponse.json({ error: 'Forbidden: cross-tenant investigation access denied.' }, { status: 403 });
  }

  return NextResponse.json({ investigation: serializeInvestigation(inv) });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { id } = await context.params;
  const inv = await db.riskInvestigation.findUnique({
    where: { id },
    select: { id: true, ownerUserId: true },
  });

  if (!inv) {
    return NextResponse.json({ error: 'Investigation not found.' }, { status: 404 });
  }
  if (inv.ownerUserId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden: only the owner can delete this investigation.' }, { status: 403 });
  }

  await db.riskInvestigation.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
