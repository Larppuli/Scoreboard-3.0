import { GameDoc } from "@/app/types";

export interface LeaderboardEntry {
  id: string;
  label: string;
  rating: number;      // Bayesian rating score (higher = better performance)
  scoreSum: number;    // Raw difficulty-adjusted performance score
  gamesPlayed: number;
  wins: number;
  winRate: number;     // e.g. 0.75 for 75%
}

interface CalculateLeaderboardOptions {
  K?: number;                           // Bayesian smoothing factor (defaults to 5)
  entityLabels?: Record<string, string>;
}

/**
 * Evaluates performance using the exact same field-size difficulty weighting 
 * and Bayesian smoothing formulas as the odds calculation model.
 */
export function calculateLeaderboard(
  games: GameDoc[],
  options: CalculateLeaderboardOptions = {}
): LeaderboardEntry[] {
  const { K = 5, entityLabels = {} } = options;

  if (!games || games.length === 0) return [];

  // Extract all unique player IDs present across games
  const uniquePlayerIds = Array.from(
    new Set(games.flatMap((game) => game.participants || []))
  );

  if (uniquePlayerIds.length === 0) return [];

  // Track performance metrics per player
  const stats: Record<
    string,
    { scoreSum: number; gamesPlayed: number; wins: number }
  > = {};

  uniquePlayerIds.forEach((id) => {
    stats[id] = { scoreSum: 0, gamesPlayed: 0, wins: 0 };
  });

  // 1. Process match results with identical field-size difficulty weighting
  games.forEach((game) => {
    const participants = game.participants || [];
    const N = participants.length;

    // Ignore invalid or 1-player games
    if (N < 2) return;

    const expectedWinRate = 1 / N;

    participants.forEach((pId) => {
      if (!stats[pId]) return;

      stats[pId].gamesPlayed += 1;

      if (pId === game.winnerId) {
        stats[pId].wins += 1;
        // Winner gets bonus scaled by match difficulty (larger field = higher reward)
        stats[pId].scoreSum += 1.0 - expectedWinRate;
      } else {
        // Losers penalized less in larger field size games
        stats[pId].scoreSum -= expectedWinRate;
      }
    });
  });

  // 2. Compute Bayesian Adjusted Ratings & format sorted standings
  return uniquePlayerIds
    .map((id) => {
      const { scoreSum, gamesPlayed, wins } = stats[id];
      
      // Bayesian rating calculation from the odds model
      const rating = gamesPlayed > 0 ? scoreSum / (gamesPlayed + K) : 0;
      const winRate = gamesPlayed > 0 ? wins / gamesPlayed : 0;

      return {
        id,
        label: entityLabels[id] || id,
        rating: Number(rating.toFixed(4)),
        scoreSum: Number(scoreSum.toFixed(2)),
        gamesPlayed,
        wins,
        winRate: Number(winRate.toFixed(4)),
      };
    })
    // Rank primary by Bayesian Rating, secondary by total wins
    .sort((a, b) => b.rating - a.rating || b.wins - a.wins);
}