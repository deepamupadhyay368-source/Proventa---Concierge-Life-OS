import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth/session';
import { checkRateLimitAsync } from '@/lib/real-estate-intelligence/rate-limit';
import { evaluateConstructionQuality } from '@/lib/valuation-intelligence/construction-quality-engine';

const itemSchema = z.object({
  id: z.string().min(1).max(80),
  system: z.enum([
    'CONCRETE_CEMENT_REINFORCEMENT',
    'FOUNDATION_STRUCTURAL',
    'WATERPROOFING_MASONRY_FACADE',
    'FLOORING_FINISHES_FITTINGS',
    'MEP_FIRE_LIFTS_HVAC',
  ]),
  componentName: z.string().min(2).max(160),
  isStructuralCritical: z.boolean(),
  specifiedMaterialOrGrade: z.string().max(240).nullable(),
  claimedInstalledMaterial: z.string().max(240).nullable(),
  evidenceClass: z.enum([
    'INDEPENDENTLY_TESTED',
    'TRANSACTION_VERIFIED',
    'DOCUMENT_SUPPORTED',
    'DEVELOPER_DECLARED',
    'VISUALLY_OBSERVED',
    'UNKNOWN',
  ]),
  sourceArtifactKind: z.enum([
    'NABL_LAB_TEST_REPORT',
    'NDT_STRUCTURAL_AUDIT',
    'REGISTERED_SPEC_ANNEXURE',
    'BOQ_OR_TENDER_SPEC',
    'PURCHASE_INVOICE',
    'SITE_PHOTOGRAPH',
    'DEVELOPER_BROCHURE',
    'VISUAL_WALKTHROUGH',
    'NONE',
  ]),
  evidenceReference: z.string().max(300).nullable(),
  inspectionDateIso: z.string().max(64).nullable(),
  documentedRemediationCostRupees: z.number().nonnegative().nullable().optional(),
  documentedAnnualMaintenanceDeltaRupees: z.number().nonnegative().nullable().optional(),
  remediationBasisNote: z.string().max(400).nullable().optional(),
});

const payloadSchema = z.object({
  items: z.array(itemSchema).min(1).max(100),
});

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const rl = await checkRateLimitAsync(`val:construction:${session.user.id}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid construction quality payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const assessment = evaluateConstructionQuality(parsed.data.items);
  return NextResponse.json({ assessment }, { status: 200 });
}
