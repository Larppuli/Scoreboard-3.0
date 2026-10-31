'use client';

import { useEffect, useState } from 'react';
import { Container, Loader, Center, Stack, Tabs, Paper, Text, Title, Group, Badge } from '@mantine/core';
import { getDoc, getDocs, collection, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { BetPositionCard } from '@/app/components/BetPosition';
import { GameDoc } from '@/app/types';
import { IconTicket, IconTrophy, IconWallet, IconListDetails } from '@tabler/icons-react';

const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || process.env.NODE_ENV;
const USERS_COLLECTION = environment === 'development' ? 'users_dev' : 'users';
const GAMES_COLLECTION = environment === 'development' ? 'games_dev' : 'games';
const BETS_COLLECTION = environment === 'development' ? 'bets_dev' : 'bets';

export default function BettingPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<string | null>('next');
  const [games, setGames] = useState<GameDoc[]>([]);
  const [entityLabels, setEntityLabels] = useState<Record<string, string>>({});
  const [balanceCents, setBalanceCents] = useState<number>(0);
  const [lockedCents, setLockedCents] = useState<number>(0);
  const [loadingData, setLoadingData] = useState<boolean>(true);

  useEffect(() => {
    async function fetchData() {
      try {
        // 1. Fetch logged-in user balance
        if (user?.id) {
          const userDocRef = doc(db, USERS_COLLECTION, user.id);
          const userSnap = await getDoc(userDocRef);

          if (userSnap.exists()) {
            const data = userSnap.data();
            setBalanceCents(data.balanceCents ?? 0);
            setLockedCents(data.lockedCents ?? 0);
          }
        }

        // 2. Fetch all users to map IDs to display labels
        const usersSnapshot = await getDocs(collection(db, USERS_COLLECTION));
        const labelsMap: Record<string, string> = {};
        usersSnapshot.docs.forEach((docSnap, index) => {
          const data = docSnap.data();
          const label = data.displayName || data.name || data.email?.split('@')[0] || `Player ${index + 1}`;
          labelsMap[docSnap.id] = label;
        });
        setEntityLabels(labelsMap);

        // 3. Fetch historical games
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

  // Extract unique sports from the games list
  const uniqueSports = Array.from(new Set(games.map((g) => g.sport))).filter(Boolean);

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
        <Tabs.List grow mb="xl">
          <Tabs.Tab value="next" leftSection={<IconTrophy size={16} />}>
            Next Season
          </Tabs.Tab>
          <Tabs.Tab value="my-bets" leftSection={<IconListDetails size={16} />}>
            My Bets
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="next">
          <Stack gap="lg">
            {uniqueSports.length === 0 ? (
              <Paper p="xl" radius="md" bg="dark.8" withBorder ta="center">
                <Text c="dimmed" size="sm">
                  No sports available for next season bets.
                </Text>
              </Paper>
            ) : (
              uniqueSports.map((sport) => {
                const sportGames = games.filter((g) => g.sport === sport);
                const capitalizedSport = sport.charAt(0).toUpperCase() + sport.slice(1);

                return (
                  <BetPositionCard 
                    key={sport}
                    positionId={`next-mvp-${sport}`}
                    title={`Who will perform the best in ${capitalizedSport} next season?`}
                    category={`${capitalizedSport} Futures`}
                    games={sportGames}
                    userBalanceCents={balanceCents}
                    entityLabels={entityLabels}
                    onPlaceBet={async (posId, optId, stakeCents) => {
                      if (stakeCents > balanceCents) {
                        alert('Insufficient balance!');
                        return;
                      }
                      setBalanceCents(prev => prev - stakeCents);
                      setLockedCents(prev => prev + stakeCents);
                      console.log('Bet placed:', { posId, optId, stakeCents });
                    }}
                  />
                );
              })
            )}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="my-bets">
          <Paper p="xl" radius="md" bg="dark.8" withBorder ta="center">
            <Text c="dimmed" size="sm">
              You have no active or past bets placed yet.
            </Text>
          </Paper>
        </Tabs.Panel>
      </Tabs>
    </Container>
  );
}