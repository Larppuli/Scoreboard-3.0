import { NextRequest, NextResponse } from 'next/server';
import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase/firebase-admin';
import { generateSeasonSummary } from '@/lib/utils/ai';
import { sendSeasonRecapEmail } from '@/lib/utils/email';
import { SeasonDoc, GameDoc, Season } from '@/app/types';
import { buildSeasonRecapEmailHtml } from '@/lib/utils/email-template';

const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';

async function getRecipientEmails(db: Firestore): Promise<string[]> {
  if (environment !== 'production') {
    return ['lauri.talvitie@hotmail.com'];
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
    db.collection(environment === 'production' ? 'users' : 'users_dev').doc(uid)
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

    const nowTimestamp = Timestamp.now();

    const endedSeasonsSnap = await db
      .collection(environment === 'production' ? 'seasons' : 'seasons_dev')
      .where('endDate', '<=', nowTimestamp)
      .get();

    if (endedSeasonsSnap.empty) {
      return NextResponse.json(
        { message: 'No ended seasons found to summarize' },
        { status: 200 }
      );
    }

    const sentSeasons: string[] = [];

    for (const seasonDoc of endedSeasonsSnap.docs) {
      const rawDoc = seasonDoc.data() as Partial<SeasonDoc> | undefined;
      if (!rawDoc) {
        continue;
      }

      const seasonName = rawDoc.name ?? seasonDoc.id;

      const season: Season = {
        ...(rawDoc as SeasonDoc),
        id: seasonDoc.id,
        name: seasonName,
      };

      if (season.status && season.status !== 'closed') {
        continue;
      }

      const gamesSnap = await db
        .collection(environment === 'production' ? 'games' : 'games_dev')
        .where('seasonId', '==', season.id)
        .get();

      const seasonGames: GameDoc[] = gamesSnap.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<GameDoc, 'id'>),
      }));

      if (seasonGames.length === 0) {
        continue;
      }

      const nameMap = await buildPlayerNameMap(db, season, seasonGames);
      const getName = (uid?: string | null): string | null =>
        uid ? (nameMap.get(uid) ?? uid) : null;

      const namedSeason: Season = {
        ...season,
        winnerId: getName(season.winnerId),
        standings: season.standings?.map((row) => ({
          ...row,
          userId: getName(row.userId) ?? row.userId,
        })),
      };

      const namedGames: GameDoc[] = seasonGames.map((game) => ({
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

      await sendSeasonRecapEmail(recipientEmails, season.name, emailHtml);

      sentSeasons.push(season.id);
    }

    return NextResponse.json({
      success: true,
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