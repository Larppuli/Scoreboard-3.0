// app/api/cron/check-seasons/route.ts
import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase/client';
import { 
  collection, query, where, getDocs, 
  doc, updateDoc, addDoc, Timestamp 
} from 'firebase/firestore';
import { createSeason } from '@/lib/utils/seasons';

export async function GET(request: Request) {
  // 1. Authenticate Vercel Cron call
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const now = Timestamp.now();

    // 2. Query active seasons whose endDate has passed (e.g. June 30 23:59:59 has passed)
    const seasonsRef = collection(db, 'seasons');
    const expiredSeasonsQuery = query(
      seasonsRef, 
      where('status', '==', 'active'),
      where('endDate', '<=', now)
    );
    const expiredSnap = await getDocs(expiredSeasonsQuery);

    if (expiredSnap.empty) {
      return NextResponse.json({ message: 'No seasons ready to close.' });
    }

    const results = [];

    for (const seasonDoc of expiredSnap.docs) {
      const seasonId = seasonDoc.id;
      const seasonData = seasonDoc.data();

      // --- STEP A: END THE CURRENT SEASON ---
      
      // Query all games in this season
      const gamesRef = collection(db, 'games');
      const gamesSnap = await getDocs(query(gamesRef, where('seasonId', '==', seasonId)));

      // Calculate player stats & leaderboard
      const playerStatsMap: Record<string, { wins: number; losses: number; played: number; points: number }> = {};

      gamesSnap.forEach((g) => {
        const game = g.data();
        const participants: string[] = game.participants || [];
        const winnerId: string = game.winnerId;

        participants.forEach((uid) => {
          if (!playerStatsMap[uid]) {
            playerStatsMap[uid] = { wins: 0, losses: 0, played: 0, points: 0 };
          }
          playerStatsMap[uid].played += 1;
          if (uid === winnerId) {
            playerStatsMap[uid].wins += 1;
            playerStatsMap[uid].points += 3;
          } else {
            playerStatsMap[uid].losses += 1;
          }
        });
      });

      const leagueTable = Object.entries(playerStatsMap)
        .map(([userId, stats]) => ({ userId, ...stats }))
        .sort((a, b) => b.points - a.points || b.wins - a.wins);

      const championId = leagueTable.length > 0 ? leagueTable[0].userId : null;

      const standingsPayload = leagueTable.map((s, index) => ({
        userId: s.userId,
        position: index + 1,
        points: s.points,
        wins: s.wins,
        losses: s.losses,
        played: s.played,
      }));

      // Lock in standings and close the season
      await updateDoc(doc(db, 'seasons', seasonId), {
        status: 'closed',
        winnerId: championId,
        standings: standingsPayload,
      });

      // --- STEP B: START THE NEW SEASON ---

      const previousEndDate = seasonData.endDate?.toDate();
      const newSeasonData = createSeason(previousEndDate);

      const newSeasonRef = await addDoc(collection(db, 'seasons'), newSeasonData);

      results.push({
        closedSeason: { id: seasonId, name: seasonData.name, winnerId: championId },
        newSeason: { id: newSeasonRef.id, name: newSeasonData.name },
      });
    }

    return NextResponse.json({ success: true, processed: results });

  } catch (error: any) {
    console.error('Error in season rollover cron:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}