import { GameDoc } from "@/app/types";
import { CalculatedOdds, OddsCalculationOptions } from "@/app/types";

/**
 * Calculates Bayesian smoothed, field-size weighted decimal odds 
 * for each unique player present across the provided list of games.
 */
export function calculateOdds(
  games: GameDoc[],
  options: OddsCalculationOptions = {}
): CalculatedOdds[] {
  const {
    K = 5,
    temperature = 0.5,
    margin = 0.92,
    minOdds = 1.05,
    maxOdds = 50.0,
    entityLabels = {},
  } = options;

  if (!games || games.length === 0) return [];

  // Extract all unique player IDs present across the games
  const uniquePlayerIds = Array.from(
    new Set(games.flatMap((game) => game.participants || []))
  );

  if (uniquePlayerIds.length === 0) return [];

  // Construct entities dynamically from the unique participants
  const entities = uniquePlayerIds.map((id) => ({
    id,
    label: entityLabels[id] || id,
  }));

  // Track raw score sums and game counts per entity
  const stats: Record<string, { scoreSum: number; gamesPlayed: number }> = {};
  entities.forEach((entity) => {
    stats[entity.id] = { scoreSum: 0, gamesPlayed: 0 };
  });

  // 1. Process match results with field-size difficulty weighting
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
        // Winner gets bonus scaled by match difficulty (larger field = higher reward)
        stats[pId].scoreSum += 1.0 - expectedWinRate;
      } else {
        // Losers penalized less in larger field size games
        stats[pId].scoreSum -= expectedWinRate;
      }
    });
  });

  // 2. Compute Bayesian Adjusted Ratings (regress toward average for low sample sizes)
  const adjustedRatings: Record<string, number> = {};
  entities.forEach((entity) => {
    const { scoreSum, gamesPlayed } = stats[entity.id];
    adjustedRatings[entity.id] = scoreSum / (gamesPlayed + K);
  });

  // 3. Apply Softmax to map ratings to probability distribution
  const expScores: Record<string, number> = {};
  let totalExp = 0;

  entities.forEach((entity) => {
    const expVal = Math.exp(adjustedRatings[entity.id] / temperature);
    expScores[entity.id] = expVal;
    totalExp += expVal;
  });

  // 4. Convert probabilities into decimal odds
  return entities.map((entity) => {
    const prob = totalExp > 0 ? expScores[entity.id] / totalExp : 1 / entities.length;
    const rawOdds = margin / prob;
    const clampedOdds = Math.min(Math.max(rawOdds, minOdds), maxOdds);

    return {
      id: entity.id,
      label: entity.label,
      probability: Number(prob.toFixed(4)),
      odds: Number(clampedOdds.toFixed(2)),
    };
  });
}