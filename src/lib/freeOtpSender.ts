/**
 * Multi-channel Free OTP Delivery Helper for Stuvvy.
 *
 * Supported zero-cost & production transports (checked in priority order):
 *  1. SMS Gateways (when configured):
 *     - Fast2SMS (`FAST2SMS_API_KEY`) — India SMS OTP / Quick route
 *     - MSG91 (`MSG91_AUTH_KEY`, optional `MSG91_TEMPLATE_ID`) — OTP v5 API
 *  2. 100% Free Real Email OTP (when email gateway env is configured & recipient email exists):
 *     - Resend Free Tier (`RESEND_API_KEY`, 3,000 emails/month)
 *     - Brevo Free Tier (`BREVO_API_KEY`, 300 emails/day)
 *     - Free Google Apps Script Mailer Webhook (`OTP_EMAIL_WEBHOOK_URL` / `ADMIN_EMAIL_WEBHOOK_URL` /
 *       `CONTACT_WEBHOOK_URL` / `GOOGLE_APPS_SCRIPT_WEBHOOK_URL`) — uses Stuvvy's Gmail account at ₹0/month.
 */

export type OtpDeliveryChannel = 'sms' | 'email' | 'fallback';

export interface OtpChannelCapabilities {
  smsConfigured: boolean;
  emailConfigured: boolean;
  smsProvider: string | null;
  emailProvider: string | null;
}

export interface DispatchOtpParams {
  mobile: string;
  otpCode: string;
  email?: string;
  customerName?: string;
  preferredChannel?: 'auto' | 'sms' | 'email';
}

export interface DispatchOtpResult {
  sent: boolean;
  channel: OtpDeliveryChannel;
  provider: string;
  maskedTarget: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isRealCustomerEmail(email?: string | null): boolean {
  if (!email) return false;
  const trimmed = email.trim().toLowerCase();
  if (!EMAIL_RE.test(trimmed)) return false;
  // Ignore auto-generated placeholder addresses like 9876543210@stuvvy.in
  if (/^\d{10}@stuvvy\.in$/.test(trimmed)) return false;
  return true;
}

export function maskMobileNumber(mobile: string): string {
  const digits = mobile.replace(/\D/g, '').slice(-10);
  if (digits.length < 4) return `+91 ${digits}`;
  return `+91 ${digits.slice(0, 2)}••••${digits.slice(-4)}`;
}

export function maskEmailAddress(email: string): string {
  const trimmed = email.trim();
  const [local, domain] = trimmed.split('@');
  if (!local || !domain) return trimmed;
  if (local.length <= 2) return `${local[0] || '*'}*@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, Math.max(2, local.length - 2)))}@${domain}`;
}

export function getOtpChannelCapabilities(): OtpChannelCapabilities {
  const smsProvider = process.env.FAST2SMS_API_KEY
    ? 'Fast2SMS'
    : process.env.MSG91_AUTH_KEY
    ? 'MSG91'
    : null;

  const emailProvider = process.env.RESEND_API_KEY
    ? 'Resend (Free Tier)'
    : process.env.BREVO_API_KEY
    ? 'Brevo (Free Tier)'
    : process.env.OTP_EMAIL_WEBHOOK_URL ||
      process.env.ADMIN_EMAIL_WEBHOOK_URL ||
      process.env.CONTACT_WEBHOOK_URL ||
      process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL
    ? 'Gmail Apps Script Mailer (Free)'
    : null;

  return {
    smsConfigured: Boolean(smsProvider),
    emailConfigured: Boolean(emailProvider),
    smsProvider,
    emailProvider,
  };
}

async function sendViaFast2Sms(mobile: string, otpCode: string): Promise<boolean> {
  const apiKey = process.env.FAST2SMS_API_KEY || '';
  if (!apiKey) return false;
  try {
    const route = process.env.FAST2SMS_ROUTE || 'otp';
    const payload =
      route === 'otp'
        ? {
            variables_values: otpCode,
            route: 'otp',
            numbers: mobile,
          }
        : {
            message: `Your Stuvvy login OTP is ${otpCode}. Valid for 5 minutes. Sit back and relax, let Stuvvy serve you.`,
            language: 'english',
            route: 'q',
            numbers: mobile,
          };

    const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => null);
    return Boolean(data?.return === true);
  } catch {
    return false;
  }
}

