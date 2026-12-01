import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth/session';
import { checkRateLimitAsync } from '@/lib/real-estate-intelligence/rate-limit';
import { applyHumanReviewDecision } from '@/lib/data-intelligence/connectors';

function isReviewerSession(session: Awaited<ReturnType<typeof getSession>>): boolean {
  if (!session?.user?.id) return false;
  const roles = ((session.user as { roles?: string[] }).roles || []).map((r) => r.toUpperCase());
  const role = String((session.user as { role?: string }).role || '').toUpperCase();
  const allowed = ['ADMIN', 'SUPER_ADMIN', 'FOUNDER', 'MODERATOR', 'ANALYST', 'RESEARCH_ANALYST'];
  return allowed.includes(role) || roles.some((r) => allowed.includes(r));
}

const reviewDecisionSchema = z.object({
  candidateId: z.string().min(4).max(120),
  action: z.enum(['APPROVE_AND_INGEST', 'REJECT', 'FLAG_FOR_CORRECTION']),
  reason: z.string().min(3).max(500),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!isReviewerSession(session)) {
    return NextResponse.json({ error: 'Forbidden: Admin or Analyst reviewer role required.' }, { status: 403 });
  }

  const rl = await checkRateLimitAsync(`admin:research-lab:review:${session.user.id}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = reviewDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid human-review payload.', issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const decision = await applyHumanReviewDecision({
      candidateId: parsed.data.candidateId,
      action: parsed.data.action,
      reason: parsed.data.reason,
      reviewerUserId: session.user.id,
      reviewerEmail: session.user.email ?? null,
    });
    return NextResponse.json({ ok: true, decision }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to apply review decision.';
    const status = message.includes('not found') ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
