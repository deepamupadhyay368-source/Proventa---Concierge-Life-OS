import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { processEvidenceAction } from '@/lib/real-estate/evidence-service';
import { canApproveOfficialTransactionData } from '@/lib/data-intelligence/gujarat-unified-ingestion';

const ACTION_ALIAS_MAP: Record<string, 'APPROVE' | 'REJECT' | 'FLAG' | 'CORRECT'> = {
  APPROVE: 'APPROVE',
  VERIFY: 'APPROVE',
  REJECT: 'REJECT',
  FLAG: 'FLAG',
  NEEDS_CORRECTION: 'FLAG',
  REQUEST_CORRECTION: 'FLAG',
  RESTRICT_SOURCE: 'FLAG',
  CORRECT: 'CORRECT',
};

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: 'Authentication required', code: 'UNAUTHORIZED' },
        { status: 401 }
      );
    }

    const userRoles = (session.user.roles as string[]) || [];
    // Strict governance RBAC: ordinary customers and non-governance roles cannot approve official transaction data
    if (!canApproveOfficialTransactionData(userRoles)) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Authorized governance role required to review official data', code: 'FORBIDDEN' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { entityType, entityId, action, reason, correctionData } = body;

    if (!entityType || !['TRANSACTION', 'LISTING', 'JANTRI'].includes(entityType)) {
      return NextResponse.json(
        { success: false, error: 'Invalid entityType (TRANSACTION, LISTING, or JANTRI)' },
        { status: 400 }
      );
    }

    if (!entityId || typeof entityId !== 'string') {
      return NextResponse.json(
        { success: false, error: 'entityId is required' },
        { status: 400 }
      );
    }

    const normalizedAction = ACTION_ALIAS_MAP[String(action || '').toUpperCase()];
    if (!normalizedAction) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid action (APPROVE, VERIFY, REJECT, FLAG, NEEDS_CORRECTION, REQUEST_CORRECTION, RESTRICT_SOURCE, or CORRECT)',
        },
        { status: 400 }
      );
    }

    const taggedReason =
      action === 'NEEDS_CORRECTION' || action === 'REQUEST_CORRECTION'
        ? `[NEEDS_CORRECTION] ${reason || 'Correction requested by reviewer.'}`
        : action === 'RESTRICT_SOURCE'
          ? `[RESTRICTED_SOURCE] ${reason || 'Source usage restricted pending legal confirmation.'}`
          : reason;

    const ipAddress = req.headers.get('x-forwarded-for')?.split(',')[0].trim();

    const result = await processEvidenceAction({
      entityType,
      entityId,
      action: normalizedAction,
      reason: taggedReason,
      correctionData,
      reviewerUserId: session.user.id,
      reviewerEmail: session.user.email || undefined,
      ipAddress,
    });

    return NextResponse.json({
      success: true,
      decision: String(action || normalizedAction).toUpperCase(),
      reviewedBy: session.user.id,
      reviewedAt: new Date().toISOString(),
      data: result,
    });
  } catch (error: unknown) {
    console.error('[API admin/evidence/action POST]', error);
    return NextResponse.json(
      { success: false, error: 'Evidence action processing failure' },
      { status: 500 }
    );
  }
}
