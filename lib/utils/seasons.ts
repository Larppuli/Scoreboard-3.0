import { Season, GameDoc, SeasonStandingRecord } from '@/app/types';
import { calculateLeaderboard } from  '@/lib/utils/calculatePoints';
import { Timestamp } from 'firebase/firestore';

/**
 * Calculates player standings and ranks them by delegating to the 
 * Bayesian-smoothed, difficulty-weighted leaderboard calculation.
 */
export function calculateStandings(
  games: GameDoc[],
) {
  // Call the existing leaderboard calculation function
  const leaderboardEntries = calculateLeaderboard(games);

  const sortedTable = leaderboardEntries.map((entry) => ({
    userId: entry.id,
    wins: entry.wins,
    losses: entry.gamesPlayed - entry.wins,
    played: entry.gamesPlayed,
    // Convert Bayesian rating to integer display points (e.g. 0.233 -> 233 pts)
    points: Math.round(entry.rating * 1000),
    rating: entry.rating,
  }));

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
) {
  const { championId, standingsPayload } = calculateStandings(games);

  return {
    status: 'closed' as const,
    winnerId: championId,
    standings: standingsPayload,
  };
}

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
      half = 'H2';
      startMs = Date.UTC(year, 6, 1, 0, 0, 0);       
      endMs = Date.UTC(year, 11, 31, 23, 59, 59);    
    } else {
      half = 'H1';
      startMs = Date.UTC(year, 0, 1, 0, 0, 0);       
      endMs = Date.UTC(year, 5, 30, 23, 59, 59);     
    }
  } else {
    if (month === 11 && ref.getUTCDate() >= 31) {
      half = 'H1';
      year += 1;
      startMs = Date.UTC(year, 0, 1, 0, 0, 0);       
      endMs = Date.UTC(year, 5, 30, 23, 59, 59);     
    } else {
      half = 'H2';
      startMs = Date.UTC(year, 6, 1, 0, 0, 0);       
      endMs = Date.UTC(year, 11, 31, 23, 59, 59);    
    }
  }

  return {
    name: `Season ${year} ${half}`,
    startDate: Timestamp.fromMillis(startMs),
    endDate: Timestamp.fromMillis(endMs),
    status: 'active',
    winnerId: null,
  };
}

/**
 * Creates the next half-year season directly from the previous season's end date.
 */
export function createNextHalfYearSeason(previousEndDate: Date): Omit<Season, 'id'> {
  return createSeason(previousEndDate);
}