import { Season, GameDoc, SeasonStandingRecord } from '@/app/types';
import { Timestamp } from 'firebase/firestore';

/**
 * Calculates player standings and ranks them based on game results and season config.
 */
export function calculateStandings(
  games: GameDoc[],
  pointsConfig?: Season['pointsConfig']
) {
  const baseWinPoints = pointsConfig?.game?.winnerBase ?? 2;
  const baseLosePoints = pointsConfig?.game?.loserBase ?? 6;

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
 * Creates default data structure for a 6-month season (H1: Jan 1 - Jul 1, H2: Jul 1 - Jan 1).
 */
/**
 * Creates default data structure for a 6-month season:
 * H1: Jan 1 00:00:00 - Jun 30 23:59:59
 * H2: Jul 1 00:00:00 - Dec 31 23:59:59
 */
export function createSeason(referenceDate: Date = new Date()): Omit<Season, 'id'> {
  const ref = new Date(referenceDate);
  let year = ref.getUTCFullYear();
  let month = ref.getUTCMonth(); // 0 = Jan, 5 = Jun, 6 = Jul, 11 = Dec

  let half: 'H1' | 'H2';
  let startMs: number;
  let endMs: number;

  if (month < 6) {
    if (month === 5 && ref.getUTCDate() >= 30) {
      // Triggered on/after June 30 -> Create H2 for current year
      half = 'H2';
      startMs = Date.UTC(year, 6, 1, 0, 0, 0);       // Jul 1, 00:00:00 UTC
      endMs = Date.UTC(year, 11, 31, 23, 59, 59);    // Dec 31, 23:59:59 UTC
    } else {
      // Standard H1
      half = 'H1';
      startMs = Date.UTC(year, 0, 1, 0, 0, 0);       // Jan 1, 00:00:00 UTC
      endMs = Date.UTC(year, 5, 30, 23, 59, 59);     // Jun 30, 23:59:59 UTC
    }
  } else {
    if (month === 11 && ref.getUTCDate() >= 31) {
      // Triggered on/after Dec 31 -> Create H1 for NEXT year
      half = 'H1';
      year += 1;
      startMs = Date.UTC(year, 0, 1, 0, 0, 0);       // Jan 1, 00:00:00 UTC
      endMs = Date.UTC(year, 5, 30, 23, 59, 59);     // Jun 30, 23:59:59 UTC
    } else {
      // Standard H2
      half = 'H2';
      startMs = Date.UTC(year, 6, 1, 0, 0, 0);       // Jul 1, 00:00:00 UTC
      endMs = Date.UTC(year, 11, 31, 23, 59, 59);    // Dec 31, 23:59:59 UTC
    }
  }

  return {
    name: `Season ${year} ${half}`,
    startDate: Timestamp.fromMillis(startMs),
    endDate: Timestamp.fromMillis(endMs),
    status: 'active',
    winnerId: null,
    pointsConfig: {
      game: {
        winnerBase: 2,
        loserBase: 6,
        winnerPerExtra: 0,
        loserPerExtra: 0,
      },
    },
  };
}

/**
 * Creates the next half-year season directly from the previous season's end date.
 */
export function createNextHalfYearSeason(previousEndDate: Date): Omit<Season, 'id'> {
  // Since previousEndDate is already Jul 1 or Jan 1, pass directly
  return createSeason(previousEndDate);
}