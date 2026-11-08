'use client';
import { 
  Container, Title, Text, Button, Group, Stack, 
  Paper, Card, Avatar, Badge, Loader, Center 
} from '@mantine/core';
import { 
  IconPlus, IconMap, IconTrophy, IconClock, 
  IconBallFootball, IconUserCheck, IconSend 
} from '@tabler/icons-react';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { useApp } from '@/app/providers/AppContext';
import { useRouter } from 'next/navigation';
import { User, Friendship } from '@/app/types';

export default function DashboardLandingPage() {
  const router = useRouter();
  const { user: currentUser, loading: authLoading } = useAuth();
  
  // 1. Consume all central app state directly from AppContext
  const { 
    userMap, 
    activeSeason, 
    games, 
    friendshipRequests, 
    loading: appLoading 
  } = useApp();

  if (authLoading || appLoading) {
    return (
      <Center h="calc(100vh - 70px)" bg="var(--mantine-color-dark-9)">
        <Loader size="lg" />
      </Center>
    );
  }

  const currentUserName = userMap.get(currentUser?.id || '') || 'Player';

  const pendingReceived: (Friendship & { id: string; senderUser?: User })[] = [];
  const pendingSent: (Friendship & { id: string; receiverUser?: User })[] = [];

  if (currentUser) {
    friendshipRequests.forEach((req) => {
      if (req.status === 'pending') {
        if (req.receiverId === currentUser.id) {
          pendingReceived.push({
            ...req,
            id: req.receiverId,
            senderUser: { displayName: userMap.get(req.senderId) || 'Unknown User' } as User,
          });
        } else if (req.senderId === currentUser.id) {
          pendingSent.push({
            ...req,
            id: req.senderId,
            receiverUser: { displayName: userMap.get(req.receiverId) || 'Unknown User' } as User,
          });
        }
      }
    });
  }

  const totalRequestsCount = pendingReceived.length + pendingSent.length;

  // 3. Take the 5 most recent games from global state
  const recentGames = games.slice(0, 5);

  return (
    <Container size="md" pt={70} my={30} pb={80}>
      {/* Welcome & Quick Actions Header */}
      <Group justify="space-between" align="center" mb="xl">
        <div>
          <Title order={2} c="white" fw={800}>Dashboard</Title>
          <Text c="dimmed" size="lg" mt={2}>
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

      {/* Unified Stack */}
      <Stack gap="lg">
        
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
                  <Text size="md" fw={700} c="green.4" tt="uppercase" style={{ letterSpacing: '0.5px' }}>
                    Active Season
                  </Text>
                  <Title order={4} c="white">{activeSeason.name}</Title>
                </div>
              </Group>
              <Badge color="green" variant="light">Ongoing</Badge>
            </Group>
            <Text size="md" c="dimmed" mt={8}>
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
          <Group gap="xs" mb="md">
            <IconBallFootball size={20} style={{ color: 'var(--mantine-color-blue-4)' }} />
            <Title order={4} c="white">Recent Games</Title>
          </Group>

          {recentGames.length === 0 ? (
            <Text c="dimmed" ta="center" py="xl" size="lg">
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
                    <Group px="xs" justify="space-between" align="center">
                      <div>
                        <Text fw={600} size="md" c="white">{game.sport}</Text>
                        <Text size="md" c="dimmed">{dateStr}</Text>
                      </div>
                      <Group gap="xs">
                        <IconTrophy size={16} style={{ color: '#ffd43b', filter: 'drop-shadow(0 0 4px rgba(250, 176, 5, 0.8))' }} />
                        <Text size="md" fw={600} c="yellow.4">Winner: {winnerName}</Text>
                      </Group>
                    </Group>
                  </Card>
                );
              })}
            </Stack>
          )}
        </Paper>

        {/* Friend Requests Section */}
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
            <Text c="dimmed" ta="center" py="lg" size="md">
              No pending friend requests.
            </Text>
          ) : (
            <Stack gap="md">
              {/* Received Requests */}
              {pendingReceived.length > 0 && (
                <Stack gap="xs">
                  <Text size="md" fw={700} c="blue.4" tt="uppercase" style={{ letterSpacing: '0.5px' }}>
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
                          <Text size="md" fw={500} c="white" truncate maw={250}>
                            {req.senderUser?.displayName || 'Unknown User'}
                          </Text>
                        </Group>
                        <Button 
                          size="compact-md" 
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
                  <Text size="md" fw={700} c="yellow.4" tt="uppercase" style={{ letterSpacing: '0.5px' }}>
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
                          <Text size="md" fw={500} c="white" truncate maw={250}>
                            {req.receiverUser?.displayName || 'Unknown User'}
                          </Text>
                        </Group>
                        <Badge size="md" variant="light" color="yellow" leftSection={<IconSend size={10} />}>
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
            size="md"
            color="blue"
            onClick={() => router.push('/profile/friends')}
          >
            Find More Friends
          </Button>
        </Paper>

      </Stack>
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