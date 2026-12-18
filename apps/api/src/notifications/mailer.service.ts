import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.configService.get<string>('RESEND_API_KEY')?.trim());
  }

  async sendEmail(params: { to: string; subject: string; html: string; text?: string }): Promise<boolean> {
    const apiKey = this.configService.get<string>('RESEND_API_KEY')?.trim();
    const from = this.configService.get<string>('EMAIL_FROM')?.trim() || 'PostCraft AI <no-reply@postcraft.ai>';

    if (!apiKey) {
      if (this.configService.get<string>('NODE_ENV') !== 'production') {
        this.logger.log(`[DEV MAILER] To=${params.to} Subject="${params.subject}"`);
      } else {
        this.logger.warn(`RESEND_API_KEY not configured; email "${params.subject}" to ${params.to} skipped.`);
      }
      return false;
    }

    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          from,
          to: [params.to],
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
      });

      if (!res.ok) {
        const err = await res.text().catch(() => '');
        this.logger.warn(`Resend email delivery failed (${res.status}): ${err.slice(0, 200)}`);
        return false;
      }

      return true;
    } catch (error) {
      this.logger.warn(
        `Email request failed: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      return false;
    }
  }

  async sendPasswordReset(email: string, resetUrl: string) {
    return this.sendEmail({
      to: email,
      subject: 'Reset your PostCraft AI password',
      html: `<p>You requested a password reset for your <strong>PostCraft AI</strong> account.</p><p><a href="${resetUrl}">Click here to reset your password</a> (valid for 30 minutes).</p><p>If you did not request this, you can safely ignore this email.</p>`,
      text: `Reset your PostCraft AI password (valid 30 minutes): ${resetUrl}`,
    });
  }

  async sendPlannerReminder(email: string, entryTitle: string, scheduledFor: Date) {
    return this.sendEmail({
      to: email,
      subject: `Reminder: "${entryTitle}" scheduled on PostCraft AI`,
      html: `<p>Your LinkedIn content entry <strong>${entryTitle}</strong> is scheduled for ${scheduledFor.toUTCString()}.</p><p>Open your PostCraft AI Content Planner or Writer to review and publish.</p>`,
      text: `Reminder: "${entryTitle}" is scheduled for ${scheduledFor.toUTCString()} on PostCraft AI.`,
    });
  }
}
