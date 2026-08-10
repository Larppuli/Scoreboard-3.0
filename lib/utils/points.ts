// lib/points.ts
import { GamePointsConfig } from '@/app/types';

export function calculateDynamicGamePoints(
  isWinner: boolean, 
  participantCount: number, 
  config: GamePointsConfig
): number {
  if (isWinner) {
    return config.winnerBase + (participantCount - 1) * config.winnerPerExtra;
  } else {
    return config.loserBase - (participantCount - 1) * config.loserPerExtra;
  }
}