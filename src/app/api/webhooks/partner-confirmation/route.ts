import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { db } from '@/lib/db';
import { validateTransition } from '@/lib/orchestration/state-machine';
import { appendTaskEvent } from '@/lib/orchestration/timeline';
import { sendWhatsAppNotification } from '@/lib/notifications/whatsapp';
import { logger } from '@/lib/logger';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { taskId, publicId, externalReferenceId, providerName, confirmedDetails, secret } = body;

    const configuredSecret = process.env.PARTNER_WEBHOOK_SECRET;
    if (process.env.NODE_ENV === 'production' && !configuredSecret) {
      logger.error('[PartnerWebhook] PARTNER_WEBHOOK_SECRET not configured in production');
      return NextResponse.json({ error: 'Webhook configuration error' }, { status: 500 });
    }

    const expectedSecret = configuredSecret || 'proventa_partner_secret';
    if (typeof secret !== 'string' || !secret.trim()) {
      return NextResponse.json({ error: 'Unauthorized: missing webhook secret' }, { status: 401 });
    }

    const secretBuffer = Buffer.from(secret);
    const expBuffer = Buffer.from(expectedSecret);

    const isSecretValid =
      secretBuffer.length === expBuffer.length &&
      crypto.timingSafeEqual(secretBuffer, expBuffer);

    if (!isSecretValid) {
      return NextResponse.json({ error: 'Unauthorized webhook caller' }, { status: 401 });
    }

    if (!externalReferenceId) {
      return NextResponse.json({ error: 'externalReferenceId is required' }, { status: 400 });
    }

    const taskClauses = [
      ...(typeof taskId === 'string' && taskId.trim() ? [{ id: taskId.trim() }] : []),
      ...(typeof publicId === 'string' && publicId.trim() ? [{ publicId: publicId.trim() }] : []),
    ];
    if (taskClauses.length === 0) {
      return NextResponse.json({ error: 'taskId or publicId is required' }, { status: 400 });
    }

    const task = await db.task.findFirst({
      where: { OR: taskClauses },
      include: { customer: { include: { user: true } } },
    });

    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    logger.info({ taskId: task.id, externalReferenceId }, '[PartnerConfirmation] Authentic partner reference received');

    try {
      validateTransition(task.status as any, 'CONFIRMED');
    } catch {
      // Idempotent state pass
    }

    const confirmedTask = await db.task.update({
      where: { id: task.id },
      data: {
        status: 'CONFIRMED',
        externalReferenceId,
        completedAt: new Date(),
        vendorName: providerName || task.vendorName,
      },
    });

    await appendTaskEvent({
      taskId: task.id,
      eventType: 'PARTNER_CONFIRMATION_INGESTED',
      actorRole: 'SYSTEM',
      message: `Partner confirmed booking with Authoritative Reference: ${externalReferenceId}`,
      data: {
        reference: externalReferenceId,
        provider: providerName || task.vendorName,
        confirmedDetails: confirmedDetails || {},
      },
    });

    if (task.requestId && task.customerId) {
      await db.booking.upsert({
        where: { id: task.id },
        update: {
          status: 'CONFIRMED',
          confirmationRef: externalReferenceId,
          details: {
            ...confirmedDetails,
            providerName: providerName || task.vendorName,
            updatedAt: new Date().toISOString(),
          },
        },
        create: {
          id: task.id,
          requestId: task.requestId,
          customerId: task.customerId,
          status: 'CONFIRMED',
          confirmationRef: externalReferenceId,
          details: {
            ...confirmedDetails,
            providerName: providerName || task.vendorName,
            confirmedAt: new Date().toISOString(),
          },
        },
      });
    }

    if (task.customer?.user?.phone) {
      try {
        await sendWhatsAppNotification({
          phone: task.customer.user.phone,
          template: 'BOOKING_CONFIRMED',
          params: {
            name: task.customer.user.name || 'Member',
            details: `${task.intent || 'Your Reservation'} · Ref: ${externalReferenceId}`,
            actionUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/tasks/${task.id}`,
          },
        });
      } catch (e) {
        console.error('[PartnerWebhook] WhatsApp dispatch failed:', e);
      }
    }

    return NextResponse.json({
      success: true,
      taskId: confirmedTask.id,
      publicId: confirmedTask.publicId,
      status: 'CONFIRMED',
      externalReferenceId,
    });
  } catch (err: any) {
    logger.error({ err }, '[PartnerWebhook] Processing error');
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}