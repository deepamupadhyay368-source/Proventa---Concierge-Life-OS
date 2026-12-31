import { Resend } from 'resend';
import { logger } from '@/lib/logger';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

const FROM = process.env.EMAIL_FROM ?? 'PROVENTA <hello@proventa.in>';
const REPLY_TO = process.env.EMAIL_REPLY_TO ?? 'support@proventa.in';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.proventa.in';

export function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeActionUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
    return escapeHtml(trimmed);
  }
  return escapeHtml(APP_URL);
}

/**
 * Pure read-only email configuration readiness snapshot (Master 5.1).
 * Never exposes secret values or triggers outbound SMTP/Resend traffic.
 */
export function getEmailConfigurationReadiness(
  env: Record<string, string | undefined> = process.env
) {
  const smtpConfigured = Boolean(env.SMTP_USER?.trim() && env.SMTP_PASS?.trim());
  const smtpService = (env.SMTP_SERVICE || 'gmail').trim().toLowerCase();
  const resendApiKeyConfigured = Boolean(env.RESEND_API_KEY?.trim());
  const fromAddress = (env.EMAIL_FROM || 'PROVENTA <hello@proventa.in>').trim();
  const usesPersonalGmailFrom = /@gmail\.com\b/i.test(fromAddress);
  const resendUsable = resendApiKeyConfigured && !usesPersonalGmailFrom;
  const warnings: string[] = [];

  if (smtpConfigured && smtpService === 'gmail' && env.NODE_ENV === 'production') {
    warnings.push('Gmail SMTP is active in production; migrate to verified domain Resend (SPF/DKIM/DMARC).');
  }
  if (resendApiKeyConfigured && usesPersonalGmailFrom) {
    warnings.push('RESEND_API_KEY is set but EMAIL_FROM uses @gmail.com; Resend fallback is disabled.');
  }
  if (!env.ADMIN_NOTIFICATION_EMAIL?.trim()) {
    warnings.push('ADMIN_NOTIFICATION_EMAIL is unset; falling back to legacy default address.');
  }

  return {
    smtpConfigured,
    smtpService,
    resendApiKeyConfigured,
    resendUsable,
    fromDomainVerifiedRequired: true,
    usesPersonalGmailFrom,
    operational: smtpConfigured || resendUsable,
    warnings,
  };
}

// Centralized email dispatcher prioritizing configured SMTP with Resend fallback.
// Never uses hardcoded onboarding@resend.dev fallback when sending domain is unverified.
export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}) {
  const replyTo = params.replyTo || REPLY_TO;

  // 1. Primary: Native Gmail SMTP (Sends authentically from proventa.in@gmail.com)
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const nodemailer = await import('nodemailer');
      const transporter = nodemailer.createTransport({
        service: process.env.SMTP_SERVICE || 'gmail',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      const info = await transporter.sendMail({
        from: `"Proventa" <${process.env.SMTP_USER}>`,
        to: params.to,
        replyTo,
        subject: params.subject,
        html: params.html,
      });

      logger.info({ to: params.to, messageId: info.messageId }, 'Email dispatched via Gmail SMTP');
      return true;
    } catch (smtpErr) {
      logger.warn({ smtpErr, to: params.to }, 'Gmail SMTP dispatch failed, trying fallback');
    }
  }

  // 2. Secondary: Resend API (requires verified non-gmail sender domain)
  if (resend && !FROM.includes('@gmail.com')) {
    try {
      await resend.emails.send({
        from: FROM,
        to: params.to,
        replyTo,
        subject: params.subject,
        html: params.html,
      });
      logger.info({ to: params.to }, 'Email dispatched via Resend');
      return true;
    } catch (resendErr) {
      logger.error({ resendErr, to: params.to }, 'Resend dispatch failed');
    }
  }

  logger.warn({ to: params.to, subject: params.subject }, 'No active email provider succeeded');
  return false;
}

export const dispatchEmail = sendEmail;

export async function sendVerificationEmail(params: {
  email: string;
  name: string;
  token: string;
}) {
  const url = `${APP_URL}/verify?token=${encodeURIComponent(params.token)}`;
  await dispatchEmail({
    to: params.email,
    subject: 'Verify your Proventa account',
    html: buildVerificationEmail({ name: params.name, url }),
  });
}

