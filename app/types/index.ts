// -----------------

// lib/types.ts
//
// Central type definitions for the games/seasons app.
// These mirror the Firestore data model from the architecture doc.
// Import shared enums/interfaces from here rather than redefining them
// in individual components or Cloud Functions.

import type { Timestamp } from 'firebase/firestore';

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------

/** Adds the Firestore document id to a data shape once it's been read back. */
export type WithId<T> = T & { id: string };

// ---------------------------------------------------------------------------
// Users & permissions
// ---------------------------------------------------------------------------

export interface PlayerStats {
  id: string;
  name: string;
  played: number;
  wins: number;
  losses: number;
  points: number;
}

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
}

export type User = WithId<UserDoc>;

// ---------------------------------------------------------------------------
// Points configuration (shared shape used by both seasons and tournaments)
// ---------------------------------------------------------------------------

/** Linear scaling formula for standalone/tournament game results. */
export interface GamePointsConfig {
  winnerBase: number;
  winnerPerExtra: number;
  loserBase: number;
  loserPerExtra: number;
}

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

export interface SeasonDoc {
  name: string;
  startDate: Timestamp;
  endDate: Timestamp;
  status: SeasonStatus;
  winnerId: string | null;
  standings?: SeasonStandingRecord[];
  pointsConfig: {
    game: GamePointsConfig;
  };
  comments?: Comment[];
}

export type Season = WithId<SeasonDoc>;

export interface SeasonStandingDoc {
  points: number;
  wins: number;
  gamesPlayed: number;
  updatedAt: Timestamp;
}

export interface SeasonCardProps {
  season: Season;
  onClick: () => void;
}

export type PodiumRow = {
  userId: string;
  name: string;
  gold: number;
  silver: number;
  bronze: number;
  total: number;
};

export type Comment = {
  userId: string;
  userName: string;
  text: string;
  createdAt: Timestamp;
};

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

/** Doc id in the `standings` subcollection is the userId. */
export type SeasonStanding = WithId<SeasonStandingDoc>;

// ---------------------------------------------------------------------------
// Games
// ---------------------------------------------------------------------------

export interface GameLocation {
  lat: number;
  lng: number;
}

export interface GameDoc {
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
// Authorization
// ---------------------------------------------------------------------------

export interface AuthContextType {
  user: User | null;
  loading: boolean;
}