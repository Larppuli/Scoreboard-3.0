import { collection, getDocs, doc, updateDoc, query, where, increment, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { GameDoc } from '@/app/types';

const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';
const CUSTOM_BETS_COLLECTION = environment === 'development' ? 'custom_bets_dev' : 'custom_bets';
const USERS_COLLECTION = environment === 'development' ? 'users_dev' : 'users';

/**
 * Evaluates all active custom bets when a new game is created.
 * Compares the game's sport and winner with custom bets placed on that sport.
 */
export async function evaluateCustomBets(newGame: GameDoc): Promise<void> {
  try {
    if (!newGame.sport || !newGame.winnerId) return;

    // 1. Fetch all active custom bets matching the game's sport
    const betsQuery = query(
      collection(db, CUSTOM_BETS_COLLECTION),
      where('sport', '==', newGame.sport),
      where('status', '==', 'active')
    );

    const snapshot = await getDocs(betsQuery);
    if (snapshot.empty) return;

    // 2. Evaluate outcome for each custom bet
    for (const betDocSnap of snapshot.docs) {
      const betData = betDocSnap.data();
      const betId = betDocSnap.id;
      
      const creatorId = betData.createdBy || betData.userId;
      const { predictedWinnerId, odds, stakeCents } = betData;

      if (!creatorId || !predictedWinnerId || !stakeCents) continue;

      const hasWon = predictedWinnerId === newGame.winnerId;
      const payoutCents = hasWon ? Math.round(stakeCents * odds) : 0;

      const betRef = doc(db, CUSTOM_BETS_COLLECTION, betId);
      const userRef = doc(db, USERS_COLLECTION, creatorId);

      if (hasWon) {
        // Mark bet as won and set settledAt timestamp
        await updateDoc(betRef, { 
          status: 'won', 
          payoutCents, 
          settledAt: serverTimestamp() 
        });

        // Add payout to balance and unlock the stake
        await updateDoc(userRef, {
          balanceCents: increment(payoutCents),
          lockedCents: increment(-stakeCents),
        });
      } else {
        // Mark bet as lost and set settledAt timestamp
        await updateDoc(betRef, { 
          status: 'lost', 
          payoutCents: 0, 
          settledAt: serverTimestamp() 
        });

        // Unlock funds without adding to balance
        await updateDoc(userRef, {
          lockedCents: increment(-stakeCents),
        });
      }
    }
  } catch (error) {
    console.error('Error evaluating custom bets:', error);
  }
}