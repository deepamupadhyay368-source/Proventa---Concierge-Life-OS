import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, code: 'AUTHENTICATION_REQUIRED', error: 'Authentication required to view valuation previews.' },
        { status: 401 }
      );
    }

    const { id: requestId } = await params;

    const request = await db.valuationRequest.findUnique({
      where: { id: requestId },
      include: {
        locality: true,
        project: true,
        payment: true,
        report: true,
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    });

    if (!request) {
      return NextResponse.json(
        { success: false, error: 'Valuation request not found.' },
        { status: 404 }
      );
    }

    const userRoles = (session.user.roles || []).map((r: string) => r.toUpperCase());
    const isOwner = session.user.id === request.userId;
    const isAdmin = userRoles.some((r: string) => ['ADMIN', 'SUPER_ADMIN', 'FOUNDER', 'CONCIERGE'].includes(r));
    if (!isOwner && !isAdmin) {
      return NextResponse.json(
        { success: false, error: 'UNAUTHORIZED: You do not have permission to view another customer’s valuation preview.' },
        { status: 403 }
      );
    }

    // Pre-calculate Evidence Coverage Metrics (WITHOUT revealing prices or values)
    const minCarpet = request.carpetAreaSqFt * 0.7;
    const maxCarpet = request.carpetAreaSqFt * 1.3;

    const registeredDeedsCount = await db.propertyTransaction.count({
      where: {
        localityId: request.localityId,
        carpetAreaSqFt: { gte: minCarpet, lte: maxCarpet },
        verificationStatus: 'VERIFIED',
      },
    });

    const activeListingsCount = await db.propertyListing.count({
      where: {
        localityId: request.localityId,
        carpetAreaSqFt: { gte: minCarpet, lte: maxCarpet },
        listingStatus: 'ACTIVE',
      },
    });

    const pricingConfig = await db.valuationPricingConfig.findFirst({
      where: { reportType: 'RESIDENTIAL_STANDARD', active: true },
    });

    const isReportReady = request.status === 'COMPLETED' && request.report?.status === 'READY';
    const isPaid = request.payment?.status === 'CAPTURED';

    return NextResponse.json({
      success: true,
      requestId: request.id,
      referenceNo: request.referenceNo,
      isPaid,
      isReportReady,
      freeAccess: true,
      status: request.status,
      propertySummary: {
        address: request.address,
        localityName: request.locality.name,
        projectName: request.project?.name,
        city: request.city,
        state: request.state,
        pincode: request.pincode,
        propertyType: request.propertyType,
        bhk: request.bhk,
        carpetAreaSqFt: request.carpetAreaSqFt,
        builtUpAreaSqFt: request.builtUpAreaSqFt,
        floor: request.floor,
        totalFloors: request.totalFloors,
        propertyAgeYears: request.propertyAgeYears,
        condition: request.condition,
        furnishingStatus: request.furnishingStatus,
        parkingSpaces: request.parkingSpaces,
        transactionContext: request.transactionContext,
        createdAt: request.createdAt,
      },
      coverage: {
        localityName: request.locality.name,
        coverageLevel: request.locality.coverageLevel,
        valuationReady: request.locality.valuationReady,
        registeredDeedsCount,
        activeListingsCount,
        microMarketTotalTransactions: request.locality.totalTransactions,
        dataSources: [
          'Empirical Micro-Market Research & Observed Field Benchmarks',
          'Gujarat Real Estate Regulatory Authority (GujRERA) Public Filings',
          'Secondary Market Asking & Negotiation Spread Observations',
          'Town Planning (AUDA) Infrastructure & Spatial Layout Data',
        ],
      },
      pricing: {
        reportType: 'RESIDENTIAL_STANDARD',
        name: pricingConfig?.name || 'PROVENTA PRICE — Comprehensive Valuation Report',
        priceRupees: 0,
        standardPriceRupees: pricingConfig?.priceRupees || 999,
        discountedPriceRupees: pricingConfig?.discountedPriceRupees || 1999,
        currency: pricingConfig?.currency || 'INR',
        gstPercent: 0,
        totalAmountPaise: 0,
        isFree: true,
      },
      deliveryExpectations: {
        deliveryMethod: 'Instant Interactive Dossier + Downloadable Institutional PDF',
        deliveryTime: 'Generated immediately with free report access (no payment required)',
        guarantee: 'Full evidence ledger with traceable deed IDs and adjustment matrix',
        cancellationPolicy: 'If verified comparable deeds are insufficient (< 2 eligible comps), your request transitions cleanly to manual analyst review.',
      },
    });
  } catch (error: any) {
    console.error('Error fetching preview data:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve valuation preview.' },
      { status: 500 }
    );
  }
}
