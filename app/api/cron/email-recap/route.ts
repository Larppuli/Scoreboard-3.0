import { NextRequest, NextResponse } from 'next/server';
import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase/firebase-admin';
import { generateSeasonSummary } from '@/lib/utils/ai';
import { sendSeasonRecapEmail } from '@/lib/utils/email';
import { SeasonDoc, GameDoc, Season } from '@/app/types';
import { buildSeasonRecapEmailHtml } from '@/lib/utils/email-template';

const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';
const DEV_RECIPIENT_EMAIL = 'lauri.talvitie@hotmail.com';

async function getRecipientEmails(db: Firestore): Promise<string[]> {
  if (environment !== 'production') {
    return [DEV_RECIPIENT_EMAIL];
  }

  const usersSnap = await db.collection('users').get();
  const emails = new Set<string>();

  for (const doc of usersSnap.docs) {
    const email = (doc.data() as { email?: string } | undefined)?.email?.trim();
    if (email) {
      emails.add(email);
    }
  }

  return Array.from(emails);
}

function toMillis(value: unknown): number | null {
  if (!value) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (value instanceof Date) return value.getTime();
  if (
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis?: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate?: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().getTime();
  }
  return null;
}

function isCurrentSeason(data: Partial<SeasonDoc>, nowMs: number): boolean {
  const startMs = toMillis((data as { startDate?: unknown }).startDate);
  const endMs = toMillis((data as { endDate?: unknown }).endDate);

  if (startMs !== null && startMs > nowMs) return false;
  if (endMs !== null && endMs < nowMs) return false;

  return startMs !== null || endMs !== null;
}

function buildDevLastSeasonMock(sourceSeason: Season, nowMs: number): Season {
  const baseName = sourceSeason.name || sourceSeason.id;
  return {
    ...sourceSeason,
    id: 'dev-last-season-mock',
    name: `${baseName} (Dev Last Season Mock)`,
    status: 'closed',
    endDate: Timestamp.fromMillis(nowMs - 60_000) as unknown as Season['endDate'],
  };
}

async function buildPlayerNameMap(
  db: Firestore,
  season: Season,
  games: GameDoc[]
): Promise<Map<string, string>> {
  const uidSet = new Set<string>();

  if (season.winnerId) {
    uidSet.add(season.winnerId);
  }

  for (const row of season.standings ?? []) {
    if (row.userId) {
      uidSet.add(row.userId);
    }
  }

  for (const game of games) {
    if (game.winnerId) {
      uidSet.add(game.winnerId);
    }
    for (const participantId of game.participants ?? []) {
      if (participantId) {
        uidSet.add(participantId);
      }
    }
  }

  const nameMap = new Map<string, string>();
  if (uidSet.size === 0) {
    return nameMap;
  }

  const userRefs = Array.from(uidSet).map((uid) =>
    db.collection('users').doc(uid)
  );
  const userSnaps = await db.getAll(...userRefs);

  for (const snap of userSnaps) {
    if (!snap.exists) continue;
    const data = snap.data() as
      | {
          name?: string;
          displayName?: string;
          username?: string;
          email?: string;
        }
      | undefined;

    if (!data) continue;

    const resolvedName =
      data.name?.trim() ||
      data.displayName?.trim() ||
      data.username?.trim() ||
      data.email?.split('@')[0] ||
      snap.id;

    nameMap.set(snap.id, resolvedName);
  }

  return nameMap;
}

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (!secret || authHeader !== `Bearer ${secret}`) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  try {
    const db = getAdminDb();
    const recipientEmails = await getRecipientEmails(db);

    if (recipientEmails.length === 0) {
      return NextResponse.json(
        { message: 'No recipient emails found' },
        { status: 200 }
      );
    }

    const nowMs = Timestamp.now().toMillis();
    const isDevMock = environment !== 'production';

    const seasonsSnap = await db.collection('seasons').get();
    const candidateSeasonDocs = isDevMock
      ? seasonsSnap.docs.filter((doc) => {
          const data = doc.data() as Partial<SeasonDoc> | undefined;
          return data ? isCurrentSeason(data, nowMs) : false;
        })
      : seasonsSnap.docs.filter((doc) => {
          const data = doc.data() as Partial<SeasonDoc> | undefined;
          if (!data) return false;
          const endMs = toMillis((data as { endDate?: unknown }).endDate);
          return endMs !== null && endMs <= nowMs;
        });

    if (candidateSeasonDocs.length === 0) {
      return NextResponse.json(
        {
          message: isDevMock
            ? 'No current prod season found to mock as dev last season'
            : 'No ended seasons found to summarize',
        },
        { status: 200 }
      );
    }

    const sentSeasons: string[] = [];

    for (const seasonDoc of candidateSeasonDocs) {
      const rawDoc = seasonDoc.data() as Partial<SeasonDoc> | undefined;
      if (!rawDoc) {
        continue;
      }

      const prodSeasonId = seasonDoc.id;
      const seasonName = rawDoc.name ?? prodSeasonId;

      const baseSeason: Season = {
        ...(rawDoc as SeasonDoc),
        id: prodSeasonId,
        name: seasonName,
      };

      if (!isDevMock && baseSeason.status && baseSeason.status !== 'closed') {
        continue;
      }

      const gamesSnap = await db
        .collection('games')
        .where('seasonId', '==', prodSeasonId)
        .get();

      const seasonGames: GameDoc[] = gamesSnap.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<GameDoc, 'id'>),
      }));

      if (seasonGames.length === 0) {
        continue;
      }

      const targetSeason = isDevMock
        ? buildDevLastSeasonMock(baseSeason, nowMs)
        : baseSeason;

      const mockGames: GameDoc[] = isDevMock
        ? seasonGames.map((game) => ({
            ...game,
            seasonId: targetSeason.id,
          }))
        : seasonGames;

      const nameMap = await buildPlayerNameMap(db, targetSeason, mockGames);
      const getName = (uid?: string | null): string | null =>
        uid ? (nameMap.get(uid) ?? uid) : null;

      const namedSeason: Season = {
        ...targetSeason,
        winnerId: getName(targetSeason.winnerId),
        standings: targetSeason.standings?.map((row) => ({
          ...row,
          userId: getName(row.userId) ?? row.userId,
        })),
      };

      const namedGames: GameDoc[] = mockGames.map((game) => ({
        ...game,
        winnerId: getName(game.winnerId) ?? game.winnerId,
        participants: game.participants?.map((uid) => getName(uid) ?? uid),
      }));

      const summaryText = await generateSeasonSummary(namedSeason, namedGames);

      const emailHtml = buildSeasonRecapEmailHtml(
        namedSeason,
        namedGames,
        summaryText
      );

      await sendSeasonRecapEmail(
        recipientEmails,
        targetSeason.name,
        emailHtml
      );

      sentSeasons.push(targetSeason.id);
    }

    return NextResponse.json({
      success: true,
      mode: isDevMock ? 'dev-current-prod-as-last-season' : 'production',
      sentSeasons,
      sentTo: recipientEmails,
    });
  } catch (error) {
    console.error('Failed to send season recap:', error);
    return NextResponse.json(
      { error: 'Failed to generate or send season recap' },
      { status: 500 }
    );
  }
}