// Central type definitions for the games/seasons app.
// These mirror the Firestore data model from the architecture doc.
// Import shared enums/interfaces from here rather than redefining them
// in individual components or Cloud Functions.

import type { Timestamp } from 'firebase/firestore';
import {
  type LngLatRing,
} from '@/lib/utils/countryOutlines';

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------

/** Adds the Firestore document id to a data shape once it's been read back. */
export type WithId<T> = T & { id: string };

export type AwardItem = {
    num: string;
    tag: string;
    metric: string;
    metricSub: string;
    cardBg: string;
    borderColor: string;
    topBarBg: string;
    topBarBorder: string;
    numBg: string;
    numColor: string;
    tagColor: string;
    titleColor: string;
    nameColor: string;
    metaColor: string;
    boxBg: string;
    boxBorder: string;
    metricColor: string;
    metricSubColor: string;
    label: string;
    name: string;
    meta: string;
  };

// ---------------------------------------------------------------------------
// Authorization
// ---------------------------------------------------------------------------

export interface AuthContextType {
  user: User | null;
  loading: boolean;
}

// ---------------------------------------------------------------------------
// Users & permissions
// ---------------------------------------------------------------------------

export interface UserPermissions {
  canEdit: boolean;
  canDelete: boolean;
}

export interface UserDoc {
  id: string;
  displayName: string;
  email: string;
  isAdmin: boolean;
  permissions: UserPermissions;
  pushTokens: string[];
  createdAt: Timestamp;
  balanceCents: number;
  lockedCents: number;
}

export type User = WithId<UserDoc>;

export interface PlayerStats {
  id: string;
  name: string;
  played: number;
  wins: number;
  losses: number;
  points: number;
}

// ---------------------------------------------------------------------------
// Friendships
// ---------------------------------------------------------------------------

export type FriendshipStatus = 'pending' | 'accepted';

export interface FriendshipDoc {
  status: FriendshipStatus;
  senderId: string;
  receiverId: string;
  createdAt?: Timestamp;
}

export type Friendship = WithId<FriendshipDoc>;

export type UserWithFriendshipStatus = User & {
  friendshipStatus?: 'none' | 'pending_sent' | 'pending_received' | 'accepted';
  friendshipId?: string;
};

// ---------------------------------------------------------------------------
// Seasons
// ---------------------------------------------------------------------------

export type SeasonStatus = 'active' | 'closed';

export interface SeasonStandingRecord {
  userId: string;
  position: number;
  points: number;
  wins: number;
  losses: number;
  played: number;
}

export interface SeasonStandingDoc {
  points: number;
  wins: number;
  gamesPlayed: number;
  updatedAt: Timestamp;
}

/** Doc id in the `standings` subcollection is the userId. */
export type SeasonStanding = WithId<SeasonStandingDoc>;

export type Comment = {
  userId: string;
  userName: string;
  text: string;
  createdAt: Timestamp;
};

export interface SeasonDoc {
  name: string;
  startDate: Timestamp;
  endDate: Timestamp;
  status: SeasonStatus;
  winnerId: string | null;
  standings?: SeasonStandingRecord[];
  comments?: Comment[];
}

export type Season = WithId<SeasonDoc>;

export type PodiumRow = {
  userId: string;
  name: string;
  gold: number;
  silver: number;
  bronze: number;
  total: number;
};

// ---------------------------------------------------------------------------
// Games & locations
// ---------------------------------------------------------------------------

export interface GameLocation {
  lat: number;
  lng: number;
}

export interface GamePlace {
  index: number;
  name: string;
  sport: string;
  lat: number;
  lng: number;
};

export interface CountryOutline {
  code: string;
  name: string;
  polygons: LngLatRing[][];
};

export interface GameDoc {
  id: string;
  sport: string;
  date: Timestamp;
  location: GameLocation;
  participants: string[];
  winnerId: string;
  seasonId: string;
  createdBy: string;
  createdAt: Timestamp;
}