async function sendViaMsg91(mobile: string, otpCode: string): Promise<boolean> {
  const authKey = process.env.MSG91_AUTH_KEY || '';
  if (!authKey) return false;
  try {
    const templateId = process.env.MSG91_TEMPLATE_ID || '';
    const url = new URL('https://control.msg91.com/api/v5/otp');
    url.searchParams.set('mobile', `91${mobile}`);
    url.searchParams.set('otp', otpCode);
    if (templateId) url.searchParams.set('template_id', templateId);

    const res = await fetch(url.toString(), {
      method: 'POST',
      headers: {
        authkey: authKey,
        'Content-Type': 'application/json',
      },
    });
    return res.ok;
  } catch {
    return false;
  }
}

function buildOtpEmailContent(otpCode: string, mobile: string, customerName?: string) {
  const greetingName = customerName ? `Hi ${customerName},` : 'Namaste,';
  const subject = `${otpCode} is your Stuvvy verification OTP`;
  const text = `${greetingName}\n\nYour 6-digit Stuvvy login OTP for +91 ${mobile} is:\n\n${otpCode}\n\nThis code is valid for 5 minutes. Do not share it with anyone.\n\nWarm regards,\nStuvvy Home Kitchen\nCoimbatore | www.stuvvy.in`;
  const html = `
    <div style="font-family: Inter, Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #FBF7EE; padding: 24px; border-radius: 16px; border: 1px solid #E4D9C5;">
      <div style="background: #0B261A; color: #FFFFFF; padding: 18px 20px; border-radius: 12px 12px 0 0;">
        <div style="font-size: 18px; font-weight: 800; letter-spacing: 0.5px;">STUVVY</div>
        <div style="font-size: 12px; color: #D49B35; margin-top: 2px;">Sit back and relax, let Stuvvy serve you.</div>
      </div>
      <div style="background: #FFFFFF; padding: 24px 20px; border-radius: 0 0 12px 12px; color: #1A1F1C;">
        <p style="font-size: 14px; margin: 0 0 12px 0;">${greetingName}</p>
        <p style="font-size: 13px; color: #525B55; margin: 0 0 18px 0;">Use the 6-digit code below to sign in securely with <strong>+91 ${mobile}</strong>:</p>
        <div style="background: #ECFDF5; border: 1px solid #BBF7D0; border-radius: 12px; padding: 16px; text-align: center; margin-bottom: 18px;">
          <span style="font-family: monospace; font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #0B261A;">${otpCode}</span>
        </div>
        <p style="font-size: 12px; color: #525B55; margin: 0;">This code expires in <strong>5 minutes</strong>. If you did not request this, you can safely ignore this email.</p>
      </div>
    </div>
  `.trim();

  return { subject, text, html };
}

export interface TransactionalEmailParams {
  to: string;
  toName?: string;
  subject: string;
  text: string;
  html: string;
  eventType?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Dispatches a transactional email using zero-cost / configured providers:
 * 1) Resend Free Tier (`RESEND_API_KEY`)
 * 2) Brevo Free Tier (`BREVO_API_KEY`)
 * 3) Free Google Apps Script Gmail Mailer (`OTP_EMAIL_WEBHOOK_URL` / `ADMIN_EMAIL_WEBHOOK_URL` / `CONTACT_WEBHOOK_URL` / `GOOGLE_APPS_SCRIPT_WEBHOOK_URL`)
 */