export async function sendPasswordResetEmail(params: {
  email: string;
  name: string;
  token: string;
}) {
  const url = `${APP_URL}/reset-password?token=${encodeURIComponent(params.token)}`;
  await dispatchEmail({
    to: params.email,
    subject: 'Reset your Proventa password',
    html: buildPasswordResetEmail({ name: params.name, url }),
  });
}

export interface Wave1RegistrationDetails {
  name: string;
  email: string;
  phone?: string | null;
  city: string;
  profession?: string | null;
  company?: string | null;
  membershipTier?: string | null;
  annualLifestyleSpend?: string | null;
  primaryInterests?: string[] | null;
  householdMembers?: number | null;
  dietaryPreferences?: string | null;
  frequentDestinations?: string | null;
  intendedUse?: string | null;
  urgentRequirements?: string | null;
  communicationPref?: string | null;
  referralSource?: string | null;
  linkedinUrl?: string | null;
}

export async function sendWave1RegistrationEmail(params: {
  email: string;
  name: string;
}) {
  await dispatchEmail({
    to: params.email,
    subject: "You're on the Proventa Cohort 1 list.",
    html: buildWave1RegistrationEmail({ name: params.name }),
  });
}

export async function sendWave1AdminNotificationEmail(details: Wave1RegistrationDetails) {
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || 'proventa.in@gmail.com';
  const html = buildWave1AdminNotificationEmail(details);

  await dispatchEmail({
    to: adminEmail,
    subject: `[PROVENTA COHORT 1] New Application: ${details.name} (${details.email})`,
    html,
  });
}

export async function sendWave1InvitationEmail(params: {
  email: string;
  name: string;
  token: string;
}) {
  const url = `${APP_URL}/wave1/accept?token=${encodeURIComponent(params.token)}`;
  await dispatchEmail({
    to: params.email,
    subject: 'Your invitation to Proventa Cohort 1',
    html: buildWave1InvitationEmail({ name: params.name, url }),
  });
}

export interface BookingConfirmationEmailParams {
  email: string;
  name: string;
  title: string;
  reference: string;
  vendor: string;
  notes?: string;
  actionUrl?: string;
}

export async function sendBookingConfirmationEmail(params: BookingConfirmationEmailParams) {
  await dispatchEmail({
    to: params.email,
    subject: `Confirmed: ${params.title} · Ref #${params.reference}`,
    html: buildDetailedBookingConfirmationEmail(params),
  });
}

// ============================================================
// EMAIL TEMPLATES (inline HTML — clean, premium, minimal)
// ============================================================

