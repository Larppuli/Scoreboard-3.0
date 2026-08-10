// app/stats/[seasonId]/page.tsx
'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  Container, Title, Text, Stack, Group, 
  Badge, Loader, Center, Card, ThemeIcon, 
  Button, Tabs, Box, SimpleGrid, Progress, Divider
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { doc, getDoc, collection, getDocs, query, where, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { Season, GameDoc, User, PlayerStats } from '@/app/types';
import { 
  IconArrowLeft, IconTrophy, IconBallFootball, 
  IconPlayerStop, IconClock, IconCalendar, IconChevronRight,
  IconChartBar, IconCalendarStats, IconUsers, IconFlame
} from '@tabler/icons-react';

function formatDate(timestamp: any): string {
  return timestamp?.toDate ? timestamp.toDate().toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }) : 'N/A';
}

// ---------------------------------------------------------------------------
// LeagueTable
// ---------------------------------------------------------------------------
interface LeagueTableProps {
  leagueTable: PlayerStats[];
}

function LeagueTable({ leagueTable }: LeagueTableProps) {
  if (leagueTable.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl" size="sm">
        No games recorded in this season yet.
      </Text>
    );
  }

  return (
    <Box
      style={{
        borderRadius: 8,
        overflow: 'hidden',
        border: '1px solid var(--mantine-color-dark-5)',
        backgroundColor: '#1a1d21',
      }}
    >
      {/* Header row */}
      <Group
        gap={0}
        wrap="nowrap"
        px="sm"
        py={8}
        style={{
          borderBottom: '1px solid var(--mantine-color-dark-5)',
          backgroundColor: '#15171a',
        }}
      >
        <Box w={28} />
        <Text size="10px" fw={700} c="dimmed" tt="uppercase" style={{ flex: 1, letterSpacing: '0.4px' }}>
          Player
        </Text>
        <Text size="10px" fw={700} c="dimmed" tt="uppercase" ta="center" w={30} visibleFrom="xs">
          P
        </Text>
        <Text size="10px" fw={700} c="dimmed" tt="uppercase" ta="center" w={30}>
          W
        </Text>
        <Text size="10px" fw={700} c="dimmed" tt="uppercase" ta="center" w={30}>
          L
        </Text>
        <Text
          size="10px"
          fw={700}
          c="dimmed"
          tt="uppercase"
          ta="center"
          w={40}
          style={{ letterSpacing: '0.4px' }}
        >
          Pts
        </Text>
      </Group>

      {/* Rows */}
      {leagueTable.map((row, index) => {
        const isFirst = index === 0;
        const zoneColor =
          index === 0 ? '#ffd43b' : index === 1 ? '#adb5bd' : index === 2 ? '#e8590c' : 'transparent';

        return (
          <Group
            key={row.id}
            gap={0}
            wrap="nowrap"
            px="sm"
            py={7}
            className="lt-row"
            style={{
              borderBottom:
                index === leagueTable.length - 1 ? 'none' : '1px solid var(--mantine-color-dark-6)',
              backgroundColor: isFirst ? 'rgba(250, 176, 5, 0.05)' : 'transparent',
              transition: 'background-color 0.12s ease',
              cursor: 'default',
            }}
          >
            <style jsx>{`
              .lt-row:hover {
                background-color: rgba(255, 255, 255, 0.03);
              }
            `}</style>

            {/* Position with zone bar */}
            <Group gap={5} wrap="nowrap" w={28}>
              <Box w={3} h={16} bg={zoneColor} style={{ borderRadius: 2, flexShrink: 0 }} />
              <Text size="xs" fw={700} c={isFirst ? '#ffd43b' : 'gray.5'}>
                {index + 1}
              </Text>
            </Group>

            {/* Name */}
            <Group gap={6} wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
              {isFirst && <IconTrophy size={12} style={{ color: '#ffd43b', flexShrink: 0 }} />}
              <Text
                size="xs"
                fw={isFirst ? 700 : 500}
                c={isFirst ? 'white' : 'gray.3'}
                truncate
              >
                {row.name}
              </Text>
            </Group>

            {/* Played - hidden on very small screens */}
            <Text size="xs" c="dimmed" ta="center" w={30} visibleFrom="xs">
              {row.played}
            </Text>

            {/* Wins */}
            <Text size="xs" fw={600} c="green.5" ta="center" w={30}>
              {row.wins}
            </Text>

            {/* Losses */}
            <Text size="xs" c="dimmed" ta="center" w={30}>
              {row.losses}
            </Text>

            {/* Points - emphasized like Flashscore's Pts column */}
            <Box w={40} ta="center">
              <Text
                size="xs"
                fw={800}
                c={isFirst ? '#ffd43b' : 'white'}
                style={{
                  display: 'inline-block',
                  minWidth: 24,
                  padding: '2px 4px',
                  borderRadius: 4,
                  backgroundColor: isFirst ? 'rgba(250, 176, 5, 0.12)' : 'rgba(255, 255, 255, 0.04)',
                }}
              >
                {row.points}
              </Text>
            </Box>
          </Group>
        );
      })}
    </Box>
  );
}

