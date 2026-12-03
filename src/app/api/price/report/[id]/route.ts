import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import { verifyReportAccessToken } from '@/lib/valuation/report-token';
import { calculateValuationForRequest, type ValuationEngineResult } from '@/lib/valuation/engine';
import { buildRateLimitHeaders, checkRateLimitAsync } from '@/lib/real-estate-intelligence/rate-limit';
import { buildRealEstateReport } from '@/lib/real-estate-intelligence/report-generator';
import { renderIntelligenceReportPdf } from '@/lib/real-estate-intelligence/pdf-builder';

export const dynamic = 'force-dynamic';

// AUDIT-DEFECT-04: Strict Cache-Control headers for sensitive asset valuation dossiers
const sensitiveCacheHeaders = {
  'Cache-Control': 'private, no-store, no-cache, must-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
};

function jsonResponse(data: any, init?: { status?: number; headers?: HeadersInit }) {
  return NextResponse.json(data, {
    status: init?.status ?? 200,
    headers: {
      ...sensitiveCacheHeaders,
      ...(init?.headers || {}),
    },
  });
}

async function authorizeReportAccess(
  req: NextRequest,
  requestRecord: { id: string; userId: string },
  existingSession?: Awaited<ReturnType<typeof getSession>>
) {
  const session = existingSession !== undefined ? existingSession : await getSession();
  if (session?.user?.id) {
    const roles = (session.user.roles || []).map((r: string) => r.toUpperCase());
    const isOwner = session.user.id === requestRecord.userId;
    const isAdmin = roles.some((r: string) => ['ADMIN', 'SUPER_ADMIN', 'FOUNDER', 'CONCIERGE'].includes(r));

    if (isOwner) {
      return { ok: true as const, userId: session.user.id, authorizationType: 'SESSION' as const };
    }
    if (isAdmin) {
      return { ok: true as const, userId: session.user.id, authorizationType: 'ADMIN' as const };
    }

    return {
      ok: false as const,
      response: jsonResponse(
        {
          success: false,
          error: 'UNAUTHORIZED: You do not have permission to view another customer’s private valuation report.',
        },
        { status: 403 }
      ),
    };
  }

  const token =
    req.nextUrl.searchParams.get('token') ||
    req.headers.get('x-report-access-token') ||
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

  if (token) {
    const tokenResult = verifyReportAccessToken(token, requestRecord.id);
    if (tokenResult.valid && tokenResult.payload?.userId === requestRecord.userId) {
      return {
        ok: true as const,
        userId: tokenResult.payload.userId,
        authorizationType: 'SIGNED_TOKEN' as const,
      };
    }
    if (tokenResult.error === 'TOKEN_EXPIRED') {
      return {
        ok: false as const,
        response: jsonResponse(
          {
            success: false,
            error: 'EXPIRED_TOKEN: The report access link has expired. Please sign in or request a renewed access link.',
          },
          { status: 401 }
        ),
      };
    }
    if (tokenResult.error === 'TOKEN_REQUEST_MISMATCH') {
      return {
        ok: false as const,
        response: jsonResponse(
          {
            success: false,
            error: 'INVALID_TOKEN: This access token is not authorized for this specific valuation dossier.',
          },
          { status: 401 }
        ),
      };
    }
    return {
      ok: false as const,
      response: jsonResponse(
        {
          success: false,
          error: 'INVALID_TOKEN: Invalid, malformed, or tampered report access token.',
        },
        { status: 401 }
      ),
    };
  }

  return {
    ok: false as const,
    response: jsonResponse(
      {
        success: false,
        error: 'AUTHENTICATION_REQUIRED: An active authenticated session or a valid signed email access token is required to view this valuation dossier.',
      },
      { status: 401 }
    ),
  };
}

