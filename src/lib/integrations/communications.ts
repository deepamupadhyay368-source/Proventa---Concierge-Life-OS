import { escapeHtml, sendEmail } from '@/lib/email/sender';

export interface OutboundMessageParams {
  recipient: string;
  channel: 'EMAIL' | 'WHATSAPP' | 'SMS' | 'IN_APP';
  subject?: string;
  content: string;
  metadata?: Record<string, any>;
}

export interface OutboundMessageResult {
  success: boolean;
  messageId: string;
  channel: string;
  status: 'DELIVERED' | 'QUEUED' | 'FAILED' | 'NOT_CONFIGURED';
  timestamp: string;
  error?: string;
}

export class DirectCommunicationsDispatcher {
  /**
   * Dispatches transactional messages through configured authoritative channels.
   * Never reports DELIVERED when no provider succeeded or when a channel adapter
   * is not configured.
   */
  static async dispatchMessage(params: OutboundMessageParams): Promise<OutboundMessageResult> {
    const { recipient, channel, subject, content } = params;
    const messageId = `MSG-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    // 1. Transactional Email via configured SMTP / Resend dispatcher
    if (channel === 'EMAIL') {
      const safeSubject = subject || 'PROVENTA Property Intelligence Update';
      try {
        const sent = await sendEmail({
          to: recipient,
          subject: safeSubject,
          html: `
            <div style="font-family: Georgia, serif; color: #141312; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e8e2d8; border-radius: 12px;">
              <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.15em; color: #8a7053; margin-bottom: 12px;">PROVENTA Real Estate Value Intelligence</div>
              <h2 style="font-weight: normal; margin-bottom: 16px;">${escapeHtml(safeSubject)}</h2>
              <div style="font-family: sans-serif; font-size: 14px; line-height: 1.6; color: #3a3835; white-space: pre-line;">${escapeHtml(content)}</div>
              <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #f0ede8; font-size: 11px; color: #8a7053; font-family: sans-serif;">
                PROVENTA — Real Estate Value Intelligence
              </div>
            </div>
          `,
        });

        if (!sent) {
          return {
            success: false,
            messageId,
            channel: 'EMAIL',
            status: 'NOT_CONFIGURED',
            timestamp: new Date().toISOString(),
            error: 'No active email provider succeeded or email credentials are not configured.',
          };
        }

        return {
          success: true,
          messageId,
          channel: 'EMAIL',
          status: 'DELIVERED',
          timestamp: new Date().toISOString(),
        };
      } catch (err) {
        console.warn('[CommunicationsDispatcher] Email transport failed:', err instanceof Error ? err.message : String(err));
        return {
          success: false,
          messageId,
          channel: 'EMAIL',
          status: 'FAILED',
          timestamp: new Date().toISOString(),
          error: 'EMAIL_TRANSPORT_ERROR',
        };
      }
    }

    // 2. WhatsApp / SMS — external provider not wired in this dispatcher
    if (channel === 'WHATSAPP' || channel === 'SMS') {
      return {
        success: false,
        messageId,
        channel,
        status: 'NOT_CONFIGURED',
        timestamp: new Date().toISOString(),
        error: `${channel} gateway provider is not configured on this dispatcher.`,
      };
    }

    // 3. IN_APP — callers must persist to Notification / RealEstateNotification tables
    return {
      success: false,
      messageId,
      channel,
      status: 'NOT_CONFIGURED',
      timestamp: new Date().toISOString(),
      error: 'IN_APP notifications must be persisted via the notification database layer.',
    };
  }
}
