// lib/email.ts
import { Resend } from 'resend';

export async function sendMonthlyRecapEmail(recipients: string[], summaryHtml: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('Missing RESEND_API_KEY environment variable.');
  }

  const resend = new Resend(apiKey);

  return await resend.emails.send({
    from: 'Poikainscoren tirehtööri <no-reply@yourdomain.com>',
    to: recipients,
    subject: 'Poikanscore Monthly Recap',
    html: summaryHtml,
  });
}