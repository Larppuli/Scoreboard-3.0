// app/stats/[seasonId]/page.tsx
'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  Container, Paper, Title, Text, Stack, Group, 
  Badge, Loader, Center, Card, ThemeIcon, 
  Button, Table, Tabs, Box 
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { doc, getDoc, collection, getDocs, query, where, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { Season, GameDoc, User } from '@/app/types';
import { IconArrowLeft, IconTrophy, IconBallFootball, IconPlayerStop } from '@tabler/icons-react';

interface PlayerStats {
  id: string;
  name: string;
  played: number;
  wins: number;
  losses: number;
  points: number;
}

export default function SeasonDetailPage() {
  const params = useParams();
  const router = useRouter();
  const seasonId = params.seasonId as string;

  const [season, setSeason] = useState<Season | null>(null);
  const [seasonGames, setSeasonGames] = useState<(GameDoc & { id: string })[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    async function fetchSeasonData() {
      if (!seasonId) return;

      try {
        const [seasonSnap, usersSnap, gamesSnap] = await Promise.all([
          getDoc(doc(db, 'seasons', seasonId)),
          getDocs(collection(db, 'users')),
          getDocs(query(collection(db, 'games'), where('seasonId', '==', seasonId)))
        ]);

        if (seasonSnap.exists()) {
          setSeason({ id: seasonSnap.id, ...(seasonSnap.data() as any) });
        }

        const fetchedUsers: User[] = [];
        usersSnap.forEach((docSnap) => {
          fetchedUsers.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });
        setUsers(fetchedUsers);

        const fetchedGames: (GameDoc & { id: string })[] = [];
        gamesSnap.forEach((docSnap) => {
          fetchedGames.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });
        setSeasonGames(fetchedGames);

      } catch (err) {
        console.error('Failed to load season details', err);
      } finally {
        setLoading(false);
      }
    }

    fetchSeasonData();
  }, [seasonId]);

  // --- Calculate Standings Table ---
  const userMap = new Map(users.map((u) => [u.id, u.displayName || 'Unknown']));
  const statsMap: Record<string, PlayerStats> = {};
  
  users.forEach((u) => {
    statsMap[u.id] = { 
      id: u.id, 
      name: u.displayName || 'Unknown', 
      played: 0, 
      wins: 0, 
      losses: 0, 
      points: 0 
    };
  });

  const isClosed = season?.status === 'closed';

  if (isClosed && season?.standings && Array.isArray(season.standings)) {
    // Use the locked snapshot from the database if the season is closed
    season.standings.forEach((entry: any) => {
      const pId = entry.userId;
      statsMap[pId] = {
        id: pId,
        name: userMap.get(pId) || 'Unknown',
        played: entry.played ?? 0,
        wins: entry.wins ?? 0,
        losses: entry.losses ?? 0,
        points: entry.points ?? 0,
      };
    });
  } else {
    // Dynamic calculation for active seasons
    const baseWinPoints = season?.pointsConfig?.game?.winnerBase ?? 3;
    const baseLosePoints = season?.pointsConfig?.game?.loserBase ?? 2;

    seasonGames.forEach((game) => {
      const participants = game.participants || [];
      const totalPlayers = participants.length;
      
      participants.forEach((pId) => {
        if (!statsMap[pId]) {
          statsMap[pId] = { 
            id: pId, 
            name: userMap.get(pId) || 'Unknown', 
            played: 0, 
            wins: 0, 
            losses: 0, 
            points: 0 
          };
        }
      });

      participants.forEach((pId) => {
        statsMap[pId].played += 1;

        if (game.winnerId && pId === game.winnerId) {
          statsMap[pId].wins += 1;
          const gameWinPoints = baseWinPoints * Math.max(1, totalPlayers);
          statsMap[pId].points += gameWinPoints;
        } else {
          statsMap[pId].losses += 1;
          const lossPenalty = Math.max(1, Math.round(baseLosePoints / totalPlayers));
          statsMap[pId].points -= lossPenalty;
        }
      });
    });
  }

  const leagueTable = Object.values(statsMap)
    .filter((s) => s.played > 0)
    .sort((a, b) => 
      b.points - a.points || 
      b.wins - a.wins || 
      a.losses - b.losses
    );

  // --- End / Close Season Handler ---
  const handleEndSeason = async () => {
    if (!season || season.status === 'closed') return;

    const confirmClose = window.confirm(`Are you sure you want to end "${season.name}"? This will lock in the winner and final standings.`);
    if (!confirmClose) return;

    setClosing(true);
    try {
      // 1. Identify the rank 1 champion
      const championId = leagueTable.length > 0 ? leagueTable[0].id : null;

      // 2. Format standings snapshot
      const standingsPayload = leagueTable.map((s, index) => ({
        userId: s.id,
        position: index + 1,
        points: s.points,
        wins: s.wins,
        losses: s.losses,
        played: s.played,
      }));

      // 3. Update Firestore
      const seasonRef = doc(db, 'seasons', season.id);
      await updateDoc(seasonRef, {
        status: 'closed',
        winnerId: championId,
        standings: standingsPayload,
      });

      // 4. Update local state
      setSeason({
        ...season,
        status: 'closed',
        winnerId: championId,
        standings: standingsPayload,
      });

      notifications.show({ color: 'green', title: 'Success', message: 'Season ended and winner locked in successfully!' });
    } catch (err) {
      console.error('Failed to close season', err);
      notifications.show({ color: 'red', title: 'Error', message: 'Failed to close the season.' });
    } finally {
      setClosing(false);
    }
  };

  if (loading) {
    return (
      <Center h="100vh">
        <Loader size="lg" />
      </Center>
    );
  }

  if (!season) {
    return (
      <Container size="lg" my={40}>
        <Paper radius="md" p="xl" withBorder shadow="md" ta="center">
          <Title order={3} mb="md">Season not found</Title>
          <Button variant="default" onClick={() => router.push('/stats')}>
            Back to Statistics
          </Button>
        </Paper>
      </Container>
    );
  }

  const championName = season.winnerId ? userMap.get(season.winnerId) : null;

  return (
    <Container size="lg" my={40}>
      <Paper radius="md" p="md" withBorder shadow="md">
        <Group justify="space-between" mb="lg">
          <Button 
            variant="default" 
            leftSection={<IconArrowLeft size={16} />}
            onClick={() => router.push('/stats')}
          >
            Back to Seasons
          </Button>
          <Group gap="sm">
            <Badge color={season.status === 'active' ? 'green' : 'gray'} variant="light" size="lg">
              {season.status.toUpperCase()}
            </Badge>
            {season.status === 'active' && (
              <Button 
                color="red" 
                size="xs" 
                variant="light" 
                leftSection={<IconPlayerStop size={14} />}
                loading={closing}
                onClick={handleEndSeason}
              >
                End Season
              </Button>
            )}
          </Group>
        </Group>

        <Group justify="space-between" align="flex-start" mb="xl">
          <Group gap="sm">
            <IconTrophy size={28} color="var(--mantine-color-blue-filled)" />
            <div>
              <Title order={2}>{season.name}</Title>
              <Text c="dimmed" size="sm">
                {season.startDate?.toDate ? season.startDate.toDate().toLocaleDateString() : 'N/A'} — {season.endDate?.toDate ? season.endDate.toDate().toLocaleDateString() : 'N/A'}
              </Text>
            </div>
          </Group>

          {season.status === 'closed' && championName && (
            <Badge color="yellow" size="xl" variant="filled" leftSection={<IconTrophy size={16} />}>
              Winner: {championName}
            </Badge>
          )}
        </Group>

        <Tabs defaultValue="table">
          <Tabs.List mb="md">
            <Tabs.Tab value="table" leftSection={<IconTrophy size={16} />}>
              League Table
            </Tabs.Tab>
            <Tabs.Tab value="games" leftSection={<IconBallFootball size={16} />}>
              Games ({seasonGames.length})
            </Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="table">
            {leagueTable.length === 0 ? (
              <Text c="dimmed" ta="center" py="xl">
                No games recorded in this season.
              </Text>
            ) : (
              <Box style={{ overflowX: 'auto' }}>
                <Table 
                  striped 
                  highlightOnHover 
                  withTableBorder 
                  withColumnBorders
                  styles={{
                    th: { 
                      backgroundColor: 'var(--mantine-color-dark-6)', 
                      color: 'white', 
                      fontWeight: 700, 
                      fontSize: '11px', 
                      padding: '6px 4px' 
                    },
                    td: { 
                      padding: '5px 4px', 
                      fontSize: '11px' 
                    }
                  }}
                >
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th style={{ width: 30, textAlign: 'center' }}>#</Table.Th>
                      <Table.Th style={{ minWidth: 120 }}>Player</Table.Th>
                      <Table.Th style={{ width: 35, textAlign: 'center' }}>P</Table.Th>
                      <Table.Th style={{ width: 35, textAlign: 'center' }}>W</Table.Th>
                      <Table.Th style={{ width: 35, textAlign: 'center' }}>L</Table.Th>
                      <Table.Th style={{ width: 45, textAlign: 'center' }}>Pts</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {leagueTable.map((row, index) => (
                      <Table.Tr key={row.id}>
                        <Table.Td ta="center" fw={700}>
                          <Group gap={2} justify="center" wrap="nowrap">
                            <Box 
                              w={5} 
                              h={10}
                              mt={1} 
                              bg={
                                index === 0 
                                  ? 'yellow.4' 
                                  : index === 1 
                                  ? 'gray.4' 
                                  : index === 2 
                                  ? 'orange.5' 
                                  : 'transparent'
                              } 
                              style={{ 
                                borderRadius: 2,
                                ...(index === 0 && {
                                  boxShadow: '0 0 8px var(--mantine-color-yellow-4)',
                                  filter: 'brightness(1.2)'
                                })
                              }} 
                            />
                            {index + 1}
                          </Group>
                        </Table.Td>
                        <Table.Td fw={index === 0 ? 700 : 500}>{row.name}</Table.Td>
                        <Table.Td ta="center">{row.played}</Table.Td>
                        <Table.Td ta="center" c="teal" fw={600}>{row.wins}</Table.Td>
                        <Table.Td ta="center" c="dimmed">{row.losses}</Table.Td>
                        <Table.Td ta="center" fw={800} c="blue">
                          {row.points}
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Box>
            )}
          </Tabs.Panel>

          <Tabs.Panel value="games">
            {seasonGames.length === 0 ? (
              <Text c="dimmed" ta="center" py="xl">
                No games played in this season yet.
              </Text>
            ) : (
              <Stack gap="sm">
                {seasonGames.map((game) => (
                  <Card 
                    key={game.id} 
                    withBorder 
                    padding="sm" 
                    radius="sm"
                    style={{ cursor: 'pointer', transition: 'transform 0.1s ease' }}
                    onClick={() => router.push(`/games/${game.id}`)}
                  >
                    <Group justify="space-between">
                      <Group>
                        <ThemeIcon color="blue" variant="light" size="sm">
                          <IconBallFootball size={14} />
                        </ThemeIcon>
                        <div>
                          <Text fw={700} size="xs">{game.sport}</Text>
                          <Text c="dimmed" size="9px">
                            {game.date?.toDate ? game.date.toDate().toLocaleDateString() : 'N/A'} • {game.participants?.length || 0} players
                          </Text>
                        </div>
                      </Group>
                      <Badge color="green" variant="outline" size="xs">
                        Winner: {userMap.get(game.winnerId) || 'Unknown'}
                      </Badge>
                    </Group>
                  </Card>
                ))}
              </Stack>
            )}
          </Tabs.Panel>
        </Tabs>
      </Paper>
    </Container>
  );
}