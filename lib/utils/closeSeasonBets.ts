import { db } from '@/lib/firebase/client';
import { 
  collection, 
  query, 
  where, 
  limit, 
  getDocs,
  writeBatch,
  doc,
  increment 
} from 'firebase/firestore';
import { calculateLeaderboard } from './calculatePoints';
import { GameDoc } from '@/app/types';

export async function closeSeasonBets() {
  const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || "production";
  const USERS_COLLECTION = environment === 'development' ? 'users_dev' : 'users';
  const GAMES_COLLECTION = environment === 'development' ? 'games_dev' : 'games';
  const BETS_COLLECTION = environment === 'development' ? 'bets_dev' : 'bets';
  const SEASONS_COLLECTION = environment === 'development' ? 'seasons_dev' : 'seasons';

  try {
    // 1. Get current active season first
    const seasonQuery = query(
      collection(db, SEASONS_COLLECTION),
      where('status', '==', 'active'),
      limit(1)
    );
    const seasonSnap = await getDocs(seasonQuery);

    if (seasonSnap.empty) {
      console.log('[closeSeasonBets] No active season found.');
      return { success: false, message: 'No active season found.' };
    }

    const seasonDoc = seasonSnap.docs[0];
    const seasonId = seasonDoc.id;
    const seasonData = seasonDoc.data() as { name: string };
    const seasonName = seasonData?.name;

    // 2. Fetch games and active bets concurrently
    const [seasonGamesSnap, betsSnap] = await Promise.all([
      getDocs(query(collection(db, GAMES_COLLECTION), where('seasonId', '==', seasonId))),
      getDocs(query(
        collection(db, BETS_COLLECTION), 
        where('season', '==', seasonName), 
        where('status', '==', 'active')
      )),
    ]);

    const seasonGameDocs: GameDoc[] = seasonGamesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as GameDoc));

    const batch = writeBatch(db);

    if (betsSnap.empty) {
      console.log(`[closeSeasonBets] No active bets found for season ${seasonName}.`);
      return { success: true, message: `No active bets found for season ${seasonName}.` };
    }

    const leaderboard = calculateLeaderboard(seasonGameDocs);
    let settledCount = 0;

    for (const betDoc of betsSnap.docs) {
      const betRef = betDoc.ref;
      const betData = betDoc.data();
      const userId = betData.userId;
      
      const isWinner = leaderboard.length > 0 && leaderboard[0]?.id === betData.selectionId;

      if (isWinner) {
        // Mark bet as won
        batch.update(betRef, { status: 'won' });

        // Update user balance atomically
        const stakeCents = betData.stakeCents;
        const payout = stakeCents * betData.odds;

        if (payout > 0) {
          const userRef = doc(db, USERS_COLLECTION, userId);
          batch.update(userRef, {
            balanceCents: increment(payout),
            lockedCents: increment(-stakeCents)
          });
        }
      } else {
        // Mark bet as lost
        batch.update(betRef, { status: 'lost' });
        // Unlock the stake amount for the user
        const userRef = doc(db, USERS_COLLECTION, userId);
        batch.update(userRef, {
          lockedCents: increment(-betData.stakeCents)
        });
      }

      settledCount++;
    }

    // Commit all batched writes for bets and user balances (Seasons collection is untouched)
    await batch.commit();

    return { 
      success: true, 
      message: `Successfully processed ${settledCount} bets for season ${seasonName}.` 
    };

  } catch (error: any) {
    console.error('[closeSeasonBets] Error occurred:', error);
    return { success: false, error: error.message || 'Unknown error' };
  }
}