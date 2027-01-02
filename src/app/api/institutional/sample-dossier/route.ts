import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildInstitutionalPortfolioDossierPdf,
  buildInstitutionalSamplePropertyDossierPdf,
} from '@/lib/institutional/dossier-pdf';
import {
  buildRateLimitHeaders,
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';

export const dynamic = 'force-dynamic';

const portfolioPdfSchema = z.object({
  portfolioName: z.string().trim().min(2).max(120),
  organisationName: z.string().trim().max(120).optional().nullable(),
  isDemonstration: z.boolean().default(false),
  properties: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        title: z.string().trim().min(1).max(160),
        locality: z.string().trim().min(1).max(100),
        city: z.string().trim().min(1).max(80),
        assetCategory: z.string().trim().min(1).max(80),
        promoter: z.string().trim().max(120).optional().nullable(),
        projectName: z.string().trim().max(140).optional().nullable(),
        areaSqFt: z.number().positive().optional().nullable(),
        valuationMidLakhs: z.number().positive().optional().nullable(),
        valuationMinLakhs: z.number().positive().optional().nullable(),
        valuationMaxLakhs: z.number().positive().optional().nullable(),
        confidenceLabel: z.string().trim().min(1).max(40),
        riskStatus: z.string().trim().min(1).max(40),
        evidenceStatus: z.string().trim().min(1).max(40),
        unresolvedIssues: z.array(z.string().max(200)).max(20).optional(),
      })
    )
    .min(1)
    .max(50),
});

export async function GET(req: NextRequest) {
  const ip = getClientIpFromHeaders(req.headers);
  const rl = await checkRateLimitAsync(`inst-sample-dossier:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please retry shortly.' },
      { status: 429, headers: buildRateLimitHeaders(rl) }
    );
  }

  const type = req.nextUrl.searchParams.get('type') === 'portfolio' ? 'portfolio' : 'property';

  const result =
    type === 'portfolio'
      ? buildInstitutionalPortfolioDossierPdf({
          portfolioName: 'Sample Gujarat Institutional Collateral Pool (DEMONSTRATION)',
          organisationName: 'DEMO ORGANISATION — FORMAT PREVIEW ONLY',
          isDemonstration: true,
          properties: [
            {
              id: 'demo-01',
              title: 'Sample Office Floorplate (SG Highway)',
              locality: 'Prahlad Nagar',
              city: 'Ahmedabad',
              assetCategory: 'COMMERCIAL_OFFICE',
              promoter: 'Demo Promoter A',
              confidenceLabel: 'INSUFFICIENT_DATA',
              riskStatus: 'PENDING_VERIFICATION',
              evidenceStatus: 'DEMONSTRATION',
              unresolvedIssues: ['Authorised Index-II extract pending', 'Advocate 30-year title search required'],
            },
            {
              id: 'demo-02',
              title: 'Sample Logistics Shed (Sanand Belt)',
              locality: 'Sanand',
              city: 'Ahmedabad',
              assetCategory: 'WAREHOUSE_LOGISTICS',
              promoter: 'Demo Promoter A',
              confidenceLabel: 'INSUFFICIENT_DATA',
              riskStatus: 'SOURCE_UNAVAILABLE',
              evidenceStatus: 'DEMONSTRATION',
              unresolvedIssues: ['Verified GIDC/NA zoning & FSI confirmation required'],
            },
            {
              id: 'demo-03',
              title: 'Sample Residential Tower Unit (GIFT City)',
              locality: 'GIFT City',
              city: 'Gandhinagar',
              assetCategory: 'RESIDENTIAL_APARTMENT',
              promoter: 'Demo Promoter B',
              confidenceLabel: 'INSUFFICIENT_DATA',
              riskStatus: 'NOT_LOCATED',
              evidenceStatus: 'DEMONSTRATION',
              unresolvedIssues: ['BU / Occupancy certificate not yet uploaded'],
            },
          ],
        })
      : buildInstitutionalSamplePropertyDossierPdf();

  return new NextResponse(new Uint8Array(result.pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="PROVENTA-${result.reportId}.pdf"`,
      'X-Content-Type-Options': 'nosniff',
      'X-Proventa-Report-Id': result.reportId,
      'X-Proventa-Report-Sha256': result.sha256,
      'X-Proventa-Report-Classification': 'DEMONSTRATION',
      'Cache-Control': 'no-store',
    },
  });
}

export async function POST(req: NextRequest) {
  const ip = getClientIpFromHeaders(req.headers);
  const rl = await checkRateLimitAsync(`inst-portfolio-pdf:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please retry shortly.' },
      { status: 429, headers: buildRateLimitHeaders(rl) }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = portfolioPdfSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid portfolio dossier payload.', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const result = buildInstitutionalPortfolioDossierPdf(parsed.data);

  return new NextResponse(new Uint8Array(result.pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="PROVENTA-${result.reportId}.pdf"`,
      'X-Content-Type-Options': 'nosniff',
      'X-Proventa-Report-Id': result.reportId,
      'X-Proventa-Report-Sha256': result.sha256,
      'Cache-Control': 'no-store',
    },
  });
}
