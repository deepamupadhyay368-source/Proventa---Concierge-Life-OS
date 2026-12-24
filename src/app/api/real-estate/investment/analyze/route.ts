import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { runFullInvestmentAnalysis } from '@/lib/real-estate-intelligence/investment-engine';
import {
  buildRateLimitHeaders,
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';

const MAX_PAYLOAD_BYTES = 16_384;

const investmentAnalyzeSchema = z.object({
  purchasePriceRupees: z.number().finite().positive().max(10_000_000_000),
  stampDutyPercent: z.number().finite().min(0).max(20).default(4.9),
  registrationPercent: z.number().finite().min(0).max(10).default(1.0),
  brokeragePercent: z.number().finite().min(0).max(10).default(1.0),
  renovationCostRupees: z.number().finite().min(0).max(1_000_000_000).default(0),
  monthlyRentRupees: z.number().finite().min(0).max(100_000_000),
  annualMaintenanceRupees: z.number().finite().min(0).max(100_000_000).default(0),
  annualPropertyTaxRupees: z.number().finite().min(0).max(100_000_000).optional(),
  vacancyRatePercent: z.number().finite().min(0).max(100).default(8),
  loanToValuePercent: z.number().finite().min(0).max(95).default(70),
  interestRatePercent: z.number().finite().min(0).max(30).default(8.75),
  loanTenureYears: z.number().int().min(1).max(40).default(20),
  holdingPeriodYears: z.number().int().min(1).max(40).default(7),
  annualAppreciationPercent: z.number().finite().min(-20).max(40).default(8),
  annualRentEscalationPercent: z.number().finite().min(-10).max(25).optional(),
  scorecardInputs: z
    .object({
      locationScore: z.number().finite().min(0).max(100),
      liquidityScore: z.number().finite().min(0).max(100),
      rentalPotentialScore: z.number().finite().min(0).max(100),
      priceCompetitivenessScore: z.number().finite().min(0).max(100),
      developerRiskScore: z.number().finite().min(0).max(100),
      dataConfidenceScore: z.number().finite().min(0).max(100),
    })
    .optional(),
});

/**
 * POST /api/real-estate/investment/analyze
 * Public rate-limited deterministic calculator consumed by `/investment-intelligence` (PUBLIC_ROUTES).
 * Intentional anonymous access: performs pure deterministic math on caller-supplied inputs with
 * zero database reads/writes and zero PII exposure; report persistence remains strictly authenticated
 * via `POST /api/real-estate/reports/generate`.
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIpFromHeaders(req.headers);
    const rl = await checkRateLimitAsync(`invest:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please wait before running another analysis.' },
        { status: 429, headers: buildRateLimitHeaders(rl) }
      );
    }

    const contentLength = Number(req.headers.get('content-length') || 0);
    if (contentLength > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Request payload exceeds maximum allowed size.' },
        { status: 413, headers: buildRateLimitHeaders(rl) }
      );
    }

    const rawText = await req.text();
    if (Buffer.byteLength(rawText, 'utf8') > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Request payload exceeds maximum allowed size.' },
        { status: 413, headers: buildRateLimitHeaders(rl) }
      );
    }

    let body: unknown;
    try {
      body = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: 'Malformed JSON payload.' },
        { status: 400, headers: buildRateLimitHeaders(rl) }
      );
    }

    const parsed = investmentAnalyzeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid investment analysis inputs.', details: parsed.error.flatten().fieldErrors },
        { status: 400, headers: buildRateLimitHeaders(rl) }
      );
    }

    const result = runFullInvestmentAnalysis(parsed.data);
    return NextResponse.json(
      {
        inputs: parsed.data,
        analysis: result,
      },
      { status: 200, headers: buildRateLimitHeaders(rl) }
    );
  } catch (err) {
    console.error('[POST /api/real-estate/investment/analyze]', err);
    return NextResponse.json({ error: 'Failed to run investment analysis.' }, { status: 500 });
  }
}