export type Game = WithId<GameDoc>;

// ---------------------------------------------------------------------------
// Odds & betting
// ---------------------------------------------------------------------------

export interface CalculatedOdds {
  id: string;
  label: string;
  odds: number;
  probability: number;
}

export interface OddsCalculationOptions {
  /** Bayesian smoothing factor for sample-size regression (default: 5) */
  K?: number;
  /** Softmax temperature controlling favorite/underdog odds spread (default: 0.5) */
  temperature?: number;
  /** House vigorish margin multiplier, e.g. 0.92 for 8% margin (default: 0.92) */
  margin?: number;
  /** Min/Max decimal odds clamping boundaries */
  minOdds?: number;
  maxOdds?: number;
  /** Optional custom labels map for player IDs */
  entityLabels?: Record<string, string>;
  endDate?: string;
  /** Optional explicit list of participants to calculate odds for */
  participants?: string[];
}

export type BetStatus = 'active' | 'won' | 'lost';

export interface PlacedBet {
  id: string;
  title: string;
  season: string;
  category: string;
  selectionLabel: string;
  odds: number;
  stakeCents: number;
  status: BetStatus;
  createdAt?: string | Date | any;
  participants?: string[];
  settledAt?: string | Date | any;
}

export interface CustomBetDoc {
  id: string;
  sport: string;
  participants: string[];
  predictedWinnerId: string;
  odds: number;
  stakeCents: number;
  createdBy: string;
  createdAt: Date;
  settledAt: Date;
}

// ---------------------------------------------------------------------------
// Component props
// ---------------------------------------------------------------------------

export interface SeasonCardProps {
  season: Season;
  onClick: () => void;
}

export interface SeasonCommentsProps {
  seasonId: string;
  comments?: Comment[];
  onCommentAdded: (newComment: Comment) => void;
}

export interface LeagueTableProps {
  leagueTable: PlayerStats[];
}

export interface SeasonWinOddsProps {
  leagueTable: PlayerStats[];
  seasonGames: (GameDoc & { id: string })[];
  isActive: boolean;
  startDate?: any;
  endDate?: any;
}

export interface BetPositionCardProps {
  positionId: string;
  title: string;
  season: string;
  category: string;
  endDate?: string;
  disabled?: boolean;
  betPlaced?: boolean;
  games: GameDoc[];
  userBalanceCents: number;
  entityLabels?: Record<string, string>;
  onPlaceBet?: (
    positionId: string, 
    optionId: string, 
    stakeCents: number, 
    placedBet: PlacedBet
  ) => Promise<void> | void;
}

export interface PlacedBetCardProps {
  bet: PlacedBet;
}

export interface BankrollSummaryProps {
  balanceCents: number;
  lockedCents: number;
  user: any; 
}

export interface CustomBetProps {
  games?: GameDoc[];
  userBalanceCents?: number;
}

export interface CustomBetComponentProps extends CustomBetProps {
  onBetCreated?: (newBet: PlacedBet) => void;
}

// ---------------------------------------------------------------------------
// Form / input types (client-side, before Firestore conversion)
// ---------------------------------------------------------------------------

export interface RegisterFormValues {
  name: string;
  email: string;
  password: string;
}

export interface LoginFormValues {
  email: string;
  password: string;
}

export interface NewGameFormValues {
  sport: string;
  date: Date;
  location: GameLocation;
  participantIds: string[];
  winnerId: string;
}

export interface PlayerPermissionsFormValues {
  targetUserId: string;
  canEditAllGames: boolean;
  canDeleteAllGames: boolean;
}

// ---------------------------------------------------------------------------
// Cloud Function callable payloads & responses
// ---------------------------------------------------------------------------

export interface SetPlayerPermissionsRequest {
  targetUserId: string;
  canEditAllGames: boolean;
  canDeleteAllGames: boolean;
}

export interface SetPlayerPermissionsResponse {
  success: true;
}