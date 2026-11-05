import { GameDoc, CalculatedOdds, OddsCalculationOptions } from "@/app/types";

export function calculateOdds(
  games: GameDoc[],
  endDate?: string,
  options: OddsCalculationOptions = {}
): CalculatedOdds[] {
  const {
    K = 5,
    temperature = 0.4,
    margin = 0.92,
    minOdds = 1.05,
    maxOdds = 50.0,
    entityLabels = {},
    participants = [],
  } = options;

  // FIX: If explicit participants are provided, ONLY use them. 
  // Otherwise, fall back to extracting unique participants from games.
  const uniquePlayerIds = Array.from(
    new Set(
      participants.length > 0 
        ? participants 
        : (games || []).flatMap((game) => game.participants || [])
    )
  );

  if (uniquePlayerIds.length === 0) return [];

  const entities = uniquePlayerIds.map((id) => ({
    id,
    label: entityLabels[id] || id,
  }));

  const stats: Record<string, { scoreSum: number; gamesPlayed: number }> = {};
  entities.forEach((entity) => {
    stats[entity.id] = { scoreSum: 0, gamesPlayed: 0 };
  });

  if (games && games.length > 0) {
    games.forEach((game) => {
      const gameParticipants = game.participants || [];
      const N = gameParticipants.length;
      
      if (N < 2) return;

      const expectedWinRate = 1 / N;

      gameParticipants.forEach((pId) => {
        // Only track stats for entities currently in our active selection
        if (!stats[pId]) return;

        stats[pId].gamesPlayed += 1;

        if (pId === game.winnerId) {
          stats[pId].scoreSum += 1.0 - expectedWinRate;
        } else {
          stats[pId].scoreSum -= expectedWinRate;
        }
      });
    });
  }

  const adjustedRatings: Record<string, number> = {};
  entities.forEach((entity) => {
    const { scoreSum, gamesPlayed } = stats[entity.id] || { scoreSum: 0, gamesPlayed: 0 };
    adjustedRatings[entity.id] = scoreSum / (gamesPlayed + K);
  });

  let timeFactor = 1.0;
  if (endDate) {
    const now = new Date().getTime();
    let endTime: number;

    if (typeof endDate === 'number') {
      endTime = endDate < 1e12 ? endDate * 1000 : endDate;
    } else if (typeof endDate === 'object' && endDate !== null) {
      if ('toMillis' in endDate && typeof (endDate as any).toMillis === 'function') {
        endTime = (endDate as any).toMillis();
      } else if ('seconds' in endDate) {
        endTime = (endDate as any).seconds * 1000;
      } else {
        endTime = new Date(endDate as any).getTime();
      }
    } else {
      endTime = new Date(endDate).getTime();
    }

    const msRemaining = endTime - now;
    const daysRemaining = msRemaining / (1000 * 60 * 60 * 24);

    if (daysRemaining <= 0) {
      timeFactor = 0.25;
    } else {
      timeFactor = Math.max(0.3, Math.min(1.0, daysRemaining / 30));
    }
  }

  const effectiveTemperature = temperature * timeFactor;

  const expScores: Record<string, number> = {};
  let totalExp = 0;

  entities.forEach((entity) => {
    const expVal = Math.exp(adjustedRatings[entity.id] / effectiveTemperature);
    expScores[entity.id] = expVal;
    totalExp += expVal;
  });

  return entities.map((entity) => {
    const prob = totalExp > 0 ? expScores[entity.id] / totalExp : 1 / entities.length;
    const fairOdds = 1 / prob;
    const rawOdds = fairOdds * margin;
    const clampedOdds = Math.min(Math.max(rawOdds, minOdds), maxOdds);

    return {
      id: entity.id,
      label: entity.label,
      probability: Number(prob.toFixed(4)),
      odds: Number(clampedOdds.toFixed(2)),
    };
  });
}