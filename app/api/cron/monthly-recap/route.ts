// app/api/cron/monthly-recap/route.ts
import { NextResponse } from 'next/server';
import { Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/firebase-admin';
import { generateMonthlySummary } from '@/lib/utils/ai';
import { sendMonthlyRecapEmail } from '@/lib/utils/email';

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  try {
    const recipientEmails = ['lauri.talvitie@hotmail.com'];

    // 3. Fetch past month's games
    const now = new Date();
    const startOfPastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfPastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    const gamesSnapshot = await adminDb
      .collection('games')
      .where('createdAt', '>=', Timestamp.fromDate(startOfPastMonth))
      .where('createdAt', '<=', Timestamp.fromDate(endOfPastMonth))
      .get();

    const pastMonthGames = gamesSnapshot.docs.map((doc) => doc.data());

    if (pastMonthGames.length === 0) {
      return NextResponse.json({ message: 'No games played last month to summarize' }, { status: 200 });
    }

    // 4. Generate AI summary
    const monthName = startOfPastMonth.toLocaleString('default', { month: 'long' });
    const summaryText = await generateMonthlySummary(monthName, pastMonthGames);

    // 5. Wrap text into HTML and send email
    const emailHtml = `
      <div style="font-family: sans-serif; background-color: #111; color: #eee; padding: 24px; border-radius: 8px;">
        <h1 style="color: #14d68f; margin-top: 0;">🏆 ${monthName} League Recap (Test)</h1>
        <div style="font-size: 15px; line-height: 1.6; color: #ddd; white-space: pre-line;">
          ${summaryText}
        </div>
      </div>
    `;

    await sendMonthlyRecapEmail(recipientEmails, emailHtml);

    return NextResponse.json({ success: true, sentTo: recipientEmails });
  } catch (error) {
    console.error('Failed to send monthly recap:', error);
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}