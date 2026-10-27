import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase/client';
import { 
  collection, query, where, getDocs, 
  doc, updateDoc, addDoc 
} from 'firebase/firestore';
import { 
  createSeason, 
  createNextHalfYearSeason, 
  prepareCloseSeasonPayload 
} from '@/lib/utils/seasons';
import { GameDoc } from '@/app/types';

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const seasonsRef = collection(db, 'seasons');
    const activeSnap = await getDocs(query(seasonsRef, where('status', '==', 'active')));

    const closedSeasonsInfo = [];
    let previousEndDate: Date | undefined;

    // STEP 1: CLOSE ACTIVE SEASONS
    if (!activeSnap.empty) {
      for (const seasonDoc of activeSnap.docs) {
        const seasonId = seasonDoc.id;
        const seasonData = seasonDoc.data();

        if (seasonData.endDate?.toDate) {
          previousEndDate = seasonData.endDate.toDate();
        }

        // Fetch games for this season
        const gamesSnap = await getDocs(
          query(collection(db, 'games'), where('seasonId', '==', seasonId))
        );
        const seasonGames = gamesSnap.docs.map((d) => d.data() as GameDoc);

        // Generate closure payload using shared utility
        const closePayload = prepareCloseSeasonPayload(seasonGames, seasonData.pointsConfig);

        // Update Firestore
        await updateDoc(doc(db, 'seasons', seasonId), closePayload);

        closedSeasonsInfo.push({ 
          id: seasonId, 
          name: seasonData.name, 
          winnerId: closePayload.winnerId 
        });
      }
    }

    // STEP 2: CREATE NEW SEASON IN BOTH SEASONS AND SEASONS_DEV
    const newSeasonData = previousEndDate 
      ? createNextHalfYearSeason(previousEndDate)
      : createSeason(new Date());

    const [newSeasonRef, newDevSeasonRef] = await Promise.all([
      addDoc(collection(db, 'seasons'), newSeasonData),
      addDoc(collection(db, 'seasons_dev'), newSeasonData),
    ]);

    return NextResponse.json({
      success: true,
      closedSeasons: closedSeasonsInfo,
      newSeason: { 
        id: newSeasonRef.id, 
        devId: newDevSeasonRef.id,
        ...newSeasonData 
      },
    });

  } catch (error: any) {
    console.error('Error in season rollover cron:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}