function emailWrapper(content: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Proventa</title>
<style>
body { margin: 0; padding: 0; background: #fafaf9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #242321; }
.wrapper { max-width: 600px; margin: 0 auto; padding: 40px 24px; }
.header { margin-bottom: 40px; }
.logo { font-size: 20px; font-weight: 600; letter-spacing: -0.5px; color: #242321; }
.logo span { color: #8a7053; font-size: 10px; font-weight: 400; letter-spacing: 2px; text-transform: uppercase; display: block; margin-top: 2px; }
.card { background: #ffffff; border: 1px solid #ebe9e6; border-radius: 8px; padding: 40px; margin: 24px 0; }
.cta { display: inline-block; background: #6d5941; color: #ffffff !important; padding: 14px 28px; border-radius: 6px; text-decoration: none; font-size: 15px; font-weight: 500; margin: 24px 0; }
.footer { margin-top: 40px; font-size: 13px; color: #928f88; line-height: 1.6; }
a { color: #6d5941; }
p { line-height: 1.7; margin: 0 0 16px; }
h2 { font-size: 22px; font-weight: 600; margin: 0 0 20px; letter-spacing: -0.5px; }
</style>
</head>
<body>
<div class="wrapper">
<div class="header"><div class="logo">PROVENTA<span>Real Estate Value Intelligence</span></div></div>
${content}
<div class="footer"><p>PROVENTA — Real Estate Value Intelligence<br>Ahmedabad &amp; Gandhinagar, Gujarat · If you did not request this, you can ignore this email safely.</p></div>
</div>
</body>
</html>`;
}

function buildVerificationEmail({ name, url }: { name: string; url: string }): string {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(url);
  return emailWrapper(`
<div class="card">
<h2>Verify your email address.</h2>
<p>Hello ${safeName},</p>
<p>Please verify your email address to activate your PROVENTA Real Estate Value Intelligence account.</p>
<a href="${safeUrl}" class="cta">Verify Email Address</a>
<p style="font-size:13px;color:#928f88;">This link expires in 24 hours. If the button doesn't work, copy and paste this URL:<br>${safeUrl}</p>
</div>`);
}

function buildPasswordResetEmail({ name, url }: { name: string; url: string }): string {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(url);
  return emailWrapper(`
<div class="card">
<h2>Reset your password.</h2>
<p>Hello ${safeName},</p>
<p>We received a request to reset your PROVENTA password. Click below to choose a new password.</p>
<a href="${safeUrl}" class="cta">Reset Password</a>
<p style="font-size:13px;color:#928f88;">This link expires in 1 hour. If you didn't request this, your password remains unchanged.</p>
</div>`);
}

function buildWave1RegistrationEmail({ name }: { name: string }): string {
  const safeName = escapeHtml(name);
  return emailWrapper(`
<div class="card">
<h2>You're on the list.</h2>
<p>Hello ${safeName},</p>
<p>Thank you for registering interest in PROVENTA Real Estate Value Intelligence.</p>
<p>When your access is ready, we will notify you directly at this address.</p>
<p>In the meantime, if you have questions, reply to this email.</p>
</div>`);
}

function buildWave1InvitationEmail({ name, url }: { name: string; url: string }): string {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(url);
  return emailWrapper(`
<div class="card">
<h2>Your invitation to PROVENTA.</h2>
<p>Hello ${safeName},</p>
<p>You've been invited to access PROVENTA Real Estate Value Intelligence.</p>
<p>Click below to complete your account setup.</p>
<a href="${safeUrl}" class="cta">Accept Invitation</a>
<p style="font-size:13px;color:#928f88;">This invitation expires in 7 days.</p>
</div>`);
}

function buildWave1AdminNotificationEmail(details: Wave1RegistrationDetails): string {
  return emailWrapper(`
<div class="card">
<div style="display:inline-block;padding:4px 10px;background:#e0f2fe;color:#0369a1;font-family:monospace;font-size:11px;font-weight:600;border-radius:4px;margin-bottom:16px;">
  NEW EARLY ACCESS APPLICATION · COHORT 1
</div>
<h2>New Application Received</h2>
<p style="color:#57544f;font-size:14px;">A prospective member has submitted their Early Access Cohort 1 registration with the following details:</p>

<table style="width:100%;border-collapse:collapse;margin:24px 0;font-size:14px;text-align:left;">
  <tbody>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;width:35%;font-weight:500;">Applicant Name</td>
      <td style="padding:10px 0;color:#0f172a;font-weight:600;">${escapeHtml(details.name)}</td>
    </tr>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;font-weight:500;">Email Address</td>
      <td style="padding:10px 0;color:#0f172a;"><a href="mailto:${encodeURIComponent(details.email)}" style="color:#0284c7;text-decoration:none;">${escapeHtml(details.email)}</a></td>
    </tr>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;font-weight:500;">Phone Number</td>
      <td style="padding:10px 0;color:#0f172a;">${escapeHtml(details.phone || 'Not provided')}</td>
    </tr>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;font-weight:500;">Target City</td>
      <td style="padding:10px 0;color:#0f172a;font-weight:600;">${escapeHtml(details.city)}</td>
    </tr>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;font-weight:500;">Profession / Role</td>
      <td style="padding:10px 0;color:#0f172a;">${escapeHtml(details.profession || 'Not provided')}</td>
    </tr>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;font-weight:500;">Organization / Company</td>
      <td style="padding:10px 0;color:#0f172a;">${escapeHtml(details.company || 'Not provided')}</td>
    </tr>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;font-weight:500;">Membership Tier Applied</td>
      <td style="padding:10px 0;color:#854d0e;font-weight:700;">${escapeHtml(details.membershipTier || 'PRIVATE_INDIVIDUAL')}</td>
    </tr>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;font-weight:500;">Annual Lifestyle Spend</td>
      <td style="padding:10px 0;color:#0f172a;font-weight:600;">${escapeHtml(details.annualLifestyleSpend || 'Not specified')}</td>
    </tr>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;font-weight:500;">Household Coverage</td>
      <td style="padding:10px 0;color:#0f172a;">${escapeHtml(details.householdMembers || 1)} Member(s)</td>
    </tr>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;font-weight:500;">Priorities / Interests</td>
      <td style="padding:10px 0;color:#0f172a;">${escapeHtml(details.primaryInterests && details.primaryInterests.length ? details.primaryInterests.join(', ') : 'None selected')}</td>
    </tr>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;font-weight:500;">Dietary / Culinary</td>
      <td style="padding:10px 0;color:#0f172a;">${escapeHtml(details.dietaryPreferences || 'None')}</td>
    </tr>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;font-weight:500;">Frequent Destinations</td>
      <td style="padding:10px 0;color:#0f172a;">${escapeHtml(details.frequentDestinations || 'None')}</td>
    </tr>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;font-weight:500;">Preferred Comm Channel</td>
      <td style="padding:10px 0;color:#0f172a;">${escapeHtml(details.communicationPref || 'EMAIL')}</td>
    </tr>
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;font-weight:500;">Referral Source / Code</td>
      <td style="padding:10px 0;color:#0f172a;">${escapeHtml(details.referralSource || 'Direct')}</td>
    </tr>
    <tr>
      <td style="padding:12px 0;color:#64748b;vertical-align:top;font-weight:500;">Intended Delegation Use</td>
      <td style="padding:12px 0;color:#0f172a;line-height:1.6;font-style:italic;">"${escapeHtml(details.intendedUse || 'No specific notes entered')}"</td>
    </tr>
  </tbody>
</table>

<div style="margin-top:24px;padding:12px 16px;background:#f8fafc;border-left:4px solid #0284c7;border-radius:4px;font-size:12px;color:#475569;">
  Logged to Proventa Operations Portal. You can invite or manage this candidate from the Admin Wave 1 dashboard.
</div>
</div>`);
}

export interface DetailedBookingConfirmationParams {
  email: string;
  name: string;
  title: string;
  category?: string;
  reference: string;
  vendor: string;
  partySize?: number;
  targetDateTime?: string;
  location?: string;
  origin?: string;
  destination?: string;
  flightNumber?: string;
  cabin?: string;
  pnr?: string;
  checkIn?: string;
  checkOut?: string;
  roomType?: string;
  amountFormatted?: string;
  notes?: string;
  specialRequests?: string;
  documents?: Array<{ name: string; url: string }>;
  actionUrl?: string;
  idempotencyKey?: string;
}

export async function sendDetailedBookingConfirmationEmail(params: DetailedBookingConfirmationParams) {
  const cat = (params.category || '').toLowerCase();
  let subjectPrefix = 'Confirmed';
  if (cat.includes('dine') || cat.includes('dining') || cat.includes('restaurant')) {
    subjectPrefix = 'Reservation Confirmed';
  } else if (cat.includes('flight') || cat.includes('aviation')) {
    subjectPrefix = 'Flight Booking Confirmed';
  } else if (cat.includes('hotel') || cat.includes('stay') || cat.includes('resort')) {
    subjectPrefix = 'Hotel Reservation Confirmed';
  }

  const subject = `${subjectPrefix}: ${params.title} · Ref #${params.reference}`;
  const html = buildDetailedBookingConfirmationEmail(params);

  return dispatchEmail({
    to: params.email,
    subject,
    html,
  });
}

function buildDetailedBookingConfirmationEmail(params: DetailedBookingConfirmationParams): string {
  const actionUrl = params.actionUrl || `${APP_URL}/dashboard`;
  const cat = (params.category || '').toLowerCase();

  let categoryBadge = 'AUTHENTIC RESERVATION CONFIRMED';
  let heading = 'Your Reservation is Confirmed';

  if (cat.includes('dine') || cat.includes('dining') || cat.includes('restaurant')) {
    categoryBadge = 'FINE DINING · CONFIRMED TABLE';
    heading = 'Your Table is Reserved';
  } else if (cat.includes('flight') || cat.includes('aviation')) {
    categoryBadge = 'EXECUTIVE AVIATION · TICKET CONFIRMED';
    heading = 'Your Flight Itinerary is Confirmed';
  } else if (cat.includes('hotel') || cat.includes('stay') || cat.includes('resort')) {
    categoryBadge = 'LUXURY HOSPITALITY · STAY CONFIRMED';
    heading = 'Your Stay is Confirmed';
  }

  // Build key-value rows based on genuinely confirmed fields
  const rows: Array<{ label: string; value: string; isHighlight?: boolean }> = [
    { label: 'Arrangement', value: params.title },
    { label: 'Venue / Partner', value: params.vendor },
    { label: 'Confirmation Ref', value: params.reference, isHighlight: true },
  ];

  if (params.partySize) {
    rows.push({ label: 'Guests / Party Size', value: `${params.partySize} Guest${params.partySize > 1 ? 's' : ''}` });
  }
  if (params.targetDateTime) {
    rows.push({ label: 'Target Date & Time', value: params.targetDateTime });
  }
  if (params.location) {
    rows.push({ label: 'Location / Address', value: params.location });
  }
  if (params.origin && params.destination) {
    rows.push({ label: 'Route', value: `${params.origin} → ${params.destination}` });
  }
  if (params.flightNumber) {
    rows.push({ label: 'Flight Number', value: params.flightNumber });
  }
  if (params.cabin) {
    rows.push({ label: 'Cabin Class', value: params.cabin });
  }
  if (params.pnr && params.pnr !== params.reference) {
    rows.push({ label: 'Airline PNR', value: params.pnr, isHighlight: true });
  }
  if (params.checkIn) {
    rows.push({ label: 'Check-In Date', value: params.checkIn });
  }
  if (params.checkOut) {
    rows.push({ label: 'Check-Out Date', value: params.checkOut });
  }
  if (params.roomType) {
    rows.push({ label: 'Room Category', value: params.roomType });
  }
  if (params.amountFormatted) {
    rows.push({ label: 'Authorized Amount', value: params.amountFormatted });
  }
  if (params.specialRequests) {
    rows.push({ label: 'Special Arrangements', value: params.specialRequests });
  }
  if (params.notes) {
    rows.push({ label: 'Concierge Notes', value: params.notes });
  }

  const tableRowsHtml = rows
    .map(
      (r) => `
    <tr style="border-bottom:1px solid #f1f5f9;">
      <td style="padding:10px 0;color:#64748b;width:35%;font-weight:500;">${escapeHtml(r.label)}</td>
      <td style="padding:10px 0;color:${r.isHighlight ? '#047857' : '#0f172a'};font-family:${r.isHighlight ? 'monospace' : 'inherit'};font-weight:${r.isHighlight ? '700' : '600'};">${escapeHtml(r.value)}</td>
    </tr>`
    )
    .join('');

  // Documents block
  let docsHtml = '';
  if (Array.isArray(params.documents) && params.documents.length > 0) {
    const docLinks = params.documents
      .map(
        (doc) => `
        <li style="margin-bottom:8px;">
          <a href="${safeActionUrl(doc.url)}" target="_blank" rel="noopener noreferrer" style="color:#6d5941;font-weight:600;text-decoration:underline;">
            📎 ${escapeHtml(doc.name)}
          </a>
        </li>`
      )
      .join('');

    docsHtml = `
    <div style="margin-top:24px;padding:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
      <h3 style="margin:0 0 12px;font-size:13px;text-transform:uppercase;letter-spacing:1px;color:#475569;">Attached Booking Documents</h3>
      <ul style="margin:0;padding-left:20px;font-size:14px;">
        ${docLinks}
      </ul>
    </div>`;
  }

  return emailWrapper(`
<div class="card">
<div style="display:inline-block;padding:4px 10px;background:#ecfdf5;color:#047857;font-family:monospace;font-size:11px;font-weight:600;border-radius:4px;margin-bottom:16px;">
  ${categoryBadge}
</div>
<h2>${heading}</h2>
<p>Hello ${escapeHtml(params.name)},</p>
<p>Your confirmed PROVENTA request has been recorded under the reference below.</p>

<table style="width:100%;border-collapse:collapse;margin:24px 0;font-size:14px;text-align:left;">
  <tbody>
    ${tableRowsHtml}
  </tbody>
</table>

${docsHtml}

<a href="${safeActionUrl(actionUrl)}" class="cta">View in PROVENTA</a>

<p style="font-size:13px;color:#928f88;margin-top:24px;">
  Your service is secured under this reference. If you require schedule modifications or additional concierge assistance, reply directly to this email or reach your dedicated desk.
</p>
</div>`);
}

export async function sendPaymentRequiredEmail(params: {
  email: string;
  name: string;
  title: string;
  amountFormatted: string;
  actionUrl: string;
}) {
  await dispatchEmail({
    to: params.email,
    subject: `Payment Authorization Required: ${params.title} · ${params.amountFormatted}`,
    html: emailWrapper(`
<div class="card">
<div style="display:inline-block;padding:4px 10px;background:#fef3c7;color:#92400e;font-family:monospace;font-size:11px;font-weight:600;border-radius:4px;margin-bottom:16px;">
  PAYMENT AUTHORIZATION REQUIRED
</div>
<h2>Payment Authorization Required</h2>
<p>Hello ${escapeHtml(params.name)},</p>
<p>Your approved PROVENTA request for <strong>${escapeHtml(params.title)}</strong> is ready to proceed upon payment authorization of <strong>${escapeHtml(params.amountFormatted)}</strong>.</p>
<a href="${safeActionUrl(params.actionUrl)}" class="cta">Authorize &amp; Pay via Secure Checkout</a>
<p style="font-size:13px;color:#928f88;">Payments are securely processed via Razorpay with encrypted UPI &amp; card settlement.</p>
</div>`),
  });
}

export async function sendPaymentConfirmedEmail(params: {
  email: string;
  name: string;
  title: string;
  amountFormatted: string;
  paymentRef: string;
  actionUrl: string;
}) {
  await dispatchEmail({
    to: params.email,
    subject: `Payment Confirmed: ${params.title} · Ref #${params.paymentRef}`,
    html: emailWrapper(`
<div class="card">
<div style="display:inline-block;padding:4px 10px;background:#ecfdf5;color:#047857;font-family:monospace;font-size:11px;font-weight:600;border-radius:4px;margin-bottom:16px;">
  PAYMENT CONFIRMED &amp; CAPTURED
</div>
<h2>Payment Verified Successfully</h2>
<p>Hello ${escapeHtml(params.name)},</p>
<p>We've received your payment of <strong>${escapeHtml(params.amountFormatted)}</strong> (Ref #${escapeHtml(params.paymentRef)}) for <strong>${escapeHtml(params.title)}</strong>.</p>
<p>Your PROVENTA order has been confirmed and queued for processing.</p>
<a href="${safeActionUrl(params.actionUrl)}" class="cta">View Status in PROVENTA</a>
</div>`),
  });
}

export async function sendExecutionFailureEmail(params: {
  email: string;
  name: string;
  title: string;
  reason: string;
  actionUrl: string;
}) {
  await dispatchEmail({
    to: params.email,
    subject: `PROVENTA Request Update: ${params.title}`,
    html: emailWrapper(`
<div class="card">
<div style="display:inline-block;padding:4px 10px;background:#fee2e2;color:#991b1b;font-family:monospace;font-size:11px;font-weight:600;border-radius:4px;margin-bottom:16px;">
  MANUAL REVIEW INITIATED
</div>
<h2>Our Team Is Reviewing Your Request</h2>
<p>Hello ${escapeHtml(params.name)},</p>
<p>While processing <strong>${escapeHtml(params.title)}</strong>, our gateway encountered a condition requiring manual review: <em>${escapeHtml(params.reason)}</em>.</p>
<p>An authorised PROVENTA specialist will follow up directly on your request.</p>
<a href="${safeActionUrl(params.actionUrl)}" class="cta">View Updates in PROVENTA</a>
</div>`),
  });
}

export async function sendCancellationRefundEmail(params: {
  email: string;
  name: string;
  title: string;
  refundAmountFormatted?: string;
  cancellationRef: string;
  actionUrl: string;
}) {
  await dispatchEmail({
    to: params.email,
    subject: `Cancelled & Refund Initiated: ${params.title} · Ref #${params.cancellationRef}`,
    html: emailWrapper(`
<div class="card">
<div style="display:inline-block;padding:4px 10px;background:#f1f5f9;color:#475569;font-family:monospace;font-size:11px;font-weight:600;border-radius:4px;margin-bottom:16px;">
  CANCELLATION PROCESSED
</div>
<h2>Order Cancelled</h2>
<p>Hello ${escapeHtml(params.name)},</p>
<p>Your request for <strong>${escapeHtml(params.title)}</strong> has been cancelled under reference <strong>#${escapeHtml(params.cancellationRef)}</strong>.</p>
${params.refundAmountFormatted ? `<p>A refund of <strong>${escapeHtml(params.refundAmountFormatted)}</strong> has been initiated back to your original payment method.</p>` : ''}
<a href="${safeActionUrl(params.actionUrl)}" class="cta">View Activity in Dashboard</a>
</div>`),
  });
}

