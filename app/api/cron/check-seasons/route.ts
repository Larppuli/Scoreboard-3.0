import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase/client';
import { 
  collection, query, where, getDocs, 
  doc, updateDoc, addDoc, increment, getDoc 
} from 'firebase/firestore';
import { 
  createSeason, 
  createNextHalfYearSeason, 
  prepareCloseSeasonPayload 
} from '@/lib/utils/seasons';
import { GameDoc } from '@/app/types';

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const environments = [
      // UNCOMMENT BELOW TO INCLUDE PRODUCTION:
      // { seasonCol: 'seasons', gameCol: 'games', users: "users", name: 'Production' },
      
      // ACTIVE FOR TESTING:
      { seasonCol: 'seasons_dev', gameCol: 'games_dev', users: "users_dev", name: 'Development' }
    ];

    const results = [];

    for (const env of environments) {
      const seasonsRef = collection(db, env.seasonCol);
      const activeSnap = await getDocs(query(seasonsRef, where('status', '==', 'active')));

      const closedSeasonsInfo = [];
      let previousEndDate: Date | undefined;

      // STEP 1: CLOSE ACTIVE SEASONS
      if (!activeSnap.empty) {
        for (const seasonDoc of activeSnap.docs) {
          const seasonId = seasonDoc.id;
          const seasonData = seasonDoc.data();

          if (seasonData.endDate?.toDate) {
            previousEndDate = seasonData.endDate.toDate();
          }

          // Fetch games for this season
          const gamesSnap = await getDocs(
            query(collection(db, env.gameCol), where('seasonId', '==', seasonId))
          );
          let seasonGames = gamesSnap.docs.map((d) => d.data() as GameDoc);

          // Fallback to standard 'games' collection if games_dev is empty/shared
          if (seasonGames.length === 0 && env.gameCol !== 'games') {
            const fallbackGamesSnap = await getDocs(
              query(collection(db, 'games'), where('seasonId', '==', seasonId))
            );
            seasonGames = fallbackGamesSnap.docs.map((d) => d.data() as GameDoc);
          }

          // Generate closure payload using shared utility
          const closePayload = prepareCloseSeasonPayload(seasonGames);

          let winnerUserId: string | null = null;

          const prizeDistribution: Record<number, number> = {
            1: 100000,
            2: 50000,
            3: 25000,
            4: 10000,
          };

          for (const standing of closePayload.standings) {
            // Track season champion
            if (standing.position === 1) {
              winnerUserId = standing.userId;
              closePayload.winnerId = winnerUserId;
            }

            // Award prize based on position
            const prizeAmount = prizeDistribution[standing.position];
            if (prizeAmount) {
              const userRef = doc(db, env.users, standing.userId);
              await updateDoc(userRef, {
                balanceCents: increment(prizeAmount),
              }).catch((err) => {
                console.warn(
                  `Failed to increment balance for user ${standing.userId} (Rank ${standing.position}):`,
                  err
                );
              });
            }
          }

          // Update Season status in Firestore
          await updateDoc(doc(db, env.seasonCol, seasonId), closePayload);

          closedSeasonsInfo.push({ 
            id: seasonId, 
            name: seasonData.name, 
            winnerId: closePayload.winnerId 
          });
        }
      }

      // STEP 2: CREATE NEW SEASON
      const newSeasonData = previousEndDate 
        ? createNextHalfYearSeason(previousEndDate)
        : createSeason(new Date());

      const newSeasonRef = await addDoc(collection(db, env.seasonCol), newSeasonData);

      results.push({
        environment: env.name,
        closedSeasons: closedSeasonsInfo,
        newSeason: {
          id: newSeasonRef.id,
          ...newSeasonData
        }
      });
    }

    return NextResponse.json({
      success: true,
      results,
    });

  } catch (error: any) {
    console.error('Error in season rollover cron:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}