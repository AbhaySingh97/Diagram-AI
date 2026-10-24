import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';

export interface SentEmailRecord {
  to: string;
  subject: string;
  html: string;
  sentAt: Date;
  messageId: string;
}

// In-memory test queue for inspection during automated testing and offline dev
const sentEmailsQueue: SentEmailRecord[] = [];

export function getSentEmails(): SentEmailRecord[] {
  return [...sentEmailsQueue];
}

export function clearSentEmails(): void {
  sentEmailsQueue.length = 0;
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (transporter) return transporter;

  if (env.SMTP_HOST && env.SMTP_USER) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS
      }
    });
  }
  return transporter;
}

/**
 * Send an email message with fallback to test logging queue
 */
async function sendEmail(to: string, subject: string, html: string): Promise<{ success: boolean; messageId: string }> {
  const mailTransporter = getTransporter();
  const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 7)}`;

  // Store in test queue
  sentEmailsQueue.push({
    to,
    subject,
    html,
    sentAt: new Date(),
    messageId
  });

  if (mailTransporter && process.env.NODE_ENV !== 'test') {
    try {
      const info = await mailTransporter.sendMail({
        from: env.SMTP_FROM,
        to,
        subject,
        html
      });
      return { success: true, messageId: info.messageId || messageId };
    } catch (err) {
      console.error('[EmailService] SMTP delivery failed, recorded in fallback queue:', err);
      return { success: false, messageId };
    }
  }

  // Simulated delivery for local dev and testing
  return { success: true, messageId };
}

// ============================================================================
// TEMPLATE 1: Welcome & 24-Hour Free Trial Email
// ============================================================================
export async function sendWelcomeTrialEmail(options: {
  to: string;
  name?: string | null;
  trialExpiresAt: Date;
}): Promise<{ success: boolean; messageId: string }> {
  const subject = 'Welcome to Diagram AI — Your 24-Hour Free Trial is Active!';
  const formattedExpiry = options.trialExpiresAt.toUTCString();
  const userName = options.name || 'Architect';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #09090b; color: #f4f4f5; margin: 0; padding: 24px; }
        .card { max-width: 580px; margin: 0 auto; background: #18181b; border: 1px solid #27272a; border-radius: 16px; overflow: hidden; }
        .header { background: linear-gradient(135deg, #4f46e5, #7c3aed); padding: 32px 24px; text-align: center; color: #ffffff; }
        .content { padding: 32px 24px; line-height: 1.6; }
        .badge { display: inline-block; background: #22c55e20; color: #4ade80; border: 1px solid #22c55e40; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: bold; margin-bottom: 12px; }
        .feature-list { background: #09090b; border: 1px solid #27272a; border-radius: 12px; padding: 16px 20px; margin: 20px 0; }
        .feature-item { margin: 8px 0; font-size: 13px; color: #d4d4d8; }
        .button { display: inline-block; background: #4f46e5; color: #ffffff !important; font-weight: bold; padding: 12px 28px; border-radius: 10px; text-decoration: none; margin-top: 16px; }
        .footer { border-top: 1px solid #27272a; padding: 20px; text-align: center; font-size: 11px; color: #71717a; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h1 style="margin: 0; font-size: 24px;">Diagram AI Platform</h1>
          <p style="margin: 6px 0 0 0; opacity: 0.9; font-size: 14px;">Next-Gen Autonomous Architecture Studio</p>
        </div>
        <div class="content">
          <div class="badge">24-HOUR ALL-ACCESS PASS ACTIVATED</div>
          <h2 style="margin: 0 0 12px 0; font-size: 18px; color: #ffffff;">Welcome, ${userName}!</h2>
          <p style="font-size: 14px; color: #a1a1aa;">
            Your account is ready and preloaded with an all-inclusive 24-hour full-featured pass. You have complete access to multi-LLM architecture synthesis, chaos simulation, and IaC compilers.
          </p>

          <div class="feature-list">
            <div class="feature-item">⚡ <strong>Multi-LLM Synthesis:</strong> Llama 3.3, Gemini 2.5, DeepSeek R1 & GPT-4o</div>
            <div class="feature-item">🛡️ <strong>STRIDE Threat Auditing:</strong> Automated SOC2, HIPAA & PCI-DSS scorecards</div>
            <div class="feature-item">🚀 <strong>Living Chaos Testing:</strong> Single Points of Failure & P99 latency simulation</div>
            <div class="feature-item">📦 <strong>Bi-Directional IaC:</strong> Instant Terraform, Docker Compose & Kubernetes exports</div>
          </div>

          <p style="font-size: 12px; color: #71717a;">
            Your trial expires on: <strong>${formattedExpiry}</strong>. No credit card is required.
          </p>

          <div style="text-align: center; margin: 24px 0 8px 0;">
            <a href="${env.APP_URL}" class="button">Launch Architecture Studio</a>
          </div>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} Diagram AI Enterprise. Built for systems engineers and software architects.
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail(options.to, subject, html);
}

// ============================================================================
// TEMPLATE 2: Password Reset Email with Secure Token Link
// ============================================================================
export async function sendPasswordResetEmail(options: {
  to: string;
  name?: string | null;
  resetToken: string;
}): Promise<{ success: boolean; messageId: string }> {
  const subject = 'Diagram AI — Password Reset Verification';
  const userName = options.name || 'Architect';
  const resetUrl = `${env.APP_URL}/#reset-token=${options.resetToken}&email=${encodeURIComponent(options.to)}`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #09090b; color: #f4f4f5; margin: 0; padding: 24px; }
        .card { max-width: 580px; margin: 0 auto; background: #18181b; border: 1px solid #27272a; border-radius: 16px; overflow: hidden; }
        .header { background: #1e1b4b; border-bottom: 1px solid #312e81; padding: 24px; text-align: center; color: #ffffff; }
        .content { padding: 32px 24px; line-height: 1.6; }
        .token-box { background: #09090b; border: 1px dashed #6366f1; border-radius: 10px; padding: 14px; text-align: center; font-family: monospace; font-size: 16px; color: #a5b4fc; letter-spacing: 2px; margin: 20px 0; word-break: break-all; }
        .button { display: inline-block; background: #6366f1; color: #ffffff !important; font-weight: bold; padding: 12px 28px; border-radius: 10px; text-decoration: none; }
        .footer { border-top: 1px solid #27272a; padding: 20px; text-align: center; font-size: 11px; color: #71717a; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h2 style="margin: 0; font-size: 20px; color: #a5b4fc;">Diagram AI Security</h2>
        </div>
        <div class="content">
          <h3 style="margin: 0 0 12px 0; font-size: 16px; color: #ffffff;">Hello ${userName},</h3>
          <p style="font-size: 14px; color: #a1a1aa;">
            We received a request to reset your Diagram AI account password. You can reset your password using the verification code below or by clicking the direct reset button.
          </p>

          <div class="token-box">
            ${options.resetToken}
          </div>

          <div style="text-align: center; margin: 24px 0;">
            <a href="${resetUrl}" class="button">Reset Account Password</a>
          </div>

          <p style="font-size: 12px; color: #71717a;">
            <strong>Security Notice:</strong> This link and verification token expire in exactly <strong>1 hour</strong>. If you did not request this password reset, please ignore this email; your account credentials remain secure.
          </p>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} Diagram AI Enterprise. Security Operations Center.
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail(options.to, subject, html);
}

// ============================================================================
// TEMPLATE 3: Tax Invoice & Payment Receipt Email
// ============================================================================
export async function sendPaymentReceiptEmail(options: {
  to: string;
  name?: string | null;
  invoiceNumber: string;
  planName: string;
  amountInr: string;
  subtotalInr: string;
  gstInr: string;
  paymentId: string;
  date: Date;
}): Promise<{ success: boolean; messageId: string }> {
  const subject = `Tax Invoice & Payment Receipt — ${options.invoiceNumber}`;
  const userName = options.name || 'Valued Customer';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #09090b; color: #f4f4f5; margin: 0; padding: 24px; }
        .card { max-width: 580px; margin: 0 auto; background: #18181b; border: 1px solid #27272a; border-radius: 16px; overflow: hidden; }
        .header { background: #042f2e; border-bottom: 1px solid #115e59; padding: 24px; text-align: center; color: #2dd4bf; }
        .content { padding: 32px 24px; line-height: 1.6; }
        .receipt-table { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 13px; }
        .receipt-table th { text-align: left; padding: 8px; border-bottom: 1px solid #27272a; color: #a1a1aa; font-weight: normal; }
        .receipt-table td { padding: 8px; border-bottom: 1px solid #27272a; color: #f4f4f5; }
        .total-row td { font-weight: bold; font-size: 15px; color: #2dd4bf; border-top: 2px solid #27272a; }
        .footer { border-top: 1px solid #27272a; padding: 20px; text-align: center; font-size: 11px; color: #71717a; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h2 style="margin: 0; font-size: 20px;">Payment Captured — Invoice ${options.invoiceNumber}</h2>
        </div>
        <div class="content">
          <p style="font-size: 14px; color: #a1a1aa;">
            Hi ${userName}, thank you for supporting Diagram AI. Your recurring monthly subscription has been activated.
          </p>

          <table class="receipt-table">
            <tr>
              <th>Description</th>
              <th style="text-align: right;">Amount</th>
            </tr>
            <tr>
              <td>Diagram AI — ${options.planName} Plan (Monthly License)</td>
              <td style="text-align: right;">₹${options.subtotalInr}</td>
            </tr>
            <tr>
              <td>GST (18% Integrated Goods and Services Tax)</td>
              <td style="text-align: right;">₹${options.gstInr}</td>
            </tr>
            <tr class="total-row">
              <td>Total Paid (INR)</td>
              <td style="text-align: right;">₹${options.amountInr}</td>
            </tr>
          </table>

          <div style="font-size: 12px; color: #a1a1aa; background: #09090b; padding: 12px; border-radius: 8px;">
            <div><strong>Transaction Reference:</strong> ${options.paymentId}</div>
            <div><strong>Billing Date:</strong> ${options.date.toLocaleDateString()}</div>
            <div><strong>Account Email:</strong> ${options.to}</div>
          </div>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} Diagram AI Enterprise Billing. All rights reserved.
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail(options.to, subject, html);
}