// ---------------------------------------------------------------------------
// SeasonInfoBox
// ---------------------------------------------------------------------------
interface SeasonInfoBoxProps {
  seasonGames: (GameDoc & { id: string })[];
  leagueTable: PlayerStats[];
}

function SeasonInfoBox({ seasonGames, leagueTable }: SeasonInfoBoxProps) {
  if (seasonGames.length === 0) {
    return null;
  }

  // --- Sports breakdown ---
  const sportsCount: Record<string, number> = {};
  seasonGames.forEach((g) => {
    const sport = g.sport || 'Unknown';
    sportsCount[sport] = (sportsCount[sport] || 0) + 1;
  });
  const sportsBreakdown = Object.entries(sportsCount).sort((a, b) => b[1] - a[1]);
  const totalGames = seasonGames.length;

  // --- Days with a recorded game (unique calendar days) ---
  const uniqueDays = new Set<string>();
  seasonGames.forEach((g) => {
    if (g.date?.toDate) {
      uniqueDays.add(g.date.toDate().toDateString());
    }
  });

  // --- Average players per game ---
  const totalParticipantSlots = seasonGames.reduce(
    (sum, g) => sum + (g.participants?.length || 0),
    0
  );
  const avgPlayersPerGame = totalGames > 0 ? totalParticipantSlots / totalGames : 0;

  // --- Win percentages, sorted for a compact leaderboard ---
  const winPctList = leagueTable
    .map((p) => ({
      ...p,
      winPct: p.played > 0 ? (p.wins / p.played) * 100 : 0,
    }))
    .sort((a, b) => b.winPct - a.winPct || b.played - a.played);

  const mostActive = [...leagueTable].sort((a, b) => b.played - a.played)[0];

  return (
    <Card
      withBorder
      padding="lg"
      radius="lg"
      bg="var(--mantine-color-dark-8)"
      mt="xl"
      style={{ borderColor: 'var(--mantine-color-dark-5)' }}
    >
      <Group gap={8} mb="md">
        <ThemeIcon color="blue" variant="light" size={26} radius="md">
          <IconChartBar size={15} />
        </ThemeIcon>
        <Text fw={700} size="sm" c="white">
          Season Insights
        </Text>
      </Group>

      {/* Top summary stats */}
      <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm" mb="lg">
        <StatTile
          icon={<IconBallFootball size={14} />}
          label="Total Games"
          value={String(totalGames)}
          color="blue"
        />
        <StatTile
          icon={<IconCalendarStats size={14} />}
          label="Days Played"
          value={String(uniqueDays.size)}
          color="grape"
        />
        <StatTile
          icon={<IconUsers size={14} />}
          label="Avg Players/Game"
          value={avgPlayersPerGame.toFixed(1)}
          color="teal"
        />
        <StatTile
          icon={<IconFlame size={14} />}
          label="Most Active"
          value={mostActive ? mostActive.name : '—'}
          color="orange"
          isTextValue
        />
      </SimpleGrid>

      <Divider color="var(--mantine-color-dark-5)" mb="lg" />

      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xl">
        {/* Sports breakdown */}
        <div>
          <Text size="10px" fw={700} c="dimmed" tt="uppercase" mb={8} style={{ letterSpacing: '0.4px' }}>
            Sports Played
          </Text>
          <Stack gap={8}>
            {sportsBreakdown.map(([sport, count]) => {
              const pct = totalGames > 0 ? (count / totalGames) * 100 : 0;
              return (
                <div key={sport}>
                  <Group justify="space-between" mb={3}>
                    <Text size="xs" fw={600} c="gray.2">{sport}</Text>
                    <Text size="xs" c="dimmed">{count} game{count !== 1 ? 's' : ''}</Text>
                  </Group>
                  <Progress value={pct} size={6} radius="xl" color="blue" />
                </div>
              );
            })}
          </Stack>
        </div>

        {/* Win percentage leaderboard */}
        <div>
          <Text size="10px" fw={700} c="dimmed" tt="uppercase" mb={8} style={{ letterSpacing: '0.4px' }}>
            Win Percentage
          </Text>
          <Stack gap={8}>
            {winPctList.map((p) => (
              <div key={p.id}>
                <Group justify="space-between" mb={3}>
                  <Text size="xs" fw={600} c="gray.2" truncate style={{ maxWidth: '60%' }}>
                    {p.name}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {p.winPct.toFixed(0)}% ({p.wins}/{p.played})
                  </Text>
                </Group>
                <Progress
                  value={p.winPct}
                  size={6}
                  radius="xl"
                  color={p.winPct >= 50 ? 'green' : 'red'}
                />
              </div>
            ))}
          </Stack>
        </div>
      </SimpleGrid>
    </Card>
  );
}

