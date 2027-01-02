import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildRateLimitHeaders,
  checkRateLimitAsync,
  getClientIpFromHeaders,
} from '@/lib/real-estate-intelligence/rate-limit';
import { createAuditLog } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const demoRequestSchema = z.object({
  organisation: z.string().trim().min(2, 'Organisation name is required').max(150),
  organisationType: z.enum([
    'BANK_NBFC_HFC',
    'REAL_ESTATE_AIF_FAMILY_OFFICE',
    'IBBI_REGISTERED_VALUER',
    'PROPERTY_LAW_FIRM',
    'INSTITUTIONAL_INVESTOR',
    'CORPORATE_DEVELOPER',
    'OTHER',
  ]),
  contactPerson: z.string().trim().min(2, 'Contact person is required').max(120),
  businessEmail: z.string().trim().email('Valid official business email is required').max(160),
  designation: z.string().trim().min(2, 'Designation is required').max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9()\-\s]{8,20}$/, 'Enter a valid phone number'),
  intendedUseCase: z.string().trim().min(3, 'Please specify intended use case').max(500),
  estimatedPortfolioSize: z.enum([
    '1_TO_5',
    '6_TO_25',
    '26_TO_100',
    '100_PLUS',
    'EVALUATING_SINGLE_ASSET',
  ]),
  preferredMeetingDate: z.string().trim().max(40).optional().or(z.literal('')),
  selectedPackage: z.string().trim().max(80).optional().or(z.literal('')),
  consentToContact: z.literal(true, {
    message: 'Consent to be contacted is required.',
  }),
  /** Honeypot anti-spam trap — must remain empty for legitimate human submissions. */
  websiteUrl: z.string().max(0).optional().or(z.literal('')),
});

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
}

export async function POST(req: NextRequest) {
  const ip = getClientIpFromHeaders(req.headers);
  const rl = await checkRateLimitAsync(`inst-demo-req:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests. Please wait a minute before retrying.' },
      { status: 429, headers: buildRateLimitHeaders(rl) }
    );
  }

  const rawBody = await req.json().catch(() => null);
  if (!rawBody || typeof rawBody !== 'object') {
    return NextResponse.json({ success: false, error: 'Invalid JSON request payload.' }, { status: 400 });
  }

  // Silently reject honeypot bots without disclosing anti-spam logic
  if (typeof (rawBody as Record<string, unknown>).websiteUrl === 'string' && (rawBody as Record<string, unknown>).websiteUrl !== '') {
    return NextResponse.json(
      { success: true, referenceId: 'PRV-REQ-FILTERED', message: 'Thank you. Your enquiry has been received.' },
      { status: 202 }
    );
  }

  const parsed = demoRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: 'Please review the highlighted form fields.',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const referenceId = `PRV-DEMO-${crypto
    .createHash('sha256')
    .update(`${d.organisation}:${d.businessEmail}:${Date.now()}`)
    .digest('hex')
    .slice(0, 10)
    .toUpperCase()}`;

  // Reuse existing structured audit-log service without introducing new DB tables or paid CRM integrations.
  // Never store raw phone/email unmasked in plain stdout logs.
  await createAuditLog({
    actorId: 'public-institutional-lead',
    actorRole: 'ANONYMOUS',
    action: 'CREATE',
    resourceType: 'InstitutionalEnquiry',
    resourceId: referenceId,
    after: {
      referenceId,
      organisation: d.organisation,
      organisationType: d.organisationType,
      designation: d.designation,
      maskedEmail: maskEmail(d.businessEmail),
      estimatedPortfolioSize: d.estimatedPortfolioSize,
      selectedPackage: d.selectedPackage || null,
      preferredMeetingDate: d.preferredMeetingDate || null,
      consentToContact: d.consentToContact,
      deliveryChannel: 'AUDIT_LOG_RECORDED_NO_PAID_CRM',
    },
  }).catch(() => null);

  return NextResponse.json(
    {
      success: true,
      referenceId,
      message:
        'Your institutional enquiry has been recorded. Note: automated email/CRM dispatch is not yet activated in this environment; retain your reference ID or write to institutional@proventa.in for immediate scheduling.',
      disclaimer:
        'Submitting an enquiry does NOT create a paid subscription, contract, or live underwriting engagement.',
    },
    { status: 201 }
  );
}
