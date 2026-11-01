import { NextResponse } from 'next/server';
import { closeSeasonBets } from '@/lib/utils/closeSeasonBets';

export async function GET(request: Request) {
  try {
    // Optional: Validate cron secret header if called by Vercel Cron
    const authHeader = request.headers.get('authorization');
    if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      // Allow local testing or restrict based on your setup
    }

    const result = await closeSeasonBets();
    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Error in close-bets cron:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}