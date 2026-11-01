'use client';

import { useEffect, useState } from 'react';
import { Container, Loader, Center, Stack, Tabs, Paper, Text, Title, Group, Badge } from '@mantine/core';
import { getDoc, getDocs, collection, doc, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { BetPositionCard } from '@/app/components/BetPosition';
import { PlacedBetCard } from '@/app/components/PlacedBet';
import { GameDoc, PlacedBet } from '@/app/types';
import { IconTrophy, IconWallet, IconListDetails } from '@tabler/icons-react';

const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || process.env.NODE_ENV;
const USERS_COLLECTION = environment === 'development' ? 'users_dev' : 'users';
const GAMES_COLLECTION = environment === 'development' ? 'games_dev' : 'games';
const BETS_COLLECTION = environment === 'development' ? 'bets_dev' : 'bets';
const SEASONS_COLLECTION = environment === 'development' ? 'seasons_dev' : 'seasons';

export default function BettingPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<string | null>('next');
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
        if (user?.id) {
          // 1. Fetch user balance
          const userDocRef = doc(db, USERS_COLLECTION, user.id);
          const userSnap = await getDoc(userDocRef);

          if (userSnap.exists()) {
            const data = userSnap.data();
            setBalanceCents(data.balanceCents ?? 0);
            setLockedCents(data.lockedCents ?? 0);
          }

          // 2. Fetch user's placed bets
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
          
          setMyBets(fetchedBets);

          const currentSeasonQuery = query(
            collection(db, SEASONS_COLLECTION),
            where('status', '==', 'active')
          );
          const currentSeasonSnap = await getDocs(currentSeasonQuery);
          if (!currentSeasonSnap.empty) {
            const currentSeasonDoc = currentSeasonSnap.docs[0];
            const currentSeasonData = currentSeasonDoc.data();
            setCurrentSeason({
              id: currentSeasonDoc.id,
              ...currentSeasonData
            });
          } else {
            console.log('No active season found.');
          }
        }

        // 3. Fetch all users to map IDs to display labels
        const usersSnapshot = await getDocs(collection(db, USERS_COLLECTION));
        const labelsMap: Record<string, string> = {};
        usersSnapshot.docs.forEach((docSnap, index) => {
          const data = docSnap.data();
          const label = data.displayName || data.name || data.email?.split('@')[0] || `Player ${index + 1}`;
          labelsMap[docSnap.id] = label;
        });
        setEntityLabels(labelsMap);

        console.log('Current season:', currentSeason);
        const currentSeasonGamesQuery = query(
          collection(db, GAMES_COLLECTION),
          where('seasonId', '==', currentSeason?.id || '')
        );

        const currentSeasonGamesSnap = await getDocs(currentSeasonGamesQuery);
        const currentSeasonGames: GameDoc[] = currentSeasonGamesSnap.docs.map((docSnap) => {
          const data = docSnap.data();
          console.log('Fetched game data:', data);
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

        setGames(currentSeasonGames);

        // 4. Fetch historical games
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
      <Center h={400}>
        <Loader color="green" />
      </Center>
    );
  }

  const uniqueSports = Array.from(new Set(games.map((g) => g.sport))).filter(Boolean);

    const nextSeasonName = currentSeason?.name 
    ? (() => {
        const match = currentSeason.name.match(/Season\s+(\d{4})\s+H([12])/i);
        if (!match) return `Season ${new Date().getFullYear() + 1} H1`;
        const year = parseInt(match[1], 10);
        const half = match[2];
        return half === '1' ? `Season ${year} H2` : `Season ${year + 1} H1`;
        })()
    : 'Season 2026 H2';

  return (
    <Container size={680} my={30} pt={40} pb={80}>
      {/* WALLET BANNER */}
      <Paper 
        withBorder 
        p="md" 
        radius="lg" 
        bg="dark.8" 
        mb="lg"
        style={{ borderColor: 'var(--mantine-color-dark-4)' }}
      >
        <Group justify="space-between" align="center">
          <Group gap="sm">
            <div style={{
              backgroundColor: 'rgba(20, 214, 143, 0.15)',
              padding: '10px',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <IconWallet size={22} color="#14d68f" />
            </div>
            <div>
              <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
                Available Balance
              </Text>
              <Group gap={6} align="baseline">
                <Text fw={900} size="xl" c="white" style={{ fontFamily: 'monospace' }}>
                  €{(balanceCents / 100).toFixed(2)}
                </Text>
                <Text size="xs" c="dimmed" fw={500}>
                  (€{(lockedCents / 100).toFixed(2)} locked)
                </Text>
              </Group>
            </div>
          </Group>
        </Group>
      </Paper>

      {/* HEADER */}
      <Group justify="space-between" align="center" mb="lg">
        <div>
          <Title order={2} c="white" fw={800}>Sportsbook</Title>
          <Text size="sm" c="dimmed">League Futures & Season Specials</Text>
        </div>
        <Badge variant="dot" color="green" size="lg" radius="sm">
          Market Live
        </Badge>
      </Group>

      {/* TABS */}
      <Tabs value={activeTab} onChange={setActiveTab} variant="outline" radius="md">
        <Tabs.List grow={false} mb="xl" style={{ display: 'flex', flexWrap: 'nowrap' }}>
          <Tabs.Tab value="current">
            Current Season
          </Tabs.Tab>
          <Tabs.Tab value="next">
            Next Season
          </Tabs.Tab>
          <Tabs.Tab value="my-bets">
            My Bets ({myBets.length})
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="current">
          <Stack gap="lg">
            <BetPositionCard 
              season={currentSeason.name}
              positionId={`${currentSeason.name.replace(/\s+/g, '-')}-mvp-overall`}
              title={`Who will perform the best in ${currentSeason.name}?`}
              category="Futures"
              games={currentSeasonGames}
              betPlaced={myBets.some((bet) => bet.season === currentSeason.name && bet.category.toLowerCase().includes('futures'))}
              userBalanceCents={balanceCents}
              entityLabels={entityLabels}
              onPlaceBet={async (posId, optId, stakeCents, newBet) => {
                setBalanceCents((prev) => prev - stakeCents);
                setLockedCents((prev) => prev + stakeCents);

                if (newBet) {
                  setMyBets((prev) => [newBet, ...prev]);
                }
              }}
            />
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="next">
          <Stack gap="lg">
            {uniqueSports.length === 0 ? (
              <Paper p="xl" radius="md" bg="dark.8" withBorder ta="center">
                <Text c="dimmed" size="sm">
                  No sports available for season {nextSeasonName} bets.
                </Text>
              </Paper>
            ) : (
              uniqueSports.map((sport) => {
                const sportGames = games.filter((g) => g.sport === sport);
                const capitalizedSport = sport.charAt(0).toUpperCase() + sport.slice(1);
                const betPlaced = myBets.some(
                  (bet) =>
                    bet.season === nextSeasonName &&
                    bet.category.toLowerCase().includes(sport.toLowerCase())
                );

                return (
                  <BetPositionCard 
                    key={sport}
                    season={nextSeasonName}
                    positionId={`${nextSeasonName.replace(/\s+/g, '-')}-mvp-${sport}`}
                    title={`Who will be the champion of ${capitalizedSport} in ${nextSeasonName}?`}
                    category={`${capitalizedSport} Futures`}
                    games={sportGames}
                    betPlaced={betPlaced}
                    userBalanceCents={balanceCents}
                    entityLabels={entityLabels}
                    onPlaceBet={async (posId, optId, stakeCents, newBet) => {
                      setBalanceCents((prev) => prev - stakeCents);
                      setLockedCents((prev) => prev + stakeCents);

                      if (newBet) {
                        setMyBets((prev) => [newBet, ...prev]);
                      }
                    }}
                  />
                );
              })
            )}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="my-bets">
          {myBets.length === 0 ? (
            <Paper p="xl" radius="md" bg="dark.8" withBorder ta="center">
              <Text c="dimmed" size="sm">
                You have no active or past bets placed yet.
              </Text>
            </Paper>
          ) : (
            <Stack gap="md">
              {myBets.map((bet) => (
                <PlacedBetCard key={bet.id || Math.random().toString()} bet={bet} />
              ))}
            </Stack>
          )}
        </Tabs.Panel>
      </Tabs>
    </Container>
  );
}