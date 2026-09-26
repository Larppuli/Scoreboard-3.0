// app/api/cron/check-seasons/route.ts
import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase/client';
import { 
  collection, query, where, getDocs, 
  doc, updateDoc, addDoc, Timestamp 
} from 'firebase/firestore';

export async function GET(request: Request) {
  // 1. Authenticate Cron call
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const seasonsRef = collection(db, 'seasons');
    
    // 2. Query ALL currently active seasons (no date check)
    const activeSeasonsQuery = query(
      seasonsRef, 
      where('status', '==', 'active')
    );
    const activeSnap = await getDocs(activeSeasonsQuery);

    const closedSeasonsInfo = [];

    // --- STEP A: CLOSE CURRENT ACTIVE SEASON(S) IF ANY EXIST ---
    if (!activeSnap.empty) {
      for (const seasonDoc of activeSnap.docs) {
        const seasonId = seasonDoc.id;
        const seasonData = seasonDoc.data();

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

        closedSeasonsInfo.push({ id: seasonId, name: seasonData.name, winnerId: championId });
      }
    }

    // --- STEP B: START A NEW 6-MONTH SEASON ---

    const startDateJS = new Date();
    const endDateJS = new Date();
    endDateJS.setMonth(endDateJS.getMonth() + 6); // Add 6 months

    // Format season name (e.g., "Season H2 2026" or "Season 2026-09")
    const seasonName = `Season ${startDateJS.toLocaleString('default', { month: 'short' })} ${startDateJS.getFullYear()} - ${endDateJS.toLocaleString('default', { month: 'short' })} ${endDateJS.getFullYear()}`;

    const newSeasonData = {
      name: seasonName,
      status: 'active',
      startDate: Timestamp.fromDate(startDateJS),
      endDate: Timestamp.fromDate(endDateJS),
      createdAt: Timestamp.now(),
    };

    const newSeasonRef = await addDoc(collection(db, 'seasons'), newSeasonData);

    return NextResponse.json({
      success: true,
      closedSeasons: closedSeasonsInfo,
      newSeason: { id: newSeasonRef.id, ...newSeasonData },
    });

  } catch (error: any) {
    console.error('Error in season rollover cron:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}