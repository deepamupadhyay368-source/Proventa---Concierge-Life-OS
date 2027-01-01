import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

const ADMIN_ROLES = ['SUPER_ADMIN', 'FOUNDER', 'ADMIN', 'CONCIERGE'];

async function requireAdminSession() {
  const session = await getSession();
  if (!session?.user?.id) {
    return {
      ok: false as const,
      response: NextResponse.json({ success: false, error: 'Authentication required.' }, { status: 401 }),
    };
  }
  const userRoles = (session.user.roles || []).map((r: string) => r.toUpperCase());
  const isAdmin = userRoles.some((r: string) => ADMIN_ROLES.includes(r));
  if (!isAdmin) {
    return {
      ok: false as const,
      response: NextResponse.json({ success: false, error: 'Forbidden: Admin access required.' }, { status: 403 }),
    };
  }
  return { ok: true as const, session };
}

export async function GET(req: NextRequest) {
  try {
    const authCheck = await requireAdminSession();
    if (!authCheck.ok) {
      return authCheck.response;
    }

    let requests: Array<Record<string, any>> = [];
    let pricingConfigs: Array<Record<string, any>> = [];
    let methodology: Record<string, any> | null = null;
    let localitiesCount = 0;
    let projectsCount = 0;
    let transactionsCount = 0;

    try {
      requests = await db.valuationRequest.findMany({
        include: {
          locality: true,
          project: true,
          payment: true,
          valuation: true,
          report: true,
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      pricingConfigs = await db.valuationPricingConfig.findMany({
        orderBy: { createdAt: 'desc' },
      });

      methodology = await db.valuationMethodologyVersion.findFirst({
        where: { active: true },
        orderBy: { createdAt: 'desc' },
      });

      localitiesCount = await db.locality.count();
      projectsCount = await db.project.count();
      transactionsCount = await db.propertyTransaction.count();
    } catch (dbErr: any) {
      if (dbErr?.code !== 'P2021') {
        throw dbErr;
      }
    }

    let valuationCasesCount = 0;
    let reportsCount = 0;
    try {
      valuationCasesCount = await db.valuationCase.count();
      reportsCount = await db.realEstateReport.count();
    } catch {
      // ignore if tables absent
    }

    return NextResponse.json({
      success: true,
      freeAccessActive: true,
      requests,
      pricingConfigs,
      methodology,
      stats: {
        totalRequests: requests.length,
        paidRequests: requests.filter((r) => r.payment?.status === 'CAPTURED').length,
        manualReviewQueue: requests.filter((r) => r.status === 'MANUAL_REVIEW').length,
        totalLocalities: localitiesCount,
        totalProjects: projectsCount,
        totalTransactions: transactionsCount,
        totalValuationCases: valuationCasesCount,
        totalGeneratedReports: reportsCount,
      },
    });
  } catch (error: any) {
    console.error('Admin valuations API error:', error);
    return NextResponse.json({ success: false, error: 'Failed to retrieve admin valuation data.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authCheck = await requireAdminSession();
    if (!authCheck.ok) {
      return authCheck.response;
    }

    const body = await req.json();
    const { action, requestId, newPriceRupees, refundReason } = body;

    if (action === 'APPROVE_MANUAL_REVIEW') {
      const updated = await db.valuationRequest.update({
        where: { id: requestId },
        data: {
          status: 'COMPLETED',
          valuation: {
            update: {
              isManualReviewApproved: true,
              reviewedAt: new Date(),
            },
          },
        },
      });
      return NextResponse.json({ success: true, updated });
    }

    if (action === 'UPDATE_PRICE') {
      const price = parseInt(newPriceRupees, 10);
      if (isNaN(price) || price <= 0) {
        return NextResponse.json({ success: false, error: 'Invalid price' }, { status: 400 });
      }
      const updated = await db.valuationPricingConfig.update({
        where: { reportType: 'RESIDENTIAL_STANDARD' },
        data: { priceRupees: price },
      });
      return NextResponse.json({ success: true, updated });
    }

    if (action === 'PROCESS_REFUND') {
      const payment = await db.valuationPayment.findUnique({
        where: { requestId },
      });
      if (!payment) {
        return NextResponse.json({ success: false, error: 'Payment not found' }, { status: 404 });
      }

      await db.valuationPayment.update({
        where: { id: payment.id },
        data: { status: 'REFUNDED' },
      });

      await db.valuationRefund.create({
        data: {
          paymentId: payment.id,
          amountPaise: payment.amountPaise,
          reason: refundReason || 'Manual administrative refund granted',
          status: 'PROCESSED',
          processedAt: new Date(),
        },
      });

      await db.valuationRequest.update({
        where: { id: requestId },
        data: { status: 'REJECTED', rejectionReason: refundReason || 'Refunded by administrator' },
      });

      return NextResponse.json({ success: true, message: 'Refund processed successfully' });
    }

    return NextResponse.json({ success: false, error: 'Unrecognized administrative action' }, { status: 400 });
  } catch (error: any) {
    console.error('Admin valuation action error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
