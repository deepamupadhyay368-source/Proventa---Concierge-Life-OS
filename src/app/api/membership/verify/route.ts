import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { verifyPaymentSignature } from '@/lib/payments/razorpay';
import { getPlanById, isValidPlanId } from '@/lib/membership/plans';
import { createAuditLog } from '@/lib/audit';
import { z } from 'zod';

const verifyMembershipSchema = z.object({
  orderId: z.string().min(1),
  paymentId: z.string().min(1),
  signature: z.string().min(1),
  planId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const sessionUser = await requireAuth();
    const body = await req.json();
    const parsed = verifyMembershipSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', fields: parsed.error.flatten().fieldErrors },
        { status: 422 }
      );
    }

    const { orderId, paymentId, signature, planId } = parsed.data;

    // 1. Resolve Canonical Server-Side Plan (strict rejection of invalid/manipulated identifiers)
    const canonicalPlan = isValidPlanId(planId) ? getPlanById(planId) : null;
    if (!canonicalPlan) {
      return NextResponse.json(
        { error: 'Invalid membership plan specified. Must be essential, family, or premium.' },
        { status: 400 }
      );
    }

    // 2. Authoritative Signature Verification
    const isValidSignature = verifyPaymentSignature({
      orderId,
      paymentId,
      signature,
    });

    if (!isValidSignature) {
      return NextResponse.json(
        { error: 'Invalid payment signature. Verification failed.' },
        { status: 400 }
      );
    }

    // 3. Locate and Validate Payment Record (require persisted order & verify ownership + idempotency)
    const payment = await db.payment.findFirst({
      where: {
        OR: [
          { providerOrderId: orderId },
          { providerRef: paymentId },
        ],
      },
      include: {
        customer: { select: { userId: true } },
      },
    });

    if (!payment) {
      return NextResponse.json(
        { error: 'Payment order not found. Please initiate checkout again.' },
        { status: 404 }
      );
    }

    if (payment.customer?.userId && payment.customer.userId !== sessionUser.id) {
      return NextResponse.json(
        { error: 'Forbidden: payment order does not belong to the authenticated user.' },
        { status: 403 }
      );
    }

    // Validate expected currency and amount
    if (payment.currency !== 'INR') {
      return NextResponse.json(
        { error: `Invalid payment currency. Expected INR, got ${payment.currency}` },
        { status: 400 }
      );
    }
    if (payment.amount !== canonicalPlan.pricePaise) {
      return NextResponse.json(
        { error: `Payment amount mismatch. Expected ${canonicalPlan.pricePaise} paise, got ${payment.amount} paise` },
        { status: 400 }
      );
    }

    // Idempotency guard: already-captured payment returns existing active state without double-extending cycle
    if (payment.status === 'CAPTURED') {
      const existingProfile = await db.customerProfile.findUnique({
        where: { userId: sessionUser.id },
        select: {
          membershipPlan: true,
          membershipStatus: true,
          membershipStartedAt: true,
          membershipRenewsAt: true,
        },
      });
      return NextResponse.json({
        success: true,
        verified: true,
        alreadyVerified: true,
        membership: {
          plan: existingProfile?.membershipPlan ?? canonicalPlan.name,
          status: existingProfile?.membershipStatus ?? 'ACTIVE',
          price: canonicalPlan.formattedPrice,
          priceInr: canonicalPlan.priceInr,
          startedAt: existingProfile?.membershipStartedAt?.toISOString() ?? null,
          renewsAt: existingProfile?.membershipRenewsAt?.toISOString() ?? null,
        },
        message: 'Payment was already verified and membership is active.',
      });
    }

    // 4. Atomically update Payment Record to CAPTURED and activate Membership
    const now = new Date();
    const renewsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30-day monthly cycle

    const updatedProfile = await db.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'CAPTURED',
          providerRef: paymentId,
          method: 'RAZORPAY_CHECKOUT',
        },
      });

      return tx.customerProfile.upsert({
        where: { userId: sessionUser.id },
        update: {
          membershipPlan: canonicalPlan.name,
          membershipStatus: 'ACTIVE',
          membershipStartedAt: now,
          membershipRenewsAt: renewsAt,
        },
        create: {
          userId: sessionUser.id,
          city: 'Ahmedabad',
          preferredComm: 'IN_APP',
          membershipPlan: canonicalPlan.name,
          membershipStatus: 'ACTIVE',
          membershipStartedAt: now,
          membershipRenewsAt: renewsAt,
        },
      });
    });

    // 6. Security Audit Trail
    await createAuditLog({
      actorId: sessionUser.id,
      action: 'PAYMENT_CAPTURED',
      resourceType: 'MembershipSubscription',
      resourceId: updatedProfile.id,
      after: {
        plan: canonicalPlan.name,
        amountInr: canonicalPlan.priceInr,
        amountPaise: canonicalPlan.pricePaise,
        orderId,
        paymentId,
        renewsAt,
      },
    });

    return NextResponse.json({
      success: true,
      verified: true,
      membership: {
        plan: canonicalPlan.name,
        status: 'ACTIVE',
        price: canonicalPlan.formattedPrice,
        priceInr: canonicalPlan.priceInr,
        startedAt: now.toISOString(),
        renewsAt: renewsAt.toISOString(),
      },
      message: 'Payment verified and membership activated successfully.',
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError' || error?.message?.includes('Authentication')) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    console.error('[POST /api/membership/verify]', error);
    return NextResponse.json(
      { error: error.message || 'Payment verification failed' },
      { status: 500 }
    );
  }
}
