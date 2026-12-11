import { Resend } from 'resend';

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function sendSeasonRecapEmail(
  recipients: string[],
  seasonName: string,
  summaryHtml: string
) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('Missing RESEND_API_KEY environment variable.');
  }

  const fromAddress =
    process.env.EMAIL_FROM ??
    'Poikainscoren tirehtööri <onboarding@resend.dev>';

  const resend = new Resend(apiKey);

  const { data, error } = await resend.emails.send({
    from: fromAddress,
    to: recipients,
    subject: `Poikainscore – ${seasonName} Recap`,
    html: summaryHtml,
    text: stripHtml(summaryHtml),
  });

  if (error) {
    throw new Error(`Resend failed (${error.name}): ${error.message}`);
  }

  return data;
}