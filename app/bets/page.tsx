'use client';

import { useEffect, useState } from 'react';
import { Container, Loader, Center, Stack, Tabs, Paper, Text } from '@mantine/core';
import { getDoc, getDocs, collection, doc, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { BetPositionCard } from '@/app/components/BetPosition';
import { PlacedBetCard } from '@/app/components/PlacedBet';
import { GameDoc, PlacedBet } from '@/app/types';
import { UserBalanceSheet } from '../components/UserBalanceSheet';
import { CustomBet } from '../components/CustomBet';

const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || process.env.NODE_ENV;
const USERS_COLLECTION = environment === 'development' ? 'users_dev' : 'users';
const GAMES_COLLECTION = environment === 'development' ? 'games_dev' : 'games';
const BETS_COLLECTION = environment === 'development' ? 'bets_dev' : 'bets';
const CUSTOM_BETS_COLLECTION = environment === 'development' ? 'custom_bets_dev' : 'custom_bets';
const SEASONS_COLLECTION = environment === 'development' ? 'seasons_dev' : 'seasons';

export default function BettingPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<string | null>('current');
  const [games, setGames] = useState<GameDoc[]>([]);
  const [myBets, setMyBets] = useState<PlacedBet[]>([]);
  const [entityLabels, setEntityLabels] = useState<Record<string, string>>({});
  const [balanceCents, setBalanceCents] = useState<number>(0);
  const [lockedCents, setLockedCents] = useState<number>(0);
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [currentSeason, setCurrentSeason] = useState<any>(null);
  const [currentSeasonGames, setCurrentSeasonGames] = useState<GameDoc[]>([]);

  useEffect(() => {
    async function fetchData() {
      try {
        let activeSeasonObj = null;

        // 1. Fetch all users first so labelsMap is ready for mapping bets
        const usersSnapshot = await getDocs(collection(db, USERS_COLLECTION));
        const labelsMap: Record<string, string> = {};
        usersSnapshot.docs.forEach((docSnap, index) => {
          const data = docSnap.data();
          const label = data.displayName || data.name || data.email?.split('@')[0] || `Player ${index + 1}`;
          labelsMap[docSnap.id] = label;
        });
        setEntityLabels(labelsMap);

        if (user?.id) {
          // 2. Fetch user balance
          const userDocRef = doc(db, USERS_COLLECTION, user.id);
          const userSnap = await getDoc(userDocRef);

          if (userSnap.exists()) {
            const data = userSnap.data();
            setBalanceCents(data.balanceCents ?? 0);
            setLockedCents(data.lockedCents ?? 0);
          }

          // 3. Fetch user's regular placed bets
          const betsQuery = query(
            collection(db, BETS_COLLECTION),
            where('userId', '==', user.id)
          );
          const betsSnapshot = await getDocs(betsQuery);
          const fetchedBets: PlacedBet[] = betsSnapshot.docs.map((docSnap) => {
            const data = docSnap.data();
            return {
              id: docSnap.id,
              title: data.title,
              season: data.season,
              category: data.category,
              selectionLabel: data.selectionLabel,
              odds: data.odds,
              stakeCents: data.stakeCents,
              status: data.status || 'active',
              createdAt: data.createdAt?.toDate?.() || new Date(),
            };
          });

          // 4. Fetch user's custom placed bets and map them to PlacedBet format
          const customBetsQuery = query(
            collection(db, CUSTOM_BETS_COLLECTION),
            where('createdBy', '==', user.id)
          );
          const customBetsSnapshot = await getDocs(customBetsQuery);

          const fetchedCustomBets: PlacedBet[] = customBetsSnapshot.docs.map((docSnap) => {
            const data = docSnap.data();
            const winnerLabel = labelsMap[data.predictedWinnerId] || data.selectionLabel || 'Custom Pick';
            
            const participantNames: string[] = (data.participants || []).map(
              (pId: string) => labelsMap[pId] || pId
            );

            return {
              id: docSnap.id,
              title: `${data.sport}: Custom Bet`,
              season: 'Custom',
              category: 'Custom Bet',
              selectionLabel: winnerLabel,
              odds: data.odds,
              stakeCents: data.stakeCents || 0,
              status: data.status || 'active',
              createdAt: data.createdAt?.toDate?.() || new Date(),
              participants: participantNames,
              settledAt: data.settledAt?.toDate?.() || null,
            };
          });

          // Combine both regular and custom bets, sorting by newest first
          const combinedBets = [...fetchedBets, ...fetchedCustomBets].sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );

          setMyBets(combinedBets);

          // Fetch active season
          const currentSeasonQuery = query(
            collection(db, SEASONS_COLLECTION),
            where('status', '==', 'active')
          );
          const currentSeasonSnap = await getDocs(currentSeasonQuery);
          if (!currentSeasonSnap.empty) {
            const currentSeasonDoc = currentSeasonSnap.docs[0];
            const currentSeasonData = currentSeasonDoc.data();
            activeSeasonObj = {
              id: currentSeasonDoc.id,
              ...currentSeasonData
            };
            setCurrentSeason(activeSeasonObj);
          } else {
            console.log('No active season found.');
          }
        }

        // 5. Fetch games for the active season
        const currentSeasonGamesQuery = query(
          collection(db, GAMES_COLLECTION),
          where('seasonId', '==', activeSeasonObj?.id || '')
        );

        const currentSeasonGamesSnap = await getDocs(currentSeasonGamesQuery);
        const currentSeasonGamesList: GameDoc[] = currentSeasonGamesSnap.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            sport: data.sport,
            date: data.date,
            location: data.location,
            participants: data.participants || data.participantIds || [],
            winnerId: data.winnerId || data.winner_id,
            seasonId: data.seasonId,
            createdBy: data.createdBy,
            createdAt: data.createdAt,
          } as GameDoc;
        });

        setCurrentSeasonGames(currentSeasonGamesList);

        // 6. Fetch all games
        const gamesSnapshot = await getDocs(collection(db, GAMES_COLLECTION));
        const fetchedGames: GameDoc[] = gamesSnapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            sport: data.sport,
            date: data.date,
            location: data.location,
            participants: data.participants || data.participantIds || [],
            winnerId: data.winnerId || data.winner_id,
            seasonId: data.seasonId,
            createdBy: data.createdBy,
            createdAt: data.createdAt,
          } as GameDoc;
        });

        setGames(fetchedGames);
      } catch (error) {
        console.error('Error fetching data from database:', error);
      } finally {
        setLoadingData(false);
      }
    }

    fetchData();
  }, [user?.id]);

  if (loadingData) {
    return (
      <Center h="calc(100vh - 70px)" bg="var(--mantine-color-dark-9)">
        <Loader size="lg" />
      </Center>
    );
  }

  const endDateInDays = currentSeason?.endDate 
    ? Math.ceil((currentSeason.endDate.toDate().getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)) 
    : null;

  return (
    <Container size={680} my={30} pt={40} pb={80}>
      {/* WALLET BANNER */}
      <UserBalanceSheet balanceCents={balanceCents} lockedCents={lockedCents} user={user} />

      {/* TABS */}
      <Tabs value={activeTab} onChange={setActiveTab} variant="outline" radius="md">
        <Tabs.List grow={false} mb="xl" style={{ display: 'flex', flexWrap: 'nowrap' }}>
          <Tabs.Tab value="current">Current Season</Tabs.Tab>
          <Tabs.Tab value="custom">Custom Bet</Tabs.Tab>
          <Tabs.Tab value="my-bets">My Bets ({myBets.length})</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="current">
          <Stack gap="lg">
            {currentSeason ? (
              <BetPositionCard 
                season={currentSeason?.name}
                positionId={`${currentSeason?.name.replace(/\s+/g, '-')}-mvp-overall`}
                title={`Who will be the champion of ${currentSeason?.name}?`}
                category="Futures"
                disabled={endDateInDays !== null && endDateInDays <= 5}
                endDate={currentSeason?.endDate}
                games={currentSeasonGames}
                betPlaced={myBets.some((bet) => bet.season === currentSeason?.name && bet.category.toLowerCase().includes('futures') && bet.status === 'active')}
                userBalanceCents={balanceCents}
                entityLabels={entityLabels}
                onPlaceBet={async (posId, optId, stakeCents, newBet) => {
                  setLockedCents((prev) => prev + stakeCents);

                  if (newBet) {
                    // Ensure the new bet has a unique ID if it came without one
                    const betWithId = {
                      ...newBet,
                      id: newBet.id || `bet-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
                    };
                    setMyBets((prev) => [betWithId, ...prev]);
                  }
                }}
              />
            ) : (
              <Paper p="xl" radius="md" bg="dark.8" withBorder ta="center">
                <Text c="dimmed" size="sm">
                  No active season found. Please check back later.
                </Text>
              </Paper>
            )}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="custom">
          <CustomBet 
            games={games} 
            userBalanceCents={balanceCents} 
            onBetCreated={(newBet) => {
              setBalanceCents((prev) => prev - newBet.stakeCents);
              setLockedCents((prev) => prev + newBet.stakeCents);
              setMyBets((prev) => [newBet, ...prev]);
              setActiveTab('my-bets'); // Instantly switch tab to show the bet
            }}
          />
        </Tabs.Panel>

        <Tabs.Panel value="my-bets">
          <Stack gap="md" mt="md">
            {myBets.length === 0 ? (
              <Center py="xl">
                <Text c="dimmed">You haven't placed any bets yet.</Text>
              </Center>
            ) : (
              myBets.map((bet) => <PlacedBetCard key={bet.id} bet={bet} />)
            )}
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </Container>
  );
}