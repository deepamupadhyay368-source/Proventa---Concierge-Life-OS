import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAuth } from '@/lib/auth/session';
import { isAppError } from '@/lib/errors';
import { trackEvent } from '@/lib/analytics';

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const userRoles = (user.roles || []) as string[];
    if (userRoles.some((r) => ['ADMIN', 'SUPER_ADMIN', 'FOUNDER'].includes(r))) {
      return NextResponse.json(
        { error: 'Administrative and Founder accounts cannot be deleted via customer self-service endpoint.', code: 'FORBIDDEN' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));

    if (body.confirmation !== 'DELETE_MY_ACCOUNT') {
      return NextResponse.json(
        { error: 'Confirmation string DELETE_MY_ACCOUNT is required to execute deletion' },
        { status: 400 }
      );
    }

    const timestamp = new Date();
    const anonymizedEmail = `deleted-${user.id}-${Date.now()}@anonymized.proventa.in`;

    // Atomic DPDP erasure + audit log + security event + session revocation
    await db.$transaction([
      db.auditLog.create({
        data: {
          actorId: user.id,
          actorRole: 'CUSTOMER',
          action: 'DELETE_DATA',
          resourceType: 'User',
          resourceId: user.id,
          after: {
            requestedAt: timestamp.toISOString(),
            dpdpCompliance: 'Right to Erasure fulfilled',
          },
        },
      }),
      db.securityEvent.create({
        data: {
          type: 'ACCOUNT_LOCKED',
          userId: user.id,
          details: { reason: 'Customer invoked DPDP right to erasure' },
        },
      }),
      db.user.update({
        where: { id: user.id },
        data: {
          email: anonymizedEmail,
          name: 'Deleted User',
          phone: null,
          status: 'DELETED',
          deletedAt: timestamp,
        },
      }),
      db.session.deleteMany({
        where: { userId: user.id },
      }),
    ]);

    void trackEvent({
      event: 'customer_account_deleted',
      userId: user.id,
    });

    return NextResponse.json({
      success: true,
      message: 'Your account and personal identifying data have been erased in compliance with DPDP.',
    });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.statusCode });
    }
    return NextResponse.json({ error: 'Account deletion failed.' }, { status: 500 });
  }
}