function isRevoked(request: { payment?: { status?: string } | null; report?: { status?: string } | null }): boolean {
  return request.payment?.status === 'REFUNDED' || request.report?.status === 'ARCHIVED';
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: requestId } = await params;

    if (!requestId) {
      return jsonResponse({ success: false, error: 'Missing report identifier.' }, { status: 400 });
    }

    const request = await db.valuationRequest.findUnique({
      where: { id: requestId },
      include: {
        payment: true,
        report: true,
        locality: true,
        project: true,
      },
    });

    if (!request) {
      return jsonResponse({ success: false, error: 'Valuation report not found.' }, { status: 404 });
    }

    // 1. Strict Authentication & Authorization Guard (SEC-02)
    const authResult = await authorizeReportAccess(req, request);
    if (!authResult.ok) {
      return authResult.response;
    }

    // 2. Preserve Historical Refund & Archive Revocation Guard (Free-Access Policy removes unpaid restriction)
    if (isRevoked(request)) {
      return jsonResponse(
        {
          success: false,
          error: 'ACCESS_REVOKED: This valuation dossier has been revoked due to a processed refund or archive.',
        },
        { status: 403 }
      );
    }

    // 3. Report Generation Status Verification
    if (!request.report || request.report.status !== 'READY') {
      return jsonResponse(
        {
          success: false,
          error: 'Valuation report has not been generated yet. Generate it from preview without payment.',
          redirectUrl: `/price/preview/${request.id}`,
        },
        { status: 202 }
      );
    }

    // Increment download/view counter
    await db.valuationReport.update({
      where: { id: request.report.id },
      data: { downloadedCount: { increment: 1 } },
    });

    // Optional PDF attachment download via the canonical /api/price/report/[id]?download=pdf endpoint
    const downloadFormat = req.nextUrl.searchParams.get('download') || req.nextUrl.searchParams.get('format');
    if (downloadFormat === 'pdf') {
      const payload = request.report.reportDataJson as unknown as ValuationEngineResult;
      const reportStatus = payload?.reportStatus ?? (payload?.valuation?.estimatedMidpointLakhs ? 'COMPLETE' : 'INSUFFICIENT_EVIDENCE');
      const confidenceMap: Record<string, 'HIGH' | 'MODERATE' | 'LOW' | 'INSUFFICIENT_DATA'> = {
        HIGH: 'HIGH',
        MODERATE: 'MODERATE',
        LIMITED: reportStatus === 'INSUFFICIENT_EVIDENCE' ? 'INSUFFICIENT_DATA' : 'LOW',
      };
      const hasRange =
        payload?.valuation?.estimatedValueMinLakhs !== null &&
        payload?.valuation?.estimatedValueMinLakhs !== undefined &&
        payload?.valuation?.estimatedValueMaxLakhs !== null &&
        payload?.valuation?.estimatedValueMaxLakhs !== undefined;
      const structured = buildRealEstateReport({
        reportType: 'PROPERTY_VALUATION',
        subjectTitle: `${payload?.propertySummary?.bhk ?? request.bhk} BHK ${payload?.propertySummary?.propertyType ?? request.propertyType} — ${payload?.propertySummary?.localityName ?? request.locality?.name ?? 'Ahmedabad'} [${reportStatus}]`,
        geography: `${payload?.propertySummary?.localityName ?? request.locality?.name ?? 'Ahmedabad'}, ${request.city}, ${request.state}`,
        metrics: {
          reportStatus,
          estimatedMidpointLakhs:
            payload?.valuation?.estimatedMidpointLakhs !== null && payload?.valuation?.estimatedMidpointLakhs !== undefined
              ? `INR ${payload.valuation.estimatedMidpointLakhs} Lakhs`
              : 'INSUFFICIENT_EVIDENCE — Not Defensible',
          estimatedRangeLakhs: hasRange
            ? `INR ${payload.valuation.estimatedValueMinLakhs}L - ${payload.valuation.estimatedValueMaxLakhs}L`
            : 'INSUFFICIENT_EVIDENCE — No Monetary Figure Invented',
          estimatedPricePerSqFtCarpet:
            payload?.valuation?.estimatedPricePerSqFtCarpet !== null && payload?.valuation?.estimatedPricePerSqFtCarpet !== undefined
              ? `INR ${payload.valuation.estimatedPricePerSqFtCarpet}/sq.ft`
              : 'N/A (Insufficient Evidence)',
          jantriBenchmarkLakhs:
            payload?.valuation?.jantriBenchmarkLakhs !== null && payload?.valuation?.jantriBenchmarkLakhs !== undefined
              ? `INR ${payload.valuation.jantriBenchmarkLakhs} Lakhs`
              : 'Not Indexed',
          grossRentalYieldPercent: payload?.valuation?.grossRentalYieldPercent ?? 'N/A',
          indicativeMonthlyRentRupees: payload?.valuation?.indicativeMonthlyRentRupees ?? 'N/A',
          confidenceScore: payload?.valuation?.confidenceScore ?? 0,
          eligibleCompsCount: payload?.valuation?.eligibleCompsCount ?? 0,
          methodologyVersion: payload?.methodologyVersion ?? 'v1.0.0',
        },
        methodology:
          payload?.methodologyHighlights?.carpetAreaNormalisation ||
          'Independent 5-methodology evaluation (Sales Comparison, Income Capitalisation, Cost Approach, Land Residual, DCF) with strict evidence gating.',
        dataSources: ['PROVENTA Verified Registered Deeds', 'Gujarat Jantri Benchmark', 'Observed Market Listings', 'Verified Rental Observations'],
        confidenceLevel:
          reportStatus === 'INSUFFICIENT_EVIDENCE'
            ? 'INSUFFICIENT_DATA'
            : (confidenceMap[String(payload?.valuation?.confidenceLevel || '')] ?? 'MODERATE'),
        assumptions: [
          ...(Array.isArray(payload?.methodEvaluations)
            ? payload.methodEvaluations.map(
                (m) =>
                  `${m.label} [${m.status}]: ${m.indicatedMidpointLakhs !== null ? `INR ${m.indicatedMidpointLakhs}L` : 'Not Defensible'} — ${m.explanation}`
              )
            : []),
          payload?.methodologyHighlights?.floorAdjustmentRule || 'Standard floor adjustment',
          payload?.methodologyHighlights?.ageDepreciationRule || 'Standard age depreciation',
        ],
        limitations: [
          ...(Array.isArray(payload?.missingEvidence) ? payload.missingEvidence.map((e) => `Missing Evidence: ${e}`) : []),
          ...(Array.isArray(payload?.nextSteps) ? payload.nextSteps.map((s) => `Next Step: ${s}`) : []),
          ...(payload?.disclaimers || ['Not a statutory or bank-certified valuation.']),
        ],
      });
      const { pdfBuffer, sha256 } = renderIntelligenceReportPdf({
        ...structured,
        reportReference: request.report.reportReference,
      });

      return new NextResponse(new Uint8Array(pdfBuffer), {
        status: 200,
        headers: {
          ...sensitiveCacheHeaders,
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${request.report.reportReference}.pdf"`,
          'Content-Length': String(pdfBuffer.length),
          'X-Content-SHA256': sha256,
        },
      });
    }

    return jsonResponse({
      success: true,
      freeAccess: true,
      reportReference: request.report.reportReference,
      status: request.report.status,
      generatedAt: request.report.generatedAt,
      reportData: request.report.reportDataJson,
      authorizationType: authResult.authorizationType,
      pdfDownloadUrl: `/api/price/report/${request.id}?download=pdf`,
    });
  } catch (error: any) {
    console.error('Error fetching report:', error);
    return jsonResponse(
      { success: false, error: 'Failed to retrieve valuation report.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/price/report/[id]
 * Canonical free-access report generation endpoint for an authenticated owner/admin's ValuationRequest.
 * No payment required; preserves rate limits, ownership checks, and valuation mathematics.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: requestId } = await params;
    if (!requestId) {
      return jsonResponse({ success: false, error: 'Missing valuation request identifier.' }, { status: 400 });
    }

    const session = await getSession();
    if (!session?.user?.id) {
      return jsonResponse(
        {
          success: false,
          code: 'AUTHENTICATION_REQUIRED',
          error: 'AUTHENTICATION_REQUIRED: Please sign in to generate a valuation report.',
        },
        { status: 401 }
      );
    }

    const rl = await checkRateLimitAsync(`price-report-generate:${session.user.id}`, 15, 60_000);
    if (!rl.allowed) {
      return jsonResponse(
        { success: false, error: 'Rate limit exceeded for valuation report generation.' },
        { status: 429, headers: buildRateLimitHeaders(rl) }
      );
    }

    const request = await db.valuationRequest.findUnique({
      where: { id: requestId },
      include: {
        payment: true,
        report: true,
      },
    });

    if (!request) {
      return jsonResponse({ success: false, error: 'Valuation request not found.' }, { status: 404 });
    }

    const authResult = await authorizeReportAccess(req, request, session);
    if (!authResult.ok) {
      return authResult.response;
    }

    if (isRevoked(request)) {
      return jsonResponse(
        {
          success: false,
          error: 'ACCESS_REVOKED: This valuation dossier was previously refunded or archived.',
        },
        { status: 403 }
      );
    }

    if (request.status === 'COMPLETED' && request.report?.status === 'READY') {
      return jsonResponse(
        {
          success: true,
          freeAccess: true,
          alreadyProcessed: true,
          reportUrl: `/price/report/${request.id}`,
          pdfDownloadUrl: `/api/price/report/${request.id}?download=pdf`,
          reportReference: request.report.reportReference,
        },
        { headers: buildRateLimitHeaders(rl) }
      );
    }

    try {
      const valuationResult = await calculateValuationForRequest(request.id, {
        bypassPaymentCheck: true,
      });

      return jsonResponse(
        {
          success: true,
          freeAccess: true,
          reportStatus: valuationResult.reportStatus,
          reportUrl: `/price/report/${request.id}`,
          pdfDownloadUrl: `/api/price/report/${request.id}?download=pdf`,
          reportReference: valuationResult.reportReference,
          estimatedMidpointLakhs: valuationResult.valuation.estimatedMidpointLakhs,
          calculatedAt: valuationResult.valuation.calculatedAt,
        },
        { headers: buildRateLimitHeaders(rl) }
      );
    } catch (calcErr: any) {
      const msg = calcErr?.message || 'Valuation generation failed.';
      if (msg.includes('INSUFFICIENT_EVIDENCE') || msg.includes('VALUATION_RISK_GATE_BLOCKED') || msg.includes('UNSUPPORTED_ASSET_CLASS')) {
        return jsonResponse({ success: false, error: msg }, { status: 422 });
      }
      if (msg.includes('ACCESS_REVOKED')) {
        return jsonResponse({ success: false, error: msg }, { status: 403 });
      }
      throw calcErr;
    }
  } catch (error: any) {
    console.error('Error generating free valuation report:', error);
    return jsonResponse(
      { success: false, error: error.message || 'Failed to generate valuation report.' },
      { status: 500 }
    );
  }
}
