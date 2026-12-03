import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    let items: Array<Record<string, unknown>> = [];
    let valuationCases: Array<Record<string, unknown>> = [];

    try {
      const requests = await db.valuationRequest.findMany({
        where: { userId: session.user.id },
        include: {
          locality: true,
          project: true,
          payment: true,
          report: true,
          valuation: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      items = requests.map((req) => ({
        id: req.id,
        referenceNo: req.referenceNo,
        locality: req.locality.name,
        projectName: req.project?.name,
        address: req.address,
        bhk: req.bhk,
        carpetAreaSqFt: req.carpetAreaSqFt,
        status: req.status,
        paymentStatus: req.payment?.status || 'FREE_ACCESS',
        freeAccess: true,
        createdAt: req.createdAt,
        reportUrl: req.status === 'COMPLETED' ? `/price/report/${req.id}` : `/price/preview/${req.id}`,
        pdfDownloadUrl: req.status === 'COMPLETED' ? `/api/price/report/${req.id}?download=pdf` : null,
        estimatedMidpointLakhs: req.valuation?.estimatedMidpointLakhs,
        estimatedRange: req.valuation
          ? `₹${req.valuation.estimatedValueMinLakhs}L - ₹${req.valuation.estimatedValueMaxLakhs}L`
          : null,
        confidenceScore: req.valuation?.confidenceScore,
        confidenceLevel: req.valuation?.confidenceLevel,
        downloadCount: req.report?.downloadedCount || 0,
        generatedAt: req.report?.generatedAt,
      }));
    } catch (err: any) {
      if (err?.code !== 'P2021') {
        throw err;
      }
    }

    try {
      const cases = await db.valuationCase.findMany({
        where: { ownerUserId: session.user.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          referenceCode: true,
          assetCategory: true,
          propertyTitle: true,
          locality: true,
          city: true,
          status: true,
          confidenceLabel: true,
          marketValueMinPaise: true,
          marketValueMidPaise: true,
          marketValueMaxPaise: true,
          monthlyRentMidPaise: true,
          investmentValuePaise: true,
          createdAt: true,
        },
      });
      valuationCases = cases.map((c) => ({
        ...c,
        marketValueMinPaise: c.marketValueMinPaise?.toString() ?? null,
        marketValueMidPaise: c.marketValueMidPaise?.toString() ?? null,
        marketValueMaxPaise: c.marketValueMaxPaise?.toString() ?? null,
        monthlyRentMidPaise: c.monthlyRentMidPaise?.toString() ?? null,
        investmentValuePaise: c.investmentValuePaise?.toString() ?? null,
      }));
    } catch (err: any) {
      if (err?.code !== 'P2021') {
        throw err;
      }
    }

    return NextResponse.json({
      success: true,
      freeAccess: true,
      items,
      valuationCases,
    });
  } catch (err: any) {
    console.error('Error in customer valuations API:', err);
    return NextResponse.json({ success: false, error: 'Failed to fetch customer valuations.' }, { status: 500 });
  }
}