export async function sendStuvvyTransactionalEmail(
  params: TransactionalEmailParams
): Promise<{ sent: boolean; provider: string | null; reason?: string }> {
  if (!isRealCustomerEmail(params.to)) {
    return { sent: false, provider: null, reason: 'Invalid or placeholder email address' };
  }

  const cleanEmail = params.to.trim();
  const cleanName = (params.toName || '').trim();

  // 1. Resend (Free tier: 3,000 emails/month)
  const resendKey = process.env.RESEND_API_KEY || '';
  if (resendKey) {
    try {
      const fromAddr = process.env.RESEND_FROM_EMAIL || 'Stuvvy <orders@stuvvy.in>';
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddr,
          to: [cleanEmail],
          subject: params.subject,
          text: params.text,
          html: params.html,
        }),
      });
      if (res.ok) return { sent: true, provider: 'Resend Email' };
    } catch {}
  }

  // 2. Brevo (Free tier: 300 emails/day)
  const brevoKey = process.env.BREVO_API_KEY || '';
  if (brevoKey) {
    try {
      const senderEmail = process.env.BREVO_SENDER_EMAIL || 'orders@stuvvy.in';
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: 'Stuvvy Home Kitchen', email: senderEmail },
          to: [{ email: cleanEmail, name: cleanName || 'Stuvvy Customer' }],
          subject: params.subject,
          textContent: params.text,
          htmlContent: params.html,
        }),
      });
      if (res.ok) return { sent: true, provider: 'Brevo Email' };
    } catch {}
  }

  // 3. Free Google Apps Script Mailer Webhook (uses Stuvvy Gmail MailApp at ₹0)
  const webhookUrl =
    process.env.OTP_EMAIL_WEBHOOK_URL ||
    process.env.ADMIN_EMAIL_WEBHOOK_URL ||
    process.env.CONTACT_WEBHOOK_URL ||
    process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL ||
    '';

  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: params.eventType || 'stuvvy_transactional_email',
          to: cleanEmail,
          recipients: [cleanEmail],
          subject: params.subject,
          text: params.text,
          html: params.html,
          customerName: cleanName,
          ...(params.metadata || {}),
        }),
      });
      if (res.ok) return { sent: true, provider: 'Gmail Apps Script' };
      return { sent: false, provider: null, reason: 'Email webhook returned an error' };
    } catch {
      return { sent: false, provider: null, reason: 'Network error calling email webhook' };
    }
  }

  return { sent: false, provider: null, reason: 'No email provider configured on server' };
}

async function sendViaEmailProviders(
  email: string,
  otpCode: string,
  mobile: string,
  customerName?: string
): Promise<string | null> {
  const { subject, text, html } = buildOtpEmailContent(otpCode, mobile, customerName);
  const res = await sendStuvvyTransactionalEmail({
    to: email,
    toName: customerName,
    subject,
    text,
    html,
    eventType: 'stuvvy_otp_email',
    metadata: { otpCode, mobile },
  });
  return res.sent ? res.provider : null;
}

export async function dispatchRealOtp(params: DispatchOtpParams): Promise<DispatchOtpResult> {
  const { mobile, otpCode, email, customerName, preferredChannel = 'auto' } = params;

  // Prefer Email explicitly when requested & email exists
  if (preferredChannel === 'email' && email && isRealCustomerEmail(email)) {
    const emailProv = await sendViaEmailProviders(email, otpCode, mobile, customerName);
    if (emailProv) {
      return {
        sent: true,
        channel: 'email',
        provider: emailProv,
        maskedTarget: maskEmailAddress(email),
      };
    }
  }

  // Try SMS Gateway if configured
  if (preferredChannel !== 'email') {
    if (await sendViaFast2Sms(mobile, otpCode)) {
      return {
        sent: true,
        channel: 'sms',
        provider: 'Fast2SMS',
        maskedTarget: maskMobileNumber(mobile),
      };
    }
    if (await sendViaMsg91(mobile, otpCode)) {
      return {
        sent: true,
        channel: 'sms',
        provider: 'MSG91',
        maskedTarget: maskMobileNumber(mobile),
      };
    }
  }

  // Auto-fallback to Free Email OTP if subscriber email or input email is available
  if (email && isRealCustomerEmail(email)) {
    const emailProv = await sendViaEmailProviders(email, otpCode, mobile, customerName);
    if (emailProv) {
      return {
        sent: true,
        channel: 'email',
        provider: emailProv,
        maskedTarget: maskEmailAddress(email),
      };
    }
  }

  return {
    sent: false,
    channel: 'fallback',
    provider: 'Quick Verify',
    maskedTarget: maskMobileNumber(mobile),
  };
}
