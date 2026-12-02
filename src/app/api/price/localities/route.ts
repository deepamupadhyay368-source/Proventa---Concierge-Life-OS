import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    let localities: Array<Record<string, unknown>> = [];
    let pricingConfig: { priceRupees: number; discountedPriceRupees: number | null; currency: string; gstPercent: number } | null = null;
    let schemaUnavailable = false;

    try {
      localities = await db.locality.findMany({
        where: { activeStatus: true },
        include: {
          projects: {
            select: {
              id: true,
              slug: true,
              name: true,
              developer: true,
              buildingType: true,
              carpetAreaRangeMin: true,
              carpetAreaRangeMax: true,
              possessionStatus: true,
            },
            orderBy: { name: 'asc' },
          },
        },
        orderBy: { name: 'asc' },
      });

      pricingConfig = await db.valuationPricingConfig.findFirst({
        where: { reportType: 'RESIDENTIAL_STANDARD', active: true },
      });
    } catch (dbErr: any) {
      if (dbErr?.code === 'P2021') {
        schemaUnavailable = true;
      } else {
        throw dbErr;
      }
    }

    return NextResponse.json({
      success: true,
      localities,
      schemaUnavailable,
      freeAccess: true,
      pricing: {
        priceRupees: 0,
        standardPriceRupees: pricingConfig?.priceRupees || 999,
        discountedPriceRupees: pricingConfig?.discountedPriceRupees || 1999,
        currency: pricingConfig?.currency || 'INR',
        gstPercent: 0,
        isFree: true,
      },
    });
  } catch (error: any) {
    console.error('Error fetching localities:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load localities and projects.' },
      { status: 500 }
    );
  }
}
