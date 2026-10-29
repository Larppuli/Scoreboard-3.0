// lib/email.ts
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendMonthlyRecapEmail(recipients: string[], summaryHtml: string) {
  return await resend.emails.send({
    from: 'Poikainscoren tirehtööri <no-reply@yourdomain.com>',
    to: recipients,
    subject: 'Poikanscore Monthly Recap',
    html: summaryHtml,
  });
}