// Small reusable stat tile used inside SeasonInfoBox
function StatTile({
  icon,
  label,
  value,
  color,
  isTextValue = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
  isTextValue?: boolean;
}) {
  return (
    <Box
      p="sm"
      style={{
        borderRadius: 8,
        backgroundColor: 'var(--mantine-color-dark-9)',
        border: '1px solid var(--mantine-color-dark-6)',
      }}
    >
      <Group gap={6} mb={4}>
        <ThemeIcon color={color} variant="light" size={20} radius="sm">
          {icon}
        </ThemeIcon>
        <Text size="9px" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.3px' }}>
          {label}
        </Text>
      </Group>
      <Text size={isTextValue ? 'sm' : 'lg'} fw={800} c="white" truncate>
        {value}
      </Text>
    </Box>
  );
}

// ---------------------------------------------------------------------------
// SeasonDetailPage
// ---------------------------------------------------------------------------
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
    // Use snapshot from DB if closed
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
    // Dynamic calculation for active season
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

  const handleEndSeason = async () => {
    if (!season || season.status === 'closed') return;

    const confirmClose = window.confirm(`Are you sure you want to end "${season.name}"? This will lock in the winner and final standings.`);
    if (!confirmClose) return;

    setClosing(true);
    try {
      const championId = leagueTable.length > 0 ? leagueTable[0].id : null;

      const standingsPayload = leagueTable.map((s, index) => ({
        userId: s.id,
        position: index + 1,
        points: s.points,
        wins: s.wins,
        losses: s.losses,
        played: s.played,
      }));

      const seasonRef = doc(db, 'seasons', season.id);
      await updateDoc(seasonRef, {
        status: 'closed',
        winnerId: championId,
        standings: standingsPayload,
      });

      setSeason({
        ...season,
        status: 'closed',
        winnerId: championId,
        standings: standingsPayload,
      });

      notifications.show({ color: 'green', title: 'Success', message: 'Season ended and winner locked in!' });
    } catch (err) {
      console.error('Failed to close season', err);
      notifications.show({ color: 'red', title: 'Error', message: 'Failed to close season.' });
    } finally {
      setClosing(false);
    }
  };

  if (loading) {
    return (
      <Center h="100vh" bg="var(--mantine-color-dark-9)">
        <Loader size="lg" />
      </Center>
    );
  }

  if (!season) {
    return (
      <Container size="md" my={40}>
        <Box ta="center" py="xl">
          <Title order={3} c="white" mb="md">Season not found</Title>
          <Button variant="default" onClick={() => router.push('/stats')}>
            Back to Seasons
          </Button>
        </Box>
      </Container>
    );
  }

  const championName = season.winnerId ? userMap.get(season.winnerId) : null;
  const isActive = season.status === 'active';

  return (
    <Container size="lg" my={30} pb={80}>
      {/* Top Action Bar */}
      <Group justify="space-between" mb="lg">
        <Button 
          variant="subtle" 
          color="gray"
          leftSection={<IconArrowLeft size={16} />}
          onClick={() => router.push('/stats')}
        >
          Back to Seasons
        </Button>

        <Group gap="xs">
          <Badge 
            color={isActive ? 'green' : 'yellow'} 
            variant={isActive ? 'filled' : 'light'} 
            size="md"
            radius="sm"
            tt="uppercase"
            fw={700}
          >
            {isActive ? 'Active Season' : 'Closed'}
          </Badge>

          {isActive && (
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

      {/* Season Header Banner */}
      <Card
        withBorder
        padding="xl"
        radius="lg"
        bg="var(--mantine-color-dark-8)"
        mb="xl"
        style={{ borderColor: 'var(--mantine-color-dark-5)' }}
      >
        <Group justify="space-between" align="flex-start" wrap="wrap" gap="md">
          <Group gap="md">
            <ThemeIcon 
              color={isActive ? 'green' : 'yellow'} 
              variant="light"
              size={52} 
              radius="md"
            >
              {isActive ? (
                <IconClock size={28} />
              ) : (
                <IconTrophy size={28} style={{ color: '#ffd43b' }} />
              )}
            </ThemeIcon>
            <div>
              <Title order={2} c="white" fw={800}>
                {season.name}
              </Title>
              <Group gap={6} mt={2}>
                <IconCalendar size={14} color="var(--mantine-color-dimmed)" />
                <Text size="xs" c="dimmed" fw={500}>
                  {formatDate(season.startDate)} – {formatDate(season.endDate)}
                </Text>
              </Group>
            </div>
          </Group>

          {/* Champion Display if closed */}
          {!isActive && (
            <Box 
              p="sm" 
              px="md"
              style={{ 
                borderRadius: 'var(--mantine-radius-md)',
                backgroundColor: championName ? 'rgba(250, 176, 5, 0.08)' : 'var(--mantine-color-dark-9)',
                border: `1px solid ${championName ? 'rgba(250, 176, 5, 0.3)' : 'var(--mantine-color-dark-6)'}`
              }}
            >
              <Group gap={10}>
                <ThemeIcon color="yellow" variant="light" size="md" radius="sm">
                  <IconTrophy size={18} style={{ color: '#ffd43b' }} />
                </ThemeIcon>
                <div>
                  <Text size="10px" fw={700} c="#ffd43b" tt="uppercase" style={{ letterSpacing: '0.5px' }}>
                    Season Winner
                  </Text>
                  <Text size="sm" fw={700} c="white">
                    {championName || 'No winner recorded'}
                  </Text>
                </div>
              </Group>
            </Box>
          )}
        </Group>
      </Card>

      {/* Content Tabs */}
      <Tabs defaultValue="table" variant="outline">
        <Tabs.List mb="lg">
          <Tabs.Tab 
            value="table" 
            leftSection={<IconTrophy size={16} style={{ color: '#ffd43b' }} />}
            fw={600}
          >
            League Table
          </Tabs.Tab>
          <Tabs.Tab 
            value="games" 
            leftSection={<IconBallFootball size={16} />}
            fw={600}
          >
            Games ({seasonGames.length})
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="table">
          <LeagueTable leagueTable={leagueTable} />
          <SeasonInfoBox seasonGames={seasonGames} leagueTable={leagueTable} />
        </Tabs.Panel>

        <Tabs.Panel value="games">
          {seasonGames.length === 0 ? (
            <Text c="dimmed" ta="center" py="xl" size="sm">
              No games played in this season yet.
            </Text>
          ) : (
            <Stack gap="xs">
              {seasonGames.map((game) => {
                const winnerName = userMap.get(game.winnerId);

                return (
                  <Card 
                    key={game.id} 
                    withBorder 
                    padding="sm" 
                    radius="md"
                    bg="var(--mantine-color-dark-8)"
                    style={{ 
                      borderColor: 'var(--mantine-color-dark-5)', 
                      cursor: 'pointer',
                      transition: 'border-color 0.15s ease'
                    }}
                    className="game-row-card"
                    onClick={() => router.push(`/games/${game.id}`)}
                  >
                    <style jsx>{`
                      .game-row-card:hover {
                        border-color: var(--mantine-color-blue-6);
                      }
                    `}</style>

                    <Group justify="space-between" align="center">
                      <Group gap="sm">
                        <ThemeIcon color="blue" variant="light" size={32} radius="md">
                          <IconBallFootball size={16} />
                        </ThemeIcon>
                        <div>
                          <Text fw={700} size="xs" c="white">{game.sport}</Text>
                          <Text c="dimmed" size="10px">
                            {formatDate(game.date)} • {game.participants?.length || 0} players
                          </Text>
                        </div>
                      </Group>

                      <Group gap="xs">
                        <Group gap={4}>
                          <IconTrophy size={14} style={{ color: '#ffd43b' }} />
                          <Text size="xs" fw={600} c="yellow.4">
                            {winnerName || 'Unknown'}
                          </Text>
                        </Group>
                        <IconChevronRight size={14} color="var(--mantine-color-dimmed)" />
                      </Group>
                    </Group>
                  </Card>
                );
              })}
            </Stack>
          )}
        </Tabs.Panel>
      </Tabs>
    </Container>
  );
}