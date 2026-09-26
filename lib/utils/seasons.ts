import { Season, GameDoc } from '@/app/types';
import { Timestamp } from 'firebase/firestore';
import { SeasonStandingRecord } from '@/app/types';

/**
 * Calculates player standings and ranks them based on game results and season config.
 */
export function calculateStandings(
  games: GameDoc[],
  pointsConfig?: Season['pointsConfig']
) {
  const baseWinPoints = pointsConfig?.game?.winnerBase ?? 3;
  const baseLosePoints = pointsConfig?.game?.loserBase ?? 2;

  const playerStatsMap: Record<
    string,
    { wins: number; losses: number; played: number; points: number }
  > = {};

  games.forEach((game) => {
    const participants: string[] = game.participants || [];
    const winnerId: string = game.winnerId;
    const totalPlayers = participants.length;

    participants.forEach((uid) => {
      if (!playerStatsMap[uid]) {
        playerStatsMap[uid] = { wins: 0, losses: 0, played: 0, points: 0 };
      }

      playerStatsMap[uid].played += 1;

      if (winnerId && uid === winnerId) {
        playerStatsMap[uid].wins += 1;
        const gameWinPoints = baseWinPoints * Math.max(1, totalPlayers);
        playerStatsMap[uid].points += gameWinPoints;
      } else {
        playerStatsMap[uid].losses += 1;
        const lossPenalty = Math.max(1, Math.round(baseLosePoints / totalPlayers));
        playerStatsMap[uid].points -= lossPenalty;
      }
    });
  });

  const sortedTable = Object.entries(playerStatsMap)
    .map(([userId, stats]) => ({ userId, ...stats }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.wins - a.wins ||
        a.losses - b.losses
    );

  const standingsPayload: SeasonStandingRecord[] = sortedTable.map((s, index) => ({
    userId: s.userId,
    position: index + 1,
    points: s.points,
    wins: s.wins,
    losses: s.losses,
    played: s.played,
  }));

  const championId = sortedTable.length > 0 ? sortedTable[0].userId : null;

  return { championId, standingsPayload, sortedTable };
}

/**
 * Prepares the Firestore update object required to lock and close a season.
 */
export function prepareCloseSeasonPayload(
  games: GameDoc[],
  pointsConfig?: Season['pointsConfig']
) {
  const { championId, standingsPayload } = calculateStandings(games, pointsConfig);

  return {
    status: 'closed' as const,
    winnerId: championId,
    standings: standingsPayload,
  };
}

/**
 * Creates default data structure for a new 6-month season.
 */
export function createSeason(startDateInput: Date = new Date()): Omit<Season, 'id'> {
  const startDate = new Date(startDateInput);
  const endDate = new Date(startDate);
  endDate.setMonth(endDate.getMonth() + 6);

  const half = startDate.getMonth() >= 6 ? 'H2' : 'H1';

  return {
    name: `Season ${startDate.getFullYear()} ${half}`,
    startDate: Timestamp.fromDate(startDate),
    endDate: Timestamp.fromDate(endDate),
    status: 'active',
    winnerId: null,
    pointsConfig: {
      game: {
        winnerBase: 3,
        loserBase: 2,
        winnerPerExtra: 0,
        loserPerExtra: 0,
      },
    },
  };
}

/**
 * Creates the next half-year season based on the previous season's end date.
 */
export function createNextHalfYearSeason(previousEndDate: Date): Omit<Season, 'id'> {
  return createSeason(previousEndDate);
}