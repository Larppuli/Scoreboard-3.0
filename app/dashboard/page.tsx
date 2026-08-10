// app/dashboard/page.tsx
'use client';
import { useEffect, useState } from 'react';
import { 
  Container, Title, Text, Button, Group, Stack, 
  Paper, Card, Avatar, Badge, Loader, Center, SimpleGrid, ThemeIcon 
} from '@mantine/core';
import { 
  IconPlus, IconMap, IconTrophy, IconClock, 
  IconBallFootball, IconUserCheck, IconChevronRight, IconSend 
} from '@tabler/icons-react';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { useRouter } from 'next/navigation';
import { GameDoc, Season, User, Friendship, FriendshipDoc } from '@/app/types';

export default function DashboardLandingPage() {
  const router = useRouter();
  const { user: currentUser, loading: authLoading } = useAuth();

  const [loading, setLoading] = useState(true);
  const [activeSeason, setActiveSeason] = useState<(Season & { id: string }) | null>(null);
  const [recentGames, setRecentGames] = useState<(GameDoc & { id: string })[]>([]);
  const [userMap, setUserMap] = useState<Map<string, string>>(new Map());
  const [pendingReceived, setPendingReceived] = useState<(Friendship & { senderUser?: User })[]>([]);
  const [pendingSent, setPendingSent] = useState<(Friendship & { receiverUser?: User })[]>([]);

  useEffect(() => {
    async function fetchDashboardData() {
      if (!currentUser) return;
      try {
        // 1. Fetch users for name mapping
        const usersSnap = await getDocs(collection(db, 'users'));
        const uMap = new Map<string, string>();
        const userObjMap = new Map<string, User>();
        usersSnap.forEach((docSnap) => {
          const data = docSnap.data() as User;
          const name = data.displayName || data.displayName || 'Unknown User';
          uMap.set(docSnap.id, name);
          userObjMap.set(docSnap.id, { ...(data as any), id: docSnap.id });
        });
        setUserMap(uMap);

        // 2. Fetch active season
        const seasonsSnap = await getDocs(collection(db, 'seasons'));
        let foundActive: (Season & { id: string }) | null = null;
        seasonsSnap.forEach((docSnap) => {
          const data = docSnap.data() as Season;
          if (data.status === 'active') {
            foundActive = { ...(data as any), id: docSnap.id };
          }
        });
        setActiveSeason(foundActive);

        // 3. Fetch recent games
        const gamesRef = collection(db, 'games');
        const gamesQuery = query(gamesRef, orderBy('date', 'desc'), limit(5));
        const gamesSnap = await getDocs(gamesQuery);
        const fetchedGames: (GameDoc & { id: string })[] = [];
        gamesSnap.forEach((docSnap) => {
          fetchedGames.push({ ...(docSnap.data() as any), id: docSnap.id });
        });
        setRecentGames(fetchedGames);

        // 4. Fetch friend requests (received & sent)
        const friendshipsSnap = await getDocs(collection(db, 'friendships'));
        const received: (Friendship & { senderUser?: User })[] = [];
        const sent: (Friendship & { receiverUser?: User })[] = [];

        friendshipsSnap.forEach((docSnap) => {
          const data = docSnap.data() as FriendshipDoc;
          if (data.status === 'pending') {
            if (data.receiverId === currentUser.uid) {
              const sender = userObjMap.get(data.senderId);
              received.push({ id: docSnap.id, ...data, senderUser: sender });
            } else if (data.senderId === currentUser.uid) {
              const receiver = userObjMap.get(data.receiverId);
              sent.push({ id: docSnap.id, ...data, receiverUser: receiver });
            }
          }
        });

        setPendingReceived(received);
        setPendingSent(sent);

      } catch (err) {
        console.error('Failed to load dashboard landing data', err);
      } finally {
        setLoading(false);
      }
    }

    if (!authLoading && currentUser) {
      fetchDashboardData();
    }
  }, [currentUser, authLoading]);

  if (authLoading || loading) {
    return (
      <Center h="calc(100vh - 70px)" bg="var(--mantine-color-dark-9)">
        <Loader size="lg" />
      </Center>
    );
  }

  const currentUserName = userMap.get(currentUser?.uid || '') || 'Player';
  const totalRequestsCount = pendingReceived.length + pendingSent.length;

  return (
    <Container size="lg" my={30} pb={80}>
      {/* Welcome & Quick Actions Header */}
      <Group justify="space-between" align="center" mb="xl">
        <div>
          <Title order={2} c="white" fw={800}>Dashboard</Title>
          <Text c="dimmed" size="sm" mt={2}>
            Welcome back, {currentUserName}
          </Text>
        </div>
        <Group gap="sm">
          <Button
            leftSection={<IconPlus size={18} />}
            color="blue"
            radius="md"
            onClick={() => router.push('/new')}
            style={{ fontWeight: 600 }}
          >
            Log Game
          </Button>
          <Button
            leftSection={<IconMap size={18} />}
            variant="light"
            color="blue"
            radius="md"
            onClick={() => router.push('/games/map')}
            style={{ fontWeight: 600 }}
          >
            Game Map
          </Button>
        </Group>
      </Group>

      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
        {/* Main Content Column */}
        <Stack gap="lg" style={{ gridColumn: 'span 2' }}>
          
          {/* Active Season Highlight Banner */}
          {activeSeason && (
            <Card
              withBorder
              padding="lg"
              radius="md"
              bg="var(--mantine-color-dark-8)"
              style={{ borderColor: 'var(--mantine-color-dark-5)', cursor: 'pointer' }}
              onClick={() => router.push(`/stats/${activeSeason.id}`)}
            >
              <Group justify="space-between" mb="xs">
                <Group gap="sm">
                  <ThemeIconWrapper color="green" icon={<IconClock size={20} />} />
                  <div>
                    <Text size="xs" fw={700} c="green.4" tt="uppercase" style={{ letterSpacing: '0.5px' }}>
                      Active Season
                    </Text>
                    <Title order={4} c="white">{activeSeason.name}</Title>
                  </div>
                </Group>
                <Badge color="green" variant="light">Ongoing</Badge>
              </Group>
              <Text size="xs" c="dimmed" mt={8}>
                Click here to check standings, rankings, and match history for the current active season.
              </Text>
            </Card>
          )}

          {/* Recent Games Feed */}
          <Paper 
            withBorder 
            p="lg" 
            radius="md" 
            bg="var(--mantine-color-dark-8)" 
            style={{ borderColor: 'var(--mantine-color-dark-5)' }}
          >
            <Group justify="space-between" mb="md">
              <Group gap="xs">
                <IconBallFootball size={20} style={{ color: 'var(--mantine-color-blue-4)' }} />
                <Title order={4} c="white">Recent Games</Title>
              </Group>
              <Button 
                variant="subtle" 
                size="compact-sm" 
                color="blue"
                rightSection={<IconChevronRight size={14} />}
                onClick={() => router.push('/games')}
              >
                View all
              </Button>
            </Group>

            {recentGames.length === 0 ? (
              <Text c="dimmed" ta="center" py="xl" size="sm">
                No games logged yet. Be the first to log a match!
              </Text>
            ) : (
              <Stack gap="sm">
                {recentGames.map((game) => {
                  const dateStr = game.date?.toDate ? game.date.toDate().toLocaleDateString() : 'N/A';
                  const winnerName = userMap.get(game.winnerId) || 'Unknown';

                  return (
                    <Card
                      key={game.id}
                      withBorder
                      padding="sm"
                      radius="sm"
                      bg="var(--mantine-color-dark-7)"
                      style={{ 
                        borderColor: 'var(--mantine-color-dark-5)', 
                        cursor: 'pointer',
                        transition: 'background-color 0.1s ease'
                      }}
                      onClick={() => router.push(`/games/${game.id}`)}
                    >
                      <Group justify="space-between" align="center">
                        <Group gap="md">
                          <Avatar radius="xl" color="blue" size="md">
                            {game.sport?.charAt(0) || 'G'}
                          </Avatar>
                          <div>
                            <Text fw={600} size="sm" c="white">{game.sport}</Text>
                            <Text size="xs" c="dimmed">{dateStr}</Text>
                          </div>
                        </Group>
                        <Group gap="xs">
                          <IconTrophy size={16} style={{ color: '#ffd43b', filter: 'drop-shadow(0 0 4px rgba(250, 176, 5, 0.8))' }} />
                          <Text size="xs" fw={600} c="yellow.4">Winner: {winnerName}</Text>
                        </Group>
                      </Group>
                    </Card>
                  );
                })}
              </Stack>
            )}
          </Paper>

        </Stack>

        {/* Sidebar Column: Friends & Social */}
        <Stack gap="lg">
          <Paper 
            withBorder 
            p="lg" 
            radius="md" 
            bg="var(--mantine-color-dark-8)" 
            style={{ borderColor: 'var(--mantine-color-dark-5)' }}
          >
            <Group justify="space-between" mb="md">
              <Group gap="xs">
                <IconUserCheck size={20} style={{ color: 'var(--mantine-color-blue-4)' }} />
                <Title order={4} c="white">Friend Requests</Title>
              </Group>
              <Badge color={totalRequestsCount > 0 ? 'blue' : 'gray'} variant="light" size="sm">
                {totalRequestsCount}
              </Badge>
            </Group>

            {totalRequestsCount === 0 ? (
              <Text c="dimmed" ta="center" py="lg" size="xs">
                No pending friend requests.
              </Text>
            ) : (
              <Stack gap="md">
                {/* Received Requests */}
                {pendingReceived.length > 0 && (
                  <Stack gap="xs">
                    <Text size="xs" fw={700} c="blue.4" tt="uppercase" style={{ letterSpacing: '0.5px' }}>
                      Incoming ({pendingReceived.length})
                    </Text>
                    {pendingReceived.map((req) => (
                      <Card 
                        key={req.id} 
                        withBorder 
                        padding="xs" 
                        radius="sm" 
                        bg="var(--mantine-color-dark-7)"
                        style={{ borderColor: 'var(--mantine-color-dark-5)' }}
                      >
                        <Group justify="space-between" align="center">
                          <Group gap="xs">
                            <Avatar size="sm" radius="xl" color="blue">
                              {req.senderUser?.displayName?.charAt(0) || '?'}
                            </Avatar>
                            <Text size="xs" fw={500} c="white" truncate maw={100}>
                              {req.senderUser?.displayName || 'Unknown User'}
                            </Text>
                          </Group>
                          <Button 
                            size="compact-xs" 
                            color="blue"
                            onClick={() => router.push('/profile/friends')}
                          >
                            Manage
                          </Button>
                        </Group>
                      </Card>
                    ))}
                  </Stack>
                )}

                {/* Sent Requests */}
                {pendingSent.length > 0 && (
                  <Stack gap="xs">
                    <Text size="xs" fw={700} c="yellow.4" tt="uppercase" style={{ letterSpacing: '0.5px' }}>
                      Sent ({pendingSent.length})
                    </Text>
                    {pendingSent.map((req) => (
                      <Card 
                        key={req.id} 
                        withBorder 
                        padding="xs" 
                        radius="sm" 
                        bg="var(--mantine-color-dark-7)"
                        style={{ borderColor: 'var(--mantine-color-dark-5)' }}
                      >
                        <Group justify="space-between" align="center">
                          <Group gap="xs">
                            <Avatar size="sm" radius="xl" color="yellow">
                              {req.receiverUser?.displayName?.charAt(0) || '?'}
                            </Avatar>
                            <Text size="xs" fw={500} c="white" truncate maw={100}>
                              {req.receiverUser?.displayName || 'Unknown User'}
                            </Text>
                          </Group>
                          <Badge size="xs" variant="light" color="yellow" leftSection={<IconSend size={10} />}>
                            Sent
                          </Badge>
                        </Group>
                      </Card>
                    ))}
                  </Stack>
                )}
              </Stack>
            )}

            <Button 
              variant="light" 
              fullWidth 
              mt="md" 
              size="xs"
              color="blue"
              onClick={() => router.push('/friends')}
            >
              Find More Friends
            </Button>
          </Paper>
        </Stack>
      </SimpleGrid>
    </Container>
  );
}

function ThemeIconWrapper({ color, icon }: { color: string; icon: React.ReactNode }) {
  return (
    <Center 
      w={36} 
      h={36} 
      bg={`${color}.9`} 
      style={{ borderRadius: 'var(--mantine-radius-md)', color: `var(--mantine-color-${color}-4)` }}
    >
      {icon}
    </Center>
  );
}