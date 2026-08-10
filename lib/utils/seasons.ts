// lib/seasons.ts
import { Timestamp } from 'firebase/firestore';
import { SeasonDoc } from '@/app/types';

/**
 * Snaps any date to its calendar half-year season (H1 or H2).
 * H1: Jan 1 00:00:00  to  Jun 30 23:59:59
 * H2: Jul 1 00:00:00  to  Dec 31 23:59:59
 */
export function createSeason(referenceDate: Date = new Date()): SeasonDoc {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth(); // 0 = Jan, 11 = Dec

  let startDate: Date;
  let endDate: Date;
  let name: string;

  if (month < 6) {
    // H1: January 1 – June 30
    name = `H1 ${year}`;
    startDate = new Date(year, 0, 1, 0, 0, 0);
    endDate = new Date(year, 5, 30, 23, 59, 59);
  } else {
    // H2: July 1 – December 31
    name = `H2 ${year}`;
    startDate = new Date(year, 6, 1, 0, 0, 0);
    endDate = new Date(year, 11, 31, 23, 59, 59);
  }

  return {
    name,
    startDate: Timestamp.fromDate(startDate),
    endDate: Timestamp.fromDate(endDate),
    status: 'active',
    winnerId: null,
    pointsConfig: {
      game: {
        winnerBase: 3,
        winnerPerExtra: 0,
        loserBase: 0,
        loserPerExtra: 0,
      },
    },
  };
}

/**
 * Generates the NEXT calendar half-year season following a closed season's end date.
 */
export function createNextHalfYearSeason(previousEndDate?: Date): SeasonDoc {
  const nextDate = previousEndDate ? new Date(previousEndDate) : new Date();
  // Move 1 day past previous end date to cross into the next half
  nextDate.setDate(nextDate.getDate() + 1);
  return createSeason(nextDate);
}