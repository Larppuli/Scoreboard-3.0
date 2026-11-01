'use client';
import { useEffect, useMemo, useState } from 'react';
import {
  Container,
  Title,
  Text,
  Stack,
  Group,
  Loader,
  Center,
  SimpleGrid,
  Tabs,
  Paper,
  Avatar,
  ThemeIcon,
  Indicator,
} from '@mantine/core';
import { collection, getDocs, query, orderBy, doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { Season, PodiumRow } from '@/app/types';
import { useRouter } from 'next/navigation';
import { SeasonCard } from '@/app/components/SeasonCard';
import { IconTrophy, IconLaurelWreath2, IconLaurelWreath3, IconCalendarStats, IconMedal } from '@tabler/icons-react';

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function MedalStat({
  icon,
  count,
  color,
}: {
  icon: React.ReactNode;
  count: number;
  color: string;
}) {
  return (
    <Indicator
      label={count}
      size={18}
      color={color}
      disabled={count === 0}
      offset={4}
      position="bottom-end"
    >
      <ThemeIcon
        size="lg"
        radius="sm"
        variant={count > 0 ? 'light' : 'default'}
        color={color}
        style={{ opacity: count > 0 ? 1 : 0.35 }}
      >
        {icon}
      </ThemeIcon>
    </Indicator>
  );
}

function PlayerPodiumRow({ row, rank }: { row: PodiumRow; rank: number }) {
  const isLeader = rank === 1 && row.gold > 0;
  
  return (
    <Paper
      withBorder
      radius="lg"
      p="md"
      bg="dark.7"
      style={{
        borderColor: isLeader ? 'var(--mantine-color-yellow-6)' : undefined,
        borderWidth: isLeader ? 1.5 : 1,
      }}
    >
      <Group justify="space-between" wrap="nowrap">
        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
          <Text c="dimmed" fw={700} fz="md" w={20} ta="center">
            {rank}
          </Text>
          <Avatar size={40} radius="xl" color="dark" style={{ fontWeight: 700, fontSize: 13 }}>
            {getInitials(row.name)}
          </Avatar>
          <Stack gap={0} style={{ minWidth: 0 }}>
            <Text fw={600} size="lg" c="white" truncate>
              {row.name}
            </Text>
            <Text size="sm" c="dimmed">
              {row.total} podium finish{row.total !== 1 ? 'es' : ''}
            </Text>
          </Stack>
        </Group>

        <Group gap="md" wrap="nowrap">
          <MedalStat 
            icon={<IconTrophy size={20} color="var(--mantine-color-yellow-4)" />} 
            count={row.gold} 
            color="yellow" 
          />
          <MedalStat 
            icon={<IconLaurelWreath2 size={20} color="var(--mantine-color-gray-4)" />} 
            count={row.silver} 
            color="gray" 
          />
          <MedalStat 
            icon={<IconLaurelWreath3 size={20} color="var(--mantine-color-orange-4)" />} 
            count={row.bronze} 
            color="orange" 
          />
        </Group>
      </Group>
    </Paper>
  );
}

export default function StatsPage() {
  const router = useRouter();
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [loading, setLoading] = useState(true);
  const [userNames, setUserNames] = useState<Record<string, string>>({});

  const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';

  useEffect(() => {
    async function fetchSeasons() {
      try {
        const seasonsRef = collection(db, environment === 'development' ? 'seasons_dev' : 'seasons');
        const q = query(seasonsRef, orderBy('startDate', 'desc'));
        const snapshot = await getDocs(q);

        const fetchedSeasons: Season[] = [];
        snapshot.forEach((docSnap) => {
          fetchedSeasons.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });

        setSeasons(fetchedSeasons);

        const uniqueUserIds = new Set<string>();
        fetchedSeasons.forEach((s) => {
          (s.standings ?? []).forEach((entry: any) => uniqueUserIds.add(entry.userId));
        });

        const nameEntries = await Promise.all(
          Array.from(uniqueUserIds).map(async (uid) => {
            try {
              const userSnap = await getDoc(doc(db, environment === 'development' ? 'users_dev' : 'users' , uid));
              const data = userSnap.data() as any;
              const name = data?.displayName || data?.name || data?.email || uid;
              return [uid, name] as const;
            } catch {
              return [uid, uid] as const;
            }
          })
        );

        setUserNames(Object.fromEntries(nameEntries));
      } catch (err) {
        console.error('Failed to load seasons', err);
      } finally {
        setLoading(false);
      }
    }

    fetchSeasons();
  }, []);

  const activeSeasons = seasons.filter((s) => s.status === 'active');
  const closedSeasons = seasons.filter((s) => s.status !== 'active');

  const podiumRows: PodiumRow[] = useMemo(() => {
    const tally = new Map<string, { gold: number; silver: number; bronze: number }>();

    closedSeasons.forEach((season) => {
      (season.standings ?? []).forEach((entry: any) => {
        if (entry.position !== 1 && entry.position !== 2 && entry.position !== 3) return;

        const current = tally.get(entry.userId) ?? { gold: 0, silver: 0, bronze: 0 };
        if (entry.position === 1) current.gold += 1;
        else if (entry.position === 2) current.silver += 1;
        else if (entry.position === 3) current.bronze += 1;

        tally.set(entry.userId, current);
      });
    });

    const rows: PodiumRow[] = Array.from(tally.entries()).map(([userId, counts]) => ({
      userId,
      name: userNames[userId] ?? userId,
      ...counts,
      total: counts.gold + counts.silver + counts.bronze,
    }));

    rows.sort((a, b) => b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze);

    return rows;
  }, [closedSeasons, userNames]);

  if (loading) {
    return (
      <Center h="calc(100vh - 70px)" bg="var(--mantine-color-dark-9)">
        <Loader size="lg" />
      </Center>
    );
  }

  return (
    <Container size="lg" pt={70} my={30} pb={80}>
      <Group justify="space-between" align="center" mb="lg">
        <div>
          <Title order={2} c="white" fw={800}>Season Statistics</Title>
          <Text c="dimmed" size="lg" mt={2}>
            Overview of all active and closed seasons
          </Text>
        </div>
      </Group>

      {/* Content Tabs matching the Season detail page single-line layout */}
      <Tabs defaultValue="seasons" variant="outline" mt="xl">
        <Tabs.List mb="lg">
          <Tabs.Tab 
            value="seasons" 
            leftSection={<IconCalendarStats size={16} />}
            fw={600}
            px="xs"
            style={{ flex: 1 }}
          >
            Seasons ({seasons.length})
          </Tabs.Tab>
          <Tabs.Tab 
            value="podium" 
            leftSection={<IconMedal size={16} style={{ color: '#ffd43b' }} />}
            fw={600}
            px="xs"
            style={{ flex: 1 }}
          >
            Podium Statistics
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="seasons">
          {seasons.length === 0 ? (
            <Text c="dimmed" ta="center" py={60} size="lg">
              No seasons found in the database.
            </Text>
          ) : (
            <Stack gap="xl">
              {activeSeasons.length > 0 && (
                <Stack gap="md">
                  <Text size="md" fw={700} c="blue.4" tt="uppercase" style={{ letterSpacing: '0.5px' }}>
                    Active Seasons
                  </Text>
                  <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                    {activeSeasons.map((season) => (
                      <SeasonCard
                        key={season.id}
                        season={season}
                        onClick={() => router.push(`/stats/${season.id}`)}
                      />
                    ))}
                  </SimpleGrid>
                </Stack>
              )}

              {closedSeasons.length > 0 && (
                <Stack gap="md">
                  <Text size="md" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.5px' }}>
                    Closed Seasons
                  </Text>
                  <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                    {closedSeasons.map((season) => (
                      <SeasonCard
                        key={season.id}
                        season={season}
                        onClick={() => router.push(`/stats/${season.id}`)}
                      />
                    ))}
                  </SimpleGrid>
                </Stack>
              )}
            </Stack>
          )}
        </Tabs.Panel>

        <Tabs.Panel value="podium">
          {closedSeasons.length === 0 ? (
            <Text c="dimmed" ta="center" py={60} size="lg">
              No closed seasons to compute podium statistics from.
            </Text>
          ) : podiumRows.length === 0 ? (
            <Text c="dimmed" ta="center" py={60} size="lg">
              No podium finishes found in closed seasons.
            </Text>
          ) : (
            <Stack gap="sm">
              {podiumRows.map((row, index) => (
                <PlayerPodiumRow key={row.userId} row={row} rank={index + 1} />
              ))}
            </Stack>
          )}
        </Tabs.Panel>
      </Tabs>
    </Container>
  );
}